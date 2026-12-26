/* Menerbitkan ulang halaman ini dengan data toko terbaru */
const halaman = (t) => {
  const E = "<" + "/script>",
    css = $("#css").textContent,
    b = $("#badan").textContent;
  return `<!DOCTYPE html>\n<html lang="id"><head><meta charset="utf-8">\n<title>${esc(document.title)}</title>\n<meta name="claude:search" content="${esc($('meta[name="claude:search"]').content)}">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style id="css">${css}</style></head><body>\n${b}\n<script type="text/plain" id="badan">${b}${E}\n<script type="application/json" id="toko-data">${JSON.stringify(t).replace(/</g, "\\u003c")}${E}\n<script id="kode">${$("#kode").textContent}${E}\n</body></html>\n`;
};
/* Stok dan nama toko terbit sendiri. Harga, rekening, dan produk baru tetap menunggu tombol, supaya isian setengah jadi tidak terlihat pembeli.
   Hanya dipicu perubahan di halaman ini, tidak pernah saat halaman dibuka. Jeda 9 detik memberi waktu untuk Urungkan */
let at = 0,
  aGagal = 0,
  aMati = false,
  aJalan = false;
const stokBaru = () => {
  const K = Object.fromEntries(tokoKini().produk.map((p) => [p.id, p]));
  return TERBIT.produk.map((p) => {
    const k = K[p.id];
    return k && k.u === p.u && k.sku === p.sku ? { ...p, sisa: k.sisa } : p;
  });
};
const bedaStok = () =>
  (cfg().usaha || TERBIT.usaha) !== TERBIT.usaha ||
  stokBaru().some((p, i) => p.sisa !== TERBIT.produk[i].sisa);
const bedaLain = () => {
  const k = tokoKini(),
    n = stokBaru();
  return inti(k) !== inti({ ...TERBIT, usaha: k.usaha, produk: n });
};
function stokAuto(ms = 9000) {
  if (aMati) return;
  clearTimeout(at);
  at = setTimeout(stokTerbit, ms);
  if (ready) sched();
}
const simpanLayar = () => {
  try {
    sessionStorage.setItem("crm-layar", JSON.stringify({ t: Date.now(), h: location.hash, F, U, KS }));
  } catch {}
};
async function stokTerbit() {
  at = 0;
  if (aJalan) return;
  if (!bedaStok()) {
    sched();
    return;
  }
  if (dlg.open || down || typing() || (view() === "kasir" && barisKS().length)) return stokAuto(3000);
  aJalan = true;
  try {
    await Promise.all(Object.values(chain));
    const a = await window.claude.use("artifact");
    if (!a) throw { code: "not_granted" };
    const produk = stokBaru(),
      usaha = cfg().usaha || TERBIT.usaha;
    simpanLayar();
    await a.publish(halaman({ ...TERBIT, usaha, produk, t: Date.now() }));
    Object.assign(TERBIT, { usaha, produk });
    TERBIT.t = Date.now();
    aGagal = 0;
    toast("Toko diperbarui");
  } catch (e) {
    if (/not_|disabled|removed/.test(e?.code || "")) aMati = true;
    else if (e?.code !== "conflict" && ++aGagal < 3) {
      aJalan = false;
      return stokAuto(60000);
    }
    if (e?.code !== "conflict") toast("Toko belum diperbarui. Tekan Perbarui toko.");
  }
  aJalan = false;
  sched();
}
async function terbit(b) {
  clearTimeout(at);
  at = 0;
  simpanLayar();
  b.disabled = true;
  b.textContent = "Memperbarui…";
  try {
    await Promise.all(Object.values(chain));
    const a = await window.claude.use("artifact");
    await a.publish(halaman({ ...tokoKini(), t: Date.now() }));
    toast("Toko diperbarui");
  } catch (e) {
    b.disabled = false;
    b.textContent = "Perbarui toko";
    toast(
      e?.code === "conflict"
        ? "Halaman baru saja diperbarui orang lain dan dimuat ulang."
        : /not_|disabled|removed/.test(e?.code || "")
          ? "Akun ini tidak bisa memperbarui toko."
          : e?.code === "too_large"
            ? "Foto terlalu besar. Kurangi jumlah foto."
            : "Toko belum diperbarui. Coba lagi.",
    );
  }
}
async function kecil(f) {
  const b = await createImageBitmap(f);
  for (const [m, q] of [
    [800, 0.78],
    [640, 0.7],
    [480, 0.6],
  ]) {
    const k = Math.min(1, m / Math.max(b.width, b.height)),
      c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(b.width * k));
    c.height = Math.max(1, Math.round(b.height * k));
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(b, 0, 0, c.width, c.height);
    const u = c.toDataURL("image/jpeg", q);
    if (u.length < 18e4) return u;
  }
  throw 0;
}
