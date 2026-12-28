document.addEventListener("submit", (e) => {
  e.preventDefault();
  const t = e.target;
  if (t.id == "fong") {
    const id = t.dataset.id || "t" + Date.now().toString(36),
      o = {
        kur: $("#ok-k").value,
        lay: $("#ok-l").value.trim().toUpperCase(),
        kota: $("#ok-t").value.trim(),
        kec: $("#ok-c").value.trim(),
        kg: Math.round(+$("#ok-h").value),
        est: $("#ok-e").value.trim(),
        tgl: day(0),
      },
      m = Math.round(+$("#ok-m").value);
    if (m > 1) o.min = m;
    dlg.close();
    save([["ongkir", id, o]], "Tarif disimpan. Tekan Perbarui toko");
  }
  if (t.id == "fakses" && saya) {
    save([["minta", saya, { n: $("#an").value.trim(), t: Date.now() }]], "");
    document.activeElement?.blur();
  }
  if (t.id == "fpay")
    aman(async () => {
      const id = t.dataset.id,
        i = S.orders[id],
        n = Math.round(+$("#amt").value);
      if (!i || (i.pays || []).length !== +$("#amt").dataset.ada) {
        dlg.close();
        toast("Pembayaran pesanan ini baru saja dicatat orang lain. Periksa lagi di Invoices.");
        return;
      }
      if (!(n > 0)) return;
      dlg.close();
      let maju = false;
      const w = upd(id, (o) => {
          (o.pays = o.pays || []).push({ t: day(0), n, m: $("#am-m").value, w: Date.now(), o: oleh() });
          maju = majuSendiri(o);
        }),
        x = w[2],
        ok = await save(
          [w],
          over(x)
            ? `Lebih ${rp(over(x))}. Pemberitahuan admin disiapkan`
            : left(x)
              ? `Kurang ${rp(left(x))}. Laporan ke pembeli disiapkan`
              : maju
                ? "Paid. Pesanan pindah ke Print, konfirmasi ke pembeli disiapkan"
                : "Paid. Konfirmasi ke pembeli disiapkan",
        ),
        /* Pesan ke pembeli langsung terbuka, supaya tidak perlu dicari di menu WhatsApp */
        q = ok && S.orders[id] && antre(ord(id)).find((q) => q.ke === "pembeli" && q.k[0] === "p");
      if (q && !dlg.open) pesDlg(q.judul, q.teks, q.tel, q.id, q.k, "");
    }, e.submitter);
  if (t.id == "fub") aman(() => simpanUbah(t.dataset.id), e.submitter);
  if (t.id == "fkor") aman(() => simpanKoreksi(t), e.submitter, ["orders"]);
  if (t.id == "fref")
    ubahPesanan(t.dataset.id, e.submitter, (k) => {
      const id = t.dataset.id,
        n = Math.min(over(k), Math.round(+$("#rn").value));
      if (!(n > 0)) {
        dlg.close();
        return toast("Kelebihan pesanan ini sudah dikembalikan. Periksa lagi di Invoices.");
      }
      const ref = $("#rr").value.trim(),
        m = $("#rm").value;
      dlg.close();
      return save(
        [
          upd(id, (o) => {
            (o.refund = o.refund || []).push({ t: day(0), n, ref, m, w: Date.now(), o: oleh() });
            (o.wa = o.wa || {})["l" + (o.pays.length - 1)] = o.wa?.["l" + (o.pays.length - 1)] || Date.now();
          }),
        ],
        m === "Cash"
          ? "Pengembalian tunai dicatat dan mengurangi isi laci"
          : "Pengembalian dicatat. Kirim buktinya ke pembeli",
      );
    });
  if (t.id == "fkat") {
    const id = t.dataset.id || "k" + Date.now().toString(36),
      sku = $("#ks").value.trim(),
      f = $("#kf-f").files[0];
    if (kat().some((x) => x.sku.toLowerCase() === sku.toLowerCase() && x.id !== id)) {
      $("#ks").setCustomValidity(bhs("Kode ini sudah dipakai produk lain"));
      $("#ks").reportValidity();
      return;
    }
    const tipe = $("#kt").value,
      k = {
        n: $("#kn").value.trim(),
        sku,
        jenis: $("#kj").value,
        price: Math.round(+$("#kp").value),
        u: $("#ku").value.trim(),
        min: Math.floor(+$("#km").value),
        step: Math.floor(+$("#kk").value),
        contoh: false,
        berat: Math.max(0, +$("#kg-b").value || 0),
        tipe,
        siap: !!$("#kw").value,
        riwayat: S.catalog[id]
          ? [
              ...(S.catalog[id].riwayat || []),
              ...(S.catalog[id].price !== Math.round(+$("#kp").value)
                ? [{ p: S.catalog[id].price, t: Date.now() }]
                : []),
            ].slice(-10)
          : [],
        bts: +S.catalog[id]?.bts || 0,
        stok: tipe === "jadi" ? Math.floor(+$("#kq").value || 0) : 0,
        pap: tipe === "kertas" ? $("#ka").value : "",
        pk: tipe === "kertas" ? Math.max(0.0001, +$("#kb").value || 1) : 1,
        foto: S.catalog[id]?.foto || "",
        spek: $("#kd")
          .value.split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 12)
          .map((l) => {
            const i = l.indexOf(":");
            return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ["Spek", l];
          }),
      };
    const beres = () => {
      /* Stok yang tidak disentuh di formulir ini mengikuti angka terbaru, supaya penjualan yang baru masuk tidak hilang */
      const tetap = $("#kq")?.value === $("#kq")?.defaultValue;
      return aman(
        () => {
          const a = S.catalog[id];
          if (a) k.bts = +a.bts || 0;
          if (a && tetap && tipe === "jadi" && (a.tipe || "jadi") === "jadi") k.stok = +a.stok || 0;
          dlg.close();
          return save([["catalog", id, k]], "Produk disimpan");
        },
        e.submitter,
        ["catalog"],
      );
    };
    if (f)
      kecil(f).then(
        (u) => {
          k.foto = u;
          beres();
        },
        () => toast("Foto ini tidak bisa dibaca. Pakai JPG atau PNG."),
      );
    else beres();
  }
  if (t.id == "fwa")
    aman(() => {
      const it = isi();
      if (!it.length) {
        $("#wtot").textContent = "Isi jumlah minimal satu produk";
        return;
      }
      if (!telOk($("#wt").value)) {
        $("#wt").setCustomValidity(bhs("Tulis nomor yang benar, misalnya 081234567890"));
        $("#wt").reportValidity();
        return;
      }
      const ref = $("#wr").value,
        ganda = ref && orders().find((o) => o.ref === ref);
      if (ganda) {
        $("#wi").textContent = `Pesanan ini sudah dicatat sebagai ${ganda.no}.`;
        $("#wi").scrollIntoView({ block: "center" });
        return;
      }
      const siap = it.every((x) => siapJual(S.catalog[x.id])),
        h = totWA(),
        price = h.s,
        ppn = h.ppn,
        metode = $("#wm").value,
        no = noBaru(),
        c = $("#wc").value.trim(),
        tel = $("#wt")
          .value.replace(/[^\d+ -]/g, "")
          .trim(),
        pk = pakai(it);
      dlg.close();
      save(
        [
          [
            "orders",
            idBaru(),
            {
              no,
              c,
              tel,
              dari: "wa",
              items: it,
              job: it.map((x) => `${nf(x.q)} ${x.u || "×"} ${x.n}`).join(", "),
              st: siap ? 3 : 0,
              by: day(siap ? 1 : 5),
              catatan: $("#wn").value.trim(),
              price,
              ppn,
              kode: h.kode,
              total: h.t,
              kirim: {
                via: $("#wv").value.trim() || "Ambil di toko",
                ongkir: h.ong,
                alamat: $("#wa-al").value.trim(),
                peta: $("#wpt").value,
                kg: +$("#wkg").value || 0,
                ...minKirim($("#wv").value.trim()),
              },
              ref,
              metode,
              klaim: !!metode,
              made: day(0),
              pays: [],
              refund: [],
              wa: {},
              stok: pk.log,
              habis: pk.kurang.join(", "),
            },
          ],
          ...pk.w,
        ],
        pk.kurang.length
          ? `Invoice ${no} dibuat. Stok kurang ${pk.kurang.join(", ")}`
          : `Invoice ${no} dibuat, stok dikurangi${metode ? ". Cek pembayarannya di Invoices" : ""}`,
      );
    }, e.submitter);
  if (t.id == "fpap") {
    const id = "k" + Date.now().toString(36);
    dlg.close();
    save(
      [
        [
          "papers",
          id,
          {
            n: $("#np").value.trim(),
            gs: +$("#ng").value,
            w: +$("#nw").value,
            h: +$("#nl").value,
            p: $("#nh").value === "" ? null : +$("#nh").value,
            src: "",
            ok: false,
            s: 0,
            min: 0,
            c: "#e9e9e9",
          },
        ],
      ],
      "Kertas ditambahkan",
    );
  }
  if (t.id == "fo")
    aman(() => {
      const r = calc(),
        f = F;
      if (!r.price || !r.q || !r.up || !f.c.trim()) return;
      const no = noBaru(),
        id = idBaru(),
        kode = kodeBaru(),
        dp = Math.round(((r.tot + kode) * f.dp) / 100),
        pid = S.papers[f.pap] ? f.pap : papers()[0].id,
        p = clone(S.papers[pid]),
        ambil = Math.min(p.s, r.sh);
      p.s -= ambil;
      save(
        [
          [
            "orders",
            id,
            {
              no,
              c: f.c.trim(),
              tel: f.tel.trim(),
              job: jobText(r),
              st: r.plain ? 3 : 0,
              by: day(+f.by || 0),
              price: r.price,
              ppn: r.ppn,
              kode,
              total: r.tot + kode,
              biaya: r.miss.length ? null : Math.round(r.cost),
              made: day(0),
              pays: dp ? [{ t: day(0), n: dp, m: f.dm || "Cash", w: Date.now(), o: oleh() }] : [],
              refund: [],
              wa: {},
              pap: pid,
              sh: r.sh,
              ambil,
              kurang: r.sh - ambil,
            },
          ],
          ...(ambil ? [["papers", pid, p]] : []),
        ],
        `Invoice ${no} masuk antrean WhatsApp`,
      );
      F.c = "";
      F.tel = "";
      F.price = "";
      location.hash = "pesanan";
    }, e.submitter);
});
const isi = () =>
  [...document.querySelectorAll("#fwa [data-q]")]
    .map((e) => ({
      id: e.dataset.q,
      k: S.catalog[e.dataset.q],
      q: Math.floor(+e.value) || 0,
      hp: +e.dataset.hp || 0,
    }))
    .filter((x) => x.k && x.q > 0)
    .map((x) => ({ id: x.id, sku: x.k.sku, n: x.k.n, u: x.k.u || "", p: x.hp || x.k.price, q: x.q }));
