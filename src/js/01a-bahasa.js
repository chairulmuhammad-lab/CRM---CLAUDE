/* ===== Bahasa tampilan: IN bawaan, EN lewat kamus src/data/bahasa.txt =====
   Kode ditulis dalam bahasa Indonesia. Saat EN dipilih, tulisan di layar diganti lewat kamus, termasuk yang baru muncul.
   Pesan WhatsApp dan laporan tidak ikut berubah, karena CRM dan penerimanya membaca bahasa Indonesia */
const KAMUS = KAMUS_BAHASA,
  PASTI = new Map(),
  POLA = [];
for (const [a, b] of KAMUS)
  if (a.includes("{}")) {
    const n = a.replaceAll("{}", "").length,
      isi = n < 9 ? "((?:(?!, ).)+?)" : "(.+?)"; // Pola pendek berhenti di koma supaya daftar dibaca satu per satu
    const re = new RegExp("^" + a.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replaceAll("{}", isi) + "$", "s");
    POLA.push([re, b, n]);
  } else PASTI.set(a, b);
POLA.sort((x, y) => y[2] - x[2]);
const HARI = {
    Senin: "Monday",
    Selasa: "Tuesday",
    Rabu: "Wednesday",
    Kamis: "Thursday",
    Jumat: "Friday",
    Sabtu: "Saturday",
    Minggu: "Sunday",
  },
  HR = { Sen: "Mon", Sel: "Tue", Rab: "Wed", Kam: "Thu", Jum: "Fri", Sab: "Sat", Min: "Sun" },
  BULAN = {
    Januari: "January",
    Februari: "February",
    Maret: "March",
    Mei: "May",
    Juni: "June",
    Juli: "July",
    Agustus: "August",
    Oktober: "October",
    Desember: "December",
    Agu: "Aug",
    Okt: "Oct",
    Des: "Dec",
  },
  BLN =
    "Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember|Jan|Feb|Mar|Apr|Jun|Jul|Agu|Sep|Okt|Nov|Des",
  reTgl = new RegExp(`\\b(\\d{1,2}) (${BLN})\\b`, "g"),
  reBulan = new RegExp(`^(${BLN})( \\d{4})?$`),
  reHari = new RegExp(`^(${Object.keys(HARI).join("|")}|${Object.keys(HR).join("|")}), (?=\\d)`);
const tanggalEN = (s) =>
  s
    .replace(reHari, (_, h) => (HARI[h] || HR[h]) + ", ")
    .replace(reTgl, (_, d, b) => `${d} ${BULAN[b] || b}`)
    .replace(reBulan, (_, b, y) => (BULAN[b] || b) + (y || ""));
function kamus(s, dalam = 0) {
  const x = PASTI.get(s);
  if (x) return x;
  if (dalam > 6) return s;
  for (const [re, b] of POLA) {
    const m = s.match(re);
    if (m) {
      let i = 0;
      return b.replace(/\{(\d?)\}/g, (_, n) => kamus(m[n ? +n : ++i], dalam + 1));
    }
  }
  const t = tanggalEN(s);
  if (t !== s) return kamus(t, dalam + 1);
  if (/, |\. /.test(s))
    return s
      .split(/(, |\. )/)
      .map((p, i) => (i % 2 || !p ? p : kamus(p, dalam + 1)))
      .join("");
  return s;
}
/* Satu tulisan ke bahasa yang sedang dipakai */
const bhs = (s) => {
  if (BHS !== "en" || !/[A-Za-z]/.test(s)) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return m[1] + kamus(m[2].replace(/\s+/g, " ")) + m[3];
};
let BHS = "in";
try {
  if (localStorage.getItem("bahasa-toko") === "en") BHS = "en";
} catch {}
const ATR = ["aria-label", "placeholder", "title"],
  asalTeks = new WeakMap(),
  asalAtr = new WeakMap(),
  LEWATI = "script,style,textarea,[data-asli]";
