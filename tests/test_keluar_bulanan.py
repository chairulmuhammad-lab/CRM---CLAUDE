"""Pengeluaran dan foto notanya masuk folder 04, laporan bulanan masuk folder 06, dan salah catat stok tidak dihitung."""
import base64
import datetime as D
import io

from conftest import dokumen_awal
from test_alur_admin import crm
from test_invoice_pdf import DRIVE, baca
from test_kasir_buku import ke

PEMILIK = {"pemilik": True, "id": "u1"}
HARI = D.date.today()
LALU = HARI.replace(day=1) - D.timedelta(days=1)


def ms(d, jam=12):
    return int(D.datetime.combine(d, D.time(jam)).timestamp() * 1000)


def buku(f):
    import openpyxl

    return openpyxl.load_workbook(io.BytesIO(base64.b64decode(f["base64Content"])))


def foto_png(tmp_path):
    from PIL import Image

    p = tmp_path / "nota.png"
    Image.new("RGB", (1800, 2400), "#dddddd").save(p)
    return str(p)


def induk(q, f):
    m = {x["id"]: x for x in q.evaluate("__F")}
    return m[m[m[f["parentId"]]["parentId"]]["parentId"]]["title"]


def test_expense_dengan_foto_tersimpan_ke_drive(buka, tmp_path):
    q = crm(buka, "#keluar", cadangan=9e15)
    q.evaluate(DRIVE)
    q.fill("#ke-n", "333000")
    q.select_option("#ke-k", "Other")
    q.fill("#ke-c", "Belanja makanan")
    q.set_input_files("#ke-f", foto_png(tmp_path))
    q.click("#fkel button")
    q.wait_for_selector("[data-nota]")
    q.click("[data-nota]")
    q.wait_for_function("document.querySelector('#nota-g').naturalHeight>800")
    q.click("#dlg [data-x]")
    q.click("[data-kelsimpan]")
    q.wait_for_function("__F.some(f=>/Expenses .*20/.test(f.title)&&f.base64Content)", timeout=9000)
    q.wait_for_timeout(500)
    F = [f for f in q.evaluate("__F") if f.get("base64Content")]
    kode = HARI.strftime("%Y%m%d")
    jpg = next(f for f in F if f["title"].endswith(".jpg"))
    assert jpg["title"].startswith(f"{kode} Nota Belanja makanan 333.000 ") and base64.b64decode(jpg["base64Content"])[:2] == b"\xff\xd8"
    x = next(f for f in F if "Expenses" in f["title"])
    assert x["title"].startswith(f"{kode} Expenses ") and induk(q, x) == induk(q, jpg) == "04 Expenses"
    r = list(buku(x)["Expenses"].iter_rows(values_only=True))
    assert r[1][1:4] == ("Other", "Belanja makanan", 333000) and r[1][8] == "Ada"
    assert list(buku(x)["Per category"].iter_rows(values_only=True))[-1] == ("Total", 1, 333000)
    assert q.evaluate("Object.keys(__D).some(k=>k.includes('notafoto'))") is False
    assert jpg["id"] in q.get_attribute("#main a.btn", "href")
    n = len(F)
    q.wait_for_timeout(5500)
    assert len([f for f in q.evaluate("__F") if f.get("base64Content") and "Expenses" in f["title"]]) == 1 and n >= 2


def test_laporan_bulan_lalu_tersimpan_sendiri_sekali(buka):
    dok = dokumen_awal()
    dok["crm/config"] |= {"arsip": True, "cadangan": 9e15}
    ym = LALU.strftime("%Y-%m")
    dok[f"crm/data/keluar/{ym}"] = {"s": [{"id": "a", "t": ms(LALU), "k": "Rent", "n": 500000, "m": "Cash", "ct": "Sewa"}]}
    dok["crm/data/orders/o"] = {"no": "INV-1", "c": "Budi", "job": "Brosur", "st": 4, "by": ms(LALU), "price": 900000, "ppn": 0, "total": 900000,
        "made": ms(LALU), "pays": [{"m": "Transfer", "n": 900000, "t": ms(LALU)}], "refund": [], "wa": {}, "items": [{"id": "br", "n": "Brosur A5", "q": 1000, "p": 900, "u": "lembar"}], "tel": ""}  # fmt: skip
    q = buka(dok=dok, user=PEMILIK, hash="#buku")
    q.evaluate(DRIVE)
    q.wait_for_function("__F.some(f=>/Monthly report/.test(f.title)&&f.base64Content)", timeout=20000)
    q.wait_for_timeout(6000)
    L = [f for f in q.evaluate("__F") if "Monthly report" in f["title"] and f.get("base64Content")]
    assert len(L) == 1 and L[0]["title"].startswith(LALU.strftime("%Y%m%d") + " Monthly report ") and "sementara" not in L[0]["title"]
    assert induk(q, L[0]) == "06 Monthly report"
    t = "\n".join(p.extract_text() for p in baca(L[0]).pages)
    for x in ("Rp 900.000", "Rp 500.000", "Rp 400.000", "Rent", "Brosur A5", "Belum ada catatan bulan lalu", "0 dari 1"):
        assert x in t, x


def test_salah_catat_tidak_dihitung(buka):
    dok = dokumen_awal()
    h = HARI.isoformat()
    k = next(k for k in dok if "/papers/" in k)
    dasar = {"k": k.replace("crm/data/", ""), "n": dok[k]["n"], "u": "lembar", "r": "", "c": "", "i": "", "o": "Pemilik"}
    dok[f"crm/data/gerak/{h}"] = {"s": [dasar | {"t": ms(HARI, 1), "q": 5000000, "s": 5000000, "j": "Stock in", "x": True}, dasar | {"t": ms(HARI, 2), "q": 40, "s": 40, "j": "Stock in"}]}  # fmt: skip
    q = buka(dok=dok, user=PEMILIK, hash="#stok")
    assert "Salah catat, tidak dihitung" in q.inner_text("#main")
    q.evaluate(DRIVE)
    q.click("[data-stoksimpan]")
    q.wait_for_function("__F.some(f=>/ Stock/.test(f.title)&&f.base64Content)")
    f = next(f for f in q.evaluate("__F") if " Stock" in f["title"] and f.get("base64Content"))
    b = buku(f)
    assert next(r for r in b["Stock"].iter_rows(values_only=True) if r[0] == dasar["n"])[3] == 40
    g = list(b["Stock movement"].iter_rows(values_only=True))
    assert any(r[3] == "Salah catat: Stock in" and r[4] is None for r in g)
    ke(q, "ringkasan")
