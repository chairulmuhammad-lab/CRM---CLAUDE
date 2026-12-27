/* Pembayaran: bersih = diterima dikurangi pengembalian. Tagihan otomatis di hari 15 dan 30 sejak invoice */
const TOL = [15, 30],
  sum = (a) => (a || []).reduce((x, p) => x + p.n, 0),
  paid = (i) => sum(i.pays) - sum(i.refund),
  left = (i) => Math.max(0, i.total - paid(i)),
  over = (i) => Math.max(0, paid(i) - i.total),
  age = (i) => gap(i.made),
  tunggu = (i) => !!i.klaim && !(i.pays || []).length,
  status = (i) =>
    i.batal && !over(i)
      ? "Cancelled"
      : tunggu(i)
        ? "Check payment"
        : over(i)
          ? "Overpaid"
          : !left(i)
            ? "Paid"
            : age(i) >= TOL[1]
              ? "Overdue 30 days"
              : paid(i) > 0
                ? "Partially paid"
                : "Unpaid";
const plus = (t, n) => t + n * 864e5,
  rinci = (i) =>
    `${i.batal ? "Pesanan dibatalkan" : `Total invoice: ${rp(i.total)}`}${i.kode && !i.batal ? `, termasuk kode unik ${i.kode}` : ""}\n${(i.pays || []).map((p) => `Diterima ${tgl(p.t)}: ${rp(p.n)}`).join("\n")}${(i.refund || []).map((p) => `\nDikembalikan ${tgl(p.t)}: ${rp(p.n)}`).join("")}`;
const rek = () =>
  cfg().norek
    ? `Transfer ke:\n${cfg().bank} ${cfg().norek}\nAtas nama ${cfg().anrek}`
    : cfg().rek
      ? `Transfer ke:\n${cfg().rek}`
      : "Transfer ke: [isi rekening di menu Catalog]";
/* Antrean pesan diturunkan dari keadaan pesanan. i.wa mencatat pesan yang sudah terkirim */
function antre(i) {
  const w = i.wa || {},
    Q = [],
    L = left(i),
    O = over(i),
    A = age(i),
    n = (i.pays || []).length,
    k = n - 1,
    add = (k, ke, judul, teks, sejak) => {
      if (!w[k])
        Q.push({ id: i.id, k, ke, judul, teks, sejak, c: i.c, tel: ke === "admin" ? cfg().adm : i.tel });
    },
    buka = `Halo ${i.c},\n\n`,
    tutup = `\n\nTerima kasih,\n${nama()}`;
  if (tunggu(i) || (i.batal && i.al === UJI)) return Q;
  if (i.batal)
    add(
      "x",
      "pembeli",
      "Order cancelled",
      buka +
        `Pesanan Anda dengan invoice ${i.no} sudah dibatalkan.\n\n${i.job}${O ? `\n\nUang yang sudah kami terima, ${rp(O)}, akan kami kembalikan. Balas pesan ini dengan nomor rekening atau e-wallet Anda.` : ""}` +
        tutup,
      i.batal,
    );
  else if (i.tolak && !n)
    add(
      "b" + i.tolak,
      "pembeli",
      "Payment not matched",
      buka +
        `Terima kasih sudah mengirim bukti pembayaran untuk invoice ${i.no}. Setelah kami cek, dana ${rp(i.total)} belum masuk ke rekening kami.\n\n${rek()}\n\nMohon cek lagi status transfernya, lalu kirim bukti terbaru di chat ini.` +
        tutup,
      i.tolak,
    );
  else if (!n)
    add(
      "inv",
      "pembeli",
      "Invoice",
      buka +
        `Terima kasih, pesanan Anda sudah kami terima.\n\nInvoice ${i.no}\n${i.job}\nTotal: ${rp(i.total)}${i.kode ? `\nKode unik ${i.kode} sudah termasuk. Mohon transfer persis sampai angka terakhir.` : ""}\n\n${rek()}\n\nSetelah transfer, balas pesan ini dengan foto bukti transfer. Pembayaran kami cocokkan dulu, lalu hasilnya kami kabarkan di sini.` +
        tutup,
      i.made,
    );
  if (n && !O && !(i.refund || []).length) {
    const p = i.pays[k];
    add(
      "p" + k,
      "pembeli",
      L ? "Underpaid notice" : "Payment complete",
      buka +
        (L
          ? `Pembayaran ${rp(p.n)} untuk invoice ${i.no} sudah kami terima. Masih ada kekurangan ${rp(L)}.\n\n${rinci(i)}\nKekurangan: ${rp(L)}\n\n${rek()}\n\nKekurangannya bisa dilunasi sampai ${tgl(plus(i.made, TOL[1]))}. Balas dengan bukti transfer setelah membayar.`
          : `Pembayaran invoice ${i.no} sudah lunas.\n\n${rinci(i)}\n\nPesanan Anda: ${i.job}.${i.st === 0 && !i.desain && !i.batal ? "\n\nDesainnya belum kami terima. Kirim desain, logo, atau tulisannya di chat ini supaya pengerjaan bisa dimulai." : ""}`) +
        tutup,
      p.t,
    );
  }
  if (L && A >= TOL[1])
    add(
      "t30",
      "pembeli",
      "Day 30 reminder",
      buka +
        `Sisa ${rp(L)} untuk invoice ${i.no} belum kami terima, dan ${A === TOL[1] ? "hari ini batas toleransi 30 hari berakhir" : "batas toleransi 30 hari sudah lewat"}.\n\n${rinci(i)}\nKekurangan: ${rp(L)}\n\n${rek()}\n\nMohon dilunasi ${A === TOL[1] ? "hari ini" : "secepatnya"}. Kalau ada kendala, balas pesan ini supaya kami bisa membahas jalan keluarnya.` +
        tutup,
      plus(i.made, TOL[1]),
    );
  else if (L && A >= TOL[0])
    add(
      "t15",
      "pembeli",
      "Day 15 reminder",
      buka +
        `Kami ingin mengingatkan sisa ${rp(L)} untuk invoice ${i.no}.\n\n${rinci(i)}\nKekurangan: ${rp(L)}\n\n${rek()}\n\nMohon dilunasi paling lambat ${tgl(plus(i.made, TOL[1]))}. Kalau sudah ditransfer, kirim buktinya di sini supaya bisa kami catat.` +
        tutup,
      plus(i.made, TOL[0]),
    );
  if (O)
    add(
      "l" + k,
      "admin",
      "Overpaid",
      `Kelebihan pembayaran ${rp(O)}\n\n${i.c}, invoice ${i.no}\n${rinci(i)}\nKelebihan: ${rp(O)}\n\nKembalikan ke rekening pembeli, lalu catat pengembaliannya di CRM.`,
      i.pays[k].t,
    );
  (i.refund || []).forEach((f, x) => {
    if (x === i.refund.length - 1)
      add(
        "r" + x,
        "pembeli",
        "Refund receipt",
        buka +
          `Kelebihan pembayaran invoice ${i.no} sebesar ${rp(f.n)} sudah kami kembalikan${f.m === "Cash" ? " tunai" : ""} pada ${tgl(f.t)}${f.ref ? `, nomor referensi ${f.ref}` : ""}.${f.m === "Cash" ? "" : " Bukti transfernya kami lampirkan."}\n\n${rinci(i)}${O ? `\nSisa yang belum dikembalikan: ${rp(O)}` : ""}` +
          tutup,
        f.t,
      );
  });
  return Q;
}
/* Pembayaran rutin: t jatuh tempo berikutnya, h tanggal asalnya supaya tanggal 31 kembali ke 31 setelah bulan pendek */
const ULANG = {
    bulan: "Setiap bulan",
    minggu: "Setiap minggu",
    tahun: "Setiap tahun",
    sekali: "Sekali saja",
  },
  tempoBerikut = (r) => {
    if (r.u === "sekali") return 0;
    const d = new Date(r.t),
      n = r.u === "tahun" ? 12 : 1;
    if (r.u === "minggu") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7, 12).getTime();
    const akhir = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + n, Math.min(r.h || d.getDate(), akhir), 12).getTime();
  },
  rutin = () =>
    Object.entries(S.rutin || {})
      .map(([id, r]) => ({ id, ...r }))
      .filter((r) => r.t > 0)
      .sort((a, b) => a.t - b.t),
  /* Sudah waktunya diingatkan: lewat, hari ini, atau dalam beberapa hari yang dipilih */
  perluBayar = () => rutin().filter((r) => gap(r.t) >= -(r.g ?? 3)),
  kapanBayar = (r) => {
    const n = gap(r.t);
    return n > 0 ? `lewat ${n} hari` : n === 0 ? "hari ini" : n === -1 ? "besok" : `${-n} hari lagi`;
  };
