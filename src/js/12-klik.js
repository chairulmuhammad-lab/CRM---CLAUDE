/* Perubahan satu pesanan selalu dihitung dari isi terbaru, bukan dari layar yang mungkin sudah lama */
let majuT = 0;
const ubahPesanan = (id, tombol, f) =>
  aman(
    () => (S.orders[id] ? f(S.orders[id]) : toast("Pesanan ini baru saja diubah orang lain. Periksa lagi.")),
    tombol,
    ["orders"],
  );
document.addEventListener("click", (e) => {
  const w = e.target.closest?.("#co-wa");
  if (w && w.hasAttribute("href")) {
    TP.kirim = true;
    setTimeout(csum);
  }
  if (e.target.matches?.("#toko dialog")) {
    const q = e.target.getBoundingClientRect();
    if (e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom)
      e.target.close();
  }
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.go) location.hash = d.go;
  if (d.f) {
    U.flt = d.f;
    draw();
  }
  if (d.kt) {
    U.kt = d.kt;
    U.kn = 20;
    draw();
  }
  if ("x" in d) dlg.close();
  if (d.more) {
    U[d.more] += 20;
    d.more === "kn" ? klist() : plist();
  }
  if (d.buat) {
    const c = REF.contacts.find((c) => c.id === d.buat);
    F.c = c.n;
    F.tel = /^(\+?62|0)8/.test((c.t || "").replace(/[^\d+]/g, "")) ? c.t : "";
    location.hash = "checkout";
  }
  /* Ketukan kedua yang terlalu cepat diabaikan: daftar sudah bergeser dan tombol di bawah jari milik pesanan lain */
  if (d.next && ("paksa" in d || Date.now() - majuT > 700)) {
    const j = S.orders[d.next];
    if (!("paksa" in d) && left(j) && (j.st === 3 || (j.st === 0 && !paid(j)))) serahDlg(d.next);
    else if (!("paksa" in d) && j.st === 0 && !j.desain) serahDlg(d.next);
    else
      ubahPesanan(d.next, b, (k) => {
        majuT = Date.now();
        if (k.st !== j.st || k.batal) return toast("Pesanan ini baru saja diubah orang lain. Periksa lagi.");
        if (dlg.open) dlg.close();
        return save(
          [
            upd(d.next, (o) => {
              if ("dsn" in d) o.desain = Date.now();
              o.st++;
              if (o.st === 4) o.selesai = Date.now();
              jejak(
                o,
                o.st < 4
                  ? `Pindah ke ${TAHAP[o.st]}`
                  : `${dikirim(o) ? "Dikirim" : "Diambil"}${left(o) ? `, belum lunas ${rp(left(o))}` : ""}`,
              );
            }),
          ],
          k.st < 3
            ? `${k.c} pindah ke ${TAHAP[k.st + 1]}`
            : `${k.c} sudah ${dikirim(k) ? "dikirim" : "diambil"}`,
        );
      });
  }
  if (d.desain)
    ubahPesanan(d.desain, b, (k) => {
      let maju = false;
      const w = upd(d.desain, (o) => {
        o.desain = Date.now();
        jejak(o, "Desain diterima");
        maju = majuSendiri(o);
      });
      return save([w], `Desain ${k.c} diterima${maju ? `, pindah ke ${TAHAP[1]}` : ""}`);
    });
  if (d.mundur)
    ubahPesanan(d.mundur, b, () =>
      save(
        [
          upd(d.mundur, (o) => {
            o.st = 3;
            jejak(o, "Dikembalikan ke Ready");
          }),
        ],
        "Dikembalikan ke tahap Ready",
      ),
    );
  if (d.kpay) formKoreksi(d.kpay, +d.n);
  if (d.ubahp) formUbah(d.ubahp);
  if (d.batal) batalDlg(d.batal);
  if (d.batalya) {
    const a = bacaAlasan();
    if (a) aman(() => batalkan(d.batalya, a), b);
  }
  if (d.unduh) unduh(d.unduh);
  if ("drive" in d) eksporInvoice(b);
  if ("in" in d) formMasuk(d.in);
  if (d.msg === "stok" || d.msg === "bayar") {
    const q = (d.msg === "stok" ? pesanStok : pesanBayar)()[0];
    if (q) pesDlg(q.judul, q.teks, q.tel, q.id, q.k, "");
  } else if (d.msg) {
    const q = antre(ord(d.msg)).find((q) => q.k === d.k);
    if (q)
      pesDlg(
        q.judul,
        q.teks,
        q.tel,
        q.id,
        q.k,
        q.k[0] === "r" && ord(d.msg).refund.at(-1)?.m !== "Cash"
          ? "Lampirkan foto bukti transfer pengembalian."
          : "",
      );
  }
  if ("kat" in d) {
    formKat(d.kat, S.catalog[d.kat] || {});
    tipeStok();
  }
  if ("mode" in d) {
    const m = gelap() ? "light" : "dark";
    AKAR.dataset.mode = m;
    try {
      localStorage.setItem("warna-toko", m);
    } catch {}
  }
  if ("terbit" in d) terbit(b);
  if ("ulang" in d) location.reload();
  if (d.ke) {
    e.preventDefault();
    const x = $("#" + d.ke);
    x?.scrollIntoView({ block: "center" });
    x?.focus();
  }
  if ("checkout" in d) keCO(true);
  if ("balik" in d) keCO(false);
  if (d.kr) {
    TP.kr = d.kr;
    TP.lay = "";
    csum();
    $(`[data-kr="${d.kr}"]`)?.focus();
  }
  if (d.ly) {
    TP.lay = d.ly;
    csum();
  }
  if (d.met) {
    TP.m = d.met;
    csum();
    $(`[data-met="${d.met}"]`)?.focus();
  }
  if ("sf" in d) salinFoto();
  if (d.sc)
    navigator.clipboard?.writeText(d.sc === "total" ? String(hitung().t) : T.norek).then(
      () => toast(d.sc === "total" ? "Nominal disalin" : "Nomor disalin"),
      () => toast("Tidak bisa menyalin di browser ini"),
    );
  if ("baru" in d) {
    TQ = {};
    TP = { ref: "", kode: 0, m: "", bukti: "", btot: 0, kirim: false, kr: "", lay: "", ong: "", th: 1 };
    TB.catatan = "";
    TB.uk = {};
    UK = null;
    $("#kr-ong").value = "";
    $("#tk-ct").value = "";
    keCO(false);
    tdraw();
  }
  if (d.tp || d.tm) {
    const p = T.produk.find((p) => p.id === (d.tp || d.tm)),
      q = TQ[p.id] || 0,
      v = d.tp ? (q ? q + stp(p) : mn(p)) : q - stp(p) < mn(p) ? 0 : q - stp(p);
    tset(p, v);
    if (d.tp && !q && !CO && !b.closest("dialog")) masuk(p.id);
  }
  if (d.buang) {
    tset(tp(d.buang), 0);
    delete TB.uk?.[d.buang];
    UK = null;
  }
  if (d.lihat) {
    mtutup();
    if ($("#tk-cart").open) $("#tk-cart").close();
    if (CO) keCO(false);
    location.hash = "#toko-" + encodeURIComponent(d.lihat);
  }
  if ("mtutup" in d) mtutup();
  if (d.jc) {
    TN = +d.jc;
    tdet();
  }
  if (d.jk) {
    const p = tp(TD);
    tjml(Math.max(mn(p), TN + d.jk * stp(p)), true);
  }
  if ("masuk" in d || "beli" in d) {
    const m = meter(tp(TD));
    if (!m) tset(tp(TD), TN, true);
    if (!m || pakaiUkuran()) {
      if ("beli" in d) keCO(true);
      else masuk(TD);
    }
  }
  if (d.lanjut) langkah(+d.lanjut);
  if (d.ubah) {
    TP.th = +d.ubah;
    csum();
    $("#ls" + d.ubah + " h3").focus();
  }
  if ("sb" in d) {
    TF.b = !TF.b;
    tlist();
  }
  if (d.bk) {
    TF.f[d.bk] = pilihF(d.bk).filter((v) => v !== d.bv);
    tlist();
    $("#tk-sb").focus();
  }
  if ("bsemua" in d) {
    TF.f = {};
    tlist();
    $("#tk-sb").focus();
  }
  if ("keranjang" in d) {
    mtutup();
    if (!$("#tk-cart").open) $("#tk-cart").showModal();
    tsum();
  }
  if ("tutup" in d) b.closest("dialog").close();
  if ("turun" in d)
    $("#tk-produk").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth",
    });
  if ("tj" in d) {
    TF.j = d.tj;
    if (!d.tj) {
      TF.q = "";
      TF.f = {};
      $("#tk-cari").value = "";
    }
    if (TD) {
      TD = "";
      if (idHash()) location.hash = "#toko";
    }
    tdraw();
    const p = $("#tk-produk").getBoundingClientRect().top;
    if (p < 0 || p > innerHeight * 0.6) $("#tk-produk").scrollIntoView();
  }
  if (d.tolak) {
    ubahPesanan(d.tolak, b, (k) => {
      dlg.close();
      if ((k.pays || []).length)
        return toast("Pembayaran pesanan ini baru saja dicatat orang lain. Periksa lagi di Invoices.");
      return save(
        [
          upd(d.tolak, (o) => {
            o.klaim = false;
            o.tolak = Date.now();
            jejak(o, "Dana belum masuk");
          }),
        ],
        "Pemberitahuan ke pembeli disiapkan",
      );
    });
  }
  if ("taut" in d)
    navigator.clipboard?.writeText(TAUTAN).then(
      () => toast("Tautan toko disalin"),
      () => toast(TAUTAN),
    );
  if (pemilik && (d.izin || d.cabut)) {
    const id = d.izin || d.cabut,
      a = {
        n: S.minta[id]?.n || S.akses[id].n,
        t: Date.now(),
        p: $("#pr-" + CSS.escape(id))?.value || S.akses[id]?.p || "admin",
        ok: !!d.izin,
        cabut: !d.izin,
      };
    save(
      [["akses", id, a], ...(S.minta[id] ? [["minta", id, null]] : [])],
      d.izin ? `${a.n} sekarang ${PERAN[a.p].n}` : `Akses ${a.n} dicabut`,
    );
  }
  if (pemilik && d.hizin)
    save(
      ["akses", "minta"].filter((k) => S[k][d.hizin]).map((k) => [k, d.hizin, null]),
      "Permintaan dihapus",
    );
  if ("ok2" in d) {
    const o = S.ongkir[d.ok2] || {};
    show(
      `<form id="fong" data-id="${esc(d.ok2)}"><h2 id="dT">${d.ok2 ? "Cek ulang tarif" : "Tambah tarif"}</h2><datalist id="dk2">${SULSEL.map((x) => `<option value="${x}">`).join("")}</datalist><div class="f"><label>Kurir<select id="ok-k">${opt(Object.entries(KURIR), o.kur || "jne")}</select></label><label>Layanan<input id="ok-l" required maxlength="20" placeholder="REG" value="${esc(o.lay)}"></label><label>Kota atau kabupaten tujuan<input id="ok-t" data-dl="dk2" required maxlength="60" value="${esc(o.kota)}"></label><label>Kecamatan (kosong = semua)<input id="ok-c" maxlength="60" value="${esc(o.kec)}"></label><label>Harga per kg (Rp)<input id="ok-h" type="number" min="1" required value="${esc(o.kg)}"></label><label>Berat minimal (kg)<input id="ok-m" type="number" min="1" max="1000" step="1" placeholder="1, kargo JNE 10" value="${minKg(o) > 1 ? minKg(o) : ""}"></label><label>Perkiraan hari<input id="ok-e" maxlength="12" placeholder="2-3" value="${esc(o.est)}"></label></div><label class="ck cw"><input type="checkbox" required>Harga ini sudah saya cek hari ini di situs atau agen resmi kurir</label><div class="act"><button>Simpan tarif</button><button type="button" class="o" data-x>Tutup</button>${d.ok2 ? `<button type="button" class="o" data-ho="${esc(d.ok2)}">Hapus</button>` : ""}</div></form>`,
    );
  }
  if (d.ho) {
    dlg.close();
    save([["ongkir", d.ho, null]], "Tarif dihapus");
  }
  if ("hq" in d) {
    const c = clone(cfg());
    c.qris = "";
    save([["config", "", c]], "QRIS dihapus");
  }
  if (d.hkat) {
    dlg.close();
    save([["catalog", d.hkat, null]], "Produk dihapus");
  }
  if ("sah" in d)
    show(
      `<h2 id="dT">Pakai semua produk ini?</h2><p style="margin:10px 0">${kat().filter((k) => k.contoh).length} produk akan dijual dengan harga dan stok yang tertulis sekarang. Setelah itu tekan Perbarui toko supaya tanda contoh hilang.</p><div class="act"><button data-sahya>Pakai semua</button><button class="o" data-x>Tutup</button></div>`,
    );
  if ("sahya" in d)
    aman(() => {
      dlg.close();
      save(
        kat()
          .filter((k) => k.contoh)
          .map(({ id }) => {
            const k = { ...clone(S.catalog[id]), contoh: false };
            delete k.acuan;
            return ["catalog", id, k];
          }),
        "Semua produk disetujui. Tekan Perbarui toko",
      );
    }, b);
  if ("pesan" in d) formPesan();
  if (d.ref) {
    const i = ord(d.ref);
    show(
      `<form id="fref" data-id="${esc(i.id)}"><h2 id="dT">Catat pengembalian</h2><p style="margin:8px 0 14px">${esc(i.c)}, kelebihan ${rp(over(i))}. Kembalikan uangnya dulu, lalu catat di sini.</p><div class="f"><label>Jumlah dikembalikan (Rp)<input id="rn" type="number" min="1" max="${over(i)}" required value="${over(i)}"></label><label>Paid with<select id="rm">${opt(
        ["Transfer", "Cash"].map((x) => [x, x]),
        i.pays?.at(-1)?.m === "Cash" ? "Cash" : "Transfer",
      )}</select></label><label>Nomor referensi (boleh kosong)<input id="rr" maxlength="60"></label></div><div class="act"><button>Simpan pengembalian</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
    );
  }
  if ("quote" in d) pesDlg("Penawaran", tawar(), F.tel);
  if ("copy" in d) {
    const t = $("#tx");
    navigator.clipboard?.writeText(t.value).then(
      () => (b.textContent = "Tersalin"),
      () => {
        t.select();
        b.textContent = "Tekan Ctrl+C";
      },
    );
  }
  if (d.sent === "bayar") {
    dlg.close();
    aman(
      () =>
        save(
          perluBayar().map((r) => ["rutin", r.id, { ...clone(S.rutin[r.id]), kb: r.t }]),
          "Pesan ditandai terkirim",
        ),
      null,
      ["rutin"],
    );
  } else if (d.sent === "stok") {
    dlg.close();
    aman(
      () => save([["gerak", "_kabar", { m: tingkatKini(), t: Date.now() }]], "Pesan ditandai terkirim"),
      null,
      ["gerak"],
    );
  } else if (d.sent) {
    dlg.close();
    ubahPesanan(d.sent, null, () =>
      save([upd(d.sent, (o) => ((o.wa = o.wa || {})[d.k] = Date.now()))], "Pesan ditandai terkirim"),
    );
  }
  if (d.pay) {
    const i = ord(d.pay);
    show(
      `<form id="fpay" data-id="${esc(i.id)}"><h2 id="dT">Catat pembayaran</h2><p style="margin:8px 0 14px">${esc(i.c)}, sisa ${rp(left(i))}${i.ref ? `<br><small>${esc(i.ref)}, ${esc(i.metode || "")}, kode unik ${i.kode}</small>` : ""}</p><label>Jumlah yang masuk ke rekening (Rp)<input id="amt" type="number" min="1" required value="${left(i)}" data-sisa="${left(i)}" data-ada="${(i.pays || []).length}"></label><label style="display:block;margin-top:12px">Paid with<select id="am-m">${opt(
        BAYAR.map((x) => [x, x]),
        caraBayar(i.metode) === "Not recorded" ? "Cash" : caraBayar(i.metode),
      )}</select></label><p class="tot" id="hit">Pembayaran pas</p><label class="ck cw"><input type="checkbox" required>Uangnya sudah saya terima atau cocokkan dengan mutasi rekening</label><div class="act"><button>Simpan pembayaran</button>${tunggu(i) ? `<button type="button" class="o" data-tolak="${esc(i.id)}">Dana belum masuk</button>` : ""}<button type="button" class="o" data-x>Tutup</button></div></form>`,
    );
  }
  if ("addp" in d)
    show(
      `<form id="fpap"><h2 id="dT">Tambah jenis kertas</h2><div class="f"><label class="w">Nama, misalnya Ivory 250 gsm<input id="np" required maxlength="60"></label><label>Gramatur<input id="ng" type="number" min="1" max="2000" required></label><label>Harga per plano (Rp)<input id="nh" type="number" min="0"></label><label>Lebar (cm)<input id="nw" type="number" min="10" max="300" step="any" value="65" required></label><label>Panjang (cm)<input id="nl" type="number" min="10" max="300" step="any" value="100" required></label></div><div class="act"><button>Simpan kertas</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
    );
  if (d.inv) {
    const i = ord(d.inv);
    show(
      `<h2 id="dT">Invoice ${esc(i.no)}</h2><p style="margin-top:8px">${esc(nama())}</p><small>Untuk ${esc(i.c)}, terbit ${tgl(i.made)}, ${i.batal ? `dibatalkan ${tgl(i.batal)}` : `batas pelunasan ${tgl(plus(i.made, TOL[1]))}`}</small>${i.catatan ? `<p style="margin-top:10px">Catatan pembeli: ${esc(i.catatan)}</p>` : ""}<table><tbody><tr><td>${esc(i.job)}</td><td class="num">${rp(i.price ?? i.total)}</td></tr>${i.ppn ? `<tr><td>PPN</td><td class="num">${rp(i.ppn)}</td></tr>` : ""}${i.kirim?.ongkir ? `<tr><td>Ongkir ${esc(i.kirim.via)}</td><td class="num">${rp(i.kirim.ongkir)}</td></tr>` : ""}${i.kode ? `<tr><td>Kode unik</td><td class="num">${rp(i.kode)}</td></tr>` : ""}${(i.pays || []).map((p, n) => `<tr><td>Pembayaran ${tgl(p.t)}${p.o ? `<small> oleh ${esc(p.o)}</small>` : ""}<button type="button" class="o kr" data-kpay="${esc(i.id)}" data-n="${n}">Koreksi</button></td><td class="num">−${rp(p.n)}</td></tr>`).join("")}${(i.refund || []).map((p) => `<tr><td>Pengembalian ${tgl(p.t)}${p.o ? `<small> oleh ${esc(p.o)}</small>` : ""}</td><td class="num">${rp(p.n)}</td></tr>`).join("")}<tr><td><strong>${over(i) ? "Kelebihan" : "Sisa tagihan"}</strong></td><td class="num"><strong>${rp(over(i) || left(i))}</strong></td></tr></tbody></table>${jejakTeks(i)}${i.arsip ? `<small>PDF tersimpan di Google Drive ${tgl(i.arsip.t)}</small>` : ""}<div class="act"><button data-x autofocus>Tutup</button><button class="o" data-pdf="${esc(i.id)}">Unduh PDF</button>${pemilik && i.arsip?.v !== sidik(i) ? `<button class="o" data-pdfdrive="${esc(i.id)}">Simpan PDF ke Drive</button>` : ""}${i.batal ? "" : `<button class="o" data-ubahp="${esc(i.id)}">Ubah pesanan</button><button class="o" data-batal="${esc(i.id)}">Batalkan pesanan</button>`}</div>`,
    );
  }
});

