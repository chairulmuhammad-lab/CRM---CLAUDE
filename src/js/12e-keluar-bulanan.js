/* ----- Foto nota: disimpan sementara di crm/data/notafoto, lalu pindah ke Drive pemilik ----- */
async function fotoNota(f) {
  const b = await createImageBitmap(f);
  for (const [m, q] of [
    [1400, 0.7],
    [1200, 0.6],
    [1000, 0.5],
    [800, 0.45],
  ]) {
    const k = Math.min(1, m / Math.max(b.width, b.height)),
      c = Object.assign(document.createElement("canvas"), {
        width: Math.max(1, Math.round(b.width * k)),
        height: Math.max(1, Math.round(b.height * k)),
      }),
      x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(b, 0, 0, c.width, c.height);
    const u = c.toDataURL("image/jpeg", q);
    if (u.length < 18e4) return u;
  }
  throw 0;
}
async function kirimKeluar(tombol, kol) {
  const f = $("#ke-f")?.files[0];
  if (!f || demo || !db) return aman(() => simpanKeluar(), tombol, kol);
  const id = uid();
  tombol.disabled = true;
  try {
    const d = await fotoNota(f);
    await db.doc("crm/data/notafoto/" + id).set({ d, t: Date.now() });
  } catch {
    tombol.disabled = false;
    return toast("Foto nota tidak bisa disimpan. Coba foto lain, atau kosongkan dulu.");
  }
  tombol.disabled = false;
  return aman(() => simpanKeluar(id), tombol, kol);
}
const tombolNota = (x) =>
  x.ft.f
    ? `<a class="btn o" href="https://drive.google.com/file/d/${encodeURIComponent(x.ft.f)}/view" target="_blank" rel="noopener">Lihat nota</a>`
    : `<button class="o" data-nota="${esc(x.ft.id)}">Lihat nota</button>`;
const perluNota = () => semuaKeluar().filter((x) => x.ft?.id && !x.ft.f);
async function simpanNota(mcp, b) {
  const [ym, id] = b.split("/"),
    x = S.keluar[ym]?.s.find((y) => y.id === id),
    p = x?.ft?.id && !x.ft.f && "crm/data/notafoto/" + x.ft.id;
  if (!p) return;
  const s = (await db.doc(p).get()).data()?.d || "";
  if (!s.startsWith("data:image/jpeg;base64,")) return;
  const f = await taruh(
    mcp,
    "04 Expenses",
    x.t,
    `${kodeTgl(x.t)} Nota ${namaBerkas(x.ct || x.k)} ${nf(x.n)} ${id.slice(-4)}.jpg`,
    "image/jpeg",
    () => atob(s.split(",")[1]),
  );
  await aman(
    () => {
      const d = clone(S.keluar[ym]);
      d.s.find((y) => y.id === id).ft = { f };
      save([["keluar", ym, d]], "");
    },
    null,
    ["keluar"],
  );
  if (S.keluar[ym].s.find((y) => y.id === id)?.ft?.f) await db.doc(p).delete();
}

