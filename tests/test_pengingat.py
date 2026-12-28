"""Pengingat harian, cadangan mingguan, pita internet putus, dan kasir dari keyboard."""
import json

from conftest import dokumen_awal

P = {"pemilik": True, "id": "u1"}
APL = """window.__n=[];window.__minta=0;const _p=window.claude.use;const _st={v:'%s'};window.claude.use=async n=>n==='desktop'?{install:{},app:{dock:{setIcon:async()=>({})}},
permissions:{state:async()=>_st.v,request:async()=>{window.__minta++;_st.v='granted';return{notifications:'granted'}}},notification:{show:async o=>{window.__n.push(o.body)}}}:n==='downloads'?{save:async x=>{window.__unduh=x.filename}}:_p(n);"""


def kasir(q):
    q.evaluate("location.hash='kasir'")
    q.wait_for_selector("#kg button")


def penjualan(q):
    return q.evaluate("Object.entries(__D).filter(([p])=>p.includes('/kasir/')).flatMap(([,d])=>d.s)")


def siap(buka, st="prompt", jam=18, tambah=""):
    dok = dokumen_awal()
    q = buka(dok=dok, user=P)
    q.clock.install(time=f"2026-12-29T{jam:02d}:00:00")
    q.add_init_script(APL % st + tambah)
    q.reload()
    q.clock.run_for(1500)
    kasir_awal(q)
    return q


def kasir_awal(q):
    """Satu penjualan tunai, supaya closing dan cadangan punya alasan mengingatkan."""
    q.evaluate("location.hash='kasir'")
    q.clock.run_for(300)
    q.locator("#kg button").first.click()
    q.click('[data-kbayar="Cash"]')
    q.clock.run_for(1500)
    q.evaluate("location.hash='ringkasan'")
    q.clock.run_for(300)


def test_pengingat_sekali_sehari_dan_cadangan(buka):
    q = siap(buka)
    q.clock.run_for(61000)
    t = q.inner_text("#ingat")
    assert "Daily closing belum dilakukan" in t and "Unduh cadangan minggu ini" in t
    q.set_viewport_size({"width": 1280, "height": 800})
    q.screenshot(path="/tmp/ingat.png")
    q.click('#ingat [data-unduh="json"]')
    q.clock.run_for(800)
    assert q.evaluate("window.__unduh").endswith("Backup CRM Pallontara.json") and q.is_hidden("#ingat")
    q.clock.run_for(300000)
    assert q.is_hidden("#ingat"), "hari yang sama tidak mengingatkan lagi"
    assert "cadangan" not in q.inner_text("#main")
    q.clock.set_fixed_time("2026-12-30T18:00:00")
    q.reload()
    q.wait_for_timeout(300)


def test_pagi_tidak_menagih_closing(buka):
    q = siap(buka, jam=9)
    q.clock.run_for(61000)
    assert "Daily closing" not in q.inner_text("#ingat")


def test_pemberitahuan_laptop_hanya_bila_diizinkan(buka):
    q = siap(buka, "prompt", tambah="document.hasFocus=()=>window.__fokus!==false;window.__fokus=false;")
    q.clock.run_for(130000)
    assert q.evaluate("[window.__n.length,window.__minta]") == [0, 0] and q.is_hidden("#ingat")
    q.evaluate("window.__fokus=true")
    q.clock.run_for(61000)
    q.click("[data-izinp]")
    assert q.evaluate("window.__minta") == 1


def test_pemberitahuan_laptop_saat_jendela_di_belakang(buka):
    q = siap(buka, "granted", tambah="document.hasFocus=()=>false;")
    q.clock.run_for(200000)
    n = q.evaluate("window.__n")
    assert len(n) == 1 and "Daily closing" in n[0] and len(n[0]) <= 300


def test_kartu_tidak_mengganggu_kasir(buka):
    q = siap(buka)
    q.evaluate("location.hash='kasir'")
    q.clock.run_for(200)
    q.locator("#kg button").first.click()
    q.clock.run_for(130000)
    assert q.is_hidden("#ingat")


def test_pita_internet_putus(buka):
    q = buka(dok=dokumen_awal(), user=P)
    kasir(q)
    assert q.is_hidden("#putus")
    q.context.set_offline(True)
    q.wait_for_selector("text=Internet terputus")
    q.set_viewport_size({"width": 390, "height": 800})
    q.screenshot(path="/tmp/putus.png")
    q.context.set_offline(False)
    q.wait_for_selector("#putus", state="hidden")


def test_pita_saat_server_tidak_menjawab(buka):
    q = buka(dok=dokumen_awal(), user=P)
    kasir(q)
    q.evaluate("window.__putus=1")
    q.locator("#kg button").first.click()
    q.click('[data-kbayar="Cash"]')
    q.wait_for_selector("#putus:not([hidden])", timeout=12000)
    q.evaluate("window.__putus=0")
    q.wait_for_selector("#putus", state="hidden", timeout=15000)
    assert len(penjualan(q)) == 1


def test_kasir_dari_keyboard(buka):
    dok = dokumen_awal()
    q = buka(dok=dok, user=P)
    q.set_viewport_size({"width": 1366, "height": 800})
    kasir(q)
    k, v = next((p.split("/")[-1], d) for p, d in dok.items() if "/catalog/" in p and d.get("stok", 0) > 50)
    q.keyboard.type(v["sku"])
    assert q.input_value("#kc") == v["sku"]
    q.screenshot(path="/tmp/kunci.png")
    q.keyboard.press("Enter")
    assert q.input_value("#kc") == ""
    dasar = q.input_value(f'[data-kq="{k}"]')
    q.keyboard.press("+")
    q.keyboard.press("+")
    q.keyboard.press("-")
    satu = int(q.input_value(f'[data-kq="{k}"]')) - int(dasar)
    assert satu == max(1, v.get("step") or 1)
    q.keyboard.press("Alt+2")
    q.wait_for_timeout(1200)
    s = penjualan(q)
    assert len(s) == 1 and s[0]["m"] == "Transfer" and s[0]["it"][0]["q"] == int(dasar) + satu
    q.keyboard.press("Alt+1")
    q.wait_for_timeout(500)
    assert len(penjualan(q)) == 1, "keranjang kosong tidak mencatat apa pun"
    # langsung mengetik lagi untuk pembeli berikutnya
    q.keyboard.type("zzzz")
    q.keyboard.press("Enter")
    q.wait_for_selector("text=Barang tidak ditemukan")
    q.keyboard.press("Escape")
    assert q.input_value("#kc") == ""


def test_keyboard_tidak_mengganggu_isian_lain(buka):
    q = buka(dok=dokumen_awal(), user=P)
    kasir(q)
    q.locator("#kg button").first.click()
    q.click("summary:has-text('Hitung kembalian')")
    q.click("#knm")
    q.keyboard.type("Andi - 2+")
    assert q.input_value("#knm") == "Andi - 2+" and q.input_value("#kc") == ""


def test_izin_ikut_di_halaman_yang_diterbitkan(buka):
    q = buka(dok=dokumen_awal(), user=P)
    assert json.loads(q.locator("#claude-artifacts-manifest").text_content()) == {"permissions": ["notifications", "overlay"]}
