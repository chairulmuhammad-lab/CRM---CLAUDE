"""Koreksi alur admin: uang, catatan, nomor invoice, stok, ubah, batal, dan unduhan."""
import json
import re
import time

import pytest
from conftest import tutup_pesan, TIRUAN, dokumen_awal, isi_pembeli, tambah, teks_wa
from test_checkout import pesan
from test_tautan_catat import ADMIN, tautan

import build

PESAN = "Kode pesanan: TK-261227-AAAA\nNama: Budi\nWhatsApp: 081311112222\n\nHVS [HV-A480]\nJumlah: 2 rim × Rp 72.000\n\nPengiriman: Ambil di toko\nKode unik: 200\nTotal bayar: Rp 144.200\nMetode: Transfer bank"


def dok_pesanan(q):
    return [v for k, v in q.evaluate("window.__D").items() if k.startswith("crm/data/orders/")]


def stok(q, id="hv"):
    return q.evaluate(f"window.__D['crm/data/catalog/{id}'].stok")


def catat(q, teks=PESAN):
    q.evaluate("location.hash='wa'")
    q.wait_for_timeout(200)
    q.click("[data-pesan]")
    q.fill("#wp", teks)
    q.click("#fwa .act button >> nth=0")
    q.wait_for_timeout(400)


def bayar(q, n):
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-pay]")
    q.fill("#amt", str(n))
    q.check("#fpay input[type=checkbox]")
    q.click("#fpay button >> nth=0")
    tutup_pesan(q)
    q.wait_for_timeout(400)


def antrean(q):
    q.evaluate("location.hash='wa'")
    q.wait_for_timeout(200)
    return q.eval_on_selector_all(".wl .wq strong", "e=>e.map(x=>x.textContent)")


def crm(buka, hash="#wa", **cfg):
    d = dokumen_awal()
    d["crm/config"].update(cfg)
    return buka(dok=d, user=ADMIN, hash=hash)


def test_rekening_kosong_tidak_bisa_mengaku_bayar(buka, toko_html, foto):
    q = buka(toko_html(norek="", qris=""))
    pesan(q, foto)
    assert q.get_attribute("#co-wa", "href") is None
    assert "rekeningnya belum dipasang" in q.inner_text("#co-ket")


@pytest.mark.parametrize("nomor,sah", [("123456789", False), ("0812345", False), ("081234567890", True), ("+62 812-3456-7890", True), ("+60123456789", True)])
def test_nomor_whatsapp_diperiksa(buka, toko_html, nomor, sah):
    q = buka(toko_html())
    tambah(q, "hv")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    q.fill("#tk-nm", "Ani")
    q.fill("#tk-tl", nomor)
    q.click('[data-lanjut="2"]')
    assert q.is_visible("[data-kr=ambil]") == sah


def test_catatan_pembeli_sampai_ke_papan(buka, toko_html, foto):
    q = buka(toko_html())
    q.fill("#tk-ct", "Ukuran 3 x 1 m\nWarna biru")  if q.is_visible("#tk-ct") else None
    tambah(q, "nt")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    q.fill("#tk-ct", "Ukuran 3 x 1 m\nWarna biru")
    isi_pembeli(q)
    q.click("[data-kr=ambil]")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    q.set_input_files("#co-file", foto)
    q.wait_for_selector("#co-bk img")
    for hash, tempel in ((tautan(q), None), ("#wa", teks_wa(q))):
        a = crm(buka, hash)
        if tempel:
            a.click("[data-pesan]")
            a.fill("#wp", tempel)
        a.click("#fwa .act button >> nth=0")
        a.wait_for_timeout(400)
        a.evaluate("location.hash='pesanan'")
        a.wait_for_timeout(200)
        assert "Ukuran 3 x 1 m" in a.inner_text(".job") and "Untuk admin" not in a.inner_text(".job")
        assert dok_pesanan(a)[0]["st"] == 0


def test_harga_lama_dihormati_harga_palsu_ditolak(buka):
    d = dokumen_awal()
    d["crm/data/catalog/hv"].update(price=80000, riwayat=[{"p": 71000, "t": time.time() * 1000}])
    for harga, pakai in ((71000, 71000), (72000, 72000), (1000, 80000)):
        q = buka(dok=d, user=ADMIN, hash="#wa")
        catat(q, PESAN.replace("Rp 72.000", f"Rp {harga:,}".replace(",", ".")))
        assert dok_pesanan(q)[0]["price"] == 2 * pakai


