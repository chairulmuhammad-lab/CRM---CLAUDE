"""Uang, closing, dan jejak: tiap tes mengulang satu temuan validasi 27 Desember 2026."""
import time
from datetime import datetime, timedelta

import pytest
from conftest import tutup_pesan, dokumen_awal

PEMILIK = {"pemilik": True, "id": "u1"}
ADMIN = {"pemilik": False, "id": "ua"}
BENDAHARA = {"pemilik": False, "id": "ub"}
KINI = int(time.time() * 1000)
HARI = 864e5


def tg(n=0):
    return (datetime.now() + timedelta(days=n)).strftime("%Y-%m-%d")


def siang(n=0):
    return int((datetime.now() + timedelta(days=n)).replace(hour=12, minute=0, second=0, microsecond=0).timestamp() * 1000)


def pesanan(**k):
    return {
        "no": "INV-2612-001", "c": "Budi", "tel": "081234567890", "job": "Cetak brosur", "st": 1, "by": siang(3),
        "made": siang(), "price": 100000, "ppn": 0, "kode": 0, "total": 100000, "pays": [], "refund": [], "wa": {},
        "desain": 1,
    } | k


def isi(**tambah):
    d = dokumen_awal()
    for u, p in (("ua", "admin"), ("ub", "bendahara")):
        d[f"crm/data/akses/{u}"] = {"n": f"Si {p}", "ok": True, "p": p, "t": 1}
    d["crm/data/orders/o1"] = pesanan()
    d["crm/data/catalog/hv"] = {
        "n": "Kertas HVS", "sku": "HV-01", "price": 50000, "u": "rim", "tipe": "jadi", "stok": 60, "min": 1, "step": 1,
        "contoh": False, "jenis": "kertas",
    }
    return d | tambah


def jual(id, tot, t, m="Cash", **k):
    return {"id": id, "t": t, "it": [{"n": "Fotokopi", "u": "", "p": tot, "q": 1}], "tot": tot, "ppn": 0, "m": m, "ct": "", "c": "", "stok": []} | k


def dok(q, p):
    return q.evaluate("p=>window.__D[p]", p)


def ubah_diam(q, p, js):
    """Orang lain menulis, tetapi layar ini belum menerima kabarnya."""
    q.evaluate("([p,js])=>{const d=structuredClone(window.__D[p]);new Function('d',js)(d);window.__D[p]=d}", [p, js])


@pytest.mark.parametrize("aksi", ["next", "wa"])
def test_layar_lama_tidak_menghapus_pembayaran(buka, aksi):
    q = buka(dok=isi(), user=ADMIN, hash="#pesanan" if aksi == "next" else "#wa")
    ubah_diam(q, "crm/data/orders/o1", "d.pays=[{t:1,n:40000,m:'Cash'}]")
    if aksi == "next":
        q.click('[data-next="o1"]')
    else:
        q.click('[data-msg="o1"]')
        q.evaluate("document.querySelector('[data-sent]').click()")
    q.wait_for_timeout(700)
    o = dok(q, "crm/data/orders/o1")
    assert [p["n"] for p in o["pays"]] == [40000]
    assert o["st"] == 2 if aksi == "next" else o["wa"]


def test_klik_ganda_hanya_maju_satu_tahap(buka):
    q = buka(dok=isi(**{"crm/data/orders/o2": pesanan(no="INV-2612-002", c="Ani")}), user=ADMIN, hash="#pesanan")
    q.dblclick('[data-next="o1"]')
    q.wait_for_timeout(900)
    assert (dok(q, "crm/data/orders/o1")["st"], dok(q, "crm/data/orders/o2")["st"]) == (2, 1)


