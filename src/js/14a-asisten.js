/* ===== Slide produk di kepala toko =====
   Satu produk per kategori, berganti tiap 5 detik. Berhenti saat disentuh, saat tab tidak terlihat, dan saat gerak dimatikan */
let HS = 0,
  hsT = 0,
  hsTahan = false;
const hsProduk = () => {
  const L = Object.keys(KATEGORI)
    .map((j) => T.produk.filter((p) => p.jenis === j).sort((a, b) => ada(b) - ada(a))[0])
    .filter(Boolean);
  return L.length ? L : T.produk.slice(0, 5);
};
const hsDiam = () => !!AKAR.dataset.gerak || matchMedia("(prefers-reduced-motion:reduce)").matches;
function gambarSlide() {
  const L = hsProduk(),
    e = $("#tk-seni"),
    kunciS = JSON.stringify(L.map((p) => [p.id, p.n, p.price, p.u, (p.foto || "").length]));
  if (HS >= L.length) HS = 0;
  if (e.dataset.k !== kunciS) {
    e.dataset.k = kunciS;
    e.innerHTML =
      L.map(
        (p) =>
          `<button type="button" class="hs" data-lihat="${esc(p.id)}">${pic(p)}<span class="hk"><strong>${esc(p.n)}</strong><span class="num">${rp(p.price)} / ${esc(p.u)}</span></span></button>`,
      ).join("") +
      `<div class="hd2">${L.map((p, i) => `<button type="button" data-hs="${i}" aria-label="Tampilkan ${esc(p.n)}"><i></i></button>`).join("")}</div>`;
  }
  e.querySelectorAll(".hs").forEach((x, i) => {
    x.classList.toggle("on", i === HS);
    x.classList.toggle("lewat", i === (HS + L.length - 1) % L.length && L.length > 2);
    x.tabIndex = i === HS ? 0 : -1;
    x.setAttribute("aria-hidden", String(i !== HS));
  });
  e.querySelectorAll("[data-hs]").forEach((x, i) => x.setAttribute("aria-current", String(i === HS)));
}
setInterval(() => {
  if ($("#toko").hidden || document.hidden || hsTahan || hsDiam() || TD || CO) return;
  if (++hsT < 5) return;
  hsT = 0;
  HS++;
  gambarSlide();
}, 1000);
for (const [a, b] of [
  ["pointerenter", true],
  ["pointerleave", false],
  ["focusin", true],
  ["focusout", false],
])
  $("#tk-seni").addEventListener(a, () => (hsTahan = b));

/* ===== Asisten toko =====
   Menjawab hanya dari data toko yang sedang tayang. Yang tidak ada datanya diteruskan ke admin lewat WhatsApp, tidak ditebak */
const AS = { L: [], tanya: "", kat: "", baru: false };
/* ----- Batas informasi untuk pembeli -----
   Kategori hanya mengatur bantuan yang ditawarkan. Siapa pun bisa mengaku ritel atau buyer, jadi data yang terbuka sama:
   harga toko, spesifikasi, stok jual, cara pesan, dan cara bayar. Selebihnya lewat admin atau tidak dibuka sama sekali */
const KATP = {
  satuan: {
    n: "Satuan",
    k: "Perorangan, sekali beli",
    t: "Untuk pribadi",
    j: ["Baik. Sebutkan barang dan jumlahnya, harganya langsung kami hitung."],
    b: () => [],
  },
  ritel: {
    n: "Ritel",
    k: "Toko atau usaha yang membeli rutin",
    t: "Untuk toko atau usaha",
    j: [
      "Baik. Beberapa barang bisa ditulis sekaligus, nanti kami jumlahkan.",
      "Harga untuk pembelian rutin ditentukan admin.",
    ],
    b: () => [{ t: "Tanya harga pembelian rutin", d: 'data-aswat="ritel"' }],
  },
  buyer: {
    n: "Buyer",
    k: "Kantor, sekolah, atau instansi",
    t: "Untuk kantor atau instansi",
    j: [
      "Baik. Kami bisa menyiapkan penawaran tertulis dan invoice.",
      "Siapkan nama instansi, spesifikasi, jumlah, dan tanggal dibutuhkan.",
    ],
    b: () => [{ t: "Minta penawaran", d: 'data-aswat="buyer"' }],
  },
};
const pilihKat = () => Object.entries(KATP).map(([k, x]) => ({ t: x.t, d: `data-askat="${k}"` }));
const tebakKat = (q) =>
  /\b(kantor|instansi|dinas|sekolah|kampus|universitas|perusahaan|pt|cv|tender|pengadaan|penawaran|quotation|office|company|school)\b/i.test(
    q,
  )
    ? "buyer"
    : /\b(reseller|dijual lagi|jual lagi|grosir|langganan|toko saya|rutin|wholesale)\b/i.test(q)
      ? "ritel"
      : "";
