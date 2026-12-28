/* Penyimpanan: satu dokumen per pesanan, kertas, dan hasil telepon */
const path = (k, id) => (k === "config" ? "crm/config" : `crm/data/${k}/${id}`),
  chain = {},
  pend = {},
  RAW = {};
const cur = (k, id) => (k === "config" ? S.config : S[k][id]);
const apply = (w) =>
  w.forEach(([k, id, d]) => {
    if (k === "config") S.config = d;
    else if (d) S[k][id] = d;
    else delete S[k][id];
  });
/* Basis data tidak punya transaksi: tulisan terakhir menang. Karena itu tiap tulisan dicoba ulang dan dipastikan sampai,
   dokumen pertama (pesanan, kasir, pengeluaran) harus tersimpan dulu, dan stok yang tertinggal disusulkan sendiri */
const urut = (x) =>
    Array.isArray(x)
      ? x.map(urut)
      : x && typeof x === "object"
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .filter((k) => x[k] !== undefined)
              .map((k) => [k, urut(x[k])]),
          )
        : x,
  sama = (a, b) => JSON.stringify(urut(a ?? null)) === JSON.stringify(urut(b ?? null));
async function tulis([k, id, d]) {
  const r = db.doc(path(k, id));
  let salah = null;
  for (let i = 0; i < 3; i++) {
    if (i) {
      await new Promise((x) => setTimeout(x, 500 * i + acak(200)));
      /* Kunci diperpanjang dulu. Kalau sudah dipegang orang lain, tulisan ini berhenti supaya tidak menimpa */
      try {
        if (sibuk && !(await pegangKunci(8000)).acquired) return false;
      } catch {
        continue;
      }
    }
    try {
      await (d ? r.set(clone(d)) : r.delete());
      jarGagal = 0;
      return true;
    } catch (e) {
      salah = e;
      try {
        const s = await r.get();
        if (!s.metadata?.fromCache && sama(s.exists ? s.data() : null, d)) return true;
      } catch {}
      if (/invalid_argument|quota_exceeded/.test(e?.code || "")) {
        gagalSimpan(k, e);
        return false;
      }
    }
  }
  jarGagal = Date.now();
  gagalSimpan(k, salah);
  return false;
}
/* Internet putus bukan eror aplikasi, jadi hanya kegagalan saat tersambung yang dicatat */
const gagalSimpan = (k, e) => e && navigator.onLine && catatEror({ simpan: k, code: e.code }, "simpan");
/* Kapan terakhir sebuah catatan gagal terkirim. Dipakai pita peringatan di 16-pengingat.js */
let jarGagal = 0;
/* Menerapkan perubahan a ke d di atas isi terbaru. Bagian yang diubah orang lain tetap; undefined berarti bertabrakan */
function gabung(kini, a, d) {
  if (sama(kini, a)) return d;
  if (!a || !d || !kini) return undefined;
  const o = clone(kini);
  for (const f of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (sama(a[f], d[f]) || sama(kini[f], d[f]) || f === "jejak") continue;
    if (sama(kini[f], a[f])) {
      if (d[f] === undefined) delete o[f];
      else o[f] = d[f];
    } else if (/^(s|stok)$/.test(f) && [kini, a, d].every((x) => typeof x[f] === "number"))
      o[f] = Math.max(0, kini[f] + d[f] - a[f]);
    else return undefined;
  }
  return o;
}
/* false: ditolak karena peran. Selain itu janji yang selesai dengan true jika sudah tersimpan */
function save(w, msg, ket) {
  if (!w.length) return Promise.resolve(true);
  if (!bolehSimpan(w)) {
    toast("Belum tersimpan. Bagian ini di luar peran Anda.");
    return false;
  }
  const lama = ([k, id]) => (cur(k, id) ? clone(cur(k, id)) : null),
    prev = w.map((x) => [x[0], x[1], lama(x), x[2] ? clone(x[2]) : null]),
    seb = { ...sebabGerak(w), ...ket };
  w = [...w, ...catatGerak(w, ket)];
  const asal = w.map(lama);
  apply(w);
  sched();
  let hasil = Promise.resolve(true);
  if (!demo) {
    const P = w.map(([k, id]) => path(k, id));
    P.forEach((p) => (pend[p] = (pend[p] || 0) + 1));
    if (db.sekaligus) {
      /* Aplikasi laptop: semua catatan dalam satu transaksi, tersimpan semua atau tidak sama sekali */
      const isi = w.map(([, , d], n) => [P[n], d ? clone(d) : null]); // asal: isi sebelum diubah, dipakai server untuk menggabungkan
      hasil = chain.semua = Promise.resolve(chain.semua)
        .then(() => db.sekaligus(isi, asal))
        .then(
          () => true,
          (e) => {
            toast(`Belum tersimpan, tidak ada yang berubah. ${e?.message || ""}`.trim());
            return false;
          },
        )
        .then((ok) => {
          P.forEach((p) => --pend[p]);
          new Set(w.map((x) => x[0])).forEach(terima);
          return ok;
        });
    } else {
      const antri = (n, dulu) =>
        (chain[P[n]] = Promise.all([chain[P[n]], dulu]).then(([, ok]) => ok !== false && tulis(w[n])));
      const utama = antri(0),
        R = [utama, ...w.slice(1).map((_, n) => antri(n + 1, utama))];
      hasil = Promise.all(R).then((ok) => {
        if (ok[0] && ok.includes(false)) {
          w.forEach(([k, id, d], n) => ok[n] || susulkan({ k, id, a: asal[n], d, seb }));
          toast("Sudah tercatat, jangan diulang. Stoknya menyusul saat koneksi kembali.");
        } else if (!ok[0]) toast("Belum tersimpan. Periksa koneksi, lalu ulangi.");
        P.forEach((p) => --pend[p]);
        new Set(w.map((x) => x[0])).forEach(terima);
        return ok[0];
      });
    }
  }
  if (!demo && w.some((x) => /^(papers|catalog|config)$/.test(x[0]))) stokAuto();
  if (msg) toast(msg, prev);
  return hasil;
}
/* Tulisan yang tertinggal saat koneksi putus. Disimpan di browser ini supaya tidak hilang kalau halamannya tertutup */
let SUSUL = [],
  susulJalan = false;
