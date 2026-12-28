/* Perubahan yang menyentuh nomor invoice, stok, atau uang dikerjakan satu per satu.
   Urutannya: pegang kunci, ambil data terbaru, hitung, simpan, lepas kunci. Dua admin tidak saling menimpa */
let PEMEGANG = "p" + Math.random().toString(36).slice(2, 12);
let sibuk = false,
  tombolKini = null;
const pegangKunci = (ttlMs) => db.doc("crm/kunci").acquire({ holder: PEMEGANG, ttlMs });
async function segarkan(kol) {
  await Promise.all(
    kol.map(async (k) => {
      const s = await db.collection("crm/data/" + k).get();
      RAW[k] = Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
      terima(k);
    }),
  );
}
async function aman(kerja, tombol, kol = ["orders", "papers", "catalog"], diam) {
  /* Ketukan ganda pada tombol yang sama diabaikan; perintah lain menunggu giliran */
  if (sibuk && (!tombol || tombol === tombolKini)) return;
  for (let i = 0; sibuk && i < 300; i++) await new Promise((r) => setTimeout(r, 100));
  if (sibuk) return toast("Admin lain sedang menyimpan. Coba lagi sebentar.");
  if (demo || !db) return kerja();
  sibuk = true;
  tombolKini = tombol;
  if (!diam) $("#toast").hidden = true; // Pesan lama seperti "tekan sekali lagi" tidak berlaku lagi
  const teks = tombol?.textContent;
  const lambat = setTimeout(() => {
    if (tombol) {
      tombol.disabled = true;
      tombol.textContent = "Menyimpan…";
    }
  }, 250);
  let dapat = false;
  try {
    await Promise.all(Object.values(chain));
    let putus = 0;
    for (let i = 0; i < 16 && !dapat && putus < 3; i++) {
      try {
        dapat = (await pegangKunci(8000)).acquired;
        putus = 0;
      } catch {
        putus++;
      }
      if (!dapat) await new Promise((r) => setTimeout(r, 500 + acak(300)));
    }
    /* Tanpa kunci dan data terbaru tidak ada yang ditulis, supaya catatan orang lain tidak tertimpa */
    try {
      if (dapat) await segarkan(kol.some((k) => /papers|catalog/.test(k)) ? [...kol, "gerak"] : kol);
    } catch {
      putus = 3;
    }
    if (!dapat || putus) {
      toast(
        putus
          ? "Belum tersimpan. Periksa koneksi, lalu ulangi."
          : "Admin lain sedang menyimpan. Coba lagi sebentar.",
      );
      return;
    }
    await kerja();
    await Promise.all(Object.values(chain));
  } finally {
    if (dapat) pegangKunci(1000).catch(() => {});
    clearTimeout(lambat);
    if (tombol?.isConnected) {
      tombol.disabled = false;
      tombol.textContent = teks;
    }
    sibuk = false;
    flush();
  }
}
/* Riwayat pesanan: siapa mengubah apa, dan kapan. Tidak bisa dihapus lewat layar */
const jejak = (o, x) => (o.jejak = [...(o.jejak || []), { t: Date.now(), o: oleh(), x }].slice(-30)),
  jejakTeks = (o) =>
    o.jejak?.length
      ? `<details class="jj"><summary>Riwayat perubahan (${o.jejak.length})</summary>${[...o.jejak]
          .reverse()
          .map(
            (x) =>
              `<div class="bb"><span>${esc(x.x)}</span><small>${esc(x.o)}, ${tgl(x.t)}, ${jam(x.t)}</small></div>`,
          )
          .join("")}</details>`
      : "";
