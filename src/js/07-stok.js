const mn = (p) => Math.max(1, +p.min || 1),
  stp = (p) => Math.max(1, +p.step || 1);
/* Sisa stok: jadi = dihitung sendiri, kertas = dari stok plano, bebas = tanpa batas (null) */
const sisa = (k) =>
  k.tipe === "bebas"
    ? null
    : k.tipe === "kertas"
      ? Math.floor((S.papers[k.pap]?.s || 0) / (+k.pk || 1) + 1e-9)
      : Math.max(0, Math.floor(+k.stok || 0));
const tokoKini = () => ({
  usaha: cfg().usaha || "",
  wa: cfg().watoko || "",
  ppn: cfg().pkp === "ya" ? +cfg().ppn || 0 : 0,
  bank: cfg().bank || "",
  norek: cfg().norek || "",
  anrek: cfg().anrek || "",
  qris: cfg().qris || "",
  kirim: {
    asal: cfg().asal || "",
    kemas: +cfg().kemas || 0,
    tol: cfg().tol ?? 0.3,
    hari: +cfg().tarifHari || 30,
    tarif: Object.entries(S.ongkir)
      .map(([id, o]) => ({
        id,
        kur: o.kur,
        lay: o.lay,
        kota: o.kota,
        kec: o.kec || "",
        kg: o.kg,
        ...(minKg(o) > 1 ? { min: minKg(o) } : {}),
        est: o.est || "",
        tgl: o.tgl,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
  },
  produk: kat().map((k) => ({
    id: k.id,
    sku: k.sku,
    jenis: k.jenis || "kertas",
    n: k.n,
    price: k.price,
    u: k.u || "buah",
    min: mn(k),
    step: stp(k),
    contoh: !!k.contoh,
    spek: k.spek || [],
    foto: k.foto || "",
    berat: +k.berat || 0,
    sisa: sisa(k),
  })),
});
/* Tingkat stok terhadap batas minimum: 3 habis, 2 sampai batas atau di bawahnya, 1 hampir (sampai 1,5 kali batas) */
const lvStok = (s, b) => (b > 0 ? (s <= 0 ? 3 : s <= b ? 2 : s <= b * 1.5 ? 1 : 0) : 0),
  LV = ["Cukup", "Hampir minimum", "Perlu diisi", "Habis"],
  daftarStok = () => [
    ...papers().map((p) => ({ k: "papers/" + p.id, n: p.n, u: "lembar", s: +p.s || 0, b: +p.min || 0 })),
    ...kat()
      .filter((k) => (k.tipe || "jadi") === "jadi" && !k.contoh)
      .map((k) => ({ k: "catalog/" + k.id, n: k.n, u: k.u || "buah", s: sisa(k), b: +k.bts || 0 })),
  ],
  perluStok = () =>
    daftarStok()
      .map((x) => ({ ...x, lv: x.k[0] === "c" && x.s <= 0 ? 3 : lvStok(x.s, x.b) }))
      .filter((x) => x.lv)
      .sort((a, b) => b.lv - a.lv || a.s / (a.b || 1) - b.s / (b.b || 1));
/* Satu pesan ke admin. Muncul lagi hanya jika ada barang yang tingkatnya memburuk sejak pesan terakhir */
const pesanStok = () => {
  const L = perluStok(),
    m = S.gerak?._kabar?.m || {};
  if (!L.some((x) => x.lv > (m[x.k] || 0))) return [];
  return [
    {
      id: "stok",
      k: "stok",
      ke: "admin",
      judul: "Low stock",
      c: `${L.length} barang`,
      tel: cfg().adm,
      sejak: Date.now(),
      teks: `*Stok perlu diisi*\n${nama()}, ${tgl(Date.now())}\n\n${L.map((x) => `- ${x.n}: ${LV[x.lv].toLowerCase()}, sisa ${nf(x.s)} ${x.u}${x.b ? `, minimum ${nf(x.b)}` : ""}`).join("\n")}\n\nSetelah barang datang, catat di menu Stock, tombol Stock in.`,
    },
  ];
};
const inti = (t) =>
    JSON.stringify([t.usaha, t.wa, t.ppn, t.bank, t.norek, t.anrek, t.qris, t.kirim, t.produk]),
  bedaToko = () => inti(tokoKini()) !== inti(TERBIT);
/* Kurangi stok untuk daftar barang; hasil: tulisan ke penyimpanan, catatan untuk pengembalian, dan kekurangan */
function pakai(it) {
  const m = new Map(),
    log = [],
    kurang = [],
    ambil = (k, id, f, q) => {
      const key = k + "/" + id,
        d = m.get(key)?.[2] || clone(S[k][id]),
        n = Math.min(Math.max(0, +d[f] || 0), q);
      d[f] = (+d[f] || 0) - n;
      m.set(key, [k, id, d]);
      if (n) log.push([k, id, n]);
      return q - n;
    };
  for (const x of it) {
    const k = S.catalog[x.id];
    if (!k || k.tipe === "bebas") continue;
    if (k.tipe === "kertas") {
      if (!S.papers[k.pap]) continue;
      const r = ambil("papers", k.pap, "s", Math.ceil(x.q * (+k.pk || 1) - 1e-9));
      if (r) kurang.push(`${nf(r)} plano ${S.papers[k.pap].n}`);
    } else {
      const r = ambil("catalog", x.id, "stok", x.q);
      if (r) kurang.push(`${nf(r)} ${k.u || ""} ${k.n}`);
    }
  }
  return { w: [...m.values()].filter(([k, id]) => log.some((l) => l[0] === k && l[1] === id)), log, kurang };
}
let T = TERBIT,
  TQ = {},
  TB = { nama: "", tel: "", catatan: "" },
  TF = { q: "", j: "", s: "", f: {}, t: {}, b: innerWidth > 900 },
  TL = "";
const ada = (p) => p.sisa == null || p.sisa >= mn(p),
  maks = (p) => (p.sisa == null ? 1e7 : p.sisa),
  tpilih = () => T.produk.filter((p) => TQ[p.id] > 0),
  ttotal = () => tpilih().reduce((a, p) => a + p.price * TQ[p.id], 0),
  tp = (id) => T.produk.find((p) => p.id === id);
const noWA = (t) => {
  let n = String(t || "").replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n.length > 9 ? n : "";
};
const telOk = (t) =>
  /^((\+?62|0)8\d{8,11}|\+(?!62)[1-9]\d{8,14})$/.test(String(t || "").replace(/[\s().-]/g, ""));
const teksSisa = (p) =>
  p.sisa == null
    ? "Dibuat sesuai pesanan"
    : !ada(p)
      ? p.sisa
        ? `Sisa ${nf(p.sisa)} ${p.u}, di bawah minimum`
        : "Stok habis"
      : `Stok ${nf(p.sisa)} ${p.u}`;
