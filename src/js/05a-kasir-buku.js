/* ===== Cashier, Expenses, dan Bookkeeping =====
   Penjualan tunai disimpan satu dokumen per hari, uang keluar satu dokumen per bulan, supaya basis data tidak penuh */
const hariIsi = (t) => new Date(t).toLocaleDateString("sv-SE"),
  jam = (t) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  BAYAR = ["Cash", "Transfer", "QRIS"],
  BEBAN = [
    "Stock purchase",
    "Salary",
    "Rent",
    "Utilities",
    "Transport",
    "Maintenance",
    "Loan",
    "Tax",
    "Other",
  ],
  caraBayar = (m) =>
    /qris/i.test(m || "")
      ? "QRIS"
      : /transfer|bank/i.test(m || "")
        ? "Transfer"
        : m === "Cash"
          ? "Cash"
          : "Not recorded";
const kosongKS = () => ({ q: {}, hp: {}, l: [], ct: "", ut: "", nm: "" });
let KS = kosongKS(),
  KC = "",
  KEID = "",
  KH = "",
  KB = "",
  BK = { j: "day", t: Date.now() };
const jualHari = (h) => S.kasir[h]?.s || [],
  semuaKeluar = () => Object.entries(S.keluar).flatMap(([b, d]) => (d.s || []).map((x) => ({ ...x, b })));

/* ----- Cashier ----- */
const barisKS = () => [
  ...kat()
    .filter((k) => KS.q[k.id] > 0)
    .map((k) => ({ id: k.id, n: k.n, u: k.u || "", p: KS.hp[k.id] ?? k.price, q: KS.q[k.id] })),
  ...KS.l.map((x, i) => ({ ...x, l: i })),
];
const totKS = () => {
  const s = barisKS().reduce((a, x) => a + x.p * x.q, 0),
    ppn = cfg().pkp === "ya" ? Math.round((s * cfg().ppn) / 100) : 0;
  return { s, ppn, t: s + ppn };
};
const olehK = (x) => (x.o ? `, oleh ${esc(x.o)}` : "");
V.kasir = () => {
  const kini = hariIsi(Date.now()),
    h = KH && KH < kini ? KH : kini,
    L = jualHari(h),
    sah = L.filter((x) => !x.batal);
  return (
    top(
      "Cashier",
      "Ketuk barang, lalu ketuk cara bayarnya. Stok langsung berkurang.",
      bolehMenu("buku")
        ? `<button class="o" data-tutup2="${kini}">Daily closing</button>`
        : "<small>Daily closing dikerjakan bendahara.</small>",
    ) +
    `<div class="ks"><section><input class="find" id="kc" type="search" placeholder="Cari barang" aria-label="Cari barang" value="${esc(KC)}"><small class="ksb">Ketik nama atau kode, Enter menambah barang. Tombol + dan − mengubah jumlah. Alt 1, 2, 3 memilih cara bayar.</small><div class="kb2" id="kg"></div></section><section class="kn"><h2>Current sale</h2><div id="kr"></div><div id="kt-t" class="ktt" hidden></div></section></div>
 <section><div class="top" style="margin:0"><h2>${h === kini ? "Today's sales" : "Earlier sales"} <small>${sah.length} transaksi, ${rp(sah.reduce((a, x) => a + x.tot, 0))}</small></h2><label class="kh">Tanggal<input id="kh" type="date" max="${kini}" value="${h}"></label></div>${
   [...L]
     .reverse()
     .map(
       (x) =>
         `<div class="wq rw${x.batal ? " vd" : ""}"><span><strong>${esc(x.it.map((i) => `${nf(i.q)} ${i.u || "×"} ${i.n}`).join(", "))}</strong><small>${jam(x.t)}, ${esc(x.m)}${x.c ? `, ${esc(x.c)}` : ""}${x.ct ? `, ${esc(x.ct)}` : ""}${olehK(x)}</small></span><span class="num">${x.batal ? "Void" : rp(x.tot)}</span><span class="ta">${x.batal ? "" : `<button class="o" data-pdf="kasir/${h}/${esc(x.id)}">PDF</button><button class="o" data-kvoid="${esc(x.id)}">Void</button>`}</span></div>`,
     )
     .join("") ||
   `<p style="padding:14px 0">${h === kini ? "Belum ada penjualan hari ini." : "Tidak ada penjualan di tanggal ini."}</p>`
 }</section>`
  );
};
/* Kode yang persis sama didahulukan, jadi pemindai barcode langsung mengenai barangnya */
let KPL = 0;
const cariKasir = (c) => {
  const L = kat().filter((k) => (k.n + " " + k.sku).toLowerCase().includes(c)),
    i = c ? L.findIndex((k) => (k.sku || "").toLowerCase() === c) : -1;
  return i > 0 ? [L[i], ...L.slice(0, i), ...L.slice(i + 1)] : L;
};
function kisi() {
  const g = $("#kg");
  if (!g) return;
  const c = KC.trim().toLowerCase(),
    L = cariKasir(c);
  KPL = Math.min(KPL, Math.max(0, L.length - 1));
  g.innerHTML =
    L.map((k, n) => {
      const z = sisa(k);
      return `<button type="button" data-kt2="${esc(k.id)}"${c && n === KPL ? ' class="pl"' : ""}><strong>${esc(k.n)}</strong><span class="num">${rp(k.price)} / ${esc(k.u || "buah")}</span><small class="${z != null && z < mn(k) ? "bad" : ""}">${esc(teksSisa({ ...k, sisa: z }))}</small></button>`;
    }).join("") +
    `<button type="button" class="o" data-klain><strong>Barang atau jasa lain</strong><span>Tulis nama dan harganya</span></button>`;
  kstruk();
  ktTampil();
}
function kstruk() {
  const e = $("#kr");
  if (!e) return;
  const L = barisKS(),
    h = totKS(),
    u = Math.round(+KS.ut || 0);
  e.innerHTML = L.length
    ? L.map((x) => {
        const k = x.l == null ? `data-kq="${esc(x.id)}"` : `data-kl="${x.l}"`;
        return `<div class="kl"><strong>${esc(x.n)}</strong><button type="button" class="o" ${x.l == null ? `data-khps="${esc(x.id)}"` : `data-klh="${x.l}"`} aria-label="Hapus ${esc(x.n)}">×</button><label>Qty${x.u ? ` (${esc(x.u)})` : ""}<input type="number" inputmode="numeric" min="1" ${k} value="${x.q}"></label><label>Price<input type="number" inputmode="numeric" min="0" ${x.l == null ? `data-kp="${esc(x.id)}"` : `data-klp="${x.l}"`} value="${x.p}"></label><span class="num" data-ksub="${x.l == null ? esc(x.id) : "l" + x.l}">${rp(x.p * x.q)}</span></div>`;
      }).join("") +
      `<div class="kto"><span>Total</span><strong class="num" id="kto">${rp(h.t)}</strong></div>${h.ppn ? `<small>Termasuk PPN ${rp(h.ppn)}</small>` : ""}
 <div class="kby">${BAYAR.map((m, n) => `<button type="button" data-kbayar="${m}" title="Alt ${n + 1}">${m}</button>`).join("")}</div>
 <details${KS.ut || KS.ct || KS.nm ? " open" : ""}><summary>Hitung kembalian, nama pembeli, atau catatan</summary><div class="f"><label>Uang diterima (Rp)<input id="kut" type="number" inputmode="numeric" min="0" value="${esc(KS.ut)}"></label><label>Nama pembeli<input id="knm" maxlength="60" value="${esc(KS.nm || "")}"></label><label>Catatan<input id="kct" maxlength="120" value="${esc(KS.ct)}"></label></div><p id="kkm" role="status">${u ? (u >= h.t ? `Kembalian ${rp(u - h.t)}` : `Kurang ${rp(h.t - u)}`) : ""}</p></details>
 <button type="button" class="o" data-kkosong>Kosongkan</button>`
    : '<p class="ksg">Belum ada barang. Ketuk barang yang dibeli.</p>';
}
const ktotal = () => {
  const h = totKS(),
    u = Math.round(+KS.ut || 0);
  if ($("#kto")) $("#kto").textContent = rp(h.t);
  if ($("#kkm"))
    $("#kkm").textContent = u ? (u >= h.t ? `Kembalian ${rp(u - h.t)}` : `Kurang ${rp(h.t - u)}`) : "";
  for (const x of barisKS()) {
    const e = document.querySelector(`[data-ksub="${CSS.escape(x.l == null ? x.id : "l" + x.l)}"]`);
    if (e) e.textContent = rp(x.p * x.q);
  }
};
/* Penjualan disimpan di belakang layar. Begitu cara bayar ditekan, keranjang kosong dan pembeli berikutnya bisa dilayani.
   Yang belum tersimpan menunggu di KT dan dicoba lagi sendiri. Nomornya tetap, jadi tidak tercatat dua kali */
