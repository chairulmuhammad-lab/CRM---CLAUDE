"""Dashboard: daftar kerja, kalender, dan analisa sama dengan catatannya, serta mengikuti peran."""
import datetime as D

from conftest import dokumen_awal
from test_akses import orang
from test_kasir_buku import ke

PEMILIK = {"pemilik": True, "id": "u1"}


def siang(n):
    return int(D.datetime.combine(D.date.today() + D.timedelta(days=n), D.time(12)).timestamp() * 1000)


def pesanan(i, terbit, target, tahap, total, bayar):
    return {"no": f"INV-{i}", "c": f"Nama {i} <b>", "job": "500 lembar", "st": tahap, "by": siang(target), "price": total,
            "ppn": 0, "total": total, "made": siang(terbit), "refund": [], "wa": {}, "items": [], "tel": "081230000001",
            "pays": [{"m": "Transfer", "n": bayar, "t": siang(terbit)}] if bayar else []}  # fmt: skip


def siapkan(buka, **k):
    dok = dokumen_awal() | {
        "crm/data/orders/a": pesanan("A", 0, -1, 1, 200000, 200000),
        "crm/data/orders/b": pesanan("B", -15, 5, 4, 300000, 0),
    }
    return buka(dok=dok, user=PEMILIK, hash="#ringkasan", **k)


def test_daftar_kerja_dan_kalender(buka):
    for lebar in (1366, 375):
        q = siapkan(buka, lebar=lebar)
        t = q.inner_text(".kj")
        assert "Kerjakan pesanan Nama A <b>" in t and "Terlambat 1 hari" in t and "Kirim pesan ke Nama B <b>" in t
        assert q.evaluate("document.documentElement.scrollWidth") == lebar
        assert "Batas tagihan" in q.inner_text(".kar") and "sisa Rp 300.000" in q.inner_text(".kar")
        assert "Rp 200.000" in q.inner_text("#cv")
        assert q.evaluate("[...document.querySelectorAll('.kag i')].filter(e=>e.checkVisibility()).every(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return a.right<=b.right+1&&a.left>=b.left-1})")
        kemarin = q.evaluate("new Date(Date.now()-864e5).toLocaleDateString('sv-SE')")
        if q.locator(f'[data-kalh="{kemarin}"]').count():
            q.click(f'[data-kalh="{kemarin}"]')
            assert "terlambat 1 hari" in q.inner_text(".kar")
            q.click(".kar [data-inv]")
            assert "INV-A" in q.inner_text("#dlg")


def test_ganti_bulan_dan_buka_laporan(buka):
    q = siapkan(buka)
    awal = q.inner_text(".kah h2")
    n = q.locator("[data-kalh]").count()
    assert 28 <= n <= 31
    q.click('[data-kalb="-1"]')
    assert q.inner_text(".kah h2") != awal and q.evaluate("document.activeElement.dataset.kalb") == "-1"
    q.click('[data-kalb="0"]')
    assert q.inner_text(".kah h2") == awal
    q.click("[data-kalk]")
    q.wait_for_timeout(300)
    assert q.inner_text("#main h1") == "Bookkeeping" and "Rp 200.000" in q.inner_text(".a3")


def test_uang_hanya_untuk_peran_yang_berhak(buka):
    q = orang(buka, "admin", "#ringkasan")
    assert q.locator(".kag").count() == 1 and q.locator("#cv,.ku,[data-kalk]").count() == 0
    q = orang(buka, "bendahara", "#ringkasan")
    assert q.locator("#cv,.uh,.an").count() >= 1 or "Belum ada uang" in q.inner_text("#main")
    ke(q, "ringkasan")