def test_urungkan_menjaga_pembayaran_orang_lain(buka):
    q = buka(dok=isi(), user=PEMILIK, hash="#pesanan")
    q.click('[data-next="o1"]')
    q.wait_for_timeout(500)
    ubah_diam(q, "crm/data/orders/o1", "d.pays=[{t:1,n:40000,m:'Cash'}]")
    q.click("#toast button")
    q.wait_for_timeout(600)
    o = dok(q, "crm/data/orders/o1")
    assert (o["st"], len(o["pays"])) == (1, 1)
    assert [x["x"] for x in o["jejak"]] == ["Pindah ke Finishing", "Diurungkan"]


def test_urungkan_menolak_kalau_bagian_yang_sama_berubah(buka):
    q = buka(dok=isi(), user=PEMILIK, hash="#pesanan")
    q.click('[data-next="o1"]')
    q.wait_for_timeout(500)
    ubah_diam(q, "crm/data/orders/o1", "d.st=3")
    q.click("#toast button")
    q.wait_for_timeout(600)
    assert dok(q, "crm/data/orders/o1")["st"] == 3
    assert "diubah orang lain" in q.inner_text("#toast")


def test_urungkan_stok_tidak_menghapus_penjualan_lain(buka):
    q = buka(dok=isi(), user=PEMILIK, hash="#stok")
    q.click('[data-in=""]')
    q.select_option("#in-b", "catalog/hv")
    q.fill("#in-q", "10")
    q.click("#fmasuk .act button")
    q.wait_for_timeout(500)
    ubah_diam(q, "crm/data/catalog/hv", "d.stok-=5")
    q.click("#toast button")
    q.wait_for_timeout(600)
    assert dok(q, "crm/data/catalog/hv")["stok"] == 55


# ----- Sinyal putus -----
def putuskan(q, pola, sampai=False, baca=True):
    """Tulisan yang alamatnya cocok pola gagal. sampai: datanya masuk, hanya jawabannya yang hilang. baca: pembacaan ulang masih bisa."""
    q.evaluate("([p,s,b])=>{window.__gagal=p?{p:new RegExp(p),s,b}:null}", [pola, sampai, baca])


@pytest.fixture
def buka_putus(buka, monkeypatch):
    import conftest

    lama = conftest.TIRUAN
    baru = lama.replace(
        'set:async d=>{await ganggu(p,d);if(window.__putus)throw{code:"unavailable"};D[p]=d;fire()}',
        'set:async d=>{const g=window.__gagal;if(g&&g.p.test(p)){if(g.s){D[p]=d}throw{code:"unavailable"}}D[p]=d;fire()}',
    ).replace("get:async()=>snap(p,D[p]),set", 'get:async()=>{const g=window.__gagal;if(g&&!g.b&&g.p.test(p))throw{code:"unavailable"};return snap(p,D[p])},set')
    assert baru.count("__gagal") == 2
    monkeypatch.setattr(conftest, "TIRUAN", baru)
    return buka


def isi_keranjang(q, n=2):
    for _ in range(n):
        q.click('[data-kt2="hv"]')


def penjualan(q):
    return (dok(q, f"crm/data/kasir/{tg()}") or {"s": []})["s"]


def test_penjualan_gagal_menunggu_lalu_tercatat_sekali(buka_putus):
    q = buka_putus(dok=isi(), user=ADMIN, hash="#kasir")
    isi_keranjang(q)
    putuskan(q, "kasir")
    q.click('[data-kbayar="Cash"]')
    q.wait_for_selector("#kt-t >> text=1 penjualan belum tersimpan", timeout=9000)
    assert penjualan(q) == [] and dok(q, "crm/data/catalog/hv")["stok"] == 60
    putuskan(q, "")
    q.wait_for_function("window.__D['crm/data/catalog/hv'].stok===58", timeout=15000)
    q.wait_for_timeout(400)
    assert [x["tot"] for x in penjualan(q)] == [100000] and q.locator("#kt-t").is_hidden()


