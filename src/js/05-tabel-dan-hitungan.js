function rows() {
  const q = U.q.toLowerCase(),
    L = orders()
      .filter(
        (i) =>
          (U.flt == "Semua" || status(i) == U.flt) &&
          [i.c, i.no, i.job, i.ref, i.total, nf(i.total)].join(" ").toLowerCase().includes(q),
      )
      .sort((a, b) => !(left(a) || over(a)) - !(left(b) || over(b)) || a.made - b.made);
  $("#rows").innerHTML = L.length
    ? `<table class="stack"><thead><tr><th>Customer</th><th>Issued</th><th>Balance</th><th>Status</th><th><span class="sr">Tindakan</span></th></tr></thead><tbody>${L.map(
        (i) => {
          const s = status(i),
            id = esc(i.id);
          return `<tr><td data-l="Customer"><span>${esc(i.c)}<br><small>${esc(i.no)}</small></span></td><td data-l="Issued" class="num"><span>${tgl(i.made)}${left(i) ? `<br><small>hari ke-${age(i)}</small>` : ""}</span></td><td data-l="Balance" class="num">${over(i) ? "Lebih " + rp(over(i)) : left(i) ? "Kurang " + rp(left(i)) : "Pas"}</td><td data-l="Status"><span class="st ${/Overdue|Overpaid/.test(s) ? "x" : ""}">${s}</span></td><td class="a"><button class="o" data-inv="${id}">Invoice</button> ${over(i) ? `<button data-ref="${id}">Catat pengembalian</button>` : left(i) ? `<button data-pay="${id}">${tunggu(i) ? "Cek pembayaran" : "Catat bayar"}</button>` : ""}</td></tr>`;
        },
      ).join("")}</tbody></table>`
    : `<p>${orders().length ? "Tidak ada tagihan yang cocok. Ubah kata pencarian atau pilih Semua." : "Belum ada invoice. Invoice terbit otomatis saat pesanan dibuat."}</p>`;
}
function klist() {
  if (!$("#klist")) return;
  const q = U.kq.toLowerCase(),
    L = REF.contacts.filter((c) => {
      const h = S.calls[c.id]?.r || "";
      return (
        c.k === U.kt &&
        (U.kf === "Semua" || (U.kf === "Belum ditelepon" ? !h : h === U.kf)) &&
        [c.n, c.a, c.l, c.j].join(" ").toLowerCase().includes(q)
      );
    });
  $("#klist").innerHTML =
    L.slice(0, U.kn)
      .map((c) => {
        const h = S.calls[c.id] || {},
          t = (c.t || "").split("/")[0].replace(/[^\d+]/g, "");
        return `<article class="kon"><div><strong>${esc(c.n)}</strong><small>${esc(c.l || c.j || "")}</small><small>${esc(c.a || "Alamat belum ada")}</small>${(
          c.x || []
        )
          .slice(0, 2)
          .map((x) => `<small>${esc(x[0])}: rencana ${rp(x[1])}, ${x[2]}</small>`)
          .join(
            "",
          )}${c.x?.length > 2 ? `<small>dan ${c.x.length - 2} paket rencana lain</small>` : ""}</div><div>${c.t ? `<a class="num" href="tel:${esc(t)}">${esc(c.t)}</a>` : "<span>Telepon belum ada</span>"}<small class="${/Lama|2019/.test(c.b) ? "bad" : ""}">${esc(c.b)}</small>${link(c.u)}</div><div><select data-call="${c.id}" id="kr-${c.id}" aria-label="Hasil telepon ${esc(c.n)}">${opt([["", "Belum ditelepon"], ...HASIL.map((x) => [x, x])], h.r || "")}</select><input data-note="${c.id}" id="kn-${c.id}" maxlength="300" placeholder="Catatan" aria-label="Catatan ${esc(c.n)}" value="${esc(h.n || "")}"><small>${h.t ? "Dicek " + tgl(h.t) : ""}</small></div>${c.k === "pemasok" ? "" : `<button class="o" data-buat="${c.id}">Buat pesanan</button>`}</article>`;
      })
      .join("") +
      (L.length > U.kn
        ? `<p style="margin-top:14px"><button class="o" data-more="kn">Tampilkan ${Math.min(20, L.length - U.kn)} lagi dari ${L.length - U.kn}</button></p>`
        : "") || "<p>Tidak ada kontak yang cocok.</p>";
}
const ref = (p) =>
  `<div class="acu"><span><strong>${esc(p.i)}</strong><small>${esc([p.s, p.v, p.k, p.t].filter(Boolean).join(", "))}</small></span><span class="num">${rp(p.a)}${p.b ? "–" + nf(p.b) : ""}<small>per ${esc(
    String(p.u || "satuan tidak disebut")
      .toLowerCase()
      .replace(/^per /, ""),
  )}</small></span><span><b class="st ${p.old ? "x" : ""}">${p.old ? "Data lama" : p.g === "Plafon Sulsel" ? "Plafon pemerintah" : p.g === "Kertas" ? "Harga kertas" : "Harga pasar"}</b> ${link(p.src)}</span></div>`;
