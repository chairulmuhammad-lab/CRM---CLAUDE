"""Pencatat eror dan nomor versi: yang tercatat cukup untuk memperbaiki, tanpa data orang."""
import json
import re
import time

import build
import pytest
from conftest import dokumen_awal

ADMIN = {"u2": {"n": "Budi Admin", "ok": True, "p": "admin", "t": 1, "cabut": False}}


def eror(q):
    q.wait_for_timeout(1200)  # catatan dikumpulkan sedetik sebelum dikirim
    return q.evaluate("Object.fromEntries(Object.entries(__D).filter(([k])=>k.startsWith('crm/data/eror/')))")


def picu(q, pesan, nama="Error"):
    """Kejadian eror buatan, supaya tes tidak ikut gagal karena erornya sendiri."""
    q.evaluate(
        "([m,n])=>{const e=new Error(m);e.name=n;window.dispatchEvent(new ErrorEvent('error',{error:e,message:m}))}",
        [pesan, nama],
    )
    q.wait_for_timeout(150)


def crm(buka, pemilik=True, akses=ADMIN, hash="#pesanan", **k):
    dok = dokumen_awal() | {f"crm/data/akses/{i}": a for i, a in akses.items()} | k.pop("dok", {})
    return buka(dok=dok, user={"pemilik": pemilik, "id": "u1" if pemilik else "u2"}, hash=hash, **k)


def test_eror_admin_tercatat_dengan_petunjuk_teknis(buka):
    q = crm(buka, pemilik=False)
    picu(q, "x is not a function", "TypeError")
    [x] = eror(q).values()
    assert x["m"] == "TypeError: is not a function"
    assert (x["menu"], x["p"], x["n"], x["v"]) == ("pesanan", "Admin", 1, build.versi())
    assert "px" in x["alat"] and set(x) <= {"t", "n", "m", "menu", "v", "alat", "l", "j", "p"}


RAHASIA = ("Siti", "Rahma", "Nur", "Pettarani", "Pett", "0812", "3456", "345", "678", "contoh.com", "claude.ai", "Budi")


def test_data_orang_tidak_ikut(buka):
    q = crm(buka, pemilik=False)
    for m in (
        'Unexpected token, "Siti "Rahma" Jl. Pettarani" is not valid JSON',
        "gagal untuk 0812\u00a0345\u00a0678",
        "alamat siti@contoh.com di https://claude.ai/artifact/abc?nama=Siti",
        "Can't open 'Siti Rahma'",
        "Cannot use 'in' operator to search for 'a' in Siti Rahma",
        "Iterator value Siti Rahma is not an entry object",
        "Cannot convert Siti Rahma to a BigInt",
        "Siti Rahma\n Jl. Pett:12:345",
    ):
        picu(q, m)
    # Pesan asli dari browser, bukan tulisan tangan
    q.evaluate("""()=>{const n="Siti Rahma Nur'aini 08123456";for(const f of [()=>JSON.parse(n),()=>'a' in n,
      ()=>BigInt(n),()=>new Map([n]),()=>document.querySelector('[x='+n+']'),()=>{throw n},()=>{throw {code:n,message:n,name:n}},()=>new Promise(n),()=>{throw {code:"siti-rahma",name:"SitiError"}},()=>{throw {message:"",stack:"at Siti (telp:08123456789:1)"}}])
      try{f()}catch(e){window.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:e}))}}""")
    q.wait_for_timeout(300)
    isi = json.dumps(eror(q))
    assert len(eror(q)) >= 2
    for x in RAHASIA:
        assert x not in isi, (x, isi)


def test_catatan_rusak_tidak_mengunci_crm(buka):
    """Catatan bisa ditulis semua editor. Isinya yang aneh tidak boleh menghentikan menu atau penjualan."""
    aneh = {"toString": 1}
    dok = {f"crm/data/eror/{k}": satu(**{k: aneh}) for k in ("m", "menu", "v", "alat", "p", "l", "j", "t", "n")}
    dok |= {"crm/data/eror/x1": satu(m=[aneh]), "crm/data/eror/x2": {}, "crm/data/eror/x3": satu(t=1e17), "crm/data/eror/x4": satu(m='"><img src=x onerror=window.__kena=1>')}
    q = crm(buka, hash="#kasir", dok=dok)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(500)
    assert q.evaluate("Object.keys(__D).some(k=>k.startsWith('crm/data/kasir/'))")
    q.goto(q.url.split("#")[0] + "#akses")
    q.wait_for_timeout(400)
    assert q.locator("#eror [data-ersel]").count() and not q.evaluate("window.__kena")
    while q.locator("#eror [data-ersel]").count():
        q.locator("#eror [data-ersel]").first.click()
        q.wait_for_timeout(150)
    assert not eror(q)


