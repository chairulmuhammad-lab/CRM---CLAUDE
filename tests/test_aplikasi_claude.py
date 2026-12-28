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
