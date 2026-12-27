"""Pembeli hanya melihat toko; editor selain pemilik menunggu izin."""
import pytest

from conftest import tutup_pesan, dokumen_awal

IZIN = "(async()=>{const d=await claude.use('db'),k='crm/data/akses/u2';await d.doc(k).set({n:'Budi',t:1,p:'pcl',ok:%s})})()"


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
    assert "Rates" in q.inner_text("#main h1") and q.locator('a[href="#akses"]').count() == 0
    q.evaluate(IZIN % "false")
    q.wait_for_timeout(300)
    assert "Tarif" not in q.inner_text("#main h1")


def test_pemilik_melihat_menu_akses(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#akses")
    assert q.inner_text("#main h1") == "Access"


def orang(buka, p, hash="", lebar=1440, ubah=None):
    dok = dokumen_awal() | {"crm/data/akses/u2": {"n": "Budi", "t": 1, "p": p, "ok": True}}
    dok["crm/data/orders/o1"] = {
        "no": "INV-1", "c": "Sari", "tel": "081234567890", "job": "Kertas", "st": 0, "by": 1, "price": 1000, "ppn": 0,
        "total": 1000, "made": 1, "pays": [], "refund": [], "wa": {}, "items": [],
    }  # fmt: skip
    return buka(dok=dok | (ubah or {}), user={"pemilik": False, "id": "u2"}, hash=hash, lebar=lebar)


MENU = {
    "admin": ["ringkasan", "tanya", "tim", "kasir", "wa", "pesanan", "stok", "kirim", "checkout", "kontak"],
    "bendahara": ["ringkasan", "tanya", "tim", "wa", "tagihan", "keluar", "buku"],
    "pcl": [
        "ringkasan", "tanya", "tim", "kasir", "wa", "tagihan", "pesanan", "keluar", "buku", "stok", "katalog", "kirim",
        "checkout", "tarif", "kontak",
    ],
}  # fmt: skip


@pytest.mark.parametrize("lebar", [1440, 375])
@pytest.mark.parametrize("p", MENU)
def test_tiap_peran_hanya_melihat_menunya(buka, p, lebar):
    q = orang(buka, p, lebar=lebar)
    ada = q.eval_on_selector_all("#nav a", "e=>e.map(x=>x.getAttribute('href').slice(1))")
    assert sorted(ada) == sorted(MENU[p])
    assert q.locator("#nav [data-lain]").count() == 1
    for m in set(MENU["pcl"]) | {"akses"}:
        q.evaluate("h=>location.hash=h", m)
        q.wait_for_timeout(120)
        kini = q.eval_on_selector_all("#nav [aria-current]", "e=>e.map(x=>x.getAttribute('href').slice(1))")
        assert kini == [m if m in MENU[p] else "ringkasan"]
        assert q.evaluate("document.documentElement.scrollWidth") == lebar


def test_admin_tidak_bisa_mencatat_pembayaran(buka):
    q = orang(buka, "admin", "#pesanan")
    assert q.locator("[data-next=o1]").count() == 1 and q.locator("[data-pay]").count() == 0
    q.click("[data-next=o1]")
    q.wait_for_timeout(200)
    assert "Belum dibayar" in q.inner_text("#dlg") and q.locator("#dlg [data-pay]").count() == 0


def test_bendahara_mencatat_pembayaran_tetapi_tidak_pesanan(buka):
    q = orang(buka, "bendahara", "#tagihan")
    q.click("[data-pay=o1] >> visible=true")
    q.fill("#amt", "1000")
    q.check("#fpay input[type=checkbox]")
    q.click("#fpay button >> nth=0")
    tutup_pesan(q)
    q.wait_for_function("__D['crm/data/orders/o1'].pays.length===1")
    q.evaluate("location.hash='ringkasan'")
    q.wait_for_timeout(200)
    assert q.locator("[data-pesan],[data-next],[data-terbit]").count() == 0


def test_pcl_mengubah_harga_tetapi_tidak_rekening(buka):
    q = orang(buka, "pcl", "#katalog")
    assert q.locator("#main [data-kat]").count() > 1
    assert q.evaluate("[...document.querySelectorAll('#main input[data-c]')].every(e=>e.disabled)")
    q.evaluate("location.hash='tarif'")
    q.wait_for_timeout(200)
    assert q.evaluate("[...document.querySelectorAll('#main [data-r]')].every(e=>e.disabled)")


def test_pemilik_memberi_dan_mengganti_peran(buka):
    dok = dokumen_awal() | {"crm/data/minta/u2": {"n": "Budi", "t": 1}}
    q = buka(dok=dok, user={"pemilik": True, "id": "u1"}, hash="#akses")
    q.select_option("#pr-u2", "bendahara")
    q.click("[data-izin=u2]")
    q.wait_for_timeout(300)
    baca = lambda: q.evaluate("__D['crm/data/akses/u2']")
    assert (baca()["p"], baca()["ok"]) == ("bendahara", True)
    assert q.evaluate("__D['crm/data/minta/u2']") is None
    q.select_option("#pr-u2", "pcl")
    q.wait_for_timeout(300)
    assert baca()["p"] == "pcl" and baca()["ok"]
    q.click("[data-cabut=u2]")
    q.wait_for_timeout(300)
    assert not baca()["ok"]


@pytest.mark.parametrize("lebar", [1440, 375])
def test_halaman_tidak_melebar(buka, lebar):
    q = buka(dok=dokumen_awal(), lebar=lebar, hash="#ringkasan")
    for menu in ("ringkasan", "pesanan", "checkout", "wa", "tagihan", "katalog", "stok", "kirim", "tarif"):
        q.evaluate("h=>location.hash=h", menu)
        q.wait_for_timeout(150)
        assert q.evaluate("document.documentElement.scrollWidth") == lebar, menu