def test_eror_sama_digabung_dan_jumlahnya_dibatasi(buka):
    q = crm(buka, pemilik=False)
    for _ in range(5):
        picu(q, "berulang")
    assert len(eror(q)) == 1
    q.evaluate("for(let i=0;i<60;i++)window.dispatchEvent(new ErrorEvent('error',{error:Object.assign(new Error('x is not defined'),{stack:'Error\\n    at f (x.js:'+(i+1)+':1)'})}))")
    q.wait_for_timeout(5600)
    assert len(eror(q)) == 20


def test_pembeli_dan_orang_tanpa_izin_tidak_dicatat(buka):
    q = buka()
    picu(q, "di toko")
    assert not q.evaluate("window.__D && Object.keys(__D).some(k=>k.includes('eror'))")
    q = crm(buka, pemilik=False, akses={})
    picu(q, "belum diizinkan")
    q.wait_for_timeout(5200)
    assert not eror(q)


def test_gagal_simpan_tercatat_tapi_internet_putus_tidak(buka):
    q = crm(buka)
    q.evaluate("window.__putus=true")
    q.goto(q.url.split("#")[0] + "#kasir")
    q.wait_for_timeout(400)
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(3500)
    assert not eror(q)
    # Percobaan berikutnya menunggu semenit; jamnya dimajukan
    q.evaluate("window.__putus=false;const d=Date.now;Date.now=()=>d()+61000")
    q.wait_for_timeout(5600)
    L = [x for x in eror(q).values() if x.get("j") == "simpan"]
    assert L and all(x["m"].startswith("Simpan ") and "unavailable" in x["m"] for x in L)


def test_internet_putus_tidak_dicatat(buka):
    q = crm(buka, hash="#kasir")
    q.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false});window.__putus=true")
    q.click("[data-kt2=hv]")
    q.click("[data-kbayar=Cash]")
    q.wait_for_timeout(3500)
    q.evaluate("window.__putus=false")
    q.wait_for_timeout(5600)
    assert not eror(q)


def satu(**u):
    return {"t": int(time.time() * 1000), "n": 2, "m": "TypeError: <b>x</b>", "menu": "kasir", "v": "2026.12.1", "alat": "Android Chrome, 390px", "p": "Admin", "l": "bayar 10:5", **u}


def test_pemilik_melihat_dan_menyelesaikan(buka):
    lama = int(time.time() * 1000) - 31 * 864 * 10**5
    dok = {"crm/data/eror/a": satu(), "crm/data/eror/b": satu(p="Bendahara", n=3), "crm/data/eror/z": satu(t=lama, m="usang")}
    q = crm(buka, hash="#akses", dok=dok)
    q.wait_for_timeout(300)
    k = q.locator("#eror")
    assert k.locator(".wq").count() == 1
    teks = k.inner_text()
    assert "Cashier: TypeError: <b>x</b>" in teks and "5 kali" in teks and "Admin, Bendahara" in teks and "Android Chrome" in teks
    assert "usang" not in teks and "crm/data/eror/z" not in eror(q)
    assert q.inner_text('#nav a[href="#akses"] b') == "1"
    q.click("#eror [data-ersel]")
    q.wait_for_timeout(200)
    assert not eror(q) and "Belum ada eror yang tercatat." in k.inner_text()


@pytest.mark.parametrize("lebar", [375, 768, 1440])
def test_kartu_eror_muat_di_semua_layar(buka, lebar):
    q = crm(buka, hash="#akses", lebar=lebar, dok={"crm/data/eror/a": satu(m="TypeError: " + "panjangsekali" * 10)})
    q.wait_for_timeout(300)
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    t = q.locator("#eror [data-ersel]").bounding_box()
    assert t["x"] + t["width"] <= lebar and t["width"] >= 44


def test_admin_tidak_melihat_daftar_eror(buka):
    q = crm(buka, pemilik=False, hash="#akses", dok={"crm/data/eror/a": satu()})
    assert not q.locator("#eror").count()


