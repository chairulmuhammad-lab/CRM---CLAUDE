"""Mode siang putih sebagai bawaan, dan tombolnya menang atas pengaturan penampil."""
import pytest

PAKSA = {
    "tanpa paksaan": "0",
    "data-theme": "document.documentElement.dataset.theme='dark'",
    "gaya di root": "document.documentElement.style.colorScheme='dark'",
    "lembar gaya": "document.head.insertAdjacentHTML('beforeend','<style>:root{color-scheme:dark!important}</style>')",
}


@pytest.mark.parametrize("js", PAKSA.values(), ids=PAKSA.keys())
def test_tombol_mengganti_siang_dan_malam(buka, js):
    q = buka()
    q.evaluate(js)
    warna = lambda: q.evaluate("getComputedStyle(document.querySelector('#toko')).backgroundColor")
    assert warna() == "rgb(255, 255, 255)"
    q.click("#tk-mode")
    assert warna() == "rgb(26, 26, 26)"
    q.reload()
    q.wait_for_timeout(300)
    assert warna() == "rgb(26, 26, 26)"
    q.click("#tk-mode")
    assert warna() == "rgb(255, 255, 255)"
