/* ===== Peta dan data wilayah Sulawesi Selatan =====
   Semua data ada di dalam halaman, jadi tidak bergantung pada layanan luar. Sumbernya di src/data/wilayah-sumber.md */
let WIL = null,
  wilJanji = null;
const DATA_WIL = "ISI_WILAYAH";
const TINGKAT = [2, 5, 10]; // panjang kode kabupaten, kecamatan, dan desa
async function bacaWil() {
  const b = Uint8Array.from(atob(DATA_WIL), (c) => c.charCodeAt(0)),
    d = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).json();
  const A = d.a.map((r) => {
    let x = 0,
      y = 0;
    return r.map(([p, q]) => [(x += p) * d.s[0] + d.t[0], (y += q) * d.s[1] + d.t[1]]);
  });
  const cincin = (r) => r.flatMap((i, n) => (i < 0 ? A[~i].slice().reverse() : A[i]).slice(n ? 1 : 0));
  const W = d.w.map(([k, n, pos, g]) => {
    const w = { k, n, pos, g, r: g.flatMap((q) => q.map(cincin)), b: [999, 999, -999, -999] };
    for (const r of w.r)
      for (const [x, y] of r)
        w.b = [Math.min(w.b[0], x), Math.min(w.b[1], y), Math.max(w.b[2], x), Math.max(w.b[3], y)];
    w.kab = d.n[k.slice(0, 2)];
    w.kec = d.n[k.slice(0, 5)];
    w.jenis = k[6] === "1" ? "Kel." : "Desa";
    return w;
  });
  WIL = { A, W, n: d.n };
  isiPilihanWil();
  return WIL;
}
const muatWil = () => (wilJanji ||= bacaWil().catch(() => ((wilJanji = null), null)));

/* ----- Mencocokkan tulisan ----- */
const nw = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, " ")
      .trim(),
  rapat = (s) => nw(s).replace(/ /g, ""),
  polosKab = (s) => rapat(kn(s).replace(/^(kota|kabupaten) /, ""));
const kabWil = (v) => {
  const L = Object.keys(WIL.n).filter((k) => k.length === 2);
  return (
    L.find((k) => rapat(WIL.n[k]) === rapat(kn(v))) || L.find((k) => polosKab(WIL.n[k]) === polosKab(v)) || ""
  );
};
const kecWil = (kab, v) =>
  Object.keys(WIL.n).find((k) => k.length === 5 && k.startsWith(kab) && rapat(WIL.n[k]) === rapat(v)) || "";
const kelWil = (aw, v) => WIL.W.filter((w) => w.k.startsWith(aw) && rapat(w.n) === rapat(v));
const teksWil = (w) => `${w.n}, Kec. ${w.kec}, ${w.kab} ${w.pos}`;
/* Pencarian bebas: "paropo", "barebbo bone", atau kode pos */
function cariWil(v, n = 30) {
  const K = nw(v).split(" ").filter(Boolean);
  if (!WIL || rapat(v).length < 3) return [];
  return WIL.W.map((w) => {
    const s = (w.s ||= " " + nw(`${w.n} ${w.kec} ${w.kab} ${w.pos}`));
    return K.every((x) => s.includes(" " + x))
      ? [(nw(w.n) === nw(v) ? 0 : nw(w.n).startsWith(K[0]) ? 1 : 2) + (w.k.startsWith("71") ? 0 : 0.5), w]
      : null;
  })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n))
    .slice(0, n)
    .map((x) => x[1]);
}
/* Membaca nama wilayah di dalam alamat bebas. Hanya mengisi bila hasilnya satu; kalau ragu, pembeli yang memilih */
function bacaAlamat(t) {
  const s = ` ${nw(t).replace(/\b(kab|kabupaten|kota|kec|kecamatan|kel|kelurahan|ds)\b/g, (x) =>
      x[0] === "d" || /^kel/.test(x) ? "desa" : /^kec/.test(x) ? "kec" : "kab",
    )} `,
    pos = (s.match(/ (9[0-2]\d{3}) /) || [])[1],
    ada = (n, d = "") => s.includes(` ${d}${nw(n)} `),
    kab = kabWil(TB.kota || "");
  const L = WIL.W.map((w) => {
    const kk = nw(w.kab).replace(/^(kota|kabupaten) /, "");
    const desa = ada(w.n),
      kec = ada(w.kec) && (nw(w.kec) !== nw(w.n) || ada(w.kec, "kec ")),
      kabu = ada(kk) || (kab && w.k.startsWith(kab)),
      p = pos === w.pos;
    if (!desa || nw(w.n).length < 4) return null;
    /* Nama desa saja sering sama dengan nama jalan, jadi perlu penguat */
    const n = (ada(w.n, "desa ") ? 2 : 0) + (kec ? 3 : 0) + (kabu ? 2 : 0) + (p ? 3 : 0);
    return n >= 2 ? [n, w] : null;
  })
    .filter(Boolean)
    .sort((a, b) => b[0] - a[0]);
  return L.filter((x) => x[0] === L[0][0]).map((x) => x[1]);
}
/* Koordinat di tautan Google Maps yang panjang. Tautan pendek tidak memuat koordinat */
function titikMaps(u) {
  const m =
    String(u).match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ||
    String(u).match(/[@=\/](-?\d{1,2}\.\d{3,}),\s*(-?\d{2,3}\.\d{3,})/);
  return m ? [+m[2], +m[1]] : null;
}
const dalam = (w, [x, y]) => {
  if (x < w.b[0] || x > w.b[2] || y < w.b[1] || y > w.b[3]) return false;
  let d = false;
  for (const r of w.r)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = r[i],
        [c, e] = r[j];
      if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) d = !d;
    }
  return d;
};
const wilDi = (p) => WIL.W.find((w) => dalam(w, p));

