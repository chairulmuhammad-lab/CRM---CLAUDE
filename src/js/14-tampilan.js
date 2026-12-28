/* Light mode atau gelap: pilihan disimpan di browser masing-masing; tanpa pilihan, terang */
const AKAR = document.documentElement,
  mqG = matchMedia("(prefers-color-scheme:dark)"),
  gelap = () => AKAR.dataset.mode === "dark";
try {
  const m = localStorage.getItem("warna-toko");
  if (m === "dark" || m === "light") AKAR.dataset.mode = m;
} catch {}
const iMode = () =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${gelap() ? "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" : "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"}"/></svg>`;
/* Sakelar geser: bulatannya di kiri saat terang, bergeser ke kanan saat gelap */
const isiMode = () =>
  `<span class="sakl"><span class="knop">${iMode()}</span></span><span class="md">Dark mode</span>`;
function gambarMode() {
  const t = $("#tk-mode");
  t.innerHTML = iMode();
  const mt = gelap() ? "Mode terang" : "Mode gelap";
  t.setAttribute("aria-label", mt);
  t.title = mt;
  const c = $("#nav [data-mode]");
  if (c) {
    c.setAttribute("aria-checked", String(gelap()));
    c.querySelector(".knop").innerHTML = iMode();
  }
}
mqG.addEventListener("change", gambarMode);
new MutationObserver(gambarMode).observe(AKAR, {
  attributes: true,
  attributeFilter: ["data-theme", "data-mode"],
});
gambarMode();
/* Gerak produk bisa dihentikan. Pilihannya diingat di browser masing-masing */
try {
  if (localStorage.getItem("gerak-toko") === "henti") AKAR.dataset.gerak = "henti";
} catch {}
const tGerak = () => (AKAR.dataset.gerak ? "Jalankan gerak" : "Hentikan gerak"),
  gambarGerak = () =>
    document.querySelectorAll("[data-gerak]:not(html)").forEach((b) => (b.textContent = tGerak()));
gambarGerak();
/* Konsultasi: pembeli memilih topik, lalu WhatsApp terbuka dengan pembuka pesan yang sesuai */
const TANYA = [
  ["Bantu pilih produk atau bahan", "Saya butuh saran produk atau bahan yang cocok.\n\nKebutuhan saya:"],
  [
    "Ukuran, desain, atau pesanan khusus",
    "Saya mau bertanya tentang ukuran, desain, atau pesanan khusus.\n\nRinciannya:",
  ],
  [
    "Harga dan lama pengerjaan",
    "Saya mau bertanya tentang harga dan lama pengerjaan.\n\nProduk dan jumlahnya:",
  ],
  [
    "Pengiriman atau pesanan saya",
    "Saya mau bertanya tentang pengiriman atau pesanan saya.\n\nPertanyaan saya:",
  ],
  ["Pertanyaan lain", "Saya mau bertanya:"],
];
function bukaTanya(q = "") {
  const p = TD && tp(TD),
    n = noWA(T.wa),
    L = tpilih(),
    asal = p
      ? `\n\nSaya sedang melihat ${p.n}.`
      : L.length
        ? `\n\n${CO && TP.ref ? `Kode pesanan: ${TP.ref}\n` : ""}Isi keranjang: ${L.map((x) => `${x.n}, ${nf(TQ[x.id])} ${x.u}`).join("; ")}.`
        : "";
  $("#tk-topik").innerHTML = TANYA.map(
    ([a, b]) =>
      `<a href="https://wa.me/${n}?text=${encodeURIComponent(`Halo${T.usaha ? " " + T.usaha : ""}.${asal}\n\n${b} ${q}`)}" target="_blank" rel="noopener">${a}<span aria-hidden="true">›</span></a>`,
  ).join("");
  if (q)
    $("#tk-topik").insertAdjacentHTML(
      "afterbegin",
      `<a href="https://wa.me/${n}?text=${encodeURIComponent(`Halo${T.usaha ? " " + T.usaha : ""}.${asal}\n\nSaya mau bertanya: ${q}`)}" target="_blank" rel="noopener">Kirim pertanyaan saya tadi<span aria-hidden="true">›</span></a>`,
    );
  $("#tk-tny").showModal();
}
/* Di HP menu bawah berisi empat langkah transaksi. Sisanya dibuka lewat More */
const UTAMA = ["kasir", "wa", "tagihan", "pesanan"];
let luas = false,
  ringkas = false;
