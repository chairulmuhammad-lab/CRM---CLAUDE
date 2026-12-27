"""Layar tunggu: logo dan latar buram saat menunggu, hilang begitu siap, tidak pernah mengunci halaman."""
from conftest import dokumen_awal

LAMBAT = (
    "localStorage.setItem('crm','1');const _u=window.claude.use;"
    "window.claude.use=async n=>{await new Promise(r=>setTimeout(r,window.__tunda??1500));return _u(n)};"
)


def test_toko_yang_langsung_siap_tidak_ditahan(buka):
    q = buka()
    q.wait_for_timeout(700)
    assert q.is_hidden("#muat") and q.is_visible("#toko")


def test_crm_menunggu_dengan_logo_lalu_terbuka(buka, peramban):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#pesanan")
    q.add_init_script(LAMBAT)
    q.reload()
    q.wait_for_timeout(800)
    assert q.is_visible("#muat svg")
    assert "blur" in q.evaluate("getComputedStyle(document.querySelector('#muat')).backdropFilter")
    assert q.evaluate("Math.round(document.querySelector('#muat svg').getBoundingClientRect().height)") == 48
    q.wait_for_selector("#muat", state="hidden", timeout=9000)
    assert q.is_visible("#main h1")


def test_gagal_memperbarui_toko_tidak_mengunci_halaman(buka):
    q = buka(dok=dokumen_awal(), user={"pemilik": True, "id": "u1"}, hash="#dashboard")
    q.evaluate(
        "()=>{const u=window.claude.use;window.claude.use=async n=>n==='artifact'"
        "?{publish:()=>new Promise((_,g)=>setTimeout(()=>g({code:'x'}),900))}:u(n)}"
    )
    q.click("text=Perbarui toko")
    q.wait_for_timeout(600)
    assert q.inner_text("#wait") == "Memperbarui toko…"
    q.wait_for_selector("#muat", state="hidden", timeout=5000)
    assert "Toko belum diperbarui" in q.inner_text("#toast")