def test_versi_tampil_dan_bentuknya_benar(buka):
    assert re.fullmatch(r"20\d\d\.\d{1,2}\.\d+", build.versi())
    q = crm(buka, pemilik=False, hash="#ringkasan")
    assert q.inner_text(".versi") == f"Versi {build.versi()}"
    q.click("[data-bhs=en] >> visible=true")
    q.wait_for_timeout(400)
    assert q.inner_text(".versi") == f"Version {build.versi()}"


def tolak(q, isi):
    q.evaluate("r=>window.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:r}))", isi)


MAJU = "const d=Date.now;Date.now=()=>d()+61000"


def test_eror_saat_menggambar_tidak_berputar(buka):
    """Hitungan yang bertambah tidak menggambar ulang layar. Kalau iya, eror saat menggambar mencatat dirinya terus."""
    q = crm(buka, dok={"crm/data/eror/a": satu()})
    q.evaluate("()=>{window.__g=0;new MutationObserver(()=>window.__g++).observe(document.querySelector('#nav'),{childList:true})}")
    q.evaluate("x=>__tulis('crm/data/eror/a',x)", satu(n=3))
    q.wait_for_timeout(300)
    assert q.evaluate("__g") == 0
    q.evaluate("x=>__tulis('crm/data/eror/b',x)", satu(m="JSON"))
    q.wait_for_timeout(300)
    assert q.evaluate("__g") > 0


def test_selesai_tidak_muncul_lagi_dan_hitungan_mulai_dari_awal(buka):
    q = crm(buka, hash="#akses")
    for _ in range(3):
        picu(q, "x is not defined")
    assert [x["n"] for x in eror(q).values()] == [3]
    q.click("#eror [data-ersel]")
    q.evaluate(MAJU)
    q.wait_for_timeout(5300)
    assert not eror(q)
    picu(q, "x is not defined")
    q.wait_for_timeout(5300)
    assert [x["n"] for x in eror(q).values()] == [1]


def test_eror_sebelum_izin_diberikan_tidak_terkirim(buka):
    q = crm(buka, pemilik=False, akses={})
    picu(q, "x is not defined")
    q.evaluate("a=>__tulis('crm/data/akses/u2',a)", ADMIN["u2"])
    q.wait_for_timeout(6500)
    assert not eror(q)
    picu(q, "x is not defined")
    assert len(eror(q)) == 1


def test_putus_dari_jalur_lain_tidak_dicatat(buka):
    q = crm(buka)
    q.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})")
    tolak(q, {"code": "unavailable"})
    tolak(q, {"message": "Failed to fetch"})
    assert not eror(q)


def test_pengiriman_menggantung_tidak_mematikan_pencatat(buka):
    q = crm(buka)
    q.evaluate("""()=>{const s=setTimeout;window.setTimeout=(f,t,...a)=>s(f,t===15000?300:t,...a);
      window.__macet=true}""")
    picu(q, "x is not defined")
    q.wait_for_timeout(2000)
    assert not eror(q)
    q.evaluate("window.__macet=false;" + MAJU)
    q.wait_for_timeout(5600)
    assert len(eror(q)) == 1


def test_gagal_terus_tidak_mencoba_terus(buka):
    q = crm(buka)
    q.evaluate("window.__putus=true;window.__coba=0")
    for i in range(3):
        picu(q, ["x is not defined", "JSON", "Reduce of empty array"][i])
    q.wait_for_timeout(11000)
    assert q.evaluate("__coba") <= 3


def test_satu_catatan_ditolak_tidak_menahan_yang_lain(buka):
    q = crm(buka)
    q.evaluate("window.__tolak='m\":\"JSON'")
    picu(q, "JSON")
    picu(q, "x is not defined")
    assert [x["m"] for x in eror(q).values()] == ["is not defined"]


def test_setelah_selesai_jenis_baru_tetap_tercatat(buka):
    q = crm(buka, hash="#akses")
    q.evaluate("for(let i=0;i<20;i++)window.dispatchEvent(new ErrorEvent('error',{error:Object.assign(new Error('JSON'),{stack:'Error\\n    at f (x.js:'+(i+1)+':1)'})}))")
    assert len(eror(q)) == 20
    while q.locator("#eror [data-ersel]").count():
        q.locator("#eror [data-ersel]").first.click()
    picu(q, "x is not defined")
    q.wait_for_timeout(5000)
    assert len(eror(q)) == 1
