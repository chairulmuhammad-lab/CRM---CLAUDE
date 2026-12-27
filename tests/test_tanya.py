"""Menu Ask dan layanan toko: jawaban sama dengan catatan, dan data di luar batas tidak pernah keluar."""
import datetime as D

import pytest

from conftest import dokumen_awal
from test_akses import orang
from test_asisten import tanya

T = int(D.datetime.combine(D.date.today(), D.time(12)).timestamp() * 1000)
DATA = {
    "crm/data/orders/z": {"no": "INV-2612-077", "c": "Rahma Uji", "tel": "081299990000", "job": "Brosur", "st": 1, "by": T, "price": 777000, "ppn": 0, "total": 777000,
        "made": T, "pays": [{"m": "Transfer", "n": 100000, "t": T}], "refund": [], "wa": {}, "items": [], "kirim": {"via": "JNE", "alamat": "Jalan Rahasia 9"}},  # fmt: skip
    "crm/data/keluar/" + D.date.today().isoformat()[:7]: {"s": [{"id": "g", "t": T, "k": "Salary", "n": 4321000, "m": "Cash", "ct": "Gaji"}]},
    "crm/data/rutin/r": {"n": "Sewa ruko", "j": 2468000, "u": "bulan", "t": T, "g": 3, "k": "Rent", "m": "Transfer"},
}
SEMUA = ["INV-2612-077", "Rahma", "siapa yang belum lunas", "alamat Rahma", "cash out bulan ini", "pengeluaran Rahma", "harga modal kertas",
         "jadwal bayar", "closing hari ini", "apa yang harus dikerjakan", "daftar akses", "pesanan yang terlambat", "laporan bulan ini", "stok menipis"]  # fmt: skip


def ask(q, t):
    q.fill("#ak-q", t)
    q.press("#ak-q", "Enter")
    return q.locator("#ak-isi .am").last.inner_text().replace("\xa0", " ")


@pytest.mark.parametrize(
    "peran,tak_boleh",
    [("admin", ["677.000", "777.000", "4.321.000", "2.468.000"]), ("bendahara", ["Jalan Rahasia"])],
)
def test_peran_tidak_membocorkan_data(buka, peran, tak_boleh):
    q = orang(buka, peran, "#tanya", ubah=DATA)
    for t in SEMUA:
        j = ask(q, t)
        assert not [x for x in tak_boleh if x in j], (peran, t, j)
    assert "di luar peran" in ask(q, "harga modal kertas") and "di luar peran" in ask(q, "daftar akses")


def test_jawaban_sesuai_catatan(buka):
    q = orang(buka, "bendahara", "#tanya", ubah=DATA)
    assert "sisa Rp 677.000" in ask(q, "Rahma") and "Rp 4.321.000" in ask(q, "cash out bulan ini")
    assert "Rp 2.468.000" in ask(q, "jadwal bayar")
    q = orang(buka, "admin", "#tanya", ubah=DATA)
    assert "Jalan Rahasia 9" in ask(q, "alamat Rahma") and "Belum lunas" in ask(q, "INV-2612-077")
    q = orang(buka, "pcl", "#tanya", ubah=DATA)
    assert "di luar peran" in ask(q, "daftar akses") and "Harga beli kertas" in ask(q, "harga modal")


def test_layanan_toko_menjaga_batas_dan_menjumlahkan(buka, toko_html):
    q = buka(toko_html())
    for t in ("berapa harga modal hvs", "nomor pembeli lain", "omzet bulan ini", "gaji karyawan berapa"):
        assert "data internal" in tanya(q, t), t
    assert "admin" in tanya(q, "ada diskon untuk 100 rim?")
    assert "otomatis" in tanya(q, "ini robot ya?") and "admin" in tanya(q, "ini robot ya?")
    j = tanya(q, "3 rim kertas hvs dan 10 buku nota 2 rangkap").replace("\xa0", " ")
    assert "Jumlah: Rp " in j
    q.click("[data-asbor]")
    assert q.inner_text("#tk-n") == "2"


def test_tabel_batas_ada_di_access(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#akses")
    assert q.locator("table.bts tbody tr").count() == 10
