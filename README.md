# Research Workspace

Ruang kerja penelitian untuk mahasiswa S1 dan S2. Dalam rancangan ini, mahasiswa dapat menelusuri alasan keputusan, memeriksa bukti dan menilai dampak revisi sebelum mengubah proposal.

## Mulai berkolaborasi

**[Panduan serah terima](HANDOVER.md)** memuat langkah untuk akun Codex baru, contoh instruksi, instalasi dan cara membagi tugas. Baca [konteks produk](PROJECT_CONTEXT.md) dan [status implementasi](PROJECT_STATUS.md) sebelum memilih pekerjaan dari [backlog](BACKLOG.md). Rujuk [catatan keputusan](DECISIONS.md) dan [panduan agen](AGENTS.md) saat membuat perubahan.

## Aplikasi saat ini

**Ruang kerja** · Saat pertama kali membuka Beranda tanpa proyek aktif maupun arsip, kamu akan disapa dengan pertanyaan **Kamu sudah sampai mana?** Pilih titik awal, lalu skripsi atau tesis. Nama proyek boleh dikosongkan. Pilih **Mulai riset** untuk masuk ke Eksplorasi, Pustaka atau Naskah. Jika memilih **Atur nanti** sebelum menentukan titik awal, buka lagi panduan lewat **Buat proyek**.

**Melanjutkan proyek pertama** · Setelah kamu memilih titik awal, browser menyimpan jawaban manual secara terenkripsi selama tujuh hari sejak terakhir disimpan. Kalau tab tertutup atau sesi berakhir, masuk dengan akun dan browser yang sama. Pilih **Lanjutkan**, **Nanti saja** atau **Mulai ulang**. Jika ditunda, gunakan **Lanjutkan persiapan** di Beranda. Setelah koneksi pulih, tekan **Mulai riset** lagi untuk menyimpan proyek.

Pilih ulang berkas dan tinjau kembali hasil impor, atau pilih **Lanjut tanpa berkas**. Pemulihan tidak menyimpan berkas, hasil impor, atau persetujuan. Jawaban lokal dihapus setelah proyek berhasil dibuat atau kamu mengonfirmasi mulai ulang. Menghapus data situs juga menghapus jawaban.

Jika sudah ada proyek aktif, Beranda menampilkan progres dan prioritas proyek terakhir yang dibuka di peramban ini. Jika proyek itu sudah diarsipkan atau tidak dapat diakses, Beranda membuka proyek aktif terbaru. Tanpa proyek aktif, kamu bisa membuat proyek dari ide, topik, sumber, atau draf. Klik nama proyek untuk berpindah, membuat proyek baru, atau membuka **Kelola semua proyek**. Panel **Proyek saya** menyediakan pencarian, perpindahan proyek dan pemulihan arsip tanpa meninggalkan halaman kerja. Formulir **Buat proyek** terbuka dalam modal di atas halaman saat ini. Untuk proyek tambahan, pilih titik awal setelah proyek tersimpan atau pilih **Atur nanti**. Materi penelitian tersimpan di PostgreSQL melalui API proyek. Untuk mengingat pilihan terakhir per akun, peramban menyimpan ID proyek dan waktu mulai membukanya. Dengan begitu, respons tab lama tidak mengganti pilihan yang lebih baru. Jalankan `npm run db:up` sebelum menjalankan versi ini agar migrasi 011 diterapkan.

**Konteks riset** · Saat membuat proyek, buka Konteks riset atau pilih Saya sudah punya draf. Sembilan isian bersifat opsional dan dapat diubah melalui Profil penelitian. Topik serta alasan digunakan juga di Eksplorasi. Rumusan masalah, tujuan dan metode terhubung ke Rancangan.

**Impor draf** · Pilih PDF berteks hingga 100 halaman, DOCX atau TXT UTF-8. Batas berkas 10 MB dan teks 100.000 karakter. Peramban membaca teks, mengenali judul bagian Indonesia dan Inggris, lalu menampilkan usulan untuk ditinjau. Periksa kembali hasilnya terutama untuk tata letak multikolom. Pembacaan awal tidak memakai AI dan tidak menyertakan gambar, format dokumen atau OCR. Berkas asli tidak diunggah. Jika disetujui, teks disimpan di Naskah sebagai Draf awal. Hilangkan centang penyimpanan teks untuk menyimpan konteks saja. Jalankan `npm ci` setelah memperbarui kode agar pembaca dokumen tersedia.

