/* Team chat: percakapan orang kantor. Hanya pemilik dan Editor yang bisa membaca koleksinya (aturan basis data),
   dan hanya yang sudah diizinkan di menu Access yang melihat menunya.
   Satu dokumen berisi pesan satu orang selama satu hari, jadi dua orang yang mengirim bersamaan tidak saling menimpa */
const TM = { D: {}, B: {}, siap: false, galat: false, d: "", P: {}, awal: 0 },
  TM_HARI = 30,
  TM_HAPUS = 15 * 6e4,
  aku = () => saya || (pemilik ? "pemilik" : "");
const orangTim = () => Object.entries(S.akses).filter(([, a]) => a.ok);
const namaTim = (u, d) => S.akses[u]?.n || (d?.o ? "Pemilik" : "Bukan anggota lagi");
const peranTim = (u, d) => {
  const a = S.akses[u],
    n = a ? (PERAN[a.p] || PERAN.admin).n : "";
  return d?.o || n === a?.n ? "" : n;
};
const pesanTim = () =>
  Object.values(TM.D)
    .flatMap((d) => (d.M || []).map((m) => ({ ...m, u: d.u, d })))
    .sort((a, b) => a.t - b.t || (a.i < b.i ? -1 : 1));
const belumBaca = () =>
  TM.siap ? pesanTim().filter((m) => m.u !== aku() && !m.h && m.t > (TM.B[aku()]?.t || 0)).length : 0;
