/* Alasan pembatalan, laporan harian PDF, cadangan mingguan, dan daftar pembatalan bulanan di Google Drive */
const ALASAN = [
    "Pembeli berubah pikiran",
    "Tidak jadi bayar",
    "Stok habis",
    "Salah catat",
    "Hanya percobaan",
    "Lainnya",
  ],
  UJI = "Hanya percobaan",
  oleh = () => (pemilik ? "Pemilik" : S.akses[saya]?.n || "Admin");
/* Pesanan yang uangnya sudah tercatat tidak bisa disebut percobaan oleh admin, karena itu menghapus uang masuk */
const pilihAlasan = (boleh = true) =>
  `<fieldset class="als"><legend>Alasannya</legend>${ALASAN.filter((a) => boleh || a !== UJI)
    .map((a) => `<label><input type="radio" name="al" value="${a}">${a}</label>`)
    .join(
      "",
    )}</fieldset><label>Keterangan<input id="al-c" maxlength="120"></label><p class="bad" id="al-g" role="alert"></p>`;
function bacaAlasan() {
  const al = $('#dlg [name="al"]:checked')?.value,
    alc = $("#al-c")?.value.trim() || "",
    salah = !al ? "Pilih alasannya dulu." : al === "Lainnya" && !alc ? "Tulis alasannya di keterangan." : "";
  if ($("#al-g")) $("#al-g").textContent = salah;
  return salah ? null : { al, alc, oleh: oleh() };
}
function daftarBatal(a, b) {
  const di = (t) => t >= a && t < b;
  return [
    ...orders()
      .filter((o) => o.batal && di(o.batal))
      .map((o) => ({
        id: o.id,
        t: o.batal,
        buat: o.made,
        no: o.no,
        c: o.c,
        job: o.job,
        n: o.totalAsal || o.price || 0,
        tahap: TAHAP[o.stAsal] || "Selesai",
        ref: sum(o.refund),
        cara: (o.refund || []).map((r) => r.m || "Transfer").join(", "),
        utang: over(o),
        masuk: sum(o.pays),
        uji: sum(o.paysUji),
        ba: o.ba,
        al: o.al || "",
        alc: o.alc || "",
        oleh: o.oleh || "",
      })),
    ...semuaNota()
      .filter((x) => x.batal && di(x.batal))
      .map((x) => {
        const [, h, id] = x.id.split("/"),
          s = S.kasir[h].s.find((y) => y.id === id);
        return {
          id: x.id,
          t: x.batal,
          buat: x.made,
          no: x.no,
          c: x.c,
          job: x.items.map((i) => `${nf(i.q)} ${i.u || "x"} ${i.n}`).join(", "),
          n: x.total,
          tahap: "Cashier",
          ref: x.total,
          cara: x.pays[0].m,
          utang: 0,
          masuk: x.total,
          uji: 0,
          ba: s.ba,
          al: s.al || "",
          alc: s.alc || "",
          oleh: s.oleh || "",
        };
      }),
  ].sort((x, y) => x.t - y.t);
}
const hitungBatal = (L) => {
  const N = L.filter((x) => x.al !== UJI),
    m = {};
  for (const x of N) m[x.al || "Belum diisi"] = (m[x.al || "Belum diisi"] || 0) + 1;
  return {
    n: N.length,
    t: N.reduce((s, x) => s + x.n, 0),
    uji: L.length - N.length,
    al: Object.entries(m).sort((a, b) => b[1] - a[1]),
  };
};
const batalKartu = (r) => {
  const L = daftarBatal(r.a, r.b),
    h = hitungBatal(L);
  return `<section><h2>Cancelled${L.length ? ` <small>${h.n} pembatalan, ${rp(h.t)}${h.uji ? `. ${h.uji} percobaan tidak dihitung` : ""}</small>` : ""}</h2>${
    L.map(
      (x) =>
        `<div class="wq rw"><span><strong>${esc(x.no)}, ${esc(x.c)}</strong><small>${esc(x.job)}</small><small>${tgl(x.t)}${x.al ? `, ${esc(x.al)}` : ""}${x.alc ? `: ${esc(x.alc)}` : ""}${x.oleh ? `. Oleh ${esc(x.oleh)}` : ""}</small>${x.utang ? `<small class="bad">Belum dikembalikan ${rp(x.utang)}</small>` : ""}</span><span class="num">${rp(x.n)}</span><span class="ta">${x.al ? `<button class="o" data-ba="${esc(x.id)}">Berita acara</button>` : `<button class="o" data-alasan="${esc(x.id)}">Isi alasan</button>`}</span></div>`,
    ).join("") || '<p class="ksg">Tidak ada yang dibatalkan.</p>'
  }${pemilik && L.length && r.j === "month" ? `<p><button class="o" data-batalsimpan="${hariIsi(r.a).slice(0, 7)}">Simpan daftar ke Drive</button></p>` : ""}</section>`;
};
const alasanDlg = (id) =>
  show(
    `<h2 id="dT">Kenapa dibatalkan?</h2>${pilihAlasan(!(S.orders[id]?.pays || []).length || !peran() || peran() === PERAN.pcl)}<div class="act"><button data-alasanya="${esc(id)}">Simpan alasan</button><button class="o" data-x>Tutup</button></div>`,
  );
