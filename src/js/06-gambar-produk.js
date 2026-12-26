/* ===== Toko: tampilan pembeli. Datanya salinan di <script id="toko-data"> supaya bisa dibuka tanpa login ===== */
const TERBIT = JSON.parse($("#toko-data").textContent);
const JENIS = {
  kartu: ["Kartu nama", "#d6d6d6"],
  brosur: ["Brosur atau undangan", "#ececec"],
  nota: ["Nota atau buku", "#dedede"],
  spanduk: ["Spanduk", "#c9c9c9"],
  kertas: ["Kertas", "#1a1a1a"],
};
const garis = (x, y, w, n, c = "#a3a3a3", g = 9) =>
  Array.from(
    { length: n },
    (_, i) => `<path d="M${x} ${y + i * g}h${i == n - 1 ? w * 0.6 : w}" stroke="${c}" stroke-width="3"/>`,
  ).join("");
const GAMBAR = {
  kartu: () =>
    `<g class="mv k1"><g transform="rotate(-9 200 125)"><path d="M112 88h180v108H112z" fill="#b8b8b8"/><path d="M106 80h180v108H106z" fill="#fff"/><path d="M106 80h180v108H106z" fill="none" stroke="#b8b8b8"/><path d="M106 80h52v108h-52z" fill="#111111"/><circle cx="132" cy="134" r="13" fill="#fae621"/>${garis(176, 112, 84, 1, "#111111")}${garis(176, 140, 92, 3, "#a3a3a3")}</g></g><g class="mv k2"><g transform="rotate(7 280 170)"><path d="M214 128h150v90H214z" fill="#111111"/><circle cx="289" cy="173" r="19" fill="#fae621"/></g></g>`,
  brosur: () =>
    `<g class="mv b2"><path d="M240 60l72-18v158l-72 18z" fill="#3d3d3d"/><circle cx="276" cy="116" r="20" fill="#fae621"/></g><path d="M168 42l72 18v158l-72-18z" fill="#e4e4e4"/><g transform="skewY(14) translate(0 -44)">${garis(180, 68, 46, 9, "#8a8a8a", 14)}</g><g class="mv b1"><path d="M96 60l72-18v158l-72 18z" fill="#fff"/><path d="M96 60l72-18v62l-72 18z" fill="#111111"/><g transform="skewY(-14) translate(0 24)">${garis(108, 132, 48, 5, "#a3a3a3", 12)}</g></g>`,
  nota: () =>
    `<path d="M136 62h150v156H136z" fill="#a8a8a8"/><path d="M126 52h150v156H126z" fill="#c4c4c4"/><path d="M116 42h150v156H116z" fill="#fff"/><path d="M116 42h150v20H116z" fill="#111111"/><path d="M130 82h122M130 104h122M130 126h122M130 148h122M130 170h122M206 82v88" stroke="#a3a3a3" stroke-width="2" fill="none"/><g fill="none" stroke="#111111" stroke-width="3" stroke-linecap="round"><path class="mv n1" pathLength="1" d="M136 97c5-7 8 3 12-2s7 5 11 0 8 4 12-1 7 4 11 0 7 2 10 1"/><path class="mv n2" pathLength="1" d="M136 119c5-7 8 3 12-2s7 5 11 0 8 4 12-1 7 4 11 0 7 2 10 1"/></g><path d="M212 184h40" stroke="#fae621" stroke-width="6"/><path class="mv n3" d="M301 86l10 6-52 96-13 8 2-15z" fill="#111111"/>`,
  spanduk: () =>
    `<path d="M62 30v200M338 30v200" stroke="#6b6b6b" stroke-width="7"/><path d="M62 66l24 12M62 176l24-12" stroke="#fff" stroke-width="2"/><g class="mv s1"><path d="M338 66l-24 12M338 176l-24-12" stroke="#fff" stroke-width="2"/><path d="M84 76q116 16 232 0v90q-116 16-232 0z" fill="#3d3d3d"/><path d="M84 76q46 6 78 7v90q-40-2-78-7z" fill="#fae621"/><circle cx="123" cy="125" r="21" fill="#111111"/><g class="mv s2"><path d="M184 112h106M184 138h70" stroke="#fff" stroke-width="10"/></g></g>`,
  kertas: () =>
    `${Array.from({ length: 19 }, (_, i) => `<path d="M${104 + ((i * 7) % 5)} ${204 - i * 6}h194v4.500h-194z" fill="${i % 2 ? "#e9e9e9" : "#fff"}"/>`).join("")}<path d="M302 92l46-36v112l-46 38z" fill="#c8c8c8"/><path d="M168 92h66v116h-66z" fill="#fae621"/><path d="M106 90l52-34h188l-46 34z" fill="#fff"/><path d="M168 90l46-34h62l-42 34z" fill="#fff27a"/>${[1, 2, 3].map((n) => `<g class="mv p${n}"><path d="M106 90l52-34h188l-46 34z" fill="#fff" stroke="#c8c8c8"/></g>`).join("")}<path class="mv p4" d="M168 90l46-34h62l-42 34z" fill="#fff27a"/>`,
};
const BINGKAI = {
  kartu: "86 50 292 184",
  brosur: "74 30 260 200",
  nota: "96 28 240 202",
  spanduk: "44 16 312 228",
  kertas: "82 36 286 188",
};
const pic = (p) => {
  const j = JENIS[p.jenis] ? p.jenis : "kertas";
  return `<div class="pic" style="--f:${JENIS[j][1]}">${/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.foto || "") ? `<img src="${p.foto}" alt="${esc(p.n)}">` : `<svg style="--w:-${Date.now() % 6000}ms;--d:${-1200 * Object.keys(BINGKAI).indexOf(j)}ms" viewBox="${BINGKAI[j]}" preserveAspectRatio="xMidYMid meet" fill="none" role="img" aria-label="Ilustrasi ${esc(p.n)}">${GAMBAR[j]()}</svg>`}</div>`;
};