/* Gabungan dua salinan dokumen yang sama: pesan tidak pernah hilang, dan yang dihapus tetap terhapus */
const gabungTim = (a, b) => {
  const M = {};
  for (const m of [...(a?.M || []), ...(b?.M || [])]) M[m.i] = M[m.i]?.h ? M[m.i] : m;
  return { ...a, ...b, M: Object.values(M).sort((x, y) => x.t - y.t) };
};
function simpanTim(id) {
  TM.P[id] = (TM.P[id] || 0) + 1;
  const p = "crm/data/obrol/" + id;
  chain[p] = (chain[p] || Promise.resolve())
    .then(async () => {
      const s = await db.doc(p).get(),
        x = gabungTim(s.exists ? clone(s.data()) : null, TM.D[id]);
      x.M = x.M.map(({ g: _, ...m }) => m);
      await db.doc(p).set(clone(x));
      TM.D[id] = gabungTim(x, { ...TM.D[id], M: TM.D[id].M.map(({ g: _, ...m }) => m) });
    })
    .catch(() => {
      const L = TM.D[id].M;
      if (L.length) L[L.length - 1] = { ...L[L.length - 1], g: 1 };
    })
    .then(() => {
      TM.P[id]--;
      gambarTim();
    });
}
function kirimTim(teks) {
  const x = teks.trim().slice(0, 1000);
  if (!x || !izin || demo || !TM.siap || !aku()) return false;
  const h = hariIsi(Date.now()),
    id = `${h}~${aku()}`,
    d = TM.D[id] || { u: aku(), h: new Date(h + "T00:00").getTime(), M: [], ...(pemilik ? { o: 1 } : {}) };
  TM.D[id] = { ...d, M: [...d.M, { i: uid(), t: Date.now(), x }] };
  simpanTim(id);
  gambarTim(true);
  return true;
}
function hapusTim(i) {
  const id = Object.keys(TM.D).find((k) => TM.D[k].u === aku() && TM.D[k].M.some((m) => m.i === i));
  if (!id) return;
  TM.D[id] = { ...TM.D[id], M: TM.D[id].M.map((m) => (m.i === i ? { i: m.i, t: m.t, x: "", h: 1 } : m)) };
  simpanTim(id);
  gambarTim();
}
/* Tanda sudah dibaca, satu dokumen per orang. Ditulis hanya jika ada pesan yang lebih baru */
let tmB = 0;
function bacaTim() {
  if (tmB || view() !== "tim" || !$("#toko").hidden || document.hidden || !izin || demo || !TM.siap) return;
  const L = pesanTim().filter((m) => m.u !== aku()),
    t = L.at(-1)?.t || 0;
  if (t <= (TM.B[aku()]?.t || 0)) return;
  tmB = setTimeout(() => {
    tmB = 0;
    if (view() !== "tim" || document.hidden) return;
    TM.B[aku()] = { t };
    db.doc("crm/data/dibaca/" + aku())
      .set({ t })
      .catch(() => {});
    nav();
  }, 700);
}
/* Nomor invoice jadi tombol yang membuka rinciannya, alamat web jadi tautan */
const isiPesan = (x) =>
  x
    .split(/(INV-\d{4}-\d{3,}|https:\/\/[^\s<>"']+)/i)
    .map((p, n) => {
      if (n % 2 === 0) return esc(p);
      if (/^https/i.test(p)) return `<a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a>`;
      const o = Object.values(S.orders).find((y) => y.no === p.toUpperCase());
      return o ? `<button type="button" data-inv="${esc(o.id)}">${esc(p)}</button>` : esc(p);
    })
    .join("");
const labelHari = (t) => {
  const h = hariIsi(t);
  return h === hariIsi(Date.now())
    ? "Hari ini"
    : h === hariIsi(Date.now() - 864e5)
      ? "Kemarin"
      : new Date(t).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
};
function isiTim() {
  if (TM.galat) return '<p class="ksg">Chat belum tersambung. Muat ulang halaman ini untuk mencoba lagi.</p>';
  if (!TM.siap) return '<p class="ksg">Memuat percakapan…</p>';
  const L = pesanTim();
  if (!L.length) return '<p class="ksg">Belum ada pesan. Tulis yang pertama di bawah.</p>';
  const akhir = L.filter((m) => m.u === aku() && !m.h).at(-1);
  return L.map((m, n) => {
    const s = L[n - 1],
      hari = !s || hariIsi(s.t) !== hariIsi(m.t),
      sama = !hari && s.u === m.u && m.t - s.t < 5 * 6e4,
      ku = m.u === aku(),
      pr = peranTim(m.u, m.d),
      baca =
        m === akhir
          ? Object.entries(TM.B)
              .filter(
                ([u, b]) => u !== aku() && b.t >= m.t && (S.akses[u]?.ok || u === "pemilik" || !S.akses[u]),
              )
              .map(([u]) => namaTim(u, { o: !S.akses[u] }))
          : [];
    return `${hari ? `<p class="hr"><span>${labelHari(m.t)}</span></p>` : ""}<div class="tp${ku ? " ku" : ""}${sama ? " lj" : ""}">${
      ku || sama
        ? ""
        : `<strong><span data-asli>${esc(namaTim(m.u, m.d))}</span>${pr ? ` <small>${esc(pr)}</small>` : ""}</strong>`
    }<div class="is"${m.h ? "" : " data-asli"}>${m.h ? "<em>Pesan dihapus</em>" : isiPesan(m.x)}</div><small class="wk">${
      m.g
        ? `<span class="due">Belum terkirim.</span> <button type="button" data-tmulang="${esc(m.i)}">Kirim lagi</button>`
        : `<span>${jam(m.t)}</span>${ku && !m.h && Date.now() - m.t < TM_HAPUS ? ` <button type="button" data-tmhapus="${esc(m.i)}">Hapus</button>` : ""}`
    }${baca.length ? ` <span class="bc"><span>Dibaca</span> <span data-asli>${esc(baca.join(", "))}</span></span>` : ""}</small></div>`;
  }).join("");
}
function gambarTim(bawah) {
  const e = $("#tm-isi");
  if (e) {
    const dekat = e.scrollHeight - e.scrollTop - e.clientHeight < 80;
    e.innerHTML = isiTim();
    if (bawah || dekat) e.scrollTop = e.scrollHeight;
    $("#tm-baru").hidden = bawah || dekat || !belumBaca();
    $("#tm-f button").disabled = !TM.siap;
  }
  if (ready && izin) nav();
  bacaTim();
}
V.tim = () => {
  const L = [
    ...(pemilik ? [] : ["Pemilik"]),
    ...orangTim()
      .filter(([u]) => u !== aku())
      .map(([, a]) => a.n),
  ];
  return (
    top("Team chat", "Hanya untuk orang kantor. Pembeli tidak bisa membacanya.") +
    `<section class="tm"><p class="ag">${
      L.length
        ? `<span>Bersama Anda:</span> <span data-asli>${esc(L.join(", "))}</span>`
        : "Belum ada anggota lain. Tambahkan lewat menu Access."
    }</p><div id="tm-isi" tabindex="0" role="log" aria-live="off" aria-label="Percakapan tim">${isiTim()}</div><button type="button" id="tm-baru" hidden>Pesan baru di bawah</button><form id="tm-f"><textarea id="tm-q" rows="1" maxlength="1000" aria-label="Tulis pesan untuk tim" placeholder="Tulis pesan"></textarea><button${TM.siap ? "" : " disabled"}>Kirim</button></form><small>Pesan 30 hari terakhir. Tulis nomor invoice, misalnya INV-2612-001, supaya bisa langsung dibuka.</small></section>`
  );
};
const tinggiTim = () => {
  const q = $("#tm-q");
  q.style.height = "auto";
  q.style.height = Math.min(q.scrollHeight, 132) + "px";
};
function siapTim() {
  $("#tm-q").value = TM.d;
  tinggiTim();
  const e = $("#tm-isi");
  e.scrollTop = e.scrollHeight;
  bacaTim();
}
const drafTim = (x) => {
  TM.d = x;
  try {
    sessionStorage.setItem("draf-tim", x);
  } catch {}
};
try {
  TM.d = sessionStorage.getItem("draf-tim") || "";
} catch {}
function sambungTim() {
  const gagal = () => {
    TM.galat = true;
    gambarTim();
  };
  db.collection("crm/data/obrol")
    .where("h", ">=", Date.now() - TM_HARI * 864e5)
    .onSnapshot((s) => {
      const lama = new Set(pesanTim().map((m) => m.i)),
        N = {},
        /* Masih dikirim atau gagal terkirim: salinan di layar ini jangan hilang */
        tahan = (id) => TM.P[id] || TM.D[id]?.M.some((m) => m.g);
      for (const d of s.docs)
        N[d.id] = tahan(d.id) ? gabungTim(clone(d.data()), TM.D[d.id]) : clone(d.data());
      for (const id in TM.D) if (tahan(id) && !N[id]) N[id] = TM.D[id];
      const dulu = TM.siap;
      TM.D = N;
      if (!s.metadata?.fromCache) TM.siap = true;
      const baru = pesanTim().filter((m) => !lama.has(m.i) && m.u !== aku() && !m.h);
      /* Pemberitahuan kecil, tetapi tidak menutup pesan yang masih punya tombol Urungkan */
      if (dulu && baru.length && izin && view() !== "tim" && $("#toko").hidden && $("#toast").hidden)
        toast(`${namaTim(baru.at(-1).u, baru.at(-1).d)}: ${baru.at(-1).x.replace(/\s+/g, " ").slice(0, 80)}`);
      gambarTim();
    }, gagal);
  db.collection("crm/data/dibaca").onSnapshot(
    (s) => {
      for (const d of s.docs) if (!(TM.B[d.id]?.t > d.data().t)) TM.B[d.id] = d.data();
      gambarTim();
    },
    () => {},
  );
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "tm-f") return;
  e.preventDefault();
  const q = $("#tm-q");
  if (kirimTim(q.value)) {
    q.value = "";
    drafTim("");
    tinggiTim();
  }
  q.focus();
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "tm-q") return;
  drafTim(e.target.value);
  tinggiTim();
});
/* Komputer: Enter mengirim, Shift Enter baris baru. HP: Enter tetap baris baru, kirim lewat tombol */
document.addEventListener("keydown", (e) => {
  if (e.target.id !== "tm-q" || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  if (matchMedia("(pointer: coarse)").matches) return;
  e.preventDefault();
  $("#tm-f").requestSubmit();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button"),
    d = b?.dataset;
  if (!b) return;
  if (d.tmhapus) hapusTim(d.tmhapus);
  if (d.tmulang) {
    const id = Object.keys(TM.D).find((k) => TM.D[k].M.some((m) => m.i === d.tmulang));
    if (id) simpanTim(id);
  }
  if (b.id === "tm-baru") {
    const x = $("#tm-isi");
    x.scrollTop = x.scrollHeight;
    b.hidden = true;
  }
});
document.addEventListener("visibilitychange", bacaTim);