def test_jawaban_hilang_tetapi_sudah_tersimpan(buka_putus):
    q = buka_putus(dok=isi(), user=ADMIN, hash="#kasir")
    isi_keranjang(q)
    putuskan(q, "kasir", sampai=True)
    q.click('[data-kbayar="Cash"]')
    q.wait_for_function("window.__D['crm/data/catalog/hv'].stok===58", timeout=9000)
    q.wait_for_timeout(6000)
    assert len(penjualan(q)) == 1 and dok(q, "crm/data/catalog/hv")["stok"] == 58


def test_tidak_pasti_tersimpan_dicoba_lagi_tidak_dobel(buka_putus):
    q = buka_putus(dok=isi(), user=ADMIN, hash="#kasir")
    isi_keranjang(q)
    putuskan(q, "kasir", sampai=True, baca=False)
    q.click('[data-kbayar="Cash"]')
    q.wait_for_selector("#kt-t >> text=belum tersimpan", timeout=9000)
    putuskan(q, "")
    q.wait_for_function("window.__D['crm/data/catalog/hv'].stok===58", timeout=15000)
    q.wait_for_timeout(5500)
    assert len(penjualan(q)) == 1 and dok(q, "crm/data/catalog/hv")["stok"] == 58


def test_dua_pembeli_beruntun_tidak_menunggu(buka):
    q = buka(dok=isi(), user=ADMIN, hash="#kasir")
    q.evaluate("window.__K={'crm/kunci':{h:'lain',t:Date.now()+1500}}")
    isi_keranjang(q, 2)
    q.click('[data-kbayar="Cash"]')
    assert "Rp 100.000 masuk" in q.inner_text("#toast") and q.locator("[data-kbayar]").count() == 0
    isi_keranjang(q, 1)
    q.click('[data-kbayar="QRIS"]')
    q.wait_for_function("window.__D['crm/data/catalog/hv'].stok===57", timeout=9000)
    assert [(x["tot"], x["m"]) for x in penjualan(q)] == [(100000, "Cash"), (50000, "QRIS")]


def test_penjualan_tertunda_bertahan_setelah_muat_ulang_dan_bisa_dibatalkan(buka_putus):
    q = buka_putus(dok=isi(), user=ADMIN, hash="#kasir")
    isi_keranjang(q)
    putuskan(q, "kasir")
    q.click('[data-kbayar="Cash"]')
    q.wait_for_selector("#kt-t >> text=belum tersimpan", timeout=9000)
    assert "crm-kasir" in q.evaluate("Object.keys(localStorage)")
    q.click("[data-ktb]")
    q.wait_for_selector("text=dibatalkan", timeout=9000)
    putuskan(q, "")
    q.wait_for_timeout(5500)
    assert penjualan(q) == [] and q.locator("#kt-t").is_hidden()


def test_stok_yang_tertinggal_disusulkan_dengan_selisih(buka_putus):
    q = buka_putus(dok=isi(), user=ADMIN, hash="#kasir")
    isi_keranjang(q)
    putuskan(q, "catalog")
    q.click('[data-kbayar="Cash"]')
    q.wait_for_selector("text=jangan diulang", timeout=9000)
    assert len(penjualan(q)) == 1 and dok(q, "crm/data/catalog/hv")["stok"] == 60
    ubah_diam(q, "crm/data/catalog/hv", "d.stok-=5")
    putuskan(q, "")
    q.wait_for_timeout(7000)
    assert dok(q, "crm/data/catalog/hv")["stok"] == 53
    gerak = dok(q, f"crm/data/gerak/{tg()}")["s"]
    assert len([x for x in gerak if x["k"] == "catalog/hv"]) == 1


# ----- Closing -----
def tutup(awal, hit, exp, t, setor=0):
    return {"s": [{"t": t, "awal": awal, "hit": hit, "exp": exp, "setor": setor, "ct": ""}]}


