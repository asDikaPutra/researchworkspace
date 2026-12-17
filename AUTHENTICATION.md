# Akun Risetku · Sprint 1.1

Better Auth berjalan di NestJS. Next.js hanya meneruskan rute akun pada origin aplikasi. Keputusan ini menggantikan usulan awal penyedia OIDC terpisah. Google merupakan pilihan tambahan. SSO kampus belum diaktifkan.

## Mencoba secara lokal

Ikuti [instalasi](ENGINEERING.md). Jika sudah memakai Sprint 0, cadangkan volume lalu jalankan `npm ci`, `npm run setup`, `npm run db:up` dan `npm run dev`. Gunakan alamat IP di bawah secara konsisten agar Origin dan kuki sesuai.

Dengan konfigurasi bawaan, formulir autentikasi di `http://localhost:3000` mengarahkan peramban ke `http://127.0.0.1:3000` terlebih dahulu. Gunakan alamat yang sama selama sesi karena cookie terpisah per host. Pengalihan hanya berlaku antara kedua nama loopback pada port HTTP yang sama. API tetap memeriksa Origin dan token CSRF untuk setiap permintaan yang mengubah data.

1. Buka [Daftar](http://127.0.0.1:3000/daftar) dengan email sintetis dan kata sandi unik sepanjang 12–128 karakter.
2. Tanpa SMTP, API menyimpan pesan lokal sebagai JSON di `apps/api/.auth-mail/`. Buka alamat pada kolom `link` di peramban dan tekan **Verifikasi email** dalam satu jam. Hapus pesan setelah dipakai. Jangan bagikan isi direktori ini.
3. [Masuk](http://127.0.0.1:3000/masuk) untuk membuka Beranda. Dari menu akun, lihat nama, email, dan waktu berakhir sesi di [Keamanan akun](http://127.0.0.1:3000/akun). Coba profil peramban kedua untuk membandingkan kedua tombol keluar.
4. Gunakan [Lupa kata sandi](http://127.0.0.1:3000/lupa-password). Tautan pemulihan berlaku 15 menit dan hanya bisa digunakan sekali. Perubahan sandi mencabut sesi lama. [Kirim ulang verifikasi](http://127.0.0.1:3000/verifikasi) tersedia terpisah.

Tautan membawa token di fragmen URL. Halaman menghapus fragmen dan menunggu konfirmasi pengguna sebelum mengirim token dengan POST. Jika halaman dimuat ulang, buka kembali tautan dari email.

## Konfigurasi server

`npm run setup` menambahkan nilai acak yang belum tersedia. Jangan memasukkan rahasia ke Git, log, variabel publik Next.js atau berkas yang dibagikan dengan peramban.

| Lokasi | Variabel dan perilaku |
| --- | --- |
| .env.api | RISETKU_DB_PASSWORD untuk riset_app dan RISETKU_AUTH_DB_PASSWORD untuk riset_login. Container lokal memakai keduanya saat inisialisasi. |
| .env.auth | BETTER_AUTH_SECRET acak untuk tanda tangan dan HMAC. Gunakan nilai yang sama pada setiap replika API. |
| .env.auth | APP_ORIGIN bawaan `http://127.0.0.1:3000`. Gunakan origin HTTPS tanpa jalur atau garis miring akhir di luar loopback. |
| .env.auth | GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET harus berpasangan. Tanpa keduanya, tombol Google disembunyikan. |
| .env.auth | SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM dan SMTP_PORT (587 dengan STARTTLS atau 465 dengan TLS langsung). SMTP wajib di luar pengembangan lokal. |

Untuk Google, buat klien OAuth jenis aplikasi web dengan redirect URI persis `<APP_ORIGIN>/api/v1/auth/callback/google`. Aktifkan ulang API setelah konfigurasi berubah. Callback memeriksa state sekali pakai, PKCE S256, nonce, tanda tangan, penerbit, penerima, waktu dan email terverifikasi. Tujuan akhir dibatasi ke halaman akun atau masuk. Identitas Google memakai sub penyedia. Sistem tidak menggabungkan akun secara otomatis berdasarkan email dan tidak menyimpan token akses Google.

## Kontrak dan batas keamanan

- Lihat [OpenAPI](api/openapi.yaml). Minta `GET /api/v1/auth/config` untuk memperoleh token CSRF tamu dan status Google. POST ke auth memerlukan Origin yang cocok dan X-CSRF-Token. Gunakan token dari `GET /api/v1/session` serta Idempotency-Key UUID untuk logout dan logout-all. Pengulangan dengan sesi yang sudah dicabut menghasilkan 401.
- Sesi tersimpan di PostgreSQL selama paling lama tujuh hari tanpa perpanjangan otomatis. Kuki HTTPS bernama `__Host-risetku` dengan Secure, HttpOnly, SameSite=Lax dan Path=/. HTTP lokal memakai `risetku.local`. Respons sesi memakai no-store. API tidak mengembalikan token sesi dalam JSON.
- Migrasi [004](database/migrations/004_identity.sql) memisahkan skema authn. Saat akun dibuat, pemicu memasukkan UUID akun yang sama ke riset.accounts dengan issuer better-auth dan membuat satu tenant. Penonaktifan akun mencabut sesinya. Peran riset_login tidak dapat membaca proyek. Peran riset_app tidak dapat membaca kredensial.
- Per jendela sepuluh menit, batas per alamat email adalah sepuluh percobaan login dan empat permintaan per aksi lain yang menerima email. Batas tambahan 300 permintaan berlaku pada alamat koneksi langsung. Pada konfigurasi lokal, semua pengguna melalui proxy Next.js berbagi batas tersebut. Sebelum pilot, terapkan pembatasan per IP di gateway tepercaya. Jangan percayai X-Forwarded-For dari klien.
- Tabel authn.event mencatat aksi, hasil, waktu dan HMAC subjek jika tersedia. riset_login hanya dapat menambahkan catatan. Hindari mencatat isi formulir, kuki dan parameter callback pada proxy. Jadwalkan [pembersihan kedaluwarsa](database/maintenance/expired-identity.sql) dan tetapkan retensi audit sesuai kebijakan institusi sebelum pilot.

## Pengujian dan rilis

`npm run db:test` menggunakan database sementara dengan Better Auth dan PostgreSQL. Pengujian mengganti endpoint token dan kunci publik Google secara lokal, membuat pasangan kunci uji dan memeriksa penolakan state berulang serta nonce keliru. Tidak ada pengiriman email keluar. Dengan aplikasi lokal berjalan tanpa SMTP, `python tools/check_auth_ui.py` menggunakan Playwright dan Chromium untuk menguji alur di browser dan membuat satu akun sintetis.

Sebelum rilis, uji autentikasi Google dan pengiriman SMTP memakai kredensial staging, gunakan HTTPS dan NODE_ENV=production, pisahkan materi latihan dari origin akun, lalu verifikasi konfigurasi proxy serta pemulihan cadangan. Fitur proyek, langganan, SSO kampus dan penghapusan akun masih berada di luar 1.1.