/* Uang dari pesanan percobaan tidak pernah ada, jadi dikeluarkan dari pembukuan dan disimpan sebagai catatan */
const lepasUji = (o) => {
  if (o.al !== UJI || !(o.pays || []).length) return;
  o.paysUji = o.pays;
  o.pays = [];
  o.refund = [];
};
function simpanAlasan(id, a) {
  dlg.close();
  if (!/^kasir\//.test(id))
    return save(
      [
        upd(id, (o) => {
          Object.assign(o, a);
          lepasUji(o);
        }),
      ],
      "Alasan disimpan",
    );
  const [, h, k] = id.split("/"),
    d = clone(S.kasir[h]);
  Object.assign(
    d.s.find((x) => x.id === k),
    a,
  );
  save([["kasir", h, d]], "Alasan disimpan");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button"),
    d = b?.dataset;
  if (!d) return;
  if (d.alasan) alasanDlg(d.alasan);
  if (d.alasanya) {
    const a = bacaAlasan();
    if (a) aman(() => simpanAlasan(d.alasanya, a), b, ["orders", "kasir"]);
  }
  if (d.batalsimpan) simpanDrive(["batal:" + d.batalsimpan]);
});

/* ----- Berita acara pembatalan: satu PDF tiap pembatalan, dibuat setelah alasannya diisi ----- */
const semuaBatal = () => daftarBatal(0, Infinity),
  sidikBa = (x) => [x.al, x.alc, x.ref, x.utang, x.uji].join("|"),
  perluBa = () => semuaBatal().filter((x) => x.al && x.ba?.v !== sidikBa(x)),
  berkasBa = (x) =>
    `${kodeTgl(x.t)} Berita acara ${x.no} ${x.c === "Pembeli langsung" ? "" : namaBerkas(x.c)}`.trim();
function beritaAcaraPdf(x) {
  const { P, T, garis, blok, muat, selesai } = kertasPdf("Berita acara", "Pembatalan pesanan"),
    w = new Date(x.t),
    tg = (t) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    baris = (a, b) => {
      const L = barisPdf(b, 10, 0, 345);
      muat(L.length * 15 + 8);
      T(KI, P.y, a, 10, ABU);
      for (const l of L) {
        T(200, P.y, l);
        P.y += 15;
      }
      garis(P.y - 5);
      P.y += 11;
    },
    bagian = (n) => {
      muat(60);
      P.y += 12;
      T(KI, P.y, n, 12, { b: 1 });
      garis(P.y + 7, KI, KA, 0, 0.8);
      P.y += 25;
    };
  T(KI, P.y, `Nomor BA-${x.no}`, 12, { b: 1 });
  P.y += 24;
  blok(
    KI,
    `Pada hari ${w.toLocaleDateString("id-ID", { weekday: "long" })}, ${tg(x.t)}, pukul ${w.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}, pesanan di bawah ini dibatalkan.`,
    10.5,
    499,
  );
  bagian("Pesanan");
  baris("Nomor", x.no);
  baris("Pembeli", x.c);
  baris("Barang", x.job);
  baris("Nilai pesanan", rp(x.n));
  baris("Tanggal pesan", tg(x.buat));
  baris("Tahap saat dibatalkan", x.tahap);
  bagian("Alasan");
  baris("Alasan", x.al);
  if (x.alc) baris("Keterangan", x.alc);
  baris("Dibatalkan oleh", x.oleh || "Tidak tercatat");
  bagian("Uang");
  if (x.uji)
    baris("Pesanan percobaan", `${rp(x.uji)} dikeluarkan dari pembukuan karena uangnya tidak pernah ada`);
  else if (!x.masuk) baris("Uang diterima", "Belum ada");
  else {
    baris("Uang diterima", rp(x.masuk));
    baris("Sudah dikembalikan", x.ref ? `${rp(x.ref)}${x.cara ? `, ${x.cara}` : ""}` : "Belum");
    if (x.utang) baris("Masih harus dikembalikan", rp(x.utang));
  }
  muat(130);
  P.y += 24;
  const O = [
    ["Dibuat oleh", x.oleh],
    ["Disetujui oleh", ""],
    ...(x.masuk ? [["Pembeli", x.c === "Pembeli langsung" ? "" : x.c]] : []),
  ];
  O.forEach(([a, n], k) => {
    const kiri = KI + k * 172;
    T(kiri, P.y, a, 10, ABU);
    garis(P.y + 70, kiri, kiri + 150, 0.4, 0.7);
    T(kiri, P.y + 84, barisPdf(n || "Nama:", 10, 0, 150)[0]);
  });
  P.y += 90;
  return selesai(`Berita acara ${x.no}`, `Dibuat dari CRM Pallontara. Tanda tangan diisi setelah dicetak.`);
}
async function simpanBa(mcp, id) {
  const x = semuaBatal().find((y) => y.id === id);
  if (!x?.al) return;
  const ba = { v: sidikBa(x), n: (x.ba?.n || 0) + 1, t: Date.now() };
  await taruh(mcp, "08 Cancelled", x.t, `${berkasBa(x)}${rev(ba.n)}.pdf`, "application/pdf", () =>
    beritaAcaraPdf(x),
  );
  await tandaiDrive(id, "ba", ba);
}
document.addEventListener("click", (e) => {
  const id = e.target.closest?.("button")?.dataset.ba,
    x = id && semuaBatal().find((y) => y.id === id);
  if (x) unduhPdf(berkasBa(x), beritaAcaraPdf(x));
});