const pesanBayar = () => {
  if (typeof bolehMenu === "function" && !bolehMenu("keluar")) return [];
  const L = perluBayar();
  if (!L.some((r) => r.kb !== r.t)) return [];
  return [
    {
      id: "bayar",
      k: "bayar",
      ke: "bendahara",
      judul: "Payment due",
      c: `${L.length} pembayaran`,
      tel: cfg().bdh || cfg().adm,
      sejak: Math.min(Date.now(), L[0].t),
      teks: `*Pembayaran yang perlu disiapkan*\n${nama()}, ${tgl(Date.now())}\n\n${L.map((r) => `- ${r.n}: ${rp(r.j)}, ${tgl(r.t)}, ${kapanBayar(r)}`).join("\n")}\n\nTotal ${rp(L.reduce((s, r) => s + r.j, 0))}\n\nSetelah dibayar, catat di menu Expenses, tombol Catat bayar.`,
    },
  ];
};
const semua = () =>
  [...orders().flatMap(antre), ...pesanStok(), ...pesanBayar()].sort((a, b) => a.sejak - b.sejak);
const barisWA = (q) =>
  `<div class="wq"><span><strong>${esc(q.judul)}</strong><small>${q.ke === "admin" ? "Ke admin, tentang " : q.ke === "bendahara" ? "Ke bendahara, tentang " : "Ke "}${esc(q.c)}${q.tel ? "" : q.ke === "bendahara" ? ". Nomor bendahara belum diisi" : q.ke === "admin" ? ". Nomor admin belum diisi" : ". Nomor WhatsApp belum ada"}</small></span><small>${tgl(q.sejak)}</small><button data-msg="${esc(q.id)}" data-k="${q.k}">Kirim</button></div>`;
const view = () => {
  const h = location.hash.slice(1);
  return MENU.some((m) => m[0] === h) && bolehMenu(h) ? h : "ringkasan";
};
