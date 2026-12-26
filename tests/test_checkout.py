"""Alur pembeli dari keranjang sampai pesannya tercatat di CRM."""
import re

from conftest import dokumen_awal, isi_pembeli, tambah, teks_wa


def pesan(q, foto, kurir="ambil"):
    tambah(q, "hv")
    tambah(q, "nt")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click(f"[data-kr={kurir}]")
    if kurir != "ambil":
        for id, isi in (("kota", "kab. bone"), ("kec", "Barebbo"), ("det", "Jl. Uji 1")):
            q.fill(f"#kr-{id}", isi)
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.set_input_files("#co-file", foto)
    q.wait_for_selector("#co-bk img")


def test_total_memuat_kode_unik_dan_bertahan_setelah_muat_ulang(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto)
    total = int(re.search(r"Total bayar: Rp ([\d.]+)", teks_wa(q))[1].replace(".", ""))
    kode = int(re.search(r"Kode unik: (\d+)", teks_wa(q))[1])
    assert 101 <= kode <= 999 and total == 72000 + 10 * 18000 + kode
    q.wait_for_timeout(400)
    q.reload()
    q.wait_for_selector("#co-bk img")
    assert f"Kode unik: {kode}" in teks_wa(q)


def test_bukti_dihapus_jika_total_berubah(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto)
    q.click("#co-item [data-tp=hv]")
    assert q.locator("#co-bk img").count() == 0


def test_langkah_checkout_terkunci_sampai_lengkap(buka, toko_html):
    q = buka(toko_html())
    q.click("article [data-tp=hv]")
    q.click("#tk-msk [data-checkout]")
    q.click('[data-lanjut="2"]')
    assert "nama" in q.inner_text("#er1") and not q.is_visible("#ls2 .sb")


def test_pesan_wa_terbaca_crm_sampai_lunas(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto)
    teks = teks_wa(q)
    crm = buka(dok=dokumen_awal(), hash="#wa")
    crm.click("[data-pesan]")
    crm.fill("#wp", teks)
    assert crm.input_value("#wc") == "Ani" and "2 produk terbaca" in crm.inner_text("#wi")
    crm.click("#fwa button")
    crm.wait_for_timeout(300)
    crm.click("[data-pesan]")
    crm.fill("#wp", teks)
    assert "sudah dicatat" in crm.inner_text("#wi")
    crm.click("#dlg [data-x]")
    crm.evaluate("location.hash='tagihan'")
    crm.wait_for_timeout(300)
    crm.click("[data-pay]")
    crm.check("#fpay input[type=checkbox]")
    crm.click("#fpay button")
    crm.wait_for_timeout(300)
    assert "Paid" in crm.inner_text("#rows")


def test_ongkir_ikut_total_dan_perubahannya_ketahuan(buka, toko_html, foto):
    q = buka(toko_html())
    pesan(q, foto, "jne")
    teks = teks_wa(q)
    # 2.495 g + 10 x 100 g = 3,495 kg, dihitung 4 kg
    assert "Berat: 4 kg" in teks and "Ongkir: Rp 80.000" in teks
    dok = dokumen_awal()
    dok["crm/data/ongkir/x"] = {"kur": "jne", "lay": "REG", "kota": "Kabupaten Bone", "kec": "", "kg": 20000, "est": "", "tgl": q.evaluate("Date.now()")}
    crm = buka(dok=dok, hash="#wa")
    crm.click("[data-pesan]")
    crm.fill("#wp", teks)
    assert "tidak cocok" not in crm.inner_text("#wi")
    crm.fill("#wp", teks.replace("Ongkir: Rp 80.000", "Ongkir: Rp 5.000"))
    assert "Ongkirnya tidak cocok" in crm.inner_text("#wi")


def test_kurir_tanpa_tarif_tidak_bisa_dibayar(buka, toko_html):
    q = buka(toko_html())
    q.click("article [data-tp=hv]")
    q.click("#tk-msk [data-checkout]")
    isi_pembeli(q)
    q.click("[data-kr=tiki]")
    for id in ("kota", "kec", "det"):
        q.fill(f"#kr-{id}", "Kabupaten Bone")
    assert "belum tersedia" in q.inner_text("#kr-tar") and q.is_visible("#kr-tanya")
    q.click('[data-lanjut="3"]')
    assert not q.is_visible("#co-wa")


def test_pesan_galat_menyebut_isian_yang_kosong(buka, toko_html):
    q = buka(toko_html())
    tambah(q, "hv")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click("[data-kr=jne]")
    q.fill("#kr-kota", "kab. bone")
    q.fill("#kr-det", "Jl. Uji 1")
    q.click('[data-lanjut="3"]')
    assert q.inner_text("#er2") == "Lengkapi dulu: kecamatan."
