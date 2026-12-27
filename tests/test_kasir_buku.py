"""Cashier, Expenses, dan Bookkeeping: cepat dipakai dan angkanya cocok."""
import datetime as dt
from urllib.parse import parse_qs, urlparse

from conftest import dokumen_awal
from test_alur_admin import PESAN, bayar, catat, stok
from test_tautan_catat import ADMIN


def buka_crm(buka, hash="#kasir", **isi):
    d = dokumen_awal()
    d["crm/config"]["usaha"] = "Pallontara"
    d.update(isi)
    return buka(dok=d, user=ADMIN, hash=hash)


def ke(q, h):
    q.evaluate("h=>location.hash=h", h)
    q.wait_for_timeout(250)


def ms(*a):
    return int(dt.datetime(*a).timestamp() * 1000)


def test_jual_tunai_dua_ketukan_lalu_void(buka):
    q = buka_crm(buka)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    assert stok(q) == 24 and "Rp 72.000 masuk, Cash" in q.inner_text("#toast")
    assert "1 transaksi, Rp 72.000" in q.inner_text("#main")
    q.click("[data-kvoid]")
    q.check("#dlg [name=al] >> nth=0")
    q.click("[data-kvoidya]")
    q.wait_for_timeout(300)
    assert stok(q) == 25 and "0 transaksi, Rp 0" in q.inner_text("#main")


def test_harga_tawar_kembalian_dan_barang_lain(buka):
    q = buka_crm(buka)
    q.click("[data-kt2=hv]")
    q.click("[data-kt2=hv]")
    q.fill("[data-kp=hv]", "70000")
    q.click("[data-klain]")
    q.fill("#la-n", "Fotokopi")
    q.fill("#la-p", "250")
    q.fill("#la-q", "40")
    q.click("#flain button >> nth=0")
    assert q.inner_text("#kto") == "Rp 150.000"
    q.click("#kr summary")
    q.fill("#kut", "200000")
    assert "Kembalian Rp 50.000" in q.inner_text("#kkm")
    q.click("[data-kbayar=QRIS]")
    q.wait_for_timeout(300)
    assert stok(q) == 23 and "Kembalian Rp 50.000" in q.inner_text("#toast")


def test_expense_menambah_stok_dan_buku_cocok(buka):
    q = buka_crm(buka)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    ke(q, "keluar")
    q.fill("#ke-n", "500000")
    q.select_option("#ke-b", "catalog/hv")
    q.fill("#ke-q", "10")
    q.click("#fkel button")
    q.wait_for_timeout(300)
    assert stok(q) == 34
    q.select_option("#ke-k", "Utilities")
    assert not q.is_visible("#ke-b")
    q.fill("#ke-n", "100000")
    q.fill("#ke-c", "Listrik")
    q.click("#fkel button")
    q.wait_for_timeout(300)
    catat(q)
    bayar(q, 144200)
    ke(q, "buku")
    for jangka in ("day", "week", "month", "year"):
        q.click(f"[data-bj={jangka}]")
        assert q.eval_on_selector_all(".a3 b", "e=>e.map(x=>x.textContent)") == ["Rp 216.200", "Rp 600.000", "−Rp 383.800"]
    q.click("[data-bj=day]")
    assert "Cashier" in q.inner_text(".bk3") and "Rp 144.200" in q.inner_text(".bk3")
    q.fill("#g-bos", "081277778888")
    q.press("#g-bos", "Tab")
    q.evaluate("document.activeElement.blur()")
    q.wait_for_timeout(300)
    q.click("[data-kbos]")
    u = urlparse(q.get_attribute("#dlg a.bt", "href"))
    t = parse_qs(u.query)["text"][0]
    assert u.path == "/6281277778888"
    for x in ("*Daily report Pallontara*", "*Cash in: Rp 216.200*", "*Cash out: Rp 600.000*", "*Net cash: −Rp 383.800*", "- Stock purchase: Rp 500.000", "Cashier: 1 transaksi", "- Kertas HVS A4: 3 rim"):
        assert x in t, (x, t)
    q.click("#dlg [data-x]")
    ke(q, "keluar")
    q.click("[data-evoid] >> nth=0")
    q.click("[data-evoidya]")
    q.wait_for_timeout(300)
    ke(q, "buku")
    assert "Rp 600.000" not in q.inner_text(".a3")


