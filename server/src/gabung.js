/* Menggabungkan perubahan dua orang pada catatan yang sama.
   dasar: isi saat orang itu mulai mengubah. baru: hasil ubahannya. kini: isi terbaru di server.
   Hasil undefined berarti bertabrakan: seluruh transaksi ditolak dan orangnya diminta mengulang. */
export const urut = (x) =>
  Array.isArray(x)
    ? x.map(urut)
    : x && typeof x === "object"
      ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, urut(x[k])]))
      : x;
export const sama = (a, b) => JSON.stringify(urut(a ?? null)) === JSON.stringify(urut(b ?? null));
const objek = (x) => x && typeof x === "object" && !Array.isArray(x);
/* Uang tidak pernah digabung sendiri: dua orang bisa sedang mencatat pembayaran yang sama */
const KETAT = new Set(["pays", "refund"]);
const TABRAK = Symbol();

function isi(kini, dasar, baru, kunci) {
  if (sama(kini, dasar)) return baru;
  /* Hasil yang kebetulan sama tetap dua kejadian, kecuali bukan daftar atau memang uang */
  if (sama(kini, baru) && (!Array.isArray(kini) || KETAT.has(kunci))) return baru;
  if (sama(dasar, baru)) return kini;
  if (KETAT.has(kunci)) return TABRAK;
  if ([kini, dasar, baru].every(Array.isArray)) return daftar(kini, dasar, baru);
  if ([kini, dasar, baru].every(objek)) return obj(kini, dasar, baru);
  return TABRAK;
}
/* Daftar di CRM bertambah di belakang. Baris yang diubah dicari lewat id atau isinya, bukan urutannya,
   karena orang lain bisa menambah baris lebih dulu. Tidak ketemu berarti bertabrakan */
const cari = (L, x) => L.findIndex((y) => (x?.id !== undefined ? y?.id === x.id : sama(y, x)));
function daftar(kini, dasar, baru) {
  const n = Math.min(dasar.length, baru.length), o = [...kini];
  for (let i = 0; i < n; i++) {
    if (sama(dasar[i], baru[i])) continue;
    if (dasar[i]?.id !== undefined && dasar[i].id !== baru[i]?.id) return TABRAK;
    const j = cari(o, dasar[i]);
    if (j < 0) return TABRAK;
    const x = isi(o[j], dasar[i], baru[i]);
    if (x === TABRAK) return TABRAK;
    o[j] = x;
  }
  for (const x of dasar.slice(n)) {
    const j = cari(o, x);
    if (j < 0 || !sama(o[j], x)) return TABRAK;
    o.splice(j, 1);
  }
  return [...o, ...baru.slice(n)];
}
function obj(kini, dasar, baru) {
  const o = {};
  for (const k of new Set([...Object.keys(kini), ...Object.keys(dasar), ...Object.keys(baru)])) {
    const x = isi(kini[k], dasar[k], baru[k], k);
    if (x === TABRAK) return TABRAK;
    if (x !== undefined) o[k] = x;
  }
  return o;
}
/* Angka stok: selisihnya yang dihitung, jadi dua penjualan bersamaan sama-sama mengurangi,
   termasuk saat jumlahnya persis sama. Kiriman ulang sudah dicegah lewat id transaksi */
const STOK = { catalog: "stok", papers: "s" };
export function gabung(kol, kini, dasar, baru) {
  if (sama(kini, dasar)) return { isi: baru };
  if (kini === null && baru === null) return { isi: null };
  if (!objek(kini) || !objek(baru)) return undefined;
  if (kol === "tutup") return undefined; // Closing dihitung satu orang
  if (!objek(dasar)) {
    /* Keduanya membuat catatan hari yang sama untuk pertama kali */
    if (!["kasir", "keluar", "gerak", "opname"].includes(kol)) return undefined;
    dasar = Object.fromEntries(Object.keys(baru).filter((k) => Array.isArray(baru[k])).map((k) => [k, []]));
    kini = { ...dasar, ...kini };
  }
  const f = STOK[kol];
  let stok, kurang = 0;
  if (f && [kini, dasar, baru].every((x) => typeof x[f] === "number")) {
    const s = Math.round((kini[f] + baru[f] - dasar[f]) * 1e6) / 1e6;
    if (s < 0) kurang = -s;
    stok = Math.max(0, s);
    const tanpa = ({ [f]: _, ...x }) => x;
    [kini, dasar, baru] = [tanpa(kini), tanpa(dasar), tanpa(baru)];
  }
  const o = obj(kini, dasar, baru);
  if (o === TABRAK) return undefined;
  if (stok !== undefined) o[f] = stok;
  return { isi: o, kurang };
}
