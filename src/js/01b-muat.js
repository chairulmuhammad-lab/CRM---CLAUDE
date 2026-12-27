/* Layar tunggu: logo digambar satu garis, halaman di belakangnya buram.
   Muncul hanya jika menunggu lebih dari 0,25 detik, dan tidak pernah menahan halaman yang sudah siap lebih dari 0,4 detik */
const elMuat = $("#muat");
let mtNo = 0;
function muatBuka(teks = "") {
  mtNo++;
  elMuat.classList.remove("usai");
  elMuat.hidden = false;
  $("#wait").textContent = teks;
}
function muatTutup() {
  const no = ++mtNo;
  if (elMuat.hidden) return;
  const a = elMuat.getAnimations().find((x) => x.animationName === "muat-muncul"),
    lama = a ? a.currentTime - 250 : 400;
  if (lama <= 0) return (elMuat.hidden = true);
  setTimeout(
    () => {
      if (no !== mtNo) return;
      elMuat.classList.add("usai");
      setTimeout(() => no === mtNo && (elMuat.hidden = true), 350);
    },
    Math.max(0, 400 - lama),
  );
}