def test_barang_siap_jual_langsung_siap(buka):
    q = crm(buka)
    catat(q)
    assert dok_pesanan(q)[0]["st"] == 3


def test_batal_mengembalikan_stok_dan_menjaga_nomor(buka):
    q = crm(buka)
    catat(q)
    bayar(q, 144200)
    assert stok(q) == 23
    q.click("[data-inv]")
    q.click("[data-batal]")
    assert "harus Anda kembalikan" in q.inner_text("#dlg")
    q.check("#dlg [name=al] >> nth=0")
    q.click("[data-batalya]")
    q.wait_for_timeout(400)
    o = dok_pesanan(q)[0]
    assert stok(q) == 25 and o["batal"] and o["no"].endswith("001")
    assert antrean(q) == ["Overpaid", "Order cancelled"] or set(antrean(q)) == {"Overpaid", "Order cancelled"}
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-ref]")
    q.click("#fref button >> nth=0")
    q.wait_for_timeout(300)
    assert "Cancelled" in q.inner_text("#rows")
    catat(q, PESAN.replace("AAAA", "BBBB"))
    assert sorted(x["no"][-3:] for x in dok_pesanan(q)) == ["001", "002"]


def test_batal_yang_belum_dibayar_tidak_menagih(buka):
    q = crm(buka)
    catat(q, PESAN.replace("Metode: Transfer bank", "Metode:"))
    q.evaluate("location.hash='tagihan'")
    q.wait_for_timeout(200)
    q.click("[data-inv]")
    q.click("[data-batal]")
    q.check("#dlg [name=al] >> nth=0")
    q.click("[data-batalya]")
    q.wait_for_timeout(300)
    assert antrean(q) == ["Order cancelled"]


def test_ubah_jumlah_menghitung_ulang_dan_bisa_diurungkan(buka):
    q = crm(buka)
    catat(q)
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    q.click(".job [data-inv]")
    q.click("[data-ubahp]")
    q.fill('[data-ubq="0"]', "5")
    q.fill("#ub-n", "Antar sore")
    q.fill("#ub-b", "2027-01-05")
    q.click("#fub button >> nth=0")
    q.wait_for_timeout(400)
    o = dok_pesanan(q)[0]
    assert stok(q) == 20 and o["total"] == 5 * 72000 + 200 and o["catatan"] == "Antar sore"
    assert q.evaluate("t=>new Date(t).toLocaleDateString('sv-SE')", o["by"]) == "2027-01-05"
    q.click("#toast button")
    q.wait_for_timeout(300)
    assert stok(q) == 23 and dok_pesanan(q)[0]["total"] == 144200


def test_ubah_pesanan_khusus(buka):
    d = dokumen_awal()
    now = int(time.time() * 1000)
    d["crm/data/orders/a"] = dict(no="INV-2612-009", c="Uji", tel="", job="Brosur", st=0, by=now, price=100000, ppn=11000, kode=101, total=111101, made=now, pays=[{"t": now, "n": 111101}], refund=[], wa={"inv": 1, "p0": 1})
    q = buka(dok=d, user=ADMIN, hash="#pesanan")
    q.click(".job [data-inv]")
    q.click("[data-ubahp]")
    q.fill("#ub-p", "200000")
    q.click("#fub button >> nth=0")
    q.wait_for_timeout(400)
    assert dok_pesanan(q)[0]["total"] == 222101
    assert "Underpaid notice" in antrean(q)


def test_belum_lunas_diperingatkan_dan_riwayat_terlihat(buka):
    q = crm(buka)
    catat(q)
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    q.click(".job [data-next]")
    assert "Belum lunas" in q.inner_text("#dlg") and dok_pesanan(q)[0]["st"] == 3
    q.click("[data-paksa]")
    q.wait_for_timeout(300)
    assert dok_pesanan(q)[0]["st"] == 4
    assert "Budi" in q.inner_text("#main .rw") and "sisa Rp 144.200" in q.inner_text("#main .rw")
    q.click("[data-mundur]")
    q.wait_for_timeout(300)
    assert dok_pesanan(q)[0]["st"] == 3


def test_barang_terakhir_diminta_tanya_dulu(buka, toko_html):
    produk = [dict(p, sisa=1) if p["id"] == "hv" else p for p in build.data_toko()["produk"]]
    q = buka(toko_html(produk=produk))
    tambah(q, "hv")
    q.click("[data-keranjang] >> nth=0")
    q.click("#tk-go")
    isi_pembeli(q)
    q.click("[data-kr=ambil]")
    q.click('[data-lanjut="3"]')
    q.click("[data-met=transfer]")
    assert "hampir habis" in q.inner_text("#co-info")