/* Tidak pernah dibuka di toko, apa pun kategorinya */
const RAHASIA =
  /\b(harga (modal|beli dari)|modal(nya)?|hpp|margin|keuntungan|laba|om[sz]et|pendapatan|pemasok|gaji|pengeluaran|isi kas|laporan keuangan|(pelanggan|pembeli|customer) lain|data (pelanggan|pembeli|customer)|(nomor|alamat) (pelanggan|pembeli|customer)|siapa (saja )?(pelanggan|pembeli)\w*|cost price|profit|revenue|supplier|other customers?)\b/i;
/* Pesan WhatsApp sesuai kategori. Pembeli melengkapi dan mengirimnya sendiri */
function bukaPenawaran(jenis) {
  const L = tpilih(),
    isi = L.length
      ? L.map((x) => `- ${x.n}, ${nf(TQ[x.id])} ${x.u}`).join("\n")
      : AS.tanya && /\d/.test(AS.tanya)
        ? AS.tanya
        : "",
    awal = `Halo${T.usaha ? " " + T.usaha : ""},`,
    teks =
      jenis === "ritel"
        ? `${awal}\n\nSaya ingin menanyakan harga pembelian rutin.\n\nNama toko atau usaha: \nBarang dan jumlah:\n${isi}\nPerkiraan pembelian per bulan: \nKota tujuan: `
        : `${awal}\n\nMohon dibuatkan penawaran.\n\nNama instansi: \nNama pemesan: \nBarang dan jumlah:\n${isi}\nSpesifikasi: \nTanggal dibutuhkan: \nPerlu faktur pajak: ya/tidak`;
  $("#tk-topik").innerHTML =
    `<a href="https://wa.me/${noWA(T.wa)}?text=${encodeURIComponent(teks)}" target="_blank" rel="noopener">Buka formulirnya di WhatsApp<span aria-hidden="true">›</span></a>`;
  $("#tk-tny").showModal();
}
const SINONIM = [
  [/\b(banner|baliho|backdrop)\b/g, "spanduk"],
  [/\bspanduk\s+berdiri|\bx\s*spanduk\b/g, "x-banner"],
  [/\b(bon|kwitansi|kuitansi|faktur|receipts?|invoice)\b/g, "nota"],
  [/\b(flyers?|pamflet|selebaran|brochures?|leaflet)\b/g, "brosur"],
  [/\b(piagam|certificates?)\b/g, "sertifikat"],
  [/\b(invitations?)\b/g, "undangan"],
  [/\b(business cards?|name cards?|kartunama)\b/g, "kartu nama"],
  [/\b(letterhead|kopsurat)\b/g, "kop surat"],
  [/\b(papers?)\b/g, "kertas"],
];
const luruskan = (q) => {
  let s =
    " " +
    q
      .toLowerCase()
      .replace(/(\d),(\d)/g, "$1.$2")
      .replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2") +
    " ";
  s = s.replace(/\bx[\s-]*banner\b/g, "xbanner");
  for (const [a, b] of SINONIM) s = s.replace(a, b);
  return s;
};
function produkDitanya(s) {
  const kataP = (p) =>
    nw(p.n.replace(/x-banner/i, "xbanner"))
      .split(" ")
      .filter((x) => x.length > 1 && !/^\d+$/.test(x) && !/^(sisi|cm|gsm)$/.test(x));
  const N = T.produk
    .map((p) => {
      const K = kataP(p),
        kena = K.filter((k) => new RegExp(`\\b${k}\\b`).test(nw(s))).length,
        angka = nw(p.n)
          .split(" ")
          .filter((x) => /^\d{2,}$/.test(x) && new RegExp(`\\b${x}\\b`).test(nw(s))).length;
      const rk = nw(p.n).match(/\b(\d) rangkap/)?.[1],
        cocokRk = rk && new RegExp(`\\b${rk} (rangkap|ply)`).test(nw(s)) ? 1 : 0;
      return kena ? [kena + cocokRk + angka * 0.5 + kena / K.length / 4, p] : null;
    })
    .filter(Boolean)
    .sort((a, b) => b[0] - a[0]);
  return N.filter((x) => x[0] >= N[0][0] - 0.3).map((x) => x[1]);
}
const barisHarga = (p) =>
  `${p.n}: ${rp(p.price)} per ${p.u}${mn(p) > 1 ? `, minimum ${nf(mn(p))} ${p.u}` : ""}. ${teksSisa(p)}.`;
