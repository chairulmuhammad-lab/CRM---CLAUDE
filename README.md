# CRM dan toko percetakan

Toko untuk pembeli dan CRM untuk pemilik usaha percetakan dan kertas, dalam satu halaman. Pembeli memilih produk, checkout, membayar lewat transfer atau QRIS, lalu mengirim pesanan ke WhatsApp. Pemilik mencatat pesan itu di CRM; stok, invoice, dan tagihan mengikuti.

Halaman ini berjalan sebagai artifact Claude. Penyimpanan, izin akses, dan penerbitan ulang memakai `window.claude`. Tanpa itu, halaman hanya menampilkan toko.

## Merakit dan menguji

```sh
python3 build.py                      # hasil: dist/index.html
pip install pytest playwright openpyxl pillow pypdf && playwright install chromium
python3 -m pytest tests
```

## Versi

Nomor versi ada di `src/versi.txt`, bentuknya tahun.bulan.urutan, dan dinaikkan setiap pemasangan. Nomor ini tampil di bawah Dashboard dan ikut di setiap catatan eror, jadi baris di catatan bisa dicocokkan dengan kode versi itu.

## Memasang

```sh
python3 alat/rakit_pasang.py tayang.html keluaran.html
```

Alat ini membawa isi toko (produk, tarif, rekening, nomor WhatsApp) dari halaman yang sedang tayang. Nomor WhatsApp di `build.py` hanya contoh, karena repositori ini publik.

## Isi `src/js`

Berkas digabung menurut nomor urut ke dalam satu blok kode, jadi fungsi di satu berkas bisa dipakai berkas lain tanpa `import`.

| Berkas | Isi |
|---|---|
| `01-dasar` | Format angka dan tanggal, menu, daftar kurir, keadaan aplikasi |
| `01c-eror` | Pencatat eror: petunjuk teknis tanpa data orang, dibaca pemilik di menu Access |
| `02-tagihan` | Kurang dan lebih bayar, antrean pesan WhatsApp, tagihan hari ke-15 dan ke-30 |
| `03-penyimpanan` | Simpan, urungkan, sinkron antarperangkat |
| `04-halaman-crm` | Isi setiap menu CRM |
| `05-tabel-dan-hitungan` | Tabel tagihan dan kontak, hitungan plano dan harga |
| `05a-kasir-buku` | Cashier, Expenses, Bookkeeping, dan laporan untuk PCL |
| `05b-closing-opname` | Daily closing dan Stock count |
| `06-gambar-produk` | Ilustrasi produk yang bergerak |
| `07-stok` | Sisa stok dan pengurangan stok per pesanan |
| `08-toko` | Daftar, filter, halaman produk, keranjang |
| `09-checkout` | Ongkir, kode unik, bukti bayar, pesan WhatsApp |
| `10-terbit` | Penerbitan toko, termasuk stok dan nama toko otomatis |
| `11-dialog` sampai `13-formulir` | Dialog, tombol, dan isian |
| `12a-ubah-pesanan` | Penyimpanan bergiliran antaradmin, ubah dan batalkan pesanan, riwayat, unduhan |
| `12b-ekspor-drive`, `12c-invoice-pdf` | Spreadsheet dan invoice PDF A4 ke Google Drive pemilik. Nama berkas diawali tanggal, misalnya 20261227 |
| `12d-arsip-laporan` | Alasan pembatalan, laporan harian PDF, cadangan mingguan, daftar pembatalan bulanan |
| `04a-dashboard`, `05c-rutin`, `12e-keluar-bulanan` | Dashboard, pembayaran rutin, dan pengeluaran bulanan |
| `07b-gerak-stok` | Jejak setiap perubahan stok |
| `09a-peta` | Pilihan wilayah pengiriman |
| `14a-asisten`, `14c-tim` | Menu Ask dan Team chat |
| `15b-aplikasi`, `16-pengingat`, `17-bingkai` | Aplikasi laptop, pengingat, dan bingkai jendela |
| `14b-peran` | Peran admin, bendahara, dan PCL: menu, tombol, dan batas penyimpanan |
| `14-tampilan`, `15-mulai` | Mode terang dan gelap, gambar ulang, izin akses, mulai |

## Batasan

- Stok berkurang setelah pesanan dicatat di CRM, bukan saat pembeli checkout.
- Ongkir memakai tarif yang dimasukkan admin, bukan data langsung dari kurir.
- Pesan WhatsApp dan foto bukti dikirim oleh orang, bukan otomatis. Pesan pesanan memuat tautan catat yang mengisi formulir di CRM.

Kontak, pesanan, dan data pelanggan tidak disimpan di repositori ini. Produk di `src/data` adalah contoh, dan tarif di sana hasil riset yang belum dikonfirmasi.

Huruf Selawik berlisensi SIL Open Font License 1.1, lihat `src/font/LICENSE`.

## Izin data

Aturan basis data yang harus dideklarasikan di artifact:

| Letak | Baca | Ubah |
|---|---|---|
| semua | editor | editor |
| `crm/config` (rekening, tarif) | editor | pemilik |
| `crm/data/akses` (daftar izin dan peran) | editor | pemilik |
| `crm/data/minta/<id sendiri>` (permintaan akses) | editor | orangnya sendiri |

Basis data hanya mengenal pemilik dan editor, tidak mengenal peran. Batas antarperan ada di `14b-peran.js`.
