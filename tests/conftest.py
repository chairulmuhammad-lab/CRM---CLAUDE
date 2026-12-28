"""Peramban dan penyimpanan tiruan untuk semua tes. Data di sini buatan, bukan data pelanggan."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.request import urlopen

import pytest
from playwright.sync_api import sync_playwright

AKAR = Path(__file__).parent.parent
sys.path.insert(0, str(AKAR))
import build  # noqa: E402

# Meniru window.claude: db (dokumen dan koleksi), artifact.publish, dan user
TIRUAN = """
const D=__DOK__,Ls=[];window.__D=D;window.__terbit=[];
const snap=(id,v)=>({id,exists:v!==undefined,data:()=>v,metadata:{fromCache:false}}),fire=()=>Ls.forEach(f=>f());window.__tulis=(p,d)=>{D[p]=d;Ls.filter(f=>p.startsWith(f.c)).forEach(f=>f())};
/* Gangguan buatan untuk uji: menggantung, menghitung percobaan, atau menolak isi tertentu */
const ganggu=async(p,d)=>{if(window.__macet)await new Promise(()=>{});if(p.includes("/eror/")&&"__coba" in window)window.__coba++;if(window.__tolak&&JSON.stringify(d).includes(window.__tolak))throw{code:"invalid_argument"};};
const doc=p=>({get:async()=>snap(p,D[p]),set:async d=>{await ganggu(p,d);if(window.__putus)throw{code:"unavailable"};D[p]=d;fire()},delete:async()=>{delete D[p];fire()},acquire:async o=>{const k=window.__K||={},x=k[p];if(x&&x.h!==o.holder&&x.t>Date.now())return{acquired:false};k[p]={h:o.holder,t:Date.now()+o.ttlMs};return{acquired:true}},onSnapshot:n=>{const f=()=>n(snap(p,D[p]));f.c=p;Ls.push(f);setTimeout(f)}});
const isiK=c=>({docs:Object.keys(D).filter(k=>k.startsWith(c+'/')).map(k=>snap(k.slice(c.length+1),D[k])),metadata:{fromCache:false}});
const collection=(c,u=()=>true)=>({where:(k,_,v)=>collection(c,d=>d[k]>=v),get:async()=>isiK(c),onSnapshot:n=>{const f=()=>n({docs:Object.keys(D).filter(k=>k.startsWith(c+'/')&&u(D[k])).map(k=>snap(k.slice(c.length+1),D[k])),metadata:{fromCache:false}});f.c=c+"/";Ls.push(f);setTimeout(f)}});
const user=__USER__;
window.claude={use:async n=>n==='db'?{doc,collection}:n==='artifact'?{publish:async h=>{window.__terbit.push(h)}}:n==='user'&&user?{isOwner:async()=>user.pemilik,id:async()=>user.id}:null};
"""


def dokumen_awal():
    awal = build.baca_json("awal.json")
    dok = {"crm/config": awal["cfg"]}
    dok |= {f"crm/data/papers/{k}": v for k, v in awal["paper"].items()}
    for p in build.baca_json("produk-contoh.json"):
        dok[f"crm/data/catalog/{p['id']}"] = {**{k: v for k, v in p.items() if k != "id"}, "contoh": True, "foto": ""}
    return dok


def tutup_pesan(q):
    """Setelah pembayaran dicatat, pesan untuk pembeli terbuka sendiri. Tes yang tidak memerlukannya menutupnya."""
    q.wait_for_timeout(500)
    if q.locator("#dlg #tx").count():
        q.click("#dlg [data-x]")


def data_terbit(html):
    return json.loads(re.search(r'id="toko-data">(.*?)</script>', html, re.S)[1])


@pytest.fixture(scope="session")
def peramban():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def buka(peramban, tmp_path):
    """buka(html=None, dok=None, user=None, hash='') mengembalikan halaman; galat JavaScript menggagalkan tes.
    user kosong berarti pemilik; user=False berarti identitasnya tidak terbaca."""
    galat, konteks, proses = [], [], []
    # APLIKASI=folder aplikasi-rust: CRM yang sama diuji di atas penyimpanan Rust, bukan tiruan
    rust = os.environ.get("APLIKASI")

    def _rust(dok, user, hash, q):
        d = tmp_path / f"rust{len(proses)}"
        p = subprocess.Popen([os.environ.get("UJI", f"{rust}/target/debug/uji"), d, f"{rust}/dist-uji/index.html"], stdout=subprocess.PIPE, text=True)
        proses.append(p)
        alamat = "http://" + p.stdout.readline().strip()
        isi = {"perintah": "tulis", "isi": {"w": list(dok.items())}}
        assert "ok" in json.load(urlopen(alamat + "/panggil", json.dumps(isi).encode()))
        q.add_init_script(
            f"window.__USER={json.dumps(user or None)};window.__terbit=[];"
            "Object.defineProperty(window,'__D',{get:()=>window.pallontara?.D})"
        )
        q.goto(alamat + "/" + hash)
        q.wait_for_timeout(600)
        return q

    def _buka(html=None, dok=None, user=None, hash="", lebar=1440):
        berkas = tmp_path / f"halaman{len(konteks)}.html"
        berkas.write_text(html or build.rakit())
        if user is None:
            user = {"pemilik": True, "id": "u1"}
        c = peramban.new_context(viewport={"width": lebar, "height": 900})
        konteks.append(c)
        q = c.new_page()
        q.on("pageerror", lambda e: galat.append(str(e)))
        if rust and dok is not None and html is None:
            return _rust(dok, user, hash, q)
        if dok is not None:
            q.add_init_script(TIRUAN.replace("__DOK__", json.dumps(dok)).replace("__USER__", json.dumps(user or None)))
        q.goto(berkas.as_uri() + hash)
        q.wait_for_timeout(400)
        return q

    yield _buka
    for c in konteks:
        c.close()
    for p in proses:
        p.kill()
    assert not galat, galat


@pytest.fixture
def foto(tmp_path):
    """Gambar PNG 1x1 sebagai bukti transfer."""
    import base64

    f = tmp_path / "bukti.png"
    f.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
    return str(f)


@pytest.fixture
def toko_html():
    """Toko dengan pembayaran dan satu tarif ongkir; ubah lewat argumen."""
    import time

    def _html(**ubah):
        data = build.data_toko()
        data.update(bank="Bank Uji", norek="000-000", anrek="Uji", wa="081200000000")
        data["kirim"]["tarif"] = [
            {"id": "x", "kur": "jne", "lay": "REG", "kota": "Kabupaten Bone", "kec": "", "kg": 20000, "est": "2-3", "tgl": int(time.time() * 1000)}
        ]
        data.update(ubah)
        return re.sub(r'(id="toko-data">).*?(</script>)', lambda m: m[1] + build.json_aman(data) + m[2], build.rakit(), count=1, flags=re.S)

    return _html


def isi_pembeli(q):
    q.fill("#tk-nm", "Ani")
    q.fill("#tk-tl", "081200001111")
    q.click('[data-lanjut="2"]')


def tambah(q, id):
    q.click(f"article [data-tp={id}]")
    q.click("#tk-msk .tt")


def teks_wa(q):
    from urllib.parse import parse_qs, urlparse

    return parse_qs(urlparse(q.get_attribute("#co-wa", "href")).query)["text"][0]