def test_unduhan(buka):
    d = dokumen_awal()
    q = buka(dok=d, user=ADMIN, hash="#wa")
    q.evaluate("""()=>{const u=window.claude.use;window.__F=[];window.claude.use=n=>n==='downloads'?Promise.resolve({save:async x=>{window.__F.push(x)}}):u(n)}""")
    catat(q, PESAN.replace("Budi", "=SUM(1)"))
    q.evaluate("location.hash='akses'")
    q.wait_for_timeout(200)
    q.click("[data-unduh=json]")
    q.wait_for_timeout(200)
    (cad,) = q.evaluate("window.__F")
    assert len(json.loads(cad["data"])["orders"]) == 1


def test_dua_admin_bersamaan(peramban, tmp_path):
    """Dua peramban, satu basis data. Snapshot sengaja tidak pernah sampai ke admin lain."""
    D, kunci = dokumen_awal(), {}

    def ambil(p, o):
        x = kunci.get(p)
        if x and x[0] != o["holder"] and x[1] > time.time():
            return {"acquired": False}
        kunci[p] = (o["holder"], time.time() + o["ttlMs"] / 1000)
        return {"acquired": True}

    bersama = TIRUAN.replace("__DOK__", json.dumps(D)).replace("__USER__", json.dumps(ADMIN)) + """
const lama=window.claude.use;window.claude.use=async n=>{const x=await lama(n);if(n!=='db')return x;return{
 doc:p=>({...x.doc(p),set:async d=>{await new Promise(r=>setTimeout(r,150));await dbSet(p,d);D[p]=d;fire()},acquire:o=>dbKunci(p,o)}),
 collection:c=>({...x.collection(c),get:async()=>{const m=await dbAll(c);return{docs:Object.keys(m).map(k=>snap(k,m[k])),metadata:{fromCache:false}}}})}};
"""
    c = peramban.new_context()
    c.expose_function("dbSet", lambda p, d: D.__setitem__(p, d))
    c.expose_function("dbKunci", ambil)
    c.expose_function("dbAll", lambda k: {p[len(k) + 1 :]: v for p, v in D.items() if p.startswith(k + "/")})
    c.add_init_script(bersama)
    (tmp_path / "h.html").write_text(build.rakit())
    hal = []
    for kode in ("AAAA", "BBBB"):
        q = c.new_page()
        q.goto((tmp_path / "h.html").as_uri() + "#wa")
        q.wait_for_timeout(500)
        q.click("[data-pesan]")
        q.fill("#wp", PESAN.replace("AAAA", kode))
        hal.append(q)
    for q in hal:
        q.evaluate("document.querySelector('#fwa .act button').click()")
    hal[1].wait_for_timeout(4500)
    pes = [v for k, v in D.items() if k.startswith("crm/data/orders/")]
    assert sorted(o["no"][-3:] for o in pes) == ["001", "002"]
    assert D["crm/data/catalog/hv"]["stok"] == 21
    c.close()


def test_stok_tertunda_tetap_terbit_setelah_halaman_dimuat_ulang(buka):
    d = dokumen_awal()
    d["crm/data/catalog/hv"]["stok"] = 20
    q = buka(dok=d, user=ADMIN, hash="#wa")
    catat(q)
    q.reload()
    q.wait_for_timeout(500)
    q.wait_for_function("window.__terbit.length===1", timeout=13000)
    b = buka(dok=d, user=ADMIN, hash="#wa")
    b.wait_for_timeout(10500)
    assert b.evaluate("window.__terbit.length") == 0


def test_dua_perintah_beruntun_saat_lambat(buka):
    q = crm(buka, "#kasir")
    q.click("[data-kt2=hv]")
    q.evaluate("window.__K={'crm/kunci':{h:'lain',t:Date.now()+900}}")
    q.evaluate("()=>{const b=document.querySelector('[data-kbayar=Cash]');b.click();b.click()}")
    q.evaluate("location.hash='keluar'")
    q.fill("#ke-n", "5000")
    q.select_option("#ke-k", "Transport")
    q.click("#fkel button")
    q.wait_for_timeout(3500)
    D = q.evaluate("window.__D")
    jual = [v for k, v in D.items() if k.startswith("crm/data/kasir/")]
    keluar = [v for k, v in D.items() if k.startswith("crm/data/keluar/")]
    assert len(jual) == 1 and len(jual[0]["s"]) == 1 and len(keluar) == 1 and len(keluar[0]["s"]) == 1


