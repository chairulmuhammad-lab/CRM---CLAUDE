# Server Pallontara

Toko online dan CRM tim dengan satu data bersama. Berjalan di Cloudflare Workers.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chairulmuhammad-lab/crm---claude/tree/main/server)

- `/` toko untuk pembeli
- `/crm` CRM untuk tim, masuk dengan kode dari pemilik

Isi `KODE_PEMILIK` saat memasang: minimal 12 huruf dan angka. Kode itu dipakai sekali untuk masuk sebagai pemilik.

Folder ini tidak memuat data pelanggan, pesanan, atau keuangan. Halaman di `public/` dirakit dengan `rakit.py`.

Uji: buat `.dev.vars` berisi `KODE_PEMILIK=UJI-LOKAL-SAJA-123`, lalu `npm test`.

Uji layar di beberapa browser sekaligus tidak ikut `npm test`. Jalankan terpisah dari folder ini, dengan `.dev.vars` yang sama:

```sh
pip install pytest playwright && playwright install chromium
python3 -m pytest uji/test_layar.py
```