try {
  SUSUL = JSON.parse(localStorage.getItem("crm-susul") || "[]");
} catch {}
const simpanSusul = () => {
  try {
    localStorage.setItem("crm-susul", JSON.stringify(SUSUL));
  } catch {}
};
function susulkan(x) {
  SUSUL.push(x);
  simpanSusul();
}
async function kirimSusul() {
  if (susulJalan || !SUSUL.length || !ready || demo || sibuk || !punyaIzin()) return;
  susulJalan = true;
  try {
    const L = SUSUL,
      kol = [...new Set(L.map((x) => x.k))].filter((k) => k !== "config");
    await aman(
      async () => {
        const w = [];
        for (const { k, id, a, d, seb } of L) {
          const kini = cur(k, id);
          if (k === "gerak" && id[0] !== "_") {
            /* Baris gerak yang belum ada ditambahkan, yang sudah ada tidak dobel */
            const ada = new Set((kini?.s || []).map((x) => JSON.stringify(urut(x)))),
              B = (d?.s || []).filter((x) => !ada.has(JSON.stringify(urut(x))));
            if (B.length) w.push([k, id, { ...clone(kini || {}), s: [...(kini?.s || []), ...B] }]);
            continue;
          }
          const o = gabung(kini, a, d);
          if (o !== undefined && !sama(o, kini) && !sama(kini, d)) w.push([k, id, o, seb]);
        }
        SUSUL = SUSUL.filter((x) => !L.includes(x));
        simpanSusul();
        /* Perubahan stok ditulis tanpa baris gerak baru, karena barisnya sudah ada di daftar susulan */
        apply(w);
        const ok = await Promise.all(w.map((x) => tulis(x)));
        w.forEach(([k, id, d], n) => ok[n] || susulkan({ k, id, a: RAW[k]?.[id] || null, d }));
        if (w.length && ok.every(Boolean)) toast("Stok yang tertinggal sudah disusulkan");
        sched();
      },
      null,
      kol,
    );
  } finally {
    susulJalan = false;
  }
}
addEventListener("online", () => setTimeout(kirimSusul, 500));
setInterval(kirimSusul, 5000);
/* Snapshot tidak boleh menimpa perubahan lokal yang masih antre disimpan */
function terima(k) {
  const raw = RAW[k];
  if (!raw) return;
  if (k === "config") {
    if (!pend["crm/config"]) S.config = clone(raw);
  } else {
    const n = clone(raw);
    for (const id of new Set([...Object.keys(n), ...Object.keys(S[k])]))
      if (pend[path(k, id)]) {
        if (S[k][id]) n[id] = S[k][id];
        else delete n[id];
      }
    S[k] = n;
  }
  if (ready) sched();
}
function toast(m, prev) {
  undo = prev || null;
  const t = $("#toast");
  t.firstElementChild.textContent = m;
  t.querySelector("a")?.remove();
  t.lastElementChild.hidden = !prev;
  t.hidden = false;
  clearTimeout(tm);
  tm = setTimeout(() => (t.hidden = true), 8000);
  toastTempat();
}
/* Saat jendela terbuka, pesan dipindah ke dalamnya. Di luar jendela tulisannya tertutup dan Urungkan tidak bisa ditekan */
const toastRumah = $("#toast").parentElement,
  toastTempat = () => (dlg.open ? dlg : toastRumah).append($("#toast"));
