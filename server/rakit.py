#!/usr/bin/env python3
"""Merakit toko dan CRM dari sumber yang sama dengan CRM sekarang ke public/."""
import json, re, sys
from pathlib import Path
SINI = Path(__file__).parent; CRM = Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/crm---claude"); APP = Path("/home/claude/aplikasi-rust")
sys.path[:0] = [str(CRM), str(CRM / "tests")]
import build, conftest
def satu(h, a, b):
    assert h.count(a) == 1, (h.count(a), a[:70]); return h.replace(a, b)
def dasar():
    h = build.rakit().replace(build.WA_TOKO, "")
    k0 = h.index('<script id="kode">'); kode = h[k0:]
    kode = satu(kode, 'const TAUTAN = "https://claude.ai/artifact/75efQbT5kVkYxDz9VE9VTo#toko";', 'const TAUTAN = location.origin + "/#toko";')
    kode = kode.replace('TAUTAN.replace("#toko", "#catat-")', 'TAUTAN.replace("/#toko", "/crm#catat-")')
    kode = kode.replace("Google Drive belum tersambung. Sambungkan di Settings, Connectors di claude.ai, lalu coba lagi.", "Arsip ke Google Drive belum tersedia di sini. Pakai tombol PDF atau Unduh.").replace("Akses Google Drive belum diizinkan. Buka halaman ini di claude.ai, lalu pilih izinkan.", "Arsip ke Google Drive belum tersedia di sini. Pakai tombol PDF atau Unduh.")
    return h[:k0], kode
def crm():
    h, kode = dasar()
    a = kode.index(' <section class="card g s5"><h2>How to give access</h2>'); b = kode.index("</section>", a)
    kode = kode[:a] + ' <section class="card g s5"><h2>Invite</h2><form id="aw-undang" class="f" style="margin-top:10px"><label>Nama<input id="aw-n" maxlength="60" autocomplete="off"></label><label>Peran<select id="aw-p">${opt(PILIH_PERAN, "admin")}</select></label><button>Buat kode masuk</button></form><p style="margin:14px 0 0"><button type="button" class="o" data-awkode="pemilik" data-awn="Pemilik">Kode untuk perangkat saya yang lain</button></p>' + kode[b:]
    kode = satu(kode, '''<button class="o" data-cabut="${id}">Cabut akses</button>`''', '''<button class="o" data-awkode="${id}" data-awn="${esc(a.n)}">Kode masuk</button><button class="o" data-cabut="${id}">Cabut akses</button>`''')
    i = kode.rindex("\n}</script>")
    kode = kode[:i].replace('<script id="kode">', '<script type="text/plain" id="kode">', 1) + "\n" + (SINI / "web/tambahan.js").read_text() + kode[i:]
    css = "\n".join(l for l in re.search(r'CSS = """\n(.*?)"""', (APP / "rakit_web.py").read_text(), re.S)[1].splitlines() if l.startswith(("#awal", "label.btn")))
    css += "\n#awal form{margin:0}#awal input{min-width:230px;text-transform:uppercase}#awal input[hidden]{display:none}#main .pr{display:flex!important;flex-wrap:wrap;align-items:center;gap:8px}#main .pr>span{flex:1 1 100%}#main .pr>select{flex:0 1 150px;width:auto}#main .pr>button{width:auto}\n#awan-pil{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:98;padding:9px 16px;border-radius:99px;background:#fae621;color:#000;font-weight:600;font-size:14px;box-shadow:0 2px 12px #0003}#awan-pil[hidden]{display:none}@media(max-width:760px){#awan-pil{bottom:92px}}\n"
    h = satu(h, "</style></head><body>", css + "</style></head><body>") if h.count("</style></head><body>") == 1 else h.replace("</style></head><body>", css + "</style></head><body>", 1)
    svg = re.search(r"<svg .*?</svg>", (APP / "web/jembatan.js").read_text(), re.S)[0]
    gab = (SINI / "src/gabung.js").read_text().replace("export ", "")
    jem = (SINI / "web/jembatan.js").read_text().replace("/*GABUNG*/", "const { gabung } = (() => {\n" + gab + "\nreturn { gabung };\n})();").replace("/*LOGO*/", svg)
    jem = re.sub(r"</script", r"<\\/script", jem)
    contoh = [[p, d] for p, d in conftest.dokumen_awal().items()]
    m = '<script type="text/plain" id="badan">'
    h = h.replace(m, "<script>window.PALLONTARA_CONTOH=" + build.json_aman(contoh) + "</script>\n<script>" + jem + "</script>\n" + m, 1)
    return h + kode
def toko():
    h, kode = dasar(); return h + kode
for n, f in (("crm", crm), ("toko", toko)):
    (SINI / "public").mkdir(exist_ok=True); x = f(); (SINI / f"public/{n}.html").write_text(x); print(n, len(x) // 1024, "KB", "claude.ai:", len(re.findall(r"claude\.ai/", x)))
