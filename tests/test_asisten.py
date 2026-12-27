"""Asisten toko menjawab dari data yang tayang, dan slide produk berganti tanpa mengganggu."""
import re

import pytest


def tanya(q, t):
    if q.is_hidden("#tk-as"):
        q.click("#tk-asb")
    q.fill("#as-q", t)
    q.press("#as-q", "Enter")
    return q.locator("#as-isi .am").last.inner_text().replace("\xa0", " ")


@pytest.mark.parametrize(
    "t,isi",
    [
        ("spanduk 2,5x1 2 lembar", "Rp 125.000"),
        ("banner 300 x 100 cm", "Rp 75.000"),
        ("kertas hvs 3 rim", "Rp 216.000"),
        ("nota 5 buku", "minimum 10 buku"),
        ("brosur a5 berapa", "Stok habis"),
        ("alamat toko dimana", "belum tercantum"),
        ("berapa lama jadinya", "admin yang memastikan tanggalnya"),
        ("<img src=x onerror=alert(1)>", "admin yang bisa menjawab"),
    ],
)
def test_jawaban_sesuai_data(buka, toko_html, t, isi):
    q = buka(toko_html())
    assert isi in tanya(q, t)


def test_dari_asisten_ke_keranjang_dan_checkout(buka, toko_html):
    q = buka(toko_html(), lebar=375)
    tanya(q, "kertas hvs 3 rim")
    q.click("[data-asisi]")
    assert q.inner_text("#tk-n") == "1"
    q.click("#as-isi [data-checkout]")
    assert q.is_hidden("#tk-as") and "Rp 216." in q.inner_text("#co-tot")


def test_tombol_asisten_tetap_terlihat_saat_digulir(buka):
    q = buka(lebar=375)
    a = q.locator("#tk-asb").bounding_box()
    q.evaluate("scrollTo(0,1500)")
    q.wait_for_timeout(200)
    assert q.locator("#tk-asb").bounding_box() == a


def test_slide_berganti_dan_bisa_dihentikan(buka):
    q = buka()
    kini = lambda: q.inner_text(".hs.on strong")
    a = kini()
    q.mouse.move(5, 5)
    q.wait_for_timeout(6500)
    b = kini()
    assert a != b
    q.click("[data-gerak]")
    q.mouse.move(5, 5)
    q.wait_for_timeout(6500)
    assert kini() == b
    q.click("[data-hs='0']")
    assert kini() == a
    q.click(".hs.on")
    q.wait_for_timeout(200)
    assert q.inner_text("#tk-det h1") == a


def test_jumlah_di_bawah_minimum_diperingatkan_di_crm(buka):
    from test_alur_admin import crm

    q = crm(buka)
    q.click("[data-pesan]")
    q.fill('[data-q="nt"]', "3")
    assert "Nota NCR 2 rangkap minimum 10 buku" in q.inner_text("#wtot")


@pytest.mark.parametrize("lebar", [320, 390, 1440])
def test_sapaan_chat_utuh_dan_jaraknya_teratur(buka, toko_html, lebar):
    q = buka(toko_html(), lebar=lebar)
    q.click("#tk-asb")
    q.wait_for_timeout(400)
    isi = q.locator("#as-isi")
    assert isi.evaluate("e=>e.scrollTop===0&&e.scrollHeight<=e.clientHeight")
    assert q.locator("#as-isi button").count() == 3
    q.click("[data-askat=ritel]")
    # Pilihan pembeli hilang setelah dipakai, tombol berada di luar kotak pesan
    assert q.locator("[data-askat]").count() == 0 and q.locator("#as-isi .am button").count() == 0
    assert isi.evaluate("e=>e.scrollWidth<=e.clientWidth")
    tanya(q, "10 rim HVS dan 10 buku nota")
    assert isi.evaluate(
        "e=>{const s=[...e.querySelectorAll('.saya')].pop().getBoundingClientRect(),r=e.getBoundingClientRect();return s.top>=r.top&&s.bottom<=r.bottom}"
    )


@pytest.mark.parametrize("lebar", [320, 1440])
def test_wa_dan_tanya_sepasang_kuning_tanpa_kembaran(buka, toko_html, lebar):
    q = buka(toko_html(), lebar=lebar)
    a, b = q.locator("#tk-hub a").bounding_box(), q.locator("#tk-asb").bounding_box()
    assert a["height"] == b["height"] == 52 and a["y"] == b["y"] and abs(b["x"] - a["x"] - a["width"] - 10) < 1
    warna = q.evaluate("['#tk-hub a','#tk-asb'].map(x=>getComputedStyle(document.querySelector(x)).backgroundColor)")
    assert warna[0] == warna[1]
    assert q.locator("footer.kf button, footer.kf a").count() == 0
