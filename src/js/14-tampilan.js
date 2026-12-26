/* Mode terang atau gelap: pilihan disimpan di browser masing-masing; tanpa pilihan, ikut pengaturan perangkat */
const AKAR = document.documentElement,
  mqG = matchMedia("(prefers-color-scheme:dark)"),
  gelap = () => (AKAR.dataset.mode || AKAR.dataset.theme || (mqG.matches ? "dark" : "light")) === "dark";
try {
  const m = localStorage.getItem("mode-warna");
  if (m === "dark" || m === "light") AKAR.dataset.mode = m;
} catch {}
const iMode = () =>
    `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${gelap() ? "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" : "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"}"/></svg>`,
  tMode = () => (gelap() ? "Mode terang" : "Mode gelap");
function gambarMode() {
  const t = $("#tk-mode");
  t.innerHTML = iMode();
  t.setAttribute("aria-label", tMode());
  t.title = tMode();
  const c = $("#nav [data-mode]");
  if (c) c.innerHTML = iMode() + tMode();
}
mqG.addEventListener("change", gambarMode);
new MutationObserver(gambarMode).observe(AKAR, {
  attributes: true,
  attributeFilter: ["data-theme", "data-mode"],
});
gambarMode();
function nav() {
  if (!izin) {
    $("#nav").innerHTML = "";
    return;
  }
  const v = view(),
    n = {
      pesanan: orders().filter((o) => o.st < 4).length,
      tagihan: orders().filter((i) => tunggu(i) || over(i) || (left(i) && age(i) >= TOL[0])).length,
      wa: semua().length,
      akses: Object.values(S.akses).filter((a) => !a.ok && !a.cabut).length,
    };
  $("#nav").innerHTML = MENU.filter((m) => m[0] !== "akses" || pemilik)
    .map(
      ([k, t]) =>
        `${KEPALA[k] ? `<span class="gl">${KEPALA[k]}</span>` : ""}<a href="#${k}"${k == v ? ' aria-current="page"' : ""}>${ico(k)}${t}${n[k] ? `<b>${n[k]}</b>` : ""}</a>`,
    )
    .join("");
  {
    const h = `<button type="button" data-mode>${iMode()}${tMode()}</button>`,
      x = $('#nav a[href="#akses"]');
    x ? x.insertAdjacentHTML("beforebegin", h) : $("#nav").insertAdjacentHTML("beforeend", h);
  }
  const N = $("#nav"),
    a = N.querySelector("[aria-current]");
  if (a && N.scrollWidth > N.clientWidth) N.scrollLeft = a.offsetLeft - N.clientWidth / 2 + 38;
}
/* Lapis kedua: editor selain pemilik harus disetujui di menu Akses. Lapis pertama adalah status Editor di menu Share */
function pagar() {
  const a = S.akses[saya];
  $("#nav").innerHTML = "";
  $("#main").innerHTML =
    `<section class="card" style="max-width:520px"><h1>${a && !a.cabut ? "Menunggu izin admin" : "Akses CRM perlu izin admin"}</h1><p style="margin:12px 0 18px">${a && !a.cabut ? `Permintaan atas nama ${esc(a.n)} sudah terkirim. Halaman ini terbuka sendiri setelah disetujui.` : "Tulis nama Anda supaya admin tahu siapa yang meminta."}</p>${a && !a.cabut ? "" : '<form id="fakses"><label>Nama<input id="an" required maxlength="60"></label><div class="act" style="margin-top:14px"><button>Minta akses</button></div></form>'}<p style="margin-top:18px"><a href="#toko" style="color:inherit">Buka toko</a></p></section>`;
}
function draw() {
  dirty = false;
  if (!ready) return;
  izin = pemilik || !saya || !!S.akses[saya]?.ok;
  if (diToko()) {
    T = tokoKini();
    mode("toko");
    tdraw();
    return;
  }
  mode("crm");
  if (!izin) {
    if (!$("#fakses") || S.akses[saya]) pagar();
    return;
  }
  const v = view();
  nav();
  $("#main").innerHTML =
    (bedaToko()
      ? `<div class="demo"><span>${(at || aJalan) && bedaStok() ? "Stok di toko diperbarui otomatis sebentar lagi." + (bedaLain() ? " Perubahan lain perlu tombol ini." : " Jangan tutup halaman ini dulu.") : "Toko yang dilihat pembeli belum sama dengan CRM."}</span><button data-terbit>Perbarui toko</button></div>`
      : "") + V[v]();
  (({ tagihan: rows, checkout: quote, kontak: klist, tarif: plist })[v] || (() => {}))();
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