let KT = [],
  ktJalan = false;
try {
  KT = JSON.parse(localStorage.getItem("crm-kasir") || "[]");
} catch {}
const simpanKT = () => {
    try {
      localStorage.setItem("crm-kasir", JSON.stringify(KT));
    } catch {}
  },
  ktMilik = () => KT.filter((x) => x.u === saya),
  ktTampil = () => {
    const e = $("#kt-t"),
      L = ktMilik().filter((x) => x.gagal);
    if (!e) return;
    e.hidden = !L.length;
    e.innerHTML = L.length
      ? `<p><strong>${nf(L.length)} penjualan belum tersimpan.</strong> Dicoba lagi sendiri setelah koneksi kembali. Jangan dicatat ulang.</p>${L.map((x) => `<div><span>${esc(x.it.map((i) => `${nf(i.q)} ${i.u || "×"} ${i.n}`).join(", "))}<small>${jam(x.t)}, ${esc(x.m)}, ${rp(x.tot)}</small></span><button type="button" class="o" data-ktb="${esc(x.id)}">Batalkan</button></div>`).join("")}`
      : "";
  };
function kbayar(m) {
  const it = barisKS().map(({ id, n, u, p, q }) => ({ ...(id ? { id } : {}), n, u, p, q })),
    h = totKS();
  if (!it.length) return;
  if (!(h.t > 0)) return toast("Harga atau jumlahnya masih kosong.");
  if (!bolehSimpan([["kasir", "", {}]])) return toast("Belum tersimpan. Bagian ini di luar peran Anda.");
  const kembali = +KS.ut >= h.t ? `. Kembalian ${rp(KS.ut - h.t)}` : "";
  KT.push({
    id: uid(),
    u: saya,
    t: Date.now(),
    it,
    tot: h.t,
    ppn: h.ppn,
    m,
    ct: KS.ct.trim(),
    c: (KS.nm || "").trim(),
  });
  simpanKT();
  KS = kosongKS();
  document.activeElement?.blur();
  kstruk();
  kirimKT();
  toast(`${rp(h.t)} masuk, ${m}${kembali}`);
}
async function kirimKT() {
  if (ktJalan || demo || !ready || !punyaIzin()) return;
  ktJalan = true;
  try {
    for (let x; (x = ktMilik()[0]);) {
      await aman(() => kjual(x), {}, ["catalog", "papers", "kasir"], true);
      if (KT.includes(x)) {
        if (!x.gagal) {
          x.gagal = 1;
          simpanKT();
        }
        toast(
          "Penjualan belum tersimpan. Dicoba lagi sendiri setelah koneksi kembali, jangan dicatat ulang.",
        );
        break;
      }
    }
  } finally {
    ktJalan = false;
    ktTampil();
  }
}
addEventListener("online", () => setTimeout(kirimKT, 300));
setInterval(() => KT.length && !dlg.open && kirimKT(), 5000);
async function kjual(x) {
  const hr = hariIsi(x.t),
    dulu = Object.values(S.kasir)
      .flatMap((y) => y.s || [])
      .some((y) => y.id === x.id),
    selesai = () => {
      KT = KT.filter((y) => y !== x);
      simpanKT();
    },
    pk = pakai(x.it.filter((y) => y.id)),
    gagal = x.gagal,
    { u, gagal: _, ...isi } = x;
  if (dulu) {
    /* Penjualannya sudah tersimpan saat koneksi putus. Yang dilengkapi hanya stoknya */
    const beres = Object.values(S.gerak).some((g) => g.s?.some((y) => y.i === x.id));
    if (!beres && pk.w.length && !(await save(pk.w, "", { j: "Cashier", i: x.id }))) return;
    selesai();
    return toast(`${rp(x.tot)} masuk, ${x.m}. Sudah tersimpan`);
  }
  const d = clone(S.kasir[hr] || { s: [] }),
    ns = SUSUL.length;
  d.s.push({ ...isi, stok: pk.log, o: oleh() });
  if (!(await save([["kasir", hr, d], ...pk.w], ""))) return;
  selesai();
  if (SUSUL.length > ns) return;
  if (pk.w.length) stokAuto(60000);
  if (gagal || pk.kurang.length)
    toast(
      `${rp(x.tot)} masuk, ${x.m}${gagal ? ". Sudah tersimpan" : ""}${pk.kurang.length ? `. Stok tercatat kurang ${pk.kurang.join(", ")}` : ""}`,
    );
}
/* Hanya untuk penjualan yang memang belum sampai. Kalau ternyata sudah tercatat, pakai Void */
const batalKT = (id) => {
  if (Object.values(S.kasir).some((y) => y.s?.some((z) => z.id === id)))
    toast("Penjualan ini sudah tersimpan. Pakai Void di daftar penjualan.");
  else toast("Penjualan yang belum tersimpan dibatalkan");
  KT = KT.filter((x) => x.id !== id);
  simpanKT();
  ktTampil();
};
async function kvoid(id, a) {
  const hr = Object.keys(S.kasir).find((h) => S.kasir[h].s?.some((x) => x.id === id)) || hariIsi(Date.now()),
    d = clone(S.kasir[hr] || { s: [] }),
    x = d.s.find((x) => x.id === id);
  if (dlg.open) dlg.close();
  if (!x || x.batal) return;
  const w = kembali({ stok: x.stok });
  Object.assign(x, a, { batal: Date.now() });
  if (!(await save([["kasir", hr, d], ...w], ""))) return;
  if (w.length) stokAuto(60000);
  toast(
    `Penjualan dibatalkan, stoknya dikembalikan${tutupStatus(hr).basi ? `. Closing ${tgl(tHari(hr))} perlu diulang` : ""}`,
  );
}

