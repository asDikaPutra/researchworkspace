# Panduan kerja Codex di Risetku

Berlaku untuk seluruh monorepo. Jawab dalam bahasa Indonesia kecuali pengguna meminta bahasa lain. Pertahankan istilah antarmuka dan gunakan contoh penelitian sintetis.

## Mulai dari tugas pengguna

1. Periksa `git status -sb` dan `git log -5 --oneline`. Jaga perubahan pengguna dan kontributor lain. Jangan menimpa pekerjaan mereka saat menyinkronkan cabang.
2. Baca [konteks produk](PROJECT_CONTEXT.md) dan [status beserta bukti](PROJECT_STATUS.md). Untuk sesi pertama, ikuti [panduan serah terima](HANDOVER.md). Cocokkan tugas dengan [keputusan](DECISIONS.md) dan [backlog](BACKLOG.md). Kerjakan cakupan yang diminta.
3. Verifikasi perilaku di kode dan tes pada cabang aktif. Rancangan, PDF, simulator di `ai/` dan prototipe di `prototype/` mencakup pekerjaan mendatang. Jika berbeda, laporkan perbedaan yang berdampak pada tugas.
4. Gunakan cabang tugas untuk kerja paralel kecuali pengguna menentukan alur lain. Jangan anggap izin publikasi atau akses dari sesi kontributor lain berlaku untuk sesi ini.

## Hal yang perlu dijaga

- Beranda dan proyek aktif memakai navigasi yang sama. Buat proyek lewat modal. Pertahankan pintasan lama, empat titik awal, opsi **Atur nanti**, dan isian konteks opsional. Hindari label pengujian di UI.
- Web memakai API satu origin. Turunkan aktor dan tenant dari sesi server. Pertahankan pemeriksaan Origin, CSRF, RLS PostgreSQL, versi dasar dan idempotensi. Uji akses lintas akun saat mengubah penyimpanan.
- Pedoman dan mode AI proyek sudah dihapus. Jangan mengaktifkannya kembali berdasarkan dokumen lama. Ekstraksi bersifat opsional. Periksa persetujuan teks dan model, hak paket, kuota, serta kutipan sebelum menawarkan hasil. Pengguna menentukan apa yang disimpan.
- Jangan sertakan rahasia, isi `.env*`, surat verifikasi, cookie, draf asli, data responden atau log sensitif dalam commit, tangkapan layar maupun laporan. Gunakan basis data lokal terpisah untuk pengujian.
- Ubah kontrak di [OpenAPI aplikasi](api/openapi.yaml) atau [internal](api/internal.yaml). Jalankan `npm run generate` dan `python api/build.py`. Sertakan perubahan katalog yang dihasilkan. Tipe hasil generasi tidak diedit langsung.
- Tambahkan migrasi baru secara berurutan di [database/migrations](database/migrations). Perbarui [jalur peningkatan](tools/upgrade-db.mjs) dan uji instalasi kosong serta peningkatan berulang. Jaga data dan riwayat pengguna.

## Sebelum menyerahkan

Pilih pemeriksaan yang sesuai dengan perubahan. Lihat [cara menjalankannya](HANDOVER.md) dan [CI](.github/workflows/ci.yml).

| Perubahan | Bukti minimum yang relevan |
| --- | --- |
| Dokumentasi | Periksa tautan, nama berkas, perintah dan `git diff --check`. |
| Aplikasi atau kontrak | `npm run check`, regenerasi katalog bila perlu, `npm run build` dan `npm run smoke` dengan database siap. |
| Sesi, data atau migrasi | `npm run db:test` pada Compose lokal. Sertakan uji penolakan, konflik dan isolasi yang relevan. |
| Alur web | `python tools/check_auth_ui.py` dengan akun sintetis dan kotak surat lokal. Periksa tampilan sempit, keyboard dan kegagalan simpan. |
| Worker | `npm run worker:check`, `npm run worker:build`, `npm run worker:smoke`. |

Perbarui [status](PROJECT_STATUS.md) dan [backlog](BACKLOG.md) bila pekerjaan berubah. Tambahkan alasan dan dampak di [catatan keputusan](DECISIONS.md) jika arah produk atau arsitektur berubah. Laporkan pengujian yang dijalankan, yang belum dijalankan, serta migrasi atau konfigurasi yang diperlukan.
