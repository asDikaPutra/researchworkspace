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
~~~

Bootstrap membuat dua peran pada tingkat klaster. Jalankan hanya satu kali pada klaster baru dengan administrator. Untuk pengujian berikutnya di klaster yang sama, gunakan database kosong baru dan lewati bootstrap. Migrasi dan pengujian mengasumsikan administrator lab dapat memasang ekstensi, memindahkan kepemilikan fungsi, menyemai data serta berganti peran. Jangan jalankan uji ini pada database produksi. Uji meninggalkan data sintetis.

| Berkas | Tujuan |
| --- | --- |
| 001_core.sql | Membuat tabel, kunci gabungan, indeks dan tampilan progress. |
| 002_transactions.sql | Menambah fungsi serta pemicu untuk versi, reservasi, finalisasi dan pencabutan. |
| 003_access.sql | Memasang RLS, membatasi perubahan langsung dan mengalihkan kepemilikan fungsi ke riset_tx. |
| 004_identity.sql | Akun dan sesi Better Auth, verifikasi, audit, pembatasan percobaan dan pengaitan akun ke tenant. |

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

## Regenerasi dokumentasi

Dengan koneksi ke skema yang telah dimigrasikan, jalankan `python tools/database_docs.py` dari akar repositori. Skrip membutuhkan psycopg dan Graphviz dot. Skrip membaca katalog PostgreSQL dan membuat ulang kamus data serta lima SVG. Perbarui kelompok diagram jika tabel baru ditambahkan.

## Batas prototipe

Fungsi transaksi adalah fondasi implementasi internal. Konfirmasi dampak memerlukan validasi token pratinjau serta dependensi di API. Fungsi penyelesaian AI mengandalkan hasil yang telah diverifikasi oleh layanan. Katalog penyedia, penghitungan tarif, lifecycle pekerjaan, bukti terhapus dalam hasil lama dan penutupan saldo tertahan sebelum arsip harus ditangani oleh proses layanan. Diperlukan pembersihan fisik data dan pengujian pemulihan sebelum dipakai dengan data nyata.
