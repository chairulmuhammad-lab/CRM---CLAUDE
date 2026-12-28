import { DurableObject } from "cloudflare:workers";
import { gabung } from "./gabung.js";
import { PERAN, boleh } from "./izin.js";

const sidik = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const rahasia = (n = 32) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
/* Kode undangan mudah dibaca lewat telepon: tanpa huruf yang mirip angka */
const kodeUndangan = () => {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint8Array(12))].map((x, i) => (i && i % 4 === 0 ? "-" : "") + A[x % A.length]).join("");
};
class Galat extends Error {
  constructor(st, pesan, isi = {}) {
    super(pesan);
    Object.assign(this, { st, isi });
  }
}
const JALUR = /^(crm\/config|crm\/(contacts|prices)|toko|crm\/data\/([a-z]+)\/[\w.~:-]{1,120})$/;
const kolDari = (p) => p.match(/^crm\/data\/([a-z]+)\//)?.[1] || (p === "crm/config" || p === "toko" ? "config" : "ref");

/* Satu usaha, satu objek: semua tulisan antre di sini, jadi tidak ada dua orang yang menulis bersamaan */
export class Usaha extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS dok(p TEXT PRIMARY KEY, seq INTEGER NOT NULL, isi TEXT);
      CREATE INDEX IF NOT EXISTS dok_seq ON dok(seq);
      CREATE TABLE IF NOT EXISTS tx(id TEXT PRIMARY KEY, seq INTEGER NOT NULL, orang TEXT NOT NULL, t INTEGER NOT NULL, hasil TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS tx_t ON tx(t);
      CREATE TABLE IF NOT EXISTS riwayat(n INTEGER PRIMARY KEY, seq INTEGER NOT NULL, p TEXT NOT NULL, orang TEXT NOT NULL, t INTEGER NOT NULL, isi TEXT);
      CREATE TABLE IF NOT EXISTS orang(id TEXT PRIMARY KEY, n TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS perangkat(sidik TEXT PRIMARY KEY, orang TEXT NOT NULL, n TEXT NOT NULL, t INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS undangan(sidik TEXT PRIMARY KEY, orang TEXT NOT NULL, habis INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS coba(ip TEXT NOT NULL, t INTEGER NOT NULL);`);
  }
  satu(q, ...a) {
    return this.sql.exec(q, ...a).toArray()[0];
  }
  seq() {
    return this.satu("SELECT COALESCE(MAX(seq),0) n FROM dok").n;
  }
  async siapa(token) {
    const o = token && this.orangnya(this.satu("SELECT orang FROM perangkat WHERE sidik=?", await sidik(token))?.orang);
    if (!o) throw new Galat(401, "Perangkat ini belum masuk atau aksesnya sudah dicabut.");
    return o;
  }
  /* Peran dibaca dari daftar izin yang sama dengan menu Access, jadi mengubah atau mencabutnya di sana langsung berlaku */
  orangnya(id) {
    if (!id) return null;
    if (id === "pemilik") return { id, n: "Pemilik", peran: "pemilik" };
    const a = JSON.parse(this.satu("SELECT isi FROM dok WHERE p=?", "crm/data/akses/" + id)?.isi || "null");
    return a?.ok && PERAN.includes(a.p) && a.p !== "pemilik" ? { id, n: a.n, peran: a.p } : null;
  }
  hanyaPemilik(o) {
    if (o.peran !== "pemilik") throw new Galat(403, "Hanya pemilik yang bisa melakukan ini.");
  }

  async fetch(req) {
    const u = new URL(req.url), J = (x, st = 200) => Response.json(x, { status: st, headers: { "cache-control": "no-store" } });
    try {
      if (u.pathname === "/api/langsung") return await this.langsung(req);
      const token = (req.headers.get("authorization") || "").replace(/^Bearer /, ""),
        ip = req.headers.get("cf-connecting-ip") || "-",
        b = req.method === "POST" ? await req.json().catch(() => { throw new Galat(400, "Isi permintaan rusak."); }) : {};
      switch (req.method + " " + u.pathname) {
        case "GET /api/toko": {
          const t = this.satu("SELECT isi FROM dok WHERE p='toko'")?.isi;
          return J(t ? JSON.parse(t) : null);
        }
        case "POST /api/masuk": return J(await this.masuk(b, ip));
        case "GET /api/saya": { const o = await this.siapa(token); return J({ ...o, seq: this.seq() }); }
        case "GET /api/tarik": { const o = await this.siapa(token); return J(this.tarik(o, +u.searchParams.get("sejak") || 0)); }
        case "POST /api/kirim": return J(this.kirim(await this.siapa(token), b));
        case "POST /api/undang": this.hanyaPemilik(await this.siapa(token)); return J(await this.undang(await this.siapa(token), b));
        case "POST /api/keluar": await this.siapa(token); this.sql.exec("DELETE FROM perangkat WHERE sidik=?", await sidik(token)); return J({});
      }
      return J({ galat: "Alamat tidak ada." }, 404);
    } catch (e) {
      if (e instanceof Galat) return J({ galat: e.message, ...e.isi }, e.st);
      console.error(e?.stack || e);
      return J({ galat: "Server sedang bermasalah. Tidak ada yang tersimpan setengah." }, 500);
    }
  }

  /* Kode dari pemilik ditukar dengan tanda masuk perangkat. Kode hanya berlaku sekali */
  async masuk({ kode, perangkat }, ip) {
    const kini = Date.now();
    this.sql.exec("DELETE FROM coba WHERE t<?", kini - 6e5);
    if (this.satu("SELECT COUNT(*) n FROM coba WHERE ip=?", ip).n >= 8) throw new Galat(429, "Terlalu banyak percobaan. Tunggu 10 menit.");
    const s = await sidik(String(kode || "").trim().toUpperCase()), awal = this.env.KODE_PEMILIK?.trim();
    let id;
    if (awal && awal.length >= 12 && s === (await sidik(awal.toUpperCase())) && !this.satu("SELECT 1 FROM orang WHERE id='pemilik'")) {
      id = "pemilik";
      this.sql.exec("INSERT INTO orang VALUES(?,?)", id, "Pemilik");
    } else {
      if (!this.satu("SELECT 1 FROM orang WHERE id='pemilik'") && !(awal?.length >= 12)) throw new Galat(503, "KODE_PEMILIK di Cloudflare belum diisi, atau kurang dari 12 huruf dan angka.");
      const v = this.satu("SELECT orang FROM undangan WHERE sidik=? AND habis>?", s, kini);
      if (!v) {
        this.sql.exec("INSERT INTO coba VALUES(?,?)", ip, kini);
        throw new Galat(403, "Kode salah, sudah dipakai, atau kedaluwarsa.");
      }
      this.sql.exec("DELETE FROM undangan WHERE sidik=?", s);
      id = v.orang;
      if (!this.orangnya(id)) throw new Galat(403, "Aksesnya sudah dicabut.");
    }
    const token = rahasia();
    this.sql.exec("INSERT INTO perangkat VALUES(?,?,?,?)", await sidik(token), id, String(perangkat || "Perangkat").slice(0, 60), kini);
    return { token, ...this.orangnya(id) };
  }
  /* Kode sekali pakai, berlaku 24 jam. Tanpa id: orang baru. Dengan id: perangkat tambahan untuk orang yang sama */
  async undang(o, { id, n, peran }) {
    if (id) {
      if (!this.orangnya(id)) throw new Galat(404, "Orangnya tidak ada atau aksesnya dicabut.");
    } else {
      n = String(n || "").trim().slice(0, 60);
      if (!n || !PERAN.includes(peran) || peran === "pemilik") throw new Galat(400, "Isi nama dan peran.");
      id = "o" + rahasia(6);
      this.kirim(o, { id: "undang-" + rahasia(8), w: [{ p: "crm/data/akses/" + id, dasar: null, baru: { n, p: peran, ok: true, t: Date.now() } }] });
    }
    const kode = kodeUndangan();
    this.sql.exec("DELETE FROM undangan WHERE habis<?", Date.now());
    this.sql.exec("INSERT INTO undangan VALUES(?,?,?)", await sidik(kode), id, Date.now() + 864e5);
    return { id, kode };
  }
  putuskan(id) {
    if (this.orangnya(id)) return;
    this.sql.exec("DELETE FROM perangkat WHERE orang=?", id);
    this.sql.exec("DELETE FROM undangan WHERE orang=?", id);
    for (const w of this.ctx.getWebSockets(id)) try { w.close(4001, "Akses dicabut"); } catch {}
  }

  tarik(o, sejak) {
    const L = this.sql.exec("SELECT p,seq,isi FROM dok WHERE seq>? ORDER BY seq,p LIMIT 1500", sejak).toArray(), penuh = L.length === 1500;
    /* Satu transaksi tidak pernah terpotong di antara dua halaman */
    const batas = penuh ? L.at(-1).seq : Infinity, isi = penuh && L[0].seq !== batas ? L.filter((x) => x.seq < batas) : L;
    return {
      dok: isi.map((x) => [x.p, x.isi === null ? null : JSON.parse(x.isi)]),
      seq: isi.at(-1)?.seq ?? Math.max(sejak, 0), lagi: penuh,
    };
  }

  /* Satu transaksi: tersimpan semua atau tidak sama sekali. id yang sama tidak pernah dihitung dua kali */
  kirim(o, { id, w }) {
    if (!/^[\w-]{8,80}$/.test(id || "") || !Array.isArray(w) || !w.length || w.length > 1000) throw new Galat(400, "Isi permintaan rusak.");
    const ulang = this.satu("SELECT hasil, orang FROM tx WHERE id=?", id);
    if (ulang) {
      if (ulang.orang !== o.id) throw new Galat(400, "Isi permintaan rusak.");
      return { ...JSON.parse(ulang.hasil), ulang: true };
    }
    const hasil = this.ctx.storage.transactionSync(() => {
      const seq = this.seq() + 1, t = Date.now(), ubah = [], kurang = [];
      for (const { p, dasar = null, baru = null } of w) {
        if (typeof p !== "string" || !JALUR.test(p)) throw new Galat(400, "Isi permintaan rusak.");
        const r = this.satu("SELECT isi FROM dok WHERE p=?", p), kini = r?.isi ? JSON.parse(r.isi) : null, kol = kolDari(p);
        let g = gabung(kol, kini, dasar, baru);
        if (p === "toko") g = { isi: baru };
        if (!g) throw new Galat(409, "Catatan ini baru saja diubah orang lain. Periksa isinya, lalu ulangi.", { p, kini });
        let d = g.isi;
        if (kol === "orders" && d && !kini) d = this.nomor(p, d, ubah);
        if (!(p === "toko" ? o.peran !== "bendahara" : boleh(o.peran, kol, kini, d, p.split("/").pop(), o.id))) throw new Galat(403, "Bagian ini di luar peran Anda.", { p });
        if (g.kurang) kurang.push({ p, n: g.kurang });
        const s = d === null ? null : JSON.stringify(d);
        if (s && s.length > 1.9e6) throw new Galat(413, "Catatan terlalu besar.", { p });
        this.sql.exec("INSERT INTO dok VALUES(?,?,?) ON CONFLICT(p) DO UPDATE SET seq=excluded.seq, isi=excluded.isi", p, seq, s);
        if (kol !== "notafoto") this.sql.exec("INSERT INTO riwayat(seq,p,orang,t,isi) VALUES(?,?,?,?,?)", seq, p, o.id, t, s);
        ubah.push([p, d]);
      }
      const h = { seq, dok: ubah, kurang };
      this.sql.exec("INSERT INTO tx VALUES(?,?,?,?,?)", id, seq, o.id, t, JSON.stringify(h));
      return h;
    });
    for (const [p] of hasil.dok) if (p.startsWith("crm/data/akses/")) this.putuskan(p.slice(15));
    this.kabari(hasil.seq);
    return hasil;
  }
  /* Dua orang membuat pesanan bersamaan bisa mendapat nomor invoice yang sama. Yang datang belakangan diberi nomor berikutnya */
  nomor(p, d, ubah) {
    const m = /^(INV-\d{4}-)(\d+)$/.exec(d.no || "");
    if (!m) return d;
    const ada = new Set(this.sql.exec("SELECT p, json_extract(isi,'$.no') no FROM dok WHERE p LIKE 'crm/data/orders/%' AND isi IS NOT NULL AND json_extract(isi,'$.no') LIKE ?", m[1] + "%").toArray().filter((x) => x.p !== p).map((x) => x.no));
    ubah.forEach(([, x]) => x?.no && ada.add(x.no));
    if (!ada.has(d.no)) return d;
    let n = Math.max(...[...ada].map((x) => +x.slice(m[1].length) || 0)) + 1;
    return { ...d, no: m[1] + String(n).padStart(3, "0") };
  }

  /* Sambungan langsung: hanya mengabari ada yang baru, isinya diambil lewat tarik */
  async langsung(req) {
    if (req.headers.get("upgrade") !== "websocket") throw new Galat(426, "Perlu sambungan langsung.");
    const [a, b] = Object.values(new WebSocketPair()), token = (req.headers.get("sec-websocket-protocol") || "").split(/,\s*/)[1] || (req.headers.get("authorization") || "").replace(/^Bearer /, ""), o = await this.siapa(token);
    this.ctx.acceptWebSocket(b, [o.id]);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    b.send(JSON.stringify({ seq: this.seq() }));
    return new Response(null, { status: 101, webSocket: a, headers: req.headers.get("sec-websocket-protocol") ? { "sec-websocket-protocol": "pallontara" } : {} });
  }
  kabari(seq) {
    for (const w of this.ctx.getWebSockets()) try { w.send(JSON.stringify({ seq })); } catch {}
  }
  webSocketMessage() {}
  webSocketClose(w) { try { w.close(); } catch {} }
}
