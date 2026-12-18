# Risetku · Status implementasi

**Sprint 1 masih terbuka.** Acuan kode aplikasi untuk catatan ini adalah [cb29c62](https://github.com/asDikaPutra/researchworkspace/commit/cb29c62389b87a715d2de75b86a08ecaaff72775). S1-07, S1-09 dan S1-10 sudah lulus secara lokal. Validasi eksternal S1-03 masih terbuka. Lihat [kriteria penerimaan](BACKLOG.md).

## Yang dapat dicoba

| Bagian | Status dan bukti |
| --- | --- |
| S0 · Fondasi | Monorepo Next.js, NestJS, kontrak, PostgreSQL dan worker validasi tersedia. [Alur CI](.github/workflows/ci.yml) menjalankan pemeriksaan aplikasi dan worker. |
| S1-01 · Akun | Daftar, verifikasi, masuk, pemulihan sandi dan pencabutan sesi tersedia. [Tes akun dan proyek](apps/api/test/auth.integration.ts) menggunakan data sintetis. |
| S1-02 · Data | Proyek privat, versi, arsip, pemulihan dan pengulangan permintaan tersedia. [Tes migrasi](tools/test_db.py) mencakup peningkatan dari 004 dan inisialisasi baru. Migrasi terakhir adalah [011](database/migrations/011_first_project.sql). |
| S1-03 · Staging | Implementasi Google dan SMTP dapat dikonfigurasi. Belum ada bukti di repositori bahwa keduanya lulus bersama proxy HTTPS staging. |
| S1-04 · API | [Rute proyek](apps/api/src/projects/controller.ts) melayani pembuatan, daftar, detail, perubahan metadata dan ruang kerja. |
| S1-05 · Paket | [Hak paket](apps/api/src/billing/entitlements.ts) dan saldo tersedia. Menyiapkan kunci model saja tidak memberikan kuota. Pembayaran produksi belum termasuk. |
| S1-06 · Web | Beranda membuka panduan dua langkah sekali per akun tanpa proyek aktif atau arsip. [Tes onboarding](tools/check_onboarding_ui.py) memeriksa keempat jalur, pilihan jenjang, nama sementara, koreksi pilihan, unggahan dan percobaan ulang. Modal proyek, empat titik awal, tujuh bagian, tugas, naskah per bagian dan arsip tersedia. [Tes browser](tools/check_workspace_ui.py) meliputi pembukaan otomatis, penundaan, muat ulang, alur simpan dan penanganan kesalahan. |
| S1-06a · Konteks | Profil opsional, pembacaan draf di perangkat dan ekstraksi AI setelah persetujuan tersedia. [Tes ekstraksi](apps/api/test/context-model.test.ts) memeriksa batas masukan, kutipan, rute dan perubahan hak akses. |
| S1-07 · QA | Dua akun × dua proyek lulus di Chromium dan HTTP. Pengujian mencakup penggunaan ulang koneksi, pengarsipan, pemulihan dan respons terlambat setelah berganti proyek atau akun. [Laporan dan revisi S1-07](docs/s1-07.md) mencatat kedua perbaikan dan perintah uji. |
| S1-09 · Pemulihan onboarding | Setelah memilih titik awal, pengguna dapat melanjutkan persiapan proyek pertama selama tujuh hari di akun dan browser yang sama. [Tes Chromium](tools/check_recovery_ui.py) mencakup tab tertutup, sesi berakhir, pergantian akun, unggahan, mulai ulang dan respons pembuatan proyek yang hilang. [Tes penyimpanan](apps/web/test/onboarding-recovery.test.mjs) mencakup kedaluwarsa, data rusak, tab bersamaan serta penyimpanan penuh atau diblokir. |
| S1-10 · AI saat onboarding | Setelah unggahan, akun dengan model dan kuota dapat memilih teks dan meninjau kutipan di formulir pertama. [Tes Chromium S1-10 dan S1-06a](tools/check_onboarding_ai.py) memakai NestJS, PostgreSQL sementara dan [respons model simulasi](tools/fixture-context.mjs). Mencakup pembatalan, perubahan persetujuan, pemilihan kutipan, pengulangan setelah respons hilang, kuota habis dan isian manual saat model gagal. |

## Batas bukti

- [GitHub Actions pada acuan aplikasi](https://github.com/asDikaPutra/researchworkspace/actions/runs/50203383840) lulus untuk `verify` dan `worker`. CI ini tidak menjalankan Playwright, Google atau SMTP nyata.
- Pada perubahan penghapusan kebijakan AI, pengujian browser lokal mencakup alur proyek dan ekstraksi berkuota dengan respons model simulasi. Pengujian itu memeriksa penyimpanan pilihan dan tagihan tunggal. Mutu keluaran penyedia nyata perlu dinilai terpisah.
- Pembacaan draf di peramban sudah berjalan. OCR, pengolahan PDF melalui antrean worker, riwayat editor lengkap, ekspor DOCX, percakapan Mentor AI, memori AI lintas sesi, pemanggilan alat dan Prompt Builder di aplikasi masih merupakan pekerjaan lanjutan. Beberapa konsep tersedia dalam simulator.
- [Katalog API](docs/api.html) memuat operasi rencana. Periksa controller, pengalihan web dan tes sebelum mengandalkan sebuah rute. Hasil CI tidak membuktikan kesiapan produksi.

## Memperbarui catatan

Saat perilaku aplikasi berubah, tautkan commit atau PR yang diuji, jelaskan cakupan bukti dan catat keterbatasannya. Pindahkan pekerjaan yang selesai dari [backlog](BACKLOG.md) ke tabel ini. Untuk memeriksa perkembangan sejak acuan di atas, gunakan `git log --oneline cb29c62..HEAD` pada checkout dengan riwayat lengkap.
