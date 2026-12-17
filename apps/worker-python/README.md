# Risetku · Python Worker

**Sprint 0** menyiapkan batas komunikasi antara NestJS dan proses ekstraksi. Satu proses menerima satu pesan melalui stdin sampai EOF, memvalidasi bentuknya, lalu berhenti. Ini memungkinkan pengujian tanpa akun cloud, dokumen pengguna atau panggilan AI. Tidak ada endpoint HTTP baru.

## Menjalankan dari akar repositori

Gunakan Python 3.12, uv 0.13.9, Node.js 24, npm 11 dan Docker Compose v2. Jika uv belum tersedia, aktifkan venv pengembangan utama lalu jalankan `python -m pip install uv==0.13.9`. Dependensi worker dipasang terpisah di `apps/worker-python/.venv`.

~~~bash
npm ci
npm run worker:check
npm run worker:build
npm run worker:smoke
~~~

- **worker:setup** menjalankan uv sync --locked. Perubahan dependensi yang belum tercatat di uv.lock menghentikan proses.
- **worker:check** menjalankan setup, Ruff, pemeriksaan format, Pytest dan perbandingan skema.
- **worker:build** membuat image lokal risetku-worker:local. Jika lingkungan menggunakan CA privat, arahkan SSL_CERT_FILE ke bundel CA tepercaya. Docker BuildKit memasangnya hanya selama pengunduhan dependensi.
- **worker:smoke** membuat aplikasi NestJS dalam proses uji, memakai provider ExtractionContract untuk membentuk pesan, menjalankan container sekali lewat Compose dan memeriksa hasilnya. Uji lain memeriksa penolakan, kerahasiaan dan isolasi. Docker hanya dipanggil oleh pengujian. Server NestJS tidak memerlukan akses ke soket Docker.

### Mencoba pesan sintetis

~~~bash
printf '%s\n' '{"schemaVersion":1,"jobId":"d33602a4-f649-47c1-a8a0-16563761ae54"}' \
  | docker compose -f apps/worker-python/compose.yaml run --rm -T --pull=never worker
~~~

Contoh respons dengan kode keluar 0

~~~json
{"schemaVersion":1,"jobId":"d33602a4-f649-47c1-a8a0-16563761ae54","status":"validated"}
~~~

**validated** hanya berarti struktur pesan sah. NestJS mencocokkan jobId dengan permintaan semula. Hasil ini tidak mengakui pesan broker, mengubah jobs.state, menulis hasil, atau memotong kuota.

Kode keluar 2 dan `{"error":"invalid_message"}` menandakan penolakan. Batas 1.024 byte berlaku pada seluruh masukan UTF-8 termasuk spasi dan baris baru. Hanya bilangan bulat 1 dan UUID v4 kanonis huruf kecil yang diterima. Nama kolom berulang, beberapa objek JSON, URL, jalur berkas, kredensial, identitas proyek dan isi dokumen ditolak. Kesalahan lain dari proses atau container merupakan gangguan teknis. Jangan meneruskan detail internal ke pengguna.

## Kontrak dan pengamanan

Model [Pydantic](src/risetku_worker/extraction/contract.py) menghasilkan [dua JSON Schema](../../packages/contracts/worker/) untuk [provider NestJS](../api/src/extraction-contract.ts). Setelah perubahan, jalankan `npm run worker:schema`, tinjau perbedaan dan sertakan skema pada commit. Perubahan yang tidak kompatibel perlu nomor versi baru. Uji pembaca lama sebelum mengganti penerbit. Batas byte dan duplikasi kunci diperiksa di tahap pembacaan sebelum validasi model.

| Kendali lokal | Perilaku |
| --- | --- |
| Akses | UID dan GID 10001, tanpa Linux capabilities, no-new-privileges dan root filesystem hanya baca. |
| Jaringan | Hanya loopback. Tanpa port publik, volume pengguna, rahasia API, atau koneksi database. |
| Sumber daya | 128 MiB, 0,5 CPU, maksimal 16 proses. Batas ini untuk validasi kontrak kecil. Ukur ulang sebelum pemrosesan PDF. |
| Data | Proses membaca maksimal 1.025 byte untuk mendeteksi kelebihan ukuran. Respons penolakan tidak menyertakan isi masukan. |

Pengaturan isolasi berlaku melalui Compose. Untuk eksekusi manual, tutup stdin setelah satu pesan. Pemanggil pengujian membatasi waktu container. Jangan menjalankan CLI ini langsung sebagai konsumen antrean produksi.

## Pekerjaan berikutnya

- **S4 · Ekstraksi.** Tambahkan konsumen antrean yang terautentikasi dan terpisah dari parser tanpa jaringan. Pastikan jobId unik secara global atau gunakan pemetaan tepercaya ke kunci gabungan proyek dan pekerjaan. Otorisasi pekerjaan, ambil sewa berversi, baca objek privat yang lolos karantina, batasi ukuran, jumlah halaman dan waktu. Periksa pembatalan serta izin sebelum menerbitkan satu hasil. Uji ulang pengiriman ganda dan pemulihan setelah proses terhenti.
- **Pemilihan parser.** PyMuPDF merupakan kandidat. Tinjau [ketentuan lisensi](https://pymupdf.readthedocs.io/en/latest/about.html#license-and-copyright) dan kesesuaian AGPL atau lisensi komersial untuk SaaS sebelum memasangnya. Belum ada paket parser, OCR atau pembelian lisensi.
- **S6–S7 · Embedding, pencarian dan evaluasi.** Aktifkan terpisah sesuai pedoman, persetujuan sumber, kebijakan retensi dan batas biaya. Mode manual tetap tanpa pengiriman ke penyedia eksternal. Keputusan akses dan kuota tetap di NestJS.
