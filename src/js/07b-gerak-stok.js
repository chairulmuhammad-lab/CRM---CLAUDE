/* Catatan keluar masuk stok: satu dokumen per hari di crm/data/gerak, ditulis bersama perubahan stoknya oleh save() */
const tingkatKini = () => Object.fromEntries(perluStok().map((x) => [x.k, x.lv]));
/* Asal perubahan dibaca dari dokumen lain yang ikut disimpan */
function sebabGerak(w) {
  for (const [k, id, d] of w) {
    const a = k === "config" ? null : S[k]?.[id];
    if (!d) continue;
    if (k === "orders")
      return {
        j: !a ? "Pesanan" : d.batal && !a.batal ? "Pesanan dibatalkan" : "Pesanan diubah",
        r: d.no || "",
        c: d.c || "",
        i: id,
      };
    if (k === "kasir" || k === "keluar") {
      const n = d.s.length > (a?.s?.length || 0),
        y = n ? d.s.length - 1 : d.s.findIndex((x, y) => x.batal && !a?.s?.[y]?.batal),
        x = d.s[y] || {},
        kas = k === "kasir";
      return {
        j: kas ? (n ? "Cashier" : "Cashier dibatalkan") : n ? "Belanja" : "Belanja dibatalkan",
        r: kas ? noKasir(id, y) : "",
        c: kas ? "" : x.ct || "",
        i: x.id || "",
      };
    }
    if (k === "opname") return { j: "Stock count", c: d.s.at(-1)?.ct || "" };
  }
  return { j: "Diubah langsung" };
}
function catatGerak(w, ket) {
  const t = Date.now(),
    L = [],
    m = { ...(S.gerak?._kabar?.m || {}) };
  let pulih = false,
    seb = null;
  for (const [k, id, d] of w) {
    if (k !== "papers" && k !== "catalog") continue;
    const f = k === "papers" ? "s" : "stok",
      a = S[k][id],
      kunci = k + "/" + id,
      s = +d?.[f] || 0,
      q = s - (+a?.[f] || 0);
    /* Setelah stok naik lagi, penurunan berikutnya boleh mengirim pesan baru */
    if (m[kunci]) {
      const b = +(k === "papers" ? d?.min : d?.bts) || 0,
        lv = k === "catalog" && s <= 0 ? 3 : lvStok(s, b);
      if (!d || lv < m[kunci]) {
        if (d && lv) m[kunci] = lv;
        else delete m[kunci];
        pulih = true;
      }
    }
    if (!d || !q || (k === "catalog" && (d.tipe || "jadi") !== "jadi")) continue;
    seb = seb || { ...sebabGerak(w), ...ket };
    L.push({
      t,
      k: kunci,
      n: d.n,
      u: k === "papers" ? "lembar" : d.u || "buah",
      q,
      s,
      j: a ? seb.j : "Barang baru",
      r: seb.r || "",
      c: seb.c || "",
      i: seb.i || "",
      o: oleh(),
    });
  }
  const out = [];
  if (L.length) {
    const h = hariIsi(t),
      g = clone(S.gerak[h] || { s: [] });
    g.s.push(...L);
    out.push(["gerak", h, g]);
  }
  if (pulih) out.push(["gerak", "_kabar", { ...(S.gerak._kabar || {}), m }]);
  return out;
}
/* Semua gerak sejak waktu a, terbaru di atas. Sebelum catatan ini ada, asalnya pesanan, Cashier, dan Expenses; jam pesanannya memang tidak tercatat */
function semuaGerak(a = 0) {
  const L = Object.entries(S.gerak)
      .filter(([k]) => k[0] !== "_")
      .flatMap(([, d]) => d.s || []),
    sudah = new Set(L.filter((x) => /^(Pesanan|Cashier|Belanja)$/.test(x.j)).map((x) => x.i)),
    lama = [],
    tambah = (t, tanpaJam, [k, id, n], tanda, x) => {
      const d = S[k]?.[id];
      if (d)
        lama.push({
          t,
          tanpaJam,
          k: k + "/" + id,
          n: d.n,
          u: k === "papers" ? "lembar" : d.u || "buah",
          q: n * tanda,
          s: null,
          c: "",
          r: "",
          o: "",
          ...x,
        });
    };
  for (const o of orders())
    if (!sudah.has(o.id))
      for (const y of [...(o.stok || []), ...(o.pap && o.ambil ? [["papers", o.pap, o.ambil]] : [])])
        tambah(o.made, true, y, -1, { j: "Pesanan", r: o.no, c: o.c });
  for (const [h, d] of Object.entries(S.kasir))
    (d.s || []).forEach((x, n) => {
      if (!x.batal && !sudah.has(x.id))
        for (const y of x.stok || []) tambah(x.t, false, y, -1, { j: "Cashier", r: noKasir(h, n) });
    });
  for (const x of semuaKeluar())
    if (!x.batal && x.st && !sudah.has(x.id)) tambah(x.t, true, x.st, 1, { j: "Belanja", c: x.ct || "" });
  return [...L, ...lama].filter((x) => x.t >= a).sort((x, y) => y.t - x.t);
}
const noKasir = (h, n) => `KSR-${h.replaceAll("-", "").slice(2)}-${String(n + 1).padStart(3, "0")}`;
const tandaStok = (s, b, jadi) => {
  const lv = jadi && s <= 0 ? 3 : lvStok(s, b);
  return lv ? `<br><small class="${lv > 1 ? "bad" : ""}">${LV[lv]}</small>` : "";
};
const stokKartu = () => {
  const L = perluStok();
  return L.length
    ? `<section><h2>Low stock <small>${L.length} barang perlu dilihat</small></h2>${L.slice(0, 6)
        .map(
          (x) =>
            `<div class="wq rw"><span><strong>${esc(x.n)}</strong><small${x.lv > 1 ? ' class="bad"' : ""}>${LV[x.lv]}</small></span><small>Sisa ${nf(x.s)} ${esc(x.u)}${x.b ? `, minimum ${nf(x.b)}` : ""}</small><span class="ta"><button class="o" data-in="${esc(x.k)}">Isi stok</button></span></div>`,
        )
        .join(
          "",
        )}${L.length > 6 ? `<p class="cat"><a href="#stok">Lihat semua ${L.length}</a></p>` : ""}</section>`
    : "";
};
const gerakRiwayat = () => {
  const L = semuaGerak();
  return `<section><h2>Stock movement${L.length > 12 ? ` <small>12 terbaru dari ${L.length}</small>` : ""}</h2>${
    L.slice(0, 12)
      .map(
        (x) =>
          `<div class="bb${x.x ? " vd" : ""}"><span>${esc(x.n)}<small> ${tgl(x.t)}${x.tanpaJam ? "" : `, ${jam(x.t)}`}. ${esc([x.x ? "Salah catat, tidak dihitung" : x.j, x.r, x.c].filter(Boolean).join(", "))}${x.o ? `. Oleh ${esc(x.o)}` : ""}</small></span><span class="num">${x.q > 0 ? "+" : "−"}${nf(Math.abs(x.q))} ${esc(x.u)}${x.s == null ? "" : `<small> sisa ${nf(x.s)}</small>`}</span></div>`,
      )
      .join("") || '<p class="ksg">Belum ada barang keluar atau masuk.</p>'
  }</section>`;
};
/* Stock in: barang datang tanpa mencatat uang. Yang dibayar sekarang dicatat di Expenses supaya tidak masuk dua kali */
function formMasuk(k) {
  const P = opBarang().map((x) => ({ k: x.k, n: x.n, u: x.u, s: x.sys }));
  show(
    `<form id="fmasuk"><h2 id="dT">Stock in</h2><p style="margin:4px 0 12px">Catat barang yang baru datang. Kalau dibayar hari ini, catat lewat Expenses saja, stoknya ikut bertambah.</p><label>Barang<select id="in-b">${opt(
      P.map((x) => [x.k, `${x.n}, sisa ${nf(x.s)} ${x.u}`]),
      k || P[0]?.k,
    )}</select></label><div class="f" style="margin-top:12px"><label>Jumlah masuk<input id="in-q" type="number" inputmode="numeric" min="1" step="1" required></label><label data-inrim>Satuan<select id="in-u">${opt(
      [
        ["1", "lembar"],
        ["500", "rim (500 lembar)"],
      ],
      "1",
    )}</select></label></div><label style="display:block;margin-top:12px">Pemasok atau nomor nota (boleh kosong)<input id="in-c" maxlength="120"></label><p class="tot" id="in-r" role="status"></p><div class="act"><button>Simpan stok masuk</button><button type="button" class="o" data-x>Tutup</button></div></form>`,
  );
  masukHitung();
}
const masukIsi = () => {
  const [kol, id] = $("#in-b").value.split("/"),
    rim = kol === "papers";
  return { kol, id, rim, q: Math.floor(+$("#in-q").value || 0) * (rim ? +$("#in-u").value : 1) };
};
function masukHitung() {
  const { kol, id, rim, q } = masukIsi(),
    d = S[kol]?.[id];
  $("[data-inrim]").hidden = !rim;
  $("#in-r").textContent =
    d && q > 0
      ? `Stok menjadi ${nf((+(rim ? d.s : d.stok) || 0) + q)} ${rim ? "lembar" : d.u || "buah"}`
      : "";
}
async function simpanMasuk() {
  const { kol, id, rim, q } = masukIsi(),
    c = $("#in-c").value.trim();
  if (!S[kol]?.[id] || !(q > 0)) return;
  const d = clone(S[kol][id]),
    f = rim ? "s" : "stok";
  d[f] = (+d[f] || 0) + q;
  dlg.close();
  const pesan = `${d.n} bertambah ${nf(q)} ${rim ? "lembar" : d.u || "buah"}`;
  if (!(await save([[kol, id, d]], pesan, { j: "Stock in", c }))) return;
  const isi = penuhiPesanan(kol, id);
  if (isi) toast(pesan + isi);
}
/* Barang yang datang dipakai dulu untuk pesanan berjalan yang stoknya kurang, dari yang paling lama */
function penuhiPesanan(kol, id) {
  const f = kol === "papers" ? "s" : "stok",
    dapat = [];
  for (const o of orders()
    .filter((o) => !o.batal && o.st < 4 && (o.habis || o.kurang > 0))
    .sort((a, b) => a.made - b.made)) {
    const n = clone(S.orders[o.id]),
      b = clone(S[kol][id]);
    let butuh = 0;
    if (o.kurang > 0 && kol === "papers" && o.pap === id) {
      butuh = Math.min(o.kurang, +b[f] || 0);
      n.kurang -= butuh;
      n.ambil = (+n.ambil || 0) + butuh;
    } else if (o.items) {
      butuh = Math.min(kurangPesanan(o)[kol + "/" + id] || 0, +b[f] || 0);
      if (butuh > 0) {
        n.stok = [...(n.stok || []), [kol, id, butuh]];
        n.habis = Object.entries(kurangPesanan(n))
          .map(([k, q]) => {
            const [a, z] = k.split("/"),
              d = S[a][z];
            return `${nf(q)} ${a === "papers" ? "plano" : d.u || ""} ${d.n}`;
          })
          .join(", ");
      }
    }
    if (!(butuh > 0)) continue;
    b[f] -= butuh;
    save(
      [
        ["orders", o.id, n],
        [kol, id, b],
      ],
      "",
      { j: "Pesanan dilengkapi" },
    );
    dapat.push(o.no);
  }
  return dapat.length ? `. Dipakai untuk melengkapi ${dapat.join(", ")}` : "";
}
/* Kebutuhan pesanan dikurangi yang sudah diambil dari stok */
function kurangPesanan(o) {
  const m = {};
  for (const x of o.items || []) {
    const k = S.catalog[x.id];
    if (!k || k.tipe === "bebas") continue;
    const kertas = k.tipe === "kertas";
    if (kertas && !S.papers[k.pap]) continue;
    const kunci = kertas ? "papers/" + k.pap : "catalog/" + x.id;
    m[kunci] = (m[kunci] || 0) + (kertas ? Math.ceil(x.q * (+k.pk || 1) - 1e-9) : x.q);
  }
  for (const [k, id, n] of o.stok || []) if (m[k + "/" + id]) m[k + "/" + id] -= n;
  return Object.fromEntries(Object.entries(m).filter(([, n]) => n > 0));
}
document.addEventListener("input", (e) => {
  if (/^in-[bqu]$/.test(e.target.id)) masukHitung();
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "fmasuk") return;
  e.preventDefault();
  aman(simpanMasuk, e.submitter);
});