/* Mengurungkan hanya bagian yang tadi diubah. Catatan orang lain yang masuk sesudahnya tidak ikut hilang */
$("#toast button").onclick = (e) => {
  const p = undo;
  undo = null;
  $("#toast").hidden = true;
  if (!p) return;
  const jalan = () => {
      const w = p.map(([k, id, a, d]) => [k, id, gabung(cur(k, id) || null, d, a)]);
      if (w.some((x) => x[2] === undefined))
        return toast("Tidak diurungkan, karena catatan ini baru saja diubah orang lain.");
      for (const x of w)
        if (x[0] === "orders" && x[2]) {
          const k = S.orders[x[1]],
            n = (k?.pays || []).slice((x[2].pays || []).length);
          x[2] = { ...clone(x[2]), jejak: clone(k?.jejak || []) };
          jejak(x[2], n.length ? `Pembayaran ${rp(sum(n))} diurungkan` : "Diurungkan");
        }
      return save(w, "", { j: "Diurungkan" });
    },
    kol = [...new Set(p.map((x) => x[0]))].filter((k) => k !== "config");
  aman(jalan, e.currentTarget, kol);
};
let pilih = null;
/* Isian yang belum disimpan tidak boleh terhapus saat perubahan orang lain masuk */
const adaIsian = () => ["#ke-n", "#ke-q", "#ke-c"].some((x) => $(x)?.value);
const typing = () => {
  const a = document.activeElement;
  return (
    sibuk ||
    adaIsian() ||
    !!pilih?.isConnected ||
    (a &&
      a.id !== "tm-q" &&
      $("#main").contains(a) &&
      a.type !== "file" &&
      /INPUT|SELECT|TEXTAREA/.test(a.tagName))
  );
};
/* change terjadi saat fokus berpindah, jadi gambar ulang selalu ditunda sebentar */
function sched() {
  dirty = true;
  nav();
  flush();
}
let down = false;
const flush = () =>
  setTimeout(() => {
    if (dirty && !down && !typing()) draw();
  }, 60);
addEventListener("pointerdown", () => (down = true), true);
for (const x of ["pointerup", "pointercancel"])
  addEventListener(
    x,
    () => {
      down = false;
      flush();
    },
    true,
  );
document.addEventListener("focusout", flush);
addEventListener(
  "click",
  (e) => {
    if (e.target.type === "file") pilih = e.target;
  },
  true,
);
for (const x of ["change", "cancel"])
  addEventListener(
    x,
    (e) => {
      if (e.target === pilih) {
        pilih = null;
        flush();
      }
    },
    true,
  );
addEventListener("pointerdown", () => (pilih = null), true);
const ico = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
