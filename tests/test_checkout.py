"""Alur pembeli dari keranjang sampai pesannya tercatat di CRM."""
import re

from conftest import tutup_pesan, dokumen_awal, isi_pembeli, tambah, teks_wa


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
    tutup_pesan(crm)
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


def test_spanduk_memakai_ukuran_sampai_ke_crm(buka, toko_html, foto):
    q = buka(toko_html(), lebar=375)
    q.click("article [data-w=sp] [data-lihat]")
    q.click("#td-m")
    assert "Isi panjang" in q.inner_text("#uk-h") and q.is_hidden("#tk-msk")
    q.fill("#uk-p", "2.5")
    q.fill("#uk-l", "1")
    assert q.inner_text("#uk-h") == "Luas 2,5 m², dihitung 3 m²" and q.inner_text("#td-s") == "Rp 75.000"
    q.fill("#uk-n", "100")
    assert "Stok bahan tinggal 100 m²" in q.inner_text("#uk-h")
    q.fill("#uk-n", "2")
    q.fill("#uk-t", "DISKON 20%")
    q.click("#td-b")
    assert "2,5 × 1 m, 2 lembar" in q.evaluate("document.querySelector('#co-item').textContent")
    isi_pembeli(q)
    q.click("[data-kr=ambil]")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.set_input_files("#co-file", foto)
    q.wait_for_selector("#co-bk img")
    teks = teks_wa(q)
    assert "Jumlah: 5 m² × Rp 25.000 = Rp 125.000" in teks and "Catatan: Spanduk flexi: 2,5 × 1 m, 2 lembar. Tulisan: DISKON 20%" in teks
    q.wait_for_timeout(400)
    q.reload()
    q.wait_for_selector("#co-bk img")
    assert "Tulisan: DISKON 20%" in teks_wa(q)
    from test_tautan_catat import ADMIN, tautan

    a = buka(dok=dokumen_awal(), user=ADMIN, hash=tautan(q))
    a.click("#fwa .act button >> nth=0")
    a.wait_for_timeout(400)
    a.evaluate("location.hash='pesanan'")
    a.wait_for_timeout(200)
    assert "2,5 × 1 m, 2 lembar" in a.inner_text(".job") and "DISKON 20%" in a.inner_text(".job")


def test_ukuran_bisa_diubah_dan_dihapus(buka, toko_html):
    q = buka(toko_html())
    q.click("article [data-w=sp] [data-lihat]")
    q.fill("#uk-p", "3")
    q.fill("#uk-l", "1")
    q.click("#td-m")
    q.click("#tk-msk [data-mtutup] >> nth=0")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-isi [data-w=sp] [data-lihat]")
    assert q.input_value("#uk-p") == "3" and not q.is_visible("#tk-cart")
    q.fill("#uk-l", "2")
    q.click("#td-m")
    assert "6 m²" in q.inner_text("#tk-msk")
    q.click("#tk-msk [data-mtutup] >> nth=0")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-isi [data-buang=sp]")
    assert "Keranjang masih kosong" in q.inner_text("#tk-isi")