/* ----- Laporan harian: setelah closing, atau setelah harinya lewat walaupun belum closing ----- */
const sidikHari = (h) => {
  const r = rentang("day", tHari(h)),
    L = arus(r.a, r.b),
    s = tutupStatus(h);
  return {
    ada: L.length > 0 || !!s.x,
    siap: !!s.x && !s.basi,
    v: [
      s.x?.t || 0,
      s.basi ? 1 : 0,
      L.length,
      L.reduce((a, x) => a + x.n, 0),
      daftarBatal(r.a, r.b).length,
    ].join("|"),
  };
};
function hariArsip() {
  const kini = hariIsi(Date.now()),
    L = [];
  for (let k = 14; k >= 0; k--) {
    const h = hariIsi(day(-k)),
      s = sidikHari(h);
    if (s.ada && (s.siap || h < kini) && S.tutup[h]?.arsip?.v !== s.v) L.push(h);
  }
  return L;
}
/* Kepala, baris, dan bagian yang sama untuk laporan harian dan bulanan */
function alatLaporan(judul, r) {
  const K = kertasPdf(judul, r.nama),
    { P, T, garis, muat } = K,
    m = (n) => (n < 0 ? "-" : "") + rp(Math.abs(n)),
    baris = (a, b, { t = 0, w = 370 } = {}) => {
      const L = barisPdf(a, 10, t, w);
      muat(L.length * 14 + 6);
      if (b) T(KA, P.y, b, 10, { r: 1, b: t });
      for (const l of L) {
        T(KI, P.y, l, 10, { b: t });
        P.y += 14;
      }
      garis(P.y - 4);
      P.y += 10;
    },
    bagian = (n) => {
      muat(60);
      P.y += 14;
      T(KI, P.y, n, 12, { b: 1 });
      garis(P.y + 7, KI, KA, 0, 0.8);
      P.y += 24;
    };
  P.y = 134;
  [
    ["Cash in", r.i],
    ["Cash out", r.o],
    ["Net cash", r.net],
  ].forEach(([a, n], k) => {
    T(KI + k * 170, P.y, a, 10, ABU);
    T(KI + k * 170, P.y + 22, m(n), 17, { b: 1 });
  });
  P.y += 44;
  return { ...K, m, baris, bagian };
}
const kakiLaporan = () =>
  `Dibuat dari CRM ${new Date().toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}. Net cash bukan laba.`;