/* ----- Daftar pengeluaran sebulan: catatan sebelum hari ini masuk sendiri, hari ini lewat tombol ----- */
const sidikKeluar = (x) => x.id + (x.batal ? "-" : "") + (x.ft?.f ? "+" : "");
function bulanKeluar() {
  const kini = hariIsi(Date.now());
  return Object.keys(S.keluar)
    .filter((ym) => {
      const { s = [], arsip } = S.keluar[ym],
        L = new Set(arsip?.L || []);
      return arsip ? s.some((x) => hariIsi(x.t) < kini && !L.has(sidikKeluar(x))) : s.length;
    })
    .sort();
}
function keluarXlsx(ym) {
  const L = S.keluar[ym].s.slice().sort((a, b) => a.t - b.t),
    m = {};
  for (const x of L)
    if (!x.batal) {
      const g = (m[x.k] = m[x.k] || { n: 0, t: 0 });
      g.n++;
      g.t += x.n;
    }
  return xlsx(
    "Expenses",
    [
      ["Tanggal", 13, "t"],
      ["Kategori", 20, ""],
      ["Keterangan", 38, ""],
      ["Jumlah", 15, "r"],
      ["Cara bayar", 14, ""],
      ["Barang masuk stok", 30, ""],
      ["Jumlah barang", 14, "r"],
      ["Status", 12, ""],
      ["Foto nota", 14, ""],
    ],
    L.map((x) => [
      x.t,
      x.k,
      x.batal ? `${x.ct || ""} (tertulis ${rp(x.n)})`.trim() : x.ct || "",
      x.batal ? 0 : x.n,
      x.m,
      x.st?.[3] || "",
      x.st && !x.batal ? x.st[2] : "",
      x.batal ? "Void" : "Tercatat",
      x.ft ? "Ada" : "Tidak ada",
    ]),
    [
      [
        "Per category",
        [
          ["Kategori", 24, ""],
          ["Catatan", 12, "r"],
          ["Jumlah", 16, "r"],
        ],
        [
          ...Object.entries(m)
            .sort((a, b) => b[1].t - a[1].t)
            .map(([k, g]) => [k, g.n, g.t]),
          ["Total", ...["n", "t"].map((f) => Object.values(m).reduce((s, g) => s + g[f], 0))],
        ],
      ],
    ],
  );
}
async function simpanKeluarDrive(mcp, ym) {
  const t = Date.now(),
    h = hariIsi(t),
    lalu = S.keluar[ym]?.arsip,
    r = rentangBulan(ym);
  if (!S.keluar[ym]?.s?.length) return;
  const arsip = { L: S.keluar[ym].s.map(sidikKeluar), h, n: lalu?.h === h ? lalu.n + 1 : 1, t };
  await taruh(
    mcp,
    "04 Expenses",
    r.a,
    `${kodeTgl(t)} Expenses ${r.nama}${rev(arsip.n)}`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    () => biner(keluarXlsx(ym)),
    true,
  );
  await aman(() => save([["keluar", ym, { ...clone(S.keluar[ym]), arsip }]], ""), null, ["keluar"]);
}

