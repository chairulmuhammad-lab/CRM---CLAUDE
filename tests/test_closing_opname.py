"""Daily closing dan Stock count: uang dan barang dicocokkan dengan catatan."""
import datetime as dt
from urllib.parse import parse_qs, urlparse

from test_alur_admin import stok
from test_kasir_buku import buka_crm, ke, ms

HARI = dt.date.today()
KEMARIN = HARI - dt.timedelta(days=1)


def jual(q, cara, n=1):
    for _ in range(n):
        q.click("[data-kt2=hv]")
    q.click(f"[data-kbayar={cara}]")
    q.wait_for_timeout(300)


def laporan(q):
    ke(q, "buku")
    q.click("[data-kbos]")
    t = q.input_value("#tx")
    q.click("#dlg [data-x]")
    return t


def closing(q, hit, **isi):
    q.fill("#tu-h", str(hit))
    for k, v in isi.items():
        q.fill(f"#tu-{k}", str(v))
    q.click("#ftut button >> nth=0")
    q.wait_for_timeout(300)


def test_kas_cocok_hanya_menghitung_tunai(buka):
    lalu = {"s": [{"t": 1, "awal": 0, "hit": 300000, "exp": 300000, "setor": 200000, "ct": ""}]}
    q = buka_crm(buka, **{f"crm/data/tutup/{KEMARIN}": lalu})
    jual(q, "Cash", 2)
    jual(q, "QRIS")
    ke(q, "keluar")
    q.select_option("#ke-k", "Transport")
    q.fill("#ke-n", "20000")
    q.click("#fkel button")
    q.wait_for_timeout(300)
    assert "Daily closing*\nBelum dilakukan" in laporan(q)
    q.click("[data-tutup2]")
    assert q.input_value("#tu-a") == "100000" and q.text_content("#tu-e") == "Rp 224.000"
    assert "QRIS Rp 72.000" in q.text_content("#ftut")
    closing(q, 224000, s=150000)
    t = laporan(q)
    assert "Kas cocok, Rp 224.000 di laci" in t and "Cash deposit: Rp 150.000\nSisa di laci: Rp 74.000" in t


def test_selisih_wajib_dijelaskan_dan_transaksi_susulan_ketahuan(buka):
    q = buka_crm(buka)
    jual(q, "Cash")
    q.click("[data-tutup2]")
    q.fill("#tu-h", "70000")
    assert q.inner_text("#tu-b") == "Kas kurang Rp 2.000"
    q.click("#ftut button >> nth=0")
    assert q.is_visible("#ftut")
    closing(q, 70000, c="Salah kembalian")
    assert "Kas kurang Rp 2.000, Rp 70.000 di laci. Penyebab: Salah kembalian" in laporan(q)
    ke(q, "kasir")
    jual(q, "Transfer")
    assert "Perlu diulang" not in laporan(q)
    ke(q, "kasir")
    jual(q, "Cash")
    assert "Perlu diulang" in laporan(q)


def test_transaksi_baru_saat_menghitung_uang(buka):
    q = buka_crm(buka)
    jual(q, "Cash")
    q.click("[data-tutup2]")
    q.evaluate(
        """h=>{const d=window.__D['crm/data/kasir/'+h];d.s.push({id:'x',t:Date.now(),it:[{n:'X',u:'',p:5000,q:1}],tot:5000,m:'Cash'})}""", str(HARI)
    )
    closing(q, 72000)
    assert "Ada transaksi baru" in q.inner_text("#toast") and q.text_content("#tu-e") == "Rp 77.000"
    assert q.input_value("#tu-h") == "72000"


