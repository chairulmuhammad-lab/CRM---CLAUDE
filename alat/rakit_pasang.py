"""Merakit halaman untuk dipasang tanpa menghilangkan isi toko yang sedang tayang.

python3 alat/rakit_pasang.py <halaman-tayang.html> <keluaran.html> [pasangan-terakhir.html]

Isi toko (toko-data: produk, tarif, rekening, nomor WhatsApp) dibawa dari halaman tayang.
Jika pasangan terakhir diberikan, kodenya dibandingkan supaya perubahan orang lain tidak tertimpa.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import build  # noqa: E402

POLA = re.compile(r'(<script type="application/json" id="toko-data">)(.*?)(</script>)', re.S)


def isi(html):
    return POLA.search(html)[2]


def tanpa_isi(html):
    return POLA.sub(r"\1\3", html, count=1).strip()


def rakit(tayang):
    return POLA.sub(lambda m: m[1] + isi(tayang) + m[3], build.rakit(), count=1)


if __name__ == "__main__":
    tayang = Path(sys.argv[1]).read_text()
    if len(sys.argv) > 3 and tanpa_isi(tayang) != tanpa_isi(Path(sys.argv[3]).read_text()):
        sys.exit("Berhenti: kode halaman tayang berbeda dari pasangan terakhir. Periksa dulu perubahannya.")
    hasil = rakit(tayang)
    assert json.loads(isi(hasil)) == json.loads(isi(tayang))
    Path(sys.argv[2]).write_text(hasil)
    print(f"{sys.argv[2]}: {len(hasil) // 1024} KB, isi toko tetap")
