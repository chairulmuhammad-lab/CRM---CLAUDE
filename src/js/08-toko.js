const KATEGORI = {
  kartu: "Kartu nama",
  brosur: "Brosur dan undangan",
  nota: "Nota dan buku",
  spanduk: "Spanduk",
  kertas: "Kertas",
};
/* Tombol jumlah: dipakai di kartu, detail, dan keranjang; tsum() menyamakan semuanya */
/* Setelah metode bayar dipilih, jumlah dikunci: pembeli mungkin sudah transfer */
const kunci = () => CO && !!(TP.m || TP.bukti);
/* Barang yang dijual per m²: pembeli mengisi panjang, lebar, dan lembar; luasnya dihitung dan dibulatkan ke atas */
const meter = (p) => /^m(²|2)$/i.test(p?.u || ""),
  desimal = (n) => (+n || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 }),
  luasM = (u) => (+u?.p || 0) * (+u?.l || 0) * Math.floor(+u?.n || 0),
  luasTagih = (p, u) => (luasM(u) > 0 ? Math.max(mn(p), Math.ceil(luasM(u) - 1e-6)) : 0),
  ukuran = (id) => TB.uk?.[id],
  teksUkuran = (u) => `${desimal(u.p)} × ${desimal(u.l)} m, ${nf(u.n)} lembar`,
  tanpaUkuran = () => tpilih().find((p) => meter(p) && !ukuran(p.id)),
  /* Ukuran dan tulisan ikut di Catatan, jadi sampai ke kartu pesanan di CRM */
  catatanTk = () =>
    [
      ...tpilih()
        .filter((p) => ukuran(p.id))
        .map((p) => {
          const u = ukuran(p.id);
          return `${p.n}: ${teksUkuran(u)}${u.t ? `. Tulisan: ${u.t}` : ""}`;
        }),
      TB.catatan.trim(),
    ]
      .filter(Boolean)
      .join("\n");
