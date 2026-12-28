import { sama } from "./gabung.js";
/* Batas tiap peran, sama dengan yang dipakai CRM sekarang. Bedanya, di sini dijaga server dan tidak bisa dilewati dari layar */
const kecuali = (a, b, K) => {
  const f = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !K.includes(k)));
  return sama(f(a), f(b));
};
export const PERAN = ["pemilik", "admin", "bendahara", "pcl"];
/* a: isi terbaru di server, d: hasil setelah digabung */
export function boleh(peran, kol, a, d, id = "", saya = "") {
  /* Pesan tim dan tanda dibaca: hanya milik sendiri, termasuk untuk pemilik */
  if (kol === "obrol") return id.endsWith("~" + saya);
  if (kol === "dibaca") return id === saya;
  if (peran === "pemilik") return true;
  if (kol === "gerak") return true;
  if (kol === "config" || kol === "akses" || kol === "minta") return false;
  if (peran === "pcl") return true;
  if (kol === "notafoto") return peran === "bendahara";
  if (kol === "catalog") return !!a && !!d && kecuali(a, d, ["stok", "bts"]);
  if (kol === "papers") return !!a && !!d && kecuali(a, d, ["s", "min"]);
  if (peran === "admin") {
    if (kol === "orders") return !!d && sama(d.pays || [], a?.pays || []) && sama(d.refund || [], a?.refund || []);
    return ["kasir", "opname", "calls", "ongkir"].includes(kol);
  }
  if (peran !== "bendahara") return false;
  if (kol === "orders")
    return !!a && !!d && kecuali(a, d, ["pays", "refund", "wa", "klaim", "tolak", "stok", "habis", "ambil", "kurang", "jejak",
      ...(a.st === 0 && d.st === 1 && a.desain ? ["st"] : []),
      ...(a.st === 1 && d.st === 0 && (a.pays || []).length > (d.pays || []).length ? ["st"] : [])]);
  return ["keluar", "tutup", "rutin"].includes(kol);
}
