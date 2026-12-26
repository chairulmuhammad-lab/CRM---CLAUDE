/* Daftar pilihan untuk isian yang juga boleh diketik sendiri: <input data-dl="id datalist">.
   Dibuat sendiri karena daftar bawaan browser warnanya tidak ikut mode, terlalu panjang, dan menyaring pilihan yang sudah terisi */
let PD = null; // { e: isian, k: kotak, i: baris aktif }
/* Sumber khusus: pencarian wilayah memberi hasil sesuai ketikan */
const PDCARI = { "cari-wilayah": (v) => cariWil(v).map(teksWil) };
const pdPilihan = (e) =>
  PDCARI[e.dataset.dl]?.(e.value) ||
  [...($("#" + e.dataset.dl)?.options || [])].map((o) => o.value).filter(Boolean);
function pdTutup() {
  if (!PD) return;
  PD.k.remove();
  PD.e.setAttribute("aria-expanded", "false");
  PD.e.removeAttribute("aria-activedescendant");
  PD = null;
}
function pdLetak() {
  if (!PD) return;
  const r = PD.e.getBoundingClientRect(),
    tinggi = window.visualViewport?.height || innerHeight,
    bawah = tinggi - r.bottom - 12,
    atas = r.top - 12,
    naik = bawah < 180 && atas > bawah;
  if (r.bottom < 0 || r.top > innerHeight) return pdTutup();
  Object.assign(PD.k.style, {
    left: r.left + "px",
    width: r.width + "px",
    maxHeight: Math.max(96, Math.min(236, naik ? atas : bawah)) + "px",
    top: naik ? "auto" : r.bottom + 4 + "px",
    bottom: naik ? innerHeight - r.top + 4 + "px" : "auto",
  });
}
function pdIsi(saring) {
  const L = pdPilihan(PD.e),
    v = PD.e.value.trim().toLowerCase(),
    M = saring && v && !PDCARI[PD.e.dataset.dl] ? L.filter((x) => x.toLowerCase().includes(v)) : L;
  if (!M.length) return pdTutup();
  PD.i = -1;
  PD.k.innerHTML = M.map(
    (x, i) =>
      `<div role="option" id="pd-${i}" aria-selected="${x.toLowerCase() === v}" data-pd="${esc(x)}">${esc(x)}</div>`,
  ).join("");
  pdLetak();
  PD?.k.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}
function pdBuka(e, saring) {
  if (PD?.e !== e) {
    pdTutup();
    const k = document.createElement("div");
    k.className = "pd";
    k.id = "pd";
    k.dataset.asli = "";
    k.setAttribute("role", "listbox");
    k.setAttribute("aria-label", "Pilihan");
    for (const [a, b] of [
      ["role", "combobox"],
      ["aria-autocomplete", "list"],
      ["aria-controls", "pd"],
      ["aria-expanded", "true"],
    ])
      e.setAttribute(a, b);
    (e.closest("dialog") || document.body).append(k);
    PD = { e, k, i: -1 };
  }
  pdIsi(saring);
}
function pdPakai(x) {
  const e = PD.e;
  pdTutup();
  if (e.id === "kr-cw") {
    const w = WIL.W.find((w) => teksWil(w) === x);
    if (w) pakaiWil(w);
    return;
  }
  e.value = x;
  e.dispatchEvent(new Event("input", { bubbles: true }));
  e.dispatchEvent(new Event("change", { bubbles: true }));
  pdTutup();
}
document.addEventListener("click", (e) => {
  const o = e.target.closest?.("[data-pd]"),
    i = e.target.closest?.("input[data-dl]");
  if (o && PD) {
    e.preventDefault();
    pdPakai(o.dataset.pd);
  } else if (i) PD?.e === i ? pdTutup() : pdBuka(i);
  else if (PD && !PD.k.contains(e.target)) pdTutup();
});
/* Isian tetap terpilih saat daftar disentuh */
document.addEventListener("mousedown", (e) => PD?.k.contains(e.target) && e.preventDefault());
document.addEventListener("input", (e) => {
  if (e.target.dataset?.dl && e.isTrusted) pdBuka(e.target, true);
});
document.addEventListener(
  "focusout",
  (e) =>
    PD?.e === e.target &&
    setTimeout(() => PD?.e === e.target && document.activeElement !== e.target && pdTutup(), 150),
);
document.addEventListener(
  "keydown",
  (e) => {
    const i = e.target;
    if (!i.dataset?.dl) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!PD) pdBuka(i);
      const B = PD ? [...PD.k.children] : [];
      if (!B.length) return;
      B[PD.i]?.classList.remove("on");
      PD.i = (PD.i + (e.key === "ArrowDown" ? 1 : PD.i < 0 ? 0 : -1) + B.length) % B.length;
      B[PD.i].classList.add("on");
      B[PD.i].scrollIntoView({ block: "nearest" });
      i.setAttribute("aria-activedescendant", B[PD.i].id);
    } else if (e.key === "Enter" && PD?.i >= 0) {
      e.preventDefault();
      pdPakai(PD.k.children[PD.i].dataset.pd);
    } else if (e.key === "Escape" && PD) {
      e.preventDefault();
      e.stopPropagation();
      pdTutup();
    } else if (e.key === "Tab") pdTutup();
  },
  true,
);
addEventListener("resize", pdLetak);
addEventListener("scroll", (e) => PD && e.target !== PD.k && pdLetak(), true);