def test_pilihan_kota_bisa_diganti_langsung_dan_ikut_mode(buka, toko_html):
    q = buka(toko_html(), lebar=375)
    tambah(q, "hv")
    q.click("[data-keranjang] >> visible=true >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click("[data-kr=jne]")
    q.click("#kr-kota")
    semua = q.locator("#pd [role=option]").count()
    assert semua > 20 and q.locator("#pd").bounding_box()["height"] <= 240
    q.click("#pd >> text=Kabupaten Bone")
    assert q.input_value("#kr-kota") == "Kabupaten Bone" and q.locator("#pd").count() == 0
    assert "Rp" in q.inner_text("#kr-pil") + q.inner_text("#ls2")
    q.click("#kr-kota")
    assert q.locator("#pd [role=option]").count() == semua
    q.click("#pd >> text=Kabupaten Gowa")
    assert q.input_value("#kr-kota") == "Kabupaten Gowa"
    q.fill("#kr-kota", "")
    q.type("#kr-kota", "luwu")
    assert q.locator("#pd [role=option]").count() == 3
    q.keyboard.press("ArrowDown")
    q.keyboard.press("Enter")
    assert q.input_value("#kr-kota").startswith("Kabupaten Luwu") and q.locator("#pd").count() == 0
    q.evaluate("document.documentElement.dataset.mode='dark'")
    q.click("#kr-kota")
    latar = lambda s: q.evaluate("s=>getComputedStyle(document.querySelector(s)).backgroundColor", s)
    gelap = latar("#pd")
    q.evaluate("document.documentElement.dataset.mode='light'")
    assert latar("#pd") == "rgb(255, 255, 255)" and gelap != latar("#pd")


def test_pesan_wa_meminta_desain(buka, toko_html, foto):
    q = buka(toko_html())
    tambah(q, "sp") if q.locator("article [data-tp=sp]").count() else tambah(q, "nt")
    q.click("[data-keranjang]") if q.locator("[data-keranjang]:visible").count() else q.click("#tk-kb")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click('[data-kr="ambil"]')
    q.click('[data-lanjut="3"]')
    q.click('[data-met="transfer"]')
    q.set_input_files("#co-file", foto)
    q.wait_for_timeout(400)
    t = teks_wa(q)
    assert "Desain untuk Nota NCR 2 rangkap: saya kirim di chat ini" in t
    assert "desain Anda" in q.inner_text("#co-ket")


def tarif_kargo(tgl, min=10):
    return [
        {"id": "r", "kur": "jne", "lay": "REG", "kota": "Kabupaten Bone", "kec": "", "kg": 35000, "est": "2-3", "tgl": tgl},
        {"id": "k", "kur": "jne", "lay": "JTR", "kota": "Kabupaten Bone", "kec": "", "kg": 10000, "min": min, "est": "10-15", "tgl": tgl},
    ]


def test_kargo_dihitung_minimal_sepuluh_kg(buka, toko_html, foto):
    import json, time

    data = json.loads(re.search(r'id="toko-data">(.*?)</script>', toko_html(), re.S)[1])
    kirim = {**data["kirim"], "tarif": tarif_kargo(int(time.time() * 1000))}
    q = buka(toko_html(kirim=kirim))
    pesan(q, foto, "jne")
    # 4 kg: reguler tetap terpilih, kargo disebut lebih hemat
    assert "Ongkir: Rp 140.000" in teks_wa(q)
    q.click('[data-ubah="2"]')
    tar = q.inner_text("#kr-tar")
    assert "minimal 10 kg" in tar and "JNE JTR lebih hemat Rp 40.000, perkiraan 10-15 hari" in tar
    q.screenshot(path="/tmp/toko.png")
    q.click("[data-ly=k]")
    assert "lebih hemat" not in q.inner_text("#kr-tar")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.set_input_files("#co-file", foto)
    q.wait_for_selector("#co-bk img")
    teks = teks_wa(q)
    assert "JNE JTR" in teks and "Berat: 4 kg" in teks and "Ongkir: Rp 100.000" in teks
    # Tercatat di CRM, lalu ongkirnya benar saat jumlah diubah
    dok = dokumen_awal()
    for t in tarif_kargo(int(time.time() * 1000)):
        dok["crm/data/ongkir/" + t.pop("id")] = t
    crm = buka(dok=dok, hash="#wa")
    crm.click("[data-pesan]")
    crm.fill("#wp", teks)
    assert "Ongkirnya tidak cocok" not in crm.inner_text("#wi")
    crm.click("#fwa button")
    tutup_pesan(crm)
    crm.wait_for_timeout(300)
    crm.evaluate("location.hash='pesanan'")
    crm.wait_for_timeout(300)
    crm.click(".job [data-inv]")
    crm.click("[data-ubahp]")
    for n, ongkir in ((2, "100000"), (5, "140000")):
        crm.fill('[data-ubq="0"]', str(n))
        assert crm.input_value("#ub-o") == ongkir


def test_tarif_kargo_disimpan_dan_tayang_di_toko(buka):
    q = buka(dok=dokumen_awal(), hash="#kirim")
    q.click("[data-ok2='']")
    for id, isi in (("l", "jtr"), ("t", "Kota Kendari"), ("h", "10000"), ("m", "10"), ("e", "5-6")):
        q.fill(f"#ok-{id}", isi)
    q.check("#fong input[type=checkbox]")
    q.click("#fong button >> nth=0")
    q.wait_for_timeout(300)
    assert "minimal 10 kg" in q.inner_text("body")
    k, t = q.evaluate("Object.entries(window.__D).find(([k])=>k.startsWith('crm/data/ongkir/'))")
    assert t["min"] == 10 and t["kg"] == 10000 and t["lay"] == "JTR"
    q.click(f"[data-ok2='{k.split('/')[-1]}']")
    assert q.input_value("#ok-m") == "10"
    q.screenshot(path="/tmp/form.png")
    # Tarif biasa tetap tanpa minimum
    q.fill("#ok-m", "")
    q.check("#fong input[type=checkbox]")
    q.click("#fong button >> nth=0")
    q.wait_for_timeout(300)
    assert "min" not in q.evaluate(f"window.__D['{k}']")
