# Risetku · Konteks produk dan arsitektur

Risetku membantu mahasiswa S1 dan S2 bergerak dari ide atau bahan yang sudah dimiliki menuju naskah yang dapat dipertanggungjawabkan saat bimbingan. Mahasiswa memegang keputusan akademik. Proyek bersifat privat. Kolaborasi melalui GitHub di sini berlaku untuk tim pengembang.

Model bisnisnya SaaS berlangganan. Pekerjaan inti bisa dilanjutkan tanpa AI. Fitur berbayar bergantung pada hak paket dan kuota. Lihat [status implementasi](PROJECT_STATUS.md) sebelum menjanjikan fitur kepada pengguna.

## Perjalanan mahasiswa

1. Setelah masuk, **Beranda** memilih proyek aktif terakhir untuk akun di peramban tersebut atau proyek aktif terbaru yang bisa dibuka. Jika daftar aktif dan arsip kosong, Beranda otomatis menanyakan **Kamu sudah sampai mana?** sekali per akun. Mahasiswa memilih titik awal, jenjang dan nama sementara. Nama kosong memakai **Skripsi pertamaku** atau **Tesis pertamaku**. **Mulai riset** langsung membuka bagian yang dipilih. Setelah memilih titik awal, mahasiswa bisa memulihkan jawaban manual di browser dan akun yang sama selama tujuh hari sejak penyimpanan terakhir. Setelah menunda, gunakan **Lanjutkan persiapan** jika ada jawaban tersimpan atau **Buat proyek** jika belum ada.
2. Klik nama proyek untuk berpindah, membuka panel **Proyek saya**, mengelola arsip, atau membuat proyek lewat modal. Nama kerja cukup untuk memulai. Mahasiswa memilih jenjang, bahasa dan tahap. Bidang studi dan judul final dapat dilengkapi nanti.
3. Untuk proyek tambahan dan pintasan langsung, mahasiswa memilih titik awal atau **Atur nanti** setelah menyimpan. Pilihan awal hanya menentukan ke mana mahasiswa diarahkan.

| Titik awal | Tujuan | Langkah pertama |
| --- | --- | --- |
| Belum tahu topiknya | Eksplorasi | Catat minat atau masalah yang ditemui. |
| Sudah punya topik | Eksplorasi | Periksa topik dan batasannya. |
| Punya sumber bacaan | Pustaka | Tambahkan referensi. |
| Sudah punya draf | Naskah | Periksa hasil impor atau lanjutkan tulisan. |

4. Tujuh bagian utama tetap tersedia melalui navigasi yang sama, yaitu Beranda, Eksplorasi, Pustaka, Rancangan, Naskah, Tinjauan dan Seminar. Gunakan bahasa Indonesia yang ramah, hierarki yang jelas dan satu tindakan utama per langkah. Ikuti [panduan visual](DESIGN.md) serta [alur pengguna](docs/user-flow-ia.md).

## Konteks riset dan draf

[Sembilan isian opsional](apps/web/app/proyek/draft-context.ts) mencakup judul, topik, rumusan masalah, tujuan, latar belakang, ruang lingkup, metode, sumber data dan sampel, serta manfaat dan kontribusi. Profil penelitian, Eksplorasi dan Rancangan berbagi data yang sama.

- **Impor** berjalan di peramban untuk PDF berteks, DOCX dan TXT. Periksa usulan dari struktur dokumen. Pengguna dapat menyimpan konteks tanpa menyimpan teks di Naskah. Berkas asli tetap di perangkat. Dokumen pindai memerlukan OCR yang belum tersedia.
- **Ekstraksi AI** hanya mengirim potongan teks yang disetujui ke satu model pilihan. Saat onboarding pertama, **Buat proyek dan ekstrak** menyimpan detail proyek dan isian manual sebelum meminta kutipan. **Mulai riset** menyimpan pilihan akhir. OpenAI, Gemini dan Ollama dapat dikonfigurasi bersamaan. Pengguna meninjau kutipan, memilih isian lalu menyimpan. Satu hasil terverifikasi memakai satu unit meski usulan akhirnya tidak dipakai. Lihat [konfigurasi dan rekonsiliasi](docs/context-extraction.md).
- **Privasi** berlaku per akun dan proyek. Perlakukan teks dokumen sebagai data yang tidak tepercaya. Pengguna harus dapat menyelesaikan alur tanpa panggilan model.

## Peta kode

| Kebutuhan | Mulai di sini |
| --- | --- |
| Beranda, modal, navigasi dan impor | [Ruang kerja Next.js](apps/web/app/proyek), [pengalihan API](apps/web/next.config.ts) |
| Sesi dan autentikasi | [Better Auth di NestJS](apps/api/src/auth), [panduan akun](AUTHENTICATION.md) |
| Data dan penyimpanan | [Controller proyek](apps/api/src/projects/controller.ts), [perubahan ruang kerja](apps/api/src/projects/workspace.ts), [ProjectStore](apps/api/src/project-store.ts) |
| Model dan hak penggunaan | [Ekstraksi](apps/api/src/projects/context-extraction.ts), [adaptor model](apps/api/src/projects/context-model.ts), [paket](apps/api/src/billing) |
| Kontrak dan database | [OpenAPI](api/openapi.yaml), [tipe](packages/contracts), [PostgreSQL dan pgvector](database/README.md) |
| Proses terpisah | [Worker Python](apps/worker-python/README.md) dan [kontrak NestJS](apps/api/src/extraction-contract.ts) |

Next.js meneruskan rute aplikasi ke NestJS dengan Fastify. API memeriksa sesi dan memanggil PostgreSQL dalam transaksi dengan pembatasan akses per baris (RLS). Ekstraksi konteks saat ini berjalan sinkron di NestJS. Worker Python memvalidasi pesan pekerjaan secara terpisah.

Untuk rancangan jangka panjang, baca [blueprint](docs/product-blueprint.md), [arsitektur teknis](TECHNICAL_ARCHITECTURE.md) dan [arsitektur AI](AI_ARCHITECTURE.md) bersama [perubahan keputusan](DECISIONS.md).