def test_hari_tanpa_closing_ikut_dihitung(buka):
    d = isi(**{
        f"crm/data/tutup/{tg(-2)}": tutup(100000, 100000, 100000, siang(-2)),
        f"crm/data/kasir/{tg(-1)}": {"s": [jual("a", 200000, siang(-1))]},
        f"crm/data/kasir/{tg()}": {"s": [jual("b", 50000, KINI - 1000)]},
    })
    q = buka(dok=d, user=PEMILIK, hash="#kasir")
    q.click("[data-tutup2]")
    assert "1 hari sebelumnya belum closing" in q.inner_text("#dlg")
    q.fill("#tu-h", "150000")
    assert "kurang Rp 200.000" in q.inner_text("#tu-b")
    q.fill("#tu-h", "350000")
    assert q.inner_text("#tu-b") == "Kas cocok"


def test_transaksi_sesudah_closing_ikut_ke_besoknya(buka):
    k = siang(-1)
    d = isi(**{
        f"crm/data/tutup/{tg(-1)}": tutup(100000, 100000, 100000, k),
        f"crm/data/kasir/{tg(-1)}": {"s": [jual("a", 30000, k + 3600000)]},
    })
    q = buka(dok=d, user=PEMILIK, hash="#kasir")
    q.click("[data-tutup2]")
    q.fill("#tu-h", "130000")
    assert q.inner_text("#tu-b") == "Kas cocok"


def test_closing_ulang_setelah_uang_diambil(buka):
    d = isi(**{f"crm/data/kasir/{tg()}": {"s": [jual("b", 500000, KINI - 1000)]}})
    q = buka(dok=d, user=BENDAHARA, hash="#buku")
    q.click("[data-tutup2]")
    q.fill("#tu-h", "500000")
    q.fill("#tu-s", "200000")
    q.click("#ftut .act button")
    q.wait_for_timeout(700)
    q.click("[data-tutup2]")
    assert q.input_value("#tu-d") == "200000"
    q.fill("#tu-h", "300000")
    assert q.inner_text("#tu-b") == "Kas cocok"
    q.click("#ftut .act button")
    q.wait_for_timeout(700)
    x = dok(q, f"crm/data/tutup/{tg()}")["s"][-1]
    assert (x["exp"], x["amb"], x["setor"], x["o"]) == (300000, 200000, 0, "Si bendahara")
    t = q.inner_text("#main")
    assert "Kas cocok" in t and "diambil Rp 200.000" in t and "Ulangi supaya" not in t


def test_admin_tidak_diberi_tombol_closing(buka):
    q = buka(dok=isi(), user=ADMIN, hash="#kasir")
    assert q.locator("[data-tutup2]").count() == 0
    assert "Daily closing dikerjakan bendahara" in q.inner_text("#main")


# ----- Identitas -----
def test_identitas_tidak_terbaca_mengunci_crm(buka):
    q = buka(dok=isi(), user=False, hash="#akses")
    q.wait_for_selector("text=Akun Anda belum terbaca", timeout=5000)
    assert q.inner_text("#nav") == "" and "Budi" not in q.inner_text("#main")


def test_izin_dicabut_saat_formulir_terbuka(buka):
    q = buka(dok=isi(), user=BENDAHARA, hash="#tagihan")
    q.click('[data-pay="o1"]')
    q.evaluate("window.__D['crm/data/akses/ub']={n:'x',ok:false,p:'bendahara',t:1}")
    q.evaluate("window.claude.use('db').then(d=>d.doc('crm/data/akses/ub').set({n:'x',ok:false,p:'bendahara',t:2}))")
    q.wait_for_timeout(300)
    q.evaluate("document.querySelector('#fpay [type=checkbox]').checked=true;document.querySelector('#fpay').requestSubmit()")
    q.wait_for_timeout(600)
    assert dok(q, "crm/data/orders/o1")["pays"] == []