function laporanPdf(h) {
  const r = rekap("day", tHari(h)),
    { m, baris, bagian, selesai } = alatLaporan("Daily report", r),
    s = tutupStatus(h),
    batal = daftarBatal(r.a, r.b);
  bagian("Daily closing");
  if (!s.x) baris("Belum closing. Uang di laci tidak dihitung hari ini.");
  else {
    if (s.basi) baris("Ada transaksi tunai setelah closing, jadi hitungan ini perlu diulang.", "", { t: 1 });
    baris("Seharusnya di laci", rp(s.x.exp));
    baris("Uang yang dihitung", rp(s.x.hit));
    baris(`Hasil: kas ${beda(s.x.hit - s.x.exp)}`, "", { t: 1 });
    if (s.x.ct) baris(`Penyebab: ${s.x.ct}`);
    if (ambilHari(s.x)) baris("Diambil dari laci", rp(ambilHari(s.x)));
    if (s.x.o) baris("Dihitung oleh", s.x.o);
  }
  if (r.src.length || r.met.length) {
    bagian("Cash in");
    r.src.forEach(([a, n]) => baris(a, m(n)));
    baris(`Cara bayar: ${r.met.map(([a, n]) => `${a} ${m(n)}`).join(", ")}`, "", { w: 495 });
  }
  if (r.kel.length) {
    bagian("Cash out");
    r.kel.forEach(([a, n]) => baris(a, m(Math.abs(n))));
  }
  bagian("Transactions");
  r.L.forEach((x) => baris([x.j, x.k, x.m].filter(Boolean).join(", "), m(x.n)));
  if (!r.L.length) baris("Tidak ada transaksi.");
  if (batal.length) {
    bagian("Cancelled");
    batal.forEach((x) =>
      baris(
        `${x.no}, ${x.c}, ${x.job}. ${x.al || "Alasan belum diisi"}${x.alc ? `: ${x.alc}` : ""}${x.oleh ? `. Oleh ${x.oleh}` : ""}`,
        rp(x.n),
      ),
    );
  }
  if (r.opname.length) {
    bagian("Stock count");
    const D = r.opname.flatMap((x) => x.b.filter((y) => y.hit !== y.sys));
    D.forEach((y) =>
      baris(y.n, `${y.hit < y.sys ? "kurang" : "lebih"} ${nf(Math.abs(y.hit - y.sys))} ${y.u}`),
    );
    if (!D.length) baris("Semua barang yang dihitung cocok.");
  }
  bagian("Orders");
  baris("Pesanan baru", `${r.pes}, senilai ${rp(r.npes)}`);
  baris("Tagihan belum lunas saat laporan dibuat", rp(r.piutang));
  return selesai(`Daily report ${h}`, kakiLaporan());
}
async function simpanLaporan(mcp, h) {
  const { v } = sidikHari(h),
    arsip = { v, n: (S.tutup[h]?.arsip?.n || 0) + 1, t: Date.now() };
  await taruh(
    mcp,
    "03 Daily report",
    tHari(h),
    `${h.replaceAll("-", "")} Daily report${rev(arsip.n)}.pdf`,
    "application/pdf",
    () => laporanPdf(h),
  );
  await aman(() => save([["tutup", h, { ...clone(S.tutup[h] || { s: [] }), arsip }]], ""), null, ["tutup"]);
}

/* ----- Cadangan seminggu sekali ----- */
const isiCadangan = () =>
  JSON.stringify({ dibuat: new Date().toISOString(), ...S, kontak: REF.contacts, harga: REF.prices });
async function simpanCadangan(mcp) {
  const t = Date.now();
  await taruh(mcp, "07 Backup", t, `${kodeTgl(t)} Backup CRM Pallontara.json`, "application/json", () =>
    biner(new TextEncoder().encode(isiCadangan())),
  );
  save([["config", "", { ...clone(cfg()), cadangan: t }]], "");
}

/* ----- Daftar pembatalan bulan lalu ----- */
const rentangBulan = (ym) => rentang("month", tHari(ym + "-15")),
  sidikBatal = (ym) => {
    const r = rentangBulan(ym);
    return daftarBatal(r.a, r.b)
      .map((x) => [x.no, x.al, x.ref].join())
      .join("|");
  };
