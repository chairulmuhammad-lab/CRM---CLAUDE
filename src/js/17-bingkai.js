/* Garis atas yang menyatu, khusus aplikasi laptop. Garis Windows dihilangkan lewat Claude, tombol jendelanya digambar di sini.
   Izinnya bisa lepas setelah halaman diperbarui. Saat itu garis Windows kembali, dan izin hanya diminta lagi lewat tombol */
const BK_OPSI = { frame: false, dragHeight: 0, minWidth: 420, minHeight: 560 };
let BKD = null,
  bkMenyatu = false,
  bkLama = null;
const bkPilih = () => bacaLS("crm-bingkai");
const elBk = document.createElement("div");
elBk.id = "bk";
elBk.hidden = true;
elBk.innerHTML =
  '<button type="button" tabindex="-1" data-bk="kecil" title="Kecilkan" aria-label="Kecilkan"><svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg></button><button type="button" tabindex="-1" data-bk="besar" title="Penuhi layar" aria-label="Penuhi layar"><svg viewBox="0 0 10 10"><path class="m" d="M.5.5h9v9h-9z"/><path class="p" d="M.5 2.5h7v7h-7zM2.5 2.5v-2h7v7h-2"/></svg></button><button type="button" tabindex="-1" data-bk="tutup" title="Tutup" aria-label="Tutup"><svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9"/></svg></button>';
document.body.append(elBk);
const bkPenuh = () => innerWidth >= screen.availWidth - 8 && innerHeight >= screen.availHeight - 8;
/* Garis mulai di kanan panel menu, jadi panelnya tetap utuh sampai ke atas */
function bkTata() {
  if (!bkMenyatu) return;
  const a = $("#app aside").getBoundingClientRect();
  elBk.style.left = `${!$("#app").hidden && a.height > innerHeight / 2 ? Math.round(a.right) : 0}px`;
  elBk.classList.toggle("penuh", bkPenuh());
}
function tawarBingkai() {
  return BKD && !bkMenyatu && bkPilih() !== 0
    ? '<div class="demo"><span>Satukan garis atas jendela dengan Pallontara.</span><span class="bkp"><button data-bk="satu">Satukan</button><button data-bk="nanti">Nanti saja</button></span></div>'
    : "";
}
function aturBingkai() {
  if (!BKD || (!bkMenyatu && bkPilih() !== 0)) return "";
  return `<section><div class="wq"><span><strong>Garis atas jendela</strong><small>${bkMenyatu ? "Menyatu dengan Pallontara" : "Memakai garis Windows"}</small></span><button class="o" data-bk="${bkMenyatu ? "pisah" : "satu"}">${bkMenyatu ? "Pakai garis Windows" : "Satukan"}</button></div></section>`;
}
async function bkTerapkan(opsi) {
  simpanLayar();
  tulisLS("crm-bingkai-t", Date.now());
  const r = await BKD.window.setOptions(opsi);
  if (r.applied === "next_open") toast("Tutup Pallontara, lalu buka lagi supaya garis atasnya berubah.");
}
async function bkSatukan() {
  try {
    let s = await BKD.permissions.state("overlay");
    if (s === "prompt") s = (await BKD.permissions.request(["overlay"])).overlay;
    else if (s === "denied") {
      await BKD.permissions.manage();
      s = await BKD.permissions.state("overlay");
    }
    if (s !== "granted") {
      tulisLS("crm-bingkai", 0);
      sched();
      return toast("Izinnya belum diberikan. Garis atas tetap memakai garis Windows.");
    }
    tulisLS("crm-bingkai", 1);
    await bkTerapkan(BK_OPSI);
  } catch {
    toast("Garis atas belum bisa disatukan. Perbarui aplikasi Claude, lalu coba lagi.");
  }
}
async function mulaiBingkai(d) {
  /* Hanya Windows: di Mac garisnya berbeda bentuk */
  if (!d.window?.getOptions || (await d.os?.platform?.().catch(() => "")) !== "win32") return;
  BKD = d;
  const { applied } = await d.window.getOptions();
  bkMenyatu = applied?.frame === false;
  if (bkMenyatu) {
    document.body.classList.add("bk");
    elBk.hidden = false;
    bkTata();
    addEventListener("resize", bkTata);
    new MutationObserver(bkTata).observe($("#app"), { attributes: true, attributeFilter: ["hidden"] });
  } else if (
    bkPilih() === 1 &&
    Date.now() - (bacaLS("crm-bingkai-t") || 0) > 60000 &&
    (await d.permissions.state("overlay")) === "granted"
  )
    await bkTerapkan(BK_OPSI);
  if (ready) sched();
}
document.addEventListener("click", async (e) => {
  const k = e.target.closest?.("[data-bk]")?.dataset.bk,
    w = BKD?.window;
  if (!k || !w) return;
  try {
    if (k === "satu") await bkSatukan();
    if (k === "nanti") {
      tulisLS("crm-bingkai", 0);
      sched();
    }
    if (k === "pisah") {
      tulisLS("crm-bingkai", 0);
      await bkTerapkan({});
    }
    if (k === "kecil") await w.hide();
    if (k === "besar") {
      if (bkPenuh()) {
        const { availWidth: l, availHeight: t } = screen,
          u = bkLama || { width: Math.round(l * 0.8), height: Math.round(t * 0.85) };
        await w.setBounds({ x: Math.round((l - u.width) / 2), y: Math.round((t - u.height) / 2), ...u });
      } else {
        bkLama = await w.getBounds();
        await w.place({
          anchor: "top_left",
          margin: 0,
          width: screen.availWidth,
          height: screen.availHeight,
        });
      }
      bkTata();
    }
    if (k === "tutup") {
      window.close();
      /* Masih terbuka berarti Claude tidak mengizinkan halaman menutup jendelanya sendiri */
      setTimeout(() => toast("Tekan Alt F4 untuk menutup Pallontara."), 700);
    }
  } catch {
    toast("Jendela belum bisa diatur dari tombol ini. Pakai tombol Windows dan panah.");
  }
});
