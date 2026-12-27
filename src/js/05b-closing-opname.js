/* ===== Layar Daily closing dan Stock count ===== */
const tutupKartu = (r) => {
  const c = r.tutup;
  if (r.j !== "day")
    return c.hari
      ? `<section class="tk"><h2>Daily closing <small>${c.sudah} dari ${c.hari} hari</small></h2>${
          [
            ...c.belum.map((h) => [h, "Belum closing", 1]),
            ...c.beda.map((x) => [x.h, `Kas ${beda(x.n)}${x.ct ? `, ${x.ct}` : ""}`, 1]),
          ]
            .sort()
            .map(
              ([h, t]) =>
                `<div class="bb"><span>${tgl(tHari(h))}<small> ${esc(t)}</small></span><button class="o" data-tutup2="${h}">Buka</button></div>`,
            )
            .join("") || '<p class="ksg">Semua hari sudah closing dan kasnya cocok.</p>'
        }</section>`
      : "";
  const h = hariIsi(r.a),
    { x, basi, ada } = tutupStatus(h);
  if (!ada && !x) return "";
  return `<section class="tk"><h2>Daily closing</h2><div class="bb"><span>${
    !x
      ? "Belum closing. Hitung uang di laci sebelum mengirim laporan."
      : basi
        ? '<span class="bad">Ada transaksi tunai yang berubah setelah closing. Ulangi supaya angkanya benar.</span>'
        : `<span class="${x.hit === x.exp ? "" : "bad"}">Kas ${beda(x.hit - x.exp)}</span><small> ${rp(x.hit)} dihitung ${jam(x.t)}${ambilHari(x) ? `, diambil ${rp(ambilHari(x))}` : ""}${x.ct ? `, ${esc(x.ct)}` : ""}${x.o ? `, oleh ${esc(x.o)}` : ""}</small>`
  }</span><button ${x && !basi ? 'class="o" ' : ""}data-tutup2="${h}">${x ? "Ulangi closing" : "Closing sekarang"}</button></div></section>`;
};
function formTutup(h, isi = {}) {
  /* Hari ini: uang dihitung lagi, jadi yang sudah diambil tadi dikurangkan. Hari lalu: hitungan lamanya dipakai lagi */
  const l = laci(h),
    x = tutupAkhir(h),
    kini = h === hariIsi(Date.now());
  if (x && !kini) isi = { hit: x.hit, setor: x.setor || "", amb: x.amb || 0, ct: x.ct, ...isi };
  const amb = isi.amb ?? (x ? ambilHari(x) : 0),
    a = isi.awal ?? l.awal,
    awal = `<label class="tu1">Uang kembalian di laci tadi pagi (Rp)<input id="tu-a" type="number" inputmode="numeric"${a < 0 ? "" : ' min="0"'} required value="${a}"></label>${l.lalu ? `<small>Sisa laci dari closing ${tgl(tHari(l.lalu))}</small>` : ""}`;
  show(
    `<form id="ftut" data-h="${h}" data-m="${l.masuk}" data-k="${l.keluar}"><h2 id="dT">Daily closing</h2><p style="margin:4px 0 16px">${new Date(tHari(h)).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
 ${l.sela ? `<p class="tu3">${l.selaHari.length ? `${l.selaHari.length} hari sebelumnya belum closing.` : "Ada transaksi tunai setelah closing terakhir."} Uang tunainya, ${l.sela < 0 ? "−" : ""}${rp(Math.abs(l.sela))}, ikut dihitung di sini.</p>` : ""}${l.lalu ? "" : awal}
 ${amb || (x && ambilHari(x)) ? `<label class="tu1">Uang yang sudah diambil dari laci sebelum hitungan ini (Rp)<input id="tu-d" type="number" inputmode="numeric" min="0" value="${amb}"></label>` : ""}
 <label class="tu1">Hitung semua uang tunai di laci. Ada berapa? (Rp)<input id="tu-h" type="number" inputmode="numeric" min="0" required value="${isi.hit ?? ""}"></label><p class="tot" id="tu-b" role="status"></p>
 <label id="tu-cl">Penyebab selisih<input id="tu-c" maxlength="160" value="${esc(isi.ct || "")}"></label>
 <label class="tu1">Uang yang Anda ambil dari laci sekarang (Rp), boleh kosong<input id="tu-s" type="number" inputmode="numeric" min="0" value="${isi.setor ?? ""}"></label>
 <details class="tu2"><summary>Lihat hitungannya</summary>${l.lalu ? awal : ""}
 <div class="bb"><span>Uang tunai masuk</span><span class="num">${rp(l.masuk)}</span></div><div class="bb"><span>Uang tunai keluar</span><span class="num">−${rp(l.keluar)}</span></div><div class="bb"><strong>Seharusnya di laci</strong><strong class="num" id="tu-e"></strong></div>
 <small>Transfer ${rp(l.transfer)} dan QRIS ${rp(l.qris)} tidak masuk laci. Cocokkan dengan mutasi.${l.tanya ? ` Ada ${rp(l.tanya)} yang cara bayarnya tidak tercatat dan tidak dihitung di laci.` : ""}</small></details>
 <div class="act"><button>Simpan closing</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
  tutupHitung();
  $(isi.hit == null ? "#tu-h" : "#tu-b")?.focus?.();
}
function tutupHitung() {
  const f = $("#ftut");
  if (!f) return;
  const e =
      Math.round(+$("#tu-a").value || 0) + +f.dataset.m - +f.dataset.k - Math.round(+$("#tu-d")?.value || 0),
    ada = $("#tu-h").value !== "",
    b = Math.round(+$("#tu-h").value || 0) - e;
  $("#tu-e").textContent = `${e < 0 ? "−" : ""}${rp(Math.abs(e))}`;
  $("#tu-b").textContent = !ada ? "" : b ? `Kas ${beda(b)}` : "Kas cocok";
  $("#tu-b").classList.toggle("bad", ada && !!b);
  $("#tu-cl").hidden = !ada || !b;
  $("#tu-c").required = ada && !!b;
}
async function simpanTutup(h) {
  const f = $("#ftut"),
    isi = {
      awal: Math.round(+$("#tu-a").value || 0),
      hit: Math.round(+$("#tu-h").value || 0),
      setor: Math.round(+$("#tu-s").value || 0),
      amb: Math.round(+$("#tu-d")?.value || 0),
      ct: $("#tu-c").value.trim(),
    },
    l = laci(h);
  if (l.masuk !== +f.dataset.m || l.keluar !== +f.dataset.k) {
    formTutup(h, isi);
    toast("Ada transaksi baru saat Anda menghitung. Angkanya sudah diperbarui, periksa lagi.");
    return;
  }
  if (isi.setor > isi.hit) {
    toast("Setoran lebih besar dari uang yang dihitung.");
    return;
  }
  const exp = isi.awal + l.masuk - l.keluar - isi.amb,
    d = clone(S.tutup[h] || { s: [] });
  if (isi.hit === exp) isi.ct = "";
  if (!isi.amb) delete isi.amb;
  d.s = [...d.s, { t: Date.now(), ...isi, exp, o: oleh(), ...(isi.awal === l.awal ? {} : { man: 1 }) }].slice(
    -20,
  );
  if (!(await save([["tutup", h, d]], ""))) return;
  dlg.close();
  toast(`Closing tersimpan. Kas ${beda(isi.hit - exp)}`);
}

/* ----- Stock count ----- */
let OP = {};
const opBarang = () => [
  ...papers().map((p) => ({
    k: "papers/" + p.id,
    kol: "papers",
    id: p.id,
    n: p.n,
    u: "lembar",
    sys: Math.round(+p.s || 0),
  })),
  ...kat()
    .filter((k) => (k.tipe || "jadi") === "jadi")
    .map((k) => ({ k: "catalog/" + k.id, kol: "catalog", id: k.id, n: k.n, u: k.u || "buah", sys: sisa(k) })),
];
function formOpname() {
  const L = opBarang();
  show(
    `<form id="fopn"><h2 id="dT">Stock count</h2><p style="margin:4px 0 12px">Hitung barang di rak, lalu isi yang dihitung saja. Yang kosong tidak berubah.</p><div class="oph"><span>Barang</span><span>Tercatat</span><span>Dihitung</span></div>${L.map(
      (x) =>
        `<label class="opb"><span>${esc(x.n)}<small id="os-${esc(x.kol + "-" + x.id)}"></small></span><span class="num">${nf(x.sys)} ${esc(x.u)}</span><input type="number" inputmode="numeric" min="0" data-op="${esc(x.k)}" data-sys="${x.sys}" value="${OP[x.k] ?? ""}" aria-label="Jumlah ${esc(x.n)} di rak, dalam ${esc(x.u)}"></label>`,
    ).join(
      "",
    )}<label style="display:block;margin-top:14px">Catatan (boleh kosong)<input id="op-c" maxlength="160" placeholder="Misalnya: 2 rim rusak kena air"></label><p class="tot" id="op-r" role="status"></p><div class="act"><button>Simpan stock count</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
  opHitung();
}
function opHitung() {
  let n = 0,
    s = 0;
  document.querySelectorAll("[data-op]").forEach((e) => {
    const isi = e.value !== "",
      b = Math.floor(+e.value || 0) - +e.dataset.sys,
      k = document.getElementById("os-" + e.dataset.op.replace("/", "-"));
    if (isi) n++;
    if (isi && b) s++;
    k.textContent = !isi ? "" : b ? ` ${b < 0 ? "kurang" : "lebih"} ${nf(Math.abs(b))}` : " cocok";
    k.className = isi && b ? "bad" : "";
  });
  $("#op-r").textContent = n ? `${n} barang dihitung, ${s ? `${s} selisih` : "semua cocok"}` : "";
}
async function simpanOpname() {
  const E = [...document.querySelectorAll("[data-op]")].filter((e) => e.value !== ""),
    L = Object.fromEntries(opBarang().map((x) => [x.k, x]));
  if (!E.length) return toast("Isi jumlah minimal satu barang.");
  const ubah = E.filter((e) => L[e.dataset.op]?.sys !== +e.dataset.sys);
  if (ubah.length) {
    const nama = ubah.map((e) => L[e.dataset.op]?.n || "Barang yang dihapus");
    for (const e of ubah) delete OP[e.dataset.op];
    formOpname();
    toast(`Stok ${nama.join(", ")} berubah saat Anda menghitung. Hitung lagi barang itu.`);
    return;
  }
  const b = E.map((e) => {
      const x = L[e.dataset.op];
      return { k: x.k, n: x.n, u: x.u, sys: x.sys, hit: Math.floor(+e.value) };
    }),
    w = b
      .filter((x) => x.hit !== x.sys)
      .map((x) => {
        const [kol, id] = x.k.split("/"),
          o = clone(S[kol][id]);
        o[kol === "papers" ? "s" : "stok"] = x.hit;
        return [kol, id, o];
      }),
    bl = hariIsi(Date.now()).slice(0, 7),
    d = clone(S.opname[bl] || { s: [] });
  d.s.push({ id: uid(), t: Date.now(), ct: $("#op-c").value.trim(), b, o: oleh() });
  if (!(await save([["opname", bl, d], ...w], ""))) return;
  OP = {};
  dlg.close();
  toast(`Stock count tersimpan. ${w.length ? `${w.length} barang disesuaikan` : "Semua cocok"}`);
}
const opnameRiwayat = () => {
  const L = Object.values(S.opname)
    .flatMap((d) => d.s || [])
    .sort((a, b) => b.t - a.t);
  return `<section><h2>Stock count history${L.length > 5 ? ` <small>5 terbaru dari ${L.length}</small>` : ""}</h2>${
    L.slice(0, 5)
      .map((x) => {
        const s = x.b.filter((y) => y.hit !== y.sys);
        return `<div class="bb"><span>${tgl(x.t)}, ${jam(x.t)}<small> ${s.length ? s.map((y) => `${esc(y.n)} ${y.hit < y.sys ? "kurang" : "lebih"} ${nf(Math.abs(y.hit - y.sys))} ${esc(y.u)}`).join(", ") : "semua cocok"}${x.ct ? `. ${esc(x.ct)}` : ""}</small></span><span>${x.b.length} barang</span></div>`;
      })
      .join("") ||
    '<p class="ksg">Belum pernah dihitung. Lakukan seminggu sekali, cukup barang yang paling laku.</p>'
  }</section>`;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button");
  if (!b) return;
  if (b.dataset.tutup2) formTutup(b.dataset.tutup2);
  if ("opname" in b.dataset) formOpname();
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (/^tu-[ahsd]$/.test(t.id)) tutupHitung();
  if (t.dataset.op) {
    if (t.value === "") delete OP[t.dataset.op];
    else OP[t.dataset.op] = t.value;
    opHitung();
  }
});
document.addEventListener("submit", (e) => {
  const t = e.target;
  if (t.id === "ftut")
    aman(() => simpanTutup(t.dataset.h), e.submitter, ["orders", "kasir", "keluar", "tutup"]);
  if (t.id === "fopn") aman(simpanOpname, e.submitter, ["catalog", "papers", "opname"]);
});
