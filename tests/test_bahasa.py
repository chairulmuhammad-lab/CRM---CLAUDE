"""Pilihan bahasa IN dan EN: berganti, diingat, bisa kembali, dan pesan WhatsApp tetap bahasa Indonesia."""
import build
from conftest import dokumen_awal, isi_pembeli, tambah, teks_wa
from test_alur_admin import catat, crm, dok_pesanan
from test_kasir_buku import buka_crm, ke
from test_tautan_catat import ADMIN


def pilih(q, k):
    q.click(f"[data-bhs={k}] >> visible=true")
    q.wait_for_timeout(100)


def semua_teks(q):
    return q.evaluate("document.body.innerText + [...document.querySelectorAll('[placeholder],[aria-label]')].map(e=>(e.placeholder||'')+'|'+(e.getAttribute('aria-label')||'')).join()")


def test_toko_berganti_diingat_dan_kembali(buka):
    q = buka()
    awal = semua_teks(q)
    assert "Belanja sekarang" in awal
    pilih(q, "en")
    assert "Shop now" in q.inner_text("#toko") and "Belanja sekarang" not in q.inner_text("#toko")
    assert q.get_attribute("html", "lang") == "en"
    assert q.get_attribute(".bhv >> visible=true", "aria-checked") == "true"
    q.reload()
    q.wait_for_timeout(400)
    assert "Shop now" in q.inner_text("#toko")
    pilih(q, "in")
    assert semua_teks(q) == awal and q.get_attribute("html", "lang") == "id"


def test_pesan_wa_tetap_indonesia_dan_terbaca_crm(buka, toko_html, foto):
    q = buka(toko_html())
    pilih(q, "en")
    tambah(q, "hv")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click("[data-kr=ambil]")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.set_input_files("#co-file", foto)
    q.wait_for_selector("#co-bk img")
    teks = teks_wa(q)
    assert "Kode pesanan: TK-" in teks and "Nama: Ani" in teks and "Total bayar: Rp" in teks
    a = crm(buka)
    pilih(a, "en")
    catat(a, teks)
    o = dok_pesanan(a)
    assert len(o) == 1 and o[0]["c"] == "Ani" and o[0]["items"][0]["q"] == 1


def test_laporan_bos_dan_data_tidak_ikut_berubah(buka):
    q = buka_crm(buka)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    ke(q, "buku")
    q.click("[data-kbos]")
    indonesia = q.input_value("#tx")
    q.click("#dlg [data-x]")
    data = q.evaluate("JSON.stringify(window.__D)")
    pilih(q, "en")
    q.click("[data-kbos]")
    assert q.input_value("#tx") == indonesia
    assert "Open WhatsApp" in q.inner_text("#dlg") or "Copy message" in q.inner_text("#dlg")
    q.click("#dlg [data-x]")
    assert q.evaluate("JSON.stringify(window.__D)") == data


def test_crm_hp_menu_tetap_terbuka_saat_ganti_bahasa(buka):
    q = buka(dok=dokumen_awal(), user=ADMIN, hash="#ringkasan", lebar=375)
    q.click("[data-lain]")
    pilih(q, "en")
    assert q.is_visible("[data-bhs=in] >> visible=true")
    q.click('#nav a[href="#pesanan"]')
    q.wait_for_timeout(200)
    assert "Move each job on" in q.inner_text("#main")


def test_kamus_lengkap_bentuknya():
    for a, b in build.kamus():
        assert a.strip() and b.strip()
        assert a.count("{}") == b.count("{") , a