let UK = null;
const formUkuran = (p) => {
  if (UK?.id !== p.id) UK = { id: p.id, p: "", l: "", n: 1, t: "", ...ukuran(p.id) };
  const n = luasTagih(p, UK);
  return `<div class="jl"><h2>Ukuran</h2></div><div class="uk"><label>Panjang (m)<input id="uk-p" type="number" inputmode="decimal" min="0.1" max="100" step="any" placeholder="3" value="${esc(UK.p)}"></label><label>Lebar (m)<input id="uk-l" type="number" inputmode="decimal" min="0.1" max="100" step="any" placeholder="1" value="${esc(UK.l)}"></label><label>Lembar<input id="uk-n" type="number" inputmode="numeric" min="1" step="1" value="${esc(UK.n)}"></label><label class="w">Tulisan di spanduk (boleh kosong)<input id="uk-t" maxlength="160" placeholder="Misalnya: Diskon 20%" value="${esc(UK.t)}"></label></div>
 <div class="jt"><p class="uh" id="uk-h" role="status">${ketUkuran(p)}</p><p class="num" aria-live="polite"><small>Subtotal</small><span id="td-s">${rp(p.price * n)}</span></p></div>`;
};
const ketUkuran = (p) => {
  const a = luasM(UK),
    n = luasTagih(p, UK);
  return !a
    ? "Isi panjang dan lebarnya."
    : n > maks(p)
      ? `Stok bahan tinggal ${nf(maks(p))} ${esc(p.u)}.`
      : Math.abs(n - a) > 1e-6
        ? `Luas ${desimal(a)} m², dihitung ${nf(n)} m²`
        : `Luas ${desimal(a)} m²`;
};
/* true bila ukuran sudah masuk keranjang */
function pakaiUkuran() {
  const p = tp(TD),
    n = luasTagih(p, UK);
  if (!n || n > maks(p)) {
    $("#uk-h").textContent = ketUkuran(p);
    $("#uk-h").classList.add("bad");
    $(+UK.p > 0 && +UK.l > 0 ? "#uk-n" : +UK.p > 0 ? "#uk-l" : "#uk-p").focus();
    return false;
  }
  TB.uk = {
    ...TB.uk,
    [p.id]: { p: +UK.p, l: +UK.l, n: Math.floor(+UK.n), t: UK.t.replace(/\s+/g, " ").trim() },
  };
  tset(p, n);
  return true;
}
const qisiMeter = (p) => {
  const id = esc(p.id),
    u = ukuran(p.id);
  return !TQ[p.id]
    ? `<button data-lihat="${id}" aria-label="Pilih ukuran ${esc(p.n)}">Pilih ukuran</button>`
    : `<span class="um"><small>${u ? teksUkuran(u) : "Ukuran belum diisi"}</small><button type="button" class="tx" data-lihat="${id}">Ubah ukuran</button><button type="button" class="tx" data-buang="${id}" aria-label="Hapus ${esc(p.n)}">Hapus</button></span>`;
};
const qisi = (p) => {
  const q = TQ[p.id] || 0,
    id = esc(p.id);
  return !ada(p) && !(kunci() && q)
    ? "<button disabled>Stok habis</button>"
    : meter(p)
      ? qisiMeter(p)
      : !q
        ? `<button data-tp="${id}" aria-label="Tambah ${esc(p.n)} ke keranjang">Tambah</button>`
        : `<span class="step"><button data-tm="${id}" aria-label="Kurangi ${esc(p.n)}">−</button><input data-tq="${id}" type="number" inputmode="numeric" min="0" step="1" value="${q}" aria-label="Jumlah ${esc(p.n)} dalam ${esc(p.u)}"><button data-tp="${id}" aria-label="Tambah ${esc(p.n)}">+</button></span>`;
};
const qw = (p) => `<div class="qw" data-w="${esc(p.id)}">${qisi(p)}</div>`;
/* Filter diambil dari spesifikasi produk, jadi produk baru dari CRM langsung ikut */
const SARING = [
  ["stok", "Ketersediaan", (p) => [ada(p) ? "Siap dipesan" : "Stok habis"]],
  ["bahan", "Kertas dan bahan", (p) => sp(p, /^(kertas|bahan)$/i)],
  ["cetak", "Cetak", (p) => sp(p, /^cetak$/i)],
  ["ukuran", "Ukuran", (p) => sp(p, /^ukuran$/i)],
  ["gram", "Gramatur", (p) => sp(p, /^gramatur$/i)],
];
const sp = (p, re) => p.spek.filter(([k, v]) => re.test(k) && v).map((x) => String(x[1]));
const nilai = (k) => SARING.find((x) => x[0] === k)[2],
  pilihF = (k) => TF.f[k] || [],
  lolos = (p, kec) =>
    SARING.every(([k, , f]) => k === kec || !pilihF(k).length || f(p).some((v) => pilihF(k).includes(v)));
const kartu = (p) =>
  `<article class="${ada(p) ? "" : "off"}"><div class="gw"><button class="gb" data-lihat="${esc(p.id)}" aria-label="Lihat ${esc(p.n)}">${pic(p)}</button>${ada(p) ? qw(p) : '<span class="lb">Stok habis</span>'}</div><button class="nm" data-lihat="${esc(p.id)}">${esc(p.n)}</button><p class="hr num">${rp(p.price)}<small> / ${esc(p.u)}</small></p>${ada(p) ? `<small class="ss">${esc(teksSisa(p))}${mn(p) > 1 ? `, minimum ${nf(mn(p))}` : ""}</small>` : ""}<p class="cp">${[
    ...sp(p, /^(kertas|bahan|gramatur)$/i),
    ...sp(p, /^ukuran$/i),
  ]
    .slice(0, 2)
    .map((v) => `<span>${esc(v)}</span>`)
    .join("")}</p></article>`;