/* Di layar lebar, halaman seperti Catalog sudah membuka semua menu, jadi More di sana melipatnya */
const lipatMenu = (v) => {
  ringkas = v;
  $("#nav").classList.toggle("ringkas", v);
  $("#nav [data-lain]")?.setAttribute("aria-expanded", String(!v));
};
const terbukaSendiri = () => innerWidth > 760 && $("#nav").classList.contains("dalam");
const bukaMenu = (v) => {
  luas = v;
  $("#nav").classList.toggle("luas", v);
  const b = $("#nav [data-lain]"),
    gm = $("#nav .gm");
  b?.setAttribute("aria-expanded", String(v));
  /* Di layar pendek isinya jatuh di bawah batas menu. Gulir sampai terlihat, More tetap di layar */
  if (v && b && gm) {
    const sisa = gm.scrollHeight - gm.clientHeight - gm.scrollTop,
      naik = b.getBoundingClientRect().top - gm.getBoundingClientRect().top;
    if (sisa > 0) gm.scrollTop += Math.min(sisa, Math.max(0, naik));
  }
};
document.addEventListener("click", (e) => {
  const t = e.target,
    b = t.closest?.("button"),
    L = b && b.dataset;
  if (L && "gerak" in L) {
    if (AKAR.dataset.gerak) delete AKAR.dataset.gerak;
    else AKAR.dataset.gerak = "henti";
    try {
      localStorage.setItem("gerak-toko", AKAR.dataset.gerak || "jalan");
    } catch {}
    gambarGerak();
  }
  if (L && "tanya" in L) bukaAsisten(true);
  if (L && "lipat" in L) {
    const v = $("#co-ring").classList.toggle("buka");
    b.setAttribute("aria-expanded", String(v));
    b.textContent = v ? "Tutup rincian" : "Lihat rincian";
  }
  if (L && "lain" in L) terbukaSendiri() ? lipatMenu(!ringkas) : bukaMenu(!luas);
  else if (luas && !(L && ("mode" in L || "bhs" in L))) bukaMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && luas) {
    bukaMenu(false);
    $("#nav [data-lain]")?.focus();
  }
});
let navV = "";
function nav() {
  $("#crm-nama").textContent = cfg().usaha || "Pallontara";
  if (!izin) {
    $("#nav").innerHTML = "";
    return;
  }
  const v = view(),
    n = {
      pesanan: orders().filter((o) => o.st < 4).length,
      tagihan: orders().filter((i) => tunggu(i) || over(i) || (left(i) && age(i) >= TOL[0])).length,
      wa: semua().length,
      akses: Object.keys(S.minta).length + daftarEror().length,
      stok: perluStok().length,
      tim: Math.min(belumBaca(), 99),
    };
  const M = MENU.filter((m) => m[0] !== "akses" && bolehMenu(m[0])),
    H = M.filter((m) => HARIAN.includes(m[0])).map((m) => m[0]),
    ut = [
      ...UTAMA.filter((k) => H.includes(k)),
      ...H.filter((k) => !UTAMA.includes(k) && k !== "ringkasan" && k !== "tanya" && k !== "tim"),
    ].slice(0, 4),
    kepala = (k) => Object.entries(KEPALA).find(([, L]) => L.find((x) => H.includes(x)) === k)?.[0];
  /* Menu di .gm bisa digulir sendiri. Access, bahasa, dan mode di .bw selalu diam di bawah */
  const baris = ([k, t]) =>
      `${kepala(k) ? `<span class="gl">${kepala(k)}</span>` : ""}<a href="#${k}"${ut.includes(k) ? ' class="ut"' : HARIAN.includes(k) || k === "akses" ? "" : ' class="jr"'}${k == v ? ' aria-current="page"' : ""}>${ico(k)}${t}${n[k] ? `<b>${n[k]}</b>` : ""}</a>`,
    lagi = `<button type="button" class="ut${ut.includes(v) ? "" : " kini"}" data-lain aria-expanded="${luas}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>More${(pemilik ? n.akses : 0) + n.tim ? `<b>${(pemilik ? n.akses : 0) + n.tim}</b>` : ""}</button>`,
    gulir = $("#nav .gm")?.scrollTop || 0;
  $("#nav").classList.toggle("dalam", v !== "akses" && !HARIAN.includes(v));
  $("#nav").innerHTML = `<div class="gm">${M.map((m) => baris(m) + (m[0] === H.at(-1) ? lagi : "")).join(
    "",
  )}</div><div class="bw">${pemilik ? baris(MENU.find((m) => m[0] === "akses")) : ""}${pilihBahasa()}<button type="button" role="switch" aria-checked="${gelap()}" title="Dark mode" data-mode>${isiMode()}</button></div>`;
  const gm = $("#nav .gm"),
    kini = gm.querySelector("[aria-current]");
  gm.scrollTop = gulir;
  if (kini && navV !== v) {
    const r = kini.getBoundingClientRect(),
      g = gm.getBoundingClientRect();
    if (r.bottom > g.bottom) gm.scrollTop += r.bottom - g.bottom + 8;
    else if (r.top < g.top) gm.scrollTop -= g.top - r.top + 8;
  }
  if (navV !== v) ringkas = false;
  $("#nav").classList.toggle("ringkas", ringkas);
  if (terbukaSendiri()) $("#nav [data-lain]")?.setAttribute("aria-expanded", String(!ringkas));
  navV = v;
}
/* Lapis kedua: editor selain pemilik harus disetujui di menu Access. Lapis pertama adalah status Editor di menu Share */
function pagar() {
  const a = S.minta[saya];
  $("#nav").innerHTML = "";
  if (!saya) {
    $("#main").innerHTML =
      '<section class="card" style="max-width:520px"><h1>Akun Anda belum terbaca</h1><p style="margin:12px 0 18px">CRM dikunci dulu supaya tidak ada yang masuk memakai nama orang lain. Muat ulang halaman ini. Kalau masih sama, keluar lalu masuk lagi ke Claude.</p><div class="act"><button data-ulang>Muat ulang</button></div><p style="margin-top:18px"><a href="#toko" style="color:inherit">Buka toko</a></p></section>';
    return;
  }
  $("#main").innerHTML =
    `<section class="card" style="max-width:520px"><h1>${a ? "Menunggu izin admin" : "Akses CRM perlu izin admin"}</h1><p style="margin:12px 0 18px">${a ? `Permintaan atas nama ${esc(a.n)} sudah terkirim. Halaman ini terbuka sendiri setelah disetujui.` : "Tulis nama Anda supaya admin tahu siapa yang meminta."}</p>${a ? "" : '<form id="fakses"><label>Nama<input id="an" required maxlength="60"></label><div class="act" style="margin-top:14px"><button>Minta akses</button></div></form>'}<p style="margin-top:18px"><a href="#toko" style="color:inherit">Buka toko</a></p></section>`;
}
/* Halaman yang dibiarkan terbuka semalaman ikut pindah ke hari baru, kecuali sedang melihat hari lain */
let HARI_INI = hariIsi(Date.now());
function gantiHari() {
  const h = hariIsi(Date.now());
  if (h === HARI_INI) return false;
  if (hariIsi(BK.t) === HARI_INI) BK.t = Date.now();
  HARI_INI = h;
  return true;
}
const cekHari = () => {
  if (ready && gantiHari()) sched();
};
setInterval(cekHari, 60000);
document.addEventListener("visibilitychange", cekHari);
function draw() {
  dirty = false;
  if (!ready) return;
  gantiHari();
  izin = punyaIzin();
  if (diToko()) {
    T = tokoKini();
    mode("toko");
    tdraw();
    return;
  }
  mode("crm");
  if (!izin) {
    if (!$("#fakses") || S.minta[saya]) pagar();
    return;
  }
  const ct = teksCatat();
  if (/^#catat-/.test(location.hash)) {
    history.replaceState(null, "", "#wa");
    setTimeout(() => (ct ? formPesan(ct) : toast("Tautan catat tidak terbaca. Tempel pesannya di sini.")));
  }
  const v = view();
  /* Percakapan yang sedang terbuka tidak digambar ulang dari nol: posisi gulir dan tulisan tetap */
  if (v === "tim" && $("#tm-isi")) {
    gambarTim();
    arsipOtomatis();
    return;
  }
  nav();
  $("#main").innerHTML =
    (v !== "tim" && bedaToko()
      ? `<div class="demo"><span>${(at || aJalan) && bedaStok() ? "Toko diperbarui otomatis sebentar lagi." + (bedaLain() ? " Perubahan lain perlu tombol ini." : " Jangan tutup halaman ini dulu.") : "Toko yang dilihat pembeli belum sama dengan CRM."}</span><button data-terbit>Perbarui toko</button></div>`
      : "") +
    (v === "ringkasan" ? tawarPasang() + tawarBingkai() : "") +
    V[v]() +
    (v === "ringkasan" ? aturBingkai() + `<p class="versi">Versi ${VERSI}</p>` : "");
  (
    ({
      tagihan: rows,
      checkout: quote,
      kontak: klist,
      tarif: plist,
      kasir: kisi,
      keluar: beliTampil,
      tim: siapTim,
    })[v] || (() => {})
  )();
  arsipOtomatis();
}
document.addEventListener(
  "toggle",
  (e) => {
    const k = e.target.dataset?.sk;
    if (k && e.target.tagName === "DETAILS") TF.t[k] = e.target.open;
  },
  true,
);
addEventListener("hashchange", () => {
  if (location.hash === "#tk-pesanan") return;
  const pb = !ready || !$("#toko").hidden,
    lama = TD;
  if (diToko() || (pb && demo)) {
    buka(idHash());
    mtutup();
    if (demo || !ready) tdraw();
  }
  draw();
  const kr = $("#tk-produk");
  if (lama && !TD && !CO && !$("#toko").hidden) kr.scrollIntoView();
  else scrollTo(0, 0);
});
