"""Alasan pembatalan wajib, percobaan tidak masuk pembukuan, dan laporan, cadangan, serta daftar batal masuk ke Drive."""
import base64
import io
import json
import zipfile

from test_akses import orang
from test_alur_admin import bayar, catat, crm, dok_pesanan
from test_invoice_pdf import DRIVE, baca, pdf


def batal(q, alasan, ket=""):
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-inv] >> visible=true >> nth=0")
    q.click("[data-batal]")
    q.check(f'#dlg [value="{alasan}"]')
    q.fill("#al-c", ket)
    q.click("[data-batalya]")
    q.wait_for_timeout(300)


def test_alasan_wajib_dan_tercatat(buka):
    q = crm(buka)
    catat(q)
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-inv] >> visible=true >> nth=0")
    q.click("[data-batal]")
    q.click("[data-batalya]")
    assert "Pilih alasannya" in q.inner_text("#al-g") and not dok_pesanan(q)[0].get("batal")
    q.check('#dlg [value="Lainnya"]')
    q.click("[data-batalya]")
    assert "keterangan" in q.inner_text("#al-g")
    q.fill("#al-c", "Pindah kota <b>")
    q.click("[data-batalya]")
    q.wait_for_timeout(300)
    o = dok_pesanan(q)[0]
    assert (o["al"], o["alc"], o["oleh"]) == ("Lainnya", "Pindah kota <b>", "Pemilik")
    q.evaluate("location.hash='buku'")
    q.wait_for_timeout(300)
    t = q.inner_text("#main")
    assert "1 pembatalan, Rp" in t and "Pindah kota <b>" in t and "Oleh Pemilik" in t


def test_percobaan_keluar_dari_pembukuan_dan_tanpa_pesan(buka):
    q = crm(buka)
    catat(q)
    bayar(q, 144200)
    batal(q, "Hanya percobaan")
    o = dok_pesanan(q)[0]
    assert o["pays"] == [] and o["paysUji"][0]["n"] == 144200
    q.evaluate("location.hash='buku'")
    q.wait_for_timeout(300)
    assert q.inner_text(".a3 b >> nth=0") == "Rp 0" and "1 percobaan tidak dihitung" in q.inner_text("#main")
    q.evaluate("location.hash='wa'")
    q.wait_for_timeout(200)
    assert q.locator("[data-msg]").count() == 0


def test_admin_tidak_bisa_menyebut_pesanan_lunas_percobaan(buka):
    lunas = {"crm/data/orders/o2": {
        "no": "INV-2", "c": "Tono", "tel": "", "job": "Kertas", "st": 0, "by": 1, "price": 1000, "ppn": 0, "total": 1000,
        "made": 1, "pays": [{"t": 1, "n": 1000, "m": "Cash"}], "refund": [], "wa": {}, "items": [],
    }}  # fmt: skip
    q = orang(buka, "admin", "#pesanan", ubah=lunas)
    for i, ada in (("o1", 1), ("o2", 0)):
        q.click(f"[data-inv={i}] >> visible=true")
        q.click("[data-batal]")
        assert q.locator('#dlg [value="Hanya percobaan"]').count() == ada
        q.click("#dlg [data-x]")
    q.click("[data-inv=o1] >> visible=true")
    q.click("[data-batal]")
    q.check('#dlg [value="Tidak jadi bayar"]')
    q.click("[data-batalya]")
    q.wait_for_function("__D['crm/data/orders/o1'].batal")
    assert q.evaluate("__D['crm/data/orders/o1'].oleh") == "Budi"