def test_batas_minggu_bulan_tahun_dan_pembatalan(buka):
    j = lambda t, n, **k: dict(id=str(t), t=t, it=[dict(n="X", u="", p=n, q=1)], tot=n, m="Cash", **k)
    D = {
        "crm/data/kasir/2026-11-30": {"s": [j(ms(2026, 11, 30, 23, 59), 1000)]},
        "crm/data/kasir/2026-12-06": {"s": [j(ms(2026, 12, 6, 23, 59), 20)]},
        "crm/data/kasir/2026-12-07": {"s": [j(ms(2026, 12, 7, 0, 0), 300), j(ms(2026, 12, 7, 9), 99999, batal=1)]},
        "crm/data/kasir/2025-12-31": {"s": [j(ms(2025, 12, 31, 12), 4000)]},
    }
    q = buka_crm(buka, "#buku", **D)
    r = lambda k, *t: q.evaluate("0") if False else None
    q.evaluate("sessionStorage.clear()")

    def masuk(jenis, geser):
        q.reload()
        q.wait_for_timeout(500)
        q.click(f"[data-bj={jenis}]")
        for _ in range(geser):
            q.click("[data-bg='-1']")
        return q.inner_text(".a3 b >> nth=0"), q.inner_text(".bkt strong")

    hari = dt.date.today()
    bulan = (hari.year - 2026) * 12 + hari.month - 12
    assert masuk("month", bulan)[0] == "Rp 320"
    assert masuk("month", bulan + 1)[0] == "Rp 1.000"
    assert masuk("year", hari.year - 2026)[0] == "Rp 1.320"
    assert masuk("year", hari.year - 2025)[0] == "Rp 4.000"
    senin = hari - dt.timedelta(days=hari.weekday())
    minggu = (senin - dt.date(2026, 12, 7)).days // 7
    assert masuk("week", minggu)[0] == "Rp 300"
    assert masuk("week", minggu + 1)[0] == "Rp 1.020"


def test_pengembalian_dan_refund_masuk_buku(buka):
    q = buka_crm(buka, "#wa")
    catat(q)
    bayar(q, 200000)
    q.click("[data-ref]")
    q.click("#fref button >> nth=0")
    q.wait_for_timeout(300)
    ke(q, "buku")
    assert q.eval_on_selector_all(".a3 b", "e=>e.map(x=>x.textContent)") == ["Rp 200.000", "Rp 55.800", "Rp 144.200"]
    assert "Refund" in q.inner_text(".bk3")


SETOR = """()=>{const D=window.__D,p='crm/data/catalog/nt';window.claude.use('db').then(d=>d.doc(p).set({...D[p],stok:D[p].stok-1}))}"""


def isi_expense(q):
    q.fill("#ke-n", "300000")
    q.select_option("#ke-b", "catalog/hv")
    q.fill("#ke-q", "6")
    q.fill("#ke-c", "Belanja HVS")


def test_expense_tidak_hilang_saat_orang_lain_menyimpan(buka):
    """Kunci sedang dipegang admin lain, lalu perubahannya tiba sebelum giliran kita."""
    q = buka_crm(buka, "#keluar")
    isi_expense(q)
    q.evaluate("window.__K={'crm/kunci':{h:'lain',t:Date.now()+1200}}")
    q.click("#fkel button")
    q.wait_for_timeout(300)
    q.evaluate(SETOR)
    q.wait_for_timeout(2500)
    assert stok(q) == 31 and "Belanja HVS" in q.inner_text("#main")
    assert q.input_value("#ke-n") == "" and q.input_value("#ke-c") == ""


def test_isian_expense_tidak_terhapus_perubahan_orang_lain(buka):
    q = buka_crm(buka, "#keluar")
    isi_expense(q)
    q.evaluate("document.activeElement.blur()")
    q.evaluate(SETOR)
    q.wait_for_timeout(400)
    assert q.input_value("#ke-n") == "300000" and q.input_value("#ke-c") == "Belanja HVS"


def test_halaman_terbuka_semalaman_pindah_hari(buka):
    q = buka_crm(buka, "#buku")
    kini = q.inner_text(".bkt strong")
    q.evaluate("()=>{const R=Date,B=864e5;window.Date=class extends R{constructor(...a){a.length?super(...a):super(R.now()+B)}static now(){return R.now()+B}};document.dispatchEvent(new Event('visibilitychange'))}")
    q.wait_for_timeout(300)
    assert q.inner_text(".bkt strong") != kini
    q.click("[data-bg='-1']")
    assert q.inner_text(".bkt strong") == kini


def test_dashboard_mingguan_menghitung_kasir_dan_void_menyebut_catatan(buka):
    q = buka_crm(buka)
    for _ in range(2):
        q.click("[data-kt2=hv]")
        q.click("[data-kbayar=Cash]")
        q.wait_for_timeout(300)
    q.click("[data-kvoid] >> nth=0")
    assert "1 rim Kertas HVS A4, Rp 72.000" in q.inner_text("#dlg")
    q.click("#dlg [data-x]")
    ke(q, "ringkasan")
    assert q.evaluate("jt(144000)") in q.inner_text("#cv") if q.evaluate("typeof jt") != "undefined" else "0,14" in q.inner_text("#cv") or "144" in q.inner_text("#cv")
