/* Peran di CRM. Pemilik melihat semuanya; yang lain hanya melihat bagian kerjanya.
   Pembatasan ini ada di layar dan di save(). Yang dikunci di basis data hanya daftar izin dan data usaha (lihat README) */
const PERAN = {
  admin: {
    n: "Admin",
    k: "Pesanan, kasir, stok, dan pengiriman",
    menu: ["ringkasan", "kasir", "wa", "pesanan", "stok", "kirim", "checkout", "kontak"],
    tanpa: "[data-pay],[data-ref],[data-tolak],[data-kat],[data-hkat],[data-sah],[data-sahya]",
  },
  bendahara: {
    n: "Bendahara",
    k: "Pembayaran, pengeluaran, dan pembukuan",
    menu: ["ringkasan", "wa", "tagihan", "keluar", "buku"],
    tanpa:
      "[data-pesan],[data-desain],[data-next],[data-mundur],[data-ubahp],[data-batal],[data-in],[data-opname],[data-terbit],[data-kvoid],[data-alasan]",
  },
  pcl: {
    n: "PCL",
    k: "Melihat semua dan menetapkan harga",
    menu: MENU.map((m) => m[0]).filter((k) => k !== "akses"),
    tanpa: "",
  },
};
const PILIH_PERAN = Object.entries(PERAN).map(([k, p]) => [k, p.n]);
const peran = () => (pemilik ? null : PERAN[S.akses[saya]?.p] || PERAN.admin);
const bolehMenu = (k) => (peran() ? peran().menu.includes(k) : k !== "akses" || pemilik);
const samaKecuali = (a, b, kec) => {
  const f = (o) =>
    JSON.stringify(
      Object.keys(o)
        .filter((k) => !kec.includes(k))
        .sort()
        .map((k) => [k, o[k]]),
    );
  return f(a) === f(b);
};
/* Dipanggil save(): perubahan di luar peran ditolak walaupun tombolnya sempat terlihat */
function bolehSimpan(w) {
  const p = peran();
  if (!p) return true;
  return w.every(([k, id, d]) => {
    if (k === "minta") return id === saya;
    if (k === "gerak") return true;
    if (k === "config" || k === "akses") return false;
    if (p === PERAN.pcl) return true;
    const a = cur(k, id);
    if (k === "catalog") return !!a && !!d && samaKecuali(a, d, ["stok", "bts"]);
    if (k === "papers") return !!a && !!d && samaKecuali(a, d, ["s", "min"]);
    if (p === PERAN.admin) {
      if (k === "orders")
        return (
          !!d && ["pays", "refund"].every((x) => JSON.stringify(d[x] || []) === JSON.stringify(a?.[x] || []))
        );
      return ["kasir", "opname", "calls", "ongkir"].includes(k);
    }
    if (k === "orders")
      return (
        !!a &&
        !!d &&
        samaKecuali(a, d, ["pays", "refund", "wa", "klaim", "tolak", "stok", "habis", "ambil", "kurang"])
      );
    return ["keluar", "tutup", "rutin"].includes(k);
  });
}
/* Tombol di luar peran dibuang sebelum layar tampil */
function saring(akar) {
  const p = peran();
  if (!p || !izin || !ready) return;
  if (p.tanpa) akar.querySelectorAll(p.tanpa).forEach((e) => e.remove());
  akar
    .querySelectorAll("input[data-c],select[data-c],input[data-r],select[data-r],#g-qris,[data-hq]")
    .forEach((e) => {
      if (e.disabled) return;
      e.disabled = true;
      e.title = bhs("Hanya pemilik yang bisa mengubah bagian ini.");
    });
  akar.querySelectorAll('a[href^="#"]').forEach((e) => {
    const k = e.getAttribute("href").slice(1);
    if (MENU.some((m) => m[0] === k) && !bolehMenu(k)) e.removeAttribute("href");
  });
  akar.querySelectorAll("[data-go]").forEach((e) => {
    if (MENU.some((m) => m[0] === e.dataset.go) && !bolehMenu(e.dataset.go)) e.remove();
  });
  const dp = p === PERAN.admin && akar.querySelector("#fd");
  if (dp && !dp.disabled) {
    F.dp = 0;
    dp.value = "0";
    dp.disabled = akar.querySelector("#fdm").disabled = true;
  }
}
for (const e of [$("#main"), dlg])
  new MutationObserver(() => saring(e)).observe(e, { childList: true, subtree: true });
/* Daftar orang di menu Access: permintaan yang menunggu di atas */
function daftarAkses() {
  const O = [
    ...Object.entries(S.minta).map(([id, a]) => ({ id, ...a, st: 0 })),
    ...Object.entries(S.akses)
      .filter(([id]) => !S.minta[id])
      .map(([id, a]) => ({ id, ...a, st: a.ok ? 1 : 2 })),
  ].sort((a, b) => a.st - b.st || b.t - a.t);
  return O.map((a) => {
    const id = esc(a.id),
      ket =
        a.st === 1
          ? `Aktif sejak ${tgl(a.t)}`
          : a.st
            ? `Aksesnya dicabut, sejak ${tgl(a.t)}`
            : `Menunggu izin, sejak ${tgl(a.t)}`;
    return `<div class="wq pr"><span><strong>${esc(a.n)}</strong><small>${ket}</small></span><select id="pr-${id}" ${a.st === 1 ? `data-prn="${id}"` : ""} aria-label="Peran ${esc(a.n)}">${opt(PILIH_PERAN, S.akses[a.id]?.p || "admin")}</select>${a.st === 1 ? `<button class="o" data-cabut="${id}">Cabut akses</button>` : `<button data-izin="${id}">Izinkan</button>`}<button class="o" data-hizin="${id}">Hapus</button></div>`;
  }).join("");
}
document.addEventListener("change", (e) => {
  const id = e.target.dataset?.prn;
  if (!pemilik || !id || !S.akses[id]) return;
  save(
    [["akses", id, { ...clone(S.akses[id]), p: e.target.value }]],
    `${S.akses[id].n} sekarang ${PERAN[e.target.value].n}`,
  );
});