# ----- Jejak, void, dan koreksi -----
def test_pembayaran_dan_koreksi_bernama(buka):
    q = buka(dok=isi(), user=BENDAHARA, hash="#tagihan")
    q.click('[data-pay="o1"]')
    q.fill("#amt", "1000000")
    q.check("#fpay [type=checkbox]")
    q.click("#fpay .act button")
    tutup_pesan(q)
    q.wait_for_timeout(700)
    q.click('[data-inv="o1"]')
    assert "oleh Si bendahara" in q.inner_text("#dlg")
    q.click('[data-kpay="o1"]')
    q.fill("#kr-n", "100000")
    q.fill("#kr-c", "Kelebihan nol")
    q.click("#fkor .act button")
    q.wait_for_timeout(700)
    o = dok(q, "crm/data/orders/o1")
    assert [p["n"] for p in o["pays"]] == [100000] and o["pays"][0]["o"] == "Si bendahara"
    assert "Rp 1.000.000" in o["jejak"][-1]["x"] and "Kelebihan nol" in o["jejak"][-1]["x"]
    q.click('[data-inv="o1"]')
    q.click(".jj summary")
    assert "Kelebihan nol" in q.inner_text(".jj")


def test_admin_tidak_bisa_mengoreksi_pembayaran(buka):
    d = isi(**{"crm/data/orders/o1": pesanan(pays=[{"t": siang(), "n": 100000, "m": "Cash"}])})
    q = buka(dok=d, user=ADMIN, hash="#pesanan")
    q.click('[data-inv="o1"]')
    q.wait_for_timeout(100)
    assert q.locator("[data-kpay]").count() == 0


def test_harga_yang_diturunkan_meninggalkan_jejak(buka):
    d = isi(**{"crm/data/orders/o1": pesanan(pays=[{"t": siang(), "n": 40000, "m": "Cash"}])})
    q = buka(dok=d, user=ADMIN, hash="#pesanan")
    q.click('[data-inv="o1"]')
    q.click('[data-ubahp="o1"]')
    q.fill("#ub-p", "40000")
    q.click("#fub .act button")
    q.wait_for_timeout(700)
    x = dok(q, "crm/data/orders/o1")["jejak"][0]
    assert x["o"] == "Si admin" and x["x"] == "Harga Rp 100.000 menjadi Rp 40.000"


def test_pengeluaran_dan_voidnya_bernama(buka):
    q = buka(dok=isi(), user=BENDAHARA, hash="#keluar")
    q.fill("#ke-n", "25000")
    q.click("#fkel .act button")
    q.wait_for_timeout(700)
    b = f"crm/data/keluar/{tg()[:7]}"
    assert dok(q, b)["s"][0]["o"] == "Si bendahara" and q.input_value("#ke-n") == ""
    q.click("[data-evoid]")
    q.click("[data-evoidya]")
    q.wait_for_timeout(700)
    assert dok(q, b)["s"][0]["vo"] == "Si bendahara"


def test_void_penjualan_kemarin(buka):
    k = siang(-1)
    d = isi(**{
        f"crm/data/kasir/{tg(-1)}": {"s": [jual("a", 30000, k - 60000, stok=[["catalog", "hv", 2]])]},
        f"crm/data/tutup/{tg(-1)}": tutup(0, 30000, 30000, k),
    })
    q = buka(dok=d, user=ADMIN, hash="#kasir")
    q.fill("#kh", tg(-1))
    q.dispatch_event("#kh", "change")
    q.click('[data-kvoid="a"]')
    q.check('[name="al"][value="Salah catat"]')
    q.click("[data-kvoidya]")
    q.wait_for_timeout(700)
    x = dok(q, f"crm/data/kasir/{tg(-1)}")["s"][0]
    assert x["batal"] and x["oleh"] == "Si admin" and dok(q, "crm/data/catalog/hv")["stok"] == 62
    assert "perlu diulang" in q.inner_text("#toast")


def test_nomor_invoice_di_chat_membuka_rincian(buka):
    d = isi(**{f"crm/data/obrol/{tg()}~ua": {"u": "ua", "h": siang(), "M": [{"t": KINI - 5000, "x": "cek INV-2612-001"}]}})
    q = buka(dok=d, user=PEMILIK, hash="#tim")
    q.click("#tm-isi [data-inv]")
    assert "Invoice INV-2612-001" in q.inner_text("#dlg")
