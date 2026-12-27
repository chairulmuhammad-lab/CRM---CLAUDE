"""My tasks: tiap baris punya tombol yang langsung mengerjakan, dan isinya mengikuti peran."""
import pytest
from test_uang_aman import ADMIN, BENDAHARA, PEMILIK, dok, isi, pesanan, siang


def data():
    return isi(**{
        "crm/data/orders/cek": pesanan(no="INV-2612-011", c="Cici", klaim=True, st=0, desain=1),
        "crm/data/orders/siap": pesanan(no="INV-2612-012", c="Dodi", st=3, by=siang(5), pays=[{"t": 1, "n": 100000, "m": "Cash"}]),
        "crm/data/orders/telat": pesanan(no="INV-2612-013", c="Edo", st=1, by=siang(-2)),
        "crm/data/orders/serah": pesanan(no="INV-2612-014", c="Fani", st=4, wa={"inv": 1}),
        "crm/data/rutin/sw": {"n": "Sewa", "j": 500000, "t": siang(0), "u": "bulan", "g": 3, "k": "Rent", "m": "Transfer"},
    })


def isi_tugas(q):
    if q.locator(".kj summary").count():
        q.click(".kj summary")
    return q.inner_text(".kj")


def test_tugas_mengikuti_peran(buka):
    a = isi_tugas(buka(dok=data(), user=ADMIN, hash="#ringkasan"))
    assert "Kerjakan pesanan Edo" in a and "Serahkan pesanan Dodi" in a
    assert not any(x in a for x in ("Cek pembayaran", "Tagih", "Sewa", "Daily closing"))
    b = isi_tugas(buka(dok=data(), user=BENDAHARA, hash="#ringkasan"))
    assert "Cek pembayaran Cici" in b and "Tagih Fani" in b and "Bayar Sewa" in b
    assert not any(x in b for x in ("Kerjakan pesanan", "Serahkan pesanan"))
    p = isi_tugas(buka(dok=data(), user=PEMILIK, hash="#ringkasan"))
    assert "Cek pembayaran Cici" in p and "Kerjakan pesanan Edo" in p


@pytest.mark.parametrize("u", [ADMIN, BENDAHARA, PEMILIK])
@pytest.mark.parametrize("lebar", [375, 768, 1440])
def test_setiap_tugas_punya_tombol(buka, u, lebar):
    q = buka(dok=data(), user=u, hash="#ringkasan", lebar=lebar)
    isi_tugas(q)
    assert q.evaluate("[...document.querySelectorAll('.tg')].every(e=>e.querySelectorAll('button,a').length===1)")
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert q.evaluate("[...document.querySelectorAll('.tg button,.tg a')].every(e=>e.getBoundingClientRect().height>=43)")


def test_bayar_membuka_pesan_dan_pindah_tahap(buka):
    q = buka(dok=data(), user=BENDAHARA, hash="#ringkasan")
    q.click('.kj [data-pay="cek"]')
    q.check("#fpay [type=checkbox]")
    q.click("#fpay .act button")
    q.wait_for_selector("#dlg #tx")
    assert "sudah lunas" in q.input_value("#tx")
    assert "pindah ke Print" in q.inner_text("#toast")
    o = dok(q, "crm/data/orders/cek")
    assert o["st"] == 1 and "otomatis" in o["jejak"][-1]["x"]
    # Urungkan tetap bisa ditekan walaupun jendela pesan terbuka
    q.click("#toast button")
    q.wait_for_timeout(500)
    o = dok(q, "crm/data/orders/cek")
    assert o["st"] == 0 and o["pays"] == []


def test_tanpa_desain_tidak_pindah_sendiri(buka):
    d = data()
    d["crm/data/orders/cek"].pop("desain")
    q = buka(dok=d, user=PEMILIK, hash="#tagihan")
    q.click('[data-pay="cek"]')
    q.check("#fpay [type=checkbox]")
    q.click("#fpay .act button")
    q.wait_for_selector("#dlg #tx")
    assert dok(q, "crm/data/orders/cek")["st"] == 0 and "Desainnya belum kami terima" in q.input_value("#tx")
    q.click("#dlg [data-x]")
    q.evaluate("location.hash='pesanan'")
    q.click('[data-desain="cek"]')
    q.wait_for_timeout(500)
    assert dok(q, "crm/data/orders/cek")["st"] == 1


def test_bendahara_tidak_bisa_memindah_tahap_sembarangan(buka):
    q = buka(dok=data(), user=BENDAHARA, hash="#ringkasan")
    q.evaluate("()=>{const b=document.createElement('button');b.dataset.next='telat';b.dataset.paksa='';document.body.append(b);b.click()}")
    q.wait_for_timeout(500)
    assert dok(q, "crm/data/orders/telat")["st"] == 1
