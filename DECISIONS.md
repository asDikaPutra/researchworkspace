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

Pada kunjungan pertama ke Beranda tanpa proyek aktif maupun arsip, tanyakan **Kamu sudah sampai mana?** sebelum meminta detail proyek. Mahasiswa yang belum punya judul dapat memakai nama sementara. **Mulai riset** menyimpan proyek dan pilihan awal dalam satu transaksi agar mahasiswa langsung masuk ke bagian yang sesuai tanpa menjawab dua kali. Pilihan **Atur nanti** menutup formulir tanpa menyimpan proyek. [Migrasi 011](database/migrations/011_first_project.sql) menyimpan satu kunci per akun agar undangan otomatis tidak berulang di tab atau perangkat lain. Tautan langsung ke panel dan pembuatan proyek tetap didahulukan.

## D04 · Konteks riset dapat tumbuh bertahap

**Berlaku** · [Impor dan profil](https://github.com/asDikaPutra/researchworkspace/commit/7df52a6).

Mahasiswa dapat memulai tanpa judul final atau metode yang pasti. Sembilan isian bersifat opsional. Baca draf di perangkat, pertahankan masukan manual dan izinkan pengguna mengoreksi hasil. Pilihan menyimpan teks naskah terpisah dari pilihan menyimpan konteks.

## D05 · Ekstraksi AI masuk Sprint 1

**Berlaku dengan perubahan D06** · [Implementasi](https://github.com/asDikaPutra/researchworkspace/commit/783159d) dan [batas pemrosesan](docs/context-extraction.md).

Mahasiswa yang sudah memiliki draf dapat memakai tinjauan AI sebelum fitur Mentor lengkap. Beberapa penyedia bisa aktif sekaligus. Satu permintaan memakai satu model pilihan agar cakupan data dan biaya tetap jelas. Cocokkan usulan dengan teks sumber, hindari pengiriman ulang otomatis dan pastikan pengulangan permintaan identik tidak menagih dua kali.

## D06 · Hapus kebijakan penggunaan AI per proyek

**Berlaku** · [Perubahan aplikasi](https://github.com/asDikaPutra/researchworkspace/commit/cb29c62) dan [migrasi 010](database/migrations/010_retire_project_policy.sql). Menggantikan syarat pedoman dan mode proyek di D05 serta rancangan S1-05 lama.

Setelah membuat proyek, pengguna langsung memilih titik awal. Formulir pedoman, pilihan mode, kartu izin dan endpoint kebijakan telah dihapus. Aplikasi tidak membaca riwayat pedoman lama. Persetujuan pengiriman teks, hak paket, kuota, isolasi data dan peninjauan hasil tetap berlaku. Bagian simulator atau PDF lama yang menyebut mode proyek hanya menggambarkan rancangan terdahulu.

## D07 · Pemulihan lokal untuk proyek pertama

**Berlaku** · [Penyimpanan](apps/web/app/proyek/onboarding-recovery.ts) dan [pengujian](tools/check_recovery_ui.py).

Setelah mahasiswa memilih titik awal, browser menyimpan langkah terakhir, pilihan, isian manual dan kunci idempotensi. Dengan begitu, koneksi yang terputus tidak mengharuskan mahasiswa mengulang isian. Mahasiswa tetap menekan **Mulai riset** untuk membuat proyek. Percobaan ulang menggunakan kunci yang sama agar respons yang hilang tidak menghasilkan dua proyek.

Browser mengenkripsi jawaban dengan AES-GCM. API memberikan kunci khusus akun melalui sesi yang sah. Kunci tidak disimpan di penyimpanan lokal. Berkas, teks impor dan persetujuan tidak ikut dipulihkan. Setelah tujuh hari sejak penyimpanan terakhir, browser menghapus jawaban saat pemeriksaan berikutnya. Pembuatan proyek yang berhasil dan konfirmasi mulai ulang juga menghapus jawaban.

Pemulihan terbatas pada akun dan browser yang sama. Rotasi rahasia autentikasi membuat jawaban lama tidak terbaca. Jika penyimpanan atau enkripsi tidak tersedia, pengguna melihat peringatan dan tetap dapat menyelesaikan formulir.

## D08 · Tawarkan ekstraksi AI pada unggahan pertama

**Berlaku** · [Alur dan batas pemrosesan](docs/context-extraction.md) serta [tes dengan model simulasi](tools/check_onboarding_ai.py).

Saat draf berhasil dibaca, aplikasi memeriksa pilihan model dan sisa kuota akun. Membuka pratinjau tidak membuat proyek atau mengirim teks. Pengguna memilih model, menyunting teks dan menyetujui pengiriman. **Buat proyek dan ekstrak** membuat proyek dengan detail dasar dan isian manual. Langkah ini memberi pekerjaan AI pemilik, versi dasar dan catatan pemakaian kuota melalui layanan proyek yang sudah ada. Proyek tetap tersedia jika ekstraksi gagal.

Kutipan terverifikasi hanya mengisi kolom yang dipilih pengguna. Pemilihan kutipan membatalkan persetujuan simpan sebelumnya. **Mulai riset** menyimpan konteks akhir, titik awal dan teks draf jika diizinkan. Semua titik awal mendukung lampiran pertama. Usulan AI, berkas dan persetujuan tidak ikut tersimpan dalam pemulihan lokal.
