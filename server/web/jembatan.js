/* Menggantikan layanan Claude dengan server bersama. Dimuat sebelum kode CRM.
   Setiap catatan masuk antrean di perangkat ini dulu, jadi tetap aman saat internet putus atau halaman tertutup */
(() => {
  /*GABUNG*/
  const kol = (p) => p.match(/^crm\/data\/([a-z]+)\//)?.[1] || "config",
    TAB = crypto.randomUUID(), salin = (x) => (x === undefined || x === null ? null : JSON.parse(JSON.stringify(x)));
  let token = null; try { token = localStorage.getItem("pallontara-masuk"); } catch {}
  let server = {}, seq = 0, antre = [], sambung = true, saya = null, jalan = null, lagi = false;
  const D = {}, L = new Set(), K = {}, tunggu = {}, siap = {}, P = (window.pallontara = { D });
  siap.janji = new Promise((r) => (siap.buka = r));

  /* ----- Simpanan di perangkat ----- */
  const idb = new Promise((ok, g) => { const r = indexedDB.open("pallontara", 1); r.onupgradeneeded = () => { r.result.createObjectStore("dok"); r.result.createObjectStore("kv"); }; r.onsuccess = () => ok(r.result); r.onerror = () => g(r.error); });
  const tx = async (f, mode = "readwrite") => { const d = await idb; return new Promise((ok, g) => { const t = d.transaction(["dok", "kv"], mode, { durability: "strict" }); let h; t.oncomplete = () => ok(h?.result); t.onerror = t.onabort = () => g(t.error || new Error("Penyimpanan perangkat penuh.")); h = f(t.objectStore("dok"), t.objectStore("kv")); }); };
  const simpanAntre = () => tx((_, kv) => (antre.length ? kv.put(antre, "antre:" + TAB) : kv.delete("antre:" + TAB)));

  /* ----- Yang dilihat orangnya: isi server ditambah antreannya sendiri ----- */
  const lihat = (p) => { let k = server[p] ?? null; for (const x of antre) for (const w of x.w) if (w.p === p) { const g = gabung(kol(p), k, w.dasar, w.baru); if (g) k = g.isi; } return k; };
  const kabari = (J) => { for (const p of J) { const v = lihat(p); if (v === null) delete D[p]; else D[p] = v; } L.forEach((f) => f()); };

  const minta = async (jalur, isi) => {
    const r = await fetch(jalur, { method: isi ? "POST" : "GET", headers: token ? { authorization: "Bearer " + token } : {}, body: isi && JSON.stringify(isi), signal: AbortSignal.timeout(20000) });
    if (r.status >= 500) throw new TypeError("server");
    const j = await r.json(); if (r.status === 401 && token) { P.keluar("Akses perangkat ini sudah dicabut atau belum masuk."); throw new TypeError("401"); }
    return { st: r.status, j };
  };
  async function putaran() {
    for (let x; (x = antre[0]); ) {
      const { st, j } = await minta("/api/kirim", { id: x.id, w: x.w }), J = x.w.map((w) => w.p);
      antre.shift();
      if (st === 200) { for (const [p, d] of j.dok) { d === null ? delete server[p] : (server[p] = d); J.push(p); } if (j.kurang?.length) P.pesan?.("Barang yang terjual melebihi stok. Hitung ulang stoknya di menu Stock."); }
      else if (j.p && "kini" in j) j.kini === null ? delete server[j.p] : (server[j.p] = j.kini);
      await simpanAntre(); kabari(J);
      const t = tunggu[x.id]; delete tunggu[x.id];
      if (st !== 200) t ? t.g(new Error(j.galat)) : P.pesan?.("Satu catatan ditolak server: " + j.galat);
      else t?.ok();
    }
    for (let n = true; n; ) {
      const { j } = await minta("/api/tarik?sejak=" + seq); n = j.lagi;
      if (!j.dok.length) break;
      for (const [p, d] of j.dok) d === null ? delete server[p] : (server[p] = d);
      seq = j.seq;
      tx((dok, kv) => { const r = kv.get("seq"); r.onsuccess = () => { if ((r.result || 0) > seq) return; for (const [p, d] of j.dok) d === null ? dok.delete(p) : dok.put(d, p); kv.put(seq, "seq"); }; }).catch(() => {});
      kabari(j.dok.map((x) => x[0]));
    }
  }
  const sinkron = () => {
    if (!token) return Promise.resolve();
    if (jalan) { lagi = true; return jalan; }
    return (jalan = (async () => { do { lagi = false; try { await putaran(); sambung = true; } catch (e) { sambung = false; if (!(e instanceof TypeError) && !/Timeout|Abort/.test(e?.name)) console.error(e); } } while (lagi && sambung); jalan = null; pil(); if (!sambung) Object.values(tunggu).forEach((t) => t.lewat()); })());
  };
  const sekaligus = async (w, asal) => {
    const x = { id: crypto.randomUUID(), w: w.map(([p, d], n) => ({ p, dasar: salin(asal ? asal[n] : lihat(p)), baru: salin(d) })) };
    antre.push(x);
    try { await simpanAntre(); } catch (e) { antre = antre.filter((y) => y !== x); throw new Error("Perangkat ini tidak bisa menyimpan. Periksa ruang penyimpanannya."); }
    kabari(x.w.map((y) => y.p));
    /* Tersimpan di perangkat. Saat tersambung, tunggu jawaban server dulu supaya penolakan langsung terlihat */
    const h = new Promise((ok, g) => { const t = setTimeout(ok, 6000); tunggu[x.id] = { ok: () => (clearTimeout(t), ok()), g: (e) => (clearTimeout(t), g(e)), lewat: () => (clearTimeout(t), ok()) }; });
    const s = sambung; sinkron();
    if (s) await h; else h.catch((e) => P.pesan?.(e.message));
  };
  function pil() {
    let e = document.getElementById("awan-pil");
    if (!e) { e = document.createElement("div"); e.id = "awan-pil"; e.setAttribute("role", "status"); document.body.append(e); }
    e.hidden = sambung && !antre.length;
    e.textContent = antre.length ? `Menunggu internet: ${antre.length} catatan` : "Internet terputus";
  }

  /* ----- Kabar langsung ----- */
  let ws, jeda = 1000;
  function langsung() {
    if (!token) return;
    ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/langsung", ["pallontara", token]);
    ws.onmessage = (e) => { if (e.data === "pong") return; jeda = 1000; if (JSON.parse(e.data).seq > seq) sinkron(); };
    ws.onclose = () => { setTimeout(langsung, (jeda = Math.min(jeda * 2, 60000))); };
  }
  setInterval(() => ws?.readyState === 1 && ws.send("ping"), 45000);
  setInterval(sinkron, 30000);
  addEventListener("online", () => { sinkron(); });
  addEventListener("offline", () => { sambung = false; pil(); });
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && sinkron());

  /* ----- Bentuk yang dikenal CRM ----- */
  const snap = (id, v) => ({ id, exists: v !== undefined && v !== null, data: () => v ?? undefined, metadata: { fromCache: false } }),
    dengar = (buat, f) => { const g = () => f(buat()); L.add(g); queueMicrotask(g); return () => L.delete(g); },
    akhir = (p) => p.split("/").pop(),
    doc = (p) => ({
      get: async () => snap(akhir(p), D[p]),
      set: (d) => sekaligus([[p, d]]),
      delete: () => sekaligus([[p, null]]),
      /* Server yang mengurutkan semua orang, jadi kunci cukup untuk halaman ini */
      acquire: async ({ holder, ttlMs }) => { const x = K[p]; if (x && x.h !== holder && x.t > Date.now()) return { acquired: false }; K[p] = { h: holder, t: Date.now() + ttlMs }; return { acquired: true }; },
      onSnapshot: (f) => dengar(() => snap(akhir(p), D[p]), f),
    }),
    kumpul = (c, u = () => true) => { const isi = () => ({ docs: Object.keys(D).filter((p) => p.startsWith(c + "/") && !p.slice(c.length + 1).includes("/") && u(D[p])).map((p) => snap(p.slice(c.length + 1), D[p])), metadata: { fromCache: false } }); return { where: (k, _, v) => kumpul(c, (d) => d[k] >= v), get: async () => isi(), onSnapshot: (f) => dengar(isi, f) }; };
  const layanan = {
    db: { doc, collection: kumpul, sekaligus },
    user: { isOwner: async () => saya?.peran === "pemilik", id: async () => saya?.id || "" },
    downloads: { save: async ({ filename, data }) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } },
    artifact: { publish: async (h) => { const d = JSON.parse(h.match(/id="toko-data">(.*?)<\/script>/s)[1]); await sekaligus([["toko", d]]); P.terbit?.(d); } },
  };
  window.claude = { use: async (n) => { if (n === "db") await siap.janji; return layanan[n] || null; } };
  P.undang = async (b) => { const { st, j } = await minta("/api/undang", b); if (st !== 200) throw new Error(j.galat); return j; };
  P.keluar = async (pesan) => { token = null; try { localStorage.removeItem("pallontara-masuk"); if (pesan) sessionStorage.setItem("pallontara-pesan", pesan); } catch {} location.reload(); };

  /* ----- Masuk dan mulai ----- */
  const layar = (isi) => { const m = document.getElementById("muat"); if (m) m.hidden = true; const w = document.createElement("div"); w.id = "awal"; w.innerHTML = `<section>/*LOGO*/${isi}<p role="alert"></p></section>`; document.body.append(w); return { w, galat: (x) => (w.querySelector('[role="alert"]').textContent = x) }; };
  const mulaiKode = () => { const t = server.toko; if (t) document.getElementById("toko-data").textContent = JSON.stringify(t); const s = document.createElement("script"); s.textContent = document.getElementById("kode").textContent; document.body.append(s); };
  function masuk() {
    const { w, galat } = layar(`<h1>Masuk ke Pallontara</h1><p>Tulis kode dari pemilik. Kode hanya dipakai sekali untuk perangkat ini.</p><form class="pil"><input id="aw-kode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60" aria-label="Kode masuk" placeholder="ABCD-EFGH-JKLM"><button>Masuk</button></form>`);
    try { galat(sessionStorage.getItem("pallontara-pesan") || ""); sessionStorage.removeItem("pallontara-pesan"); } catch {}
    w.querySelector("input").focus();
    w.querySelector("form").onsubmit = async (e) => {
      e.preventDefault(); const b = w.querySelector("button"); b.disabled = true;
      try {
        const { st, j } = await minta("/api/masuk", { kode: w.querySelector("input").value, perangkat: /Mobi/.test(navigator.userAgent) ? "HP" : "Komputer" });
        if (st !== 200) throw new Error(j.galat);
        /* Orang lain di perangkat yang sama tidak melihat sisa data orang sebelumnya */
        await tx((dok, kv) => { dok.clear(); kv.clear(); }); localStorage.setItem("pallontara-masuk", j.token); localStorage.setItem("crm", "1"); location.reload();
      } catch (g) { galat(g instanceof TypeError ? "Tidak tersambung ke internet." : g.message); b.disabled = false; }
    };
  }
  const BAGIAN = ["papers", "orders", "kasir", "keluar", "tutup", "opname", "gerak", "rutin", "calls", "catalog", "akses", "ongkir"];
  const bacaCadangan = (t) => {
    let o; try { o = JSON.parse(t.replace(/^\uFEFF/, "")); } catch {}
    if (!o?.config || !o.orders || !o.catalog) throw new Error("Berkas ini bukan cadangan CRM Pallontara.");
    const w = [["crm/config", o.config]];
    for (const [k, v] of Object.entries(o)) { if (k === "kontak" || k === "harga") Array.isArray(v) && w.push([k === "kontak" ? "crm/contacts" : "crm/prices", { items: v }]); else if (BAGIAN.includes(k)) for (const [id, x] of Object.entries(v)) w.push([`crm/data/${k}/${id}`, x]); else if (!["dibuat", "config", "minta"].includes(k)) throw new Error("Berkas cadangan memuat bagian yang belum dikenal: " + k); }
    return w;
  };
  function kosong() {
    if (saya.peran !== "pemilik") return void layar("<h1>Data belum diisi</h1><p>Minta pemilik memasukkan data CRM dulu.</p>");
    const { w, galat } = layar(`<h1>Selamat datang di Pallontara</h1><p>Masukkan data CRM dulu. Di CRM lama, buka More, Access, lalu tekan Unduh cadangan.</p><div class="pil"><label class="btn" tabindex="0">Pilih berkas cadangan<input type="file" accept=".json,application/json" hidden></label><button class="o" type="button">Coba dengan data contoh</button></div>`);
    const coba = async (f) => { galat("Memasukkan data…"); try { const S = await f(); for (let i = 0; i < S.length; i += 500) await sekaligus(S.slice(i, i + 500)); if (!sambung) throw new Error("Tidak tersambung ke internet. Data akan dikirim setelah tersambung."); location.reload(); } catch (e) { galat(e.message); } };
    w.querySelector("input").onchange = (e) => { const f = e.target.files[0]; if (f) coba(async () => bacaCadangan(await f.text())); };
    w.querySelector("button").onclick = () => coba(async () => window.PALLONTARA_CONTOH);
  }
  addEventListener("DOMContentLoaded", async () => {
    if (!token) return masuk();
    navigator.locks?.request("tab:" + TAB, () => new Promise(() => {}));
    const [dok, kunci, isiKv] = await Promise.all([tx((d) => d.getAll(), "readonly"), tx((d) => d.getAllKeys(), "readonly"), tx((_, kv) => kv.getAll(), "readonly")]), kvK = await tx((_, kv) => kv.getAllKeys(), "readonly");
    kunci.forEach((p, i) => (server[p] = dok[i])); const kv = Object.fromEntries(kvK.map((k, i) => [k, isiKv[i]])); seq = kv.seq || 0; saya = kv.saya || null;
    /* Antrean halaman yang sudah tertutup diteruskan di sini. Id-nya sama, jadi tidak pernah tercatat dua kali */
    for (const k of kvK.filter((k) => String(k).startsWith("antre:"))) await navigator.locks.request("tab:" + k.slice(6), { ifAvailable: true }, async (l) => { if (!l) return; antre.push(...kv[k]); await simpanAntre(); await tx((_, s) => s.delete(k)); });
    try { const { j } = await minta("/api/saya"); saya = { id: j.id, n: j.n, peran: j.peran }; tx((_, s) => s.put(saya, "saya")); } catch { if (!token) return; sambung = false; }
    if (!saya) return void layar("<h1>Tidak tersambung</h1><p>Sambungkan internet, lalu muat ulang halaman ini.</p>");
    await sinkron(); kabari([...new Set([...Object.keys(server), ...antre.flatMap((x) => x.w.map((w) => w.p))])]); langsung();
    if (!D["crm/config"]) return kosong();
    mulaiKode(); siap.buka();
  });
})();
