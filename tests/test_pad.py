"""Tampilan di pad dan HP: tidak ada yang melebar, terpotong, atau menutupi harga."""
import pytest
from conftest import dokumen_awal

PEMILIK = {"pemilik": True, "id": "u1"}


@pytest.mark.parametrize("lebar", [768, 1024])
@pytest.mark.parametrize("menu", ["buku", "stok"])
def test_angka_besar_tidak_melebar_di_pad(buka, lebar, menu):
    import time

    t = int(time.time() * 1000)
    h = time.strftime("%Y-%m-%d")
    d = dokumen_awal() | {
        f"crm/data/kasir/{h}": {"s": [{"id": "a", "t": t, "it": [{"n": "Cetak", "u": "", "p": 121315941, "q": 1}], "tot": 121315941, "ppn": 0, "m": "Cash", "stok": []}]},
        f"crm/data/gerak/{h}": {"s": [{"t": t, "k": "papers/ap150", "n": "Art paper 150 gsm", "u": "lembar", "q": 5000000, "s": 5001500, "j": "Stock in", "r": "", "c": "", "i": "", "o": "Pemilik"}]},
    }
    q = buka(dok=d, user=PEMILIK, hash="#" + menu, lebar=lebar)
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if menu == "buku":
        assert q.evaluate("[...document.querySelectorAll('.ang b')].every(b=>b.scrollWidth<=b.parentElement.clientWidth)")
    assert q.evaluate("(b=>b.getBoundingClientRect().right<=document.querySelector('#app aside').getBoundingClientRect().right)(document.querySelector('#app nav [data-mode]'))")


def test_wa_dan_tanya_tidak_menutupi_panel_keranjang(buka):
    q = buka(lebar=375)
    q.locator("article [data-tp]").first.click()
    q.wait_for_timeout(300)
    assert q.locator(".dok").is_hidden()
    q.click("#tk-msk .tt")
    assert q.locator(".dok").is_visible()
