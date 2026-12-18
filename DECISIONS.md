# Risetku · Catatan keputusan

Setiap entri menjelaskan pilihan yang berlaku, alasan dan dampaknya. Tambahkan entri baru bila arah berubah. Tandai keputusan mana yang digantikan dan tautkan perubahan yang dapat diperiksa.

## D01 · SaaS berlangganan dan layanan terpisah

**Berlaku** · [Arsitektur](TECHNICAL_ARCHITECTURE.md) dan [fondasi aplikasi](https://github.com/asDikaPutra/researchworkspace/commit/9ba7c8c).

Gunakan Next.js untuk web, NestJS dengan Fastify untuk API, serta PostgreSQL dengan pgvector untuk data. API memusatkan hak paket, kuota dan akses proyek agar layanan bisa berkembang terpisah. Worker Python disiapkan untuk pemrosesan dokumen. [Kontrak awal worker](https://github.com/asDikaPutra/researchworkspace/commit/dfebc45) hanya memvalidasi pesan. Pembayaran produksi berada di luar rilis awal.

## D02 · Better Auth dan satu origin aplikasi

**Berlaku** · [Implementasi](https://github.com/asDikaPutra/researchworkspace/commit/fa8ccff) dan [perbaikan login](https://github.com/asDikaPutra/researchworkspace/commit/aff9a6d).

Better Auth di NestJS menggantikan usulan penyedia OIDC terpisah. Next.js meneruskan permintaan akun melalui origin aplikasi. Cookie berbeda antara localhost dan 127.0.0.1. Gunakan origin yang dikonfigurasi secara konsisten agar login berhasil tanpa melonggarkan Origin atau CSRF.

## D03 · Satu ruang kerja, navigasi tetap

**Berlaku** · [Beranda](https://github.com/asDikaPutra/researchworkspace/commit/08e1510), [modal](https://github.com/asDikaPutra/researchworkspace/commit/15f407f) dan [panel proyek](https://github.com/asDikaPutra/researchworkspace/commit/2490f99).

Pengguna sempat kehilangan orientasi ketika jumlah menu berubah di halaman terpisah. Beranda kini menampilkan proyek aktif. Pembuatan, pencarian, perpindahan dan pemulihan proyek menggunakan modal atau panel dalam ruang kerja. Pertahankan pengalihan tautan lama `/proyek` dan `/proyek/baru`. Gaya edukatif mengutamakan kejelasan langkah dan progres.

## D04 · Konteks riset dapat tumbuh bertahap

**Berlaku** · [Impor dan profil](https://github.com/asDikaPutra/researchworkspace/commit/7df52a6).

Mahasiswa dapat memulai tanpa judul final atau metode yang pasti. Sembilan isian bersifat opsional. Baca draf di perangkat, pertahankan masukan manual dan izinkan pengguna mengoreksi hasil. Pilihan menyimpan teks naskah terpisah dari pilihan menyimpan konteks.

## D05 · Ekstraksi AI masuk Sprint 1

**Berlaku dengan perubahan D06** · [Implementasi](https://github.com/asDikaPutra/researchworkspace/commit/783159d) dan [batas pemrosesan](docs/context-extraction.md).

Mahasiswa yang sudah memiliki draf dapat memakai tinjauan AI sebelum fitur Mentor lengkap. Beberapa penyedia bisa aktif sekaligus. Satu permintaan memakai satu model pilihan agar cakupan data dan biaya tetap jelas. Cocokkan usulan dengan teks sumber, hindari pengiriman ulang otomatis dan pastikan pengulangan permintaan identik tidak menagih dua kali.

## D06 · Hapus kebijakan penggunaan AI per proyek

**Berlaku** · [Perubahan aplikasi](https://github.com/asDikaPutra/researchworkspace/commit/cb29c62) dan [migrasi 010](database/migrations/010_retire_project_policy.sql). Menggantikan syarat pedoman dan mode proyek di D05 serta rancangan S1-05 lama.

Setelah membuat proyek, pengguna langsung memilih titik awal. Formulir pedoman, pilihan mode, kartu izin dan endpoint kebijakan telah dihapus. Aplikasi tidak membaca riwayat pedoman lama. Persetujuan pengiriman teks, hak paket, kuota, isolasi data dan peninjauan hasil tetap berlaku. Bagian simulator atau PDF lama yang menyebut mode proyek hanya menggambarkan rancangan terdahulu.
