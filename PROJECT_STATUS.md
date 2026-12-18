# Risetku · Status implementasi

**Sprint 1 masih terbuka.** Acuan kode aplikasi untuk catatan ini adalah [cb29c62](https://github.com/asDikaPutra/researchworkspace/commit/cb29c62389b87a715d2de75b86a08ecaaff72775). Prioritas yang disarankan adalah melengkapi S1-07 sambil menyiapkan validasi eksternal S1-03. Lihat [kriteria penerimaan](BACKLOG.md).

## Yang dapat dicoba

| Bagian | Status dan bukti |
| --- | --- |
| S0 · Fondasi | Monorepo Next.js, NestJS, kontrak, PostgreSQL dan worker validasi tersedia. [Alur CI](.github/workflows/ci.yml) menjalankan pemeriksaan aplikasi dan worker. |
| S1-01 · Akun | Daftar, verifikasi, masuk, pemulihan sandi dan pencabutan sesi tersedia. [Tes akun dan proyek](apps/api/test/auth.integration.ts) menggunakan data sintetis. |
| S1-02 · Data | Proyek privat, versi, arsip, pemulihan dan pengulangan permintaan tersedia. [Tes migrasi](tools/test_db.py) mencakup peningkatan dari 004 dan inisialisasi baru. Migrasi terakhir adalah [010](database/migrations/010_retire_project_policy.sql). |
| S1-03 · Staging | Implementasi Google dan SMTP dapat dikonfigurasi. Belum ada bukti di repositori bahwa keduanya lulus bersama proxy HTTPS staging. |
| S1-04 · API | [Rute proyek](apps/api/src/projects/controller.ts) melayani pembuatan, daftar, detail, perubahan metadata dan ruang kerja. |
| S1-05 · Paket | [Hak paket](apps/api/src/billing/entitlements.ts) dan saldo tersedia. Menyiapkan kunci model saja tidak memberikan kuota. Pembayaran produksi belum termasuk. |
| S1-06 · Web | Beranda terpadu, modal proyek, empat titik awal, tujuh bagian, tugas, naskah per bagian dan arsip tersedia. [Tes browser](tools/check_workspace_ui.py) meliputi alur simpan dan penanganan kesalahan. |
| S1-06a · Konteks | Profil opsional, pembacaan draf di perangkat dan ekstraksi AI setelah persetujuan tersedia. [Tes ekstraksi](apps/api/test/context-model.test.ts) memeriksa batas masukan, kutipan, rute dan perubahan hak akses. |
| S1-07 · QA | Isolasi database dan HTTP sudah diuji. Alur browser saat ini berpusat pada satu akun baru. Bukti dua akun × dua proyek dengan respons terlambat masih perlu dilengkapi. |

## Batas bukti

- [GitHub Actions pada acuan aplikasi](https://github.com/asDikaPutra/researchworkspace/actions/runs/50203383840) lulus untuk `verify` dan `worker`. CI ini tidak menjalankan Playwright, Google atau SMTP nyata.
- Pada perubahan penghapusan kebijakan AI, pengujian browser lokal mencakup alur proyek dan ekstraksi berkuota dengan respons model simulasi. Pengujian itu memeriksa penyimpanan pilihan dan tagihan tunggal. Mutu keluaran penyedia nyata perlu dinilai terpisah.
- Pembacaan draf di peramban sudah berjalan. OCR, pengolahan PDF melalui antrean worker, riwayat editor lengkap, ekspor DOCX, percakapan Mentor AI, memori AI lintas sesi, pemanggilan alat dan Prompt Builder di aplikasi masih merupakan pekerjaan lanjutan. Beberapa konsep tersedia dalam simulator.
- [Katalog API](docs/api.html) memuat operasi rencana. Periksa controller, pengalihan web dan tes sebelum mengandalkan sebuah rute. Hasil CI tidak membuktikan kesiapan produksi.

## Memperbarui catatan

Saat perilaku aplikasi berubah, tautkan commit atau PR yang diuji, jelaskan cakupan bukti dan catat keterbatasannya. Pindahkan pekerjaan yang selesai dari [backlog](BACKLOG.md) ke tabel ini. Untuk memeriksa perkembangan sejak acuan di atas, gunakan `git log --oneline cb29c62..HEAD` pada checkout dengan riwayat lengkap.
