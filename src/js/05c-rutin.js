/* ----- Pembayaran rutin di Expenses: jadwal, lalu satu tombol yang mencatat pengeluaran dan memajukan jatuh tempo ----- */
const rutinKartu = () => {
  const L = rutin();
  return `<section><h2>Scheduled payments${L.length ? ` <small>${L.length} jadwal</small>` : ""}</h2>${
    L.map((r) => {
      const n = gap(r.t);
      return `<div class="wq rw"><span><strong>${esc(r.n)}</strong><small${n > 0 ? ' class="bad"' : ""}>${ULANG[r.u]}, ${tgl(r.t)}, ${kapanBayar(r)}</small></span><span class="num">${rp(r.j)}</span><span class="ta"><button${n >= -(r.g ?? 3) ? "" : ' class="o"'} data-rtb="${esc(r.id)}">Catat bayar</button><button class="o" data-rtu="${esc(r.id)}">Ubah</button></span></div>`;
    }).join("") ||
    '<p class="ksg">Belum ada jadwal. Tambahkan sewa, gaji, atau listrik supaya diingatkan sebelum jatuh tempo.</p>'
  }<p style="margin-top:14px"><button class="o" data-rtu="">Tambah jadwal</button></p></section>`;
};
const pilihBayar = (id, v) =>
  `<select id="${id}">${opt(
    BAYAR.map((x) => [x, x]),
    v,
  )}</select>`;
function formRutin(id) {
  const r = S.rutin[id] || { k: "Rent", m: "Transfer", u: "bulan", g: 3, t: day(0) };
  show(
    `<form id="frut" data-id="${esc(id)}"><h2 id="dT">Jadwal pembayaran</h2><p style="margin:4px 0 12px">Jumlahnya boleh perkiraan. Saat membayar, isi jumlah yang sebenarnya. Jangan menulis nomor rekening di sini.</p><div class="f"><label class="w">Nama pembayaran<input id="rt-n" maxlength="60" required placeholder="Misalnya: sewa ruko" value="${esc(r.n || "")}"></label><label>Jumlah (Rp)<input id="rt-j" type="number" inputmode="numeric" min="1" required value="${r.j || ""}"></label><label>Jatuh tempo berikutnya<input id="rt-t" type="date" required value="${hariIsi(r.t)}"></label><label>Berulang<select id="rt-u">${opt(Object.entries(ULANG), r.u)}</select></label><label>Ingatkan sebelumnya<select id="rt-g">${opt(
      [
        ["0", "Hari yang sama"],
        ["1", "1 hari sebelumnya"],
        ["3", "3 hari sebelumnya"],
        ["7", "7 hari sebelumnya"],
        ["14", "14 hari sebelumnya"],
      ],
      String(r.g ?? 3),
    )}</select></label><label>Category<select id="rt-k">${opt(
      BEBAN.map((x) => [x, x]),
      r.k,
    )}</select></label><label>Paid with${pilihBayar("rt-m", r.m)}</label></div><div class="act"><button>Simpan jadwal</button>${id ? `<button type="button" class="o" data-rth="${esc(id)}">Hapus jadwal</button>` : ""}<button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
}
function formBayarRutin(id) {
  const r = S.rutin[id];
  if (!r?.t) return;
  show(
    `<form id="frby" data-id="${esc(id)}" data-t="${r.t}"><h2 id="dT">Catat bayar ${esc(r.n)}</h2><p style="margin:4px 0 12px">Bayar dulu dari bank atau tunai. Tombol ini hanya mencatat.</p><div class="f"><label>Jumlah yang dibayar (Rp)<input id="rb-j" type="number" inputmode="numeric" min="1" required value="${r.j}"></label><label>Paid with${pilihBayar("rb-m", r.m)}</label><label>Date<input id="rb-t" type="date" required max="${hariIsi(Date.now())}" value="${hariIsi(Date.now())}"></label></div><div class="act"><button>Sudah dibayar</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
}
function simpanRutin(id) {
  const t = tHari($("#rt-t").value),
    a = S.rutin[id],
    d = {
      ...(a ? clone(a) : {}),
      n: $("#rt-n").value.trim(),
      j: Math.round(+$("#rt-j").value),
      k: $("#rt-k").value,
      m: $("#rt-m").value,
      u: $("#rt-u").value,
      g: +$("#rt-g").value,
      t,
      h: a?.t === t && a.h ? a.h : new Date(t).getDate(),
    };
  if (!d.n || !(d.j > 0) || !(t > 0)) return;
  dlg.close();
  save([["rutin", id || uid(), d]], `Jadwal ${d.n} disimpan`);
}
/* Dua orang yang menekan bersamaan tidak boleh mencatat dua kali, jadi jatuh temponya dicocokkan lagi */
async function bayarRutin(id, tempo) {
  const r = S.rutin[id],
    n = Math.round(+$("#rb-j").value),
    t = tHari($("#rb-t").value),
    m = $("#rb-m").value;
  if (!(n > 0) || !(t > 0)) return;
  dlg.close();
  if (r?.t !== tempo) return toast("Pembayaran ini baru saja dicatat orang lain.");
  const b = hariIsi(t).slice(0, 7),
    d = clone(S.keluar[b] || { s: [] }),
    lanjut = tempoBerikut(r);
  d.s.push({ id: uid(), t, k: r.k, n, m, ct: r.n, rt: id, rd: r.t, w: Date.now(), o: oleh() });
  const ok = await save(
    [
      ["keluar", b, d],
      ["rutin", id, { ...clone(r), t: lanjut }],
    ],
    "",
  );
  if (ok) toast(`${rp(n)} keluar untuk ${r.n}${lanjut ? `. Jatuh tempo berikutnya ${tgl(lanjut)}` : ""}`);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button"),
    d = b?.dataset;
  if (!d) return;
  if ("rtu" in d) formRutin(d.rtu);
  if (d.rtb) formBayarRutin(d.rtb);
  if (d.rth)
    aman(
      () => {
        const n = S.rutin[d.rth]?.n;
        dlg.close();
        if (n) save([["rutin", d.rth, null]], `Jadwal ${n} dihapus`);
      },
      b,
      ["rutin"],
    );
});
document.addEventListener("submit", (e) => {
  const { id, dataset: d } = e.target;
  if (id !== "frut" && id !== "frby") return;
  e.preventDefault();
  if (id === "frut") aman(() => simpanRutin(d.id), e.submitter, ["rutin"]);
  else aman(() => bayarRutin(d.id, +d.t), e.submitter, ["rutin", "keluar"]);
});
