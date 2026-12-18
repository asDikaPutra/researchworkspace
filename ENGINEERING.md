# Pengembangan lokal Risetku

Panduan Sprint 1.2 untuk Linux, macOS atau WSL2. Lihat [roadmap](IMPLEMENTATION_ROADMAP.md) untuk batas fitur. Aplikasi ini hanya untuk pengembangan dengan data sintetis.

## Menyiapkan lingkungan

Gunakan Node.js 24, npm 11, Python 3.12 dengan venv, Docker Engine dan Compose v2 yang mendukung `up --wait`. Pastikan port lokal 3000, 4100 dan 55432 kosong. Docker dengan penyimpanan VFS dapat memakai beberapa GB untuk satu image PostgreSQL.

Dari akar repositori jalankan perintah berikut.

~~~bash
node --version
npm --version
docker compose version
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r infra/requirements.txt
npm ci
npm run setup
npm run db:up
npm run dev
~~~

Buka [beranda latihan](http://127.0.0.1:3000). Periksa [kesiapan](http://127.0.0.1:3000/health/ready) untuk melihat status `ready`. Hentikan web dan API dengan Ctrl+C. Jalankan `npm run db:stop` untuk menghentikan database tanpa menghapus volume. Saat bekerja kembali, aktifkan venv lalu jalankan `npm run db:up` dan `npm run dev`.

### Konfigurasi dan batas akses

| Lokasi | Pemakaian |
| --- | --- |
| .env | POSTGRES_PASSWORD acak untuk bootstrap Docker lokal. Akun administrator digunakan untuk membuat database tes sementara. |
| .env.api | RISETKU_DB_PASSWORD acak untuk riset_app, login anggota riset_runtime yang tunduk pada RLS. RISETKU_AUTH_DB_PASSWORD terpisah untuk riset_login. |
| .env.auth | BETTER_AUTH_SECRET dan opsi [Google serta SMTP](AUTHENTICATION.md) untuk API. |
| compose.yaml | Docker menerbitkan 127.0.0.1:55432 untuk PostgreSQL 17 dengan pgvector. Volume menyimpan database risetku. |
| apps/web/next.config.ts | Web meneruskan rute akun, proyek, hak paket dan dua pemeriksaan kesehatan ke API di 127.0.0.1:4100. Jalur internal pekerja tidak diteruskan. |
| packages/contracts | npm run generate membuat public.d.ts dan internal.d.ts. Impor hanya tipe aplikasi dari @risetku/contracts di web. |

Perintah setup membuat berkas dengan mode 0600 dan mempertahankan berkas yang ada. Simpan ketiga berkas secara lokal. Jangan mengunggah isinya, mencetak hasil lengkap docker compose config atau menaruh kredensial pada variabel NEXT_PUBLIC. Gunakan konfigurasi terpisah untuk CI dan produksi.

## Memeriksa perubahan

Hentikan server dev sebelum build atau smoke untuk menghindari konflik port dan keluaran Next.js. Jalankan dengan venv aktif.

~~~bash
npm run check
python api/build.py
git diff --exit-code -- docs/api.html
npm run db:test
npm run build
npm run smoke
~~~

- **check** memeriksa format, lint, tipe ketiga workspace, kebijakan AI, endpoint kesehatan dan kontrak OpenAPI. Jalankan `npm run format` untuk merapikan sumber aplikasi. YAML adalah acuan skema. Jika sengaja mengubahnya, sertakan hasil regenerasi katalog dalam commit.
- **db:test** memeriksa pembaruan skema Sprint 1.1 dengan sesi dan proyek sintetis lalu menjalankan ulang pembaruan. Database kosong terpisah menguji autentikasi, isolasi peran, RLS, pengulangan, konkurensi, dan transaksi. Kedua database tes dihapus setelah pengujian. Skrip memerlukan klaster lokal hasil setup dengan peran bootstrap. Jangan arahkan ke lingkungan bersama.
- **build** menghasilkan dist API dan .next web. **smoke** menjalankan kedua hasil build sementara, memeriksa live, ready, sesi anonim, halaman masuk, beranda serta respons 404 untuk jalur internal dan prototipe, lalu menutup keduanya. Gunakan `npm start` untuk menjalankan hasil build secara lokal lebih lama.
- **generate** hanya menerbitkan ilustrasi, font dan lisensi yang dipilih dari `prototype/assets` ke `apps/web/public/assets`. HTML prototipe dan simulator tetap terpisah.
- **Alur browser** · Dengan aplikasi dan kotak surat pengembangan aktif tanpa SMTP, jalankan `python tools/check_auth_ui.py` dengan Playwright dan Chromium. Pemeriksaan mencakup akun, keempat pilihan awal proyek, tujuh bagian ruang kerja, prioritas, penyimpanan dan pemulihan arsip. Variabel opsional `WORKSPACE_SCREENSHOTS` menentukan direktori tangkapan layar.

## Worker Python terisolasi

Worker memakai lingkungan uv sendiri agar dependensi pemrosesan dokumen terpisah dari pengujian database dan OpenAPI. Dari akar repositori dengan venv utama aktif, jalankan rangkaian berikut setelah npm ci.

~~~bash
python -m pip install uv==0.13.9
npm run worker:check
npm run worker:build
npm run worker:smoke
~~~

GitHub Actions menjalankan pemeriksaan ini pada job worker terpisah. Perintah npm run dev hanya menjalankan web dan API. Worker saat ini memproses satu pesan validasi melalui stdin lalu keluar. Lihat [protokol dan batas keamanan](apps/worker-python/README.md) sebelum menambah pekerjaan.

## Mengelola migrasi

Perintah db:up menyusun infra/local.sql dari bootstrap, migrasi berurutan dan skrip peran lokal. PostgreSQL menjalankannya saat inisialisasi volume baru. Pada volume Sprint 0, cadangkan data terlebih dahulu dan jalankan ulang setup. Setelah Compose siap, db:up menerapkan migrasi 004 beserta peran autentikasi dalam satu transaksi jika skema authn belum ada. Untuk volume Sprint 1.1, jalankan `npm ci`, `npm run setup`, lalu `npm run db:up` setelah membuat cadangan. Skrip [upgrade-db](tools/upgrade-db.mjs) menerapkan 005 jika tabel project_versions belum ada. Metadata proyek yang belum dihapus menjadi versi 1. Aktor lama yang tidak diketahui tetap kosong. Pedoman dan sesi yang ada dipertahankan. Jika 005 gagal, transaksi dibatalkan. Hentikan API dan selidiki kegagalan sebelum mengulang. Pertahankan sandi lama. Gunakan nomor migrasi berikutnya untuk perubahan baru dan uji pada salinan volume sebelum penerapan.

### Jika pemeriksaan gagal

| Gejala | Tindakan |
| --- | --- |
| live 200, ready 503 | Periksa docker compose ps dan docker compose logs --tail 25 db. Pastikan peran riset_app dan riset_login tersedia dan kata sandi sesuai volume awal. Jangan menaikkan hak peran aplikasi. |
| setup selesai tetapi autentikasi gagal | Pembuatan ulang berkas .env tidak merotasi kata sandi volume yang sudah ada. Pulihkan konfigurasi semula atau rotasi secara terkoordinasi. |
| Inisialisasi berhenti | Periksa log, ruang disk dan migrasi terakhir. Karantina volume yang terisi sebagian. Jangan menghapus volume yang berisi karya pengguna. |
| Tipe atau aset tidak ditemukan | Jalankan npm ci dan npm run generate dari akar proyek. Gunakan skrip akar agar tipe dan materi latihan dibangun sebelum Next.js. |

Deploy, akses penyedia AI, distribusi kredensial Google dan SMTP dan pembayaran nyata belum diaktifkan. Lihat [kriteria rilis](IMPLEMENTATION_ROADMAP.md#07--rilis-dan-pemulihan).

### PDF.js tidak ditemukan setelah git pull

Jika persiapan aset gagal pada `pdf.worker.min.mjs`, hentikan server dengan Ctrl+C. Dari folder yang berisi `package-lock.json` jalankan `npm ci`, lalu `npm run dev`. Gunakan Node.js 24 dan npm 11. Instalasi ini mengganti `node_modules` sesuai lockfile dan mempertahankan database. Di PowerShell, gunakan `npm.cmd` bila eksekusi skrip PowerShell dibatasi.