function tlist() {
  const q = TF.q.toLowerCase().split(/\s+/).filter(Boolean),
    dasar = T.produk.filter(
      (p) =>
        (!TF.j || p.jenis === TF.j) &&
        q.every((w) => [p.n, p.sku, KATEGORI[p.jenis], ...p.spek.flat()].join(" ").toLowerCase().includes(w)),
    );
  for (const [k, , f] of SARING) TF.f[k] = pilihF(k).filter((v) => T.produk.some((p) => f(p).includes(v)));
  const L = dasar
      .filter((p) => lolos(p))
      .sort(
        (a, b) =>
          ada(b) - ada(a) ||
          (TF.s === "murah" ? a.price - b.price : TF.s === "mahal" ? b.price - a.price : 0),
      ),
    aktif = SARING.flatMap(([k]) => pilihF(k).map((v) => [k, v]));
  $("#toko").classList.toggle("cr2", !!(TF.q || TF.j || aktif.length));
  $("#tk-judul").textContent = TF.q ? `Hasil untuk “${TF.q}”` : TF.j ? KATEGORI[TF.j] : "Semua produk";
  $("#tk-jml").textContent = `${L.length} produk`;
  const fok = document.activeElement?.id;
  $("#tk-sar").innerHTML = SARING.map(([k, n, f]) => {
    const V = [...new Set([...dasar.flatMap(f), ...pilihF(k)])].sort((a, b) =>
      k === "stok" ? a.localeCompare(b) : 0,
    );
    if (!V.length) return "";
    const c = pilihF(k).length;
    return `<details data-sk="${k}" ${(TF.t[k] ?? k !== "gram") ? "open" : ""}><summary>${n}${c ? `<b>${c}</b>` : ""}</summary>${V.map(
      (v, i) => {
        const m = dasar.filter((p) => lolos(p, k) && f(p).includes(v)).length;
        return `<label><input type="checkbox" id="sr-${k}-${i}" data-sk="${k}" value="${esc(v)}" ${pilihF(k).includes(v) ? "checked" : ""}><span>${esc(v)} <small>(${m})</small></span></label>`;
      },
    ).join("")}</details>`;
  }).join("");
  if (fok?.startsWith("sr-")) document.getElementById(fok)?.focus();
  $("#tk-sb").innerHTML =
    (TF.b ? "Sembunyikan filter" : "Filter") + (aktif.length ? ` (${aktif.length})` : "");
  $("#tk-sb").setAttribute("aria-expanded", String(TF.b));
  $("#tk-isi2").classList.toggle("buka", TF.b);
  $("#tk-cip").innerHTML =
    aktif
      .map(
        ([k, v]) =>
          `<button data-bk="${k}" data-bv="${esc(v)}" aria-label="Hapus filter ${esc(v)}">${esc(v)}<span aria-hidden="true">×</span></button>`,
      )
      .join("") + (aktif.length ? '<button class="tx" data-bsemua>Hapus semua</button>' : "");
  $("#tk-list").innerHTML =
    L.map(kartu).join("") ||
    `<p class="ks">Tidak ada produk yang cocok. <button class="tx" data-tj="">Lihat semua produk</button></p>`;
}
function tdraw() {
  $("#tk-nama").textContent = T.usaha || "Pallontara";
  $("#tk-fn").textContent = T.usaha || "Pallontara";
  $("#tk-contoh").hidden = !T.produk.some((p) => p.contoh);
  $("#tk-balik").hidden = !ready;
  if (!kunci()) {
    const kr = [];
    for (const p of T.produk) {
      const q = TQ[p.id] || 0;
      TQ[p.id] = ada(p) && !(meter(p) && q > maks(p)) ? Math.min(q, maks(p)) : 0;
      if (TQ[p.id] < q) kr.push(p);
    }
    if (kr.length)
      setTimeout(() =>
        tkata(
          kr.length > 1
            ? "Stok berubah, jumlah di keranjang disesuaikan"
            : `Stok ${kr[0].n} berubah, jumlah di keranjang menjadi ${nf(TQ[kr[0].id])}`,
        ),
      );
  }
  for (const k in TQ) if (!tp(k)) delete TQ[k];
  const J = [...new Set(T.produk.map((p) => p.jenis))].filter((j) => KATEGORI[j]);
  if (TF.j && !J.includes(TF.j)) TF.j = "";
  $("#kr-dk").innerHTML = [...new Set([...TK().tarif.map((o) => o.kota), ...SULSEL])]
    .map((x) => `<option value="${esc(x)}">`)
    .join("");
  $("#tk-kat").innerHTML = [["", "Semua"], ...J.map((j) => [j, KATEGORI[j]])]
    .map(([j, n]) => `<button data-tj="${j}" aria-pressed="${TF.j === j}">${n}</button>`)
    .join("");
  $("#tk-seni").innerHTML = ["brosur", "kertas", "kartu"]
    .map(
      (j) => `<svg viewBox="0 0 400 250" fill="none">${GAMBAR[j]().replaceAll("#111111", "#565656")}</svg>`,
    )
    .join("");
  const n = noWA(T.wa);
  $("#tk-hub").innerHTML = n
    ? `<a class="ik" href="https://wa.me/${n}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(T.usaha || "toko")}" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.300-4A8 8 0 1 1 8 18.700z" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><path d="M7.800 10l1 4 1.200-3.400 1.200 3.400 1-4M13.400 14l1.500-4 1.500 4M13.900 12.800h2" fill="none" stroke="currentColor" stroke-width="1.200" stroke-linecap="round" stroke-linejoin="round"/></svg></a><button type="button" class="ik" data-tanya aria-label="Tanya dan konsultasi" title="Tanya dan konsultasi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h12v9H8l-3 3v-3H3zM18 8h3v9h-2v3l-3-3h-6v-1.500" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round"/></svg></button>`
    : "Nomor WhatsApp belum dipasang";
  tlist();
  tdet();
  tsum();
}
/* Halaman produk: alamatnya #toko-<id>, jadi tombol kembali di browser ikut bekerja */
let TD = "",
  TN = 0;
