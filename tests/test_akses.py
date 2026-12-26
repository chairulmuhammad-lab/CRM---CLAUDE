"""Pembeli hanya melihat toko; editor selain pemilik menunggu izin."""
import pytest

from conftest import dokumen_awal

IZIN = "(async()=>{const d=await claude.use('db'),k='crm/data/akses/u2';await d.doc(k).set({...__D[k],ok:%s})})()"


@pytest.mark.parametrize("hash", ["", "#toko", "#tarif", "#akses", "#toko-hv"])
def test_pembeli_hanya_melihat_toko(buka, hash):
    q = buka(hash=hash)
    assert q.is_visible("#toko") and not q.is_visible("#app")


def test_editor_baru_menunggu_izin_pemilik(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": False, "id": "u2"}, hash="#tarif")
    assert "perlu izin" in q.inner_text("#main h1")
    q.fill("#an", "Budi <i>")
    q.click("#fakses button")
    q.wait_for_timeout(300)
    assert "Budi <i>" in q.inner_text("#main")
    q.evaluate(IZIN % "true")
    q.wait_for_timeout(300)
    assert "Tarif" in q.inner_text("#main h1") and q.locator('a[href="#akses"]').count() == 0
    q.evaluate(IZIN % "false")
    q.wait_for_timeout(300)
    assert "Tarif" not in q.inner_text("#main h1")


def test_pemilik_melihat_menu_akses(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#akses")
    assert q.inner_text("#main h1") == "Akses CRM"


@pytest.mark.parametrize("lebar", [1440, 375])
def test_halaman_tidak_melebar(buka, lebar):
    q = buka(dok=dokumen_awal(), lebar=lebar, hash="#ringkasan")
    for menu in ("ringkasan", "pesanan", "checkout", "wa", "tagihan", "katalog", "stok", "kirim", "tarif"):
        q.evaluate("h=>location.hash=h", menu)
        q.wait_for_timeout(150)
        assert q.evaluate("document.documentElement.scrollWidth") == lebar, menu
