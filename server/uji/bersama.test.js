import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { Perangkat } from "./perangkat.js";
const PORT = 8791, URL_ = `http://127.0.0.1:${PORT}`;
let srv, tokenPemilik;
const pos = async (j, b, t) => { const r = await fetch(URL_ + j, { method: "POST", headers: t ? { authorization: "Bearer " + t } : {}, body: JSON.stringify(b) }); return { st: r.status, j: await r.json() }; };
const orang = async (n, peran) => { const { j } = await pos("/api/undang", { n, peran }, tokenPemilik), m = await pos("/api/masuk", { kode: j.kode, perangkat: n }); return { id: j.id, token: m.j.token, kode: j.kode }; };
const A = (n) => Math.floor(Math.random() * n), uid = () => crypto.randomUUID();
const K = "crm/data/kasir/2026-12-28", G = "crm/data/gerak/2026-12-28", cat = (i) => "crm/data/catalog/b" + i;
before(async () => {
  srv = spawn("node_modules/.bin/wrangler", ["dev", "--port", PORT, "--persist-to", mkdtempSync("/tmp/pal-"), "--log-level", "error"], { stdio: "inherit", detached: true });
  for (let i = 0; i < 80; i++) { try { await fetch(URL_ + "/api/toko"); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  tokenPemilik = (await pos("/api/masuk", { kode: "UJI-LOKAL-SAJA-123" })).j.token;
  assert.ok(tokenPemilik);
});
after(() => process.kill(-srv.pid));

test("pintu masuk", async () => {
  assert.equal((await pos("/api/masuk", { kode: "UJI-LOKAL-SAJA-123" })).st, 403, "kode pemilik hanya sekali");
  assert.equal((await fetch(URL_ + "/api/tarik")).status, 401);
  const a = await orang("Admin Uji", "admin");
  assert.equal((await pos("/api/masuk", { kode: a.kode })).st, 403, "undangan hanya sekali");
  assert.equal((await pos("/api/undang", { n: "X", peran: "pcl" }, a.token)).st, 403);
  assert.equal((await pos("/api/undang", { n: "X", peran: "pemilik" }, tokenPemilik)).st, 400);
  assert.equal((await pos("/api/kirim", { id: uid(), w: [{ p: "crm/data/keluar/x", dasar: null, baru: { s: [] } }] }, a.token)).st, 403);
  await pos("/api/kirim", { id: uid(), w: [{ p: "crm/data/akses/" + a.id, dasar: null, baru: { ok: false } }] }, a.token).then((r) => assert.notEqual(r.st, 200));
  const ak = (await (await fetch(URL_ + "/api/tarik", { headers: { authorization: "Bearer " + tokenPemilik } })).json()).dok.find(([p]) => p.endsWith(a.id))[1];
  await pos("/api/kirim", { id: uid(), w: [{ p: "crm/data/akses/" + a.id, dasar: ak, baru: { ...ak, ok: false } }] }, tokenPemilik);
  assert.equal((await pos("/api/kirim", { id: uid(), w: [{ p: K, dasar: null, baru: { s: [] } }] }, a.token)).st, 401, "dicabut langsung berlaku");
  for (let i = 0; i < 9; i++) await pos("/api/masuk", { kode: "salah" + i });
  assert.equal((await pos("/api/masuk", { kode: "salah" })).st, 429);
});
test("satu bagian ditolak, semuanya batal", async () => {
  const a = (await pos("/api/kirim", { id: uid(), w: [{ p: "crm/data/calls/z", dasar: null, baru: { a: 1 } }, { p: "bukan/jalur", baru: {} }] }, tokenPemilik));
  assert.equal(a.st, 400);
  const t = await (await fetch(URL_ + "/api/tarik", { headers: { authorization: "Bearer " + tokenPemilik } })).json();
  assert.ok(!t.dok.some(([p]) => p.endsWith("/z")));
});
test("kabar langsung", async () => {
  const w = new WebSocket(URL_.replace("http", "ws") + "/api/langsung", ["pallontara", tokenPemilik]), L = [];
  w.onmessage = (e) => L.push([JSON.parse(e.data).seq, performance.now()]);
  await new Promise((r, g) => ((w.onopen = r), (w.onerror = g)));
  await new Promise((r) => setTimeout(r, 200)); L.length = 0;
  const t = performance.now(); await pos("/api/kirim", { id: uid(), w: [{ p: "crm/data/calls/w", dasar: null, baru: { a: 1 } }] }, tokenPemilik);
  await new Promise((r) => setTimeout(r, 200)); w.close();
  assert.equal(L.length, 1); console.log("kabar sampai dalam", Math.round(L[0][1] - t), "ms (di komputer uji)");
});
test("lima perangkat, sinyal putus-putus, mati mendadak", { timeout: 280000 }, async () => {
  // batas percobaan masuk dihitung per alamat, jadi undangan dibuat lewat perangkat pemilik yang sama
  const T = []; for (const [n, p] of [["K1", "pcl"], ["K2", "pcl"], ["K3", "pcl"], ["K4", "pcl"]]) T.push({ n, p });
  const P = [new Perangkat(URL_, tokenPemilik, "P0")];
  for (const x of T) P.push(new Perangkat(URL_, tokenPemilik, x.n));
  const MULAI = 100000, N = 6;
  await pos("/api/kirim", { id: uid(), w: Array.from({ length: N }, (_, i) => ({ p: cat(i), dasar: null, baru: { n: "Barang " + i, stok: MULAI, h: 1000 } })) }, tokenPemilik);
  for (const d of P) await d.sinkron();
  for (const d of P) { d.putus = 0.25; d.jawabHilang = 0.2; }
  let jual = 0, pesan = 0, bayar = 0, batal = 0;
  const langkah = async (d) => {
    const r = Math.random(), i = A(N), q = 1 + A(5), id = uid();
    if (r < 0.55) {
      const k = d.lihat(K) || { s: [] }, c = d.lihat(cat(i)), g = d.lihat(G) || { s: [] };
      k.s.push({ id, it: [{ id: i, q }], n: q * 1000 }); c.stok -= q; g.s.push({ k: i, q: -q, i: id });
      d.catat(id, [[K, k], [cat(i), c], [G, g]]); jual++;
    } else if (r < 0.65) {
      const k = d.lihat(K), L = (k?.s || []).filter((x) => !x.batal); if (!L.length) return;
      const x = L[A(L.length)]; x.batal = { o: d.nama, id }; const c = d.lihat(cat(x.it[0].id)); c.stok += x.it[0].q;
      d.catat(id, [[K, k], [cat(x.it[0].id), c]]); batal++;
    } else if (r < 0.8) {
      const no = Object.keys({ ...d.server, ...Object.fromEntries(d.antre.flatMap((x) => x.w.map((w) => [w.p, 1]))) }).filter((p) => p.startsWith("crm/data/orders/")).map((p) => +(d.lihat(p)?.no || "").slice(9) || 0);
      const c = d.lihat(cat(i)); c.stok -= q;
      d.catat(id, [["crm/data/orders/" + id, { no: "INV-2612-" + String(Math.max(0, ...no) + 1).padStart(3, "0"), it: [{ id: i, q }], total: q * 1000, st: 0, pays: [] }], [cat(i), c]]); pesan++;
    } else if (r < 0.92) {
      const L = Object.keys(d.server).filter((p) => p.startsWith("crm/data/orders/") && !d.lihat(p).pays.length); if (!L.length) return;
      const p = L[A(L.length)], o = d.lihat(p); o.pays.push({ id, n: o.total }); d.catat(id, [[p, o]]); bayar++;
    } else { const c = d.lihat(cat(i)); c.stok += 50; d.catat(id, [[cat(i), c], [G, { ...(d.lihat(G) || {}), s: [...(d.lihat(G)?.s || []), { k: i, q: 50, i: id }] }]]); d.masuk = (d.masuk || 0) + 50; }
  };
  await Promise.all(P.map(async (d) => { for (let n = 0; n < 120; n++) { await langkah(d); if (Math.random() < 0.05) d.mati(); if (Math.random() < 0.4) await d.sinkron(); } }));
  for (const d of P) { d.putus = d.jawabHilang = 0; await d.sinkron(); } for (const d of P) await d.sinkron();
  const S = P[0].server; for (const d of P) { assert.equal(d.antre.length, 0); assert.deepEqual(d.server, S, d.nama + " harus sama"); }
  const tolak = P.flatMap((d) => d.ditolak), T_ = new Set(tolak.map((x) => x.x.id));
  const k = S[K].s; assert.equal(new Set(k.map((x) => x.id)).size, k.length, "tidak ada penjualan ganda");
  assert.equal(k.length, jual - tolak.filter((x) => x.x.w[0].p === K && x.x.w.length === 3).length, "tidak ada penjualan hilang");
  assert.equal(tolak.filter((x) => x.x.w[0].p === K && x.x.w.length === 3).length, 0, "penjualan kasir tidak pernah ditolak karena bersamaan");
  const O = Object.entries(S).filter(([p]) => p.startsWith("crm/data/orders/")).map(([, x]) => x);
  assert.equal(O.length, pesan); assert.equal(new Set(O.map((x) => x.no)).size, pesan, "nomor invoice tidak kembar");
  assert.ok(O.every((x) => x.pays.length <= 1), "tidak ada pembayaran dobel");
  const masuk = {}; for (const x of S[G].s) if (x.q > 0) masuk[x.k] = (masuk[x.k] || 0) + x.q;
  for (let i = 0; i < N; i++) {
    const keluar = [...k.filter((x) => !x.batal), ...O].flatMap((x) => x.it).filter((x) => x.id === i).reduce((n, x) => n + x.q, 0);
    assert.equal(S[cat(i)].stok, MULAI + (masuk[i] || 0) - keluar, "stok barang " + i);
  }
  console.log({ jual, batal, pesan, bayar, ditolak: tolak.length, alasan: Object.groupBy(tolak, (x) => x.x.w[0].p.split("/")[2] + " " + x.st) && Object.entries(Object.groupBy(tolak, (x) => x.x.w[0].p.split("/")[2] + " " + x.st)).map(([a, b]) => a + " " + b.length) });
});