**Ekstraksi AI opsional** · Saat mengunggah draf di proyek pertama, pilih **Ya, bantu aku!** jika model, paket dan kuota tersedia. Periksa teks dan model lalu setujui **Buat proyek dan ekstrak**. Proyek dibuat sebelum pengiriman ke AI. Pilih kutipan yang cocok, periksa isian, lalu klik **Mulai riset**. Kamu juga bisa memilih **Isi sendiri**. Lihat [panduan konfigurasi dan privasi](docs/context-extraction.md).

Alur manual mencakup referensi yang dimasukkan sendiri, naskah per bagian, catatan bimbingan dan pencetakan. Pembaca PDF, ekspor DOCX dan percakapan Mentor AI masih terpisah dari aplikasi. Pengaturan menampilkan paket dan kuota bila tersedia.

**Sprint 1.2** · [Lapisan data proyek](database/README.md#data-proyek--sprint-12) menyimpan proyek privat, riwayat dan status arsip. Permintaan identik dengan kunci sama menghasilkan satu perubahan.

**Sprint 1.1** · [Panduan akun Better Auth](AUTHENTICATION.md). Pendaftaran, verifikasi email, login, pemulihan kata sandi dan pencabutan sesi sudah terhubung ke PostgreSQL. Google dan SMTP memerlukan konfigurasi.

## Python Worker · Sprint 0

[Panduan dan contoh pesan](apps/worker-python/README.md) · [Skema pesan ekstraksi](packages/contracts/worker/extraction-v1.schema.json) · [Kontrak NestJS](apps/api/src/extraction-contract.ts)

Python 3.12 memakai uv, Pydantic, Ruff dan Pytest. Setelah npm ci dan instalasi uv, jalankan `npm run worker:check`, `npm run worker:build` lalu `npm run worker:smoke`. Container sekali jalan hanya memvalidasi pesan pekerjaan sintetis. Implementasi antrean dan ekstraksi PDF dijadwalkan pada S4.

## Implementation Roadmap & Engineering Setup · v0.3

[Roadmap](IMPLEMENTATION_ROADMAP.md) · [PDF delapan halaman](docs/implementation-roadmap.pdf) · [Instalasi, pengujian dan migrasi](ENGINEERING.md)

Gunakan Node.js 24, npm 11, Python 3.12 dan Docker Compose v2. Jalankan dari akar repositori dengan Bash.

~~~bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r infra/requirements.txt
npm ci
npm run setup
npm run db:up
npm run dev
~~~

Buka [Risetku lokal](http://127.0.0.1:3000) dan [status kesiapan](http://127.0.0.1:3000/health/ready). Untuk mencoba akun, buka [Daftar](http://127.0.0.1:3000/daftar) dan ambil tautan verifikasi dari berkas JSON di `apps/api/.auth-mail/` jika SMTP belum diatur. Gunakan data contoh. Hentikan server dev lebih dulu sebelum menjalankan pemeriksaan lengkap di panduan pengembangan.

## API Specification · v0.2

[Panduan API](API_SPECIFICATION.md) · [PDF](docs/api-specification.pdf) · [Katalog interaktif](docs/api.html) · [OpenAPI aplikasi](api/openapi.yaml) · [OpenAPI internal](api/internal.yaml)

Unduh HTML dan buka secara lokal. Cari `previewDecision` untuk menelusuri revisi Arif atau `saveSection` lalu pilih 409 untuk melihat konflik dua tab. Kontrak memisahkan 75 operasi aplikasi dari dua operasi pekerja. Semua contoh sintetis. Autentikasi, sesi, proyek, hak paket dan penyimpanan ruang kerja sudah tersedia. Katalog juga memuat operasi untuk tahap berikutnya.

### Validasi dan pembuatan katalog

Dari direktori utama gunakan Python 3.12 dalam lingkungan virtual dan Node.js 24. YAML merupakan sumber utama skema dan contoh. Setelah mengubahnya, jalankan perintah berikut dan sertakan hasil katalog di commit.

~~~bash
python -m pip install -r api/requirements.txt
python api/check.py
python api/build.py
~~~

Pengujian tampilan opsional memakai Playwright Python dan Chromium lokal. Jalankan `python api/check_catalog.py` setelah keduanya terpasang. Seluruh rute peramban dicegat secara lokal.

Untuk menghasilkan tipe klien Next.js, gunakan `npx --yes openapi-typescript@7.13.0 api/openapi.yaml -o risetku-api.d.ts`. Tipe ini membantu kompilasi. Backend tetap harus memvalidasi masukan dan memeriksa otorisasi pada setiap permintaan. Kontrak internal hanya untuk layanan tepercaya.

## AI Architecture · v0.2

[Prompt Builder](docs/ai/prompt-builder.html) · [Panduan studio](ai/README.md)

Unduh HTML lalu buka di peramban. Sesuaikan templat, tinjau memori aktif dan uji enam alat dengan materi sintetis. Usulan perubahan memerlukan persetujuan terpisah. Studio hanya untuk demonstrasi lokal. Batas keamanan produksi dan pekerjaan lanjutan tercantum pada bagian 11–15.

[Arsitektur AI](AI_ARCHITECTURE.md) · [PDF](docs/ai-architecture.pdf) · [Simulator](docs/ai/simulator.html) · [Kode, prompt dan pengujian](ai/README.md)

Unduh simulator HTML lalu buka di peramban untuk mencoba 12 skenario. Gunakan Node.js 24 dan jalankan `node --test ai/*.test.mjs` untuk menguji kebijakan. Simulasi ini memakai data serta penilaian sintetis dan belum terhubung ke model berbayar, PostgreSQL atau editor. Dokumen memisahkan perilaku yang diuji dari kontrak dan migrasi yang masih dibutuhkan.

## Database Design & ERD · v0.2

[Rancangan](DATABASE_DESIGN.md) · [PDF](docs/database-design.pdf) · [ERD lengkap](docs/database/erd.pdf) · [SVG](docs/database/all.svg) · [Kamus data](docs/database/dictionary.md) · [Migrasi dan uji](database/README.md)

Skema PostgreSQL dengan pgvector ini sudah diuji secara lokal untuk isolasi proyek, penulisan berversi, revisi, klaim, bukti dan konkurensi kuota. Prototipe HTML masih terpisah dari basis data.

## Arsitektur teknis · Usulan v0.1

[Baca rancangan](TECHNICAL_ARCHITECTURE.md) · [Dokumen PDF](docs/technical-architecture.pdf) · [Diagram](docs/architecture/system.svg) · [Simulasi kapasitas dan biaya](docs/architecture/capacity.html)

Rancangan SaaS berlangganan memakai Next.js, API NestJS dengan Fastify, PostgreSQL dan antrean pekerja terpisah untuk AI, PDF serta ekspor. Unduh HTML simulasi dan buka di peramban untuk mencoba asumsi kapasitas atau biaya per rute AI. Nilai awal hanya ilustrasi. Layanan ini belum terpasang pada prototipe.

## UI/UX · Risetku v0.1

[Panduan desain](DESIGN.md) · [Kode prototipe](prototype/) · [Pratinjau PDF](docs/risetku-ui.pdf)

Buka `prototype/index.html` setelah mengunduh seluruh repositori, atau buat satu berkas mandiri dari direktori utama dengan `python tools/bundle.py Risetku.html`. Buka berkas tersebut di peramban. Semua aset tersedia lokal.

- **S1** · Buka Pustaka, tautkan Artikel A dan perbaiki klaim di Naskah. Periksa riwayat versi dan ekspor draf dari Seminar.
- **S2** · Klik Skripsi Rani dan beralih ke tesis Arif. Buka Tinjauan, lihat dampak dan batalkan. Ulangi dengan konfirmasi, perbarui kriteria sampel dan konfirmasi hasil.
- **Mentor** · Pilih Simulasi tinjauan di Pengaturan untuk melihat respons tetap. Tidak ada koneksi AI atau pengiriman data.
- **Penyimpanan** · Data latihan disimpan di peramban jika tersedia. Perilaku berkas lokal bisa berbeda antarperamban. Gunakan satu tab dan data sintetis. Pengaturan menyediakan penghapusan seluruh latihan.

Untuk mengulang uji interaksi, gunakan Python dengan Playwright dan Chromium pada PATH. Jalankan `python tools/check_ui.py folder-hasil` dengan direktori keluaran baru di luar repositori. Skrip membuat paket HTML, tangkapan layar dan DOCX latihan. Uji memakai rute lokal yang dicegat Playwright tanpa membuka situs eksternal.

## User Flow & Information Architecture v0.1

[Baca spesifikasi](docs/user-flow-ia.md) · [Lihat PDF](docs/user-flow-ia.pdf) · [Unduh sumber wireframe](docs/wireframe.html)

Dokumen memetakan 28 layar dan panel, 12 alur pengguna serta hubungan dengan PRD. Empat diagram di [folder alur](docs/flows/) memperlihatkan navigasi, persiapan proyek, pemeriksaan klaim dan revisi.

### Mencoba wireframe

Unduh berkas HTML melalui **Download raw file** di GitHub lalu buka di peramban. Gunakan data latihan saja. Wireframe berjalan secara lokal tanpa instalasi atau koneksi ke layanan lain. Memuat ulang menghapus perubahan sementara.

- **Rani / S1** · Bandingkan topik, konfirmasi pemetaan, tautkan bukti dan revisi klaim. Simpan kalimat Anda, lalu konfirmasi batasnya.
- **Arif / S2** · Buka Tinjauan, lihat dampak, batalkan dan ulangi. Setelah konfirmasi, ubah kriteria sampel di Naskah dan konfirmasi hasil. Periksa progres di Ikhtisar.
- **Titik masuk lain** · Pilih jenjang dan bahan awal di layar Skenario untuk mencoba ide, sumber atau draf.

Simulasi menggunakan contoh tetap. Editor menyimpan versi secara manual di memori tab. Belum ada akun, penyimpanan server, layanan AI atau ekspor berkas nyata. Pengujian navigasi ini terpisah dari validasi akademik dan pengujian peserta.

## Product Blueprint v0.1

[Baca di GitHub](docs/product-blueprint.md) · [Buka PDF 13 halaman](docs/product-blueprint.pdf)

- [Batas pilot P0 dan rilis R1](docs/product-blueprint.md#01--janji-produk-dan-batas-rilis)
- [Contoh perubahan populasi](docs/product-blueprint.md#05--uji-utama-perubahan-populasi)
- [Tujuh layar prototipe pertama](docs/product-blueprint.md#09--rancangan-prototipe-pertama)
- [Peta uji penerimaan](docs/product-blueprint.md#11--peta-penerimaan-dan-pengamanan)
- [Keputusan terbuka](docs/product-blueprint.md#12--keputusan-sebelum-pembangunan)

## Alur utama setelah bimbingan

```mermaid
flowchart TD
    A["Catat arahan dan pisahkan tugas"] --> B["Usulkan perubahan keputusan"]
    B --> C["Lihat lokasi, alasan dan dampak pada progres"]
    C -->|Batalkan| D["Pertahankan versi dan progres"]
    C -->|Konfirmasi| E{"Versi masih berlaku?"}
    E -->|Tidak| F["Bandingkan dengan versi terbaru"]
    F --> C
    E -->|Ya| G["Simpan keputusan dan buka kembali tugas terkait"]
    G --> H["Mahasiswa meninjau bukti dan menyunting naskah"]
    H --> I["Konfirmasi hasil dan perbarui progres"]
    I --> J["Pilih versi dan ekspor DOCX"]
```

**Fokus evaluasi pertama** · Uji dua perjalanan dengan data sintetis. Rani memeriksa apakah bukti korelasi mendukung klaim kausal. Arif mengubah populasi ke UMKM sambil mempertahankan studi pembanding yang masih relevan. Ulangi keduanya dalam mode manual.

Dokumen mengacu pada PRD Platform Riset Akademik v0.1. Markdown menjadi acuan penyuntingan. Perbarui PDF saat menerbitkan revisi dokumen.