/* ----- Expenses ----- */
V.keluar = () => {
  const bln = hariIsi(Date.now()).slice(0, 7),
    b = KB && S.keluar[KB] ? KB : bln,
    L = (S.keluar[b]?.s || []).slice().sort((a, x) => x.t - a.t),
    sah = L.filter((x) => !x.batal);
  return (
    top(
      "Expenses",
      "Catat setiap uang keluar. Belanja barang sekaligus menambah stok.",
      pemilik && L.length ? `<button class="o" data-kelsimpan="${b}">Simpan ke Drive</button>` : "",
    ) +
    rutinKartu() +
    `<section><h2>New expense</h2><form id="fkel" style="margin-top:16px"><div class="f f3"><label>Amount (Rp)<input id="ke-n" type="number" inputmode="numeric" min="1" required></label><label>Category<select id="ke-k">${opt(
      BEBAN.map((x) => [x, x]),
      "",
    )}</select></label><label>Paid with<select id="ke-m">${opt(
      BAYAR.map((x) => [x, x]),
      "",
    )}</select></label><label>Date<input id="ke-t" type="date" required max="${hariIsi(Date.now())}" value="${hariIsi(Date.now())}"></label><label data-beli>Barang yang dibeli<select id="ke-b">${opt(
      [
        ["", "Tidak menambah stok"],
        ...papers().map((p) => ["papers/" + p.id, `${p.n} (lembar)`]),
        ...kat()
          .filter((k) => (k.tipe || "jadi") === "jadi")
          .map((k) => ["catalog/" + k.id, `${k.n} (${k.u || "buah"})`]),
      ],
      "",
    )}</select></label><label data-beli>Jumlah masuk stok<input id="ke-q" type="number" inputmode="numeric" min="0"></label><label class="w">Note<input id="ke-c" maxlength="160" placeholder="Misalnya: listrik Desember"></label><label class="w">Foto nota (boleh kosong)<input id="ke-f" type="file" accept="image/*"></label></div><div class="act" style="margin-top:14px"><button>Simpan expense</button></div></form></section>
 <section><div class="top" style="margin:0"><h2>${b === bln ? "This month" : "Earlier month"} <small>${sah.length} catatan, ${rp(sah.reduce((a, x) => a + x.n, 0))}</small></h2>${
   Object.keys(S.keluar).some((x) => x !== bln)
     ? `<label class="kh">Bulan<select id="kb-b">${opt(
         [...new Set([bln, ...Object.keys(S.keluar)])]
           .sort()
           .reverse()
           .map((x) => [
             x,
             new Date(tHari(x + "-01")).toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
           ]),
         b,
       )}</select></label>`
     : ""
 }</div>${
   L.map(
     (x) =>
       `<div class="wq rw${x.batal ? " vd" : ""}"><span><strong>${esc(x.k)}</strong><small>${tgl(x.t)}, ${esc(x.m)}${x.ct ? `, ${esc(x.ct)}` : ""}${x.st ? `, stok +${nf(x.st[2])} ${esc(x.st[3])}` : ""}${olehK(x)}${x.vo ? `, dibatalkan ${esc(x.vo)}` : ""}</small></span><span class="num">${x.batal ? "Void" : rp(x.n)}</span><span class="ta">${x.ft ? tombolNota(x) : ""}${x.batal ? "" : `<button class="o" data-evoid="${esc(x.id)}" data-b="${b}">Void</button>`}</span></div>`,
   ).join("") ||
   `<p style="padding:14px 0">${b === bln ? "Belum ada uang keluar bulan ini." : "Tidak ada uang keluar di bulan ini."}</p>`
 }</section>`
  );
};
const beliTampil = () =>
  document.querySelectorAll("[data-beli]").forEach((e) => (e.hidden = $("#ke-k").value !== "Stock purchase"));