const tbl = {
  produk: (p) => ({ t: meter(p) ? "Isi ukuran" : "Lihat produk", d: `data-lihat="${esc(p.id)}"` }),
  wa: { t: "Tanya admin di WhatsApp", d: "data-aswa" },
  semua: { t: "Lihat semua produk", d: 'data-lihat="" data-asturun' },
};
const jumlahDi = (s) =>
  s
    .replace(/\b[af]\d\b/g, " ")
    .match(/\b(\d{1,6})\s*(rim|box|dus|lembar|buku|set|pcs|buah|kotak|ream|books?|sheets?|boxes|pieces)\b/);
/* Ukuran seperti 3x1 meter atau 300 x 100 cm */
const ukuranDi = (s) => {
  const m = s.match(/(\d+(?:\.\d+)?)\s*(?:m|meter)?\s*(?:x|×|kali|by)\s*(\d+(?:\.\d+)?)\s*(m\b|meter|cm)?/),
    k = m?.[3] === "cm" ? 100 : 1;
  return (
    m && {
      p: +m[1] / k,
      l: +m[2] / k,
      n: +(s.match(/(\d+)\s*(?:lembar|pcs|buah|pieces)/) || [0, 1])[1],
      t: "",
    }
  );
};
/* Bahan yang sering ditanyakan. Kalau tidak dijual, katakan begitu; jangan menawarkan kertas lain seolah-olah sama */
const BAHAN = [
  [/\bart\s*(paper|kertas)\b/, "Art paper"],
  [/\bart\s*cart?on\b/, "Art carton"],
  [/\bivory\b/, "Ivory"],
  [/\bduplex\b/, "Duplex"],
  [/\b(stiker|sticker|vinyl)\b/, "Stiker"],
  [/\b(kertas|cetak) (foto|photo)\b|\bphoto paper\b/, "Kertas foto"],
  [/\bkarton\b/, "Karton"],
  [/\bbuffalo\b/, "Buffalo"],
  [/\bconcord\w*\b/, "Concorde"],
  [/\bamplop\b/, "Amplop"],
  [/\bkalender\b/, "Kalender"],
  [/\ba3\b/, "Ukuran A3"],
  [/\ba5\b/, "Ukuran A5"],
  [/\ba6\b/, "Ukuran A6"],
];
/* asing: bahan yang disebut pembeli tetapi tidak ada pada barang yang cocok. pakai: barang jadi yang memakai bahan itu */
function cekBahan(q, P) {
  const s = q.toLowerCase();
  for (const [re, n] of BAHAN) {
    if (!re.test(s)) continue;
    const punyaB = (p) => re.test([p.n, ...p.spek.map((x) => x.join(" "))].join(" ").toLowerCase());
    if (P.some(punyaB)) continue;
    return { n, pakai: T.produk.filter(punyaB) };
  }
  return null;
}
const tidakAda = (n) => `${n} ${/^Ukuran/.test(n) ? "belum ada" : "tidak dijual lepas"} di toko ini.`;
const jawabBahan = ({ n, pakai }) => ({
  t: [
    tidakAda(n),
    ...(pakai.length
      ? [
          `${/^Ukuran/.test(n) ? "Yang tersedia:" : "Bahan itu dipakai untuk"} ${pakai
            .slice(0, 4)
            .map((p) => p.n)
            .join(", ")}.`,
        ]
      : []),
    "Kalau tetap perlu, tanyakan ke admin.",
  ],
  b: [...pakai.slice(0, 2).map((p) => ({ t: p.n, d: `data-lihat="${esc(p.id)}"` })), tbl.wa],
});
/* Beberapa barang dalam satu kalimat dijumlahkan. Barang yang tidak jelas disebutkan, tidak dilewatkan dan tidak ditebak */
function borongan(q) {
  const B = [];
  for (const mentah of q.split(/\s*(?:[;\n+&]|,(?!\d)|\bdan\b|\bsama\b|\bserta\b|\band\b)\s*/i)) {
    const x = luruskan(mentah),
      P = produkDitanya(x),
      asing = cekBahan(mentah, P),
      angka = !!(jumlahDi(x) || ukuranDi(x)),
      dulu = B.at(-1);
    /* "kartu nama, 2 box" ditulis terpisah: jumlahnya milik barang sebelumnya */
    if (angka && !P.length && !asing && dulu && !dulu.angka) Object.assign(dulu, { x: dulu.x + x, angka });
    else if (angka || P.length || asing) B.push({ x, P, asing, angka });
  }
  if (B.length < 2 || !B.some((x) => x.angka)) return null;
  const L = B.map((b) => {
      const u = ukuranDi(b.x),
        m = b.P.find(meter) || (u && !b.P.length && !b.asing && T.produk.find(meter));
      if (b.asing) return { ...b, ket: tidakAda(b.asing.n) };
      if (m && b.P.length < 2)
        return u && luasTagih(m, u) > 0
          ? { ...b, p: m, u, n: luasTagih(m, u) }
          : { ...b, P: [m], ket: `${m.n}: sebutkan ukurannya, misalnya 3 x 1 meter.` };
      const j = jumlahDi(b.x);
      if (b.P.length === 1)
        return j
          ? { ...b, p: b.P[0], n: +j[1] }
          : { ...b, ket: `${b.P[0].n}: sebutkan jumlahnya, misalnya ${nf(mn(b.P[0]))} ${b.P[0].u}.` };
      return {
        ...b,
        ket: b.P.length
          ? `Untuk "${b.x.trim()}", pilih yang mana: ${b.P.slice(0, 4)
              .map((y) => y.n)
              .join(", ")}?`
          : `"${b.x.trim()}" tidak ada di toko.`,
      };
    }),
    tulisan = (x) => (x.u ? `${x.p.n} ${teksUkuran(x.u)}` : `${nf(x.n)} ${x.p.u} ${x.p.n}`);
  const ragu = L.filter((x) => !x.p);
  if (ragu.length)
    return {
      t: [
        ...L.filter((x) => x.p).map((x) => `${tulisan(x)}: ${rp(x.p.price * x.n)}.`),
        ...ragu.map((x) => x.ket),
        ...(L.some((x) => x.p) ? ["Jumlahnya belum lengkap sampai semua barang jelas."] : []),
      ],
      b: [
        ...ragu
          .flatMap((x) => x.P)
          .slice(0, 4)
          .map((p) => ({ t: p.n, d: `data-lihat="${esc(p.id)}"` })),
        tbl.wa,
      ],
    };
  /* Dua ukuran berbeda untuk barang yang sama tidak bisa sekaligus di keranjang */
  const duaUkuran = L.some((x, n) => x.u && L.findIndex((y) => y.p === x.p) !== n);
  const G = {};
  for (const x of L) {
    const y = (G[x.p.id + (x.u ? teksUkuran(x.u) : "")] ||= { p: x.p, u: x.u, n: 0 });
    y.n += x.n;
  }
  const M = Object.values(G),
    sulit = M.filter((x) => x.n < mn(x.p) || x.n > maks(x.p));
  return {
    t: [
      ...M.map((x) => `${tulisan(x)}: ${rp(x.p.price * x.n)}.`),
      `Jumlah: ${rp(M.reduce((a, x) => a + x.p.price * x.n, 0))}.`,
      ...sulit.map((x) =>
        x.n < mn(x.p)
          ? `${x.p.n} minimum ${nf(mn(x.p))} ${x.p.u}.`
          : `Stok ${x.p.n} tinggal ${nf(maks(x.p))} ${x.p.u}.`,
      ),
      "Belum termasuk ongkir dan kode unik.",
    ],
    b: [
      ...(sulit.length || duaUkuran
        ? []
        : [
            {
              t: "Masukkan semua ke keranjang",
              d: `data-asbor="${esc(M.map((x) => [x.p.id, x.n, ...(x.u ? [x.u.p, x.u.l, x.u.n] : [])].join(":")).join(","))}"`,
            },
          ]),
      ...(AS.kat === "buyer" ? [{ t: "Minta penawaran", d: 'data-aswat="buyer"' }] : []),
      ...(duaUkuran ? [tbl.produk(M.find((x) => x.u).p)] : []),
      ...(sulit.length ? [tbl.wa] : []),
    ],
  };
}
/* Mengembalikan { t: tulisan (satu baris per paragraf), b: tombol } */
function jawab(q) {
  if (RAHASIA.test(q))
    return {
      t: [
        "Maaf, itu data internal toko dan data pelanggan lain. Kami tidak membukanya.",
        "Harga jual, spesifikasi, dan stok bisa langsung ditanyakan di sini.",
      ],
      b: [tbl.semua],
    };
  if (/\b(penawaran|quotation|tender|pengadaan)\b/i.test(q))
    return {
      t: [
        "Penawaran tertulis disiapkan admin.",
        "Formulirnya sudah kami siapkan. Lengkapi, lalu kirim lewat WhatsApp.",
      ],
      b: [{ t: "Minta penawaran", d: 'data-aswat="buyer"' }],
    };
  if (/\b(faktur pajak|pajak|ppn|npwp|invoice|kwitansi|kuitansi|tax)\b/i.test(q))
    return {
      t: [
        "Setiap pesanan mendapat invoice.",
        T.ppn
          ? `Harga ditambah PPN ${T.ppn}%, terlihat di checkout.`
          : "Untuk faktur pajak atau kuitansi khusus, tanyakan ke admin sebelum membayar.",
      ],
      b: [tbl.wa],
    };
  if (
    /\b(diskon|discount|potongan harga|nego\w*|harga (jumlah besar|grosir|khusus|reseller|rutin|langganan)|pembelian rutin|bisa kurang|lebih murah|wholesale)\b/i.test(
      q,
    )
  )
    return {
      t: [
        "Harga di toko sama untuk semua pembeli.",
        "Harga jumlah besar atau pembelian rutin ditentukan admin, jadi kami tidak menjanjikan angkanya di sini.",
      ],
      b: [
        AS.kat === "buyer"
          ? { t: "Minta penawaran", d: 'data-aswat="buyer"' }
          : { t: "Tanya harga pembelian rutin", d: 'data-aswat="ritel"' },
      ],
    };
  if (
    /\b(batal\w*|refund|uang kembali|kelebihan bayar|kurang bayar|komplain|rusak|salah cetak|cancel|complaint)\b/i.test(
      q,
    )
  )
    return {
      t: [
        "Kami bantu lewat admin supaya bisa dicek dengan pesanannya.",
        "Sertakan kode pesanan dan fotonya jika ada. Kelebihan bayar dikembalikan dengan bukti transfer.",
      ],
      b: [tbl.wa],
    };
  if (/\b(manusia|orang asli|robot|bot|ai|human)\b/i.test(q))
    return {
      t: [
        "Jawaban di sini otomatis, diambil dari data toko. Untuk berbicara dengan orang, admin siap di WhatsApp.",
      ],
      b: [tbl.wa],
    };
  const bor = borongan(q);
  if (bor) return bor;
  const s = luruskan(q),
    P = produkDitanya(s),
    p = P.length === 1 ? P[0] : null,
    ada1 = (re) => re.test(s),
    uk = ukuranDi(s),
    sp = P.find(meter) || (uk && !P.length && T.produk.find(meter));
  if (uk && sp) {
    const u = uk,
      a = luasTagih(sp, u);
    if (a > 0 && a <= 2000)
      return {
        t: [
          `${sp.n} ${teksUkuran(u)}: ${rp(sp.price * a)}.`,
          `Dihitung ${nf(a)} m² dengan harga ${rp(sp.price)} per m².`,
        ],
        b: [tbl.produk(sp)],
      };
  }
  if (ada1(/\b(ongkir|ongkos kirim|kirim|antar|pengiriman|jne|j&t|tiki|shipping|deliver\w*)\b/)) {
    const kota = TK()
      .tarif.filter((o) => s.includes(polos(o.kota)))
      .sort((a, b) => minKg(a) - minKg(b))[0];
    return kota && segar(kota, TK().hari)
      ? {
          t: [
            `Ongkir ${KURIR[kota.kur]} ${kota.lay} ke ${kota.kota}: ${rp(kota.kg)} per kg${minKg(kota) > 1 ? `, minimal ${minKg(kota)} kg` : ""}${kota.est ? `, perkiraan ${kota.est} hari` : ""}.`,
            "Total ongkir dihitung dari berat pesanan di checkout.",
          ],
          b: [tbl.semua],
        }
      : {
          t: [
            "Pesanan bisa diambil di toko tanpa ongkir, atau dikirim lewat JNE, J&T, dan TIKI.",
            TK().tarif.length
              ? "Ongkirnya muncul di checkout setelah alamat diisi."
              : "Ongkirnya dikonfirmasi admin lewat WhatsApp sebelum Anda membayar.",
          ],
          b: [tbl.wa],
        };
  }
  if (ada1(/\b(status|resi|sudah sampai|pesanan saya|orderan saya|my order|tracking)\b/))
    return {
      t: [
        "Status pesanan hanya kami sampaikan ke pemesannya.",
        "Hubungi admin dari nomor yang dipakai memesan, dan sertakan kode pesanan yang diawali TK.",
      ],
      b: [tbl.wa],
    };
  if (ada1(/\b(berapa lama|lama|kapan jadi|kapan selesai|berapa hari|cepat|how long|selesai)\b/))
    return {
      t: [
        "Pengerjaan dimulai setelah pembayaran dicek dan desain diterima.",
        "Lamanya tergantung antrean dan jumlahnya, jadi admin yang memastikan tanggalnya.",
      ],
      b: [tbl.wa],
    };
  if (ada1(/\b(alamat|lokasi|dimana|di mana|jam buka|buka jam|tutup jam|where|address|open)\b/))
    return {
      t: ["Alamat dan jam buka toko belum tercantum di sini. Admin akan memberi tahu Anda."],
      b: [tbl.wa],
    };
  if (ada1(/\b(desain|design|file|logo|edit)\b/))
    return {
      t: ["Kirim desain atau contoh yang Anda punya ke admin lewat WhatsApp, nanti dibantu dari sana."],
      b: [tbl.wa],
    };
  const asing = cekBahan(q, P);
  if (asing) return jawabBahan(asing);
  const jml = p && !meter(p) && jumlahDi(s);
  if (jml) {
    const n = +jml[1],
      kurangMin = n < mn(p);
    return {
      t: [
        kurangMin
          ? `${p.n} minimum ${nf(mn(p))} ${p.u}. Untuk jumlah itu harganya ${rp(p.price * mn(p))}.`
          : n > maks(p)
            ? `Stok ${p.n} tinggal ${nf(maks(p))} ${p.u}.`
            : `${nf(n)} ${p.u} ${p.n}: ${rp(p.price * n)}.`,
        "Belum termasuk ongkir dan kode unik.",
      ],
      b:
        n > maks(p) && !kurangMin
          ? [tbl.produk(p), tbl.wa]
          : [
              {
                t: `Masukkan ${nf(Math.max(n, mn(p)))} ${p.u} ke keranjang`,
                d: `data-asisi="${esc(p.id)}" data-n="${Math.max(n, mn(p))}"`,
              },
              tbl.produk(p),
            ],
    };
  }
  if (P.length && P.length <= 6)
    return {
      t: [
        ...P.map(barisHarga),
        ...(P.some(meter) ? ["Sebutkan ukurannya, misalnya 3 x 1 meter, nanti kami hitung harganya."] : []),
      ],
      b: P.slice(0, 3).map((x) =>
        P.length === 1 ? tbl.produk(x) : { t: x.n, d: `data-lihat="${esc(x.id)}"` },
      ),
    };
  if (ada1(/\b(bayar|pembayaran|transfer|qris|dana|cod|cash|pay\w*)\b/)) {
    const M = [punya("transfer") && (T.bank ? `transfer ke ${T.bank}` : "transfer"), punya("qris") && "QRIS"]
      .filter(Boolean)
      .join(" atau ");
    return {
      t: [
        M ? `Pembayaran lewat ${M}.` : "Pembayaran online belum dipasang. Tanyakan ke admin dulu.",
        "Tiap pesanan punya kode unik. Bayar persis sampai angka terakhir, lalu unggah buktinya di checkout.",
      ],
      b: [M ? tbl.semua : tbl.wa],
    };
  }
  if (ada1(/\b(cara|pesan|order|beli|checkout|how)\b/))
    return {
      t: [
        "1. Pilih produk dan jumlahnya.",
        "2. Checkout, pilih pengiriman, lalu bayar sesuai total.",
        "3. Kirim pesanannya lewat WhatsApp bersama foto bukti dan desain Anda.",
        "4. Admin mengecek pembayaran, lalu mengabari Anda.",
      ],
      b: [tbl.semua],
    };
  if (ada1(/\b(harga|daftar|produk|jual|apa saja|katalog|price\w*|products?|sell)\b/))
    return {
      t: [
        "Ini yang kami jual:",
        ...T.produk
          .filter(ada)
          .slice(0, 14)
          .map((x) => `${x.n}: ${rp(x.price)} per ${x.u}`),
      ],
      b: [tbl.semua],
    };
  if (ada1(/\b(terima kasih|makasih|thanks?|thank you|sip|oke?)\b/))
    return { t: ["Sama-sama. Senang bisa membantu."], b: [] };
  if (ada1(/\b(halo|hai|hi|hello|assalamu\w*|selamat|pagi|siang|sore|malam|permisi|tabe)\b/))
    return { t: ["Halo, ada yang bisa kami bantu? Sebutkan barang atau ukuran yang Anda cari."], b: [] };
  return { t: ["Untuk pertanyaan ini, admin yang bisa menjawab dengan pasti."], b: [tbl.wa] };
}
const CONTOH_AS = {
  "": ["Harga spanduk 3 x 1 meter", "Kartu nama berapa?", "Cara pesan", "Ongkir"],
  satuan: ["Harga spanduk 3 x 1 meter", "Kartu nama berapa?", "Cara pesan", "Ongkir"],
  ritel: ["10 rim HVS A4 80 gsm dan 10 buku nota 2 rangkap", "Cara pesan", "Ongkir"],
  buyer: ["Harga jumlah besar", "Invoice dan faktur pajak", "Cara bayar"],
};
/* Satu pesan: kotak kalimat, lalu tombolnya di luar kotak. Dipakai toko dan menu Ask */
const pesanChat = (m, tombol) =>
  `<div class="am${m.s ? " saya" : ""}">${m.t.map((x) => `<p${m.s ? " data-asli" : ""}>${esc(x).replace(/Rp (?=\d)/g, "Rp&nbsp;")}</p>`).join("")}</div>${m.b?.length ? `<div class="ap">${m.b.map(tombol).join("")}</div>` : ""}`;
