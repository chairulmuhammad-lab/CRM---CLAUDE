"""Stok toko mengikuti CRM, dan pembeli tidak dirugikan saat stok berubah."""
from pathlib import Path
from urllib.parse import unquote, urlparse

from conftest import data_terbit, dokumen_awal, isi_pembeli, tambah

JEDA = 11000  # stok terbit sekitar 9 detik setelah perubahan terakhir


def sisa_terbit(q):
    return {p["id"]: p["sisa"] for p in data_terbit(q.evaluate("window.__terbit.at(-1)"))["produk"]}


def ubah(q, id, nilai):
    q.fill(id, nilai)
    q.press(id, "Tab")
    q.evaluate("document.activeElement.blur()")


def test_tidak_terbit_saat_halaman_dibuka(buka):
    q = buka(dok=dokumen_awal(), hash="#stok")
    q.wait_for_timeout(JEDA)
    assert q.evaluate("window.__terbit.length") == 0


def test_tambah_kertas_menambah_stok_toko(buka):
    q = buka(dok=dokumen_awal(), hash="#stok")
    ubah(q, "#s-ac260", "300")
    q.wait_for_timeout(JEDA)
    assert sisa_terbit(q)["kn"] == 300


def test_pesanan_mengurangi_stok_toko(buka):
    q = buka(dok=dokumen_awal(), hash="#wa")
    q.click("[data-pesan]")
    q.fill("#wp", "Nama: Ani\nWhatsApp: 081200001111\n\nHVS [HV-A480]\nJumlah: 5 rim")
    q.click("#fwa button")
    q.wait_for_timeout(JEDA)
    assert sisa_terbit(q)["hv"] == 20


def test_rekening_menunggu_tombol(buka):
    q = buka(dok=dokumen_awal(), hash="#katalog")
    ubah(q, "#g-bank", "Setengah")
    q.wait_for_timeout(JEDA)
    assert q.evaluate("window.__terbit.length") == 0


def test_perbarui_toko_menerbitkan_halaman_yang_sama(buka):
    q = buka(dok=dokumen_awal(), hash="#katalog")
    ubah(q, "#g-usaha", "Toko Uji")
    q.wait_for_timeout(300)
    q.click("[data-terbit]")
    q.wait_for_timeout(400)
    html = q.evaluate("window.__terbit.at(-1)")
    assert data_terbit(html)["usaha"] == "Toko Uji"
    toko = buka(html)
    assert toko.inner_text("#tk-nama") == "Toko Uji"


def test_keranjang_disesuaikan_dengan_stok(buka, toko_html):
    q = buka(toko_html())
    tambah(q, "hv")
    q.fill("article [data-tq=hv]", "999")
    q.press("article [data-tq=hv]", "Tab")
    assert q.input_value("article [data-tq=hv]") == "25"


def test_jumlah_dikunci_setelah_metode_bayar_dipilih(buka, toko_html):
    html = toko_html()
    q = buka(html)
    q.click("article [data-tp=hv]")
    q.click("#tk-msk [data-checkout]")
    isi_pembeli(q)
    q.click("[data-kr=ambil]")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.wait_for_timeout(500)
    # stok habis saat pembeli mungkin sudah transfer: halaman yang sama terbit ulang dengan stok 0
    data = data_terbit(html)
    next(p for p in data["produk"] if p["id"] == "hv")["sisa"] = 0
    Path(unquote(urlparse(q.url).path)).write_text(toko_html(produk=data["produk"]))
    q.reload()
    q.wait_for_timeout(400)
    assert q.input_value("#co-item [data-tq=hv]") == "1"
    assert "tinggal 0" in q.inner_text("#co-stok")


def test_nama_diubah_sekali_untuk_crm_dan_toko(buka):
    q = buka(dok=dokumen_awal(), hash="#katalog")
    ubah(q, "#g-bank", "Setengah")
    ubah(q, "#g-usaha", "Nama Baru")
    q.wait_for_timeout(300)
    assert q.inner_text("#crm-nama") == "Nama Baru"
    q.wait_for_timeout(JEDA)
    data = data_terbit(q.evaluate("window.__terbit.at(-1)"))
    assert data["usaha"] == "Nama Baru" and data["bank"] == ""


def test_setujui_semua_produk_asumsi(buka):
    from conftest import dokumen_awal

    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#katalog")
    assert "5 produk masih asumsi" in q.inner_text("#main")
    q.click("[data-sah]")
    q.click("[data-sahya]")
    q.wait_for_timeout(400)
    D = q.evaluate("window.__D")
    assert not any(v.get("contoh") for k, v in D.items() if k.startswith("crm/data/catalog/"))
    assert "masih asumsi" not in q.inner_text("#main")