async function simpanKeluar(foto) {
  const [y, m, h] = $("#ke-t").value.split("-").map(Number),
    t = new Date(y, m - 1, h, 12).getTime(),
    n = Math.round(+$("#ke-n").value),
    k = $("#ke-k").value,
    q = Math.floor(+$("#ke-q").value || 0),
    [kol, id] = k === "Stock purchase" ? $("#ke-b").value.split("/") : [];
  if (!(n > 0) || !(t > 0)) return;
  KEID ||= uid();
  if (semuaKeluar().some((x) => x.id === KEID)) {
    KEID = "";
    $("#fkel").reset();
    beliTampil();
    return toast("Expense tadi sudah tersimpan, tidak dicatat dua kali. Periksa daftarnya di bawah.");
  }
  const b = hariIsi(t).slice(0, 7),
    d = clone(S.keluar[b] || { s: [] }),
    x = {
      id: KEID,
      t,
      k,
      n,
      m: $("#ke-m").value,
      ct: $("#ke-c").value.trim(),
      w: Date.now(),
      o: oleh(),
      ...(foto ? { ft: { id: foto } } : {}),
    },
    w = [];
  if (kol && q > 0 && S[kol]?.[id]) {
    const o = clone(S[kol][id]),
      f = kol === "papers" ? "s" : "stok";
    o[f] = (+o[f] || 0) + q;
    x.st = [kol, id, q, o.n];
    w.push([kol, id, o]);
  }
  d.s.push(x);
  document.activeElement?.blur();
  const ns = SUSUL.length;
  if (!(await save([["keluar", b, d], ...w], ""))) return;
  KEID = "";
  $("#fkel")?.reset();
  if (SUSUL.length > ns) return;
  const pk = x.st ? penuhiPesanan(kol, id) : "";
  toast(`${rp(n)} keluar untuk ${k}${x.st ? `, stok ${x.st[3]} bertambah ${nf(q)}${pk}` : ""}`);
}
async function evoid(id, b) {
  const d = clone(S.keluar[b] || { s: [] }),
    x = d.s.find((x) => x.id === id);
  if (dlg.open) dlg.close();
  if (!x || x.batal) return;
  x.batal = Date.now();
  x.vo = oleh();
  const w = [];
  if (x.st && S[x.st[0]]?.[x.st[1]]) {
    const o = clone(S[x.st[0]][x.st[1]]),
      f = x.st[0] === "papers" ? "s" : "stok";
    o[f] = Math.max(0, (+o[f] || 0) - x.st[2]);
    w.push([x.st[0], x.st[1], o]);
  }
  /* Pembayaran rutin yang dibatalkan kembali ke jatuh tempo semula */
  const r = S.rutin[x.rt];
  if (r && r.t === tempoBerikut({ ...r, t: x.rd })) w.push(["rutin", x.rt, { ...clone(r), t: x.rd, kb: 0 }]);
  if (await save([["keluar", b, d], ...w], "")) toast("Expense dibatalkan");
}

