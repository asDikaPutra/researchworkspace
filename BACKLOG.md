# Risetku · Pekerjaan berikutnya

Urutan berikut adalah rekomendasi berdasarkan [status implementasi](PROJECT_STATUS.md) dan [roadmap](IMPLEMENTATION_ROADMAP.md). Belum ada penugasan orang atau tenggat. Saat mengambil pekerjaan, catat penanggung jawab, cabang atau tautan PR, dan cakupan berkas di tempat koordinasi tim.

## S1-07 · Lengkapi bukti isolasi lintas akun

**Prioritas pertama.** Dapat dimulai dengan data sintetis, tanpa penyedia AI atau kredensial staging. Gunakan [pengujian akun](tools/check_auth_ui.py), [alur proyek](tools/check_workspace_ui.py), [integrasi HTTP](apps/api/test/auth.integration.ts) dan [pengujian database](database/tests/test_projects.py) sebagai titik awal.

| Langkah uji | Hasil yang harus terbukti |
| --- | --- |
| Buka dua konteks browser terpisah. Buat Rani dengan proyek R1 dan R2, serta Arif dengan A1 dan A2. Isi setiap proyek dengan teks penanda unik. | Daftar, pencarian, proyek terakhir dan arsip hanya menampilkan proyek pemiliknya. |
| Buka URL proyek akun lain dan coba baca atau ubah lewat API dengan sesi sendiri. Ulangi pada koneksi database yang dipakai bergantian. | Akses ditolak tanpa membocorkan judul, isi atau identitas pemilik. Tidak ada perubahan di proyek sasaran. |
| Tahan respons pembacaan R1, pindah ke R2, lalu lepaskan respons R1. Ulangi setelah keluar dan masuk sebagai akun lain di profil browser yang sama. | Respons lama tidak mengganti judul, isian, tugas atau pilihan proyek aktif. |
| Arsipkan proyek aktif, muat ulang dan pulihkan. Ulangi simpan dengan kunci identik. | Navigasi tetap tersedia, data kembali utuh dan satu perubahan hanya tersimpan sekali. |

**Selesai bila** skenario dapat diulang, tes baru masuk repositori, dan laporan berisi revisi kode, perintah, hasil serta bukti tersamarkan. Catat kegagalan yang masih terbuka. Pisahkan hasil HTTP dari hasil browser.

## S1-03 · Validasi akun di staging

**Dapat berjalan paralel** jika tersedia domain HTTPS, proxy, klien Google dan SMTP staging yang diizinkan. Ikuti [panduan akun](AUTHENTICATION.md). Simpan rahasia dalam konfigurasi lingkungan.

- [ ] Verifikasi login Google berhasil, dibatalkan dan ditolak. Uji validasi PKCE, nonce, state serta penolakan penggunaan ulang.
- [ ] Uji email verifikasi dan pemulihan pada alamat uji. Pastikan token lama atau terpakai ditolak dan penggantian sandi mencabut sesi lama.
- [ ] Periksa cookie Secure, HttpOnly dan SameSite, redirect, Origin serta CSRF di belakang proxy. Pastikan permintaan dari origin lain ditolak.
- [ ] Simpan hasil tersamarkan per skenario, termasuk revisi dan konfigurasi nonrahasia. Bila infrastruktur belum tersedia, catat penghambat dan biarkan tugas terbuka.

## S1-06a · Usulan penguatan pengujian ekstraksi

Otomatiskan alur browser berkuota menggunakan penyedia simulasi dan paket sintetis di database sementara. Buktikan perubahan teks membatalkan persetujuan, pengulangan identik memakai satu unit, usulan yang ditolak tidak mengisi profil, dan kegagalan model tidak menghalangi isian manual. Pisahkan evaluasi mutu model nyata dari tes regresi ini.

## Setelah Sprint 1

Target berikutnya adalah **S2 · Naskah**. Mulai dengan dua tab pada versi yang sama. Setelah tab pertama menyimpan, tab kedua harus menerima konflik tanpa kehilangan teks lokal. Sediakan perbandingan dan pemulihan versi. Uji pengulangan simpan sebelum memperluas editor paragraf dan tabel.

Untuk urutan S3–S8, gunakan [roadmap](IMPLEMENTATION_ROADMAP.md). Konfirmasi cakupan sprint dengan pemilik produk sebelum mengubah prioritas.
