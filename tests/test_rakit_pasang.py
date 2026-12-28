"""Pemasangan membawa isi toko dari halaman tayang."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "alat"))
import build
import rakit_pasang as rp


def test_isi_toko_dibawa_dan_kode_diperbarui():
    asli = build.rakit()
    tayang = asli.replace(rp.isi(asli), '{"usaha":"Uji \\\\1","wa":"081200000009"}').replace("</body>", "<i>lama</i></body>")
    hasil = rp.rakit(tayang)
    assert rp.isi(hasil) == rp.isi(tayang)
    assert rp.tanpa_isi(hasil) == rp.tanpa_isi(asli) != rp.tanpa_isi(tayang)
