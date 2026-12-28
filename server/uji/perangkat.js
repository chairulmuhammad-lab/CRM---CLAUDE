/* Tiruan perangkat: antrean kirim yang bertahan saat internet putus atau aplikasi mati.
   Aturannya menjadi acuan untuk aplikasi laptop */
import { gabung } from "../src/gabung.js";
const kol = (p) => p.match(/^crm\/data\/([a-z]+)\//)?.[1] || "config";
export class Perangkat {
  constructor(url, token, nama) { Object.assign(this, { url, token, nama, server: {}, seq: 0, antre: [], ditolak: [], putus: 0, jawabHilang: 0 }); }
  async minta(jalur, isi) {
    if (Math.random() < this.putus) throw new TypeError("putus sebelum sampai");
    const r = await fetch(this.url + jalur, { method: isi ? "POST" : "GET", headers: { authorization: "Bearer " + this.token }, body: isi && JSON.stringify(isi) });
    const j = await r.json();
    if (Math.random() < this.jawabHilang) throw new TypeError("jawaban hilang di jalan");
    if (r.status >= 500) throw new TypeError("server");
    return { st: r.status, j };
  }
  /* Yang dilihat orangnya: isi server ditambah antreannya sendiri */
  lihat(p) {
    let k = this.server[p] ?? null;
    for (const x of this.antre) for (const w of x.w) if (w.p === p) { const g = gabung(kol(p), k, w.dasar, w.baru); if (g) k = g.isi; }
    return k === null ? null : structuredClone(k);
  }
  catat(id, ubah) { this.antre.push({ id, w: ubah.map(([p, baru]) => ({ p, dasar: this.lihat(p), baru })) }); }
  mati() { const s = JSON.parse(JSON.stringify({ a: this.antre, s: this.server, q: this.seq })); this.antre = s.a; this.server = s.s; this.seq = s.q; }
  async sinkron() {
    try {
      while (this.antre.length) {
        const x = this.antre[0], { st, j } = await this.minta("/api/kirim", x);
        if (st === 200) { this.antre.shift(); for (const [p, d] of j.dok) if (!this.diatas || true) this.server[p] = d; }
        else { this.ditolak.push({ x, st, j }); this.antre.shift(); }
      }
      for (let lagi = true; lagi; ) { const { j } = await this.minta("/api/tarik?sejak=" + this.seq); for (const [p, d] of j.dok) this.server[p] = d; this.seq = j.seq; lagi = j.lagi; }
      return true;
    } catch (e) { if (e instanceof TypeError) return false; throw e; }
  }
}
