"""CRM sungguhan di beberapa browser sekaligus, di atas server bersama (dijalankan lokal)."""
import json, os, re, signal, subprocess, tempfile, time
from urllib.request import Request, urlopen
import pytest
from playwright.sync_api import sync_playwright, expect
U = "http://localhost:8793"
def pos(j, b, t=""): return json.load(urlopen(Request(U + j, json.dumps(b).encode(), {"authorization": "Bearer " + t})))
def data(t):
    d, s = {}, 0
    while 1:
        r = json.load(urlopen(Request(f"{U}/api/tarik?sejak={s}", headers={"authorization": "Bearer " + t}))); d |= dict(r["dok"]); s = r["seq"]
        if not r["lagi"]: return d
@pytest.fixture(scope="module")
def awan():
    s = subprocess.Popen(["node_modules/.bin/wrangler", "dev", "--port", "8793", "--persist-to", tempfile.mkdtemp(), "--log-level", "error"], start_new_session=True)
    for _ in range(80):
        try: urlopen(U + "/api/toko"); break
        except Exception: time.sleep(.25)
    with sync_playwright() as p:
        b = p.chromium.launch(); galat = []
        def orang(kode, w=1366, h=850):
            c = b.new_context(viewport={"width": w, "height": h}); q = c.new_page(); q.on("pageerror", lambda e: galat.append(str(e))); q.on("console", lambda m: m.type == "error" and "Content Security" in m.text and galat.append(m.text))
            q.goto(U + "/crm"); q.fill("#aw-kode", kode); q.click("#awal button"); q.wait_for_load_state(); return q
        yield orang, b, galat
    os.killpg(s.pid, signal.SIGTERM)
def jual(q, i=2): q.locator("#kg button").nth(i).click(); q.click('[data-kbayar="Cash"]')
def kasir(d): return [x for p, v in d.items() if "/kasir/" in p for x in v["s"]]
def test_dari_undangan_sampai_transaksi(awan):
    orang, b, galat = awan
    o = orang("uji-lokal-saja-123"); o.click("text=Coba dengan data contoh"); o.wait_for_selector("#main h1", timeout=15000)
    tok = o.evaluate("localStorage.getItem('pallontara-masuk')")
    def undang(n, p):
        o.goto(U + "/crm#akses"); o.wait_for_selector("#aw-n"); o.fill("#aw-n", n); o.select_option("#aw-p", p); o.click("#aw-undang button"); o.wait_for_selector("#aw-salin"); k = o.locator("#dlg p").first.inner_text(); o.click("#dlg [data-x]"); return k
    a = orang(undang("Admin Uji", "admin")); d = orang(undang("Bendahara Uji", "bendahara")); a2 = orang(undang("Admin HP", "admin"), 390, 800)
    for q in (a, d, a2): q.wait_for_selector("#main h1", timeout=15000)
    # menu sesuai peran
    assert a.locator('#nav a[href="#buku"]').count() == 0 and d.locator('#nav a[href="#kasir"]').count() == 0
    for q in (a, a2): q.evaluate("location.hash='kasir'"); q.wait_for_selector("#kg button")
    # penjualan admin langsung terlihat di layar pemilik tanpa muat ulang
    o.evaluate("location.hash='kasir'"); o.wait_for_selector("#kg button"); s0 = o.locator("#kg button").nth(2).inner_text()
    t = time.time(); jual(a); o.wait_for_function("s=>document.querySelectorAll('#kg button')[2].innerText!==s", arg=s0, timeout=5000); print("terlihat di layar lain:", round(time.time() - t, 2), "detik")
    # dua admin menjual barang yang sama pada saat bersamaan
    for _ in range(4):
        for q in (a, a2): q.locator("#kg button").nth(2).click()
        for q in (a, a2): q.evaluate("document.querySelector('[data-kbayar=\"Cash\"]').click()")
        a.wait_for_timeout(500)
    a.wait_for_timeout(1500); D = data(tok); assert len(kasir(D)) == 9
    b0 = {i["id"]: 0 for x in kasir(D) for i in x["it"]}
    for x in kasir(D):
        for i in x["it"]: b0[i["id"]] += i["q"]
    C = {p.split("/")[-1]: v for p, v in D.items() if "/catalog/" in p}; awal = {p.split("/")[-1]: v for p, v in o.evaluate("window.PALLONTARA_CONTOH")}
    for i, n in b0.items(): assert C[i]["stok"] == awal[i]["stok"] - n
    # internet putus: tetap bisa menjual, dikirim setelah tersambung, tidak dobel walau halaman ditutup di tengah
    a.context.set_offline(True); a.wait_for_timeout(300); jual(a); a.wait_for_timeout(400); jual(a); a.wait_for_timeout(400)
    assert "Menunggu internet: 2 catatan" in a.inner_text("#awan-pil"); assert len(kasir(data(tok))) == 9
    jual(a2); a2.wait_for_timeout(600); a.context.set_offline(False); a.reload(); a.wait_for_selector("#main h1", timeout=15000); a.wait_for_timeout(1500)
    D = data(tok); K = kasir(D); assert len(K) == 12 and len({x["id"] for x in K}) == 12; assert a.locator("#awan-pil").count() == 0 or a.is_hidden("#awan-pil")
    # bendahara mencatat pengeluaran; harga tidak bisa diubah lewat jalan belakang
    d.evaluate("location.hash='keluar'"); d.fill("#ke-n", "50000"); d.select_option("#ke-k", "Other"); d.fill("#ke-c", "Uji"); d.click("#fkel button"); d.wait_for_timeout(1200)
    assert [x["n"] for p, v in data(tok).items() if "/keluar/" in p for x in v["s"]] == [50000]
    r = a.evaluate("""async()=>{const p=Object.keys(pallontara.D).find(p=>p.includes('/catalog/'));const db=await claude.use('db');try{await db.doc(p).set({...pallontara.D[p],price:1});return 'BOCOR'}catch(e){return e.message}}"""); assert "peran" in r, r
    # toko untuk pembeli
    o.evaluate("location.hash='katalog'"); o.wait_for_timeout(500)
    if o.locator("[data-terbit]").count(): o.click("[data-terbit]"); o.wait_for_timeout(2000)
    c = b.new_context(); s = c.new_page(); s.on("pageerror", lambda e: galat.append(str(e))); h = s.goto(U + "/").text(); s.wait_for_selector("#tk-list"); s.wait_for_timeout(800)
    assert "pallontara-masuk" not in h and str(data(tok)["toko"]["produk"][0]["n"]) in s.inner_text("#tk-list") and s.is_hidden("#app")
    s.screenshot(path="/tmp/aw-toko.png")
    # pemilik mencabut akses: admin langsung keluar
    o.evaluate("location.hash='akses'"); o.wait_for_selector("[data-cabut]"); o.screenshot(path="/tmp/aw-akses.png", full_page=False); o.locator(".pr", has_text="Admin Uji").locator("[data-cabut]").click(); o.wait_for_timeout(500)
    if o.locator("#dlg[open] button").count(): print("dialog", o.inner_text("#dlg")); o.locator("#dlg button:not([data-x])").last.click()
    a.wait_for_timeout(1500); a.evaluate("dispatchEvent(new Event('online'))"); a.wait_for_selector("#aw-kode", timeout=8000); a.screenshot(path="/tmp/aw-masuk.png")
    a2.screenshot(path="/tmp/aw-hp.png"); assert galat == [], galat