function gantiTeks(n) {
  if (!n.parentElement || n.parentElement.closest(LEWATI)) return;
  const p = asalTeks.get(n),
    s = p && p.k === n.data ? p.a : n.data;
  const k = bhs(s);
  if (k !== s || p) asalTeks.set(n, { a: s, k });
  if (n.data !== k) n.data = k;
}
function gantiAtr(e) {
  for (const x of ATR) {
    const v = e.getAttribute(x);
    if (!v) continue;
    const m = asalAtr.get(e) || {},
      s = m[x] && m[x].k === v ? m[x].a : v,
      k = bhs(s);
    if (k !== s || m[x]) {
      m[x] = { a: s, k };
      asalAtr.set(e, m);
    }
    if (v !== k) e.setAttribute(x, k);
  }
}
function gantiSemua(e) {
  if (e.nodeType === 3) return gantiTeks(e);
  if (e.nodeType !== 1 || e.matches("script,style")) return;
  gantiAtr(e);
  e.querySelectorAll("[aria-label],[placeholder],[title]").forEach(gantiAtr);
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) gantiTeks(w.currentNode);
}
const intip = new MutationObserver((L) => {
  if (BHS !== "en") return;
  for (const m of L)
    if (m.type === "childList") m.addedNodes.forEach(gantiSemua);
    else if (m.type === "characterData") gantiTeks(m.target);
    else gantiAtr(m.target);
});
function gambarBahasa() {
  document.documentElement.lang = BHS === "en" ? "en" : "id";
  document.querySelectorAll("[data-bhs]").forEach((b) => {
    const [k, n] = bahasaLain();
    b.dataset.bhs = k;
    b.lang = k === "en" ? "en" : "id";
    b.title = n;
    b.setAttribute("aria-label", n);
    b.setAttribute("aria-checked", String(BHS === "en"));
  });
}
/* Satu sakelar tegak: bulatan di atas berarti IN, di bawah berarti EN. Sekali ketuk pindah ke bahasa lainnya */
const bahasaLain = () => (BHS === "en" ? ["in", "Ganti ke Bahasa Indonesia"] : ["en", "Switch to English"]),
  hurufN = (x, y, w) =>
    `M${x} ${y}h6L${x + w - 6} ${y + 12.5}V${y}h6v19h-6L${x + 6} ${y + 6.5}V${y + 19}h-6z`,
  pilihBahasa = () => {
    const [k, n] = bahasaLain();
    return `<button type="button" class="bhv" role="switch" aria-checked="${BHS === "en"}" data-bhs="${k}" lang="${k === "en" ? "en" : "id"}" aria-label="${n}" title="${n}" data-asli><svg viewBox="0 0 60 40" aria-hidden="true"><rect width="21" height="40" rx="10.5"/><circle cx="10.5" cy="10.5" r="8"/><path class="b1" d="M24 0h6v19h-6z${hurufN(32, 0, 28)}"/><path class="b2" d="M24 21h15v5h-9v2.200h8v4.600h-8V35h9v5H24z${hurufN(41, 21, 19)}"/></svg></button>`;
  };
function setBahasa(k) {
  BHS = k;
  try {
    localStorage.setItem("bahasa-toko", k);
  } catch {}
  gambarBahasa();
  gantiSemua(document.body);
}
/* Tulisan lama memudar ke tulisan baru sekaligus, bukan berganti mendadak. Tanpa dukungan browser, langsung berganti */
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-bhs]"),
    k = b?.dataset.bhs;
  if (!k || k === BHS) return;
  if (
    !document.startViewTransition ||
    document.querySelector("dialog[open]") ||
    matchMedia("(prefers-reduced-motion:reduce)").matches
  )
    return setBahasa(k);
  AKAR.dataset.ganti = "bahasa";
  const t = document.startViewTransition(() => setBahasa(k));
  gantiKe = t;
  t.ready.catch(() => {});
  t.finished
    .catch(() => {})
    .then(() => {
      if (gantiKe === t) delete AKAR.dataset.ganti;
    });
});
let gantiKe = null;
intip.observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ATR,
});
$("#tk-bhs").innerHTML = pilihBahasa();
gambarBahasa();
if (BHS === "en") gantiSemua(document.body);
