/* Peran di CRM. Pemilik melihat semuanya; yang lain hanya melihat bagian kerjanya.
   Pembatasan ini ada di layar dan di save(). Yang dikunci di basis data hanya daftar izin dan data usaha (lihat README) */
const PERAN = {
  admin: {
    n: "Admin",
    k: "Pesanan, kasir, stok, dan pengiriman",
    menu: ["ringkasan", "tanya", "tim", "kasir", "wa", "pesanan", "stok", "kirim", "checkout", "kontak"],
    tanpa:
      "[data-pay],[data-kpay],[data-tutup2],[data-ref],[data-tolak],[data-kat],[data-hkat],[data-sah],[data-sahya]",
  },
  bendahara: {
    n: "Bendahara",
    k: "Pembayaran, pengeluaran, dan pembukuan",
    menu: ["ringkasan", "tanya", "tim", "wa", "tagihan", "keluar", "buku"],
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
/* ----- Batas informasi -----
   Satu daftar untuk dua hal: tabel di menu Access dan jawaban di menu Ask. Kolom orang kantor mengikuti menu tiap peran.
   u: jawaban untuk pembeli satuan, ritel, dan buyer. m: menu yang harus dimiliki. Kosong berarti semua orang kantor */
const LEWAT = "Lewat admin",
  BATAS = {
    toko: { n: "Harga toko, spesifikasi, dan ongkir", u: ["Ya", "Ya", "Ya"], m: [] },
    khusus: { n: "Harga khusus dan penawaran", u: [LEWAT, LEWAT, LEWAT], m: ["checkout"] },
    pesanan: { n: "Status dan jadwal pesanan", u: ["Miliknya", "Miliknya", "Miliknya"], m: ["pesanan"] },
    kirim: { n: "Alamat dan pengiriman pelanggan", u: ["", "", ""], m: ["pesanan"] },
    stok: { n: "Stok bahan dan batas minimum", u: ["", "", ""], m: ["stok"] },
    tagihan: {
      n: "Pembayaran dan tagihan pelanggan",
      u: ["Miliknya", "Miliknya", "Miliknya"],
      m: ["tagihan"],
    },
    uang: { n: "Cash in, cash out, dan closing", u: ["", "", ""], m: ["buku"] },
    bayar: { n: "Pengeluaran dan pembayaran rutin", u: ["", "", ""], m: ["keluar"] },
    modal: { n: "Harga modal dan margin", u: ["", "", ""], m: ["tarif"] },
    orang: { n: "Daftar orang dan izin CRM", u: ["", "", ""], m: ["akses"] },
  };
const bolehTopik = (k, p = peran()) => BATAS[k].m.every((x) => (p ? p.menu.includes(x) : true));
const tabelBatas = () => {
  const sel = (x) => `<td${x ? "" : ' class="tdk"'}>${x || "Tidak"}</td>`;
  return `<div class="gt"><table class="bts"><thead><tr><th>Data</th>${[
    ...Object.values(KATP).map((x) => x.n),
    ...Object.values(PERAN).map((x) => x.n),
    "Pemilik",
  ]
    .map((x) => `<th>${x}</th>`)
    .join("")}</tr></thead><tbody>${Object.entries(BATAS)
    .map(
      ([k, x]) =>
        `<tr><th scope="row">${x.n}</th>${x.u.map(sel).join("")}${Object.values(PERAN)
          .map((p) => sel(bolehTopik(k, p) ? "Ya" : ""))
          .join("")}${sel("Ya")}</tr>`,
    )
    .join("")}</tbody></table></div>`;
};
/* ----- Menu Ask: menjawab dari catatan CRM, dihitung dengan rumus yang sama dengan menu lain ----- */
const AK = { L: [], p: null };
const TOPIK = [
  ["orang", /\b(siapa (saja )?(yang )?(punya|dapat|diberi) (akses|izin)|daftar (akses|izin|orang)|access)\b/],
  ["modal", /\b(modal|hpp|margin|harga beli|harga plano|pemasok|supplier|laba|untung|profit|cost)\b/],
  [
    "bayar",
    /\b(harus dibayar|perlu dibayar|(pembayaran|bayar) rutin|jadwal bayar|bayar (sewa|gaji|listrik)|scheduled payments?)\b/,
  ],
  [
    "uang",
    /\b(cash|kas|uang (masuk|keluar)|om[sz]et|pemasukan|pengeluaran|pendapatan|closing|terlaris|laci|rekap|laporan|revenue|expenses?)\b/,
  ],
  [
    "tagihan",
    /\b(tagih\w*|piutang|belum (bayar|lunas|dibayar)|kurang bayar|lebih bayar|jatuh tempo|cek pembayaran|pembayaran|unpaid|overdue|receivables?)\b/,
  ],
  ["stok", /\b(stok\w*|menipis|sisa (kertas|bahan|barang)|harus dibeli|belanja kertas|stock|reorder)\b/],
  ["kirim", /\b(alamat|dikirim|pengiriman|kurir|antar|shipping)\b/],
  [
    "pesanan",
    /\b(pesanan|order\w*|produksi|terlambat|telat|cetak\w*|deadline|target|siap diambil|jadwal|late|jobs?)\b/,
  ],
];
const pegang = (k) =>
  [
    ...Object.values(PERAN)
      .filter((p) => bolehTopik(k, p))
      .map((p) => p.n),
    "pemilik",
  ]
    .join(", ")
    .replace(/, (?=[^,]*$)/, " atau ");
const tolakAk = (k) => ({
  t: [`Bagian ini di luar peran ${peran().n}.`, `Yang bisa membukanya: ${pegang(k)}.`],
});
const kaMenu = (k) => (bolehMenu(k) ? [[k, `Buka ${MENU.find((m) => m[0] === k)[1]}`]] : []);
const potong = (L, f, n = 8) => [
  ...L.slice(0, n).map(f),
  ...(L.length > n ? [`Masih ada ${nf(L.length - n)} lagi.`] : []),
];
const telat = (o) => gap(o.by),
  ketTarget = (o) =>
    telat(o) > 0 ? `terlambat ${telat(o)} hari` : telat(o) === 0 ? "target hari ini" : `target ${tgl(o.by)}`;
/* Isi satu pesanan mengikuti peran: admin tidak melihat nominal, bendahara tidak melihat alamat */
function rinciAk(o) {
  const t = [`${o.no}, ${o.c}: ${o.job}.`];
  if (o.batal) t.push(`Dibatalkan ${tgl(o.batal)}.`);
  else {
    if (bolehTopik("pesanan"))
      t.push(
        o.st > 3
          ? `Sudah diserahkan${o.selesai ? ` ${tgl(o.selesai)}` : ""}.`
          : `Tahap ${TAHAP[o.st]}, ${ketTarget(o)}.`,
      );
    if (bolehTopik("kirim") && o.kirim)
      t.push(
        dikirim(o)
          ? `Dikirim lewat ${o.kirim.via} ke ${o.kirim.alamat || "alamat yang belum diisi"}.`
          : "Diambil di toko.",
      );
  }
  if (bolehTopik("tagihan"))
    t.push(
      `Total ${rp(o.total)}, diterima ${rp(paid(o))}${!o.batal && left(o) ? `, sisa ${rp(left(o))}, umur ${age(o)} hari` : ""}${over(o) ? `, lebih ${rp(over(o))}` : ""}.`,
    );
  else if (!o.batal)
    t.push(tunggu(o) ? "Pembayaran belum dicek." : left(o) ? "Belum lunas." : "Sudah lunas.");
  if (tunggu(o) && bolehTopik("tagihan"))
    t.push("Pembeli mengaku sudah membayar. Cocokkan dulu dengan mutasi.");
  return t;
}
function cariPesanan(q) {
  const no = q.match(/\binv[\s-]*(\d{4})[\s-]*(\d{1,4})\b/i),
    ref = q.match(/\btk-?[a-z0-9]{3,}\b/i)?.[0],
    rap = (x) =>
      String(x || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
  if (no) return orders().filter((o) => rap(o.no) === `inv${no[1]}${no[2].padStart(3, "0")}`);
  if (ref) return orders().filter((o) => rap(o.ref) && rap(o.ref) === rap(ref));
  const k = nw(q).split(" "),
    L = orders().filter((o) =>
      nw(o.c || "")
        .split(" ")
        .some((x) => x.length > 2 && !/^(toko|pak|ibu|bapak|untuk|dan|the)$/.test(x) && k.includes(x)),
    );
  return L.sort((a, b) => b.made - a.made);
}
const waktuAk = (q) => {
  const d = new Date(),
    lalu = /\b(lalu|kemarin|last|yesterday)\b/.test(q);
  if (/\b(tahun|year)\b/.test(q)) return ["year", new Date(d.getFullYear() - lalu, 6, 1).getTime()];
  if (/\b(bulan|month)\b/.test(q))
    return ["month", new Date(d.getFullYear(), d.getMonth() - lalu, 15).getTime()];
  if (/\b(minggu|pekan|week)\b/.test(q)) return ["week", day(lalu ? -7 : 0)];
  return ["day", day(lalu ? -1 : 0)];
};
const JAWAB = {
  bayar: () => {
    const L = rutin();
    return {
      t: L.length
        ? [
            "Pembayaran rutin, yang paling dekat di atas:",
            ...potong(L, (x) => `${x.n}: ${rp(x.j)}, ${tgl(x.t)}, ${kapanBayar(x)}.`),
          ]
        : ["Belum ada jadwal pembayaran rutin."],
      b: kaMenu("keluar"),
    };
  },
  orang: () => {
    const L = Object.values(S.akses).filter((a) => a.ok),
      n = Object.keys(S.minta).length;
    return {
      t: [
        L.length ? "Yang punya akses:" : "Belum ada orang lain yang diberi akses.",
        ...L.map((a) => `${a.n}: ${(PERAN[a.p] || PERAN.admin).n}.`),
        ...(n ? [`${n} permintaan menunggu izin.`] : []),
      ],
      b: kaMenu("akses"),
    };
  },
  modal: (q) => {
    const L = papers().filter((p) =>
        nw(p.n)
          .split(" ")
          .filter((x) => /^\d{2,}$/.test(x) || x === "ivory" || x === "duplex")
          .some((x) => nw(q).split(" ").includes(x)),
      ),
      A = L.length ? L : papers();
    return {
      t: [
        "Harga beli kertas per plano:",
        ...potong(
          A,
          (p) => `${p.n}: ${p.p ? rp(p.p) : "belum diisi"}${p.ok ? "" : ", belum dikonfirmasi"}.`,
          10,
        ),
        `Margin untuk Custom order: ${R("marg").v ?? "belum diisi"}${R("marg").v == null ? "" : "%"}.`,
        "Laba bersih belum bisa dihitung, karena biaya tiap barang toko belum dicatat.",
      ],
      b: kaMenu("tarif"),
    };
  },
  uang: (q) => {
    if (/\b(closing|laci)\b/.test(q)) {
      const h = hariIsi(waktuAk(q)[1]),
        c = tutupStatus(h);
      return {
        t: [
          `Daily closing ${tgl(tHari(h))}:`,
          !c.x
            ? c.ada
              ? "Belum dilakukan."
              : "Belum ada transaksi di hari itu."
            : c.basi
              ? "Perlu diulang, karena ada transaksi tunai setelah closing."
              : `Kas ${beda(c.x.hit - c.x.exp)}. Uang dihitung ${rp(c.x.hit)}, seharusnya ${rp(c.x.exp)}.`,
        ],
        b: kaMenu("buku"),
      };
    }
    const [j, t] = waktuAk(q),
      r = rekap(j, t);
    if (/\bterlaris\b/.test(q))
      return {
        t: [
          `Barang terlaris, ${r.nama}:`,
          ...(r.laku.length
            ? r.laku.map((x) => `${x.n}: ${nf(x.q)} ${x.u}, ${rp(x.t)}.`)
            : ["Belum ada barang terjual."]),
        ],
        b: kaMenu("buku"),
      };
    return {
      t: [
        `${r.nama}:`,
        `Cash in ${rp(r.i)}.`,
        `Cash out ${rp(r.o)}.`,
        `Net cash ${r.net < 0 ? "-" : ""}${rp(Math.abs(r.net))}.`,
        `${r.trx} penjualan Cashier dan ${r.pes} pesanan baru.`,
        ...(r.i ? r.met.map(([a, b]) => `${a}: ${rp(b)}.`) : []),
      ],
      b: kaMenu("buku"),
    };
  },
  tagihan: () => {
    const A = orders(),
      c = A.filter(tunggu),
      L = A.filter((o) => left(o) && !o.batal && !tunggu(o)).sort((a, b) => age(b) - age(a)),
      O = A.filter(over);
    return {
      t: [
        L.length
          ? `${nf(L.length)} invoice belum lunas, jumlahnya ${rp(L.reduce((a, o) => a + left(o), 0))}:`
          : "Semua invoice yang sudah dicek lunas.",
        ...potong(L, (o) => `${o.c}, ${o.no}: sisa ${rp(left(o))}, umur ${age(o)} hari.`),
        ...(c.length ? [`${nf(c.length)} pembayaran menunggu dicek: ${c.map((o) => o.c).join(", ")}.`] : []),
        ...O.map((o) => `${o.c}, ${o.no}: lebih bayar ${rp(over(o))}, perlu dikembalikan.`),
      ],
      b: kaMenu("tagihan"),
    };
  },
  stok: (q) => {
    const k = nw(q).split(" "),
      umum = /^(stok|kertas|sisa|yang|berapa|art|gsm|box|cek|apa|harus|dibeli|menipis|barang|bahan)$/,
      N = daftarStok()
        .map((x) => [
          nw(x.n)
            .split(" ")
            .filter((y) => y.length > 1 && !umum.test(y) && k.includes(y)).length,
          x,
        ])
        .filter((x) => x[0])
        .sort((a, b) => b[0] - a[0]),
      L = N.filter((x) => x[0] === N[0][0]).map((x) => x[1]);
    if (L.length)
      return {
        t: potong(L, (x) => `${x.n}: ${nf(x.s)} ${x.u}${x.b ? `, minimum ${nf(x.b)}` : ""}.`),
        b: kaMenu("stok"),
      };
    const P = perluStok();
    return {
      t: P.length
        ? [
            "Yang perlu diperhatikan:",
            ...potong(P, (x) => `${x.n}: ${LV[x.lv].toLowerCase()}, sisa ${nf(x.s)} ${x.u}.`),
          ]
        : ["Semua stok di atas batas minimum."],
      b: kaMenu("stok"),
    };
  },
  kirim: () => {
    const L = orders().filter((o) => o.st < 4 && !o.batal && dikirim(o));
    return {
      t: L.length
        ? [
            `${nf(L.length)} pesanan perlu dikirim:`,
            ...potong(
              L,
              (o) =>
                `${o.c}, ${o.no}: ${o.kirim.via}, tahap ${TAHAP[o.st]}. ${o.kirim.alamat || "Alamat belum diisi"}.`,
            ),
          ]
        : ["Tidak ada pesanan yang menunggu dikirim."],
      b: kaMenu("pesanan"),
    };
  },
  pesanan: (q) => {
    const J = orders()
        .filter((o) => o.st < 4 && !o.batal)
        .sort((a, b) => a.by - b.by),
      lt = /\b(terlambat|telat|late)\b/.test(q),
      sp = /\b(siap|ready)\b/.test(q),
      L = J.filter((o) => (lt ? telat(o) > 0 : sp ? o.st === 3 : true));
    return {
      t: L.length
        ? [
            `${nf(L.length)} pesanan ${lt ? "terlambat" : sp ? "siap diserahkan" : "berjalan"}, yang paling dekat targetnya di atas:`,
            ...potong(L, (o) => `${o.c}, ${o.no}: ${o.job}. Tahap ${TAHAP[o.st]}, ${ketTarget(o)}.`),
          ]
        : [
            lt
              ? "Tidak ada pesanan yang terlambat."
              : sp
                ? "Belum ada pesanan yang siap."
                : "Tidak ada pesanan yang berjalan.",
          ],
      b: kaMenu("pesanan"),
    };
  },
};
function jawabAk(q) {
  const s = " " + q.toLowerCase() + " ";
  if (/\b(kerja\w*|prioritas|dikerjakan|to ?do|tertunda)\b/.test(s)) {
    const L = kerjaan();
    return {
      t: L.length ? L.map((x) => `${x.judul}: ${nf(x.n)}. ${x.ket}.`) : ["Tidak ada yang tertunda hari ini."],
      b: L.length ? kaMenu(L[0].go) : [],
    };
  }
  const tk = TOPIK.find((x) => x[1].test(s))?.[0],
    C = /^(orang|modal|uang|stok|bayar)$/.test(tk || "") ? [] : cariPesanan(q);
  if (tk && !C.length && !bolehTopik(tk)) return tolakAk(tk);
  if (C.length) {
    if (!bolehTopik("pesanan") && !bolehTopik("tagihan")) return tolakAk("pesanan");
    if (tk && !bolehTopik(tk)) return tolakAk(tk);
    return { t: potong(C, rinciAk, 3).flat(), b: kaMenu(bolehTopik("pesanan") ? "pesanan" : "tagihan") };
  }
  if (/\b(inv[\s-]*\d|tk-)/i.test(q))
    return { t: ["Nomor itu tidak ada di catatan. Periksa lagi penulisannya."] };
  if (tk) return JAWAB[tk](s);
  const lama = T;
  T = tokoKini();
  const P = produkDitanya(luruskan(q));
  let j = P.length || /\b(harga|ongkir|minimum)\b/.test(s) ? jawab(q) : null;
  T = lama;
  if (j) return { t: j.t };
  return {
    t: [
      "Pertanyaan ini belum bisa dijawab dari catatan CRM.",
      "Coba sebutkan nama pelanggan, nomor invoice, atau nama barang.",
    ],
  };
}
const contohAk = () =>
  [
    ["", "Apa yang harus dikerjakan hari ini?"],
    ["pesanan", "Pesanan yang terlambat"],
    ["tagihan", "Siapa yang belum lunas?"],
    ["uang", "Cash in bulan ini"],
    ["uang", "Closing hari ini"],
    ["stok", "Stok apa yang menipis?"],
    ["modal", "Harga modal kertas"],
    ["toko", "Harga 5 box kartu nama"],
  ]
    .filter(([k]) => !k || bolehTopik(k))
    .map((x) => x[1]);
const isiAk = () =>
  AK.L.map((m) => pesanChat(m, ([k, t]) => `<a class="bt o" href="#${k}">${t}</a>`)).join("") ||
  '<p class="ksg">Pilih contoh di bawah, atau tulis pertanyaan Anda sendiri.</p>';
V.tanya = () => {
  const p = peran();
  /* Peran berganti: jawaban lama dibuang */
  if (AK.p !== p) Object.assign(AK, { L: [], p });
  return (
    top("Ask", "Dijawab langsung dari catatan CRM, sesuai peran Anda.") +
    `<section class="ak"><div id="ak-isi" role="log" aria-live="polite">${isiAk()}</div><form id="ak-f"><input id="ak-q" maxlength="300" autocomplete="off" aria-label="Tulis pertanyaan" placeholder="Nama pelanggan, nomor invoice, atau barang"><button>Tanya</button></form><div class="ac">${contohAk()
      .map((x) => `<button type="button" class="o" data-akc="${esc(x)}">${esc(x)}</button>`)
      .join(
        "",
      )}</div><small>${p ? `Anda masuk sebagai ${p.n}. ${p.k}.` : "Anda masuk sebagai pemilik. Semua data terbuka."}</small></section>`
  );
};
function tanyaAk(q) {
  q = q.trim().slice(0, 300);
  if (!q || !izin || !ready) return;
  AK.L.push({ s: 1, t: [q] }, jawabAk(q));
  AK.L = AK.L.slice(-30);
  $("#ak-isi").innerHTML = isiAk();
  const A = document.querySelectorAll("#ak-isi .saya");
  A[A.length - 1].scrollIntoView({ block: "nearest" });
  $("#ak-isi").scrollTop = A[A.length - 1].offsetTop - 12;
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "ak-f") return;
  e.preventDefault();
  tanyaAk($("#ak-q").value);
  $("#ak-q").value = "";
});
document.addEventListener("click", (e) => {
  const q = e.target.closest?.("[data-akc]")?.dataset.akc;
  if (q) tanyaAk(q);
});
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
const punyaIzin = () => pemilik || (!!saya && !!S.akses[saya]?.ok);
/* Dipanggil save(): perubahan di luar peran ditolak walaupun tombolnya sempat terlihat, termasuk setelah izinnya dicabut */
function bolehSimpan(w) {
  if (!punyaIzin()) return !!saya && w.every(([k, id]) => k === "minta" && id === saya);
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
        samaKecuali(a, d, [
          "pays",
          "refund",
          "wa",
          "klaim",
          "tolak",
          "stok",
          "habis",
          "ambil",
          "kurang",
          "jejak",
          /* Tahap hanya ikut berubah lewat majuSendiri */
          ...(a.st === 0 && d.st === 1 && a.desain && !left(d) ? ["st"] : []),
          ...(a.st === 1 && d.st === 0 && (a.pays || []).length > (d.pays || []).length ? ["st"] : []),
        ])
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
