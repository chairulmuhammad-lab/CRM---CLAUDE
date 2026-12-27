/* Barang siap jual tidak lewat Desain, Cetak, dan Finishing. Bawaannya: hanya kertas */
const siapJual = (k) => k?.siap ?? k?.jenis === "kertas";
/* Harga yang pernah tayang dalam 30 hari terakhir tetap dihormati untuk pembeli yang sudah memesan */
const hargaSah = (k, p) =>
  p > 0 &&
  (p === k.price ||
    TERBIT.produk.some((x) => x.id === k.id && x.price === p) ||
    (k.riwayat || []).some((r) => r.p === p && gap(r.t) <= 30));
const formKat = (id, k) =>
  show(`<form id="fkat" data-id="${esc(id)}"><h2 id="dT">${id ? "Ubah produk" : "Tambah produk"}</h2><div class="f"><label class="w">Nama produk<input id="kn" required maxlength="80" value="${esc(k.n)}"></label><label>Kode<input id="ks" required maxlength="30" pattern="[A-Za-z0-9._\\-]+" title="Huruf, angka, titik, atau tanda hubung" value="${esc(k.sku)}"></label><label>Gambar<select id="kj">${opt(
    Object.entries(JENIS).map(([a, b]) => [a, b[0]]),
    k.jenis || "kertas",
  )}</select></label><label>Harga (Rp)<input id="kp" type="number" min="1" required value="${esc(k.price)}"></label><label>Satuan<input id="ku" required maxlength="20" placeholder="box, buku, m²" value="${esc(k.u)}"></label><label>Jumlah minimum<input id="km" type="number" min="1" required value="${mn(k)}"></label><label>Kelipatan tombol + dan −<input id="kk" type="number" min="1" required value="${stp(k)}"></label><label class="w">Berat per satuan (gram), untuk ongkir<input id="kg-b" type="number" min="0" step="any" value="${esc(k.berat || "")}"></label>
 <label class="w">Stok<select id="kt">${opt(
   [
     ["jadi", "Dihitung sendiri"],
     ["kertas", "Dihitung dari stok kertas"],
     ["bebas", "Tanpa batas stok"],
   ],
   k.tipe || "jadi",
 )}</select></label><label data-st="jadi">Jumlah stok<input id="kq" type="number" min="0" value="${esc(k.stok ?? 0)}"></label><label data-st="kertas">Jenis kertas<select id="ka">${opt(
   papers().map((p) => [p.id, p.n]),
   k.pap,
 )}</select></label><label data-st="kertas">Plano terpakai per satuan<input id="kb" type="number" min="0" step="any" value="${esc(k.pk || 1)}"></label>
 <label class="w">Setelah dipesan<select id="kw">${opt(
   [
     ["", "Dikerjakan dulu, mulai dari Design"],
     ["1", "Langsung siap diambil atau dikirim"],
   ],
   siapJual(k) ? "1" : "",
 )}</select></label><label class="w">Spesifikasi, satu baris satu spek<textarea id="kd" style="min-height:120px;margin:5px 0 0" placeholder="Ukuran: 9 × 5,5 cm">${esc((k.spek || []).map((x) => x.join(": ")).join("\n"))}</textarea></label><label class="w">Foto produk (boleh kosong)<input id="kf-f" type="file" accept="image/*"></label></div><div class="act"><button>Simpan produk</button><button type="button" class="o" data-x>Tutup</button>${id ? `<button type="button" class="o" data-hkat="${esc(id)}">Hapus produk</button>` : ""}</div></form>`);
const tipeStok = () =>
  document.querySelectorAll("[data-st]").forEach((e) => (e.hidden = e.dataset.st !== $("#kt").value));
const dlg = $("#dlg"),
  show = (h) => {
    toastRumah.append($("#toast"));
    dlg.innerHTML = h;
    if (!dlg.open) dlg.showModal();
    if (!$("#toast").hidden && undo) toastTempat();
  },
  ord = (id) => ({ id, ...S.orders[id] });
dlg.addEventListener("close", toastTempat);
const wa = (t, x) => {
  let n = String(t || "").replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n.length > 9
    ? `<a class="bt ut" autofocus href="https://wa.me/${n}${x ? "?text=" + encodeURIComponent(x) : ""}" target="_blank" rel="noopener">Buka WhatsApp</a>`
    : "";
};
const pesDlg = (t, x, tel, sent, k, cat) =>
  show(
    `<h2 id="dT">${esc(t)}</h2><textarea id="tx" aria-label="Isi pesan">${esc(x)}</textarea><small>${tel ? "" : "Nomor WhatsApp belum ada. Salin pesannya, lalu kirim sendiri. "}${cat || ""}</small><div class="act">${wa(tel, x)}<button class="o" data-copy>Salin pesan</button>${sent ? `<button${tel ? ' class="o"' : ""} data-sent="${esc(sent)}" data-k="${k}">Tandai terkirim</button>` : ""}<button class="o" data-x>Tutup</button></div>`,
  );
const kodeBaru = () => {
  const u = new Set(
    orders()
      .filter(left)
      .map((o) => o.kode),
  );
  let k;
  for (let i = 0; i < 200; i++) {
    k = 101 + acak(899);
    if (!u.has(k)) break;
  }
  return k;
};
const idBaru = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  noBaru = () => {
    const d = new Date(),
      pre = `INV-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}-`;
    return (
      pre +
      String(
        Math.max(
          0,
          ...orders()
            .filter((o) => o.no.startsWith(pre))
            .map((o) => +o.no.slice(pre.length) || 0),
        ) + 1,
      ).padStart(3, "0")
    );
  };
const kat = () =>
  Object.entries(S.catalog)
    .map(([id, k]) => ({ id, ...k }))
    .sort((a, b) => a.n.localeCompare(b.n, "id"));
const upd = (id, f) => {
  const o = clone(S.orders[id]);
  f(o);
  return ["orders", id, o];
};