/* Formulir catat pesanan. Isinya bisa datang dari tempelan pesan atau dari tautan catat di WhatsApp */
function formPesan(teks) {
  show(
    `<form id="fwa"><h2 id="dT">Catat pesanan WhatsApp</h2><label style="display:block;margin-top:12px">Tempel pesan pembeli dari katalog<textarea id="wp" style="min-height:110px;margin:6px 0 0"></textarea></label><small id="wi">Nama, produk, dan jumlahnya terisi sendiri.</small><div class="f"><label>Nama pembeli<input id="wc" required maxlength="100"></label><label>Nomor WhatsApp<input id="wt" required inputmode="tel" maxlength="20"></label></div><div style="margin-top:14px">${kat()
      .map(
        (k) =>
          `<label class="wq"><span><strong>${esc(k.n)}</strong><small>${rp(k.price)}${k.u ? ` per ${esc(k.u)}` : ""}, ${esc(teksSisa({ ...k, sisa: sisa(k) }).toLowerCase())}</small></span><input class="sm" type="number" min="0" max="10000000" data-q="${esc(k.id)}" value="0" aria-label="Jumlah ${esc(k.n)}"></label>`,
      )
      .join(
        "",
      )}</div><div class="f"><label>Kode unik<input id="wk" type="number" min="0" max="999" value="${kodeBaru()}"></label><label>Metode bayar<select id="wm">${opt(
      [
        ["", "Belum bayar"],
        ["Transfer bank", "Transfer bank"],
        ["QRIS", "QRIS"],
      ],
      "",
    )}</select></label></div><div class="f"><label>Pengiriman<input id="wv" maxlength="40" placeholder="Ambil di toko" value=""></label><label>Ongkir (Rp)<input id="wo" type="number" min="0" value="0"></label><label class="w">Alamat kirim<input id="wa-al" maxlength="400"></label><label class="w">Catatan pembeli<textarea id="wn" maxlength="500" style="min-height:70px;margin:5px 0 0"></textarea></label></div><input type="hidden" id="wpt"><input type="hidden" id="wkg"><input type="hidden" id="wr"><p class="tot" id="wtot">Total Rp 0</p><div class="act"><button>Buat invoice</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
  if (teks) {
    $("#wp").value = teks;
    baca(teks);
  }
}
