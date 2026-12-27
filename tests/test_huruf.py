"""Skala huruf: hanya ukuran yang disepakati, judul selalu lebih besar daripada isinya, nominal besar tetap muat."""
import time

import pytest
from conftest import dokumen_awal

BOLEH = {12, 14, 16, 20, 24, 28, 32, 44}
UKUR = """()=>[...document.querySelectorAll(document.querySelector('#toko').hidden?'#app *':'#toko *')]
 .filter(e=>e.checkVisibility()&&!e.closest('svg')&&[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))
 .map(e=>{const c=getComputedStyle(e);return [Math.round(parseFloat(c.fontSize)*10)/10,+c.fontWeight,e.tagName,e.textContent.slice(0,30)]})"""


@pytest.mark.parametrize("lebar", [390, 1024, 1440])
def test_semua_layar_memakai_satu_skala(buka, lebar):
    t = int(time.time() * 1000)
    o = {"id": "o1", "no": "INV-2612-001", "c": "CV Sinar Abadi Percetakan Makassar", "tel": "081", "job": "Brosur", "made": t - 20 * 864e5,
         "due": t, "total": 125750000, "st": 0, "pays": [], "items": []}  # fmt: skip
    q = buka(dok=dokumen_awal() | {"crm/data/orders/o1": o}, user={"pemilik": True, "id": "u1"}, hash="#ringkasan", lebar=lebar)
    for m in ["ringkasan", "tanya", "tim", "kasir", "wa", "tagihan", "pesanan", "keluar", "buku", "stok", "katalog", "kirim", "akses", "checkout", "tarif", "kontak", "toko"]:
        q.evaluate("h=>location.hash=h", m)
        q.wait_for_timeout(180)
        L = q.evaluate(UKUR)
        # Judul pembuka toko boleh mengikuti lebar layar di antara 32 dan 44
        asing = [x for x in L if x[0] not in BOLEH and not (m == "toko" and x[2] == "H1")]
        assert not asing, (m, asing[:5])
        assert not [x for x in L if x[1] not in (400, 600)], m
        h1 = [x[0] for x in L if x[2] == "H1"]
        h2 = [x[0] for x in L if x[2] == "H2"]
        assert h1 and (not h2 or h1[0] > max(h2)) and all(x > 16 for x in h2), m
        assert q.evaluate("document.documentElement.scrollWidth") == lebar, m
        if m == "ringkasan":
            assert q.evaluate("[...document.querySelectorAll('.ang b')].every(e=>e.scrollWidth<=e.parentElement.clientWidth&&e.getClientRects().length===1&&e.offsetHeight<50)")