/* ----- Mengisi formulir ----- */
const setAl = (k, v) => {
  TB[k] = v;
  const e = $(`[data-al="${k}"]`);
  if (e) e.value = v;
};
function pakaiWil(w, asal) {
  setAl("kota", w.kab);
  setAl("kec", w.kec);
  setAl("kel", w.n);
  setAl("pos", w.pos);
  $("#kr-cw").value = "";
  csum();
  isiPilihanWil();
  infoWil(
    `Terisi otomatis${asal ? " " + asal : ""}: ${w.jenis} ${teksWil(w)}. Tambahkan jalan dan nomor rumahnya.`,
  );
}
function infoWil(t, salah, pilihan = []) {
  const e = $("#kr-wi");
  e.className = salah ? "wi er" : "wi";
  e.innerHTML =
    esc(t) +
    pilihan
      .map((w) => `<button type="button" class="o" data-wil="${w.k}">${esc(teksWil(w))}</button>`)
      .join("");
  e.hidden = !t;
}
/* Isi daftar kecamatan dan desa sesuai kota yang dipilih */
function isiPilihanWil() {
  if (!WIL) return;
  const kab = kabWil(TB.kota || ""),
    kec = kab && kecWil(kab, TB.kec || ""),
    isi = (id, L) => ($(id).innerHTML = [...new Set(L)].map((x) => `<option value="${esc(x)}">`).join(""));
  isi(
    "#kr-dc",
    kab
      ? Object.keys(WIL.n)
          .filter((k) => k.length === 5 && k.startsWith(kab))
          .map((k) => WIL.n[k])
          .sort()
      : [],
  );
  isi(
    "#kr-dd",
    kab
      ? WIL.W.filter((w) => w.k.startsWith(kec || kab))
          .map((w) => w.n)
          .sort()
      : [],
  );
}
/* Dijalankan setiap kali satu isian alamat selesai diubah */
function periksaWil(k) {
  if (!WIL) return;
  infoWil("");
  const kab = kabWil(TB.kota || "");
  if (k === "peta") {
    const p = titikMaps(TB.peta),
      w = p && wilDi(p);
    if (w) pakaiWil(w, "dari Google Maps");
    return;
  }
  if (k === "det") {
    if (TB.kota && TB.kec && TB.kel) return;
    const L = bacaAlamat(TB.det || "");
    if (L.length === 1) pakaiWil(L[0], "dari alamat");
    else if (L.length > 1)
      infoWil("Nama ini ada di beberapa tempat. Pilih yang benar:", false, L.slice(0, 5));
    return;
  }
  if (k === "kota" && kab) {
    setAl("kota", WIL.n[kab]);
    if (TB.kec && !kecWil(kab, TB.kec)) ["kec", "kel", "pos"].forEach((x) => setAl(x, ""));
  }
  let kec = kab && kecWil(kab, TB.kec || "");
  if (k === "kec" && kec && TB.kel && !kelWil(kec, TB.kel).length)
    ["kel", "pos"].forEach((x) => setAl(x, ""));
  if (k === "kel" && kab && TB.kel) {
    const L = kelWil(kec || kab, TB.kel);
    if (L.length === 1) return pakaiWil(L[0]);
    if (L.length > 1) infoWil("Nama ini ada di beberapa kecamatan. Pilih yang benar:", false, L.slice(0, 5));
  }
  if (k !== "pos" && kec && !TB.pos) {
    const P = new Set(WIL.W.filter((w) => w.k.startsWith(kec)).map((w) => w.pos));
    if (P.size === 1) setAl("pos", [...P][0]);
  }
  csum();
  isiPilihanWil();
  const s = salahWil();
  if (s) infoWil(s, true);
}
/* Ketidakcocokan antara kota, kecamatan, desa, dan kode pos. Di luar Sulawesi Selatan tidak diperiksa */
function salahWil() {
  if (!WIL || !TB.kota) return "";
  const kab = kabWil(TB.kota);
  if (!kab || !TB.kec) return "";
  const kec = kecWil(kab, TB.kec);
  if (!kec) return `Kecamatan ${TB.kec} tidak ada di ${WIL.n[kab]}. Pilih dari daftar atau peta.`;
  const L = TB.kel ? kelWil(kec, TB.kel) : [];
  if (TB.kel && !L.length)
    return `${TB.kel} tidak ada di Kecamatan ${WIL.n[kec]}. Pilih dari daftar atau peta.`;
  const P = (L.length ? L : WIL.W.filter((w) => w.k.startsWith(kec))).map((w) => w.pos);
  if (TB.pos && !P.includes(TB.pos.trim()))
    return `Kode pos ${TB.pos} tidak cocok. ${L.length ? `${L[0].n} memakai ${P[0]}.` : `Cek lagi kode pos ${WIL.n[kec]}.`}`;
  return "";
}

