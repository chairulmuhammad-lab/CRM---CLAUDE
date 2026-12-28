"""Garis atas yang menyatu di aplikasi laptop. Jendelanya tiruan dari API desktop Claude."""
from conftest import dokumen_awal

P = {"pemilik": True, "id": "u1"}
JENDELA = """Object.defineProperty(screen,'availWidth',{get:()=>1600});Object.defineProperty(screen,'availHeight',{get:()=>860});window.__c=[];const J=k=>JSON.parse(localStorage.getItem('__'+k)||'null'),T=(k,v)=>localStorage.setItem('__'+k,JSON.stringify(v));
const _b=window.claude.use;window.claude.use=async n=>n==='desktop'?{install:{},os:{platform:async()=>'%s'},app:{dock:{setIcon:async()=>({})}},notification:{show:async()=>{}},
permissions:{state:async k=>J('izin')||'prompt',request:async()=>{window.__c.push('minta');const j=J('jawab')||'granted';T('izin',j);return{overlay:j,notifications:j}},manage:async()=>{window.__c.push('atur')}},
window:{getOptions:async()=>({options:{},applied:J('opsi')||{}}),setOptions:async o=>{T('opsi',o);T('kali',(J('kali')||0)+1);setTimeout(()=>location.reload(),50);return{applied:'now',reloading:true}},
hide:async()=>window.__c.push('kecil'),getBounds:async()=>({x:10,y:20,width:1000,height:700}),setBounds:async b=>window.__c.push(['ukuran',b]),place:async p=>window.__c.push(['penuh',p.anchor])}}:_b(n);"""


def aplikasi(buka, os="win32", awal=""):
    q = buka(dok=dokumen_awal(), user=P)
    q.set_viewport_size({"width": 1200, "height": 760})
    q.add_init_script(JENDELA % os)
    if awal:
        q.evaluate(awal)
    q.reload()
    q.wait_for_timeout(1200)
    return q


def ls(q, k):
    return q.evaluate(f"JSON.parse(localStorage.getItem('{k}'))")


def test_tidak_pernah_meminta_izin_sendiri(buka):
    q = aplikasi(buka)
    assert q.evaluate("window.__c") == [] and q.is_hidden("#bk")
    q.click('[data-bk="nanti"]')
    q.wait_for_timeout(300)
    assert q.locator('.demo [data-bk="satu"]').count() == 0 and q.is_visible("text=Memakai garis Windows")


def test_satukan_lalu_kembalikan(buka):
    q = aplikasi(buka)
    q.click('[data-bk="satu"]')
    q.wait_for_selector("#bk:not([hidden])")
    q.wait_for_timeout(900)
    assert ls(q, "__opsi")["frame"] is False and ls(q, "__kali") == 1, "tidak boleh memuat ulang terus"
    q.screenshot(path="/tmp/bk1.png")
    a = q.evaluate("[document.querySelector('#bk').getBoundingClientRect().left,document.querySelector('#app aside').getBoundingClientRect().right]")
    assert abs(a[0] - a[1]) <= 1
    q.click('[data-bk="kecil"]')
    q.click('[data-bk="besar"]')
    assert q.evaluate("window.__c") == ["kecil", ["penuh", "top_left"]]
    # judul halaman tetap terlihat di bawah garis saat digulir
    q.evaluate("scrollTo(0,500)")
    q.wait_for_timeout(200)
    assert q.evaluate("document.querySelector('#main>.top').getBoundingClientRect().top") >= 35
    q.screenshot(path="/tmp/bk2.png")
    q.evaluate("window.close=()=>{}")
    q.click('[data-bk="tutup"]')
    q.wait_for_selector("text=Alt F4")
    q.click('[data-bk="pisah"]')
    q.wait_for_selector("text=Memakai garis Windows")
    assert q.is_hidden("#bk") and ls(q, "__opsi") == {}


def test_izin_lepas_setelah_diperbarui(buka):
    q = aplikasi(buka, awal="localStorage.setItem('crm-bingkai','1');localStorage.setItem('__izin','\"prompt\"')")
    assert q.is_hidden("#bk") and q.evaluate("window.__c") == [] and ls(q, "__kali") is None
    assert q.is_visible('.demo [data-bk="satu"]')
    q = aplikasi(buka, awal="localStorage.setItem('crm-bingkai','1');localStorage.setItem('__izin','\"granted\"')")
    q.wait_for_selector("#bk:not([hidden])")
    assert ls(q, "__kali") == 1


def test_izin_ditolak(buka):
    q = aplikasi(buka, awal="localStorage.setItem('__jawab','\"denied\"')")
    q.click('[data-bk="satu"]')
    q.wait_for_selector("text=Izinnya belum diberikan")
    assert ls(q, "__kali") is None and q.is_visible("#main h1")


def test_bukan_windows_atau_browser(buka):
    q = aplikasi(buka, os="darwin")
    assert q.locator("[data-bk]:visible").count() == 0


def test_tata_letak_menyatu_di_semua_ukuran(buka):
    q = aplikasi(buka, awal="localStorage.setItem('__opsi','{\"frame\":false}')")
    for l in (440, 700, 900, 1200, 1500):
        q.set_viewport_size({"width": l, "height": 760})
        for h in ("ringkasan", "kasir", "katalog", "toko"):
            q.evaluate(f"scrollTo(0,0);location.hash='{h}'")
            q.wait_for_timeout(150)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"), (l, h)
            t = q.evaluate("(document.querySelector('#toko').hidden?document.querySelector('#main h1'):document.querySelector('#toko header')).getBoundingClientRect().top")
            assert t >= 35, (l, h, t)
            if l == 1200:
                q.screenshot(path=f"/tmp/bk-{h}.png")
    q.set_viewport_size({"width": 440, "height": 760})
    q.evaluate("location.hash='kasir'")
    q.wait_for_timeout(200)
    q.screenshot(path="/tmp/bk-kecil.png")
