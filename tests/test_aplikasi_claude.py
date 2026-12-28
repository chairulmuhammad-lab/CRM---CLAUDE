"""Terpasang sebagai aplikasi laptop lewat Install as app."""
import base64
import struct

from conftest import dokumen_awal

APLIKASI = (
    "window.__ikon=[];window.claude||={use:async()=>null};const _v=window.claude.use;window.claude.use=async n=>n==='desktop'"
    "?{install:{},app:{dock:{setIcon:async x=>{window.__ikon.push(x);return{written:true}}}}}:_v(n);"
)
P = {"pemilik": True, "id": "u1"}


def pasang(q, tambah=""):
    q.add_init_script(APLIKASI + "localStorage.removeItem('crm');" + tambah)
    q.reload()
    q.wait_for_timeout(1500)


def test_aplikasi_langsung_crm_dengan_logo(buka):
    q = buka(dok=dokumen_awal(), user=P)
    pasang(q)
    assert q.is_visible("#app") and q.is_hidden("#toko") and q.is_visible("#main h1")
    ikon = q.evaluate("window.__ikon")
    assert len(ikon) == 1 and len(ikon[0]) < 256_000
    isi = base64.b64decode(ikon[0].split(",")[1])
    assert isi[:4] == b"\x89PNG" and struct.unpack(">II", isi[16:24]) == (256, 256)


def test_toko_di_aplikasi_tetap_bisa_dibuka(buka):
    q = buka(dok=dokumen_awal(), user=P, hash="#toko")
    pasang(q)
    assert q.is_visible("#toko")


def test_pembeli_tetap_melihat_toko(buka):
    q = buka()
    pasang(q)
    assert q.is_visible("#toko") and q.is_hidden("#app")


def test_tombol_pasang_lalu_buka(buka, tmp_path):
    q = buka(dok=dokumen_awal(), user=P)
    q.set_viewport_size({"width": 560, "height": 800})
    pasang(q, "window.__a=[];const _w=window.claude.use;window.claude.use=async n=>n==='desktop'?{install:{state:async()=>'available',"
           "request:async()=>{window.__a.push('pasang');return 'installed'},open:async()=>{window.__a.push('buka');return 'opened'}}}:_w(n);")
    q.wait_for_selector("text=Pasang di laptop")
    q.screenshot(path="/tmp/pasang.png")
    q.click("[data-apl]")
    q.click("text=Buka aplikasi")
    q.wait_for_selector("text=Pallontara sedang dibuka")
    assert q.evaluate("window.__a") == ["pasang", "buka"]
    q.click("#dlg [data-x]")
    q.evaluate("location.hash='kasir'")
    q.wait_for_timeout(400)
    assert q.locator("[data-apl]").count() == 0


def test_browser_biasa_tanpa_tombol(buka):
    q = buka(dok=dokumen_awal(), user=P)
    pasang(q, "const _w=window.claude.use;window.claude.use=async n=>n==='desktop'?{install:{state:async()=>'unavailable'}}:_w(n);")
    assert q.locator("[data-apl]").count() == 0 and q.is_visible("#main h1")


def test_buka_yang_macet_tetap_memberi_cara(buka):
    """open() dari Claude bisa menolak atau tidak pernah menjawab. Orangnya tidak boleh dibiarkan tanpa kabar."""
    for buka_apl in ("async()=>'unavailable'", "()=>new Promise(()=>{})", "()=>{throw Error('EPERM')}"):
        q = buka(dok=dokumen_awal(), user=P)
        pasang(q, "const _w=window.claude.use;window.claude.use=async n=>n==='desktop'?{install:{state:async()=>'installed',open:%s}}:_w(n);" % buka_apl)
        q.click("[data-apl]")
        q.wait_for_selector("text=Ketik Pallontara, lalu tekan Enter.", timeout=6000)
        assert q.is_enabled("[data-apl]")