function plist() {
  if (!REF.prices || !$("#pq")) return;
  const q = U.pq.toLowerCase().split(/\s+/),
    L = REF.prices
      .filter((p) => {
        const t = [p.i, p.s, p.g, p.k, p.v].join(" ").toLowerCase();
        return q.every((w) => t.includes(w));
      })
      .sort((a, b) => a.old - b.old);
  $("#plist").innerHTML =
    `<p class="note" style="margin:10px 0">Plafon adalah batas belanja Pemprov Sulsel 2026, bukan harga pasar. Satuan tiap baris berbeda, jadi jangan dirata-rata.</p>` +
    (L.slice(0, U.pn).map(ref).join("") || "<p>Tidak ada harga yang cocok.</p>") +
    (L.length > U.pn
      ? `<p style="margin-top:14px"><button class="o" data-more="pn">Tampilkan 20 lagi dari ${L.length - U.pn}</button></p>`
      : "");
}
function calc() {
  const f = F,
    p = S.papers[f.pap] || Object.values(S.papers)[0] || DEF.paper.ap150,
    [n, w, h] = PROD[f.prod],
    plain = f.prod == "kertas",
    q = Math.max(0, Math.floor(+f.qty) || 0),
    r = (k) => +R(k).v || 0,
    [gx, gy] = plain ? [1, 1] : BAGI[f.bag],
    pw = p.w / gx,
    ph = p.h / gy,
    uw = pw - r("tepi"),
    uh = ph - r("tepi"),
    b = 0.6;
  const fit = (x, y) => [Math.max(0, Math.floor(uw / (x + b))), Math.max(0, Math.floor(uh / (y + b)))],
    a = plain ? [1, 1] : fit(w, h),
    c = plain ? [1, 1] : fit(h, w),
    rot = c[0] * c[1] > a[0] * a[1],
    g = rot ? c : a,
    up = g[0] * g[1],
    parts = gx * gy;
  const net = up ? Math.ceil(q / (up * parts)) : 0,
    waste = plain ? 0 : Math.max(r("wmin"), Math.ceil((net * r("wpct")) / 100)),
    sh = net + waste,
    druk = sh * parts,
    W = plain ? 0 : +f.w1 + +f.w2,
    over = Math.max(0, druk - r("cinc"));
  const need = [[p.p, p.ok, "harga " + p.n]];
  if (!plain) {
    need.push([R("plat").v, R("plat").ok, "plat"], [R("cmin").v, R("cmin").ok, "ongkos cetak minimum"]);
    if (over) need.push([R("cdruk").v, R("cdruk").ok, "kelebihan per lembar"]);
    if (+f.lam) need.push([R("lam").v, R("lam").ok, "laminasi"]);
  }
  const k = sh * (p.p || 0),
    pl = W * r("plat"),
    ct = W * (r("cmin") + over * r("cdruk")),
    lm = plain ? 0 : ((sh * p.w * p.h) / (32.9 * 48.3)) * r("lam") * f.lam,
    miss = need.filter((x) => x[0] == null).map((x) => x[2]),
    cost = k + pl + ct + lm,
    sug = miss.length ? null : Math.ceil((cost * (1 + r("marg") / 100)) / 1000) * 1000,
    ok = !miss.length && need.every((x) => x[1]);
  const price = +f.price > 0 ? Math.round(+f.price) : ok ? sug : 0,
    ppn = cfg().pkp === "ya" ? Math.round((price * cfg().ppn) / 100) : 0;
  return {
    p,
    n,
    plain,
    q,
    g,
    up,
    parts,
    gx,
    gy,
    pw,
    ph,
    cw: rot ? h + b : w + b,
    ch: rot ? w + b : h + b,
    net,
    waste,
    sh,
    k,
    pl,
    ct,
    lm,
    W,
    miss,
    cost,
    sug,
    ok,
    price,
    ppn,
    tot: price + ppn,
    short: Math.max(0, sh - p.s),
  };
}
function quote() {
  if (!$("#sum")) return;
  const r = calc(),
    s = 280 / r.p.h,
    L = (a, b) => `<p><span>${a}</span><span class="num">${b}</span></p>`,
    na = "belum ada tarif";
  document.querySelectorAll(".pr").forEach((e) => (e.hidden = r.plain));
  $("#fx").placeholder = r.sug ? `Saran ${nf(r.sug)}` : "Isi harga jual";
  $("#imp").innerHTML = r.plain
    ? `<p>Dijual utuh, ${r.p.w} × ${r.p.h} cm.</p>`
    : r.up
      ? `<p style="font-size:var(--f4);font-weight:600">${r.up * r.parts} potong per plano</p><small>${r.parts} lembar cetak ukuran ${r.pw.toLocaleString("id-ID")} × ${r.ph.toLocaleString("id-ID", { maximumFractionDigits: 1 })} cm, masing-masing ${r.up} potong. Lebihan potong 3 mm di tiap sisi.</small>`
      : `<p>${r.n} tidak muat di lembar cetak ini. Kurangi pembagian plano.</p>`;
  let c = "";
  if (!r.plain && r.up)
    for (let X = 0; X < r.gx; X++)
      for (let Y = 0; Y < r.gy; Y++) {
        const ox = X * r.pw,
          oy = Y * r.ph,
          m = (+R("tepi").v || 0) / 2;
        c += `<rect x="${ox * s}" y="${oy * s}" width="${r.pw * s}" height="${r.ph * s}" fill="none" stroke="#111111" stroke-width="1.5" stroke-dasharray="5 3"/>`;
        if (r.up <= 400)
          for (let y = 0; y < r.g[1]; y++)
            for (let x = 0; x < r.g[0]; x++)
              c += `<rect x="${(ox + m + x * r.cw) * s + 1}" y="${(oy + m + y * r.ch) * s + 1}" width="${Math.max(1, r.cw * s - 2)}" height="${Math.max(1, r.ch * s - 2)}" fill="#d9d9d9"/>`;
      }
  const v = $("#plano");
  v.setAttribute("viewBox", `-1 -1 ${r.p.w * s + 2} 282`);
  v.setAttribute("aria-label", `${r.up * r.parts} potong pada satu plano`);
  v.innerHTML = `<rect width="${r.p.w * s}" height="280" fill="#fff"/>${c}`;
  const has = (k) => R(k).v != null;
  $("#sum").innerHTML =
    (r.plain
      ? L("Jumlah", nf(r.sh) + " plano")
      : L("Kertas terpakai", nf(r.net) + " plano") + L("Cadangan", nf(r.waste) + " plano")) +
    L("Biaya kertas", r.p.p == null ? na : rp(r.k)) +
    (r.plain
      ? ""
      : L(`Plat (${r.W} warna)`, has("plat") ? rp(r.pl) : na) +
        L("Ongkos cetak", has("cmin") ? rp(r.ct) : na) +
        (r.lm || +F.lam ? L("Laminasi", has("lam") ? rp(r.lm) : na) : "")) +
    (r.sug ? L(`Saran harga, margin ${R("marg").v}%`, rp(r.sug)) : "") +
    (r.ppn ? L(`PPN ${cfg().ppn}%`, rp(r.ppn)) : "") +
    `<p class="t"><span>Total tagihan</span><span class="num">${r.price ? rp(r.tot) : "Isi harga"}</span></p>` +
    `<small>${r.price && r.q ? rp(r.price / r.q) + " per lembar. " : ""}${cfg().pkp === "" ? "PPN belum dihitung karena status PKP belum ditentukan. " : ""}Kode unik ditambahkan saat invoice dibuat.</small>` +
    (r.miss.length
      ? `<p class="wa"><span>Tarif belum ada: ${esc(r.miss.join(", "))}. <a href="#tarif">Isi tarif</a>, atau isi harga jual yang disepakati.</span></p>`
      : !r.ok
        ? `<p class="wa"><span>Saran ini estimasi: tarifnya belum terkonfirmasi. Isi sendiri harga jual untuk membuat pesanan.</span></p>`
        : "") +
    (r.short
      ? `<p class="wa"><span>Stok tercatat kurang ${nf(r.short)} plano. Kekurangannya ditandai untuk dibeli.</span></p>`
      : "") +
    `<button form="fo" ${!r.price || !r.q || !r.up ? "disabled" : ""}>Buat pesanan dan invoice</button><button type="button" class="ol" data-quote ${!r.price || !r.q || !r.up ? "disabled" : ""}>Siapkan penawaran</button>`;
  const re = PROD[F.prod][3],
    A = (REF.prices || [])
      .filter((p) => p.g !== "Kertas" && !p.old && re?.test(p.i + " " + p.s) && !/anggaran/.test(p.g))
      .slice(0, 5);
  $("#acuan").innerHTML =
    REF.prices && !r.plain
      ? `<h3 style="margin:22px 0 6px">Harga acuan ${esc(r.n)}</h3>${A.map(ref).join("") || "<small>Riset belum menemukan harga untuk produk ini.</small>"}`
      : "";
}
const nama = () => cfg().usaha || "[nama usaha]";
const jobText = (r) => `${r.plain ? r.p.n + " plano" : `${r.n}, ${r.p.n}`}, ${nf(r.q)} lembar`;
function tawar() {
  const r = calc();
  return `Halo ${F.c.trim() || "Bapak/Ibu"},\n\nTerima kasih sudah menghubungi kami. Berikut penawarannya:\n\n${jobText(r)}\n${r.plain ? "" : `Cetak ${F.w1} warna di depan${+F.w2 ? `, ${F.w2} warna di belakang` : ""}${+F.lam ? `, laminasi ${F.lam} sisi` : ""}\n`}Harga ${rp(r.price)}${r.ppn ? `, PPN ${rp(r.ppn)}, total ${rp(r.tot)}` : ""}\nSelesai ${F.by} hari setelah desain disetujui\n\nHarga berlaku sampai ${tgl(day(+cfg().berlaku || 14))}. Kalau sudah cocok, balas pesan ini dan kami siapkan pesanannya.\n\nTerima kasih,\n${nama()}`;
}