/* ----- Peta: kabupaten, lalu kecamatan, lalu desa ----- */
let PT = null; // { aw: kode wilayah induk, w: desa terpilih }
const warnaNyata = (v) => {
  const e = document.createElement("i");
  e.style.color = `var(${v})`;
  $("#tk-peta").append(e);
  const c = getComputedStyle(e).color;
  e.remove();
  return c;
};
async function bukaPeta() {
  const d = $("#tk-peta");
  if (!d.open) d.showModal();
  $("#pt-ket").textContent = "Memuat peta…";
  if (!(await muatWil())) {
    $("#pt-ket").textContent = "Peta tidak bisa dibuka di browser ini. Pakai pencarian atau isi sendiri.";
    return;
  }
  const kab = kabWil(TB.kota || "");
  PT = { aw: (kab && kecWil(kab, TB.kec || "")) || kab, w: null };
  gambarPeta();
}
/* Pulau yang sangat jauh tidak ikut menentukan bingkai, supaya daratan utama cukup besar untuk diketuk */
const inti2 = (D) => {
  const P = D.map((w) => [(w.b[0] + w.b[2]) / 2, (w.b[1] + w.b[3]) / 2]),
    tengah = (i) => P.map((p) => p[i]).sort((a, b) => a - b)[P.length >> 1],
    x = tengah(0),
    y = tengah(1),
    J = P.map((p) => Math.hypot(p[0] - x, p[1] - y)),
    batas = [...J].sort((a, b) => a - b)[Math.floor(J.length * 0.8)] * 2.2;
  return batas ? D.filter((_, i) => J[i] <= batas) : D;
};
const PENDEK = {
  "Pangkajene dan Kepulauan": "Pangkep",
  "Sidenreng Rappang": "Sidrap",
  "Kepulauan Selayar": "Selayar",
};
function gambarPeta() {
  const c = $("#pt-c");
  if (!PT || !WIL || !c.clientWidth) return;
  const { aw } = PT,
    pj = aw.length === 0 ? 2 : aw.length === 2 ? 5 : 10,
    D = WIL.W.filter((w) => w.k.startsWith(aw) && w.r.length),
    /* Tampilan awal memusat ke daratan; pulau jauh tetap ada saat kabupatennya dibuka */
    U = aw ? inti2(D) : D.filter((w) => w.b[1] > -6.6 && w.b[0] > 118.9),
    b = U.reduce(
      (a, w) => [
        Math.min(a[0], w.b[0]),
        Math.min(a[1], w.b[1]),
        Math.max(a[2], w.b[2]),
        Math.max(a[3], w.b[3]),
      ],
      [999, 999, -999, -999],
    ),
    lb = c.clientWidth,
    tg = c.clientHeight,
    dp = Math.min(3, devicePixelRatio || 1),
    sk = Math.min((lb - 24) / (b[2] - b[0]), (tg - 24) / (b[3] - b[1])),
    ox = (lb - (b[2] - b[0]) * sk) / 2,
    oy = (tg - (b[3] - b[1]) * sk) / 2,
    X = (x) => ox + (x - b[0]) * sk,
    Y = (y) => oy + (b[3] - y) * sk,
    g = c.getContext("2d");
  c.width = lb * dp;
  c.height = tg * dp;
  g.setTransform(dp, 0, 0, dp, 0, 0);
  const [cInk, cField, cCard, cMut] = ["--ink", "--field", "--card", "--mut"].map(warnaNyata),
    jalur = (r) => r.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
  g.clearRect(0, 0, lb, tg);
  g.fillStyle = cField;
  g.beginPath();
  D.forEach((w) => w.r.forEach(jalur));
  g.fill("evenodd");
  if (PT.w) {
    g.fillStyle = "#fde622";
    g.beginPath();
    PT.w.r.forEach(jalur);
    g.fill("evenodd");
  }
  /* Garis batas: busur yang dipakai dua wilayah berbeda, atau tepi luar */
  const M = new Map();
  for (const w of D)
    for (const q of w.g)
      for (const r of q)
        for (const i of r) {
          const n = i < 0 ? ~i : i,
            id = w.k.slice(0, pj),
            l = M.get(n);
          M.set(n, l === undefined ? id : l === id ? null : "batas");
        }
  g.strokeStyle = cMut;
  g.lineWidth = 0.9;
  g.lineJoin = "round";
  g.beginPath();
  for (const [n, v] of M) if (v !== null) jalur(WIL.A[n]);
  g.stroke();
  /* Label di tengah tiap wilayah; yang bertabrakan dilewati, dimulai dari wilayah terbesar */
  const Gp = {};
  for (const w of D) {
    const id = w.k.slice(0, pj),
      z = (Gp[id] ||= { id, a: 0, x: 0, y: 0, b: [999, 999, -999, -999] });
    let L = 0,
      cx = 0,
      cy = 0;
    const r = w.r.reduce((m, q) => (q.length > m.length ? q : m), []);
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
      L += f;
      cx += (r[j][0] + r[i][0]) * f;
      cy += (r[j][1] + r[i][1]) * f;
    }
    if (!L) continue;
    const a = Math.abs(L / 2);
    z.a += a;
    z.x += (cx / (3 * L)) * a;
    z.y += (cy / (3 * L)) * a;
    z.b = [
      Math.min(z.b[0], w.b[0]),
      Math.min(z.b[1], w.b[1]),
      Math.max(z.b[2], w.b[2]),
      Math.max(z.b[3], w.b[3]),
    ];
  }
  const nama = (id) => (pj === 10 ? WIL.W.find((w) => w.k === id).n : WIL.n[id].replace(/^Kabupaten /, "")),
    label = (id) => PENDEK[nama(id)] || nama(id),
    T = Object.values(Gp).map((z) => ({ ...z, X: X(z.x / z.a), Y: Y(z.y / z.a) })),
    kotak = [];
  g.font = `600 ${lb < 420 ? 12 : 13}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 3;
  g.strokeStyle = cCard;
  g.fillStyle = cInk;
  for (const z of T.sort((a, b) => /^Kota /.test(nama(b.id)) - /^Kota /.test(nama(a.id)) || b.a - a.a)) {
    if (z.X < 0 || z.X > lb || z.Y < 0 || z.Y > tg) continue;
    const t = label(z.id),
      l = g.measureText(t).width + 6,
      x = Math.min(lb - l / 2 - 2, Math.max(l / 2 + 2, z.X)),
      k = [x - l / 2, z.Y - 8, x + l / 2, z.Y + 8];
    if (kotak.some((q) => k[0] < q[2] && k[2] > q[0] && k[1] < q[3] && k[3] > q[1])) continue;
    kotak.push(k);
    g.strokeText(t, x, z.Y);
    g.fillText(t, x, z.Y);
  }
  Object.assign(PT, { balik: (px, py) => [(px - ox) / sk + b[0], b[3] - (py - oy) / sk], T, pj, D, sk });
  $("#pt-jln").innerHTML = [
    ["", "Sulawesi Selatan"],
    ...TINGKAT.slice(0, 2)
      .filter((n) => aw.length >= n)
      .map((n) => [aw.slice(0, n), WIL.n[aw.slice(0, n)]]),
  ]
    .map(([k, n], i, L) =>
      i === L.length - 1
        ? `<b>${esc(n)}</b>`
        : `<button type="button" class="tx" data-pt="${k}">${esc(n)}</button><span aria-hidden="true">›</span>`,
    )
    .join("");
  $("#pt-ket").textContent = PT.w
    ? `${PT.w.jenis} ${teksWil(PT.w)}`
    : ["Ketuk kabupaten atau kota Anda.", "Ketuk kecamatan Anda.", "Ketuk desa atau kelurahan Anda."][
        TINGKAT.indexOf(pj)
      ];
  $("#pt-ok").hidden = !PT.w;
  /* Pilihan yang sama dalam bentuk daftar, untuk papan ketik dan wilayah yang terlalu kecil diketuk */
  $("#pt-s").innerHTML =
    `<option value="">${["Atau pilih dari daftar", "Atau pilih kecamatan", "Atau pilih desa"][TINGKAT.indexOf(pj)]}</option>` +
    [...new Set(WIL.W.filter((w) => w.k.startsWith(aw)).map((w) => w.k.slice(0, pj)))]
      .map((id) => [pj === 10 ? WIL.W.find((w) => w.k === id).n : WIL.n[id], id])
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([n, id]) => `<option value="${id}"${PT.w?.k === id ? " selected" : ""}>${esc(n)}</option>`)
      .join("");
}
const pilihPt = (id) => {
  if (id.length === 10) PT.w = WIL.W.find((w) => w.k === id);
  else Object.assign(PT, { aw: id, w: null });
  gambarPeta();
};
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button,#pt-c");
  if (!b) return;
  if (b.id === "pt-c" && PT?.balik) {
    const r = b.getBoundingClientRect(),
      px = e.clientX - r.left,
      py = e.clientY - r.top,
      /* Kota kecil seperti Parepare sulit diketuk, jadi labelnya ikut bisa diketuk */
      dekat = PT.T.map((z) => [Math.hypot(z.X - px, z.Y - py), z, Math.sqrt(z.a) * PT.sk])
        .filter((x) => x[2] < 34 && x[0] < 22)
        .sort((a, b) => a[0] - b[0])[0],
      p = PT.balik(px, py),
      w = PT.D.find((w) => dalam(w, p));
    if (dekat) pilihPt(dekat[1].id);
    else if (w) pilihPt(w.k.slice(0, PT.pj));
  }
  if (b.id === "kr-pt") bukaPeta();
  if ("pt" in b.dataset) pilihPt(b.dataset.pt);
  if (b.id === "pt-ok" && PT?.w) {
    pakaiWil(PT.w, "dari peta");
    $("#tk-peta").close();
    $("#kr-det").focus();
  }
  if (b.dataset.wil) pakaiWil(WIL.W.find((w) => w.k === b.dataset.wil));
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "pt-s" && t.value) pilihPt(t.value);
  if (t.dataset?.al) muatWil().then(() => periksaWil(t.dataset.al));
});
document.addEventListener("focusin", (e) => e.target.closest?.("#kr-al") && muatWil());
addEventListener("resize", () => $("#tk-peta").open && gambarPeta());
