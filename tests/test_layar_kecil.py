"""Tampilan HP dan tablet: menu, papan pesanan, ringkasan checkout, dan tombol gerak."""
from conftest import dokumen_awal, tambah


def test_menu_hp_lima_tombol_dan_sisanya_di_lainnya(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#ringkasan", lebar=375)
    terlihat = lambda: q.evaluate("[...document.querySelectorAll('#nav a,#nav button')].filter(e=>e.checkVisibility()).length")
    assert terlihat() == 5
    q.click("[data-lain]")
    assert terlihat() == 19
    q.click('#nav a[href="#stok"]')
    q.wait_for_timeout(200)
    assert terlihat() == 5
    assert q.inner_text("#main h1") == "Stock"


def test_ringkasan_checkout_dilipat_di_hp(buka):
    q = buka(lebar=375)
    tambah(q, "hv")
    q.evaluate("document.querySelector('#tk-go').click()")
    assert not q.is_visible("#co-sum")
    assert q.is_visible("#co-tot")
    q.click("[data-lipat]")
    assert q.is_visible("#co-sum")


def test_halaman_produk_tidak_tertutup_dan_gerak_bisa_berhenti(buka):
    q = buka(lebar=375)
    tambah(q, "hv")
    q.evaluate("location.hash='toko-nt'")
    q.wait_for_timeout(300)
    assert not q.is_visible("#tk-bar")
    jalur, gambar = q.locator("#tk-det .rm").bounding_box(), q.locator("#tk-det .dp").bounding_box()
    assert gambar["y"] + gambar["height"] <= jalur["y"]
    q.click(".dp [data-gerak]")
    assert q.evaluate("getComputedStyle(document.querySelector('.dp .mv')).animationPlayState") == "paused"


def test_crm_memenuhi_layar_lebar(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#pesanan", lebar=1919)
    kanan = q.evaluate("innerWidth-document.querySelector('#main .kan').getBoundingClientRect().right")
    assert kanan <= 60


def test_ikon_wa_dan_asisten_ke_whatsapp(buka):
    q = buka(lebar=375)
    assert q.inner_text("#tk-hub").strip() == "WA"
    assert q.get_attribute("#tk-hub a", "href") == "https://wa.me/6281200000000"
    q.evaluate("location.hash='toko-nt'")
    q.wait_for_timeout(300)
    q.click("#tk-asb")
    q.fill("#as-q", "bisa cetak mug?")
    q.press("#as-q", "Enter")
    assert "admin yang bisa menjawab" in q.inner_text("#as-isi")
    q.click("#as-isi [data-aswa]")
    tautan = q.eval_on_selector_all("#tk-topik a", "e=>e.map(x=>decodeURIComponent(x.href))")
    assert len(tautan) == 6 and "Saya mau bertanya: bisa cetak mug?" in tautan[0]
    assert all(x.startswith("https://wa.me/6281200000000?text=Halo Pallontara.") and "Nota NCR 2 rangkap" in x for x in tautan)
    q.click("#tk-tny [data-tutup]")
    assert not q.is_visible("#tk-tny")


def test_menu_komputer_ringkas(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#ringkasan", lebar=1366)
    menu = lambda: q.evaluate("[...document.querySelectorAll('#nav a')].filter(e=>e.checkVisibility()).map(e=>e.hash.slice(1))")
    harian = ["ringkasan", "tanya", "tim", "kasir", "wa", "tagihan", "pesanan", "keluar", "buku", "stok"]
    assert menu() == harian + ["akses"]
    q.click("[data-lain]")
    assert len(menu()) == 16
    q.click('#nav a[href="#katalog"]')
    q.wait_for_timeout(200)
    assert q.inner_text("#main h1") == "Catalog" and len(menu()) == 16
    q.click('#nav a[href="#kasir"]')
    q.wait_for_timeout(200)
    assert menu() == harian + ["akses"]


def test_mulai_dari_dashboard(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#ringkasan")
    assert "Tarif cetak" not in q.inner_text("#main") and "Produk asli" in q.inner_text("#main")
    q.click("#main [data-pesan]")
    assert q.is_visible("#fwa")
    q.click("#dlg [data-x]")
    q.click('#main [data-go="kasir"]')
    q.wait_for_timeout(200)
    assert q.inner_text("#main h1") == "Cashier"


def test_kotak_jumlah_stok_sejajar(buka):
    for lebar in (1366, 375):
        q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#stok", lebar=lebar)
        kiri = q.evaluate("[...document.querySelectorAll('[data-ks]')].map(e=>Math.round(e.getBoundingClientRect().left))")
        assert len(kiri) >= 3 and len(set(kiri)) == 1, kiri


def test_logo_dan_access_diam_saat_menu_digulir(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#katalog", lebar=1366)
    q.set_viewport_size({"width": 1366, "height": 560})
    q.wait_for_timeout(200)
    letak = lambda: q.evaluate("['.logo','#nav a[href=\"#akses\"]','#nav [data-bhs]','#nav [data-mode]'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().top))")
    q.reload()
    q.wait_for_timeout(500)
    assert q.evaluate("document.querySelector('#nav [aria-current]').getBoundingClientRect().bottom <= document.querySelector('#nav .gm').getBoundingClientRect().bottom")
    q.evaluate("document.querySelector('#nav .gm').scrollTop=0")
    awal = letak()
    assert awal[0] >= 0 and awal[3] < 560
    q.hover("#nav .gm")
    q.mouse.wheel(0, 400)
    q.wait_for_timeout(300)
    gulir = q.evaluate("document.querySelector('#nav .gm').scrollTop")
    assert gulir > 50 and letak() == awal
    q.click("#nav [data-mode]")
    assert q.evaluate("document.querySelector('#nav .gm').scrollTop") == gulir
    q.evaluate("scrollTo(0,500)")
    q.wait_for_timeout(200)
    assert letak() == awal


def test_isi_more_terlihat_di_layar_pendek(buka):
    q = buka(dok=dokumen_awal(), hash="#kasir")
    q.set_viewport_size({"width": 1366, "height": 640})
    q.click("#nav [data-lain]")
    assert q.evaluate(
        "[...document.querySelectorAll('#nav a.jr')].every((e) => {"
        "const r = e.getBoundingClientRect();"
        "return e.contains(document.elementFromPoint(r.left + 40, r.top + r.height / 2)); })"
    )


def test_harga_ongkir_tidak_terpotong_di_hp(buka, toko_html):
    import json, re, time

    from conftest import isi_pembeli, tambah
    from test_checkout import tarif_kargo

    data = json.loads(re.search(r'id="toko-data">(.*?)</script>', toko_html(), re.S)[1])
    q = buka(toko_html(kirim={**data["kirim"], "tarif": tarif_kargo(int(time.time() * 1000))}))
    tambah(q, "hv")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click("[data-kr=jne]")
    for id, isi in (("kota", "kab. bone"), ("kec", "Barebbo"), ("det", "Jl. Uji 1")):
        q.fill(f"#kr-{id}", isi)
    for lebar in (320, 375, 768):
        q.set_viewport_size({"width": lebar, "height": 800})
        assert q.evaluate("document.documentElement.scrollWidth <= innerWidth"), lebar
        assert q.evaluate("[...document.querySelectorAll('#kr-tar strong')].every(e => e.scrollWidth <= e.clientWidth + 1)"), lebar
    q.set_viewport_size({"width": 375, "height": 800})
    q.locator("#kr-tar").screenshot(path="/tmp/hp.png")
