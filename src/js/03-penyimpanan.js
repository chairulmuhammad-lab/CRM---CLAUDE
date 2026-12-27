/* Penyimpanan: satu dokumen per pesanan, kertas, dan hasil telepon */
const path = (k, id) => (k === "config" ? "crm/config" : `crm/data/${k}/${id}`),
  chain = {},
  pend = {},
  RAW = {};
const cur = (k, id) => (k === "config" ? S.config : S[k][id]);
const apply = (w) =>
  w.forEach(([k, id, d]) => {
    if (k === "config") S.config = d;
    else if (d) S[k][id] = d;
    else delete S[k][id];
  });
function save(w, msg, ket) {
  if (!bolehSimpan(w)) return toast("Belum tersimpan. Bagian ini di luar peran Anda.");
  const prev = w.map(([k, id]) => [k, id, cur(k, id) ? clone(cur(k, id)) : null]);
  w = [...w, ...catatGerak(w, ket)];
  apply(w);
  sched();
  if (!demo)
    w.forEach(([k, id, d]) => {
      const p = path(k, id);
      pend[p] = (pend[p] || 0) + 1;
      chain[p] = (chain[p] || Promise.resolve())
        .then(() => (d ? db.doc(p).set(clone(d)) : db.doc(p).delete()))
        .catch(() => toast("Belum tersimpan. Periksa koneksi, lalu ulangi."))
        .then(() => {
          if (!--pend[p]) terima(k);
        });
    });
  if (!demo && w.some((x) => /^(papers|catalog|config)$/.test(x[0]))) stokAuto();
  if (msg) toast(msg, prev);
}
/* Snapshot tidak boleh menimpa perubahan lokal yang masih antre disimpan */
function terima(k) {
  const raw = RAW[k];
  if (!raw) return;
  if (k === "config") {
    if (!pend["crm/config"]) S.config = clone(raw);
  } else {
    const n = clone(raw);
    for (const id of new Set([...Object.keys(n), ...Object.keys(S[k])]))
      if (pend[path(k, id)]) {
        if (S[k][id]) n[id] = S[k][id];
        else delete n[id];
      }
    S[k] = n;
  }
  if (ready) sched();
}
function toast(m, prev) {
  undo = prev || null;
  const t = $("#toast");
  t.firstElementChild.textContent = m;
  t.querySelector("a")?.remove();
  t.lastElementChild.hidden = !prev;
  t.hidden = false;
  clearTimeout(tm);
  tm = setTimeout(() => (t.hidden = true), 8000);
}
$("#toast button").onclick = () => {
  const p = undo;
  undo = null;
  $("#toast").hidden = true;
  if (p) save(p, "", { j: "Diurungkan" });
};
let pilih = null;
/* Isian yang belum disimpan tidak boleh terhapus saat perubahan orang lain masuk */
const adaIsian = () => ["#ke-n", "#ke-q", "#ke-c"].some((x) => $(x)?.value);
const typing = () => {
  const a = document.activeElement;
  return (
    sibuk ||
    adaIsian() ||
    !!pilih?.isConnected ||
    (a && a.id !== "tm-q" && $("#main").contains(a) && a.type !== "file" && /INPUT|SELECT|TEXTAREA/.test(a.tagName))
  );
};
/* change terjadi saat fokus berpindah, jadi gambar ulang selalu ditunda sebentar */
function sched() {
  dirty = true;
  nav();
  flush();
}
let down = false;
const flush = () =>
  setTimeout(() => {
    if (dirty && !down && !typing()) draw();
  }, 60);
addEventListener("pointerdown", () => (down = true), true);
for (const x of ["pointerup", "pointercancel"])
  addEventListener(
    x,
    () => {
      down = false;
      flush();
    },
    true,
  );
document.addEventListener("focusout", flush);
addEventListener(
  "click",
  (e) => {
    if (e.target.type === "file") pilih = e.target;
  },
  true,
);
for (const x of ["change", "cancel"])
  addEventListener(
    x,
    (e) => {
      if (e.target === pilih) {
        pilih = null;
        flush();
      }
    },
    true,
  );
addEventListener("pointerdown", () => (pilih = null), true);
const ico = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