/* ----- Laporan bulanan: sendiri setelah bulannya lewat, atau kapan saja lewat tombol ----- */
const sidikBulan = (ym) => {
  const r = rentangBulan(ym),
    L = arus(r.a, r.b);
  return L.length ? `${L.length}|${L.reduce((s, x) => s + x.n, 0)}|${sidikBatal(ym).length}` : "";
};
function bulanLaporan() {
  const ym = hariIsi(awalBulan(Date.now(), -1)).slice(0, 7),
    v = sidikBulan(ym),
    a = cfg().arsipBulan?.[ym];
  return v && !(a?.v === v && a.utuh) ? [ym] : [];
}
function bulanPdf(ym) {
  const a = rentangBulan(ym).a,
    r = rekap("month", a),
    { m, baris, bagian, selesai } = alatLaporan("Monthly report", r),
    lama = awalBulan(a, -1),
    lalu = rekap("month", lama),
    b = hitungBatal(daftarBatal(r.a, r.b)),
    c = r.tutup;
  if (r.b > Date.now()) baris(`Sementara, dihitung sampai ${tgl(Date.now())}.`, "", { t: 1 });
  bagian("Compared with last month");
  if (!lalu.L.length) baris("Belum ada catatan bulan lalu.");
  else {
    baris(`Cash in ${lalu.nama}`, m(lalu.i));
    baris(`Cash out ${lalu.nama}`, m(lalu.o));
    baris(`Net cash ${lalu.nama}`, m(lalu.net));
  }
  bagian("Cash in");
  r.src.forEach(([x, n]) => baris(x, m(n)));
  if (r.met.length) baris(`Cara bayar: ${r.met.map(([x, n]) => `${x} ${m(n)}`).join(", ")}`, "", { w: 495 });
  else baris("Tidak ada uang masuk.");
  bagian("Cash out");
  r.kel.forEach(([x, n]) => baris(x, m(Math.abs(n))));
  if (!r.kel.length) baris("Tidak ada uang keluar.");
  bagian("By day");
  r.bagi.forEach((x) => baris(`${x.n}: masuk ${rp(x.i)}, keluar ${rp(x.o)}`, m(x.i - x.o)));
  if (r.laku.length) {
    bagian("Top products");
    r.laku.forEach((x) => baris(`${x.n}, ${nf(x.q)} ${x.u}`, rp(x.t)));
  }
  bagian("Orders");
  baris("Penjualan Cashier", nf(r.trx));
  baris("Pesanan baru", `${r.pes}, senilai ${rp(r.npes)}`);
  baris("Tagihan belum lunas saat laporan dibuat", rp(r.piutang));
  baris("Dibatalkan", `${b.n}, senilai ${rp(b.t)}`);
  if (b.al.length) baris(`Alasan: ${b.al.map(([x, n]) => `${x} ${n}`).join(", ")}`, "", { w: 495 });
  bagian("Daily closing");
  baris("Hari yang sudah closing", `${c.sudah || 0} dari ${c.hari || 0}`);
  if (c.belum?.length)
    baris(`Belum closing: tanggal ${c.belum.map((h) => +h.slice(8)).join(", ")}`, "", { w: 495 });
  (c.beda || []).forEach((x) => baris(`${tgl(tHari(x.h))}${x.ct ? `, ${x.ct}` : ""}`, `Kas ${beda(x.n)}`));
  bagian("Stock saat laporan dibuat");
  r.tipis.forEach((x) => baris(x, "", { w: 495 }));
  if (!r.tipis.length) baris("Semua stok di atas batas minimum.");
  baris("Stock count bulan ini", nf(r.opname.length));
  return selesai(`Monthly report ${ym}`, kakiLaporan());
}
async function simpanBulan(mcp, ym) {
  const t = Date.now(),
    r = rentangBulan(ym),
    utuh = r.b <= t,
    akhir = utuh ? r.b - 432e5 : t,
    h = hariIsi(akhir),
    lalu = cfg().arsipBulan?.[ym],
    isi = { v: sidikBulan(ym), h, utuh, n: lalu?.h === h && lalu.utuh === utuh ? lalu.n + 1 : 1, t };
  await taruh(
    mcp,
    "06 Monthly report",
    r.a,
    `${kodeTgl(akhir)} Monthly report ${r.nama}${utuh ? "" : " sementara"}${rev(isi.n)}.pdf`,
    "application/pdf",
    () => bulanPdf(ym),
  );
  save([["config", "", { ...clone(cfg()), arsipBulan: { ...cfg().arsipBulan, [ym]: isi } }]], "");
}
document.addEventListener("click", async (e) => {
  const d = e.target.closest?.("button")?.dataset;
  if (!d) return;
  if (d.kelsimpan)
    simpanDrive([
      ...perluNota()
        .filter((x) => x.b === d.kelsimpan)
        .map((x) => `nota:${x.b}/${x.id}`),
      "keluar:" + d.kelsimpan,
    ]);
  if (d.bulsimpan) simpanDrive(["bulan:" + d.bulsimpan]);
  if (d.nota) {
    const s = await db
      .doc("crm/data/notafoto/" + d.nota)
      .get()
      .then((x) => x.data()?.d || "")
      .catch(() => "");
    if (!s.startsWith("data:image/jpeg;base64,"))
      return toast("Foto nota belum bisa dibuka. Coba lagi sebentar.");
    show(
      '<h2 id="dT">Foto nota</h2><img id="nota-g" alt="Foto nota" style="display:block;max-width:100%;margin:14px 0;border-radius:6px"><div class="act"><button class="o" data-x>Tutup</button></div>',
    );
    $("#nota-g").src = s;
  }
});
