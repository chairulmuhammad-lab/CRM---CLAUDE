"""Pembayaran rutin: jatuh tempo benar, diingatkan, tercatat sekali, dan bisa dibatalkan."""
import datetime as D
from pathlib import Path

from conftest import dokumen_awal
from test_akses import orang
from test_alur_admin import crm
from test_kasir_buku import ke

HARI = D.date.today()


def ms(d):
    return int(D.datetime.combine(d, D.time(12)).timestamp() * 1000)


def rutin(q):
    return q.evaluate("Object.entries(__D).filter(([k])=>k.includes('/rutin/')).map(([,d])=>d)")


def keluar(q):
    return q.evaluate("Object.entries(__D).filter(([k])=>k.includes('/keluar/')).flatMap(([,d])=>d.s)")


def test_jatuh_tempo_akhir_bulan_kembali_ke_31(buka):
    js = (Path(__file__).parent.parent / "src/js/02-tagihan.js").read_text()
    fungsi = js[js.index("const ULANG") : js.index("  rutin = () =>")].rstrip().rstrip(",")
    hasil = buka().evaluate("()=>{" + fungsi + """;const iso=t=>new Date(t).toLocaleDateString('sv-SE');let r={u:'bulan',h:31,t:new Date(2027,0,31,12).getTime()};const L=[];for(let i=0;i<4;i++){r.t=tempoBerikut(r);L.push(iso(r.t))}
    L.push(iso(tempoBerikut({u:'tahun',h:29,t:new Date(2028,1,29,12).getTime()})),iso(tempoBerikut({u:'minggu',t:new Date(2026,11,28,12).getTime()})),tempoBerikut({u:'sekali',t:1}));return L}""")
    assert hasil == ["2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31", "2029-02-28", "2027-01-04", 0]


def test_buat_ingatkan_bayar_dan_batalkan(buka):
    q = crm(buka, "#keluar", bdh="081230000009")
    besok = HARI + D.timedelta(days=1)
    q.click('[data-rtu=""]')
    q.fill("#rt-n", "Sewa ruko <b>")
    q.fill("#rt-j", "2500000")
    q.fill("#rt-t", besok.isoformat())
    q.click("#frut button >> nth=0")
    q.wait_for_timeout(300)
    assert "Sewa ruko <b>" in q.inner_text("#main") and "besok" in q.inner_text("#main")
    ke(q, "wa")
    q.click('[data-msg="bayar"]')
    assert "Rp 2.500.000" in q.input_value("#dlg textarea") and "besok" in q.input_value("#dlg textarea")
    q.click('[data-sent="bayar"]')
    q.wait_for_timeout(300)
    assert q.locator('[data-msg="bayar"]').count() == 0
    ke(q, "keluar")
    q.click("[data-rtb]")
    q.fill("#rb-j", "2600000")
    q.click("#frby button >> nth=0")
    q.wait_for_timeout(300)
    r, x = rutin(q)[0], keluar(q)
    assert len(x) == 1 and (x[0]["n"], x[0]["k"], x[0]["ct"], x[0]["rd"]) == (2600000, "Rent", "Sewa ruko <b>", ms(besok))
    assert r["t"] > ms(besok) + 27 * 864e5 and r["j"] == 2500000
    assert "Jatuh tempo berikutnya" in q.inner_text("#toast")
    q.click("[data-evoid]")
    q.click("[data-evoidya]")
    q.wait_for_timeout(300)
    assert rutin(q)[0]["t"] == ms(besok) and keluar(q)[0]["batal"]


def test_tidak_tercatat_dua_kali(buka):
    dok = dokumen_awal() | {"crm/data/rutin/a": {"n": "Listrik", "j": 700000, "k": "Utilities", "m": "Transfer", "u": "bulan", "g": 3, "t": ms(HARI)}}
    q = buka(dok=dok, user={"pemilik": True, "id": "u1"}, hash="#keluar")
    q.click("[data-rtb]")
    q.evaluate("(async()=>{const d=await claude.use('db');await d.doc('crm/data/rutin/a').set({...__D['crm/data/rutin/a'],t:Date.now()+30*864e5})})()")
    q.click("#frby button >> nth=0")
    q.wait_for_timeout(300)
    assert keluar(q) == [] and "orang lain" in q.inner_text("#toast")


def test_dashboard_kalender_dan_peran(buka):
    r = {"n": "Gaji", "j": 3000000, "k": "Salary", "m": "Cash", "u": "minggu", "g": 3, "t": ms(HARI - D.timedelta(days=2))}
    q = orang(buka, "bendahara", "#ringkasan", ubah={"crm/data/rutin/a": r})
    assert "Bayar Gaji" in q.inner_text(".kj") and "lewat 2 hari" in q.inner_text(".kj")
    q.click('[data-kalb="1"]')
    assert q.locator(".kag .kbr").count() >= 4
    ke(q, "keluar")
    q.click("[data-rtb]")
    q.click("#frby button >> nth=0")
    q.wait_for_function("Object.keys(__D).some(k=>k.includes('/keluar/'))")
    q = orang(buka, "admin", "#ringkasan", ubah={"crm/data/rutin/a": r})
    assert "Gaji" not in q.inner_text("#main") and "3.000.000" not in q.inner_text("#main")
