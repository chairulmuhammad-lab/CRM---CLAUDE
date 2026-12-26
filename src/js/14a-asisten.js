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
const AS = { L: [], tanya: "" };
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
/* Mengembalikan { t: tulisan (satu baris per paragraf), b: tombol } */
function jawab(q) {
  const s = luruskan(q),
    P = produkDitanya(s),
    p = P.length === 1 ? P[0] : null,
    ada1 = (re) => re.test(s),
    uk = s.match(/(\d+(?:\.\d+)?)\s*(?:m|meter)?\s*(?:x|×|kali|by)\s*(\d+(?:\.\d+)?)\s*(m\b|meter|cm)?/),
    sp = P.find(meter) || (uk && !P.length && T.produk.find(meter));
  if (uk && sp) {
    const k = uk[3] === "cm" ? 100 : 1,
      n = +(s.match(/(\d+)\s*(?:lembar|pcs|buah|pieces)/) || [0, 1])[1],
      u = { p: +uk[1] / k, l: +uk[2] / k, n },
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
    const kota = TK().tarif.find((o) => s.includes(polos(o.kota)));
    return kota && segar(kota, TK().hari)
      ? {
          t: [
            `Ongkir ${KURIR[kota.kur]} ${kota.lay} ke ${kota.kota}: ${rp(kota.kg)} per kg${kota.est ? `, perkiraan ${kota.est} hari` : ""}.`,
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
      t: ["Untuk status pesanan, tanyakan ke admin dan sertakan kode pesanan yang diawali TK."],
      b: [tbl.wa],
    };
  if (ada1(/\b(berapa lama|lama|kapan jadi|kapan selesai|berapa hari|cepat|how long|selesai)\b/))
    return {
      t: ["Lama pengerjaan tergantung antrean dan jumlahnya, jadi admin yang bisa memastikannya."],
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
  const jml =
    p &&
    !meter(p) &&
    s
      .replace(/\b[af]\d\b/g, " ")
      .match(/\b(\d{1,6})\s*(rim|box|dus|lembar|buku|set|pcs|buah|kotak|ream|books?|sheets?|boxes|pieces)\b/);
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
        ...(P.some(meter) ? ["Sebutkan ukurannya, misalnya 3 x 1 meter, nanti saya hitung harganya."] : []),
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
        "3. Kirim pesanannya lewat WhatsApp bersama foto bukti.",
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
    return { t: ["Halo, ada yang bisa saya bantu? Sebutkan barang atau ukuran yang Anda cari."], b: [] };
  return { t: ["Saya belum tahu jawabannya. Pertanyaan Anda bisa saya teruskan ke admin."], b: [tbl.wa] };
}
const CONTOH_AS = ["Harga spanduk 3 x 1 meter", "Kartu nama berapa?", "Cara pesan", "Ongkir"];
function gambarAsisten() {
  $("#as-isi").innerHTML =
    AS.L.map(
      (m) =>
        `<div class="${m.s ? "am saya" : "am"}">${m.t.map((x) => `<p${m.s ? " data-asli" : ""}>${esc(x)}</p>`).join("")}${(m.b || []).map((b) => `<button type="button" class="o" ${b.d}>${esc(b.t)}</button>`).join("")}</div>`,
    ).join("") +
    (AS.L.length < 2
      ? `<div class="ac">${CONTOH_AS.map((x) => `<button type="button" class="o" data-ascontoh="${esc(x)}">${esc(x)}</button>`).join("")}</div>`
      : "");
  const e = $("#as-isi");
  e.scrollTop = e.scrollHeight;
}
function tanyaAsisten(q) {
  q = q.trim().slice(0, 300);
  if (!q) return;
  AS.tanya = q;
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
      t: ["Halo, saya asisten otomatis Pallontara.", "Tanya harga, ukuran, stok, atau cara pesan."],
      b: [],
    });
  gambarAsisten();
  $("#as-q").focus();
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
