"""Team chat: pesan sampai, tidak saling menimpa, tanda baca, batas peran, dan aman dari kode sisipan."""
import time

from conftest import dokumen_awal

H = 86400000


def kini():
    return int(time.time() * 1000)


def orang(buka, siapa="pemilik", hash="#tim", dok=None, lebar=1440):
    d = dokumen_awal() | {
        "crm/data/akses/u2": {"n": "Rina", "ok": True, "p": "admin", "t": 1},
        "crm/data/akses/u3": {"n": "PCL", "ok": True, "p": "pcl", "t": 1},
    }
    q = buka(dok=d | (dok or {}), user={"pemilik": siapa == "pemilik", "id": siapa}, hash=hash, lebar=lebar)
    q.wait_for_selector("#main h1")
    return q


def obrol(u, *teks, umur=0, **x):
    t = kini() - umur
    return {
        f"crm/data/obrol/2026-01-01~{u}{umur}": {
            "u": u, "h": t - H, "M": [{"i": f"{u}{umur}{n}", "t": t + n, "x": k} for n, k in enumerate(teks)], **x,
        }
    }  # fmt: skip


def tersimpan(q, u):
    return q.evaluate(
        "u=>Object.entries(window.__D).filter(([k,d])=>k.startsWith('crm/data/obrol/')&&d.u===u).flatMap(([,d])=>d.M)", u
    )


def test_kirim_dan_pesan_orang_lain_masuk_sendiri(buka):
    q = orang(buka)
    assert "Belum ada pesan" in q.inner_text("#tm-isi") and "Rina, PCL" in q.inner_text(".tm")
    q.fill("#tm-q", "Kertas HVS sudah datang")
    q.press("#tm-q", "Enter")
    q.wait_for_timeout(150)
    assert [m["x"] for m in tersimpan(q, "pemilik")] == ["Kertas HVS sudah datang"]
    assert q.input_value("#tm-q") == ""
    # Sambil mengetik, pesan Rina muncul dan tulisan saya tidak hilang
    q.type("#tm-q", "Baik, sa")
    q.evaluate(
        "d=>{Object.assign(window.__D,d);return window.claude.use('db').then(b=>b.doc('crm/data/dibaca/u2').set({t:Date.now()+9e5}))}",
        obrol("u2", "Siap, saya simpan di rak"),
    )
    q.wait_for_timeout(200)
    t = q.inner_text("#tm-isi")
    assert "Siap, saya simpan di rak" in t and "Rina" in t and "Dibaca" in t
    assert q.input_value("#tm-q") == "Baik, sa" and q.evaluate("document.activeElement.id") == "tm-q"


def test_dua_tab_orang_yang_sama_tidak_saling_menimpa(buka):
    q = orang(buka)
    q.fill("#tm-q", "satu")
    q.press("#tm-q", "Enter")
    q.wait_for_timeout(150)
    # Tab lain menulis langsung ke dokumen yang sama tanpa kabar ke tab ini
    q.evaluate(
        "()=>{const k=Object.keys(window.__D).find(x=>x.startsWith('crm/data/obrol/'));const d=structuredClone(window.__D[k]);"
        "d.M.push({i:'tab2',t:Date.now(),x:'dari tab lain'});window.__D[k]=d}"
    )
    q.fill("#tm-q", "dua")
    q.press("#tm-q", "Enter")
    q.wait_for_timeout(200)
    assert sorted(m["x"] for m in tersimpan(q, "pemilik")) == ["dari tab lain", "dua", "satu"]


def test_belum_dibaca_terlihat_di_menu_lalu_hilang(buka):
    q = orang(buka, hash="#stok", dok=obrol("u2", "a", "b", umur=60000))
    assert q.inner_text('#nav a[href="#tim"] b') == "2"
    q.click('#nav a[href="#tim"]')
    q.wait_for_timeout(1100)
    assert q.locator('#nav a[href="#tim"] b').count() == 0
    assert q.evaluate("window.__D['crm/data/dibaca/pemilik'].t") > 0


def test_kode_sisipan_tidak_jalan_dan_invoice_bisa_dibuka(buka):
    pes = {"id": "o1", "no": "INV-2612-001", "c": "Budi", "tel": "", "job": "Nota", "made": kini(), "due": kini(),
           "total": 1000, "st": 0, "pays": [], "items": []}  # fmt: skip
    isi = obrol("u2", '<img src=x onerror="window.__bocor=1">', "cek INV-2612-001 dan https://contoh.id/a\"b")
    q = orang(buka, dok=isi | {"crm/data/orders/o1": pes})
    assert q.locator("#tm-isi img").count() == 0 and q.evaluate("window.__bocor") is None
    assert q.locator("#tm-isi [data-inv=o1]").count() == 1
    assert q.get_attribute("#tm-isi .is a", "href") == "https://contoh.id/a"


def test_hapus_hanya_pesan_sendiri(buka):
    q = orang(buka, "u2", dok=obrol("u2", "salah ketik") | obrol("pemilik", "jangan hapus", o=1))
    assert "Pemilik" in q.inner_text("#tm-isi") and q.locator("[data-tmhapus]").count() == 1
    q.click("[data-tmhapus]")
    q.wait_for_timeout(200)
    assert "salah ketik" not in q.inner_text("#tm-isi") and "Pesan dihapus" in q.inner_text("#tm-isi")
    assert tersimpan(q, "u2")[0]["x"] == "" and tersimpan(q, "pemilik")[0]["x"] == "jangan hapus"


def test_gagal_kirim_bisa_diulang(buka):
    q = orang(buka)
    q.evaluate("window.__putus=1")
    q.fill("#tm-q", "tes sinyal")
    q.press("#tm-q", "Enter")
    q.wait_for_timeout(200)
    assert "Belum terkirim." in q.inner_text("#tm-isi") and tersimpan(q, "pemilik") == []
    # Kabar lain yang masuk tidak menghapus pesan yang gagal
    q.evaluate("window.claude.use('db').then(b=>b.doc('x/y').delete())")
    q.wait_for_timeout(150)
    assert "tes sinyal" in q.inner_text("#tm-isi")
    q.evaluate("window.__putus=0")
    q.click("[data-tmulang]")
    q.wait_for_timeout(200)
    assert [m["x"] for m in tersimpan(q, "pemilik")] == ["tes sinyal"]
    assert "Belum terkirim." not in q.inner_text("#tm-isi") and "g" not in tersimpan(q, "pemilik")[0]


def test_pembeli_dan_orang_tanpa_izin_tidak_melihat_chat(buka):
    q = buka(dok=dokumen_awal() | obrol("u2", "rahasia kantor"), user={"pemilik": False, "id": "u9"}, hash="#tim")
    q.wait_for_timeout(300)
    assert "Akses CRM perlu izin admin" in q.inner_text("#main") and "rahasia kantor" not in q.content().split("<script")[0]
    q = buka(hash="#tim")
    assert q.locator("#tm-isi").count() == 0
