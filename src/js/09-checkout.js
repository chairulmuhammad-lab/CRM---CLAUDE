/* ===== Checkout pembeli: kode unik, metode bayar, bukti, lalu WhatsApp ===== */
let TP = { ref: "", kode: 0, m: "", bukti: "", btot: 0, kirim: false, kr: "", lay: "", ong: "", th: 1 },
  CO = false;
/* Ongkir hanya dari tarif yang dicek admin di situs resmi kurir dan belum kedaluwarsa. Tidak ada angka perkiraan */
const kn = (x) =>
    String(x || "")
      .toLowerCase()
      .replace(/\bkab\.?\s/, "kabupaten ")
      .replace(/\s+/g, " ")
      .trim(),
  polos = (x) => kn(x).replace(/^(kota|kabupaten) /, "");
const samaKota = (a, b) => !!b && (kn(a) === kn(b) || (polos(b) === kn(b) && polos(a) === kn(b))),
  segar = (o, hari) => gap(o.tgl) <= hari;
const kgTagih = (g, tol) => {
  const k = g / 1000,
    f = Math.floor(k);
  return Math.max(
    1,
    k - f < +tol + 1e-9 && k - f > 1e-9 && f > 0 ? (k - f < +tol - 1e-9 ? f : f + 1) : Math.ceil(k - 1e-9),
  );
};
const cariTarif = (L, kur, kota, kec, hari) => {
  const c = L.filter(
    (o) => o.kur === kur && segar(o, hari) && samaKota(o.kota, kota) && (!o.kec || kn(o.kec) === kn(kec)),
  );
  return c
    .filter((o) => o.kec || !c.some((x) => x.kec && x.lay === o.lay))
    .sort((a, b) => minKg(a) - minKg(b) || a.kg - b.kg);
};
/* Kargo punya berat minimum. Barang yang lebih ringan tetap dibayar seberat minimum itu */
const minKg = (o) => Math.max(1, Math.round(+o?.min || 1)),
  biayaTarif = (o, kg) => o.kg * Math.max(kg, minKg(o));
const TK = () => T.kirim || { asal: "", kemas: 0, tol: 0.3, hari: 30, tarif: [] };
const beratTk = () => {
  const L = tpilih();
  return L.some((p) => !p.berat) ? 0 : L.reduce((a, p) => a + p.berat * TQ[p.id], 0) + TK().kemas;
};
const petaOk = (u) =>
  /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.(com|co\.id)\/maps|maps\.google\.(com|co\.id))[\/?]\S*$/.test(
    u,
  );
