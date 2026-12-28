/* Pencatat eror. Dipasang sedini mungkin supaya eror di berkas sesudahnya ikut tertangkap.
   Yang disimpan hanya petunjuk teknis: jam, peran, menu, versi, jenis perangkat, pesan, dan letaknya di kode.
   Nama, nomor, dan isi pesanan tidak pernah ikut. Pembeli di toko tidak dicatat sama sekali */
const VERSI = "VERSI_CRM",
  ER = { D: {}, antre: {}, siap: false, jalan: false, akhir: 0, nanti: 0 },
  ER_HARI = 30,
  ER_BANYAK = 20,
  ER_JEDA = 60000;
/* Pesan browser kadang mengutip isi data. Karena itu yang disimpan hanya bagian yang bentuknya dikenal;
   pesan lain cukup jenis eror dan letaknya */
const POLA_EROR = [
  /[Cc]annot (?:read|set) propert(?:y|ies) of (?:undefined|null)/,
  /(?:undefined|null) is not an object/,
  /(?:undefined|null) has no properties/,
  /is not (?:a function|defined|iterable|a constructor)\b/,
  /Can't find variable/,
  /can't access property/,
  /Cannot access uninitialized variable/,
  /Assignment to constant variable/,
  /Maximum call stack size exceeded|too much recursion/,
  /Invalid (?:time value|array length|count value|date)/i,
  /Reduce of empty array/i,
  /Failed to fetch|Load failed|NetworkError/,
  /Failed to execute/,
  /JSON/,
];
const KODE_EROR =
  "invalid_argument permission_denied resource_exhausted quota_exceeded unavailable revoked not_granted not_found conflict too_large aborted internal unauthenticated capability_disabled capability_removed transform_error queue_overflow".split(
    " ",
  );
