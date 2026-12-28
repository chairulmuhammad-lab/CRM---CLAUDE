"""Merakit src/ menjadi satu halaman: dist/index.html.

Halaman ini berjalan sebagai artifact Claude, jadi gaya, huruf, data, dan kode
harus berada di satu berkas. Jalankan: python3 build.py
"""
import base64
import json
import re
from pathlib import Path

AKAR = Path(__file__).parent
SRC = AKAR / "src"
WA_TOKO = "081200000000"  # contoh; nomor asli dibawa dari halaman tayang oleh alat/rakit_pasang.py
JUDUL = "Pallontara"
KETERANGAN = (
    "Toko dan CRM usaha percetakan dan kertas. Pembeli melihat produk, spesifikasi, "
    "harga, dan sisa stok, menentukan jumlah, lalu memesan lewat WhatsApp. Pemilik "
    "mengelola katalog, stok, pesanan, invoice, kurang dan lebih bayar, tagihan hari "
    "ke-15 dan ke-30, serta tarif dan kontak. Tampilan putih dengan tulisan hitam dan aksen kuning."
)


def gabung(folder, pola):
    return "\n".join(f.read_text().rstrip("\n") for f in sorted((SRC / folder).glob(pola)))


def baca_json(nama):
    return json.loads((SRC / "data" / nama).read_text())


def json_aman(data):
    """JSON padat yang aman ditaruh di dalam <script>."""
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def kamus():
    """Pasangan tulisan Indonesia dan Inggris dari src/data/bahasa.txt."""
    baris = (SRC / "data" / "bahasa.txt").read_text().splitlines()
    pasang = [b.split(" >> ") for b in baris if b.strip() and not b.startswith("#")]
    for p in pasang:
        if len(p) != 2:
            raise ValueError(f"Baris kamus salah: {p}")
    ganda = {a for a, _ in pasang if [x for x, _ in pasang].count(a) > 1}
    if ganda:
        raise ValueError(f"Kamus ganda: {ganda}")
    return pasang


def huruf():
    aturan = "@font-face{{font-family:Selawik;font-weight:{0};font-display:swap;src:url(data:font/woff2;base64,{1}) format('woff2')}}"
    isi = "".join(
        aturan.format(t, base64.b64encode((SRC / "font" / f"selawik-{t}.woff2").read_bytes()).decode())
        for t in (400, 600)
    )
    return (
        "/* Selawik, hak cipta 2015 Microsoft Corporation, SIL Open Font License 1.1. "
        "Dipakai saat Segoe UI tidak terpasang */\n" + isi
    )


def data_toko():
    """Data yang dilihat pembeli sebelum pemilik menekan Perbarui toko."""
    kolom = ("id", "sku", "jenis", "n", "price", "u", "min", "step", "spek", "berat")
    produk = [
        {**{k: p[k] for k in kolom}, "contoh": True, "foto": "", "sisa": p["stok"] if p["tipe"] == "jadi" else 0}
        for p in sorted(baca_json("produk-contoh.json"), key=lambda p: p["n"])
    ]
    kirim = {"asal": "", "kemas": 0, "tol": 0.3, "hari": 30, "tarif": []}
    return {
        "usaha": "Pallontara", "wa": WA_TOKO, "ppn": 0, "bank": "", "norek": "", "anrek": "",
        "qris": "", "kirim": kirim, "produk": produk,
    }


def versi():
    """Nomor versi di src/versi.txt: tahun.bulan.urutan, dinaikkan setiap pemasangan."""
    v = (SRC / "versi.txt").read_text().strip()
    if not re.fullmatch(r"20\d\d\.(1[0-2]|[1-9])\.[1-9]\d*", v):
        raise ValueError(f"Nomor versi salah: {v}")
    return v


def rakit():
    badan = gabung("html", "toko.html") + "\n" + gabung("html", "crm.html")
    kode = "{\n" + gabung("js", "*.js").replace("DATA_AWAL", json_aman(baca_json("awal.json")), 1).replace("VERSI_CRM", versi(), 1).replace("KAMUS_BAHASA", json_aman(kamus()), 1).replace("ISI_WILAYAH", (SRC / "data" / "wilayah.txt").read_text().strip(), 1) + "\n}"
    if "</script" in kode:
        raise ValueError("Kode memuat </script, halaman akan terpotong")
    return f"""<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<title>{JUDUL}</title>
<meta name="claude:search" content="{KETERANGAN}">
<script type="application/json" id="claude-artifacts-manifest">{{"permissions":["notifications","overlay"]}}</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style id="css">{huruf()}
{gabung("css", "*.css")}</style></head><body>
{badan}
<script type="text/plain" id="badan">{badan}</script>
<script type="application/json" id="toko-data">{json_aman(data_toko())}</script>
<script id="kode">{kode}</script>
</body></html>
"""


if __name__ == "__main__":
    tujuan = AKAR / "dist" / "index.html"
    tujuan.parent.mkdir(exist_ok=True)
    tujuan.write_text(rakit())
    print(f"{tujuan.relative_to(AKAR)}: {tujuan.stat().st_size / 1024:.0f} KB")
