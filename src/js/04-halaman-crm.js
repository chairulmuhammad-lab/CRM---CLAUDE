const top = (h, p, x = "") =>
  `<header class="top"><div><h1>${h}</h1><p>${p}</p></div>${x ? `<div class="ta">${x}</div>` : ""}</header>`;
/* Bagian pengaturan: judul dan keterangan di kolom kiri, isian di kanan */
const set = (h, p, x) => `<section class="set"><div><h2>${h}</h2><p>${p}</p></div><div>${x}</div></section>`;
const opt = (o, v) =>
  o.map(([a, b]) => `<option value="${esc(a)}"${a == v ? " selected" : ""}>${esc(b)}</option>`).join("");
const stacks = () =>
  `<div class="stacks">${
    papers()
      .filter((p) => p.s > 0 || p.min > 0)
      .map(
        (p) =>
          `<div class="stk"><i style="--p:${/^#[0-9a-f]{6}$/i.test(p.c) ? p.c : "#ffffff"};height:${Math.min(260, Math.max(2, Math.round(p.s / 500) * 6.5 - 1.5))}px"></i><span>${esc(p.n)}</span><small>${nf(p.s)} lembar, ${p.w} × ${p.h} cm</small>${lvStok(p.s, p.min) ? `<em>${LV[lvStok(p.s, p.min)]}, batas ${nf(p.min)}</em>` : ""}</div>`,
      )
      .join("") || '<p style="grid-column:1/-1">Stok masih kosong. Isi jumlah lembar di menu Stock.</p>'
  }</div>`;
/* Hanya yang dibutuhkan untuk mulai bertransaksi */
const setup = () => {
  const K = kat(),
    pakaiKertas = [...new Set(K.filter((k) => k.tipe === "kertas").map((k) => k.pap))]
      .map((id) => S.papers[id])
      .filter(Boolean);
  return [
    [
      (cfg().usaha ? 1 : 0) + (cfg().norek || cfg().rek ? 1 : 0) + (cfg().watoko ? 1 : 0),
      3,
      "Nama toko, rekening, dan nomor WhatsApp",
      "Dipakai di toko, invoice, dan pemberitahuan",
      "katalog",
    ],
    [
      K.filter((k) => !k.contoh).length,
      Math.max(1, K.length),
      "Produk asli",
      "Ganti produk contoh dengan produk, harga, dan stok Anda",
      "katalog",
    ],
    ...(pakaiKertas.length
      ? [
          [
            pakaiKertas.filter((p) => p.s > 0).length,
            pakaiKertas.length,
            "Stok kertas terisi",
            "Kertas untuk produk yang dicetak dari stok kertas",
            "stok",
          ],
        ]
      : []),
    [cfg().bos ? 1 : 0, 1, "Nomor WhatsApp PCL", "Tujuan laporan dari Bookkeeping", "buku"],
  ];
};
const V = {
  ringkasan() {
    const all = orders(),
      o = all.filter(left),
      tot = o.reduce((a, i) => a + left(i), 0),
      lt = o.filter((i) => age(i) >= TOL[0]),
      ltot = lt.reduce((a, i) => a + left(i), 0),
      Q = semua(),
      lebih = all.reduce((a, i) => a + over(i), 0),
      cek = all.filter(tunggu).length;
    const st = setup(),
      kur = st.filter((x) => x[0] < x[1]),
      jobs = all.filter((j) => j.st < 4);
    const siap = kur.length
      ? `<section><h2>Setup <small>${st.length - kur.length} dari ${st.length} selesai</small></h2><div class="ls">${kur.map(([a, b, t, d, go]) => `<a href="#${go}"><span><strong>${t}</strong><small>${d}</small></span><span class="num">${a} dari ${b}</span></a>`).join("")}</div></section>`
      : "";
    const gudang = `<section><h2>Paper stock <small>satu garis = satu rim</small></h2>${stacks()}</section>`;
    const hr = rekap("day", Date.now());
    if (!all.length && !hr.L.length)
      return (
        top(
          "Dashboard",
          "Belum ada transaksi. Lengkapi daftar di bawah, atau langsung mulai berjualan.",
          `<button data-go="kasir">Buka Cashier</button><button class="o" data-pesan>Catat pesanan WhatsApp</button>`,
        ) +
        `<div class="dua">${siap || "<section><h2>CRM siap dipakai</h2><p>Semua data awal sudah lengkap.</p></section>"}${gudang}</div>`
      );
    const B = [
        ["Hari 0–14", (i) => age(i) < 15],
        ["Hari 15–29", (i) => age(i) >= 15 && age(i) < 30],
        ["Hari 30 ke atas", (i) => age(i) >= 30],
      ].map(([n, f]) => [n, o.filter(f).reduce((a, i) => a + left(i), 0)]),
      mx = Math.max(1, ...B.map((b) => b[1]));
    const pays = all.flatMap((i) => i.pays || []),
      masuk = arus(0, Infinity).filter((p) => p.n > 0),
      wk = [7, 6, 5, 4, 3, 2, 1, 0].map((k) =>
        masuk.filter((p) => Math.floor(gap(p.t) / 7) === k).reduce((a, p) => a + p.n, 0),
      ),
      wm = Math.max(1, ...wk);
    const F4 = [
      [
        rp(ltot),
        "Overdue",
        lt.length ? `${lt.length} invoice lewat 15 hari` : "Tidak ada yang lewat 15 hari",
        "tagihan",
        ltot ? "bad" : "",
      ],
      [rp(tot), "Receivables", `${o.length} invoice`, "tagihan", ""],
      [rp(hr.i), "Cash in today", cek ? `${cek} pembayaran perlu dicek` : `Cash out ${rp(hr.o)}`, "buku", ""],
      [
        String(jobs.length),
        "Active jobs",
        jobs.some((j) => gap(j.by) > 0)
          ? `${jobs.filter((j) => gap(j.by) > 0).length} terlambat`
          : "Tidak ada yang terlambat",
        "pesanan",
        "",
      ],
    ];
    return (
      top(
        "Dashboard",
        new Date().toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        `<button data-go="kasir">Buka Cashier</button><button class="o" data-pesan>Catat pesanan WhatsApp</button>`,
      ) +
      `<div class="ang">${F4.map(([n, t, k, go, c]) => `<a href="#${go}"><span>${t}</span><b class="num ${c}">${n}</b><small>${k}</small></a>`).join("")}</div>${lebih ? `<p class="cat">Kelebihan bayar ${rp(lebih)} harus dikembalikan. <a href="#tagihan">Buka Invoices</a></p>` : ""}
 ${stokKartu()}
 <div class="dua"><section><h2>WhatsApp queue${Q.length > 5 ? ` <a href="#wa">Lihat semua ${Q.length}</a>` : ""}</h2><div class="due wl">${Q.slice(0, 5).map(barisWA).join("") || "<p>Semua pesan sudah terkirim.</p>"}</div></section>
 <section><h2>Receivables aging</h2><div class="age">${B.map((b, k) => `<div class="${k > 1 ? "r" : ""}"><span>${b[0]}</span><i style="width:${(b[1] / mx) * 100}%"></i><span class="num">${rp(b[1])}</span></div>`).join("")}</div>
 <h2 class="h2b">Weekly cash in</h2><p id="cv" class="num" aria-live="polite">${jt(wk[7])} <small>7 hari terakhir</small></p><div class="cash">${wk
   .map((n, k) => {
     const t = k == 7 ? "7 hari terakhir" : 7 - k + " minggu sebelumnya";
     return `<button class="${k == 7 ? "now" : ""}" data-c="${jt(n)}" data-k="${t}" aria-label="${t}: ${jt(n)}"><i style="height:${(n / wm) * 80}%"></i>${k == 7 ? "Kini" : "−" + (7 - k)}</button>`;
   })
   .join("")}</div></section></div>
 <section class="alur"><h2>Jobs by stage</h2><div class="flow">${TAHAP.map((t, k) => `<a href="#pesanan"><span>${t}</span><b>${jobs.filter((j) => j.st === k).length}</b></a>`).join("")}</div></section>
 <div class="dua">${siap ? siap + gudang : gudang}</div>`
    );
  },
  pesanan() {
    const J = orders()
      .filter((j) => j.st < 4)
      .sort((a, b) => a.by - b.by);
    return (
      top(
        "Orders",
        "Pindahkan pekerjaan setelah satu tahap selesai.",
        `<button data-pesan>Catat pesanan WhatsApp</button><button class="o" data-go="checkout">Custom order</button>`,
      ) +
      `<div class="kan">${TAHAP.map((t, k) => {
        const L = J.filter((j) => j.st === k);
        return `<section><h2>${t}<span>${L.length}</span></h2>${
          L.map((j) => {
            const s = left(j),
              d = gap(j.by);
            return `<div class="job"><strong>${esc(j.c)}</strong><span>${esc(j.job)}</span>${j.catatan ? `<span class="ctt">Catatan: ${esc(j.catatan)}</span>` : ""}<small class="${d > 0 ? "bad" : ""}">${d > 0 ? `Terlambat ${d} hari` : "Target " + tgl(j.by)}</small><small>${tunggu(j) ? "Bukti dikirim, cek mutasi" : over(j) ? "Lebih bayar " + rp(over(j)) : s ? "Sisa " + rp(s) : "Paid"}</small>${k ? "" : j.desain ? `<small>Desain diterima ${tgl(j.desain)}</small>` : '<small class="bad">Menunggu desain</small>'}${j.habis ? `<small class="bad">Stok kurang ${esc(j.habis)}</small>` : ""}${j.kurang ? `<small class="bad">Beli ${nf(j.kurang)} plano ${esc(S.papers[j.pap]?.n || "")}</small>` : ""}${dikirim(j) ? `<small>${esc(j.kirim.via)}: ${esc(j.kirim.alamat)}${j.kirim.peta ? ` <a href="${esc(j.kirim.peta)}" target="_blank" rel="noopener" style="color:inherit">Buka peta</a>` : ""}</small>` : ""}${k || j.desain ? "" : `<button data-desain="${esc(j.id)}">Desain diterima</button>`}<button ${k || j.desain ? "" : 'class="o" '}data-next="${esc(j.id)}">${k < 3 ? "Lanjut ke " + (k === 2 && dikirim(j) ? "Ready to ship" : TAHAP[k + 1]) : dikirim(j) ? "Sudah dikirim" : "Sudah diambil"}</button>${k == 3 && s ? `<button class="o" data-pay="${esc(j.id)}">Catat bayar</button>` : ""}<button class="o" data-inv="${esc(j.id)}">Rincian</button></div>`;
          }).join("") || '<small style="padding:0 6px">Belum ada pekerjaan.</small>'
        }</section>`;
      }).join("")}</div>${riwayat()}`
    );
  },
  checkout() {
    const f = F,
      W = [
        [0, "Kosong"],
        [1, "1 warna"],
        [2, "2 warna"],
        [4, "Full color (4)"],
      ];
    return (
      top(
        "Custom order",
        "Untuk cetakan yang tidak ada di katalog. Kertas, plat, ongkos cetak, dan cadangan dihitung terpisah.",
      ) +
      `<div class="co"><form class="card" id="fo"><h2>Order details</h2><div class="f">
 <label>Pelanggan<input name="c" id="fc" data-dl="lc" required maxlength="100" value="${esc(f.c)}"></label><datalist id="lc">${[...new Set([...orders().map((o) => o.c), ...(REF.contacts || []).filter((c) => c.k === "prospek").map((c) => c.n)])].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
 <label>WhatsApp (boleh kosong)<input name="tel" id="fh" inputmode="tel" maxlength="20" value="${esc(f.tel)}"></label>
 <label>Produk<select name="prod" id="fp">${opt(
   Object.entries(PROD).map(([k, v]) => [k, v[0]]),
   f.prod,
 )}</select></label>
 <label>Kertas<select name="pap" id="fk">${opt(
   papers().map((p) => [p.id, `${p.n}, ${p.w}×${p.h}`]),
   f.pap,
 )}</select></label>
 <label>Jumlah (lembar)<input name="qty" id="fq" type="number" min="1" max="10000000" required value="${esc(f.qty)}"></label>
 <label class="pr">Satu plano dibagi<select name="bag" id="fg">${opt(
   [
     [1, "Tidak dibagi"],
     [2, "2 lembar cetak"],
     [4, "4 lembar cetak"],
     [6, "6 lembar cetak"],
     [8, "8 lembar cetak"],
   ],
   f.bag,
 )}</select></label>
 <label class="pr">Warna sisi depan<select name="w1" id="f1">${opt(W.slice(1), f.w1)}</select></label><label class="pr">Warna sisi belakang<select name="w2" id="f2">${opt(W, f.w2)}</select></label>
 <label class="pr">Laminasi<select name="lam" id="fl">${opt(
   [
     [0, "Tanpa laminasi"],
     [1, "1 sisi"],
     [2, "2 sisi"],
   ],
   f.lam,
 )}</select></label>
 <label>Selesai dalam (hari)<input name="by" id="fb" type="number" min="0" max="365" required value="${esc(f.by)}"></label>
 <label>DP diterima sekarang<select name="dp" id="fd">${opt(
   [
     [0, "Belum ada DP"],
     [30, "30%"],
     [50, "50%"],
     [100, "Paid"],
   ],
   f.dp,
 )}</select></label>
 <label>DP paid with<select name="dm" id="fdm">${opt(
   BAYAR.map((x) => [x, x]),
   f.dm,
 )}</select></label>
 <label class="w">Harga jual yang disepakati, sebelum PPN (Rp)<input name="price" id="fx" type="number" min="0" value="${esc(f.price)}"></label></div>
 <div id="acuan"></div></form><section class="card g"><h2>Sheet calculation</h2><div id="imp"></div><svg id="plano" role="img"></svg><div class="sum" id="sum"></div></section></div>`
    );
  },
  tagihan() {
    const A = orders(),
      X = [
        "Semua",
        "Check payment",
        "Overdue 30 days",
        "Unpaid",
        "Partially paid",
        "Overpaid",
        "Paid",
        "Cancelled",
      ];
    return (
      top(
        "Invoices",
        "Kurang bayar ditagih di hari ke-15 dan ke-30 sejak invoice terbit.",
        `<input class="find" id="cari" type="search" placeholder="Cari nama, nomor, nominal" aria-label="Cari tagihan" value="${esc(U.q)}"><button class="o" data-drive>Ekspor ke Spreadsheet</button>${pemilik && perluArsip().length ? `<button data-pdfsemua>Simpan ${perluArsip().length} PDF ke Drive</button>` : ""}`,
      ) +
      `<section class="card"><div class="tabs">${X.map((x) => `<button data-f="${x}" aria-pressed="${U.flt === x}">${x} ${x == "Semua" ? A.length : A.filter((i) => status(i) === x).length}</button>`).join("")}</div><div id="rows"></div></section>`
    );
  },
  wa() {
    const Q = semua(),
      K = kat();
    return (
      top(
        Q.length ? `${Q.length} pesan siap dikirim` : "Semua pesan sudah terkirim",
        "Pesanan masuk: tekan tautan catat di pesan pembeli. Pesan keluar: tekan Kirim.",
        `<button data-pesan ${K.length ? "" : "disabled"}>Catat pesanan WhatsApp</button>`,
      ) +
      `<div class="grid"><section class="card g s12"><h2>Message queue</h2><div class="due wl">${Q.map(barisWA).join("") || '<p style="padding:14px 0">Invoice, laporan pembayaran, dan tagihan akan muncul di sini.</p>'}</div></section>
</div>`
    );
  },
  katalog() {
    const K = kat(),
      c = cfg(),
      un = noWA(c.watoko);
    return (
      top(
        "Catalog",
        TERBIT.t
          ? "Toko terakhir diperbarui " +
              new Date(TERBIT.t).toLocaleString("id-ID", {
                day: "numeric",
                month: "long",
                hour: "2-digit",
                minute: "2-digit",
              }) +
              "."
          : "Toko masih berisi produk contoh.",
        `<button data-taut class="o">Salin tautan toko</button><button data-go="toko" class="o">Lihat toko</button><button data-kat="">Tambah produk</button>`,
      ) +
      `${un ? "" : '<p class="cat">Nomor WhatsApp toko belum diisi, jadi pembeli tidak bisa mengirim pesanan. <a href="#katalog" data-ke="g-wa">Isi sekarang</a></p>'}
 ${K.some((k) => k.contoh) ? `<p class="cat">${K.filter((k) => k.contoh).length} produk masih asumsi. Ubah yang tidak sesuai, lalu setujui sisanya sekaligus. <button class="o" data-sah>Semua sudah benar</button></p>` : ""}
 <section>${
   K.length
     ? `<table class="stack kt"><thead><tr><th>Product</th><th class="ka">Price</th><th>Stock</th><th>Availability</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${K.map(
         (k) => {
           const z = sisa(k),
             id = esc(k.id),
             p = { ...k, min: mn(k), sisa: z };
           return `<tr><td data-l="Product"><span class="tb">${pic(k)}<span><strong>${esc(k.n)}</strong><small>${esc(k.sku)}${k.contoh ? ", contoh" : ""}, ${k.berat ? nf(k.berat) + " g" : "berat belum diisi"}</small>${k.contoh && k.acuan ? `<small>Acuan: ${esc(k.acuan)}</small>` : ""}</span></span></td><td data-l="Price" class="ka num"><span>${rp(k.price)}<br><small>per ${esc(k.u)}</small></span></td><td data-l="Stock">${k.tipe === "kertas" ? `<span>${nf(S.papers[k.pap]?.s || 0)} plano<br><small>${esc(S.papers[k.pap]?.n || "")}</small></span>` : k.tipe === "bebas" ? "<span>Tanpa stok</span>" : `<span class="sk"><input class="sm" type="number" min="0" id="gs-${id}" data-ks="${id}" value="${z}" aria-label="Stok ${esc(k.n)}"><small>${esc(k.u)}</small></span>`}</td><td data-l="Availability"><span class="st ${ada(p) ? "" : "x"}">${esc(teksSisa(p))}</span></td><td class="a"><button class="o" data-kat="${id}" aria-label="Ubah ${esc(k.n)}">Ubah</button></td></tr>`;
         },
       ).join("")}</tbody></table>`
     : "<p>Belum ada produk. Tekan Tambah produk untuk memulai.</p>"
 }</section>
 ${set("Store info", "Tampil di kepala toko dan menjadi tujuan pesan pembeli.", `<div class="f"><label>Nama toko<input id="g-usaha" data-c="usaha" maxlength="60" value="${esc(c.usaha)}"></label><label>Nomor WhatsApp toko<input id="g-wa" data-c="watoko" inputmode="tel" maxlength="20" placeholder="08…" value="${esc(c.watoko || "")}"></label></div>`)}
 ${set("Payment", "Dilihat pembeli saat checkout. Isi rekening, QRIS, atau keduanya.", `<div class="f"><label>Bank atau e-wallet<input id="g-bank" data-c="bank" maxlength="40" value="${esc(c.bank || "")}"></label><label>Nomor rekening atau e-wallet<input id="g-norek" data-c="norek" inputmode="numeric" maxlength="40" value="${esc(c.norek || "")}"></label><label>Atas nama<input id="g-an" data-c="anrek" maxlength="80" value="${esc(c.anrek || "")}"></label><label>Gambar QRIS${c.qris ? ", sudah terpasang" : ""}<input id="g-qris" type="file" accept="image/*"></label></div>${c.qris ? '<p><button class="o" data-hq>Hapus QRIS</button></p>' : ""}`)}`
    );
  },
  akses() {
    return (
      top("Access", "Hanya Anda, sebagai pemilik, yang melihat menu ini.") +
      `<div class="grid"><section class="card s7"><h2>People</h2><div style="margin-top:10px">${daftarAkses() || '<p style="padding:14px 0">Belum ada permintaan. Undang orangnya dulu dengan langkah di samping.</p>'}</div></section>
 <section class="card g s5"><h2>How to give access</h2><div class="due"><div><span>Tekan Share di atas halaman ini, lalu undang emailnya sebagai Editor.</span></div><div><span>Ia membuka tautan CRM, menulis nama, dan menekan Minta akses.</span></div><div><span>Anda memilih perannya, lalu menekan Izinkan di menu ini.</span></div><div><span>Untuk memutus akses sepenuhnya, hapus juga orangnya dari Share.</span></div></div></section>
 <section class="card s12"><h2>Roles</h2>${Object.values(PERAN)
   .map((p) => `<div class="wq"><span><strong>${p.n}</strong><small>${p.k}</small></span></div>`)
   .join(
     "",
   )}<small>Nomor rekening, tarif, dan daftar izin hanya bisa diubah pemilik. Pembatasan lainnya mencegah salah tekan, jadi undang hanya orang yang Anda percaya.</small></section>
 <section class="card s12"><h2>Backup</h2><div class="wq" style="border:0"><span><strong>Semua data CRM</strong><small>Pesanan, stok, katalog, tarif, dan kontak dalam satu berkas. Unduh seminggu sekali dan simpan di tempat yang hanya Anda buka.</small></span><button data-unduh="json">Unduh cadangan</button></div></section>
 <section class="card s12"><h2>Public link</h2><div class="wq" style="border:0"><span><strong>Toko untuk pembeli</strong><small style="overflow-wrap:anywhere">${TAUTAN}</small></span><button data-taut>Salin tautan toko</button></div><small>Orang yang bukan pemilik atau editor hanya melihat toko di tautan mana pun dari halaman ini. Pesanan, pelanggan, dan tarif tidak bisa mereka buka.</small></section></div>`
    );
  },
  kirim() {
    const c = cfg(),
      h = +c.tarifHari || 30,
      L = Object.entries(S.ongkir).sort(
        (a, b) => a[1].kota.localeCompare(b[1].kota, "id") || a[1].kg - b[1].kg,
      );
    return (
      top(
        "Shipping",
        "Pembeli hanya melihat ongkir dari tarif yang sudah Anda cek dan masih berlaku.",
        '<button data-ok2="">Tambah tarif</button>',
      ) +
      `<section><h2>Rate per kg</h2>${L.length ? `<table class="stack"><thead><tr><th>Destination</th><th>Service</th><th>Per kg</th><th>Last checked</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${L.map(([id, o]) => `<tr><td data-l="Destination"><span>${esc(o.kota)}${o.kec ? `<br><small>Kec. ${esc(o.kec)}</small>` : ""}</span></td><td data-l="Service"><span>${esc(KURIR[o.kur] + " " + o.lay)}${o.est ? `<br><small>${esc(o.est)} hari</small>` : ""}</span></td><td data-l="Per kg" class="num">${rp(o.kg)}</td><td data-l="Last checked"><span class="st ${segar(o, h) ? "" : "x"}">${segar(o, h) ? tgl(o.tgl) : "Kedaluwarsa, " + tgl(o.tgl)}</span></td><td class="a"><button class="o" data-ok2="${esc(id)}">Cek ulang</button></td></tr>`).join("")}</tbody></table>` : '<p style="margin-top:10px">Belum ada tarif. Selama kosong, pembeli diarahkan menanyakan ongkir lewat WhatsApp.</p>'}</section>
 ${set("Official rates", "Masukkan asal, tujuan, dan berat 1 kg, lalu salin harganya ke Tambah tarif.", `<p class="ta"><a class="bt" href="https://www.jne.co.id" target="_blank" rel="noopener">Buka JNE</a><a class="bt" href="https://www.jet.co.id" target="_blank" rel="noopener">Buka J&amp;T</a><a class="bt" href="https://www.tiki.id" target="_blank" rel="noopener">Buka TIKI</a></p>`)}
 ${set("Shipping rules", "Berlaku untuk semua kurir di toko.", `<div class="f"><label>Kota asal<input id="o-asal" data-c="asal" maxlength="60" placeholder="Kota Makassar" value="${esc(c.asal || "")}"></label><label>Berat kemasan (gram)<input id="o-kemas" data-c="kemas" type="number" min="0" value="${esc(c.kemas || 0)}"></label><label>Toleransi pembulatan (kg)<input id="o-tol" data-c="tol" type="number" min="0" max="0.9" step="0.1" value="${esc(c.tol ?? 0.3)}"></label><label>Tarif berlaku (hari sejak dicek)<input id="o-hari" data-c="tarifHari" type="number" min="1" max="365" value="${h}"></label></div>`)}`
    );
  },
  kontak() {
    const C = REF.contacts;
    if (!C) return top("Contacts", "Daftar kontak hanya terlihat oleh pemilik dan editor CRM ini.");
    const T = [
      ["percetakan", "Percetakan"],
      ["pemasok", "Pemasok"],
      ["prospek", "Calon pelanggan"],
    ];
    return (
      top(
        "Contacts",
        "Telepon dulu sebelum mengandalkan datanya. Banyak listing sudah lama.",
        `<input class="find" id="kq" type="search" placeholder="Cari nama, jalan, layanan" aria-label="Cari kontak" value="${esc(U.kq)}">`,
      ) +
      `<section class="card"><div class="tabs">${T.map(([k, n]) => `<button data-kt="${k}" aria-pressed="${U.kt === k}">${n} ${C.filter((c) => c.k === k).length}</button>`).join("")}<label class="mini">Hasil telepon<select id="kf">${opt(
        ["Semua", "Belum ditelepon", ...HASIL].map((x) => [x, x]),
        U.kf,
      )}</select></label></div><div id="klist"></div></section>`
    );
  },
  stok() {
    return (
      top(
        "Stock",
        "Berkurang sendiri saat terjual, bertambah lewat Stock in atau belanja di Expenses.",
        `<button data-in="">Stock in</button><button class="o" data-opname>Stock count</button>${pemilik ? '<button class="o" data-stoksimpan>Simpan ke Drive</button>' : ""}`,
      ) +
      `<section><table class="stack"><thead><tr><th>Paper</th><th>Stock (sheets)</th><th>Reorder point</th><th>Stock value</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${papers()
        .map(
          (p) =>
            `<tr><td data-l="Paper"><span>${esc(p.n)}<br><small>${p.w} × ${p.h} cm</small>${tandaStok(p.s, p.min)}</span></td><td data-l="Stock"><input class="sm" type="number" min="0" id="s-${p.id}" data-pf="s" data-p="${p.id}" value="${p.s}" aria-label="Stok ${esc(p.n)}"></td><td data-l="Reorder point"><input class="sm" type="number" min="0" id="m-${p.id}" data-pf="min" data-p="${p.id}" value="${p.min}" aria-label="Batas ${esc(p.n)}"></td><td data-l="Stock value" class="num">${p.p == null ? "Harga belum ada" : rp(p.s * p.p)}</td><td class="a"><button class="o" data-in="papers/${p.id}">Isi stok</button></td></tr>`,
        )
        .join("")}</tbody></table></section><section><h2>Products</h2>${
        kat()
          .filter((k) => (k.tipe || "jadi") === "jadi")
          .map(
            (k) =>
              `<tr><td data-l="Product"><span>${esc(k.n)}<br><small>${esc(k.u)}</small>${tandaStok(sisa(k), +k.bts || 0, 1)}</span></td><td data-l="Stock"><input class="sm" type="number" min="0" id="gs2-${esc(k.id)}" data-ks="${esc(k.id)}" value="${sisa(k)}" aria-label="Stok ${esc(k.n)}"></td><td data-l="Reorder point"><input class="sm" type="number" min="0" id="kb-${esc(k.id)}" data-kb="${esc(k.id)}" value="${+k.bts || 0}" aria-label="Batas ${esc(k.n)}"></td><td class="a"><button class="o" data-in="catalog/${esc(k.id)}">Isi stok</button></td></tr>`,
          )
          .join("")
          .replace(
            /^(.+)$/s,
            '<table class="stack"><thead><tr><th>Product</th><th>Stock</th><th>Reorder point</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>$1</tbody></table>',
          ) || '<p class="ksg">Belum ada produk dengan stok sendiri.</p>'
      }</section>${gerakRiwayat()}${opnameRiwayat()}<section><h2>Warehouse view <small>satu garis = satu rim (500 lembar)</small></h2>${stacks()}</section>`
    );
  },
  tarif() {
    const c = cfg(),
      P = papers(),
      chk = (id, ok, l) =>
        `<label class="ck"><input type="checkbox" ${id} ${ok ? "checked" : ""} aria-label="${esc(l)} sudah dikonfirmasi">Terkonfirmasi</label>`;
    return (
      top(
        "Rates",
        "Angka dari riset hanya titik awal. Ganti dengan penawaran tertulis, lalu tandai terkonfirmasi.",
      ) +
      `<div class="grid">${set(
        "Business info",
        "Dipakai di invoice dan penawaran.",
        `<div class="f"><label>Nama usaha<input id="c-usaha" data-c="usaha" maxlength="60" value="${esc(c.usaha)}"></label><label>Nomor WhatsApp admin<input id="c-adm" data-c="adm" inputmode="tel" maxlength="20" value="${esc(c.adm || "")}"></label><label>Status PKP<select id="c-pkp" data-c="pkp">${opt(
          [
            ["", "Belum ditentukan"],
            ["ya", "Sudah PKP"],
            ["tidak", "Bukan PKP"],
          ],
          c.pkp,
        )}</select></label><label>PPN efektif (%)<input id="c-ppn" data-c="ppn" type="number" min="0" max="100" step="any" value="${esc(c.ppn)}"></label><label>Penawaran berlaku (hari)<input id="c-berlaku" data-c="berlaku" type="number" min="1" max="365" value="${esc(c.berlaku)}"></label></div>`,
      )}
 <section class="card s12"><h2>Print rates</h2><table class="stack tr"><thead><tr><th>Item</th><th>Value</th><th>Source</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${RATE.map(
   ([k, l, u]) => {
     const r = R(k);
     return `<tr><td data-l="Item">${l}</td><td data-l="Nilai (${u})"><input class="sm ${r.v == null ? "kos" : ""}" type="number" min="0" step="any" id="r-${k}" data-r="${k}" data-k="v" placeholder="Belum ada" value="${r.v ?? ""}" aria-label="${l}"> <small>${u}</small></td><td data-l="Source"><input id="q-${k}" data-r="${k}" data-k="src" maxlength="200" value="${esc(r.src)}" aria-label="Sumber ${l}"></td><td class="a">${chk(`id="o-${k}" data-r="${k}" data-k="ok"`, r.ok, l)}</td></tr>`;
   },
 ).join("")}</tbody></table></section>
 <section class="card s12"><h2>Paper price per sheet</h2><table class="stack tr"><thead><tr><th>Paper</th><th>Price (Rp)</th><th>Source</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${P.map((p) => `<tr><td data-l="Paper"><span>${esc(p.n)}<br><small>${p.w} × ${p.h} cm${p.p && p.gs ? ", " + rp(p.p / (((p.gs / 1000) * p.w * p.h) / 1e4)) + "/kg" : ""}</small></span></td><td data-l="Price (Rp)"><input class="sm ${p.p == null ? "kos" : ""}" type="number" min="0" step="any" id="h-${p.id}" data-pf="p" data-p="${p.id}" placeholder="Belum ada" value="${p.p ?? ""}" aria-label="Harga ${esc(p.n)}"></td><td data-l="Source"><input id="i-${p.id}" data-pf="src" data-p="${p.id}" maxlength="200" value="${esc(p.src)}" aria-label="Pemasok ${esc(p.n)}"></td><td class="a">${chk(`id="k-${p.id}" data-pf="ok" data-p="${p.id}"`, p.ok, p.n)}</td></tr>`).join("")}</tbody></table><p style="margin-top:14px"><button class="o" data-addp>Tambah jenis kertas</button></p></section>
 <section class="card s12"><div class="top" style="margin:0"><div><h2>Reference prices</h2></div>${REF.prices ? `<input class="find fd" id="pq" type="search" placeholder="Cari spanduk, nota, HVS" aria-label="Cari harga acuan" value="${esc(U.pq)}">` : ""}</div><div id="plist">${REF.prices ? "" : '<p style="margin-top:10px">Harga acuan hanya terlihat oleh pemilik dan editor CRM ini.</p>'}</div></section></div>`
    );
  },
};