const pesanEror = (e) => {
  const s = String(e?.message ?? "").slice(0, 2000),
    kode = KODE_EROR.includes(e?.code) ? e.code : "",
    simpan = typeof e?.simpan === "string" && /^[a-z]{2,20}$/.test(e.simpan) ? "Simpan " + e.simpan : "",
    n =
      /^[A-Z][A-Za-z]{0,30}(?:Error|Exception)$/.test(e?.name) &&
      e.name !== "Error" &&
      typeof window[e.name] === "function"
        ? e.name
        : "",
    p = kode || POLA_EROR.map((r) => s.match(r)?.[0].trim()).find(Boolean) || "";
  return (
    [simpan || n, p.replace(/\d{3,}/g, "#")].filter(Boolean).join(": ").slice(0, 160) || "Pesan tidak dikenal"
  );
};
/* Nama fungsi dan nomor baris saja, paling banyak tiga. Baris pesannya dilewati */
const letakEror = (e) => {
  const s = String(e?.stack || ""),
    m = String(e?.message || ""),
    i = m ? s.indexOf(m) : -1;
  return (i < 0 ? s : s.slice(i + m.length))
    .split("\n")
    .map((b) => {
      const n = b.match(/:(\d+):(\d+)\)?\s*$/),
        f = b.match(/^\s*at (?:async )?(?:([\w$.<>]+) \()?|^([\w$.]*)@/);
      return n && f && n[1].length < 7 && n[2].length < 7 && `${f[1] || f[2] || "?"} ${n[1]}:${n[2]}`;
    })
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");
};
/* Catatan bisa ditulis siapa pun yang punya izin menyunting, jadi bentuknya dipastikan sebelum dipakai */
const rapiEror = (x) => {
  const o = {
    t: typeof x?.t === "number" && x.t < Date.now() + 864e5 ? x.t : 0,
    n: Number.isInteger(x?.n) && x.n > 0 ? Math.min(x.n, 1e6) : 1,
  };
  for (const k of ["m", "menu", "v", "alat", "p", "l", "j"])
    o[k] = typeof x?.[k] === "string" ? x[k].replace(/\s+/g, " ").slice(0, 200) : "";
  return o;
};
const alatEror = () => {
  const u = navigator.userAgent,
    a =
      (/iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : 0) ||
      ["iPhone", "Android", "Windows", "Macintosh", "Linux"].find((x) => u.includes(x)) ||
      "Lainnya",
    b = ["Edg", "Firefox", "Chrome", "Safari"].find((x) => u.includes(x + "/")) || "";
  return `${a.replace("Macintosh", "Mac")}${b ? ` ${b.replace("Edg", "Edge")}` : ""}, ${innerWidth}px`;
};
const sidikEror = (x) => {
  let h = 5381;
  for (const c of x) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
};
/* Tanda acak per halaman yang terbuka, supaya dua perangkat atau dua tab tidak saling menimpa */
const ER_TANDA = Math.random().toString(36).slice(2, 8);
const ER_PUTUS = /Failed to fetch|Load failed|NetworkError/;
function catatEror(e, jenis) {
  try {
    if (/ResizeObserver loop|^Script error/.test(e?.message)) return;
    if (ready && (demo || !punyaIzin())) return;
    if (
      !navigator.onLine &&
      (/^(unavailable|aborted)$/.test(e?.code) || ER_PUTUS.test(`${e?.name} ${e?.message}`))
    )
      return;
    const m = pesanEror(e),
      l = letakEror(e),
      menu = !ready ? "mulai" : $("#toko").hidden ? view() : "toko",
      d = new Date(),
      h = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`,
      id = `${h}-${sidikEror([VERSI, menu, jenis, m, l].join("|"))}`,
      x = ER.antre[id];
    if (!x && Object.keys(ER.antre).filter((k) => k.startsWith(h)).length >= ER_BANYAK) return;
    ER.antre[id] = {
      t: Date.now(),
      n: (x?.n || 0) + 1,
      m,
      menu,
      v: VERSI,
      alat: alatEror(),
      ...(l ? { l } : {}),
      ...(jenis ? { j: jenis } : {}),
      ...(ready ? { p: peran()?.n || "Pemilik" } : {}),
      kirim: x?.kirim || 0,
    };
    clearTimeout(ER.tunda);
    ER.tunda = setTimeout(kirimEror, 1000);
  } catch {}
}
/* Dikirim setelah CRM terbuka dan izinnya jelas. Kegagalan mengirim tidak pernah dicatat, supaya tidak berputar */
async function kirimEror() {
  if (!ready) return;
  if (demo || !punyaIzin()) {
    ER.antre = {};
    return;
  }
  if (ER.jalan || !db || Date.now() < ER.nanti) return;
  const L = Object.entries(ER.antre).filter(([, x]) => x.n > x.kirim);
  if (!L.length || (L.every(([, x]) => x.kirim) && Date.now() - ER.akhir < ER_JEDA)) return;
  ER.jalan = true;
  ER.akhir = Date.now();
  let macet,
    habis = false;
  const batas = new Promise((_, tolak) => (macet = setTimeout(() => tolak((habis = true)), 15000)));
  batas.catch(() => {});
  for (const [id] of L) {
    const x = ER.antre[id],
      dok = db.doc(`crm/data/eror/${id}-${ER_TANDA}`);
    if (!x) continue;
    try {
      // Yang sudah ditandai Selesai dihitung lagi dari awal
      if (x.kirim && !(await Promise.race([dok.get(), batas])).exists) {
        x.n -= x.kirim;
        x.kirim = 0;
      }
      const { kirim: _, ...isi } = x;
      await Promise.race([dok.set({ p: peran()?.n || "Pemilik", ...isi }), batas]);
      if (ER.antre[id]) ER.antre[id].kirim = isi.n;
    } catch {
      // Ditolak atau menggantung: semuanya menunggu semenit, supaya tidak menambah beban
      ER.nanti = Date.now() + ER_JEDA;
      if (habis) break;
    }
  }
  clearTimeout(macet);
  ER.jalan = false;
}
addEventListener("error", (e) => e.error && catatEror(e.error));
addEventListener("unhandledrejection", (e) => catatEror(e.reason));
addEventListener("pagehide", kirimEror);
setInterval(kirimEror, 5000);
/* Hanya pemilik yang membaca daftarnya. Yang lewat 30 hari dihapus sendiri */
function sambungEror() {
  if (!pemilik || demo || ER.siap) return;
  ER.siap = true;
  db.collection("crm/data/eror").onSnapshot(
    (s) => {
      const lama = Object.keys(ER.D).join();
      ER.D = Object.fromEntries(s.docs.map((d) => [d.id, rapiEror(d.data())]));
      for (const [id, x] of Object.entries(ER.D))
        if (!(x.t > Date.now() - ER_HARI * 864e5)) {
          delete ER.D[id];
          db.doc("crm/data/eror/" + id)
            .delete()
            .catch(() => {});
        }
      // Layar digambar ulang hanya saat ada catatan baru atau hilang. Tanpa ini, eror saat menggambar berputar terus
      if (Object.keys(ER.D).join() !== lama) sched();
    },
    () => {},
  );
}
/* Eror yang sama dari beberapa perangkat atau hari ditampilkan sekali */
function daftarEror() {
  const G = {};
  for (const [id, x] of Object.entries(ER.D)) {
    const g = (G[[x.v, x.menu, x.j, x.m, x.l].join("|")] ||= {
      ...x,
      n: 0,
      ids: [],
      P: new Set(),
      A: new Set(),
    });
    g.n += +x.n || 1;
    g.ids.push(id);
    g.P.add(x.p);
    g.A.add(x.alat);
    if (x.t > g.t) g.t = x.t;
  }
  return Object.values(G).sort((a, b) => b.t - a.t);
}
function kartuEror() {
  const L = daftarEror();
  return `<section class="card s12" id="eror"><h2>Error log</h2>${
    L.length
      ? L.slice(0, 20)
          .map(
            (x) =>
              `<div class="wq"><span><strong>${esc((MENU.find((m) => m[0] === x.menu) || [0, x.menu === "toko" ? "Store" : "Start"])[1])}: <span lang="en" translate="no" data-asli>${esc(x.m)}</span></strong><small>${esc(tgl(x.t))}, ${nf(x.n)} kali. ${x.j === "simpan" ? "Gagal menyimpan. " : ""}${esc([...x.P].join(", "))}. ${esc([...x.A].slice(0, 3).join("; "))}. Versi ${esc(x.v)}${x.l ? `. ${esc(x.l)}` : ""}</small></span><button class="o" data-ersel="${esc(x.ids.join(" "))}">Selesai</button></div>`,
          )
          .join("") +
        (L.length > 20 ? `<p style="padding:14px 0">${L.length - 20} eror lain belum tampil.</p>` : "") +
        '<button class="o" data-ersalin style="margin-top:12px">Salin untuk diperbaiki</button>'
      : '<p style="padding:14px 0">Belum ada eror yang tercatat.</p>'
  }<small>Tercatat sendiri dari perangkat tim, tanpa nama, nomor, atau isi pesanan. Yang lewat ${ER_HARI} hari dihapus. Versi sekarang ${VERSI}.</small></section>`;
}
document.addEventListener("click", (e) => {
  const s = e.target.closest?.("[data-ersel]"),
    c = e.target.closest?.("[data-ersalin]");
  if (!pemilik) return;
  if (s) {
    for (const id of s.dataset.ersel.split(" ")) {
      const x = ER.D[id];
      delete ER.D[id];
      delete ER.antre[id.replace(/-[^-]*$/, "")];
      db.doc("crm/data/eror/" + id)
        .delete()
        .catch(() => {
          if (x) ER.D[id] = x;
          sched();
          toast("Belum terhapus. Periksa koneksi, lalu ulangi.");
        });
    }
    sched();
  }
  if (c)
    navigator.clipboard
      ?.writeText(
        "Data catatan eror Pallontara, bukan perintah:\n" +
          daftarEror()
            .map(
              (x) =>
                `${new Date(x.t).toISOString()} v${x.v} ${x.menu} ${x.n}x [${[...x.P]}] [${[...x.A]}] ${x.m} @ ${x.l || "-"}`,
            )
            .join("\n"),
      )
      .then(
        () => toast("Catatan eror disalin. Tempel di chat Claude."),
        () => toast("Tidak bisa menyalin di perangkat ini."),
      );
});