def test_closing_menghasilkan_laporan_dan_cadangan_mingguan(buka):
    q = crm(buka, "#kasir", arsip=True)
    q.evaluate(DRIVE)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    q.click("[data-tutup2]")
    q.fill("#tu-a", "100000")
    q.fill("#tu-h", "170000")
    q.fill("#tu-c", "Salah kembalian")
    q.click("#ftut button >> nth=0")
    q.wait_for_function("__F.some(f=>/Backup/.test(f.title))", timeout=15000)
    q.wait_for_timeout(500)
    F = {f["title"][9:]: f for f in q.evaluate("__F")}
    induk = {f["id"]: f for f in q.evaluate("__F")}
    kode = q.evaluate("new Date().toLocaleDateString('sv-SE').replaceAll('-','')")
    lap, cad = F["Daily report.pdf"], F["Backup CRM Pallontara.json"]
    assert lap["title"].startswith(kode + " ") and cad["title"].startswith(kode + " ")
    assert induk[induk[induk[lap["parentId"]]["parentId"]]["parentId"]]["title"] == "03 Daily report"
    t = baca(lap).pages[0].extract_text()
    for x in ("Rp 72.000", "Seharusnya di laci", "Rp 172.000", "kas kurang Rp 2.000", "Salah kembalian"):
        assert x in t, x
    isi = json.loads(base64.b64decode(cad["base64Content"]))
    assert isi["config"]["usaha"] is not None and isi["kasir"] and "akses" in isi
    n = q.evaluate("__F.length")
    q.wait_for_timeout(5000)
    assert q.evaluate("__F.length") == n


def test_daftar_batal_bulan_lalu_tersimpan_sekali(buka):
    q = crm(buka, arsip=True, cadangan=9e15)
    q.evaluate(DRIVE)
    q.evaluate("""(async()=>{const t=new Date();t.setDate(0);t.setHours(12);const d=await claude.use('db');
    await d.doc('crm/data/orders/z').set({no:'INV-9',c:'Rina & "Co"',tel:'',job:'Nota',st:4,stAsal:1,by:1,price:5000,ppn:0,total:0,
    totalAsal:5000,made:+t,batal:+t,al:'Stok habis',oleh:'Budi',pays:[],refund:[],wa:{x:1},items:[]})})()""")
    q.wait_for_function("__F.some(f=>/ Cancelled /.test(f.title))", timeout=15000)
    q.wait_for_timeout(5500)
    C = [f for f in q.evaluate("__F") if " Cancelled " in f["title"]]
    assert len(C) == 1 and pdf(q) == []
    z = zipfile.ZipFile(io.BytesIO(base64.b64decode(C[0]["base64Content"])))
    s = z.read("xl/worksheets/sheet1.xml").decode()
    for x in ("INV-9", "Stok habis", "Budi", "Print", "<v>5000</v>"):
        assert x in s, x


def test_dua_tab_tidak_menyimpan_dobel(buka):
    q = crm(buka, "#kasir")
    q.evaluate(DRIVE)
    q.evaluate("(window.__K||={})['crm/kunci-drive']={h:'tab lain',t:Date.now()+7000}")
    q.evaluate("(async()=>{const d=await claude.use('db');await d.doc('crm/config').set({...__D['crm/config'],arsip:true})})()")
    q.wait_for_timeout(5500)
    assert q.evaluate("__F") == []
    # Tab lain selesai lebih dulu dan mencatat cadangannya
    q.evaluate("(async()=>{const d=await claude.use('db');await d.doc('crm/config').set({...__D['crm/config'],cadangan:Date.now(),arsipStok:{v:'2|'+new Date().toLocaleDateString('sv-SE').slice(0,7)+'|0',h:'',n:1,t:1}})})()")
    q.wait_for_timeout(38000)
    assert q.evaluate("__F") == []


def test_berita_acara_dibuat_setelah_alasan_dan_direvisi_saat_uang_kembali(buka):
    q = crm(buka, arsip=True, cadangan=9e15)
    q.evaluate(DRIVE)
    catat(q)
    bayar(q, 144200)
    batal(q, "Stok habis", "Kertas (HVS) kosong & belum datang")
    ba = "f=>/Berita acara/.test(f.title)"
    q.wait_for_function(f"__F.some({ba})", timeout=15000)
    q.wait_for_timeout(500)
    kode = q.evaluate("new Date().toLocaleDateString('sv-SE').replaceAll('-','')")
    o = dok_pesanan(q)[0]
    F = q.evaluate(f"__F.filter({ba})")
    assert F[0]["title"] == f"{kode} Berita acara {o['no']} Budi.pdf"
    induk = {f["id"]: f for f in q.evaluate("__F")}
    assert induk[induk[induk[F[0]["parentId"]]["parentId"]]["parentId"]]["title"] == "08 Cancelled"
    t = baca(F[0]).pages[0].extract_text()
    for x in (f"BA-{o['no']}", "Budi", "Stok habis", "Kertas (HVS) kosong & belum datang", "Pemilik",
              "Masih harus dikembalikan", "Rp 144.200", "Disetujui oleh"):  # fmt: skip
        assert x in t, x
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-ref] >> visible=true >> nth=0")
    q.click("#fref button >> nth=0")
    q.wait_for_function(f"__F.filter({ba}).length===2", timeout=15000)
    F = q.evaluate(f"__F.filter({ba})")
    t = baca(F[1]).pages[0].extract_text()
    assert F[1]["title"].endswith("revisi 1.pdf") and "Masih harus" not in t and "Sudah dikembalikan" in t


