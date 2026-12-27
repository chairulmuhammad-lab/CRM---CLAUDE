const DEF = DATA_AWAL;
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
const nf = (n) => Math.round(n).toLocaleString("id-ID"),
  rp = (n) => "Rp " + nf(n),
  jt = (n) =>
    n >= 1e6 ? "Rp " + (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : rp(n);
const day = (o) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + o);
    return d.getTime();
  },
  gap = (t) => Math.round((day(0) - t) / 864e5),
  tgl = (t) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const clone = (o) => JSON.parse(JSON.stringify(o)),
  link = (u) =>
    /^https?:\/\//.test(u || "") ? `<a href="${esc(u)}" target="_blank" rel="noopener">Sumber</a>` : "";
const IC = {
  kasir: "M3 9h18v11H3zM6 9V4h9v5M7 13h2M11 13h2M15 13h2M7 16.500h2M11 16.500h6",
  keluar: "M4 7h16v12H4zM4 11h16M15 15h2M12 3v4M9.500 4.500L12 7l2.500-2.500",
  buku: "M5 4h14v16H5zM9 4v16M12 9h4M12 13h4",
  kirim: "M2 6h12v10H2zM14 10h4l3 3v3h-7zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  akses:
    "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c.5-7 12.500-7 13 0M17 11v-1.500a2 2 0 0 1 4 0V11M16 11h6v6h-6z",
  tim: "M3 5h12v9H8l-3 3v-3H3zM18 9h3v9h-2v3l-3-3h-6v-1",
  tanya: "M4 5h16v12h-9l-4 3.500V17H4zM8 9.500h8M8 12.500h5",
  ringkasan: "M4 4h6v7H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 15h6v5H4z",
  pesanan: "M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z",
  checkout: "M6 3h9l4 4v14H6zM12.5 10v7M9 13.500h7",
  tagihan: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  stok: "M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5",
  kontak: "M5 3h14v18H5zM12 11a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M8 17c.5-4 7.500-4 8 0",
  katalog: "M4 9l1.500-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6",
  wa: "M4 20l1.300-4A8 8 0 1 1 8 18.700zM9 10h6M9 13h4",
  tarif: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
};
const TAUTAN = "https://claude.ai/artifact/75efQbT5kVkYxDz9VE9VTo#toko";
/* Terkunci sampai akunnya terbaca */
let pemilik = false,
  saya = "",
  izin = false;
/* Delapan menu harian mengikuti urutan transaksi. Sisanya jarang dipakai dan dibuka lewat More */
const MENU = [
    ["ringkasan", "Dashboard"],
    ["tanya", "Ask"],
    ["tim", "Team chat"],
    ["kasir", "Cashier"],
    ["wa", "WhatsApp"],
    ["tagihan", "Invoices"],
    ["pesanan", "Orders"],
    ["keluar", "Expenses"],
    ["buku", "Bookkeeping"],
    ["stok", "Stock"],
    ["katalog", "Catalog"],
    ["kirim", "Shipping"],
    ["akses", "Access"],
    ["checkout", "Custom order"],
    ["tarif", "Rates"],
    ["kontak", "Contacts"],
  ],
  HARIAN = MENU.slice(0, 10).map((m) => m[0]),
  KEPALA = {
    Sales: ["kasir", "wa", "tagihan", "pesanan"],
    Finance: ["keluar", "buku"],
    Goods: ["stok", "katalog", "kirim"],
  };
const KURIR = { jne: "JNE", jnt: "J&T", tiki: "TIKI" },
  SULSEL = [
    "Kota Makassar",
    "Kota Parepare",
    "Kota Palopo",
    ...[
      "Bantaeng",
      "Barru",
      "Bone",
      "Bulukumba",
      "Enrekang",
      "Gowa",
      "Jeneponto",
      "Kepulauan Selayar",
      "Luwu",
      "Luwu Timur",
      "Luwu Utara",
      "Maros",
      "Pangkajene dan Kepulauan",
      "Pinrang",
      "Sidenreng Rappang",
      "Sinjai",
      "Soppeng",
      "Takalar",
      "Tana Toraja",
      "Toraja Utara",
      "Wajo",
    ].map((x) => "Kabupaten " + x),
  ];
const dikirim = (j) => !!j.kirim && !/^ambil/i.test(j.kirim.via),
  TAHAP = ["Design", "Print", "Finishing", "Ready"],
  HASIL = ["Aktif", "Tidak diangkat", "Nomor salah", "Tutup"];
/* ref: pola untuk mencari harga acuan yang sejenis */
const PROD = {
  brosur4: ["Brosur A4", 21, 29.7, /brosur.*(a4)|brosur (2|lipat)/i],
  brosur5: ["Brosur A5", 14.8, 21, /brosur a5/i],
  nama: ["Kartu nama", 9, 5.5, /kartu nama/i],
  undangan: ["Undangan 15 × 21", 15, 21, /undangan/i],
  kop: ["Kop surat A4", 21, 29.7, /kop logo/i],
  poster: ["Poster A3", 29.7, 42, /^poster/i],
  sertifikat: ["Sertifikat A4", 21, 29.7, /sertifikat.*sisi/i],
  kertas: ["Kertas plano tanpa cetak", 0, 0, null],
};
const RATE = [
  ["plat", "Plat per warna", "Rp"],
  ["cmin", "Ongkos cetak minimum per warna per sisi", "Rp"],
  ["cinc", "Lembar cetak yang tercakup minimum", "lembar"],
  ["cdruk", "Kelebihan per lembar per warna", "Rp"],
  ["lam", "Laminasi per lembar A3+ per sisi", "Rp"],
  ["wmin", "Cadangan kertas minimum", "plano"],
  ["wpct", "Cadangan kertas", "%"],
  ["tepi", "Tepi yang tidak tercetak", "cm"],
  ["marg", "Margin", "%"],
];
const BAGI = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 8: [2, 4] };
let db = null,
  demo = false,
  ready = false,
  S = {
    config: null,
    papers: {},
    orders: {},
    kasir: {},
    keluar: {},
    tutup: {},
    opname: {},
    gerak: {},
    rutin: {},
    calls: {},
    catalog: {},
    akses: {},
    minta: {},
    ongkir: {},
  },
  REF = { contacts: null, prices: null },
  undo = null,
  tm,
  dirty = false;
let U = { flt: "Semua", q: "", kt: "percetakan", kq: "", kf: "Semua", kn: 20, pq: "", pn: 12 };
let F = {
  c: "",
  tel: "",
  prod: "brosur4",
  pap: "ap150",
  qty: 1000,
  w1: 4,
  w2: 4,
  lam: 0,
  bag: 4,
  by: 5,
  dp: 0,
  dm: "Cash",
  price: "",
};
const cfg = () => S.config || DEF.cfg,
  R = (k) => cfg().rates[k] || DEF.cfg.rates[k];
const orders = () => Object.entries(S.orders).map(([id, o]) => ({ id, ...o })),
  papers = () =>
    Object.entries(S.papers)
      .map(([id, p]) => ({ id, ...p }))
      .sort((a, b) => a.n.localeCompare(b.n, "id", { numeric: true }));
