# Skema awal Risetku

Baca [rancangan](../DATABASE_DESIGN.md), [diagram lengkap](../docs/database/all.svg) dan [kamus data](../docs/database/dictionary.md). SQL ini adalah baseline untuk basis data kosong. Gunakan PostgreSQL 17 dengan paket pgvector 0.8.0 atau versi kompatibel yang telah diuji. Ekstensi vector dipasang di skema public.

## Menjalankan di lingkungan uji

Pakai klaster PostgreSQL khusus pengembangan dengan pengaturan libpq yang sah. Atur PGHOST, PGPORT, PGUSER dan autentikasi lewat penyimpanan rahasia setempat. Hindari menyimpan sandi dalam repositori. Contoh berikut memakai shell Bash, psql dan Python 3.

~~~bash
set -e
export PGDATABASE=postgres
psql -X -v ON_ERROR_STOP=1 -f database/bootstrap.sql
createdb risetku_lab
export PGDATABASE=risetku_lab
for migration in database/migrations/*.sql; do
  psql -X -v ON_ERROR_STOP=1 -f "$migration"
done
python -m pip install 'psycopg[binary]>=3.2,<4'
python database/tests/test_database.py
python database/tests/test_projects.py
~~~

Bootstrap membuat dua peran pada tingkat klaster. Jalankan hanya satu kali pada klaster baru dengan administrator. Untuk pengujian berikutnya di klaster yang sama, gunakan database kosong baru dan lewati bootstrap. Migrasi dan pengujian mengasumsikan administrator lab dapat memasang ekstensi, memindahkan kepemilikan fungsi, menyemai data serta berganti peran. Jangan jalankan uji ini pada database produksi. Uji meninggalkan data sintetis.

| Berkas | Tujuan |
| --- | --- |
| 001_core.sql | Membuat tabel, kunci gabungan, indeks dan tampilan progress. |
| 002_transactions.sql | Menambah fungsi serta pemicu untuk versi, reservasi, finalisasi dan pencabutan. |
| 003_access.sql | Memasang RLS, membatasi perubahan langsung dan mengalihkan kepemilikan fungsi ke riset_tx. |
| 004_identity.sql | Akun dan sesi Better Auth, verifikasi, audit, pembatasan percobaan dan pengaitan akun ke tenant. |
| 005_projects.sql | Menambah versi metadata, riwayat, bukti konfirmasi pedoman dan perlindungan terhadap pengulangan permintaan. |

Gunakan [setup lokal](../ENGINEERING.md) untuk membuat login pengembangan. Terapkan izin minimal di infra/auth-grants.sql setelah peran riset_login tersedia. Jalankan npm run db:test untuk mencakup pengujian identitas.

Jangan membuka akses aplikasi sebelum seluruh migrasi selesai. Untuk produksi diperlukan pemeriksaan versi migrasi, cadangan, rencana pemulihan dan hak layanan yang terpisah.

## Konteks transaksi aplikasi

Identitas login API terpisah dari administrator. Beri keanggotaan riset_runtime saja, tanpa hak pemilik atau bypass RLS. Contoh konseptual ini memakai placeholder parameter driver libpq. Semua perintah harus berjalan di satu koneksi dan transaksi yang sama.

~~~sql
BEGIN;
SET LOCAL ROLE riset_runtime;
SELECT set_config('riset.actor_id', $1, true);
SELECT set_config('riset.project_id', $1, true);
SELECT * FROM riset.progress;
COMMIT;
~~~

Parameter pertama untuk setiap perintah set_config terpisah adalah ID akun hasil verifikasi server, lalu ID proyek terpilih. Jangan izinkan klien mengirim SQL atau menentukan identitas aktor. Batalkan transaksi setelah galat. Gunakan kunci idempotensi dari permintaan asli saat mengulangi transaksi.

## Data proyek · Sprint 1.2

Di NestJS, [ProjectStore](../apps/api/src/project-store.ts) menerima sesi yang baru diverifikasi oleh Better Auth. Setiap operasi berjalan dengan satu koneksi dan konteks lokal sampai commit atau rollback. Endpoint proyek belum dibuka. Data dari ruang latihan tetap terpisah.

| Operasi internal | Hasil |
| --- | --- |
| create | Mengambil tenant dari sesi, membuat proyek manual dan menyimpan versi pertama. Mengembalikan UUID proyek. |
| get | Mengambil metadata milik pemanggil. Proyek asing dan terhapus menghasilkan null. Hak efektif AI harus diperiksa terpisah. |
| update | Mengunci proyek dan memeriksa baseVersion. Mengembalikan nomor versi metadata baru. Riwayat mencatat nama, tahap, waktu arsip, waktu pencatatan dan aktor. |
| confirmGuideline | Memerlukan konfirmasi eksplisit dan baseVersion yang mengacu ke policyVersion. Menyimpan asal, aturan, batas mode, waktu server dan aktor. Mengembalikan versi kebijakan baru tanpa mengubah versi metadata. |

Konfirmasi pribadi tidak mengaktifkan AI. Operasi ini terbatas pada proyek manual. Penerapan kebijakan institusi dan paket masuk S1-05. Saat proyek diarsipkan, riwayat metadata tetap tersedia bagi pemilik. Isi penelitian dan pedoman disembunyikan. Untuk memulihkan, kirim nama dan tahap yang sama dengan archived bernilai false. Selesaikan pekerjaan dan reservasi yang belum ditutup sebelum mengarsipkan.

### Pengulangan dan konflik

Gunakan satu UUID per maksud. PostgreSQL menghitung SHA-256 dari parameter bertipe dalam urutan tetap. Ruang kunci mencakup aktor, tenant, operasi dan proyek untuk objek yang telah dibuat. Transaksi yang sama menyimpan hasil dan catatan permintaan. Dua pembuatan identik memakai kunci transaksi yang sama. Operasi pada proyek yang ada mengunci baris proyek. Setiap pengulangan memeriksa kembali akses. Jadwalkan [pembersihan catatan](maintenance/expired-project-requests.sql) dengan peran pemeliharaan setelah 24 jam. Setelah dibersihkan, kunci pembuatan yang lama tidak lagi mencegah duplikasi.

- `P0002` berarti objek tidak tersedia. Hindari mengungkap pemilik atau keberadaan proyek lain.
- `stale_version` berarti data dasar tertinggal. Pertahankan suntingan pengguna dan baca versi terbaru.
- `request_conflict` berarti kunci sama dipakai dengan isi berbeda. Gunakan kunci baru hanya untuk maksud baru.
- `project_busy` menandai pekerjaan aktif atau saldo tertahan. `project_archived` menolak perubahan sebelum pemulihan.

## Regenerasi dokumentasi

Dengan koneksi ke skema yang telah dimigrasikan, jalankan `python tools/database_docs.py` dari akar repositori. Skrip membutuhkan psycopg dan Graphviz dot. Skrip membaca katalog PostgreSQL dan membuat ulang kamus data serta lima SVG. Perbarui kelompok diagram jika tabel baru ditambahkan.

## Batas prototipe

Fungsi transaksi adalah fondasi implementasi internal. Konfirmasi dampak memerlukan validasi token pratinjau serta dependensi di API. Fungsi penyelesaian AI mengandalkan hasil yang telah diverifikasi oleh layanan. Katalog penyedia, penghitungan tarif, lifecycle pekerjaan, bukti terhapus dalam hasil lama dan penutupan saldo tertahan sebelum arsip harus ditangani oleh proses layanan. Diperlukan pembersihan fisik data dan pengujian pemulihan sebelum dipakai dengan data nyata.

## Ruang kerja proyek

Migrasi `007_workspace.sql` menambahkan pilihan awal dan profil penelitian, pencatatan kunci pengulangan permintaan, serta pengelompokan tugas. Proyek lama tetap tersedia. Tugas awal dibuat saat pengguna memilih titik awal, hanya jika proyek belum memiliki tugas wajib aktif. Tabel sumber, tugas, catatan bimbingan dan versi bagian tetap menjadi sumber data masing-masing.

`GET /api/v1/projects/{projectId}/workspace` membaca satu versi dari proyek aktif. `POST` memerlukan sesi, Origin, CSRF, Idempotency-Key serta `baseVersion` dari pembacaan terakhir. Saat ada penyuntingan bersamaan, API mengembalikan 409 agar perubahan dari tab lain tetap utuh. Permintaan identik yang diulang dengan kunci sama mengembalikan keadaan terkini. Jalankan `database/maintenance/expired-project-requests.sql` untuk membersihkan kunci yang berumur lebih dari 24 jam. Proyek arsip perlu dipulihkan sebelum ruang kerjanya dapat diakses kembali.

Migrasi `008_research_context.sql` memperluas profil di `riset.workspace` dengan judul, ruang lingkup, sumber data dan kontribusi. Proyek lama memakai nilai kosong untuk kolom baru. Pembuatan proyek, konteks dan teks Draf awal berjalan dalam satu transaksi. Sidik jari isi awal mencegah pengulangan permintaan mengubah profil. Penyuntingan berikutnya memeriksa versi ruang kerja dan kebijakan akses proyek.

Migrasi `009_context_extraction.sql` menghubungkan tinjauan konteks dengan reservasi kuota, klaim pekerjaan, jejak percobaan dan penyelesaian. Pekerjaan sinkron ditandai terkirim dalam transaksi reservasi. Panduan [rekonsiliasi operator](../docs/context-extraction.md#rekonsiliasi-operator) menjelaskan cara menangani panggilan yang statusnya belum pasti.
