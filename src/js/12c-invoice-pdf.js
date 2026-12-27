/* Invoice PDF A4 tanpa pustaka, disimpan ke Google Drive atau diunduh.
   Huruf Helvetica bawaan PDF; lebar hurufnya dipakai untuk rata kanan dan memotong baris */
const LEBAR = {
    a: [
      278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556,
      556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722,
      278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278,
      469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333,
      500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    ],
    b: [
      278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556,
      556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278,
      556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584,
      556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556,
      333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    ],
  },
  LOGO_PDF =
    "118 210 m 40 210 l 17.91 210 0 192.09 0 170 c 0 80 l 0 35.82 35.82 0 80 0 c 124.18 0 160 35.82 160 80 c 160 115.35 131.35 144 96 144 c 60.65 144 32 115.35 32 80 c 32 61.1 43.09 43.96 60.34 36.21 c 77.58 28.47 97.76 31.57 111.89 44.12 c 116.8 48.54 117.22 56.09 112.84 61.02 c 108.45 65.96 100.9 66.42 95.94 62.06 c 88.88 55.78 78.79 54.23 70.17 58.11 c 61.55 61.98 56 70.55 56 80 c 56 102.09 73.91 120 96 120 c 118.09 120 136 102.09 136 80 c 136 49.07 110.93 24 80 24 c 49.07 24 24 49.07 24 80 c 24 170 l 24 178.84 31.16 186 40 186 c 118 186 l 124.63 186 130 191.37 130 198 c 130 204.63 124.63 210 118 210 c f";
const latin = (x) =>
  String(x ?? "")
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2012-\u2015\u2212]/g, "-")
    .replace(/[\u00a0\s]+/g, " ")
    .replace(/\p{Extended_Pictographic}|\ufe0f|\u200d/gu, "")
    .replace(/[^\x20-\x7e\xa1-\xff]/g, "?");
const lebarPdf = (x, u, b) =>
  ([...x].reduce((a, c) => a + (LEBAR[b ? "b" : "a"][c.charCodeAt(0) - 32] ?? 556), 0) * u) / 1000;
/* Memotong teks menjadi baris. Kata yang lebih panjang dari kolomnya ikut dipotong */
function barisPdf(x, u, b, w) {
  const L = [];
  let k = "";
  for (let s of latin(x).trim().split(" ")) {
    if (k && lebarPdf(k + " " + s, u, b) <= w) k += " " + s;
    else {
      if (k) L.push(k);
      while (lebarPdf(s, u, b) > w) {
        let n = s.length;
        while (n > 1 && lebarPdf(s.slice(0, n), u, b) > w) n--;
        L.push(s.slice(0, n));
        s = s.slice(n);
      }
      k = s;
    }
  }
  return k || !L.length ? [...L, k] : L;
}
/* Penjualan Cashier dibentuk seperti invoice lunas. Nomornya dari urutan hari itu, yang tidak pernah berubah
   karena penjualan yang dibatalkan tetap tersimpan */