/* Desain sudah ada dan tagihan lunas: pesanan maju ke Print tanpa menunggu ditekan */
const majuSendiri = (o) => {
  if (o.st !== 0 || !o.desain || o.batal || left(o) || !(o.pays || []).length) return false;
  o.st = 1;
  jejak(o, `Pindah ke ${TAHAP[1]} otomatis, desain dan pembayaran lengkap`);
  return true;
};
/* Koreksi pembayaran yang salah ketik. Angka lama tetap tersimpan di riwayat */
function formKoreksi(id, n) {
  const i = ord(id),
    p = i.pays?.[n];
  if (!p) return;
  show(
    `<form id="fkor" data-id="${esc(id)}" data-n="${n}" data-lama="${p.n}"><h2 id="dT">Koreksi pembayaran</h2><p style="margin:8px 0 14px">${esc(i.c)}, tercatat ${rp(p.n)} pada ${tgl(p.t)}. Dipakai kalau angkanya salah ketik. Kalau uangnya memang dikembalikan ke pembeli, pakai Catat pengembalian.</p><div class="f"><label>Jumlah yang benar (Rp)<input id="kr-n" type="number" inputmode="numeric" min="0" required value="${p.n}"></label><label>Paid with${pilihBayar("kr-m", caraBayar(p.m || i.metode) === "Not recorded" ? "Cash" : caraBayar(p.m || i.metode))}</label><label class="w">Kenapa dikoreksi?<input id="kr-c" maxlength="120" required></label></div><small>Isi 0 kalau uangnya ternyata tidak pernah masuk.</small><div class="act"><button>Simpan koreksi</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
}
function simpanKoreksi(f) {
  const id = f.dataset.id,
    n = +f.dataset.n,
    p = S.orders[id]?.pays?.[n],
    baru = Math.round(+$("#kr-n").value),
    m = $("#kr-m").value,
    c = $("#kr-c").value.trim();
  if (!p || p.n !== +f.dataset.lama) {
    dlg.close();
    return toast("Pembayaran ini baru saja diubah orang lain. Periksa lagi di Invoices.");
  }
  if (!(baru >= 0) || !c) return;
  const w = upd(id, (o) => {
    o.pays[n] = { ...o.pays[n], n: baru, m };
    jejak(o, `Pembayaran ${rp(p.n)}${p.m ? ` ${p.m}` : ""} dikoreksi menjadi ${rp(baru)} ${m}. ${c}`);
    if (o.wa) for (const x of ["p", "l"]) delete o.wa[x + (o.pays.length - 1)];
  });
  if (sum(w[2].pays) < sum(w[2].refund))
    return toast("Jumlah ini lebih kecil dari uang yang sudah dikembalikan ke pembeli.");
  dlg.close();
  return save([w], `Pembayaran ${w[2].no} dikoreksi menjadi ${rp(baru)}`);
}
/* Tulisan untuk mengembalikan stok yang pernah diambil pesanan ini */
function kembali(o) {
  const m = new Map(),
    balik = (k, id, n) => {
      if (!S[k]?.[id] || !n) return;
      const f = k === "papers" ? "s" : "stok",
        x = m.get(k + "/" + id)?.[2] || clone(S[k][id]);
      x[f] = (+x[f] || 0) + n;
      m.set(k + "/" + id, [k, id, x]);
    };
  balik("papers", o.pap, o.ambil);
  for (const [k, id, n] of o.stok || []) balik(k, id, n);
  return [...m.values()];
}
const serahDlg = (id) => {
  const i = ord(id),
    cetak = i.st === 0;
  if (cetak && paid(i))
    return show(
      `<h2 id="dT">Desain belum diterima</h2><p style="margin:10px 0">Pesanan ${esc(i.c)} belum ditandai punya desain. Pastikan desain atau tulisannya sudah ada dan ukurannya cocok.</p><div class="act"><button data-next="${esc(id)}" data-paksa data-dsn>Desain sudah ada, lanjut cetak</button><button class="o" data-x>Tutup</button></div>`,
    );
  show(
    `<h2 id="dT">${cetak ? "Belum dibayar" : "Belum lunas"}</h2><p style="margin:10px 0">${cetak ? `Belum ada uang masuk dari ${esc(i.c)} untuk invoice ${esc(i.no)}, totalnya ${rp(i.total)}. Bahan yang sudah dicetak tidak bisa dijual lagi.${i.desain ? "" : " Desainnya juga belum diterima."}` : `${esc(i.c)} masih punya sisa ${rp(left(i))} untuk invoice ${esc(i.no)}.`}${tunggu(i) ? " Pembeli mengaku sudah membayar, tetapi uangnya belum dicek." : ""}</p><div class="act"><button data-pay="${esc(id)}">Catat bayar</button><button class="o" data-next="${esc(id)}" data-paksa>${cetak ? "Tetap cetak" : "Tetap serahkan"}</button><button class="o" data-x>Tutup</button></div>`,
  );
};
const batalDlg = (id) => {
  const i = ord(id),
    p = paid(i);
  show(
    `<h2 id="dT">Batalkan pesanan ${esc(i.c)}?</h2><p style="margin:10px 0">Stoknya dikembalikan. Nomor ${esc(i.no)} tetap tersimpan dengan tanda dibatalkan.</p>${p ? `<p class="bad" style="margin:10px 0">Uang ${rp(p)} sudah masuk dan harus Anda kembalikan ke pembeli.</p>` : tunggu(i) ? `<p class="bad" style="margin:10px 0">Pembeli mengaku sudah membayar. Pastikan dulu uangnya memang belum masuk.</p>` : ""}${pilihAlasan(!(i.pays || []).length || !peran() || peran() === PERAN.pcl)}<div class="act"><button data-batalya="${esc(id)}">Batalkan pesanan</button><button class="o" data-x>Tutup</button></div>`,
  );
};
function batalkan(id, a) {
  const o = S.orders[id];
  dlg.close();
  if (!o || o.batal) return;
  const stok = kembali(o),
    k = (o.pays || []).length - 1,
    w = upd(id, (x) => {
      Object.assign(x, {
        batal: Date.now(),
        totalAsal: x.total,
        total: 0,
        stAsal: x.st,
        st: 4,
        klaim: false,
        stok: [],
        ambil: 0,
        ...a,
      });
      if (x.wa) delete x.wa["l" + k];
      lepasUji(x);
    });
  return save([w, ...stok], `${o.no} dibatalkan, stoknya dikembalikan`);
}
/* Berat minimum tarif yang dipakai pesanan ini, disimpan supaya ongkirnya tetap benar saat jumlahnya diubah */
const minKirim = (via) => {
  const z = Object.values(S.ongkir).find((z) => minKg(z) > 1 && `${KURIR[z.kur]} ${z.lay}` === via);
  return z ? { min: minKg(z) } : {};
};
/* Ongkir mengikuti berat baru dengan tarif per kg yang sama. Admin tetap bisa mengubah angkanya */
function kgUbah(o) {
  const it = (o.items || []).map((x, n) => [
    S.catalog[x.id]?.berat,
    Math.max(0, Math.floor(+$(`[data-ubq="${n}"]`)?.value || 0)),
  ]);
  if (!(o.kirim?.kg > 0) || !(o.kirim.ongkir > 0) || !it.length || it.some((x) => !x[0])) return 0;
  const k = tokoKini().kirim,
    g = it.reduce((a, x) => a + x[0] * x[1], 0);
  return g ? kgTagih(g + k.kemas, k.tol) : 0;
}
document.addEventListener("input", (e) => {
  if (!("ubq" in e.target.dataset)) return;
  const o = S.orders[$("#fub")?.dataset.id],
    kg = o && kgUbah(o);
  if (!kg) return;
  $("#ub-o").value = Math.round(
    (o.kirim.ongkir / Math.max(o.kirim.kg, minKg(o.kirim))) * Math.max(kg, minKg(o.kirim)),
  );
  $("#ub-kg").textContent =
    kg === +o.kirim.kg ? "" : `Berat menjadi ${kg} kg, ongkir disesuaikan. Cek lagi ke kurir.`;
});
const tglIsi = (t) => new Date(t).toLocaleDateString("sv-SE");
function formUbah(id) {
  const i = ord(id);
  show(
    `<form id="fub" data-id="${esc(id)}"><h2 id="dT">Ubah pesanan ${esc(i.no)}</h2><div class="f"><label>Nama pembeli<input id="ub-c" required maxlength="100" value="${esc(i.c)}"></label><label>Nomor WhatsApp<input id="ub-t" inputmode="tel" maxlength="20" value="${esc(i.tel || "")}"></label><label>Target selesai<input id="ub-b" type="date" required value="${tglIsi(i.by)}"></label>${i.kirim ? `<label>Ongkir (Rp)<input id="ub-o" type="number" min="0" value="${esc(i.kirim.ongkir || 0)}"><small id="ub-kg" role="status"></small></label><label class="w">Alamat kirim<input id="ub-a" maxlength="400" value="${esc(i.kirim.alamat || "")}"></label>` : ""}${
      i.items?.length
        ? i.items
            .map(
              (x, n) =>
                `<label>${esc(x.n)} (${esc(x.u || "buah")})<input type="number" min="0" data-ubq="${n}" value="${esc(x.q)}"></label>`,
            )
            .join("")
        : `<label class="w">Pekerjaan<input id="ub-j" required maxlength="200" value="${esc(i.job)}"></label><label>Harga sebelum PPN (Rp)<input id="ub-p" type="number" min="1" required value="${esc(i.price ?? i.total)}"></label>`
    }<label class="w">Catatan<textarea id="ub-n" maxlength="500" style="min-height:70px;margin:5px 0 0">${esc(i.catatan || "")}</textarea></label></div><small>${i.items?.length ? "Stok dan total dihitung ulang. Isi 0 untuk membuang satu barang." : "Kertas yang sudah dipotong dari stok tidak berubah."}</small><div class="act"><button>Simpan perubahan</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
}
function simpanUbah(id) {
  const o = clone(S.orders[id] || {}),
    lama = o.total;
  if (!o.no || o.batal) {
    dlg.close();
    toast("Pesanan ini sudah dibatalkan.");
    return;
  }
  const tel = $("#ub-t").value.trim();
  if (tel && tel !== o.tel && !telOk(tel)) {
    $("#ub-t").setCustomValidity(bhs("Tulis nomor yang benar, misalnya 081234567890"));
    $("#ub-t").reportValidity();
    return;
  }
  const [y, m, h] = $("#ub-b").value.split("-").map(Number),
    pajak = o.price ? (o.ppn || 0) / o.price : 0;
  let w = [],
    kurang = [];
  if (o.items?.length) {
    const it = o.items
      .map((x, n) => ({ ...x, q: Math.floor(+document.querySelector(`[data-ubq="${n}"]`).value) || 0 }))
      .filter((x) => x.q > 0);
    if (!it.length) {
      toast("Semua jumlah 0. Pakai Batalkan pesanan.");
      return;
    }
    if (JSON.stringify(it) !== JSON.stringify(o.items)) {
      /* Kembalikan stok lama sementara, ambil ulang sesuai jumlah baru, lalu pulihkan supaya Urungkan tetap benar */
      const naik = kembali(o),
        asal = naik.map(([k, x]) => [k, x, S[k][x]]);
      apply(naik);
      const pk = pakai(it),
        akhir = new Map(naik.map((x) => [x[0] + x[1], x]));
      pk.w.forEach((x) => akhir.set(x[0] + x[1], x));
      apply(asal);
      w = [...akhir.values()];
      kurang = pk.kurang;
      Object.assign(o, {
        items: it,
        stok: pk.log,
        habis: kurang.join(", "),
        job: it.map((x) => `${nf(x.q)} ${x.u || "×"} ${x.n}`).join(", "),
        price: it.reduce((a, x) => a + x.q * x.p, 0),
      });
    }
  } else {
    const hl = o.price;
    o.job = $("#ub-j").value.trim();
    o.price = Math.max(1, Math.round(+$("#ub-p").value));
    if (hl !== o.price) jejak(o, `Harga ${rp(hl ?? 0)} menjadi ${rp(o.price)}`);
  }
  if (o.kirim) {
    o.kirim.kg = kgUbah(S.orders[id]) || o.kirim.kg;
    o.kirim.ongkir = Math.max(0, Math.round(+$("#ub-o").value || 0));
    o.kirim.alamat = $("#ub-a").value.trim();
  }
  const by = new Date(y, m - 1, h, 12).getTime();
  Object.assign(o, {
    c: $("#ub-c").value.trim(),
    tel,
    catatan: $("#ub-n").value.trim(),
    ppn: Math.round(o.price * pajak),
  });
  if (by > 0) o.by = by;
  o.total = o.price + o.ppn + (o.kirim?.ongkir || 0) + (o.kode || 0);
  if (o.total !== lama) jejak(o, `Total ${rp(lama)} menjadi ${rp(o.total)}`);
  if (o.total !== lama && o.wa) {
    const k = (o.pays || []).length - 1;
    for (const x of ["inv", "p" + k, "l" + k]) delete o.wa[x];
  }
  dlg.close();
  return save(
    [["orders", id, o], ...w],
    `${o.no} diubah${o.total !== lama ? `, total baru ${rp(o.total)}. Kabari pembeli lewat antrean WhatsApp` : ""}${kurang.length ? `. Stok kurang ${kurang.join(", ")}` : ""}`,
  );
}
/* Pesanan yang sudah selesai atau dibatalkan, terbaru di atas */
const riwayat = () => {
  const L = orders()
    .filter((o) => o.st > 3)
    .sort((a, b) => (b.batal || b.selesai || b.made) - (a.batal || a.selesai || a.made));
  return L.length
    ? `<section style="margin-top:44px"><h2>Completed and cancelled <small>${L.length > 10 ? `10 terbaru dari ${L.length}` : L.length}</small>${L.length > 10 ? '<a href="#tagihan">Lihat semua</a>' : ""}</h2>${L.slice(
        0,
        10,
      )
        .map(
          (o) =>
            `<div class="wq rw"><span><strong>${esc(o.c)}</strong><small>${esc(o.job)}</small></span><small>${o.batal ? "Cancelled" : dikirim(o) ? "Dikirim" : "Diambil"} ${tgl(o.batal || o.selesai || o.made)}${over(o) ? `, <span class="bad">kembalikan ${rp(over(o))}</span>` : left(o) ? `, <span class="bad">sisa ${rp(left(o))}</span>` : ""}</small><span class="ta">${o.batal ? "" : `<button class="o" data-mundur="${esc(o.id)}">Kembalikan ke Ready</button>`}<button class="o" data-inv="${esc(o.id)}">Rincian</button></span></div>`,
        )
        .join("")}</section>`
    : "";
};
/* Unduhan: pembukuan untuk Excel, atau seluruh data sebagai cadangan */
const sel = (x) => {
  const s = String(x ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) && typeof x !== "number" ? "'" + s : s).replace(/"/g, '""')}"`;
};
async function unduh(jenis) {
  const hari = tglIsi(Date.now());
  let filename, data;
  if (jenis === "buku") [data, filename] = bukuCsv();
  else {
    filename = `${hari.replaceAll("-", "")} Backup CRM Pallontara.json`;
    data = isiCadangan();
  }
  try {
    const u = await window.claude.use("downloads");
    if (!u) throw 0;
    await u.save({ filename, data });
    if (jenis === "json") catatCadangan();
    toast("Berkas diunduh");
  } catch (e) {
    toast(
      /declin|cancel|den/.test(e?.code || "")
        ? "Unduhan dibatalkan"
        : "Unduhan tidak tersedia di sini. Coba dari browser komputer.",
    );
  }
}
