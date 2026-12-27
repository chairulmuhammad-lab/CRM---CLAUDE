"""Invoice PDF A4: isinya benar, namanya diawali tanggal, dan tersimpan sekali di folder Drive yang sesuai."""
import base64
import io

import pytest

from test_alur_admin import PESAN, bayar, catat, crm, dok_pesanan

DRIVE = """(()=>{const F=window.__F=[],pakai=claude.use;let n=0;window.__galat='';
claude.use=async k=>k!=='mcp'?pakai(k):{callTool:async(s,t,a)=>{if(window.__galat)throw{code:window.__galat};
if(t==='create_file'){const f={id:'d'+ ++n,...a};F.push(f);return{payload:f}}
const ti=/title = '((?:\\\\\\\\.|[^'])*)'/.exec(a.query)[1],p=/parentId = '([^']*)'/.exec(a.query)?.[1];
return{payload:{files:F.filter(f=>f.title===ti&&(f.parentId||'')===(p||''))}}}}})()"""


def siap(buka, pesan=PESAN):
    q = crm(buka)
    q.evaluate(DRIVE)
    catat(q, pesan)
    return q


def pdf(q):
    return [f for f in q.evaluate("__F") if f["title"].endswith(".pdf") and "Berita acara" not in f["title"]]


def baca(f):
    pypdf = pytest.importorskip("pypdf")
    return pypdf.PdfReader(io.BytesIO(base64.b64decode(f["base64Content"])))


def test_lunas_disimpan_sekali_di_folder_bulan(buka):
    q = siap(buka)
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    assert q.locator("[data-pdfsemua]").count() == 0
    bayar(q, 144200)
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-pdfsemua]")
    q.wait_for_function("__F.some(f=>f.title.endsWith('.pdf'))")
    q.wait_for_timeout(500)
    F, o = q.evaluate("__F"), dok_pesanan(q)[0]
    kode = q.evaluate("new Date().toLocaleDateString('sv-SE').replaceAll('-','')")
    assert pdf(q)[0]["title"] == f"{kode} {o['no']} Budi.pdf"
    assert [f["title"] for f in F[:3]] == ["Pallontara CRM", "01 Invoices", kode[:4]]
    assert F[3]["title"].startswith(kode[:6] + " ") and pdf(q)[0]["parentId"] == F[3]["id"]
    r = baca(pdf(q)[0])
    assert [round(float(x)) for x in r.pages[0].mediabox] == [0, 0, 595, 842] and len(r.pages) == 1
    t = r.pages[0].extract_text()
    for x in (o["no"], "Budi", "Lunas", "Rp 144.200", "Sisa tagihan"):
        assert x in t, x
    assert o["arsip"]["n"] == 1 and q.locator("[data-pdfsemua]").count() == 0
    assert q.evaluate("__D['crm/config'].arsip") is True
    q.wait_for_timeout(5000)
    assert len(pdf(q)) == 1


def test_setelah_diaktifkan_tersimpan_sendiri_dan_revisi_saat_batal(buka):
    q = siap(buka)
    q.evaluate("(async()=>{const d=await claude.use('db');await d.doc('crm/config').set({...__D['crm/config'],arsip:true})})()")
    bayar(q, 144200)
    q.wait_for_function("__F.filter(f=>f.title.endsWith('.pdf')&&!/Berita acara/.test(f.title)).length===1", timeout=12000)
    q.wait_for_timeout(400)
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-inv] >> visible=true >> nth=0")
    q.click("[data-batal]")
    q.check("#dlg [name=al] >> nth=0")
    q.click("[data-batalya]")
    q.wait_for_function("__F.filter(f=>f.title.endsWith('.pdf')&&!/Berita acara/.test(f.title)).length===2", timeout=12000)
    assert pdf(q)[1]["title"].endswith("revisi 1.pdf") and "Dibatalkan" in baca(pdf(q)[1]).pages[0].extract_text()


def test_gagal_drive_tidak_menandai_tersimpan(buka):
    q = siap(buka)
    bayar(q, 144200)
    q.evaluate("__galat='needs_reauth';location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-pdfsemua]")
    q.wait_for_timeout(500)
    assert "belum tersambung" in q.inner_text("#toast") and "arsip" not in dok_pesanan(q)[0]


def test_kasir_punya_nomor_folder_dan_revisi_void(buka):
    q = crm(buka, "#kasir", arsip=True)
    q.evaluate(DRIVE)
    q.click("[data-kt2=hv]")
    q.click("#kr summary")
    q.fill("#knm", "Ibu Sitti")
    q.click("[data-kbayar=Cash]")
    q.wait_for_function("__F.filter(f=>f.title.endsWith('.pdf')&&!/Berita acara/.test(f.title)).length===1", timeout=12000)
    q.wait_for_timeout(400)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=QRIS]")
    q.wait_for_function("__F.filter(f=>f.title.endsWith('.pdf')&&!/Berita acara/.test(f.title)).length===2", timeout=12000)
    q.wait_for_timeout(400)
    kode = q.evaluate("new Date().toLocaleDateString('sv-SE').replaceAll('-','')")
    assert [f["title"] for f in pdf(q)] == [
        f"{kode} KSR-{kode[2:]}-001 Ibu Sitti.pdf",
        f"{kode} KSR-{kode[2:]}-002.pdf",
    ]
    assert "02 Cashier" in [f["title"] for f in q.evaluate("__F")]
    a, b = (baca(f).pages[0].extract_text() for f in pdf(q))
    assert "Ibu Sitti" in a and "Lunas" in a and "Cash" in a
    assert "Pembeli langsung" in b and "QRIS" in b
    assert all(x["arsip"]["n"] == 1 for x in q.evaluate("Object.entries(__D).find(x=>x[0].includes('/kasir/'))[1].s"))
    q.click("[data-kvoid] >> nth=0")
    q.check("#dlg [name=al] >> nth=0")
    q.click("[data-kvoidya]")
    q.wait_for_function("__F.filter(f=>f.title.endsWith('.pdf')&&!/Berita acara/.test(f.title)).length===3", timeout=12000)
    assert pdf(q)[2]["title"] == f"{kode} KSR-{kode[2:]}-002 revisi 1.pdf"
    t = baca(pdf(q)[2]).pages[0].extract_text()
    assert "Dibatalkan" in t and "Dikembalikan" in t and "Kelebihan" not in t
