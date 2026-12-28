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


def toko_uji(toko_html):
    """Toko dengan harga dan stok tetap, supaya hitungan di tes ini tidak ikut berubah dengan produk contoh."""
    import build

    P = build.data_toko()["produk"]
    for p in P:
        p["contoh"] = False
        if p["id"] == "kn":
            p.update(price=40000, sisa=1000)
        if p["id"] == "nt":
            p.update(price=12000, sisa=None)
        if p["id"] == "sp":
            p.update(price=25000, sisa=None)
        if p["id"] == "hv":
            p.update(price=72000, sisa=60)
    return toko_html(produk=P)


@pytest.mark.parametrize(
    "t,ada,tidak",
    [
        ("kartu nama 2 box, spanduk 3x1 meter", ["Rp 80.000", "3 × 1 m", "Rp 75.000", "Rp 155.000"], []),
        ("spanduk 3x1 meter dan kartu nama 2 box", ["Rp 155.000"], []),
        ("kartu nama 2 box dan spanduk", ["Rp 80.000", "sebutkan ukurannya", "belum lengkap"], ["Jumlah: Rp"]),
        ("kartu nama 2 box dan nota", ["Rp 80.000", "sebutkan jumlahnya"], ["Jumlah: Rp"]),
        ("kartu nama, 2 box", ["Rp 80.000"], []),
        ("ada art paper?", ["Art paper tidak dijual lepas"], ["HVS"]),
        ("kertas a3 ada?", ["Ukuran A3 belum ada"], ["HVS"]),
        ("2 box kartu nama dan 100 lembar ivory", ["Rp 80.000", "Ivory tidak dijual lepas"], ["Jumlah: Rp"]),
        ("10 rim HVS A4 80 gsm dan 10 buku nota 2 rangkap", ["Rp 720.000", "Rp 120.000", "Rp 840.000"], []),
        ("brosur art paper", ["Brosur"], ["tidak dijual"]),
    ],
)
def test_semua_barang_ikut_dan_kertas_salah_tidak_ditawarkan(buka, toko_html, t, ada, tidak):
    q = buka(toko_uji(toko_html))
    j = tanya(q, t)
    assert all(x in j for x in ada), j
    assert not any(x in j for x in tidak), j


def test_campuran_dengan_spanduk_masuk_keranjang(buka, toko_html):
    q = buka(toko_uji(toko_html))
    tanya(q, "kartu nama 2 box, spanduk 3x1 meter 2 lembar")
    q.click("[data-asbor]")
    q.click("#as-isi [data-checkout]")
    t = q.inner_text("#co-item").replace("\xa0", " ")
    assert "3 × 1 m, 2 lembar" in t and "Rp 150.000" in t and "Rp 80.000" in t


def test_mengganti_jumlah_tidak_membuang_barang(buka, toko_html):
    q = buka(toko_uji(toko_html))
    tanya(q, "kertas hvs 3 rim")
    q.click("[data-asisi]")
    q.click("#as-isi [data-checkout]")
    k = q.locator('#co-item [data-tq="hv"]')
    k.fill("")
    assert k.is_visible() and q.inner_text("#tk-n") == "1"
    k.type("5")
    assert "360." in q.inner_text("#co-item")
    k.fill("")
    k.blur()
    q.wait_for_timeout(100)
    assert q.input_value('#co-item [data-tq="hv"]') == "5"
    k = q.locator('#co-item [data-tq="hv"]')
    k.fill("0")
    assert k.is_visible()
    k.blur()
    q.wait_for_timeout(100)
    assert q.locator('#co-item [data-tq="hv"]').count() == 0 or not k.is_visible()


def test_pembeli_diminta_mengirim_desain(buka, toko_html):
    q = buka(toko_uji(toko_html))
    tanya(q, "kertas hvs 3 rim")
    q.click("[data-asisi]")
    q.click("#as-isi [data-checkout]")
    assert q.locator("#co-ds").is_hidden()
    # Tanya disembunyikan selama checkout, jadi kembali belanja dulu
    q.click("[data-balik]")
    tanya(q, "kartu nama 2 box")
    q.locator("[data-asisi]").last.click()
    q.click("#as-isi [data-checkout] >> nth=-1")
    assert "Kartu nama 2 sisi" in q.inner_text("#co-ds")