const alamat = () =>
  [TB.det, TB.kel && "Kel. " + TB.kel, TB.kec && "Kec. " + TB.kec, TB.kota, TB.pos]
    .map((x) =>
      String(x || "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join(", ");
function kirimTk() {
  if (!TP.kr) return { ok: false, o: 0 };
  if (TP.kr === "ambil") return { ok: true, o: 0, via: "Ambil di toko" };
  const g = beratTk(),
    kg = g ? kgTagih(g, TK().tol) : 0,
    L = g ? cariTarif(TK().tarif, TP.kr, TB.kota, TB.kec, TK().hari) : [],
    x = L.find((o) => o.id === TP.lay) || L[0],
    m = Math.round(+TP.ong || 0);
  return x
    ? { ok: true, o: biayaTarif(x, kg), via: `${KURIR[TP.kr]} ${x.lay}`, x, L, kg, g }
    : { ok: m > 0, o: m, via: KURIR[TP.kr], L, kg, g, man: true };
}
const kurangAlamat = () =>
  [
    ["kota", "kota atau kabupaten"],
    ["kec", "kecamatan"],
    ["det", "alamat lengkap"],
  ]
    .filter(([k]) => !String(TB[k] || "").trim())
    .map((x) => x[1])
    .join(", ");
const alamatOk = () => TP.kr === "ambil" || [TB.det, TB.kec, TB.kota].every((x) => String(x || "").trim());
const acak = (n) => {
  const a = new Uint32Array(1);
  try {
    crypto.getRandomValues(a);
  } catch {
    a[0] = Math.random() * 2 ** 32;
  }
  return a[0] % n;
};
const refBaru = () => {
  const d = new Date(),
    A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return `TK-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${Array.from({ length: 4 }, () => A[acak(A.length)]).join("")}`;
};
const hitung = () => {
    const s = ttotal(),
      ppn = Math.round((s * (+T.ppn || 0)) / 100);
    const r = kirimTk();
    return { s, ppn, k: TP.kode, r, t: s + ppn + r.o + TP.kode };
  },
  METODE = { transfer: "Transfer bank", qris: "QRIS" },
  punya = (m) => (m === "qris" ? !!T.qris : !!T.norek);
const fotoOk = (u) => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u || "");
const teksKirim = (k) =>
  TP.kr === "ambil"
    ? ""
    : `${k.kg ? `\nBerat: ${k.kg} kg` : ""}\nAlamat: ${alamat()}${petaOk(TB.peta || "") ? `\nPeta: ${TB.peta}` : ""}`;
const ttanya = () =>
  `Halo${T.usaha ? " " + T.usaha : ""}, saya mau menanyakan ongkir.\n\nKode pesanan: ${TP.ref}\nNama: ${TB.nama.trim() || "-"}\n\n${tpilih()
    .map((p) => `${p.n}, ${nf(TQ[p.id])} ${p.u}`)
    .join("\n")}\n\nKurir: ${KURIR[TP.kr]}${teksKirim(kirimTk())}\n\nBerapa ongkirnya?`;
/* Pilihan yang lebih murah disebut, tetapi tidak dipilihkan: kargo bisa jauh lebih lama */
function hematKargo(k) {
  const h = Math.min(...k.L.map((o) => biayaTarif(o, k.kg))),
    o = k.L.find((o) => biayaTarif(o, k.kg) === h);
  return k.o > h && o
    ? `<p class="nt">${esc(KURIR[TP.kr] + " " + o.lay)} lebih hemat ${rp(k.o - h)}${o.est ? `, perkiraan ${esc(o.est)} hari` : ""}.</p>`
    : "";
}
function ksum(k) {
  $("#kr-pil").innerHTML = [
    ["ambil", "Ambil di toko", "Tanpa ongkir"],
    ...Object.entries(KURIR).map(([a, b]) => [a, b, "Dikirim ke alamat"]),
  ]
    .map(
      ([a, b, c]) =>
        `<button type="button" data-kr="${a}" aria-pressed="${TP.kr === a}"><span>${esc(b)}<small>${c}</small></span></button>`,
    )
    .join("");
  const kir = TP.kr && TP.kr !== "ambil";
  $("#kr-al").hidden = !kir;
  if (!kir) {
    $("#kr-tar").innerHTML = "";
    $("#kr-man").hidden = true;
    return;
  }
  const q = alamat();
  $("#kr-cari").href =
    "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q || TB.kota || "Makassar");
  $("#kr-ps").textContent =
    TB.peta && !petaOk(TB.peta)
      ? "Ini bukan tautan Google Maps. Salin dari tombol Bagikan di Google Maps."
      : "";
  $("#kr-man").hidden = !!k.x || !alamatOk();
  $("#kr-tar").innerHTML = !TB.kota?.trim()
    ? '<p class="nt">Isi kota atau kabupaten tujuan untuk melihat ongkir.</p>'
    : k.x
      ? `<div role="group" aria-label="Layanan ${esc(KURIR[TP.kr])}">${k.L.map((o) => `<button type="button" class="ly" data-ly="${esc(o.id)}" aria-pressed="${k.x.id === o.id}"><span>${esc(KURIR[TP.kr] + " " + o.lay)}<small>${o.est ? esc(o.est) + " hari, " : ""}${rp(o.kg)} per kg, ${minKg(o) > 1 ? `minimal ${minKg(o)} kg, ` : ""}dicek ${tgl(o.tgl)}</small></span><strong class="num">${rp(biayaTarif(o, k.kg))}</strong></button>`).join("")}</div><small>Berat ${(k.g / 1000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg, dihitung ${k.kg} kg${TK().asal ? `, dari ${esc(TK().asal)}` : ""}.</small>${hematKargo(k)}`
      : `<p class="aw">Tarif ${esc(KURIR[TP.kr])} ke ${esc(TB.kota)} belum tersedia. Tanyakan ke admin dulu, jangan membayar sebelum ongkirnya pasti.</p>`;
  const n = noWA(T.wa),
    a = $("#kr-tanya");
  a.classList.toggle("mati", !n);
  if (n) a.href = `https://wa.me/${n}?text=${encodeURIComponent(ttanya())}`;
  else a.removeAttribute("href");
}
/* Tautan catat: ringkasan pesanan di belakang tanda #, jadi tidak terkirim ke server mana pun.
   Isinya bisa diubah orang, maka CRM hanya mengisikan formulir; harga tetap dari katalog dan admin yang menyimpan */
const kode64 = (x) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, ""),
  buka64 = (s) =>
    JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
      ),
    );