const nota = (h, k) => {
    const x = S.kasir[h].s[k];
    return {
      id: `kasir/${h}/${x.id}`,
      no: noKasir(h, k),
      c: x.c || "Pembeli langsung",
      nama: x.c || "",
      made: x.t,
      items: x.it,
      price: x.tot - (x.ppn || 0),
      ppn: x.ppn,
      total: x.tot,
      pays: [{ t: x.t, n: x.tot, m: x.m }],
      refund: x.batal ? [{ t: x.batal, n: x.tot }] : [],
      batal: x.batal,
      catatan: x.ct,
      arsip: x.arsip,
    };
  },
  semuaNota = () => Object.keys(S.kasir).flatMap((h) => (S.kasir[h].s || []).map((_, k) => nota(h, k))),
  dokInv = (id) => (/^kasir\//.test(id) ? semuaNota().find((x) => x.id === id) : S.orders[id] && ord(id));
const statusPdf = (i) =>
  i.batal
    ? "Dibatalkan"
    : over(i)
      ? "Lebih bayar"
      : !left(i)
        ? "Lunas"
        : paid(i)
          ? "Dibayar sebagian"
          : "Belum dibayar";
const KI = 48,
  KA = 547,
  ABU = { c: 0.35 };
/* Kertas A4 dengan kepala Pallontara. P.y adalah posisi tulis dari atas */
function kertasPdf(judul, sub) {
  const H = [],
    P = { y: 132 };
  let o;
  const n = (v) => (+v).toFixed(2),
    baru = () => H.push((o = [])),
    T = (x, yy, s, u = 10, { b, r, c = 0 } = {}) => {
      const t = latin(s);
      o.push(
        `BT ${c} g /F${b ? 2 : 1} ${u} Tf ${n(r ? x - lebarPdf(t, u, b) : x)} ${n(842 - yy)} Td (${t.replace(/[\\()]/g, "\\$&")}) Tj ET`,
      );
    },
    garis = (yy, a = KI, z = KA, c = 0.86, t = 0.7) =>
      o.push(`${c} G ${t} w ${n(a)} ${n(842 - yy)} m ${n(z)} ${n(842 - yy)} l S`),
    blok = (x, s, u, w, ps) => {
      for (const l of barisPdf(s, u, ps?.b, w)) {
        T(x, P.y, l, u, ps);
        P.y += u * 1.45;
      }
    },
    muat = (h) => {
      if (P.y + h <= 775) return false;
      baru();
      P.y = 60;
      return true;
    },
    selesai = (nm, kaki) => {
      H.forEach((h, k) => {
        o = h;
        garis(790);
        T(KI, 806, kaki, 9, ABU);
        T(KA, 806, `Halaman ${k + 1} dari ${H.length}`, 9, { ...ABU, r: 1 });
      });
      const O = [
        "<</Type/Catalog/Pages 2 0 R>>",
        `<</Type/Pages/Count ${H.length}/Kids[${H.map((_, k) => `${6 + k * 2} 0 R`).join(" ")}]>>`,
        "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
        "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>",
        `<</Title(${latin(nm).replace(/[\\()]/g, "\\$&")})/Producer(Pallontara CRM)>>`,
        ...H.flatMap((h, k) => {
          const s = h.join("\n");
          return [
            `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${7 + k * 2} 0 R>>`,
            `<</Length ${s.length}>>\nstream\n${s}\nendstream`,
          ];
        }),
      ];
      let f = "%PDF-1.4\n";
      const at = O.map((x, k) => {
        const a = f.length;
        f += `${k + 1} 0 obj\n${x}\nendobj\n`;
        return a;
      });
      const xr = f.length;
      f += `xref\n0 ${O.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${O.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${xr}\n%%EOF`;
      return f;
    };
  baru();
  o.push(`q 0 g 0.19 0 0 -0.19 ${KI} 800 cm ${LOGO_PDF} Q`);
  T(88, 66, nama(), 20, { b: 1 });
  T(88, 81, "Percetakan dan kertas, Makassar", 10, ABU);
  T(KA, 66, judul, 24, { b: 1, r: 1 });
  T(KA, 81, sub, 11, { r: 1 });
  o.push(`0.98 0.882 0.129 rg ${KI} ${842 - 103} ${KA - KI} 3 re f`);
  return { P, T, garis, blok, muat, baru, selesai };
}
function invoicePdf(i) {
  const { P, T, garis, blok, baru, selesai } = kertasPdf("Invoice", i.no),
    c = cfg(),
    abu = ABU,
    tg = (t) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    lunas = !left(i) && i.pays?.length;
  T(KI, P.y, "Kepada", 9, abu);
  T(330, P.y, "Tanggal terbit", 9, abu);
  T(KA, P.y, tg(i.made), 10, { r: 1 });
  T(330, P.y + 18, i.batal ? "Dibatalkan" : lunas ? "Tanggal lunas" : "Batas pelunasan", 9, abu);
  T(KA, P.y + 18, tg(i.batal || (lunas ? i.pays.at(-1).t : plus(i.made, TOL[1]))), 10, { r: 1 });
  T(330, P.y + 36, "Status", 9, abu);
  T(KA, P.y + 36, statusPdf(i), 10, { b: 1, r: 1 });
  if (i.ref) {
    T(330, P.y + 54, "Kode pesanan", 9, abu);
    T(KA, P.y + 54, i.ref, 10, { r: 1 });
  }
  P.y += 17;
  blok(KI, i.c, 12, 250, { b: 1 });
  if (i.tel) blok(KI, "WhatsApp " + i.tel, 10, 250);
  if (i.kirim?.via)
    blok(KI, i.kirim.via + (dikirim(i) && i.kirim.alamat ? ": " + i.kirim.alamat : ""), 10, 250);
  P.y = Math.max(P.y, 204) + 18;
  const kepala = () => {
    T(KI, P.y, "Barang", 9, abu);
    T(350, P.y, "Jumlah", 9, { ...abu, r: 1 });
    T(450, P.y, "Harga", 9, { ...abu, r: 1 });
    T(KA, P.y, "Total", 9, { ...abu, r: 1 });
    garis(P.y + 8, KI, KA, 0, 1);
    P.y += 26;
  };
  kepala();
  const harga = i.price ?? i.total,
    I = (i.items || []).length
      ? i.items.map((x) => [
          `${x.n}${x.sku ? ` (${x.sku})` : ""}`,
          `${nf(x.q)} ${x.u || ""}`,
          rp(x.p),
          rp(x.p * x.q),
        ])
      : [[i.job, "", "", rp(harga)]],
    beda = (i.items || []).length ? harga - i.items.reduce((a, x) => a + x.p * x.q, 0) : 0;
  if (beda) I.push(["Penyesuaian harga", "", "", (beda < 0 ? "-" : "") + rp(Math.abs(beda))]);
  for (const [a, q, h, t] of I) {
    const L = barisPdf(a, 10, 0, 235);
    if (P.y + L.length * 15 > 770) {
      baru();
      P.y = 60;
      kepala();
    }
    T(350, P.y, q, 10, { r: 1 });
    T(450, P.y, h, 10, { r: 1 });
    T(KA, P.y, t, 10, { r: 1 });
    for (const l of L) {
      T(KI, P.y, l);
      P.y += 15;
    }
    garis(P.y - 5);
    P.y += 11;
  }
  const J = [
    ["Subtotal", rp(harga)],
    ...(i.ppn ? [["PPN", rp(i.ppn)]] : []),
    ...(i.kirim?.ongkir ? [[`Ongkir ${i.kirim.via}`, rp(i.kirim.ongkir)]] : []),
    ...(i.kode ? [["Kode unik", rp(i.kode)]] : []),
    ["Total", rp(i.total), 1],
    ...(i.pays || []).map((p) => [`Dibayar ${tgl(p.t)}${p.m ? `, ${p.m}` : ""}`, "-" + rp(p.n)]),
    ...(i.refund || []).map((p) => [`Dikembalikan ${tgl(p.t)}`, rp(p.n)]),
    [over(i) ? "Kelebihan bayar" : "Sisa tagihan", rp(over(i) || left(i)), 1],
  ];
  if (P.y + J.length * 19 + 110 > 800) {
    baru();
    P.y = 60;
  }
  P.y += 6;
  const atas = P.y;
  for (const [a, h, b] of J) {
    if (b) garis(P.y - 13, 330, KA, 0, 0.8);
    T(330, P.y, a, b ? 11 : 10, b ? { b } : abu);
    T(KA, P.y, h, b ? 11 : 10, { b, r: 1 });
    P.y += b ? 22 : 18;
  }
  const bawah = P.y;
  P.y = atas;
  if (i.catatan) {
    T(KI, P.y, "Catatan", 9, abu);
    P.y += 15;
    barisPdf(i.catatan, 10, 0, 240)
      .slice(0, 8)
      .forEach((l) => {
        T(KI, P.y, l);
        P.y += 14.5;
      });
    P.y += 10;
  }
  if (!i.batal && left(i) && c.norek) {
    T(KI, P.y, "Pembayaran", 9, abu);
    P.y += 15;
    blok(KI, `${c.bank || ""} ${c.norek}`, 11, 240, { b: 1 });
    if (c.anrek) blok(KI, "a.n. " + c.anrek, 10, 240);
    blok(KI, "Bayar persis sampai angka terakhir supaya mudah dicocokkan.", 9, 240, abu);
  }
  return selesai(
    `Invoice ${i.no}`,
    `Terima kasih atas pesanan Anda.${c.watoko ? ` WhatsApp ${c.watoko}` : ""}`,
  );
}
/* Semua berkas di Drive diawali tahun, bulan, dan tanggal, misalnya 20261227 */
const kodeTgl = (t) => tglIsi(t).replaceAll("-", ""),
  namaBerkas = (x) =>
    latin(x)
      .replace(/[\\/:*?"<>|]/g, " ")
      .replace(/ +/g, " ")
      .trim()
      .slice(0, 60),
  berkasInv = (i) => `${kodeTgl(i.made)} ${i.no} ${namaBerkas(i.nama ?? i.c)}`.trim();
/* Sidik isi invoice. Kalau isinya berubah setelah disimpan, versi baru disimpan sebagai revisi */
const sidik = (i) =>
  [
    i.total,
    paid(i),
    JSON.stringify(i.refund || []),
    i.c,
    i.job,
    i.price,
    i.catatan || "",
    i.batal ? 1 : 0,
  ].join("|");
const perluArsip = () =>
  [...orders(), ...semuaNota()]
    .filter((i) => (i.arsip ? i.arsip.v !== sidik(i) : !i.batal && !left(i)))
    .sort((a, b) => a.made - b.made);
async function dBulan(mcp, t, bagian = "01 Invoices") {
  const w = new Date(t);
  let induk = "";
  for (const f of [
    "Pallontara CRM",
    bagian,
    String(w.getFullYear()),
    `${kodeTgl(t).slice(0, 6)} ${w.toLocaleDateString("id-ID", { month: "long" })}`,
  ])
    induk = await dFolder(mcp, f, induk);
  return induk;
}
/* Dicari dulu: percobaan sebelumnya bisa saja sudah berhasil walaupun jawabannya hilang */
async function taruh(mcp, bagian, t, title, mime, isi, ubah) {
  const induk = await dBulan(mcp, t, bagian),
    ada = dIsi(
      await mcp.callTool(DRIVE, "search_files", {
        query: `title = '${title.replace(/[\\']/g, "\\$&")}' and trashed = false and parentId = '${induk}'`,
        excludeContentSnippets: true,
        pageSize: 5,
      }),
    );
  const sama = (ada.files || []).find((f) => f.title === title);
  if (sama) return sama.id;
  const f = dIsi(
    await mcp.callTool(DRIVE, "create_file", {
      title,
      parentId: induk,
      contentMimeType: mime,
      ...(ubah ? {} : { disableConversionToGoogleType: true }),
      base64Content: btoa(isi()),
    }),
  );
  if (!f.id) throw { code: "kosong" };
  return f.id;
}
const biner = (u) => {
    let s = "";
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return s;
  },
  rev = (n) => (n > 1 ? ` revisi ${n - 1}` : "");
/* Menandai pesanan atau penjualan Cashier bahwa berkasnya sudah ada di Drive */
const tandaiDrive = (id, isian, nilai) =>
  aman(
    () => {
      const kas = id.split("/");
      if (!kas[1]) return save([upd(id, (o) => (o[isian] = nilai))], "");
      const d = clone(S.kasir[kas[1]]);
      d.s.find((x) => x.id === kas[2])[isian] = nilai;
      save([["kasir", kas[1], d]], "");
    },
    null,
    ["orders", "kasir"],
  );
async function simpanInv(mcp, id) {
  const i = dokInv(id);
  if (!i) return;
  const kas = id.split("/"),
    arsip = { v: sidik(i), n: (i.arsip?.n || 0) + 1, t: Date.now() };
  await taruh(
    mcp,
    kas[1] ? "02 Cashier" : "01 Invoices",
    i.made,
    `${berkasInv(i)}${rev(arsip.n)}.pdf`,
    "application/pdf",
    () => invoicePdf(i),
  );
  await tandaiDrive(id, "arsip", arsip);
}
let dJeda = 0,
  dNanti = 0,
  dUlang = 0;
/* Hanya satu halaman yang boleh menyimpan ke Drive. Tanpa giliran ini, dua tab yang terbuka membuat berkas dobel */
const giliranDrive = async (ttlMs) => {
  try {
    return (await db.doc("crm/kunci-drive").acquire({ holder: PEMEGANG, ttlMs })).acquired;
  } catch {
    return false;
  }
};
async function dataTerbaru() {
  await segarkan(["orders", "kasir", "tutup", "gerak", "keluar"]);
  const c = await db.collection("crm").get(),
    d = c.docs.find((x) => x.id === "config");
  if (d) {
    RAW.config = d.data();
    terima("config");
  }
}
/* Dari tombol: berkas yang belum tersimpan. Setelah berhasil sekali, berikutnya otomatis */
async function simpanDrive(L, diam) {
  if (dSibuk || !pemilik || demo) return;
  dSibuk = true;
  let n = 0;
  if (!diam) toast("Menyimpan ke Drive…");
  try {
    const mcp = await window.claude.use("mcp");
    if (!mcp) throw { code: "not_granted" };
    if (!(await giliranDrive(9e4))) {
      dJeda = Date.now() + 3e4;
      dSibuk = false;
      if (!diam) toast("Halaman lain sedang menyimpan ke Drive. Coba lagi sebentar.");
      return;
    }
    /* Halaman lain mungkin baru selesai menyimpan, jadi daftarnya dihitung ulang dari data terbaru */
    if (diam) {
      await dataTerbaru();
      L = tugasDrive();
    }
    for (const id of L) {
      if (!(await giliranDrive(9e4))) break;
      const [a, b] = id.split(":");
      await (a === "ba"
        ? simpanBa(mcp, b)
        : a === "laporan"
          ? simpanLaporan(mcp, b)
          : a === "stok"
            ? simpanStok(mcp)
            : a === "cadangan"
              ? simpanCadangan(mcp)
              : a === "batal"
                ? simpanBatal(mcp, b)
                : a === "nota"
                  ? simpanNota(mcp, b)
                  : a === "keluar"
                    ? simpanKeluarDrive(mcp, b)
                    : a === "bulan"
                      ? simpanBulan(mcp, b)
                      : simpanInv(mcp, id));
      n++;
    }
    if (!cfg().arsip) save([["config", "", { ...clone(cfg()), arsip: true }]], "");
    if (n) toast(`${n} berkas tersimpan di Google Drive`);
  } catch (e) {
    for (const k in dIngat) delete dIngat[k];
    dJeda = Date.now() + 6e5;
    toast(galatDrive(e?.code || ""));
  }
  await Promise.all(Object.values(chain));
  giliranDrive(1);
  dSibuk = false;
  sched();
}
function arsipOtomatis() {
  if (!pemilik || demo || !ready || dSibuk || dNanti || !cfg().arsip || Date.now() < dJeda) {
    if (dJeda > Date.now() && !dUlang)
      dUlang = setTimeout(() => ((dUlang = 0), sched()), dJeda - Date.now() + 500);
    return;
  }
  dNanti = setTimeout(() => {
    dNanti = 0;
    const L = tugasDrive();
    if (!L.length) return;
    if (dlg.open || typing()) return sched();
    simpanDrive(L, true);
  }, 4000);
}
const unduhInv = (id) => unduhPdf(berkasInv(dokInv(id)), invoicePdf(dokInv(id)));
async function unduhPdf(nm, isi) {
  try {
    const u = await window.claude.use("downloads");
    if (!u) throw 0;
    await u.save({ filename: nm + ".pdf", data: Uint8Array.from(isi, (x) => x.charCodeAt(0)) });
    toast("Berkas diunduh");
  } catch (e) {
    toast(
      /declin|cancel|den/.test(e?.code || "")
        ? "Unduhan dibatalkan"
        : "Unduhan tidak tersedia di sini. Coba dari browser komputer.",
    );
  }
}
document.addEventListener("click", (e) => {
  const d = e.target.closest?.("button")?.dataset;
  if (!d) return;
  if (d.pdf) unduhInv(d.pdf);
  if (d.pdfdrive) {
    dlg.close();
    simpanDrive([d.pdfdrive]);
  }
  if ("pdfsemua" in d) simpanDrive(perluArsip().map((i) => i.id));
});