/* ----- Bookkeeping: dihitung dari catatan, tidak ada angka yang diketik ulang ----- */
const JANGKA = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };
function rentang(j, t) {
  const d = new Date(t),
    y = d.getFullYear(),
    m = d.getMonth(),
    h = d.getDate();
  const [a, b] =
    j === "day"
      ? [new Date(y, m, h), new Date(y, m, h + 1)]
      : j === "week"
        ? [new Date(y, m, h - ((d.getDay() + 6) % 7)), new Date(y, m, h - ((d.getDay() + 6) % 7) + 7)]
        : j === "month"
          ? [new Date(y, m, 1), new Date(y, m + 1, 1)]
          : [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
  const nama =
    j === "day"
      ? a.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : j === "week"
        ? `${tgl(a)} sampai ${tgl(new Date(b - 1))}`
        : j === "month"
          ? a.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
          : String(y);
  return { a: a.getTime(), b: b.getTime(), nama };
}
/* Semua arus uang dalam satu daftar: masuk positif, keluar negatif */
function arus(a, b) {
  const L = [],
    di = (t) => t >= a && t < b;
  for (const d of Object.values(S.kasir))
    for (const x of d.s || [])
      if (!x.batal && di(x.t))
        L.push({
          t: x.t,
          n: x.tot,
          j: "Cashier",
          m: x.m,
          w: x.t,
          k: x.it.map((i) => `${nf(i.q)} ${i.u || "×"} ${i.n}`).join(", "),
        });
  for (const o of orders()) {
    for (const p of o.pays || [])
      if (p.n && di(p.t))
        L.push({ t: p.t, w: p.w, n: p.n, j: "Orders", m: caraBayar(p.m || o.metode), k: `${o.no}, ${o.c}` });
    for (const p of o.refund || [])
      if (di(p.t))
        L.push({
          t: p.t,
          w: p.w,
          n: -p.n,
          j: "Refund",
          m: caraBayar(p.m || "Transfer"),
          k: `${o.no}, ${o.c}`,
        });
  }
  for (const x of semuaKeluar())
    if (!x.batal && di(x.t))
      L.push({
        t: x.t,
        w: x.w,
        n: -x.n,
        j: x.k,
        m: x.m,
        k: x.ct || (x.st ? `${x.st[3]}, ${nf(x.st[2])}` : ""),
      });
  return L.sort((x, y) => x.t - y.t);
}
function rekap(j, t) {
  const r = rentang(j, t),
    L = arus(r.a, r.b),
    jml = (f) => L.filter(f).reduce((s, x) => s + x.n, 0),
    grup = (F, f) => {
      const m = {};
      for (const x of F) m[f(x)] = (m[f(x)] || 0) + x.n;
      return Object.entries(m).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    },
    di = (x) => x >= r.a && x < r.b,
    laku = {},
    tambah = (i) => {
      const k = i.n + "|" + (i.u || "");
      laku[k] = laku[k] || { n: i.n, u: i.u || "", q: 0, t: 0 };
      laku[k].q += i.q;
      laku[k].t += i.q * i.p;
    },
    pes = orders().filter((o) => !o.batal && di(o.made));
  let trx = 0;
  for (const d of Object.values(S.kasir))
    for (const x of d.s || [])
      if (!x.batal && di(x.t)) {
        trx++;
        x.it.forEach(tambah);
      }
  pes.forEach((o) => (o.items || []).forEach(tambah));
  const bagi = [];
  if (j !== "day")
    for (let x = new Date(r.a); x < r.b;) {
      const y =
          j === "year"
            ? new Date(x.getFullYear(), x.getMonth() + 1, 1)
            : new Date(x.getFullYear(), x.getMonth(), x.getDate() + 1),
        I = L.filter((z) => z.t >= x && z.t < y);
      if (I.length || j !== "month")
        bagi.push({
          n:
            j === "year"
              ? x.toLocaleDateString("id-ID", { month: "long" })
              : x.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" }),
          t: x.getTime(),
          i: I.filter((z) => z.n > 0).reduce((s, z) => s + z.n, 0),
          o: Math.abs(I.filter((z) => z.n < 0).reduce((s, z) => s + z.n, 0)),
        });
      x = y;
    }
  return {
    ...r,
    j,
    L,
    i: jml((x) => x.n > 0),
    o: Math.abs(jml((x) => x.n < 0)),
    net: jml(() => true),
    src: grup(
      L.filter((x) => x.n > 0),
      (x) => x.j,
    ),
    met: grup(
      L.filter((x) => x.n > 0),
      (x) => x.m,
    ),
    kel: grup(
      L.filter((x) => x.n < 0),
      (x) => x.j,
    ),
    trx,
    pes: pes.length,
    npes: pes.reduce((s, o) => s + o.total, 0),
    laku: Object.values(laku)
      .sort((a, b) => b.t - a.t)
      .slice(0, 5),
    bagi,
    piutang: orders().reduce((s, o) => s + left(o), 0),
    tipis: perluStok().map((x) => `${x.n}, sisa ${nf(x.s)} ${x.u}${x.b ? `, minimum ${nf(x.b)}` : ""}`),
    tutup: tutupRekap(r),
    opname: Object.values(S.opname)
      .flatMap((d) => d.s || [])
      .filter((x) => di(x.t)),
  };
}
/* ----- Daily closing: uang di laci dibandingkan dengan catatan. Setiap closing disimpan, yang terakhir yang berlaku ----- */
const tHari = (h) => {
  const [y, m, d] = h.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};
const tutupAkhir = (h) => (S.tutup[h]?.s || []).at(-1),
  /* amb: uang yang sudah diambil sebelum hitungan terakhir. setor: yang diambil saat hitungan terakhir */
  ambilHari = (x) => (x?.amb || 0) + (x?.setor || 0);
function laci(h) {
  const r = rentang("day", tHari(h)),
    L = arus(r.a, r.b),
    jml = (f) => L.filter(f).reduce((s, x) => s + x.n, 0),
    lalu = Object.keys(S.tutup)
      .filter((x) => x < h && tutupAkhir(x))
      .sort()
      .at(-1),
    p = lalu && tutupAkhir(lalu),
    x = tutupAkhir(h),
    /* Uang tunai sejak closing terakhir sampai pagi ini: hari yang tidak closing, dan transaksi sesudah closing di hari itu */
    Z = p
      ? arus(rentang("day", tHari(lalu)).a, r.a).filter(
          (z) => z.m === "Cash" && (hariIsi(z.t) > lalu || (z.w > p.t && hariIsi(z.w) === lalu)),
        )
      : [],
    sela = Z.reduce((s, z) => s + z.n, 0);
  return {
    /* Angka pagi yang diketik sendiri dipertahankan. Selain itu selalu mengikuti closing sebelumnya */
    awal: x && (x.man || !p) ? x.awal : p ? p.hit - (p.setor || 0) + sela : 0,
    sela,
    selaHari: [...new Set(Z.map((z) => hariIsi(z.t)))].filter((z) => z > lalu),
    lalu,
    masuk: jml((x) => x.m === "Cash" && x.n > 0),
    keluar: Math.abs(jml((x) => x.m === "Cash" && x.n < 0)),
    transfer: jml((x) => x.m === "Transfer" && x.n > 0),
    qris: jml((x) => x.m === "QRIS" && x.n > 0),
    tanya: jml((x) => x.m === "Not recorded"),
    ada: L.length > 0,
  };
}
/* basi: transaksi tunai hari itu berubah setelah closing */
const tutupStatus = (h) => {
  const x = tutupAkhir(h),
    l = laci(h);
  return { x, ada: l.ada, basi: !!x && l.awal + l.masuk - l.keluar - (x.amb || 0) !== x.exp };
};
function tutupRekap(r) {
  const H = new Set();
  for (const x of arus(r.a, r.b)) H.add(hariIsi(x.t));
  for (const h of Object.keys(S.tutup)) if (tutupAkhir(h) && tHari(h) >= r.a && tHari(h) < r.b) H.add(h);
  const Z = [...H].sort().map((h) => ({ h, ...tutupStatus(h) }));
  return {
    hari: Z.length,
    sudah: Z.filter((x) => x.x && !x.basi).length,
    belum: Z.filter((x) => !x.x || x.basi).map((x) => x.h),
    beda: Z.filter((x) => x.x && !x.basi && x.x.hit !== x.x.exp).map((x) => ({
      h: x.h,
      n: x.x.hit - x.x.exp,
      ct: x.x.ct || "",
    })),
    setor: Z.reduce((s, x) => s + ambilHari(x.x), 0),
    akhir: Z.at(-1),
  };
}
const beda = (n) => (n ? `${n < 0 ? "kurang" : "lebih"} ${rp(Math.abs(n))}` : "cocok");
const teksTutup = (r) => {
  const c = r.tutup;
  if (!c.hari) return "";
  const B = [];
  if (r.j !== "day") B.push(`${c.sudah} dari ${c.hari} hari sudah closing`);
  else if (!c.akhir.x) B.push("Belum dilakukan");
  else if (c.akhir.basi) B.push("Perlu diulang, ada transaksi tunai setelah closing");
  else
    B.push(
      `Kas ${beda(c.akhir.x.hit - c.akhir.x.exp)}, ${rp(c.akhir.x.hit)} di laci${c.akhir.x.ct ? `. Penyebab: ${c.akhir.x.ct}` : ""}`,
    );
  if (r.j !== "day")
    for (const x of c.beda) B.push(`- ${tgl(tHari(x.h))}: kas ${beda(x.n)}${x.ct ? `, ${x.ct}` : ""}`);
  if (c.setor) B.push(`Cash deposit: ${rp(c.setor)}`);
  if (r.j === "day" && c.setor && !c.akhir.basi)
    B.push(`Sisa di laci: ${rp(c.akhir.x.hit - (c.akhir.x.setor || 0))}`);
  return `\n\n*Daily closing*\n${B.join("\n")}`;
};
const teksOpname = (r) => {
  if (!r.opname.length) return "";
  const D = r.opname.flatMap((x) => x.b.filter((y) => y.hit !== y.sys));
  return `\n\n*Stock count*\n${r.opname.reduce((s, x) => s + x.b.length, 0)} barang dihitung, ${D.length ? `${D.length} selisih` : "semua cocok"}${D.slice(
    0,
    10,
  )
    .map((y) => `\n- ${y.n}: ${y.hit < y.sys ? "kurang" : "lebih"} ${nf(Math.abs(y.hit - y.sys))} ${y.u}`)
    .join("")}`;
};
const teksRekap = (r) => {
  const d = (L) => L.map(([a, b]) => `- ${a}: ${rp(Math.abs(b))}`).join("\n");
  return `*${JANGKA[r.j]} report ${nama()}*\n${r.nama}\n\n*Cash in: ${rp(r.i)}*${r.src.length ? "\n" + d(r.src) : ""}${r.met.length ? `\n\nPayment method\n${d(r.met)}` : ""}\n\n*Cash out: ${rp(r.o)}*${r.kel.length ? "\n" + d(r.kel) : ""}\n\n*Net cash: ${r.net < 0 ? "−" : ""}${rp(Math.abs(r.net))}*${teksTutup(r)}${teksOpname(r)}\n\nCashier: ${r.trx} transaksi\nNew orders: ${r.pes}, senilai ${rp(r.npes)}\nReceivables saat ini: ${rp(r.piutang)}${r.laku.length ? `\n\nTop products\n${r.laku.map((x) => `- ${x.n}: ${nf(x.q)} ${x.u}, ${rp(x.t)}`).join("\n")}` : ""}${
    r.tipis.length
      ? `\n\nLow stock\n${r.tipis
          .slice(0, 8)
          .map((x) => "- " + x)
          .join("\n")}`
      : ""
  }`;
};
V.buku = () => {
  const r = rekap(BK.j, BK.t),
    baris = (L, k) =>
      L.map(
        ([a, b]) => `<div class="bb"><span>${esc(a)}</span><span class="num">${rp(Math.abs(b))}</span></div>`,
      ).join("") || `<p class="ksg">${k}</p>`,
    kini = r.b > Date.now();
  return (
    top(
      "Bookkeeping",
      "Dihitung sendiri dari Cashier, Orders, dan Expenses.",
      `<button data-kbos>Kirim ke PCL</button><button class="o" data-bunduh>Unduh untuk Excel</button>${pemilik && BK.j === "month" && r.L.length ? `<button class="o" data-bulsimpan="${hariIsi(r.a).slice(0, 7)}">Simpan ke Drive</button>` : ""}`,
    ) +
    `<div class="bkh"><div class="tabs">${Object.entries(JANGKA)
      .map(([k, n]) => `<button data-bj="${k}" aria-pressed="${BK.j === k}">${n}</button>`)
      .join(
        "",
      )}</div><div class="bkt"><button class="o" data-bg="-1" aria-label="Sebelumnya">‹</button><strong aria-live="polite">${esc(r.nama)}</strong><button class="o" data-bg="1" aria-label="Berikutnya" ${kini ? "disabled" : ""}>›</button></div></div>
 <div class="ang a3"><div><span>Cash in</span><b class="num">${rp(r.i)}</b><small>${r.L.filter((x) => x.n > 0).length} penerimaan</small></div><div><span>Cash out</span><b class="num">${rp(r.o)}</b><small>${r.L.filter((x) => x.n < 0).length} pengeluaran</small></div><div><span>Net cash</span><b class="num ${r.net < 0 ? "bad" : ""}">${r.net < 0 ? "−" : ""}${rp(Math.abs(r.net))}</b><small>Selisih uang, belum tentu laba</small></div></div>
 ${tutupKartu(r)}
 <div class="bk3"><section><h2>Cash in by source</h2>${baris(r.src, "Belum ada uang masuk.")}</section><section><h2>Payment method</h2>${baris(r.met, "Belum ada uang masuk.")}</section><section><h2>Cash out by category</h2>${baris(r.kel, "Belum ada uang keluar.")}</section></div>
 ${
   r.bagi.length
     ? `<section><h2>${BK.j === "year" ? "By month" : "By day"}</h2><table class="stack"><thead><tr><th>Period</th><th class="ka">Cash in</th><th class="ka">Cash out</th><th class="ka">Net cash</th></tr></thead><tbody>${r.bagi.map((x) => `<tr><td data-l="Period"><button class="tx" data-bke="${x.t}">${esc(x.n)}</button></td><td data-l="Cash in" class="ka num">${rp(x.i)}</td><td data-l="Cash out" class="ka num">${rp(x.o)}</td><td data-l="Net cash" class="ka num">${x.i < x.o ? "−" : ""}${rp(Math.abs(x.i - x.o))}</td></tr>`).join("")}</tbody></table></section>`
     : ""
 }
 ${batalKartu(r)}
 <section><h2>Top products</h2>${r.laku.map((x) => `<div class="bb"><span>${esc(x.n)}<small> ${nf(x.q)} ${esc(x.u)}</small></span><span class="num">${rp(x.t)}</span></div>`).join("") || '<p class="ksg">Belum ada barang terjual.</p>'}</section>
 ${BK.j === "day" ? `<section><h2>Transactions</h2>${r.L.map((x) => `<div class="bb"><span>${esc(x.j)}<small> ${esc([x.k, x.m].filter(Boolean).join(", "))}</small></span><span class="num">${x.n < 0 ? "−" : ""}${rp(Math.abs(x.n))}</span></div>`).join("") || '<p class="ksg">Belum ada transaksi.</p>'}</section>` : ""}
 ${set("PCL WhatsApp", "Dipakai tombol Kirim ke PCL. Pesannya tetap Anda yang mengirim.", `<div class="f"><label>Nomor WhatsApp PCL<input id="g-bos" data-c="bos" inputmode="tel" maxlength="20" placeholder="08…" value="${esc(cfg().bos || "")}"></label></div>`)}`
  );
};
function bukuCsv() {
  const r = rekap(BK.j, BK.t),
    B = [
      [`${JANGKA[r.j]} report ${nama()}`, r.nama],
      ["Cash in", r.i],
      ["Cash out", r.o],
      ["Net cash", r.net],
      [],
      ["Daily closing", "Opening cash", "Expected", "Counted", "Difference", "Cash deposit", "Note"],
      ...Object.keys(S.tutup)
        .filter((h) => tHari(h) >= r.a && tHari(h) < r.b && tutupAkhir(h))
        .sort()
        .map((h) => {
          const x = tutupAkhir(h);
          return [h, x.awal, x.exp, x.hit, x.hit - x.exp, x.setor || 0, x.ct];
        }),
      [],
      ["Date", "Time", "Type", "Detail", "Payment", "Cash in", "Cash out"],
      ...r.L.map((x) => [
        hariIsi(x.t),
        x.j === "Cashier" ? jam(x.t) : "",
        x.j,
        x.k,
        x.m,
        x.n > 0 ? x.n : "",
        x.n < 0 ? -x.n : "",
      ]),
      [],
      ["Top products", "Qty", "Unit", "Sales"],
      ...r.laku.map((x) => [x.n, x.q, x.u, x.t]),
    ];
  return [
    "\ufeff" + B.map((b) => b.map(sel).join(";")).join("\r\n"),
    `Bookkeeping ${JANGKA[r.j]} ${hariIsi(r.a)}.csv`,
  ];
}

/* ----- Tombol dan isian ----- */
let KTR = "";
function tambahKS(id) {
  const k = S.catalog[id];
  KTR = id;
  KS.q[id] = KS.q[id] ? KS.q[id] + stp(k) : mn(k);
  kstruk();
}
/* Kasir dari keyboard. Tidak aktif saat dialog terbuka atau saat mengisi kolom lain */
document.addEventListener("keydown", (e) => {
  if (!ready || !izin || view() !== "kasir" || dlg.open || $("#app").hidden || e.isComposing) return;
  const q = $("#kc"),
    di = document.activeElement === q,
    isian = !di && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName),
    n = e.altKey && !e.ctrlKey && !e.metaKey ? /^(?:Digit|Numpad)([123])$/.exec(e.code)?.[1] : 0;
  if (n) {
    e.preventDefault();
    if (!e.repeat) kbayar(BAYAR[n - 1]);
    return;
  }
  if (!q || isian || e.altKey || e.ctrlKey || e.metaKey) return;
  if (di && KC && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    KPL = Math.max(0, KPL + (e.key === "ArrowDown" ? 1 : -1));
    return kisi();
  }
  if (di && e.key === "Enter") {
    e.preventDefault();
    const c = KC.trim().toLowerCase(),
      k = c && cariKasir(c)[KPL];
    if (!c) return;
    if (!k) return toast("Barang tidak ditemukan. Periksa nama atau kodenya.");
    q.value = KC = "";
    KPL = 0;
    kisi();
    return tambahKS(k.id);
  }
  if (di && e.key === "Escape") {
    q.value = KC = "";
    KPL = 0;
    return kisi();
  }
  if (!KC && /^[+=-]$/.test(e.key)) {
    e.preventDefault();
    if (!KS.q[KTR]) return;
    if (e.key !== "-") return tambahKS(KTR);
    const k = S.catalog[KTR],
      j = KS.q[KTR] - stp(k);
    if (j < mn(k)) {
      delete KS.q[KTR];
      delete KS.hp[KTR];
    } else KS.q[KTR] = j;
    return kstruk();
  }
  /* Mengetik di mana saja langsung mencari barang. Spasi tetap menekan tombol yang sedang dipilih */
  if (!di && e.key.length === 1 && e.key !== " ") q.focus();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button");
  if (!b) return;
  const d = b.dataset;
  if (d.kt2) {
    tambahKS(d.kt2);
  }
  if (d.khps) {
    delete KS.q[d.khps];
    delete KS.hp[d.khps];
    kstruk();
  }
  if (d.klh) {
    KS.l.splice(+d.klh, 1);
    kstruk();
  }
  if ("kkosong" in d) {
    KS = kosongKS();
    kstruk();
  }
  if ("klain" in d)
    show(
      `<form id="flain"><h2 id="dT">Barang atau jasa lain</h2><div class="f"><label class="w">Nama<input id="la-n" required maxlength="60" placeholder="Misalnya: fotokopi"></label><label>Price (Rp)<input id="la-p" type="number" inputmode="numeric" min="1" required></label><label>Qty<input id="la-q" type="number" inputmode="numeric" min="1" required value="1"></label></div><div class="act"><button>Tambahkan</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
    );
  if (d.kbayar) kbayar(d.kbayar);
  if (d.ktb) aman(() => batalKT(d.ktb), b, ["kasir"]);
  if (d.kvoid || d.evoid) {
    const kas = !!d.kvoid,
      x = (kas ? Object.values(S.kasir) : [S.keluar[d.b] || {}])
        .flatMap((y) => y.s || [])
        .find((y) => y.id === (d.kvoid || d.evoid)),
      ini = x
        ? kas
          ? `${x.it.map((i) => `${nf(i.q)} ${i.u || "×"} ${i.n}`).join(", ")}, ${rp(x.tot)}`
          : `${x.k}${x.ct ? `, ${x.ct}` : ""}, ${rp(x.n)}`
        : "";
    show(
      `<h2 id="dT">Batalkan catatan ini?</h2><p style="margin:10px 0"><strong>${esc(ini)}</strong></p><p style="margin:10px 0">Catatannya tetap tersimpan dengan tanda Void dan tidak dihitung di Bookkeeping.${kas ? " Stoknya dikembalikan. Pakai ini hanya kalau penjualannya salah catat atau barangnya kembali." : " Stok yang masuk lewat catatan ini dikurangi lagi."}</p>${kas ? pilihAlasan() : ""}<div class="act"><button ${kas ? `data-kvoidya="${esc(d.kvoid)}"` : `data-evoidya="${esc(d.evoid)}" data-b="${esc(d.b)}"`}>Void</button><button class="o" data-x>Tutup</button></div>`,
    );
  }
  if (d.kvoidya) {
    const a = bacaAlasan();
    if (a) aman(() => kvoid(d.kvoidya, a), b, ["catalog", "papers", "kasir"]);
  }
  if (d.evoidya) aman(() => evoid(d.evoidya, d.b), b, ["catalog", "papers", "keluar", "orders", "rutin"]);
  if (d.bj) {
    BK.j = d.bj;
    draw();
  }
  if (d.bg) {
    const r = rentang(BK.j, BK.t);
    BK.t = +d.bg < 0 ? r.a - 1 : Math.min(r.b, Date.now());
    draw();
  }
  if (d.bke) {
    BK = { j: BK.j === "year" ? "month" : "day", t: +d.bke };
    draw();
    scrollTo(0, 0);
  }
  if ("kbos" in d) {
    const r = rekap(BK.j, BK.t);
    pesDlg(
      `${JANGKA[r.j]} report`,
      teksRekap(r),
      cfg().bos,
      "",
      "",
      cfg().bos ? "" : "Isi nomor PCL di bagian bawah halaman Bookkeeping supaya bisa langsung dikirim.",
    );
  }
  if ("bunduh" in d) unduh("buku");
});
document.addEventListener("input", (e) => {
  const t = e.target,
    d = t.dataset,
    n = Math.max(0, Math.floor(+t.value || 0));
  if (t.id === "kc") {
    KC = t.value;
    KPL = 0;
    kisi();
  }
  if (d.kq) KS.q[d.kq] = n;
  if (d.kp) KS.hp[d.kp] = n;
  if (d.kl) KS.l[+d.kl].q = n;
  if (d.klp) KS.l[+d.klp].p = n;
  if (t.id === "kut") KS.ut = t.value;
  if (t.id === "kct") KS.ct = t.value;
  if (t.id === "knm") KS.nm = t.value;
  if (d.kq || d.kp || d.kl || d.klp || t.id === "kut") ktotal();
});
document.addEventListener("change", (e) => {
  const { id, value } = e.target;
  if (id === "kh" || id === "kb-b") {
    if (id === "kh") KH = value;
    else KB = value;
    draw();
    $("#" + id)?.focus();
  }
  if (id === "ke-k") beliTampil();
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "flain") {
    KS.l.push({
      n: $("#la-n").value.trim(),
      u: "",
      p: Math.round(+$("#la-p").value),
      q: Math.floor(+$("#la-q").value),
    });
    dlg.close();
    kstruk();
  }
  if (e.target.id === "fkel") kirimKeluar(e.submitter, ["catalog", "papers", "keluar", "orders"]);
});