const diToko = () => /^#toko(-|$)/.test(location.hash),
  idHash = () => decodeURIComponent((location.hash.match(/^#toko-(.+)$/) || [])[1] || "");
function buka(id) {
  TD = tp(id) ? id : "";
  TN = 0;
  if (TD && CO) keCO(false);
}
const jumlahCepat = (p) => [...new Set([1, 2, 4, 10].map((x) => x * mn(p)))].filter((n) => n <= maks(p));
function tdet() {
  const p = TD && tp(TD),
    D = $("#tk-det");
  $("#toko").classList.toggle("tkd", !!p);
  if (!p) {
    TD = "";
    D.innerHTML = "";
    return;
  }
  if (!TN) TN = TQ[p.id] || mn(p);
  if (ada(p)) TN = Math.min(Math.max(TN, mn(p)), maks(p));
  const k = TK().tarif.some((o) => segar(o, TK().hari)),
    fok = document.activeElement?.closest?.("#tk-det") ? document.activeElement.id : "",
    buk = [...D.querySelectorAll("details")].map((e) => e.open);
  const lain = T.produk
      .filter((x) => x.id !== p.id)
      .sort((a, b) => ada(b) - ada(a) || (b.jenis === p.jenis) - (a.jenis === p.jenis))
      .slice(0, 4),
    ac = (i, h, t) => `<details ${(buk[i] ?? i === 0) ? "open" : ""}><summary>${h}</summary>${t}</details>`;
  D.innerHTML = `<div class="dg"><div class="dp">${pic(p)}${fotoOk(p.foto) ? "" : `<button class="o" type="button" data-gerak>${tGerak()}</button>`}</div><div class="dn"><nav class="rm" aria-label="Lokasi"><button data-tj="">Semua produk</button><span aria-hidden="true">›</span><button data-tj="${esc(p.jenis)}">${KATEGORI[p.jenis] || "Kertas"}</button></nav>
 <div class="dj"><h1>${esc(p.n)}</h1><p class="num">${rp(p.price)}<small>per ${esc(p.u)}</small></p></div><p class="ss ${ada(p) ? "" : "x"}">${esc(teksSisa(p))}</p>
 ${
   ada(p)
     ? (meter(p)
         ? formUkuran(p)
         : `<div class="jl"><h2>Jumlah</h2>${mn(p) > 1 ? `<small>Minimum ${nf(mn(p))} ${esc(p.u)}</small>` : ""}</div><div class="jc" role="group" aria-label="Pilihan jumlah">${jumlahCepat(
             p,
           )
             .map(
               (n) =>
                 `<button id="jc-${n}" data-jc="${n}" aria-pressed="${n === TN}"><span class="num">${nf(n)} ${esc(p.u)}</span></button>`,
             )
             .join("")}</div>
 <div class="jt"><span class="step"><button id="jk-" data-jk="-1" aria-label="Kurangi jumlah">−</button><input id="td-q" type="number" inputmode="numeric" min="${mn(p)}" max="${maks(p)}" value="${TN}" aria-label="Jumlah dalam ${esc(p.u)}"><button id="jk+" data-jk="1" aria-label="Tambah jumlah">+</button></span><p class="num" aria-live="polite"><small>Subtotal</small><span id="td-s">${rp(p.price * TN)}</span></p></div>`) +
       `<div class="ab"><button id="td-m" data-masuk>${TQ[p.id] ? "Perbarui keranjang" : "Masukkan ke keranjang"}</button><button id="td-b" class="o" data-beli>Beli sekarang</button></div>`
     : `<div class="ab"><button disabled>Stok habis</button></div>`
 }
 ${ac(0, "Spesifikasi", `<dl>${p.spek.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}<dt>Kode</dt><dd>${esc(p.sku)}</dd>${p.berat ? `<dt>Berat</dt><dd>${p.berat >= 1000 ? (p.berat / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " kg" : nf(p.berat) + " gram"} per ${esc(p.u)}</dd>` : ""}</dl>`)}
 ${ac(1, "Pengiriman", `<p>Ambil di toko, atau kirim lewat JNE, J&amp;T, dan TIKI. ${k ? "Ongkir muncul di checkout setelah alamat diisi." : "Ongkir dikonfirmasi admin lewat WhatsApp sebelum Anda membayar."}</p>`)}
 ${ac(
   2,
   "Pembayaran",
   `<p>${
     [punya("transfer") && (T.bank ? `transfer ke ${esc(T.bank)}` : "transfer"), punya("qris") && "QRIS"]
       .filter(Boolean)
       .join(" atau ")
       .replace(/^./, (x) => x.toUpperCase()) || "Metode pembayaran muncul di checkout"
   }. Setiap pesanan punya kode unik supaya pembayaran Anda cepat dikenali.</p>`,
 )}</div></div>
 ${lain.length ? `<div class="ln"><h2>Produk lain</h2><div class="gr">${lain.map(kartu).join("")}</div></div>` : ""}`;
  if (fok) document.getElementById(fok)?.focus();
}
function tjml(v, akhir) {
  const p = tp(TD);
  if (!p) return;
  let n = Math.max(0, Math.floor(+v || 0));
  if (n > maks(p)) {
    n = maks(p);
    tkata(`Stok ${p.n} tinggal ${nf(n)} ${p.u}`);
  }
  if (akhir && n < mn(p)) {
    n = mn(p);
    tkata(`Minimum ${nf(n)} ${p.u}`);
  }
  TN = n;
  if (akhir) tdet();
  else {
    $("#td-s").textContent = rp(p.price * n);
    document
      .querySelectorAll("[data-jc]")
      .forEach((e) => e.setAttribute("aria-pressed", String(+e.dataset.jc === n)));
  }
}
/* Panel setelah produk masuk keranjang; tidak menutup halaman supaya pembeli bisa lanjut memilih */
function masuk(id) {
  const p = tp(id),
    q = TQ[id],
    M = $("#tk-msk");
  if (!q) return;
  const lain = T.produk.filter((x) => x.id !== id && !TQ[x.id] && ada(x)).slice(0, 2);
  M.innerHTML = `<div class="mh"><h2>Masuk keranjang</h2><button class="tt" data-mtutup aria-label="Tutup">×</button></div><div class="ci">${pic(p)}<div><strong>${esc(p.n)}</strong><small>${meter(p) && ukuran(id) ? teksUkuran(ukuran(id)) + ", " : ""}${nf(q)} ${esc(p.u)}</small></div><span class="num">${rp(p.price * q)}</span></div><div class="ab"><button data-checkout>Checkout</button><button class="o" data-mtutup>Lanjut belanja</button></div>${lain.length ? `<h3>Mungkin perlu juga</h3><div class="ml">${lain.map((x) => `<button data-lihat="${esc(x.id)}">${pic(x)}<span>${esc(x.n)}<small class="num">${rp(x.price)} / ${esc(x.u)}</small></span></button>`).join("")}</div>` : ""}`;
  M.hidden = false;
}
const mtutup = () => {
  $("#tk-msk").hidden = true;
};
function tsum() {
  const L = tpilih(),
    act = document.activeElement;
  document.querySelectorAll("#toko [data-w]").forEach((e) => {
    const p = tp(e.dataset.w);
    if (!p) return;
    if (e.contains(act) && act.tagName === "INPUT") return;
    const f = e.contains(act) ? (act.dataset.tm ? "tm" : "tp") : "";
    e.innerHTML = qisi(p);
    if (f) (e.querySelector(`[data-${f}]`) || e.querySelector("button"))?.focus();
  });
  document.querySelectorAll("#toko [data-sub]").forEach((e) => {
    const p = tp(e.dataset.sub),
      q = TQ[p?.id];
    e.textContent = q ? `${nf(q)} ${p.u} = ${rp(p.price * q)}` : "";
  });
  $("#tk-n").textContent = L.length;
  $("#tk-n").hidden = !L.length;
  $("#tk-kb").setAttribute("aria-label", L.length ? `Keranjang, ${L.length} produk` : "Keranjang, kosong");
  $("#tk-tot").textContent = $("#tk-btot").textContent = rp(ttotal());
  $("#tk-bar").hidden = !L.length;
  $("#tk-bn").textContent = L.length + " produk";
  $("#toko").classList.toggle("isi", !!L.length);
  const key = L.map((p) => p.id).join();
  if (key !== TL || !$("#tk-isi").children.length) {
    TL = key;
    $("#tk-isi").innerHTML =
      L.map(
        (p) =>
          `<div class="ci">${pic(p)}<div><strong>${esc(p.n)}</strong><small>${rp(p.price)} / ${esc(p.u)}</small>${qw(p)}</div><span class="num" data-jml="${esc(p.id)}"></span></div>`,
      ).join("") || '<p class="ks">Keranjang masih kosong. Pilih produk dulu.</p>';
  }
  document.querySelectorAll("#tk-isi [data-jml]").forEach((e) => {
    const p = tp(e.dataset.jml);
    e.textContent = rp(p.price * (TQ[p.id] || 0));
  });
  $("#tk-go").hidden = !L.length;
  if (!L.length) mtutup();
  const m = $("#td-m");
  if (m) m.textContent = TQ[TD] ? "Perbarui keranjang" : "Masukkan ke keranjang";
  csum();
}
/* Dialog modal menutupi toast biasa, jadi pesan di toko tampil di dalam dialog yang terbuka */
const tkata = (m) => {
  const d = document.querySelector("#toko dialog[open]");
  if (!d) return toast(m);
  let e = d.querySelector(".kt");
  if (!e) {
    e = document.createElement("p");
    e.className = "kt";
    e.setAttribute("role", "status");
    d.append(e);
  }
  e.textContent = m;
  clearTimeout(tkata.t);
  tkata.t = setTimeout(() => e.remove(), 5000);
};
function tset(p, v, akhir) {
  v = Math.max(0, Math.floor(+v || 0));
  if (v > maks(p)) {
    v = maks(p);
    tkata(`Stok ${p.n} tinggal ${nf(v)} ${p.u}`);
    const a = document.activeElement;
    if (a?.dataset?.tq === p.id) a.value = v;
  }
  if (akhir && v > 0 && v < mn(p)) {
    v = mn(p);
    tkata(`Minimum ${nf(v)} ${p.u} untuk ${p.n}`);
  }
  TQ[p.id] = v;
  tsum();
}