function batalXlsx(ym) {
  const r = rentangBulan(ym);
  return xlsx(
    "Cancelled",
    [
      ["Tanggal pesan", 14, "t"],
      ["Tanggal batal", 14, "t"],
      ["Nomor", 18, ""],
      ["Pembeli", 26, ""],
      ["Barang", 38, ""],
      ["Nilai", 14, "r"],
      ["Alasan", 24, ""],
      ["Keterangan", 32, ""],
      ["Tahap saat batal", 16, ""],
      ["Dikembalikan", 14, "r"],
      ["Cara", 12, ""],
      ["Dibatalkan oleh", 18, ""],
    ],
    daftarBatal(r.a, r.b).map((x) => [
      x.buat,
      x.t,
      x.no,
      x.c,
      x.job,
      x.n,
      x.al || "Belum diisi",
      x.alc,
      x.tahap,
      x.ref,
      x.cara,
      x.oleh,
    ]),
  );
}
async function simpanBatal(mcp, ym) {
  const kini = Date.now(),
    r = rentangBulan(ym),
    v = sidikBatal(ym),
    lalu = cfg().arsipBatal?.[ym],
    n = (lalu?.n || 0) + 1;
  await taruh(
    mcp,
    "08 Cancelled",
    r.a,
    `${kodeTgl(kini)} Cancelled ${r.nama}${rev(n)}`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    () => biner(batalXlsx(ym)),
    true,
  );
  save(
    [["config", "", { ...clone(cfg()), arsipBatal: { ...cfg().arsipBatal, [ym]: { v, n, t: kini } } }]],
    "",
  );
}
function bulanArsip() {
  const d = new Date();
  d.setDate(0);
  const ym = hariIsi(d.getTime()).slice(0, 7),
    v = sidikBatal(ym);
  return v && cfg().arsipBatal?.[ym]?.v !== v ? [ym] : [];
}
/* ----- Stok: spreadsheet awal bulan, setiap selesai stock count, dan sehari setelah stok bergerak ----- */
const hitungTerakhir = () => {
  const m = {};
  for (const d of Object.values(S.opname))
    for (const x of d.s || []) for (const y of x.b) if (!(m[y.k]?.t > x.t)) m[y.k] = { ...y, t: x.t };
  return m;
};
/* Jumlah masuk, keluar, dan penyesuaian per barang. Pembatalan mengurangi angka asalnya */
function gerakStok(a) {
  const m = {};
  for (const x of semuaGerak(a)) {
    if (x.x) continue;
    const g = (m[x.k] = m[x.k] || { keluar: 0, masuk: 0, sesuai: 0, akhir: x });
    if (/^(Pesanan|Cashier)/.test(x.j) || (x.j === "Diurungkan" && x.q > 0)) g.keluar -= x.q;
    else if (/^(Stock count|Diubah langsung)$/.test(x.j)) g.sesuai += x.q;
    else g.masuk += x.q;
  }
  return m;
}
/* Tiga lembar: keadaan sekarang, setiap keluar masuk, dan setiap stock count. Semuanya bertanggal dan berjam */
function stokXlsx() {
  const kini = Date.now(),
    r = rentang("month", kini),
    G = gerakStok(r.a),
    H = hitungTerakhir(),
    A = gerakStok(0),
    per = [kini, jam(kini)],
    jm = (x) => (x.tanpaJam ? "Tidak tercatat" : jam(x.t)),
    baris = (k, n, jenis, u, s, min, p) => {
      const h = H[k],
        z = A[k]?.akhir;
      return [
        n,
        jenis,
        u,
        G[k]?.masuk || 0,
        G[k]?.keluar || 0,
        G[k]?.sesuai || 0,
        s,
        min || "",
        s <= 0 ? "Habis" : min > 0 ? LV[lvStok(s, min)] : "Batas belum diisi",
        p == null ? "" : p,
        p == null ? "" : p * s,
        z ? z.t : "",
        z ? jm(z) : "Belum ada",
        h ? h.t : "",
        h ? jam(h.t) : "Belum pernah",
        h ? h.hit - h.sys : "",
        ...per,
      ];
    },
    a = new Date(kini);
  a.setDate(1);
  a.setMonth(a.getMonth() - 1);
  a.setHours(0, 0, 0, 0);
  return xlsx(
    "Stock",
    [
      ["Barang", 34, ""],
      ["Jenis", 26, ""],
      ["Satuan", 10, ""],
      ["Masuk bulan ini", 15, "r"],
      ["Keluar bulan ini", 15, "r"],
      ["Penyesuaian bulan ini", 19, "r"],
      ["Stok sekarang", 14, "r"],
      ["Batas minimum", 14, "r"],
      ["Status", 18, ""],
      ["Harga beli per satuan", 19, "r"],
      ["Nilai stok", 16, "r"],
      ["Tanggal gerak terakhir", 20, "t"],
      ["Jam gerak terakhir", 17, ""],
      ["Tanggal stock count", 18, "t"],
      ["Jam stock count", 15, ""],
      ["Selisih saat dihitung", 19, "r"],
      ["Tanggal disimpan", 16, "t"],
      ["Jam disimpan", 13, ""],
    ],
    [
      ...papers().map((p) => baris("papers/" + p.id, p.n, "Kertas plano", "lembar", p.s, p.min, p.p)),
      ...kat()
        .filter((k) => k.tipe !== "bebas" && k.tipe !== "kertas")
        .map((k) => baris("catalog/" + k.id, k.n, "Barang siap jual", k.u, sisa(k), +k.bts || 0, null)),
      ...kat()
        .filter((k) => k.tipe === "kertas" && S.papers[k.pap])
        .map((k) => [
          k.n,
          `Dari ${S.papers[k.pap].n}`,
          k.u,
          ...["", "", ""],
          sisa(k),
          "",
          "Bisa dicetak",
          ...["", "", "", "Mengikuti kertasnya", "", "", ""],
          ...per,
        ]),
    ],
    [
      [
        "Stock movement",
        [
          ["Tanggal", 13, "t"],
          ["Jam", 14, ""],
          ["Barang", 34, ""],
          ["Proses", 22, ""],
          ["Masuk", 11, "r"],
          ["Keluar", 11, "r"],
          ["Sisa sesudahnya", 16, "r"],
          ["Satuan", 10, ""],
          ["Nomor", 18, ""],
          ["Keterangan", 34, ""],
          ["Dicatat oleh", 18, ""],
        ],
        semuaGerak(a.getTime()).map((x) => [
          x.t,
          jm(x),
          x.n,
          x.x ? `Salah catat: ${x.j}` : x.j,
          !x.x && x.q > 0 ? x.q : "",
          !x.x && x.q < 0 ? -x.q : "",
          x.x ? "" : x.s,
          x.u,
          x.r,
          x.x ? `Tertulis ${nf(x.q)} ${x.u}, tidak dihitung` : x.c,
          x.o || "Tidak tercatat",
        ]),
      ],
      [
        "Stock count",
        [
          ["Tanggal", 13, "t"],
          ["Jam", 10, ""],
          ["Barang", 34, ""],
          ["Tercatat", 12, "r"],
          ["Dihitung", 12, "r"],
          ["Selisih", 12, "r"],
          ["Satuan", 10, ""],
          ["Catatan", 34, ""],
        ],
        Object.values(S.opname)
          .flatMap((d) => d.s || [])
          .sort((x, y) => y.t - x.t)
          .flatMap((x) => x.b.map((y) => [x.t, jam(x.t), y.n, y.sys, y.hit, y.hit - y.sys, y.u, x.ct || ""])),
      ],
    ],
  );
}
/* Hari terakhir sebelum hari ini yang stoknya bergerak: gerak hari ini masuk ke spreadsheet besok */
const hariGerak = () =>
  Object.keys(S.gerak)
    .filter((h) => h[0] !== "_" && h < hariIsi(Date.now()))
    .sort()
    .at(-1) || "";
