/* Pengingat harian, cadangan mingguan, dan pita saat internet putus */
const PG_TUTUP = 17,
  PG_CADANG = 7 * 864e5,
  bacaLS = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch {
      return null;
    }
  },
  tulisLS = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
/* Cadangan hanya bisa diunduh pemilik. Tanggalnya diingat di perangkat ini */
const cadanganLama = () =>
    pemilik &&
    !demo &&
    (orders().length > 0 || Object.keys(S.kasir).length > 0) &&
    Date.now() - (+bacaLS("crm-cadangan") || 0) > PG_CADANG,
  catatCadangan = () => {
    tulisLS("crm-cadangan", Date.now());
    tutupIngat();
    setTimeout(sched);
  };
/* Yang layak mengingatkan: yang mendesak, closing setelah sore, dan cadangan. Isinya sudah mengikuti peran */
function daftarIngat() {
  const L = kerjaan().filter((x) => (x.go === "buku" ? new Date().getHours() >= PG_TUTUP : x.gawat));
  if (cadanganLama()) L.push({ n: 1, judul: "Unduh cadangan minggu ini", cadang: 1 });
  return L;
}
const teksIngat = (x) => (x.n > 1 ? `${x.judul}: ${nf(x.n)}` : x.judul);
let PGIN = null,
  PGST = "";
const elIngat = document.createElement("aside");
elIngat.id = "ingat";
elIngat.hidden = true;
elIngat.setAttribute("aria-live", "polite");
document.body.append(elIngat);
const tutupIngat = () => (elIngat.hidden = true);
function gambarIngat(L) {
  elIngat.innerHTML = `<div><strong>Pengingat hari ini</strong><button type="button" class="o" data-ingatx aria-label="Tutup pengingat">×</button></div>${L.map((x) => (x.cadang ? `<button type="button" class="o" data-unduh="json">${x.judul}</button>` : `<a href="#${x.go}"><span>${esc(x.judul)}</span>${x.n > 1 ? `<b class="num">${nf(x.n)}</b>` : ""}</a>`)).join("")}${PGST === "prompt" ? '<button type="button" data-izinp>Nyalakan pemberitahuan laptop</button>' : ""}`;
  elIngat.hidden = false;
}
/* Tiap urusan mengingatkan sekali sehari di perangkat ini */
async function ingatkan() {
  if (!ready || !izin || demo || $("#app").hidden) return;
  const h = hariIsi(Date.now()),
    s = bacaLS("crm-ingat"),
    dulu = s?.h === h ? s.k : [],
    L = daftarIngat().filter((x) => !dulu.includes(x.judul)),
    ingat = () => tulisLS("crm-ingat", { h, k: [...dulu, ...L.map((x) => x.judul)] });
  if (!L.length) return;
  if (PGIN) PGST = await PGIN.permissions.state("notifications").catch(() => "");
  if (document.hidden || !document.hasFocus()) {
    /* Hanya bila sudah diizinkan, supaya Claude tidak memunculkan pertanyaan di tengah pekerjaan */
    if (PGST !== "granted") return;
    try {
      await PGIN.notification.show({ body: L.map(teksIngat).join(". ").slice(0, 280) });
      ingat();
    } catch {}
    return;
  }
  /* Jangan muncul saat kasir sedang melayani atau dialog terbuka */
  if (dlg.open || barisKS().length) return;
  ingat();
  gambarIngat(L.slice(0, 5));
}
window.claude
  ?.use?.("desktop")
  .then((d) => d?.notification && (PGIN = d))
  .catch(() => {});
setTimeout(ingatkan, 8000);
setInterval(ingatkan, 60000);
document.addEventListener("click", (e) => {
  const t = e.target.closest?.("#ingat a, #ingat button");
  if (!t) return;
  if ("izinp" in t.dataset)
    PGIN?.permissions.request(["notifications"]).then(
      (r) => {
        PGST = r.notifications;
        tutupIngat();
        toast(
          PGST === "granted"
            ? "Pemberitahuan laptop menyala"
            : "Pemberitahuan laptop tidak dinyalakan. Pengingat tetap muncul di sini.",
        );
      },
      () => toast("Pemberitahuan laptop belum bisa dinyalakan. Pengingat tetap muncul di sini."),
    );
  else if (!("unduh" in t.dataset)) tutupIngat();
});

/* ----- Pita saat internet putus ----- */
const elPutus = document.createElement("div");
elPutus.id = "putus";
elPutus.hidden = true;
elPutus.setAttribute("role", "status");
document.body.append(elPutus);
function pita() {
  const n = ktMilik().filter((x) => x.gagal).length + (SUSUL.length ? 1 : 0),
    putus = !navigator.onLine || Date.now() - jarGagal < 20000,
    x =
      !ready || !izin || demo || $("#app").hidden
        ? ""
        : putus
          ? bolehMenu("kasir")
            ? "Internet terputus. Penjualan di Cashier tetap aman dan terkirim sendiri. Catatan lain tunggu tersambung dulu."
            : "Internet terputus. Tunggu tersambung sebelum mencatat."
          : n
            ? "Internet kembali. Mengirim catatan yang tertunda…"
            : "";
  if (elPutus.textContent !== x) elPutus.textContent = x;
  elPutus.hidden = !x;
}
addEventListener("online", pita);
addEventListener("offline", pita);
setInterval(pita, 1500);
