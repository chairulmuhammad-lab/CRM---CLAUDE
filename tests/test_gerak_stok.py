"""Setiap keluar masuk stok tercatat, batas minimum memberi kabar sekali, dan barang datang melengkapi pesanan yang kurang."""
from test_akses import orang
from test_alur_admin import catat, crm, dok_pesanan
from test_kasir_buku import ke

HV = "__D['crm/data/catalog/hv']"


def gerak(q):
    return q.evaluate("Object.entries(__D).filter(([k])=>/gerak\\/2/.test(k)).flatMap(([,d])=>d.s)")


def atur(q, stok, bts):
    q.evaluate(f"(async()=>{{const d=await claude.use('db');await d.doc('crm/data/catalog/hv').set({{...{HV},stok:{stok},bts:{bts},contoh:false}})}})()")
    q.wait_for_timeout(200)


def masuk(q, k, n):
    ke(q, "stok")
    q.click(f'[data-in="{k}"]')
    q.fill("#in-q", str(n))
    q.click("#fmasuk button >> nth=0")
    q.wait_for_timeout(300)


def test_jual_masuk_batal_dan_urungkan_tercatat(buka):
    q = crm(buka, "#kasir")
    awal = q.evaluate(HV + ".stok")
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    masuk(q, "catalog/hv", 7)
    assert q.evaluate(HV + ".stok") == awal + 6
    q.click("#toast button")
    q.wait_for_timeout(300)
    assert q.evaluate(HV + ".stok") == awal - 1
    G = gerak(q)
    assert [(g["j"], g["q"], g["s"]) for g in G] == [("Cashier", -1, awal - 1), ("Stock in", 7, awal + 6), ("Diurungkan", -7, awal - 1)]
    assert G[0]["r"].startswith("KSR-") and all(g["t"] and g["o"] == "Pemilik" for g in G)
    ke(q, "stok")
    assert "Stock movement" in q.inner_text("#main") and "Oleh Pemilik" in q.inner_text("#main")


def test_rim_dihitung_lembar(buka):
    q = crm(buka, "#stok")
    k = q.evaluate("Object.keys(__D).find(k=>/papers/.test(k)).split('/').pop()")
    a = q.evaluate(f"__D['crm/data/papers/{k}'].s")
    masuk(q, "papers/" + k, 200)
    assert q.evaluate(f"__D['crm/data/papers/{k}'].s") == a + 200
    q.click(f'[data-in="papers/{k}"]')
    q.fill("#in-q", "2")
    q.select_option("#in-u", "500")
    assert "Stok menjadi" in q.inner_text("#in-r")
    q.click("#fmasuk button >> nth=0")
    q.wait_for_timeout(300)
    assert q.evaluate(f"__D['crm/data/papers/{k}'].s") == a + 1200


def test_kabar_sekali_lalu_muncul_lagi_setelah_diisi(buka):
    q = crm(buka, "#ringkasan")
    catat(q)
    atur(q, 14, 10)
    ke(q, "ringkasan")
    assert "Hampir minimum" in q.inner_text("#main")
    ke(q, "wa")
    q.click('[data-msg="stok"]')
    assert "hampir minimum, sisa 14" in q.input_value("#dlg textarea")
    q.click('[data-sent="stok"]')
    q.wait_for_timeout(300)
    assert q.locator('[data-msg="stok"]').count() == 0
    ke(q, "stok")
    for nilai, muncul in (("13", 0), ("9", 1), ("0", 1)):
        q.fill("#gs2-hv", nilai)
        q.press("#gs2-hv", "Tab")
        q.evaluate("document.activeElement.blur()")
        q.wait_for_timeout(200)
        ke(q, "wa")
        assert q.locator('[data-msg="stok"]').count() == muncul, nilai
        ke(q, "stok")
    q.evaluate("location.hash='wa'")
    q.wait_for_timeout(200)
    q.click('[data-msg="stok"]')
    q.click('[data-sent="stok"]')
    q.wait_for_timeout(200)
    masuk(q, "catalog/hv", 50)
    masuk(q, "catalog/hv", 1)
    ke(q, "wa")
    assert q.locator('[data-msg="stok"]').count() == 0
    atur(q, 14, 10)
    ke(q, "wa")
    assert q.locator('[data-msg="stok"]').count() == 1


def test_barang_datang_melengkapi_pesanan_berjalan(buka):
    q = crm(buka, "#wa")
    atur(q, 1, 0)
    catat(q)
    o = dok_pesanan(q)[0]
    perlu = sum(x["q"] for x in o["items"] if x["id"] == "hv")
    assert perlu > 1 and o["habis"]
    masuk(q, "catalog/hv", 10)
    o = dok_pesanan(q)[0]
    assert o["habis"] == "" and sum(n for _, i, n in o["stok"] if i == "hv") == perlu
    assert q.evaluate(HV + ".stok") == 10 - (perlu - 1)
    assert [g["j"] for g in gerak(q)][-2:] == ["Stock in", "Pesanan dilengkapi"]
