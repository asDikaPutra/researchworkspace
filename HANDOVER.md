# Mulai berkolaborasi di Risetku

Tim bekerja dari [repositori researchworkspace](https://github.com/asDikaPutra/researchworkspace). Setiap orang memakai akun dan lingkungan pengembangannya sendiri. Dokumen ini memberi konteks untuk sesi baru tanpa perlu membagikan riwayat chat, kredensial atau database.

## Lima menit pertama

1. Pemilik repositori mengatur akses GitHub sesuai peran. Kontributor yang memakai Codex menghubungkan akun GitHub miliknya dan memilih repositori ini. Periksa bahwa cabang yang dibuka memuat dokumen ini.
2. Baca [instruksi kerja](AGENTS.md), [konteks produk](PROJECT_CONTEXT.md) dan [status](PROJECT_STATUS.md). Gunakan [catatan keputusan](DECISIONS.md) untuk memahami perbedaan dengan rancangan lama.
3. Pilih satu tugas di [backlog](BACKLOG.md). Lihat [hasil isolasi S1-07](docs/s1-07.md). Lanjutkan S1-03 bila ada akses staging atau jalankan ulang pengujian onboarding dan ekstraksi. Periksa cabang atau PR aktif sebelum mulai.

### Pesan siap pakai untuk akun Codex lain

> Saya melanjutkan Risetku di repositori asDikaPutra/researchworkspace. Baca AGENTS.md, HANDOVER.md, PROJECT_CONTEXT.md, PROJECT_STATUS.md, DECISIONS.md dan BACKLOG.md. Periksa cabang, perubahan lokal dan commit terbaru. Ringkas apa yang sudah berjalan, apa yang belum terverifikasi dan tugas mana yang aman dikerjakan paralel. Untuk sesi orientasi ini cukup laporkan temuan tanpa mengubah kode.

Setelah pembagian tugas disepakati, contoh instruksi pelaksanaan berikut dapat dipakai.

> Periksa kembali alur S1-10 di cabang tugas tersendiri. Gunakan data sintetis dan penyedia simulasi. Jalankan pemeriksaan yang relevan, catat hasil dan kendala di PROJECT_STATUS.md serta perbarui BACKLOG.md. Jangan sertakan kredensial atau data pribadi.

## Menjalankan aplikasi pertama kali

Gunakan Linux, macOS atau WSL2, Node.js 24, npm 11, Python 3.12 dengan venv, Docker Engine dan Compose v2 dengan dukungan `--wait`. Sediakan port 3000, 4100 dan 55432. Jika sudah ada checkout, mulai dari akar repositori dan lewati langkah klona.

~~~bash
git clone https://github.com/asDikaPutra/researchworkspace.git
cd researchworkspace
~~~

Periksa keadaan lokal. Untuk pekerjaan baru dari `main` yang bersih, contoh alur cabangnya sebagai berikut. Ganti nama cabang sesuai tugas. Jika ada perubahan lokal atau cabang tugas sudah tersedia, lanjutkan di checkout yang sesuai tanpa menimpa pekerjaan yang ada.

~~~bash
git status -sb
git switch main
git pull --ff-only origin main
git switch -c qa/s1-06a-ekstraksi
~~~

Siapkan lingkungan lokal dari akar repositori.

~~~bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r infra/requirements.txt
npm ci
npm run setup
npm run db:up
npm run dev
~~~

- Buka [kesiapan API](http://127.0.0.1:3000/health/ready) dan [pendaftaran](http://127.0.0.1:3000/daftar). Gunakan host yang sama selama sesi. API berjalan di port 4100 di belakang Next.js.
- Tanpa SMTP, buka nilai `link` pada pesan untuk akun sintetis sendiri di `apps/api/.auth-mail/` lalu tekan **Verifikasi email**. Hapus pesan setelah digunakan. [Panduan akun](AUTHENTICATION.md) menjelaskan konfigurasi origin, Google dan SMTP.
- Masuk, buat proyek dari modal, pilih titik awal, simpan satu perubahan di Profil penelitian dan muat ulang. Pastikan konteks tetap ada. Coba pindah proyek lalu kembali.
- Kunci AI dan worker tidak diperlukan untuk alur dasar. Jika tombol ekstraksi tidak muncul, periksa [konfigurasi penyedia](docs/context-extraction.md), fitur `review` dan periode paket. Jangan menyalin konfigurasi milik orang lain.
- Hentikan layanan dengan Ctrl+C. Gunakan `npm run db:stop` untuk menghentikan database tanpa menghapus volume. Untuk volume lama, buat cadangan sebelum migrasi, pertahankan rahasia lokal dan ikuti [panduan pengembangan](ENGINEERING.md). Versi ini memerlukan migrasi 011.

## Memeriksa perubahan

Hentikan server pengembangan dan biarkan database lokal aktif. Jalankan dengan venv aktif. `db:test` membuat dan menghapus database sementara di Compose lokal. Jangan menjalankannya terhadap klaster bersama.

~~~bash
npm run check
npm run db:test
npm run build
npm run smoke
~~~

Untuk pengujian browser, gunakan konfigurasi lokal bawaan **tanpa SMTP**. Setelah build dan smoke, jalankan `npm start` di terminal pertama. Di terminal kedua pada akar repositori, jalankan perintah berikut. Playwright dipasang terpisah dari dependensi API.

~~~bash
source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
python tools/check_auth_ui.py
python tools/check_onboarding_ui.py
python tools/check_recovery_ui.py
python tools/check_isolation_ui.py
~~~

Untuk menguji AI saat onboarding, jalankan `python tools/check_onboarding_ai.py` setelah build dengan Compose aktif dan port 3000 serta 4100 kosong. Skrip menjalankan web dan API sendiri, membuat database sementara, lalu menghapus database uji setelah selesai. Model simulasi memakai respons sintetis tanpa kunci penyedia. Pemeriksaan ini mencakup pengulangan permintaan dan jumlah unit yang terpakai.

Bila mengubah kontrak, regenerasi katalog sesuai [AGENTS.md](AGENTS.md). Untuk worker, ikuti [panduan Python](apps/worker-python/README.md). Bandingkan hasil dengan [GitHub Actions](https://github.com/asDikaPutra/researchworkspace/actions). Catat pemeriksaan yang belum dapat dijalankan.

## Menyerahkan pekerjaan ke kontributor berikutnya

Gunakan cabang berbeda untuk tugas paralel. Sepakati dahulu pemilik perubahan bila menyentuh kontrak, migrasi atau file yang sama. Bila menggunakan PR, arahkan ke `main` dan sertakan ringkasan berikut. Sebelum membagikan patch, cek `git diff --check`, `git diff --cached` dan `git status -sb`.

~~~text
Tugas dan penanggung jawab
Cabang, commit atau PR
Perubahan yang terlihat pengguna
Berkas, migrasi atau konfigurasi yang terdampak
Pemeriksaan yang dijalankan dan hasilnya
Yang belum diuji atau masih terhambat
Langkah berikutnya dan risiko konflik
~~~

Perbarui status dan backlog dalam perubahan yang sama. Jika terjadi perubahan arah, tambahkan alasan di catatan keputusan. Saat memulai sesi berikutnya, bandingkan cabang aktif dengan catatan terakhir agar pekerjaan yang sudah digabung tidak diulang.