function gambarAsisten() {
  $("#as-isi").innerHTML =
    AS.L.map((m) => pesanChat(m, (b) => `<button type="button" class="o" ${b.d}>${esc(b.t)}</button>`)).join(
      "",
    ) +
    (AS.baru
      ? `<div class="ac">${CONTOH_AS[AS.kat].map((x) => `<button type="button" class="o" data-ascontoh="${esc(x)}">${esc(x)}</button>`).join("")}</div>`
      : "");
  const e = $("#as-isi");
  /* Jawaban panjang dibaca dari pertanyaannya, bukan dari ujung bawah */
  const s = e.querySelectorAll(".saya");
  e.scrollTop = s.length ? s[s.length - 1].offsetTop - 16 : 0;
}
/* Pilihan pembeli cukup sekali: setelah dipakai, tombolnya hilang */
const lepasPilihan = () => AS.L.forEach((m) => m.pk && delete m.b);
function tanyaAsisten(q) {
  q = q.trim().slice(0, 300);
  if (!q) return;
  AS.tanya = q;
  AS.baru = false;
  AS.kat = tebakKat(q) || AS.kat;
  lepasPilihan();
  AS.L.push({ s: 1, t: [q] }, jawab(q));
  AS.L = AS.L.slice(-40);
  gambarAsisten();
}
function bukaAsisten(v) {
  const e = $("#tk-as");
  e.hidden = !v;
  $("#tk-asb").setAttribute("aria-expanded", String(v));
  if (!v) return $("#tk-asb").focus();
  mtutup();
  if (!AS.L.length)
    AS.L.push({
      t: [
        "Selamat datang. Tulis barang dan jumlahnya, kami hitungkan harganya.",
        "Anda membeli untuk siapa?",
      ],
      pk: 1,
      b: pilihKat(),
    });
  gambarAsisten();
  /* Di HP papan ketik jangan langsung menutupi pilihan */
  $(matchMedia("(pointer: coarse)").matches ? "#as-j" : "#as-q").focus();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button");
  if (!b) return;
  const d = b.dataset;
  if (d.hs) {
    HS = +d.hs;
    hsT = 0;
    gambarSlide();
  }
  if (b.id === "tk-asb") bukaAsisten($("#tk-as").hidden);
  if ("astutup" in d) bukaAsisten(false);
  if (d.ascontoh) tanyaAsisten(b.dataset.ascontoh);
  if ("aswa" in d) bukaTanya(AS.tanya);
  if (d.askat) {
    AS.kat = d.askat;
    AS.baru = true;
    lepasPilihan();
    AS.L.push({ s: 1, t: [KATP[d.askat].t] }, { t: KATP[d.askat].j, b: KATP[d.askat].b() });
    gambarAsisten();
  }
  if (d.aswat) bukaPenawaran(d.aswat);
  if (d.asbor) {
    const B = d.asbor.split(",").map((x) => x.split(":"));
    B.forEach(([id, n, p, l, lb]) => {
      if (!tp(id)) return;
      if (p) TB.uk = { ...TB.uk, [id]: { t: "", ...TB.uk?.[id], p: +p, l: +l, n: +lb } };
      tset(tp(id), +n, true);
    });
    AS.L.push({ t: ["Sudah masuk keranjang."], b: [{ t: "Checkout", d: "data-checkout" }] });
    gambarAsisten();
  }
  if (d.asisi) {
    tset(tp(d.asisi), +d.n, true);
    AS.L.push({ t: ["Sudah masuk keranjang."], b: [{ t: "Checkout", d: "data-checkout" }] });
    gambarAsisten();
  }
  if ("asturun" in d) $("#tk-produk").scrollIntoView();
  if (b.closest("#tk-as") && (d.lihat || "asturun" in d || "checkout" in d)) {
    $("#tk-as").hidden = true;
    $("#tk-asb").setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "as-f") return;
  e.preventDefault();
  tanyaAsisten($("#as-q").value);
  $("#as-q").value = "";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#tk-as").hidden && !document.querySelector("dialog[open]"))
    bukaAsisten(false);
});
