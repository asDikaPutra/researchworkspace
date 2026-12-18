# Risetku · Pekerjaan berikutnya

Urutan berikut adalah rekomendasi berdasarkan [status implementasi](PROJECT_STATUS.md) dan [roadmap](IMPLEMENTATION_ROADMAP.md). Belum ada penugasan orang atau tenggat. Saat mengambil pekerjaan, catat penanggung jawab, cabang atau tautan PR, dan cakupan berkas di tempat koordinasi tim.

S1-07 selesai diuji secara lokal. Lihat [hasil isolasi dan cara mengulang](docs/s1-07.md).

S1-09 · Pemulihan onboarding proyek pertama selesai diuji secara lokal. [Tes pemulihan](tools/check_recovery_ui.py) mencakup koneksi terputus, masuk ulang, isolasi akun, penundaan, mulai ulang dan pencegahan proyek ganda. Sinkronisasi antarperangkat di luar cakupan.

S1-10 · Tawaran ekstraksi AI saat onboarding sudah diterapkan. [Tes browser berkuota](tools/check_onboarding_ai.py) juga mencakup skenario S1-06a dengan database sementara dan penyedia simulasi. Lihat [cara menjalankan](HANDOVER.md).

## S1-03 · Validasi akun di staging

**Prioritas berikutnya** jika tersedia domain HTTPS, proxy, klien Google dan SMTP staging yang diizinkan. Ikuti [panduan akun](AUTHENTICATION.md). Simpan rahasia dalam konfigurasi lingkungan.

- [ ] Verifikasi login Google berhasil, dibatalkan dan ditolak. Uji validasi PKCE, nonce, state serta penolakan penggunaan ulang.
- [ ] Uji email verifikasi dan pemulihan pada alamat uji. Pastikan token lama atau terpakai ditolak dan penggantian sandi mencabut sesi lama.
- [ ] Periksa cookie Secure, HttpOnly dan SameSite, redirect, Origin serta CSRF di belakang proxy. Pastikan permintaan dari origin lain ditolak.
- [ ] Simpan hasil tersamarkan per skenario, termasuk revisi dan konfigurasi nonrahasia. Bila infrastruktur belum tersedia, catat penghambat dan biarkan tugas terbuka.

## Evaluasi model nyata

Nilai ketepatan klasifikasi kutipan pada dokumen sintetis dengan model yang telah dikonfigurasi. Pisahkan hasil tiap model dari tes regresi lokal. Periksa ketersediaan paket dan kuota sebelum pengujian.

## Setelah Sprint 1

Target berikutnya adalah **S2 · Naskah**. Mulai dengan dua tab pada versi yang sama. Setelah tab pertama menyimpan, tab kedua harus menerima konflik tanpa kehilangan teks lokal. Sediakan perbandingan dan pemulihan versi. Uji pengulangan simpan sebelum memperluas editor paragraf dan tabel.

Untuk urutan S3–S8, gunakan [roadmap](IMPLEMENTATION_ROADMAP.md). Konfirmasi cakupan sprint dengan pemilik produk sebelum mengubah prioritas.