const tautCatat = (h) =>
  TAUTAN.replace("#toko", "#catat-") +
  kode64([
    TP.ref,
    TB.nama.trim(),
    TB.tel.trim(),
    tpilih().map((p) => [p.sku, TQ[p.id], p.price]),
    h.r.via,
    TP.kr === "ambil" ? 0 : h.r.kg || 0,
    TP.kr === "ambil" ? "" : alamat(),
    TP.kr !== "ambil" && petaOk(TB.peta || "") ? TB.peta : "",
    TP.kr === "ambil" ? 0 : h.r.o,
    h.k,
    h.t,
    TP.m,
    catatanTk(),
  ]);
/* Stok baru berkurang saat admin mencatat, jadi barang yang hampir habis ditanyakan dulu */
const tipis = () => tpilih().filter((p) => p.sisa != null && p.sisa - TQ[p.id] < mn(p));
const infoTipis = () => {
  const L = tipis(),
    n = noWA(T.wa);
  if (!L.length || TP.bukti) return "";
  const q = L.map((p) => `${p.n}, ${nf(TQ[p.id])} ${p.u}`).join("\n");
  return `<p class="aw">${esc(L.map((p) => p.n).join(" dan "))} hampir habis. Pastikan stoknya ke admin sebelum membayar.${n ? ` <a href="https://wa.me/${n}?text=${encodeURIComponent(`Halo${T.usaha ? " " + T.usaha : ""}, apakah stok ini masih ada?\n\n${q}`)}" target="_blank" rel="noopener">Tanya stok</a>` : ""}</p>`;
};
function teksCatat() {
  const m = location.hash.match(/^#catat-([\w-]{20,6000})$/);
  if (!m) return "";
  try {
    const s = (x) =>
        String(x ?? "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 500),
      n = (x) => nf(Math.max(0, +x || 0)),
      [ref, nm, tel, it, via, kg, al, peta, ong, kode, tot, met, cat] = buka64(m[1]);
    return `Kode pesanan: ${s(ref)}\nNama: ${s(nm)}\nWhatsApp: ${s(tel)}\n\n${it
      .slice(0, 50)
      .map(([k, q, p]) => `[${s(k)}]\nJumlah: ${n(q)} × Rp ${n(p)}`)
      .join(
        "\n",
      )}\n\nPengiriman: ${s(via)}\n${+kg ? `Berat: ${n(kg)} kg\n` : ""}${al ? `Alamat: ${s(al)}\n` : ""}${peta ? `Peta: ${s(peta)}\n` : ""}Ongkir: Rp ${n(ong)}\nKode unik: ${n(kode)}\nTotal bayar: Rp ${n(tot)}\nMetode: ${METODE[met] || ""}${cat ? `\n\nCatatan: ${s(cat)}` : ""}`;
  } catch {
    return "";
  }
}
/* Barang yang dicetak perlu desain dari pembeli. Kertas polos tidak */
const perluDesain = () =>
  tpilih().filter((p) => p.jenis !== "kertas" || p.spek.some(([k]) => /^cetak$/i.test(k)));
const tpesan = () => {
  const h = hitung(),
    L = tpilih(),
    ds = perluDesain();
  return `Halo${T.usaha ? " " + T.usaha : ""}, saya sudah membayar pesanan ini.\n\nKode pesanan: ${TP.ref}\nNama: ${TB.nama.trim()}\nWhatsApp: ${TB.tel.trim()}\n\n${L.map((p) => `${p.n} [${p.sku}]\nJumlah: ${nf(TQ[p.id])} ${p.u} × ${rp(p.price)} = ${rp(p.price * TQ[p.id])}`).join("\n\n")}\n\nPengiriman: ${h.r.via}${teksKirim(h.r)}\n\nTotal item: ${L.length} produk\nSubtotal: ${rp(h.s)}${h.ppn ? `\nPPN ${T.ppn}%: ${rp(h.ppn)}` : ""}${TP.kr === "ambil" ? "" : `\nOngkir: ${rp(h.r.o)}${h.r.man ? " (dari admin)" : ""}`}\nKode unik: ${h.k}\nTotal bayar: ${rp(h.t)}\nMetode: ${METODE[TP.m]}\nBukti pembayaran: fotonya saya kirim di chat ini${ds.length ? `\nDesain untuk ${ds.map((p) => p.n).join(", ")}: saya kirim di chat ini` : ""}${catatanTk() ? `\n\nCatatan: ${catatanTk()}` : ""}\n\nUntuk admin, catat di CRM:\n${tautCatat(h)}`;
};
const ingat = () => {
  clearTimeout(ingat.t);
  ingat.t = setTimeout(() => {
    try {
      localStorage.setItem("toko-keranjang", JSON.stringify({ TQ, TB, TP, CO }));
    } catch {}
  }, 300);
};
function keCO(v) {
  CO = v && tpilih().length > 0;
  if (CO && !TP.ref) Object.assign(TP, { ref: refBaru(), kode: 101 + acak(899) });
  $("#tk-cart").close();
  mtutup();
  if (CO && TD) {
    TD = "";
    if (idHash()) history.replaceState(null, "", "#toko");
    tdet();
  }
  $("#toko").classList.toggle("tkc", CO);
  csum();
  if (v || !CO) scrollTo(0, 0);
}
/* Tiga langkah: data, pengiriman, pembayaran. Langkah berikutnya terbuka setelah yang sebelumnya lengkap */
const kurang = (n) =>
  n === 1
    ? [
        !TB.nama.trim() && "nama",
        !telOk(TB.tel) && "nomor WhatsApp yang benar, misalnya 081234567890",
        tanpaUkuran() && `ukuran ${tanpaUkuran().n}`,
      ].filter(Boolean)
    : n === 2
      ? [
          !TP.kr && "pilihan pengiriman",
          TP.kr && !alamatOk() && kurangAlamat(),
          TP.kr && alamatOk() && !kirimTk().ok && "ongkir",
        ].filter(Boolean)
      : [];
function langkah(n) {
  const k = kurang(n - 1),
    e = $("#er" + (n - 1));
  e.textContent = k.length ? `Lengkapi dulu: ${k.join(", ")}.` : "";
  if (k.length) {
    const i =
      n === 2
        ? !TB.nama.trim()
          ? "#tk-nm"
          : "#tk-tl"
        : !TP.kr
          ? "[data-kr]"
          : !alamatOk()
            ? ["kota", "kec", "det"]
                .map((x) => "#kr-" + x)
                .find((x, i) => !String(TB[["kota", "kec", "det"][i]] || "").trim())
            : "#kr-ong";
    $(i)?.focus();
    return;
  }
  TP.th = n;
  csum();
  const h = $("#ls" + n + " h3");
  h.focus({ preventScroll: true });
  h.scrollIntoView({ block: "center" });
}
function tahap() {
  if (TP.th > 1 && kurang(1).length) TP.th = 1;
  if (TP.th > 2 && kurang(2).length) TP.th = 2;
  for (const n of [1, 2, 3]) {
    $("#ls" + n).className = TP.th === n ? "on" : TP.th > n ? "ok" : "";
    $("#ls" + n + " .sb").hidden = TP.th !== n;
    $("#ls" + n + " [data-ubah]")?.toggleAttribute("hidden", TP.th <= n);
    if (!kurang(n).length) $("#er" + n) && ($("#er" + n).textContent = "");
  }
  const k = kirimTk();
  $("#rk1").textContent = TP.th > 1 ? `${TB.nama.trim()}, ${TB.tel.trim()}` : "";
  $("#rk2").textContent = TP.th > 2 ? (TP.kr === "ambil" ? k.via : `${k.via}, ${rp(k.o)}. ${alamat()}`) : "";
}
function csum() {
  if (CO && !tpilih().length) CO = false;
  $("#toko").classList.toggle("tkc", CO);
  ingat();
  if (!CO) return;
  const h = hitung(),
    L = tpilih();
  if (TP.bukti && TP.btot !== h.t) {
    TP.bukti = "";
    TP.kirim = false;
    toast("Total berubah. Unggah bukti yang sesuai dengan total baru.");
  }
  $("#co-ref").textContent = TP.ref;
  tahap();
  ksum(h.r);
  const key = L.map((p) => p.id).join();
  if ($("#co-item").dataset.k !== key) {
    $("#co-item").dataset.k = key;
    $("#co-item").innerHTML = L.map(
      (p) =>
        `<div class="ci">${pic(p)}<div><strong>${esc(p.n)}</strong><small>${rp(p.price)} / ${esc(p.u)}</small>${qw(p)}</div><span class="num" data-jml="${esc(p.id)}"></span></div>`,
    ).join("");
  }
  const lb = TP.kirim ? [] : tpilih().filter((p) => TQ[p.id] > maks(p));
  $("#co-stok").hidden = !lb.length;
  $("#co-stok").textContent = lb.length
    ? `${lb.map((p) => `Stok ${p.n} tinggal ${nf(p.sisa)} ${p.u}.`).join(" ")} ${TP.bukti ? "Pesanan tetap bisa dikirim, admin akan mengabari Anda." : "Kalau belum transfer, kurangi jumlahnya dulu."}`
    : "";
  document
    .querySelectorAll("#co-item [data-jml]")
    .forEach((e) => (e.textContent = rp(tp(e.dataset.jml).price * (TQ[e.dataset.jml] || 0))));
  $("#co-tot").innerHTML =
    `<span>${L.length} produk, ${rp(h.t)}</span>${h.k ? `<span class="ku">Termasuk kode unik ${rp(h.k)}</span>` : ""}`;
  $("#co-sum").innerHTML =
    `<p><span>Subtotal</span><span class="num">${rp(h.s)}</span></p>${h.ppn ? `<p><span>PPN ${esc(T.ppn)}%</span><span class="num">${rp(h.ppn)}</span></p>` : ""}<p><span>Ongkir${h.r.via && TP.kr !== "ambil" ? " " + esc(h.r.via) : ""}</span><span class="num">${h.r.ok ? (h.r.o ? rp(h.r.o) : "Gratis") : "Belum pasti"}</span></p><p><span>Kode unik</span><span class="num">${rp(h.k)}</span></p><p class="jm"><span>${h.r.ok ? "Total bayar" : "Sementara"}</span><span class="num">${rp(h.t)}</span></p>`;
  const kosong = !T.norek && !T.qris;
  $("#co-met").innerHTML = Object.entries(METODE)
    .map(
      ([m, n]) =>
        `<button type="button" data-met="${m}" aria-pressed="${TP.m === m}" ${kosong || punya(m) ? "" : "disabled"}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${m === "qris" ? "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z" : "M3 9l9-5 9 5H3zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18"}"/></svg><span>${m === "transfer" ? "Transfer" : n}<small>${kosong || punya(m) ? (m === "qris" ? "Pindai dari aplikasi bank atau e-wallet" : T.bank ? `Ke ${esc(T.bank)}, dari bank atau e-wallet` : "Dari bank atau e-wallet") : "Belum tersedia"}</small></span></button>`,
    )
    .join("");
  const salin = (k, v) => `<button type="button" class="o" data-sc="${k}">${v}</button>`,
    nom = `<div class="br"><span><small>Nominal persis, sampai angka terakhir</small><strong class="num">${rp(h.t)}</strong></span>${salin("total", "Salin nominal")}</div>`;
  $("#co-info").innerHTML = !TP.m
    ? ""
    : !h.r.ok
      ? '<p class="aw">Nominal muncul setelah pengiriman dan ongkirnya pasti.</p>'
      : infoTipis() +
        (!punya(TP.m)
          ? `<p class="aw">${TP.m === "qris" ? "QRIS" : "Rekening"} toko belum dipasang. Jangan membayar dulu.</p>`
          : TP.m === "transfer"
            ? `<div class="br"><span><small>${esc(T.bank)}, atas nama ${esc(T.anrek)}</small><strong class="num">${esc(T.norek)}</strong></span>${salin("norek", "Salin nomor")}</div>`
            : `${fotoOk(T.qris) ? `<img class="qr" src="${T.qris}" alt="Kode QRIS toko">` : ""}<p>Pindai kode ini, lalu masukkan nominalnya.</p>`) +
        nom +
        `<small>Nominal ini sudah termasuk kode unik ${h.k}. Bayar persis supaya pembayaran Anda cepat dikenali.</small>`;
  $("#co-bk").innerHTML = fotoOk(TP.bukti)
    ? `<img src="${TP.bukti}" alt="Bukti pembayaran Anda"><div><p>Bukti siap dikirim</p><button type="button" class="o" data-sf>Salin foto</button></div>`
    : "";
  $("#co-up").textContent = TP.bukti ? "Ganti foto bukti" : "Pilih foto bukti transaksi";
  const n = noWA(T.wa),
    kur = [
      !TB.nama.trim() && "nama",
      !telOk(TB.tel) && "nomor WhatsApp yang benar, misalnya 081234567890",
      tanpaUkuran() && `ukuran ${tanpaUkuran().n}`,
      !TP.kr && "pilihan pengiriman",
      TP.kr && !alamatOk() && kurangAlamat(),
      TP.kr && alamatOk() && !h.r.ok && "ongkir",
      !TP.m && "metode pembayaran",
      TP.m && !punya(TP.m) && "pembayaran toko, karena rekeningnya belum dipasang",
      !TP.bukti && "foto bukti",
    ].filter(Boolean),
    a = $("#co-wa"),
    siap = !kur.length && !!n;
  a.classList.toggle("mati", !siap);
  a.setAttribute("aria-disabled", String(!siap));
  if (siap) a.href = `https://wa.me/${n}?text=${encodeURIComponent(tpesan())}`;
  else a.removeAttribute("href");
  $("#co-ket").textContent = kur.length
    ? `Lengkapi dulu: ${kur.join(", ")}.`
    : !n
      ? "Nomor WhatsApp toko belum dipasang."
      : perluDesain().length
        ? "WhatsApp terbuka dengan rincian pesanan. Lampirkan foto bukti dan desain Anda di chat itu, lalu kirim."
        : "WhatsApp terbuka dengan rincian pesanan. Lampirkan foto bukti di chat itu, lalu kirim.";
  const ds = perluDesain();
  $("#co-ds").hidden = !ds.length;
  $("#co-ds").textContent = ds.length
    ? `Siapkan desain untuk ${ds.map((p) => p.n).join(", ")}. Belum punya? Kirim tulisan, logo, atau contohnya. Semua dikirim di chat WhatsApp setelah memesan.`
    : "";
  $("#co-ok p").textContent = ds.length
    ? "Pastikan foto bukti dan desainnya sudah ikut terkirim di chat. Pengerjaan dimulai setelah desain diterima."
    : "Pastikan foto bukti sudah ikut terkirim di chat.";
  $("#co-ok").hidden = !TP.kirim;
}
async function salinFoto() {
  try {
    const i = new Image();
    i.src = TP.bukti;
    const png = i.decode().then(() => {
      const c = document.createElement("canvas");
      c.width = i.naturalWidth;
      c.height = i.naturalHeight;
      c.getContext("2d").drawImage(i, 0, 0);
      return new Promise((r) => c.toBlob(r, "image/png"));
    });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    toast("Foto disalin. Tempel di chat WhatsApp.");
  } catch {
    toast("Browser ini tidak bisa menyalin foto. Lampirkan dari galeri.");
  }
}
function mode(m) {
  if (m !== "toko") document.querySelectorAll("#toko dialog[open]").forEach((x) => x.close());
  $("#toko").hidden = m !== "toko";
  $("#app").hidden = m === "toko";
}