const sidikStok = () =>
  `2|${hariIsi(Date.now()).slice(0, 7)}|${Math.max(0, ...Object.values(S.opname).flatMap((d) => (d.s || []).map((x) => x.t)))}${hariGerak() && "|" + hariGerak()}`;
async function simpanStok(mcp) {
  const t = Date.now(),
    h = hariIsi(t),
    lalu = cfg().arsipStok,
    n = lalu?.h === h ? lalu.n + 1 : 1;
  await taruh(
    mcp,
    "05 Stock",
    t,
    `${kodeTgl(t)} Stock${rev(n)}`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    () => biner(stokXlsx()),
    true,
  );
  save([["config", "", { ...clone(cfg()), arsipStok: { v: sidikStok(), h, n, t } }]], "");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button");
  if (b && "stoksimpan" in b.dataset) simpanDrive(["stok:"]);
});
const tugasDrive = () => [
  ...perluArsip().map((i) => i.id),
  ...perluBa().map((x) => "ba:" + x.id),
  ...hariArsip().map((h) => "laporan:" + h),
  ...(cfg().arsipStok?.v !== sidikStok() && papers().length ? ["stok:"] : []),
  ...bulanArsip().map((m) => "batal:" + m),
  ...perluNota().map((x) => `nota:${x.b}/${x.id}`),
  ...bulanKeluar().map((m) => "keluar:" + m),
  ...bulanLaporan().map((m) => "bulan:" + m),
  ...(Date.now() - (cfg().cadangan || 0) > 6.5 * 864e5 ? ["cadangan:"] : []),
];
