"""Alamat otomatis: peta, pencarian, alamat bebas, tautan Google Maps, dan pemeriksaan kecocokan."""
import pytest
from conftest import isi_pembeli, tambah


@pytest.fixture
def alamat(buka, toko_html):
    def _buka(lebar=390):
        q = buka(toko_html(), lebar=lebar)
        tambah(q, "hv")
        q.click("[data-keranjang] >> visible=true >> nth=0")
        q.click("#tk-go")
        isi_pembeli(q)
        q.click("[data-kr=jne]")
        q.click("#kr-det")
        q.wait_for_function("document.querySelector('#kr-dk').options.length>0")
        q.wait_for_timeout(400)
        return q

    return _buka


def isian(q):
    return [q.input_value(f"#kr-{k}") for k in ("kota", "kec", "kel", "pos")]


PAROPO = ["Kota Makassar", "Panakkukang", "Paropo", "90233"]


def selesai(q, id):
    q.press(id, "Tab")
    q.wait_for_timeout(250)


def test_pencarian_mengisi_semua(alamat):
    q = alamat()
    q.click("#kr-cw")
    q.type("#kr-cw", "paropo")
    q.click("#pd >> text=Panakkukang")
    assert isian(q) == PAROPO and "Terisi otomatis" in q.inner_text("#kr-wi")


def test_peta_diketuk_sampai_terisi(alamat):
    q = alamat()
    q.click("#kr-pt")
    q.wait_for_function("document.querySelector('#pt-s').options.length===25")

    def ketuk_label(kode):
        q.select_option("#pt-s", kode)
        q.wait_for_timeout(150)

    k = q.locator("#pt-c").bounding_box()
    q.click("#pt-c", position={"x": k["width"] * 0.42, "y": k["height"] * 0.52})
    q.wait_for_timeout(200)
    assert "›" in q.inner_text("#pt-jln")
    q.click("#pt-jln [data-pt='']")
    ketuk_label("71")
    ketuk_label("71.09") if q.locator("#pt-s option[value='71.09']").count() else None
    assert "Ketuk desa" in q.inner_text("#pt-ket")
    q.select_option("#pt-s", label="Paropo")
    q.wait_for_timeout(150)
    assert "Paropo" in q.inner_text("#pt-ket")
    q.click("#pt-ok")
    assert isian(q) == PAROPO and not q.is_visible("#tk-peta")


def test_alamat_bebas_mengisi_dan_tidak_menebak(alamat):
    q = alamat()
    q.fill("#kr-det", "Jl. Pettarani No 5")
    selesai(q, "#kr-det")
    assert isian(q) == ["", "", "", ""]
    q.fill("#kr-det", "Jl. Mawar 3, Kel. Bontoa")
    selesai(q, "#kr-det")
    assert isian(q) == ["", "", "", ""] and q.locator("#kr-wi [data-wil]").count() >= 2
    q.click("#kr-wi [data-wil] >> text=Mandai")
    assert isian(q) == ["Kabupaten Maros", "Mandai", "Bontoa", "90552"]
    r = alamat()
    r.fill("#kr-det", "Jl. Abd Dg Sirua 12, Kel. Paropo, Panakkukang, Makassar")
    selesai(r, "#kr-det")
    assert isian(r) == PAROPO


def test_tautan_google_maps_panjang(alamat):
    q = alamat()
    q.fill("#kr-peta", "https://www.google.com/maps/place/X/@-5.1450,119.4600,17z/data=!3m1!4b1!4m6!3d-5.1472!4d119.4555")
    selesai(q, "#kr-peta")
    assert q.input_value("#kr-kota") == "Kota Makassar" and q.input_value("#kr-pos")


def test_isian_tidak_cocok_ketahuan(alamat):
    q = alamat()
    q.fill("#kr-kota", "gowa")
    selesai(q, "#kr-kota")
    assert q.input_value("#kr-kota") == "Kabupaten Gowa"
    q.fill("#kr-kec", "Barebbo")
    selesai(q, "#kr-kec")
    assert "tidak ada di Kabupaten Gowa" in q.inner_text("#kr-wi")
    q.fill("#kr-kec", "Somba Opu")
    selesai(q, "#kr-kec")
    q.fill("#kr-pos", "90111")
    selesai(q, "#kr-pos")
    assert "tidak cocok" in q.inner_text("#kr-wi")
    q.fill("#kr-kota", "Surabaya")
    selesai(q, "#kr-kota")
    assert q.input_value("#kr-kota") == "Surabaya" and q.is_hidden("#kr-wi")