def test_void_lama_tanpa_alasan_menunggu_diisi(buka):
    q = crm(buka, "#kasir", cadangan=9e15)
    q.evaluate(DRIVE)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    q.evaluate("""(async()=>{const k=Object.keys(__D).find(x=>x.includes('/kasir/')),d=await claude.use('db'),v=JSON.parse(JSON.stringify(__D[k]));
    v.s[0].batal=Date.now();await d.doc(k).set(v);await d.doc('crm/config').set({...__D['crm/config'],arsip:true})})()""")
    q.wait_for_timeout(6000)
    assert not [f for f in q.evaluate("__F") if "Berita acara" in f["title"]]
    q.evaluate("location.hash='buku'")
    q.wait_for_timeout(300)
    q.click("[data-alasan]")
    q.check('#dlg [value="Salah catat"]')
    q.click("[data-alasanya]")
    q.wait_for_function("__F.some(f=>/Berita acara KSR-/.test(f.title))", timeout=15000)


def test_stok_tersimpan_bulanan_dan_setelah_dihitung(buka):
    q = crm(buka, "#kasir", cadangan=9e15)
    q.evaluate(DRIVE)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(300)
    q.evaluate("(async()=>{const d=await claude.use('db');await d.doc('crm/config').set({...__D['crm/config'],arsip:true})})()")
    st = "f=>/ Stock/.test(f.title)&&f.base64Content"
    q.wait_for_function(f"__F.some({st})", timeout=15000)
    q.wait_for_timeout(5500)
    F = q.evaluate(f"__F.filter({st})")
    kode = q.evaluate("new Date().toLocaleDateString('sv-SE').replaceAll('-','')")
    assert [f["title"] for f in F] == [f"{kode} Stock"]
    induk = {f["id"]: f for f in q.evaluate("__F")}
    assert induk[induk[induk[F[0]["parentId"]]["parentId"]]["parentId"]]["title"] == "05 Stock"
    import openpyxl
    buku = lambda f: list(openpyxl.load_workbook(io.BytesIO(base64.b64decode(f["base64Content"]))).active.iter_rows(values_only=True))
    nama = q.evaluate("__D['crm/data/catalog/hv'].n")
    hv = next(r for r in buku(F[0]) if r[0] == nama)
    sisa = q.evaluate("__D['crm/data/catalog/hv'].stok")
    assert hv[4] == 1 and hv[6] == sisa and hv[14] == "Belum pernah" and hv[11] and ":" in hv[17].replace(".", ":")
    q.evaluate("location.hash='stok'")
    q.wait_for_timeout(200)
    q.click("[data-opname]")
    q.fill('[data-op="catalog/hv"]', str(sisa - 2))
    q.fill("#op-c", "basah")
    q.click("#fopn button >> nth=0")
    q.wait_for_function(f"__F.filter({st}).length===2", timeout=15000)
    F = q.evaluate(f"__F.filter({st})")
    hv = next(r for r in buku(F[1]) if r[0] == nama)
    assert F[1]["title"].endswith("Stock revisi 1") and hv[6] == sisa - 2 and hv[5] == -2 and hv[15] == -2
    wb = openpyxl.load_workbook(io.BytesIO(base64.b64decode(F[1]["base64Content"])))
    assert wb.sheetnames == ["Stock", "Stock movement", "Stock count"]
    g = list(wb["Stock movement"].iter_rows(values_only=True))
    assert [r[3] for r in g[1:]] == ["Stock count", "Cashier"] and g[2][5] == 1 and g[2][8].startswith("KSR-") and all(r[0] and r[1] for r in g[1:])
    assert list(wb["Stock count"].iter_rows(values_only=True))[1][3:6] == (sisa, sisa - 2, -2)
