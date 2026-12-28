/* Dashboard: yang perlu dikerjakan, kalender bulan, uang harian, dan ringkasan bulan. Semua dari catatan yang sama dengan menu lain */
let KAL = { b: 0, h: "" };
const awalBulan = (t, n = 0) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
  },
  jtk = (n) =>
    n >= 1e6
      ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
      : `${nf(Math.round(n / 1000))} rb`,
  namaBulan = (t) => new Date(t).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
/* Uang hanya untuk peran yang boleh membuka Bookkeeping */
const lihatUang = () => bolehMenu("buku");
function kerjaan() {
  const all = orders(),
    jalan = all.filter((o) => o.st < 4),
    L = [],
    tambah = (n, judul, ket, go, gawat) => n && L.push({ n, judul, ket, go, gawat }),
    nama3 = (A) =>
      A.slice(0, 3)
        .map((x) => x.c || x.n)
        .join(", ") + (A.length > 3 ? `, +${A.length - 3}` : "");
  const cek = all.filter(tunggu),
    lebih = all.filter(over),
    telat = jalan.filter((o) => gap(o.by) > 0),
    kini = jalan.filter((o) => gap(o.by) === 0 || gap(o.by) === -1),
    t30 = all.filter((o) => left(o) && age(o) >= TOL[1]),
    t15 = all.filter((o) => left(o) && age(o) >= TOL[0] && age(o) < TOL[1]),
    stok = perluStok().filter((x) => x.lv > 1),
    c = tutupStatus(hariIsi(Date.now())),
    byr = perluBayar(),
    lewat = byr.filter((r) => gap(r.t) > 0),
    dekat = byr.filter((r) => gap(r.t) <= 0);
  tambah(cek.length, "Cek pembayaran masuk", nama3(cek), "tagihan", 1);
  tambah(lebih.length, "Kembalikan kelebihan bayar", nama3(lebih), "tagihan", 1);
  tambah(telat.length, "Pesanan terlambat", nama3(telat), "pesanan", 1);
  tambah(kini.length, "Target hari ini dan besok", nama3(kini), "pesanan");
  tambah(t30.length, "Tagihan lewat 30 hari", nama3(t30), "tagihan", 1);
  tambah(t15.length, "Tagihan lewat 15 hari", nama3(t15), "tagihan");
  tambah(lewat.length, "Pembayaran lewat jatuh tempo", nama3(lewat), "keluar", 1);
  tambah(dekat.length, "Pembayaran segera jatuh tempo", nama3(dekat), "keluar");
  tambah(stok.length, "Stok perlu diisi", nama3(stok), "stok", 1);
  tambah(semua().length, "Pesan siap dikirim", "Tekan Kirim di menu WhatsApp", "wa");
  tambah(
    c.ada && (!c.x || c.basi) ? 1 : 0,
    c.x ? "Daily closing perlu diulang" : "Daily closing belum dilakukan",
    "Hitung uang di laci setelah toko tutup",
    "buku",
  );
  return L.filter((x) => bolehMenu(x.go));
}
/* Tugas saya: satu baris satu pekerjaan, dengan tombol yang langsung mengerjakannya. Isinya mengikuti peran */
function tugas() {
  const all = orders(),
    L = [],
    uang = bolehMenu("tagihan"),
    kerja = bolehMenu("pesanan"),
    p = peran(),
    ada = (k) => Object.values(S.akses).some((a) => a.ok && a.p === k),
    /* Pesan pembayaran dikirim bendahara dan pesan pesanan dikirim admin, kalau keduanya ada orangnya */
    milik = (q) =>
      !p ||
      p === PERAN.pcl ||
      (/^(inv|x)$/.test(q.k)
        ? p === PERAN.admin || !ada("admin")
        : p === PERAN.bendahara || !ada("bendahara")),
    tambah = (j, ket, tombol, u, gawat) => L.push({ j, ket, tombol, u, gawat }),
    t = (at, id, teks) => `<button data-${at}="${esc(id)}">${teks}</button>`;
  if (pemilik)
    for (const [, m] of Object.entries(S.minta).filter(([id]) => !S.akses[id]?.ok))
      tambah(
        `${m.n || "Seseorang"} meminta akses`,
        "Pilih perannya di menu Access",
        '<a class="bt" href="#akses">Buka</a>',
        1,
      );
  if (uang)
    for (const o of all) {
      if (tunggu(o))
        tambah(
          `Cek pembayaran ${o.c}`,
          `${rp(o.total)}, ${o.no}. Cocokkan dengan mutasi`,
          t("pay", o.id, "Cek"),
          0,
          1,
        );
      else if (over(o))
        tambah(`Kembalikan uang ${o.c}`, `Lebih ${rp(over(o))}, ${o.no}`, t("ref", o.id, "Kembalikan"), 1, 1);
      else if (left(o) && !o.batal && (o.st > 3 || age(o) >= TOL[0]) && !antre(o).some((q) => /^t/.test(q.k)))
        tambah(
          `Tagih ${o.c}`,
          `Sisa ${rp(left(o))}, umur ${age(o)} hari${o.st > 3 ? ", sudah diserahkan" : ""}`,
          t("pay", o.id, "Catat bayar"),
          4,
          age(o) >= TOL[1],
        );
    }
  if (kerja)
    for (const o of all.filter((o) => o.st < 4 && !o.batal)) {
      const n = gap(o.by);
      if (n < -1 && !(o.st === 3 && !left(o))) continue;
      tambah(
        o.st === 0 && !o.desain
          ? `Tunggu desain ${o.c}`
          : o.st === 3
            ? `Serahkan pesanan ${o.c}`
            : `Kerjakan pesanan ${o.c}`,
        `${o.job}. ${n > 0 ? `Terlambat ${n} hari` : n === 0 ? "Target hari ini" : n === -1 ? "Target besok" : "Sudah siap"}`,
        o.st === 0 && !o.desain
          ? t("desain", o.id, "Desain diterima")
          : t(
              "next",
              o.id,
              o.st < 3 ? `Lanjut ke ${TAHAP[o.st + 1]}` : dikirim(o) ? "Sudah dikirim" : "Sudah diambil",
            ),
        n > 0 ? 2 : 3,
        n > 0,
      );
    }
  if (bolehMenu("wa"))
    for (const q of semua().filter(
      (q) => q.k !== "stok" && q.k !== "bayar" && !(q.k[0] === "l" && uang) && milik(q),
    ))
      tambah(
        `Kirim pesan ke ${q.ke === "admin" ? "admin" : q.c}`,
        `${q.judul}${q.tel ? "" : ". Nomor WhatsApp belum ada"}`,
        `<button data-msg="${esc(q.id)}" data-k="${q.k}">Kirim</button>`,
        3,
      );
  if (bolehMenu("keluar"))
    for (const r of perluBayar())
      tambah(
        `Bayar ${r.n}`,
        `${rp(r.j)}, ${kapanBayar(r)}`,
        t("rtb", r.id, "Catat bayar"),
        gap(r.t) > 0 ? 2 : 3,
        gap(r.t) > 0,
      );
  if (bolehMenu("stok")) {
    const P = perluStok().filter((x) => x.lv > 1);
    if (P.length)
      tambah(
        `Isi stok ${nf(P.length)} barang`,
        P.slice(0, 3)
          .map((x) => x.n)
          .join(", ") + (P.length > 3 ? `, +${P.length - 3}` : ""),
        P.length === 1 ? t("in", P[0].k, "Isi stok") : '<a class="bt" href="#stok">Lihat</a>',
        5,
      );
  }
  if (bolehMenu("buku")) {
    const h = hariIsi(Date.now()),
      c = tutupStatus(h);
    if (c.ada && (!c.x || c.basi))
      tambah(
        c.x ? "Ulangi Daily closing" : "Daily closing",
        c.x ? "Ada transaksi tunai setelah hitungan terakhir" : "Hitung uang di laci setelah toko tutup",
        t("tutup2", h, "Hitung kas"),
        6,
      );
  }
  if (cadanganLama())
    tambah(
      "Unduh cadangan minggu ini",
      "Simpan berkasnya di tempat yang hanya Anda buka",
      '<button data-unduh="json">Unduh</button>',
      6,
    );
  return L.map((x, n) => ({ ...x, n })).sort((a, b) => a.u - b.u || a.n - b.n);
}
const kerjaKartu = () => {
  const L = tugas(),
    baris = (x) =>
      `<div class="tg"><span><strong>${esc(x.j)}</strong><small${x.gawat ? ' class="bad"' : ""}>${esc(x.ket)}</small></span>${x.tombol}</div>`,
    n = 6;
  return `<section class="kj"><h2>My tasks${L.length ? ` <small>${nf(L.length)}</small>` : ""}</h2>${
    L.slice(0, n).map(baris).join("") || '<p class="ksg">Tidak ada yang tertunda. Semua sudah beres.</p>'
  }${L.length > n ? `<details data-tgl${TGB ? " open" : ""}><summary>Tampilkan ${nf(L.length - n)} lagi</summary>${L.slice(n).map(baris).join("")}</details>` : ""}</section>`;
};
let TGB = false;
document.addEventListener("toggle", (e) => "tgl" in (e.target.dataset || {}) && (TGB = e.target.open), true);
/* Isi kalender per tanggal: target pesanan, batas tagihan hari ke-15 dan ke-30, serta uang masuk dan keluar */
function isiKalender(a, b) {
  const m = {},
    di = (t) => {
      const h = hariIsi(t);
      return (m[h] = m[h] || { target: [], tagih: [], bayar: [], i: 0, o: 0, trx: 0 });
    };
  for (const o of orders()) {
    if (o.st < 4 && o.by >= a && o.by < b) di(o.by).target.push(o);
    if (left(o))
      for (const n of TOL) {
        const t = plus(o.made, n);
        if (t >= a && t < b) di(t).tagih.push({ o, n });
      }
  }
  if (bolehMenu("keluar"))
    for (const r of rutin())
      for (let x = { ...r }, n = 0; x.t && x.t < b && n < 400; x = { ...x, t: tempoBerikut(x) }, n++)
        if (x.t >= a) di(x.t).bayar.push(x);
  if (lihatUang())
    for (const x of arus(a, b)) {
      const d = di(x.t);
      if (x.n > 0) {
        d.i += x.n;
        d.trx++;
      } else d.o -= x.n;
    }
  return m;
}
const HARI7 = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
function kalender() {
  const kini = hariIsi(Date.now()),
    a = (KAL.b = KAL.b || awalBulan(Date.now())),
    b = awalBulan(a, 1),
    M = isiKalender(a, b),
    n = Math.round((b - a) / 864e5),
    geser = (new Date(a).getDay() + 6) % 7,
    bl = hariIsi(a).slice(0, 7);
  if (KAL.h.slice(0, 7) !== bl) KAL.h = kini.slice(0, 7) === bl ? kini : `${bl}-01`;
  const kotak = Array.from({ length: n }, (_, k) => {
    const h = `${bl}-${String(k + 1).padStart(2, "0")}`,
      x = M[h],
      telat = x?.target.length && h < kini,
      kata = [
        x?.target.length ? `${x.target.length} target` : "",
        x?.tagih.length ? `${x.tagih.length} tagihan` : "",
        x?.bayar.length ? `${x.bayar.length} bayar` : "",
        x?.i ? `cash in ${rp(x.i)}` : "",
        x?.o ? `cash out ${rp(x.o)}` : "",
      ].filter(Boolean);
    return `<button data-kalh="${h}" aria-pressed="${h === KAL.h}"${h === kini ? ' aria-current="date"' : ""} aria-label="${[tgl(tHari(h)), ...kata].join(", ")}"><b>${k + 1}</b>${x?.target.length ? `<i class="kt${telat ? " tl" : ""}">${x.target.length}<span> target</span></i>` : ""}${x?.tagih.length ? `<i class="ktg">${x.tagih.length}<span> tagihan</span></i>` : ""}${x?.bayar.length ? `<i class="kbr">${x.bayar.length}<span> bayar</span></i>` : ""}${x?.i ? `<i class="ku">${jtk(x.i)}</i>` : ""}</button>`;
  }).join("");
  return `<section class="kal"><div class="kah"><h2>${namaBulan(a)}</h2><div>${awalBulan(Date.now()) === a ? "" : '<button class="o" data-kalb="0">Bulan ini</button>'}<button class="o" data-kalb="-1" aria-label="Bulan sebelumnya">‹</button><button class="o" data-kalb="1" aria-label="Bulan berikutnya">›</button></div></div><div class="kad"><div><div class="ka7" aria-hidden="true">${HARI7.map((x) => `<span>${x}</span>`).join("")}</div><div class="kag">${'<span class="ks0"></span>'.repeat(geser)}${kotak}${'<span class="ks0"></span>'.repeat((7 - ((geser + n) % 7)) % 7)}</div><p class="kak"><span><i class="kt">2</i>Target pesanan</span><span><i class="ktg">1</i>Batas tagihan</span>${bolehMenu("keluar") ? '<span><i class="kbr">1</i>Pembayaran rutin</span>' : ""}${lihatUang() ? '<span><i class="ku">1,5 jt</i>Cash in</span>' : ""}</p></div><div class="kar" aria-live="polite">${hariRinci(KAL.h, M[KAL.h])}</div></div></section>`;
}
function hariRinci(h, x) {
  const t = tHari(h),
    baris = (o, ket) =>
      `<div class="bb"><span><strong>${esc(o.c)}</strong><small>${esc(ket)}</small></span><button class="o" data-inv="${esc(o.id)}">Rincian</button></div>`;
  return `<h3>${new Date(t).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</h3>${
    x?.target.length
      ? `<h4>Target pesanan</h4>${x.target.map((o) => baris(o, `${o.job}. ${TAHAP[o.st]}${gap(o.by) > 0 ? `, terlambat ${gap(o.by)} hari` : ""}`)).join("")}`
      : ""
  }${
    x?.tagih.length
      ? `<h4>Batas tagihan</h4>${x.tagih.map(({ o, n }) => baris(o, `Hari ke-${n}, sisa ${rp(left(o))}`)).join("")}`
      : ""
  }${
    x?.bayar.length
      ? `<h4>Pembayaran rutin</h4>${x.bayar.map((r) => `<div class="bb"><span><strong>${esc(r.n)}</strong><small>${rp(r.j)}, ${ULANG[r.u].toLowerCase()}</small></span>${r.t === S.rutin[r.id]?.t ? `<button class="o" data-rtb="${esc(r.id)}">Catat bayar</button>` : ""}</div>`).join("")}`
      : ""
  }${
    x?.i || x?.o
      ? `<h4>Uang</h4><div class="bb"><span>Cash in <small>${x.trx} penerimaan</small></span><span class="num">${rp(x.i)}</span></div><div class="bb"><span>Cash out</span><span class="num">${rp(x.o)}</span></div><button class="o kab" data-kalk="${t}">Buka laporan hari ini</button>`
      : ""
  }${x ? "" : '<p class="ksg">Tidak ada target, tagihan, pembayaran, atau transaksi.</p>'}`;
}
/* Cash in ke atas, cash out ke bawah, dengan skala yang sama */
function uangHarian(a, b, R) {
  if (!R.bagi.length) return '<p class="ksg">Belum ada uang masuk atau keluar di bulan ini.</p>';
  const P = Object.fromEntries(R.bagi.map((x) => [hariIsi(x.t), x])),
    bl = hariIsi(a).slice(0, 7),
    mi = Math.max(0, ...R.bagi.map((x) => x.i)),
    mo = Math.max(0, ...R.bagi.map((x) => x.o)),
    skala = 100 / (mi + mo || 1),
    nol = mo * skala;
  return `<p class="kak"><span><i class="ci"></i>Cash in</span><span><i class="co"></i>Cash out</span></p><p id="cv" class="num">${rp(R.i)} <small>cash in bulan ini</small></p><div class="uh" style="--nol:${nol}%">${Array.from(
    { length: Math.round((b - a) / 864e5) },
    (_, k) => {
      const h = `${bl}-${String(k + 1).padStart(2, "0")}`,
        x = P[h] || { i: 0, o: 0 };
      return `<button data-uh="${h}" data-i="${x.i}" data-o="${x.o}" aria-label="${tgl(tHari(h))}, cash in ${rp(x.i)}, cash out ${rp(x.o)}">${x.i ? `<i class="ci" style="height:max(2px,${x.i * skala}%)"></i>` : ""}${x.o ? `<i class="co" style="height:max(2px,${x.o * skala}%)"></i>` : ""}${(k + 1) % 5 === 0 || !k ? `<span>${k + 1}</span>` : ""}</button>`;
    },
  ).join("")}</div>`;
}
/* Perbandingan memakai rentang tanggal yang sama. Tanpa data pembanding, dikatakan belum ada */
function analisa(a, b, R) {
  const kini = Date.now() < b && Date.now() >= a,
    d = new Date(awalBulan(a, -1)),
    panjang = Math.round((a - d.getTime()) / 864e5),
    hr = kini ? Math.min(new Date().getDate(), panjang) : panjang,
    lalu = arus(d.getTime(), new Date(d.getFullYear(), d.getMonth(), hr + 1).getTime())
      .filter((x) => x.n > 0)
      .reduce((s, x) => s + x.n, 0),
    jual = R.L.filter((x) => x.n > 0),
    ramai = R.bagi.slice().sort((x, y) => y.i - x.i)[0],
    beli = {};
  for (const o of orders()) {
    const k = !o.batal && noWA(o.tel);
    if (k) beli[k] = (beli[k] || 0) + 1;
  }
  const beda = lalu ? Math.round(((R.i - lalu) / lalu) * 100) : 0,
    h = stokHabis(),
    L = [
      [
        "Net cash",
        `${R.net < 0 ? "−" : ""}${rp(Math.abs(R.net))}`,
        `Cash in ${rp(R.i)}, cash out ${rp(R.o)}`,
      ],
      [
        "Dibanding bulan lalu",
        lalu ? `${beda > 0 ? "+" : beda < 0 ? "−" : ""}${nf(Math.abs(beda))}%` : "Belum ada",
        lalu ? `Tanggal 1 sampai ${hr}, bulan lalu ${rp(lalu)}` : "Belum ada catatan bulan lalu",
      ],
      [
        "Rata-rata penerimaan",
        jual.length ? rp(Math.round(R.i / jual.length)) : "Belum ada",
        `${nf(jual.length)} penerimaan`,
      ],
      ["Hari paling ramai", ramai?.i ? tgl(ramai.t) : "Belum ada", ramai?.i ? rp(ramai.i) : ""],
      [
        "Pelanggan kembali",
        nf(Object.values(beli).filter((x) => x > 1).length),
        `Dari ${nf(Object.keys(beli).length)} pelanggan sejak awal`,
      ],
    ];
  const maju = rutin().filter((r) => gap(r.t) >= -30);
  if (maju.length)
    L.push([
      "Harus dibayar 30 hari ke depan",
      rp(maju.reduce((s, r) => s + r.j, 0)),
      `${nf(maju.length)} pembayaran rutin, termasuk yang lewat`,
    ]);
  if (h)
    L.push([
      "Stok paling cepat habis",
      `±${nf(h.hari)} hari`,
      `${h.n}, dari pemakaian ${nf(h.dari)} hari terakhir`,
    ]);
  return L.map(
    ([t, n, k]) =>
      `<div class="bb an"><span>${t}<small>${esc(k)}</small></span><span class="num">${esc(n)}</span></div>`,
  ).join("");
}
/* Perkiraan habis hanya disebut setelah ada catatan sedikitnya 7 hari */
function stokHabis() {
  const G = semuaGerak(Date.now() - 30 * 864e5).filter((x) => /^(Pesanan|Cashier)/.test(x.j)),
    dari = G.length ? Math.floor((Date.now() - G.at(-1).t) / 864e5) : 0,
    keluar = {};
  if (dari < 7) return null;
  for (const x of G) keluar[x.k] = (keluar[x.k] || 0) - x.q;
  return daftarStok()
    .filter((x) => x.s > 0 && keluar[x.k] > 0)
    .map((x) => ({ n: x.n, dari, hari: Math.max(1, Math.floor(x.s / (keluar[x.k] / dari))) }))
    .sort((x, y) => x.hari - y.hari)[0];
}
const terlaris = (R) => {
  const mx = Math.max(1, ...R.laku.map((x) => x.t));
  return (
    R.laku
      .map(
        (x) =>
          `<div class="tl5"><span>${esc(x.n)} <small>${nf(x.q)} ${esc(x.u)}</small></span><span class="num">${rp(x.t)}</span><i style="width:${Math.max(1, (x.t / mx) * 100)}%"></i></div>`,
      )
      .join("") || '<p class="ksg">Belum ada barang terjual di bulan ini.</p>'
  );
};
const bulanKartu = () => {
  if (!lihatUang()) return "";
  const a = KAL.b,
    b = awalBulan(a, 1),
    R = rekap("month", a),
    n = `<small>${namaBulan(a)}</small>`;
  return `<div class="dua"><div><section><h2>Daily cash ${n}</h2>${uangHarian(a, b, R)}</section><section><h2>Top products ${n}</h2>${terlaris(R)}</section></div><section><h2>Insights ${n}</h2>${analisa(a, b, R)}</section></div>`;
};
document.addEventListener("click", (e) => {
  const d = e.target.closest?.("button")?.dataset;
  if (!d) return;
  const fokus = (s) => $(s)?.focus({ preventScroll: true });
  if (d.kalb) {
    KAL = { b: +d.kalb ? awalBulan(KAL.b, +d.kalb) : 0, h: "" };
    draw();
    fokus(`[data-kalb="${d.kalb}"]`);
  }
  if (d.kalh || d.uh) {
    KAL.h = d.kalh || d.uh;
    draw();
    fokus(d.kalh ? `[data-kalh="${d.kalh}"]` : `[data-uh="${d.uh}"]`);
  }
  if (d.kalk) {
    BK = { j: "day", t: +d.kalk };
    location.hash = "buku";
  }
});
for (const j of ["pointerover", "focusin"])
  document.addEventListener(j, (e) => {
    const d = e.target.closest?.("[data-uh]")?.dataset;
    if (d)
      $("#cv").innerHTML = `${rp(+d.i)} <small>cash in ${tgl(tHari(d.uh))}, cash out ${rp(+d.o)}</small>`;
  });