const totWA = () => {
  const s = isi().reduce((a, x) => a + x.q * x.p, 0),
    ppn = cfg().pkp === "ya" ? Math.round((s * cfg().ppn) / 100) : 0,
    kode = Math.min(999, Math.max(0, Math.floor(+$("#wk").value || 0)));
  ong = Math.max(0, Math.round(+$("#wo").value || 0));
  return { s, ppn, kode, ong, t: s ? s + ppn + ong + kode : 0 };
};
function hitWA() {
  const it = isi(),
    k = pakai(it).kurang;
  const dibawah = it.filter((x) => x.q < mn(S.catalog[x.id]));
  $("#wtot").innerHTML =
    `Total ${rp(totWA().t)}${dibawah.length ? `<small class="bad" style="display:block">${dibawah.map((x) => `${esc(x.n)} minimum ${nf(mn(S.catalog[x.id]))} ${esc(x.u)}`).join(", ")}. Lanjutkan hanya kalau memang disepakati.</small>` : ""}${k.length ? `<small class="bad" style="display:block">Stok kurang ${esc(k.join(", "))}</small>` : ""}`;
}
function baca(x) {
  const m = x.match(/^\s*Nama:\s*(.+)$/m);
  if (m && m[1].trim() !== "-") $("#wc").value = m[1].trim().slice(0, 100);
  const g = (p) => x.match(p)?.[1].trim() || "";
  if (g(/^\s*WhatsApp:\s*([\d+ \-]{9,20})$/m)) $("#wt").value = g(/^\s*WhatsApp:\s*([\d+ \-]{9,20})$/m);
  $("#wr").value = g(/^\s*Kode pesanan:\s*(TK-\d{6}-[A-Z0-9]{4})\s*$/m);
  if (g(/^\s*Kode unik:\s*(\d{1,3})\s*$/m)) $("#wk").value = g(/^\s*Kode unik:\s*(\d{1,3})\s*$/m);
  $("#wm").value = g(/^\s*Metode:\s*(Transfer bank|QRIS)\s*$/m);
  $("#wv").value = g(/^\s*Pengiriman:\s*(.{2,40})$/m);
  $("#wo").value = g(/^\s*Ongkir:\s*Rp\s*([\d.]+)/m).replace(/\./g, "") || 0;
  $("#wa-al").value = g(/^\s*Alamat:\s*(.+)$/m).slice(0, 400);
  const pt = g(/^\s*Peta:\s*(\S+)$/m);
  $("#wpt").value = petaOk(pt) ? pt : "";
  $("#wkg").value = g(/^\s*Berat:\s*(\d+) kg$/m);
  $("#wn").value = (x.match(/^\s*Catatan:\s*([\s\S]*?)(?:\n\s*\n\s*Untuk admin|(?![\s\S]))/m)?.[1] || "")
    .trim()
    .slice(0, 500);
  const K = kat(),
    lama = [],
    salah = [];
  let n = 0,
    beda = false;
  document.querySelectorAll("#fwa [data-q]").forEach((e) => {
    e.value = 0;
    delete e.dataset.hp;
  });
  for (const z of x.matchAll(/\[([\w.\-]+)\]\s*\n?\s*Jumlah:\s*([\d.]+)[^\n×]*(?:×\s*Rp\s*([\d.]+))?/g)) {
    const k = K.find((k) => k.sku.toLowerCase() === z[1].toLowerCase()),
      q = +z[2].replace(/\./g, "");
    if (!k) {
      salah.push(z[1]);
      continue;
    }
    const kotak = document.querySelector(`#fwa [data-q="${CSS.escape(k.id)}"]`),
      hp = z[3] ? +z[3].replace(/\./g, "") : k.price;
    kotak.value = q;
    n++;
    if (hp !== k.price) {
      if (hargaSah(k, hp)) {
        kotak.dataset.hp = hp;
        lama.push(`${k.n} ${rp(hp)}`);
      } else beda = true;
    }
  }
  hitWA();
  $("#wi").textContent = !x.trim()
    ? "Nama, produk, dan jumlahnya terisi sendiri."
    : (n
        ? `${n} produk terbaca.${$("#wt").value ? "" : " Isi nomor WhatsApp pembeli."}`
        : "Tidak ada produk yang terbaca. Isi jumlahnya sendiri.") +
      (salah.length ? ` Kode tidak dikenal: ${salah.join(", ")}.` : "") +
      (lama.length ? ` Memakai harga saat pembeli memesan: ${lama.join(", ")}.` : "") +
      (beda
        ? " Harga di pesan tidak pernah tayang di toko 30 hari terakhir; yang dipakai harga CRM. Cek dulu ke pembeli."
        : "") +
      (() => {
        const b = +g(/^\s*Total bayar:\s*Rp\s*([\d.]+)/m).replace(/\./g, ""),
          t = totWA().t,
          o = orders().find((o) => $("#wr").value && o.ref === $("#wr").value),
          k = orders().find((o) => left(o) && o.total === t);
        return (
          (o
            ? ` Pesanan ini sudah dicatat sebagai ${o.no}.`
            : k && t
              ? ` Total ini sama dengan ${k.no}; cocokkan juga nama pengirimnya.`
              : "") +
          (+$("#wo").value &&
          !Object.values(S.ongkir).some(
            (z) =>
              segar(z, +cfg().tarifHari || 30) &&
              `${KURIR[z.kur]} ${z.lay}` === $("#wv").value &&
              biayaTarif(z, +$("#wkg").value) === +$("#wo").value,
          )
            ? " Ongkirnya tidak cocok dengan tarif tercatat; cek dulu."
            : "") +
          (b && b !== t ? ` Total di pesan ${rp(b)}, total di CRM ${rp(t)}.` : "")
        );
      })();
}
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id == "wp") baca(t.value);
  if (t.dataset.q || t.id == "wk" || t.id == "wo") hitWA();
  if (t.id == "tk-cari") {
    TF.q = t.value.trim();
    if (TD) {
      TD = "";
      if (idHash()) history.replaceState(null, "", "#toko");
      tdet();
    }
    tlist();
  }
  if (t.id == "td-q") tjml(t.value);
  if (/^uk-[plnt]$/.test(t.id)) {
    const p = tp(TD);
    UK[t.id.slice(3)] = t.value;
    $("#uk-h").textContent = ketUkuran(p);
    $("#uk-h").classList.toggle("bad", luasTagih(p, UK) > maks(p));
    $("#td-s").textContent = rp(p.price * luasTagih(p, UK));
  }
  /* Kotak jumlah yang sedang dikosongkan untuk diganti tidak membuang barang. Nol baru berlaku setelah selesai mengetik */
  if (t.dataset.tq && +t.value >= 1)
    tset(
      T.produk.find((p) => p.id === t.dataset.tq),
      t.value,
    );
  if (t.id == "tk-nm") {
    TB.nama = t.value;
    csum();
  }
  if (t.id == "tk-tl") {
    TB.tel = t.value;
    csum();
  }
  if (t.id == "tk-ct") {
    TB.catatan = t.value;
    csum();
  }
  if (t.dataset.al) {
    TB[t.dataset.al] = t.dataset.al === "peta" ? t.value.trim() : t.value;
    csum();
  }
  if (t.id == "kr-ong") {
    TP.ong = t.value;
    csum();
  }
  if (t.id == "ks" || t.id == "wt" || t.id == "ub-t") t.setCustomValidity("");
  if (t.id == "amt") {
    const x = Math.round(+t.value || 0) - t.dataset.sisa;
    $("#hit").textContent =
      x > 0 ? `Lebih ${rp(x)}, harus dikembalikan` : x < 0 ? `Masih kurang ${rp(-x)}` : "Pembayaran pas";
  }
  if (t.id == "cari") {
    U.q = t.value;
    rows();
  }
  if (t.id == "kq") {
    U.kq = t.value;
    U.kn = 20;
    klist();
  }
  if (t.id == "pq") {
    U.pq = t.value;
    U.pn = 12;
    plist();
  }
  if (t.form?.id == "fo" && t.name) {
    F[t.name] = t.value;
    quote();
  }
});
document.addEventListener("change", (e) => {
  const t = e.target,
    d = t.dataset;
  const num = () => (t.value === "" ? null : Math.max(0, +t.value || 0));
  if (t.id == "kt") tipeStok();
  if (t.id == "td-q") setTimeout(() => tjml(t.value, true));
  if (t.dataset.sk) {
    const k = t.dataset.sk,
      v = t.value;
    TF.f[k] = t.checked ? [...pilihF(k), v] : pilihF(k).filter((x) => x !== v);
    tlist();
  }
  if (d.tq) {
    const p = T.produk.find((p) => p.id === d.tq);
    if (t.value !== "") tset(p, t.value, true);
    t.value = TQ[p.id];
    setTimeout(tsum);
  }
  if (t.id == "co-file" && t.files[0]) {
    const f = t.files[0];
    t.value = "";
    kecil(f).then(
      (u) => {
        TP.bukti = u;
        TP.btot = hitung().t;
        TP.kirim = false;
        csum();
      },
      () => toast("Foto ini tidak bisa dibaca. Pakai JPG, PNG, atau tangkapan layar."),
    );
  }
  if (t.id == "g-qris" && t.files[0])
    kecil(t.files[0]).then(
      (u) => {
        const c = clone(cfg());
        c.qris = u;
        save([["config", "", c]], "QRIS disimpan");
      },
      () => toast("Gambar QRIS tidak bisa dibaca."),
    );
  if (t.id == "tk-urut") {
    TF.s = t.value;
    tlist();
  }
  if (d.ks) {
    aman(() => {
      const k = clone(S.catalog[d.ks]);
      k.stok = Math.max(0, Math.floor(num() ?? 0));
      save([["catalog", d.ks, k]], `Stok ${k.n} disimpan`);
    }, t);
  }
  if (d.kb) {
    aman(() => {
      const k = clone(S.catalog[d.kb]);
      k.bts = Math.max(0, Math.floor(num() ?? 0));
      save([["catalog", d.kb, k]], `Batas ${k.n} disimpan`);
    }, t);
  }
  if (t.id == "kf") {
    U.kf = t.value;
    U.kn = 20;
    klist();
  }
  if (d.call || d.note) {
    const id = d.call || d.note,
      o = { ...(S.calls[id] || {}) };
    if (d.call) {
      o.r = t.value;
      o.t = t.value ? day(0) : null;
    } else o.n = t.value.trim();
    save([["calls", id, o]], "Kontak diperbarui");
  }
  if (d.c) {
    const c = clone(cfg());
    c[d.c] = t.type === "number" ? (num() ?? 0) : t.value.trim();
    save([["config", "", c]], "Data usaha disimpan");
  }
  if (d.r) {
    const c = clone(cfg()),
      r = (c.rates[d.r] = clone(R(d.r)));
    if (d.k === "v") {
      r.v = num();
      r.ok = false;
    } else r[d.k] = d.k === "ok" ? t.checked && r.v != null : t.value.trim();
    if (d.k === "ok" && t.checked && r.v == null) t.checked = false;
    const ck = $("#o-" + d.r);
    if (d.k === "v" && ck) ck.checked = false;
    save(
      [["config", "", c]],
      d.k === "ok" && r.v == null ? "Isi nilainya dulu sebelum dikonfirmasi" : "Tarif disimpan",
    );
  }
  if (d.p && /^(s|min)$/.test(d.pf))
    aman(() => {
      const p = clone(S.papers[d.p]);
      p[d.pf] = Math.max(0, Math.round(num() ?? 0));
      save([["papers", d.p, p]], "Kertas disimpan");
    }, t);
  else if (d.p)
    aman(
      () => {
        const p = clone(S.papers[d.p]),
          k = d.pf;
        if (k === "ok") p.ok = t.checked = t.checked && p.p != null;
        else if (k === "src") p.src = t.value.trim();
        else if (k === "p") {
          p.p = num();
          p.ok = false;
          const ck = $("#k-" + d.p);
          if (ck) ck.checked = false;
        }
        save(
          [["papers", d.p, p]],
          k === "ok" && p.p == null ? "Isi harganya dulu sebelum dikonfirmasi" : "Kertas disimpan",
        );
      },
      t,
      ["papers"],
    );
});