def test_muat_ulang_saat_menyimpan_tidak_menghilangkan_isian(buka):
    q = crm(buka, "#kasir")
    q.click("[data-kt2=hv]")
    q.evaluate("window.__K={'crm/kunci':{h:'lain',t:Date.now()+5000}}")
    q.click("[data-kbayar=Cash]")
    q.reload()
    q.wait_for_timeout(500)
    q.wait_for_function("window.__D['crm/data/catalog/hv'].stok===24", timeout=12000)
    assert len([v for k, v in q.evaluate("window.__D").items() if k.startswith("crm/data/kasir/")][0]["s"]) == 1
    q.evaluate("location.hash='keluar'")
    q.fill("#ke-n", "5000")
    q.select_option("#ke-k", "Transport")
    q.fill("#ke-c", "Parkir")
    q.reload()
    q.wait_for_timeout(500)
    assert (q.input_value("#ke-n"), q.input_value("#ke-k"), q.input_value("#ke-c")) == ("5000", "Transport", "Parkir")


def test_toko_tidak_terbit_saat_ada_yang_menyimpan(buka):
    q = crm(buka)
    catat(q)
    q.evaluate("window.__K['crm/kunci']={h:'lain',t:Date.now()+12000}")
    q.wait_for_timeout(10500)
    assert q.evaluate("window.__terbit.length") == 0
    q.wait_for_function("window.__terbit.length===1", timeout=8000)


def test_ongkir_ikut_berat_saat_jumlah_diubah(buka):
    q = crm(buka)
    catat(q, PESAN.replace("Pengiriman: Ambil di toko", "Pengiriman: JNE REG\nBerat: 5 kg\nOngkir: Rp 100.000\nAlamat: Jl. Uji").replace("144.200", "244.200"))
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    q.click(".job [data-inv]")
    q.click("[data-ubahp]")
    q.fill('[data-ubq="0"]', "4")
    assert q.input_value("#ub-o") == "200000" and "10 kg" in q.inner_text("#ub-kg")
    q.click("#fub button >> nth=0")
    q.wait_for_timeout(400)
    o = dok_pesanan(q)[0]
    assert o["total"] == 4 * 72000 + 200000 + 200 and o["kirim"]["kg"] == 10


def test_belum_bayar_ditahan_sebelum_print(buka):
    q = crm(buka)
    catat(q, PESAN.replace("[HV-A480]", "[KN-01]").replace("Rp 72.000", "Rp 45.000").replace("144.200", "90.200"))
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    q.click(".job [data-next]")
    assert "Belum dibayar" in q.inner_text("#dlg") and dok_pesanan(q)[0]["st"] == 0
    q.click("#dlg [data-x]")
    bayar(q, 50000)
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    assert "Menunggu desain" in q.inner_text(".job")
    q.click(".job [data-next]")
    assert "Desain belum diterima" in q.inner_text("#dlg") and dok_pesanan(q)[0]["st"] == 0
    q.click("#dlg [data-x]")
    q.click(".job [data-desain]")
    q.wait_for_timeout(300)
    assert "Desain diterima" in q.inner_text(".job") and q.locator("[data-desain]").count() == 0
    q.click(".job [data-next]")
    q.wait_for_timeout(300)
    assert dok_pesanan(q)[0]["st"] == 1 and dok_pesanan(q)[0]["desain"]


def test_desain_ditandai_langsung_dari_peringatan(buka):
    q = crm(buka)
    catat(q, PESAN.replace("[HV-A480]", "[KN-01]").replace("Rp 72.000", "Rp 45.000").replace("144.200", "90.200"))
    bayar(q, 90200)
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    q.click(".job [data-next]")
    q.click("[data-dsn]")
    q.wait_for_timeout(300)
    o = dok_pesanan(q)[0]
    assert o["st"] == 1 and o["desain"] and "Menunggu desain" not in q.inner_text("#main")


def test_kertas_siap_jual_tidak_menunggu_desain(buka):
    q = crm(buka)
    catat(q)
    q.evaluate("location.hash='pesanan'")
    q.wait_for_timeout(200)
    assert "desain" not in q.inner_text(".job").lower()