def test_bulanan_menyebut_hari_yang_belum_closing(buka):
    a, b = dt.date(2026, 11, 3), dt.date(2026, 11, 4)
    j = lambda d: {"s": [dict(id="a", t=ms(d.year, d.month, d.day, 10), it=[dict(n="X", u="", p=1000, q=1)], tot=1000, m="Cash")]}
    q = buka_crm(
        buka, "#buku",
        **{f"crm/data/kasir/{a}": j(a), f"crm/data/kasir/{b}": j(b), f"crm/data/tutup/{a}": {"s": [{"t": 1, "awal": 0, "hit": 900, "exp": 1000, "setor": 0, "ct": "Hilang"}]}},
    )
    q.click("[data-bj=month]")
    for _ in range((HARI.year - 2026) * 12 + HARI.month - 11):
        q.click("[data-bg='-1']")
    assert "1 dari 2 hari" in q.inner_text(".tk") and "Kas kurang Rp 100, Hilang" in q.inner_text(".tk")
    q.click("[data-kbos]")
    assert "1 dari 2 hari sudah closing" in q.input_value("#tx")


def test_stock_count_menyesuaikan_dan_tercatat(buka):
    q = buka_crm(buka, "#stok")
    q.click("[data-opname]")
    q.fill('[data-op="catalog/hv"]', "23")
    q.fill('[data-op="catalog/nt"]', "40")
    q.fill('[data-op="papers/ap150"]', "500")
    assert "3 barang dihitung, 2 selisih" in q.inner_text("#op-r")
    q.fill("#op-c", "2 rim rusak")
    q.click("#fopn button >> nth=0")
    q.wait_for_timeout(300)
    assert stok(q) == 23 and q.evaluate("window.__D['crm/data/papers/ap150'].s") == 500
    assert "Kertas HVS A4 kurang 2 rim" in q.inner_text("#main") and "2 rim rusak" in q.inner_text("#main")
    t = laporan(q)
    assert "3 barang dihitung, 2 selisih" in t and "- Kertas HVS A4: kurang 2 rim" in t


def test_stok_berubah_saat_dihitung(buka):
    q = buka_crm(buka, "#stok")
    q.click("[data-opname]")
    q.fill('[data-op="catalog/hv"]', "25")
    q.fill('[data-op="catalog/nt"]', "39")
    q.evaluate("window.__D['crm/data/catalog/hv']={...window.__D['crm/data/catalog/hv'],stok:24}")
    q.click("#fopn button >> nth=0")
    q.wait_for_timeout(300)
    assert "Kertas HVS A4 berubah" in q.inner_text("#toast")
    assert q.input_value('[data-op="catalog/hv"]') == "" and q.input_value('[data-op="catalog/nt"]') == "39"
    assert stok(q) == 24 and stok(q, "nt") == 40


def test_dp_tunai_masuk_laci(buka):
    q = buka_crm(buka, "#checkout")
    q.fill("#fc", "Budi")
    q.fill("#fx", "100000")
    q.select_option("#fd", "50")
    q.click('[form="fo"]')
    q.wait_for_timeout(400)
    ke(q, "kasir")
    q.click("[data-tutup2]")
    assert q.text_content("#tu-e").startswith("Rp 50.")


def test_refund_tunai_mengurangi_laci(buka):
    from test_alur_admin import PESAN, antrean, bayar, catat

    q = buka_crm(buka, "#wa")
    catat(q, PESAN)
    bayar(q, 200000)
    jual(q, "Cash", 1) if ke(q, "kasir") is None else None
    ke(q, "tagihan")
    q.click("[data-ref]")
    assert q.input_value("#rm") == "Transfer"
    q.select_option("#rm", "Cash")
    q.click("#fref button >> nth=0")
    q.wait_for_timeout(300)
    assert "mengurangi isi laci" in q.inner_text("#toast")
    ke(q, "buku")
    q.click("[data-tutup2]")
    assert q.text_content("#tu-e") == "Rp 16.200"
    q.click("#dlg [data-x]")
    assert "Refund receipt" in antrean(q)
    q.click("[data-k=r0]")
    assert "tunai pada" in q.input_value("#tx") and "Bukti transfernya" not in q.input_value("#tx")
