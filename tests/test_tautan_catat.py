"""Tautan catat di pesan WhatsApp membuka formulir pesanan yang sudah terisi di CRM."""
import re

from conftest import dokumen_awal, teks_wa
from test_checkout import pesan

ADMIN = {"pemilik": True, "id": "u1"}


def tautan(q):
    return re.search(r"catat di CRM:\nhttps://claude\.ai/artifact/\w+(#catat-[\w-]+)$", teks_wa(q))[1]


def test_sekali_tekan_formulir_terisi_dan_invoice_dibuat(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto)
    t, wa = tautan(q), teks_wa(q)
    assert len(t) < 700
    a = buka(dok=dokumen_awal(), user=ADMIN, hash=t)
    assert a.input_value("#wc") == "Ani" and a.input_value("#wt") == "081200001111"
    assert a.input_value('[data-q="hv"]') == "1" and a.input_value('[data-q="nt"]') == "10"
    total = re.search(r"Total bayar: (Rp [\d.]+)", wa)[1]
    assert total in a.inner_text("#wtot")
    assert "berbeda" not in a.inner_text("#wi")
    assert a.evaluate("location.hash") == "#wa"
    a.click("#fwa .act button >> nth=0")
    a.evaluate("location.hash='tagihan'")
    a.wait_for_timeout(300)
    assert "Ani" in a.inner_text("#rows") and "Cek pembayaran" in a.inner_text("#rows")
    a.evaluate("h=>location.hash=h", t)
    a.wait_for_timeout(400)
    assert "sudah dicatat sebagai" in a.inner_text("#wi")


def test_kiriman_kurir_ikut_terisi(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto, kurir="jne")
    a = buka(dok=dokumen_awal(), user=ADMIN, hash=tautan(q))
    assert a.input_value("#wv").startswith("JNE")
    assert "Jl. Uji 1" in a.input_value("#wa-al")
    ongkir = re.search(r"Ongkir: Rp ([\d.]+)", teks_wa(q))[1].replace(".", "")
    assert a.input_value("#wo") == ongkir


def test_bukan_admin_dan_tautan_rusak(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto)
    b = buka(hash=tautan(q))
    assert b.is_visible("#toko") and not b.is_visible("#fwa")
    a = buka(dok=dokumen_awal(), user=ADMIN, hash="#catat-" + "x" * 40)
    assert "tidak terbaca" in a.inner_text("#toast") and not a.is_visible("#fwa")
