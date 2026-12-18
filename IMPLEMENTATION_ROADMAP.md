# Membangun Risetku

**Implementation Roadmap & Engineering Setup v0.3** · Rencana pilot P0 untuk mahasiswa S1 dan S2

> Sasaran pertama adalah membuka kembali proyek dengan aman. Setelah itu, Arif harus bisa mengubah populasi, melihat tugas yang terdampak, dan mempertahankan naskah ketika dua tab sedang terbuka.

Sprint 0 menyiapkan lingkungan kerja. Delapan sprint berikutnya adalah usulan urutan implementasi. Durasi dua minggu per sprint memberi perkiraan awal 16 minggu setelah fondasi teknis siap. Sesuaikan setelah mengukur kapasitas tim dan waktu evaluasi akademik.

| Bagian | Hasil yang dicari |
| --- | --- |
| 01 | Status awal dan cara membuktikan satu lingkungan siap dipakai |
| 02–03 | Urutan sprint dan rincian pekerjaan sprint pertama |
| 04–05 | Skenario penerimaan, kontrol AI dan kriteria masuk pilot |
| 06–07 | Standar engineering, integrasi berkelanjutan dan prosedur rilis |

**Cara membaca.** S0–S8 adalah urutan kerja. U01–U10 merujuk pada [Product Blueprint](docs/product-blueprint.md). Nama operasi berasal dari [kontrak aplikasi](api/openapi.yaml) dan [kontrak internal](api/internal.yaml). Prioritas berdasarkan risiko keamanan dan kehilangan pekerjaan mahasiswa.

## 01 · Fondasi yang tersedia

| Komponen | Kondisi setelah 1.2 |
| --- | --- |
| apps/web | Next.js App Router dan TypeScript menyajikan beranda dan enam halaman akun. Prototipe Rani dan Arif, Prompt Builder serta simulator tersedia melalui /lab. |
| apps/api | NestJS dan Fastify melayani GET /health/live dan /health/ready. Better Auth menangani identitas dan sesi di /api/v1. |
| packages/contracts | Generator membuat tipe aplikasi dan pekerja dari dua YAML. Entri utama paket mengekspor tipe aplikasi. |
| database, infra | PostgreSQL 17 dan pgvector dalam Docker Compose. Bootstrap, migrasi 001–005 dan login terpisah untuk riset dan autentikasi. |
| ai, api | Kebijakan AI sintetis serta pengujian statis kontrak dapat dijalankan tanpa kredensial vendor. |

### Apa yang diperiksa saat aplikasi dimulai?

Proses web memakai port 3000 dan meneruskan rute akun dan kesehatan ke API pada port 4100. Keduanya terikat pada loopback. PostgreSQL tersedia pada loopback port 55432. API memakai maksimal empat koneksi riset dan lima koneksi autentikasi.

**live** mengembalikan 200 selama proses dapat menjawab. **ready** memeriksa koneksi, peran, izin membaca proyek, RLS aktif, fungsi simpan dan ekstensi vector. Galat mengembalikan 503 tanpa detail SQL. Gunakan ready untuk menentukan kesiapan menerima permintaan. Hindari restart berulang saat hanya database yang sedang pulih.

### Batas penggunaan

Gunakan data sintetis. Akun tersimpan di PostgreSQL. Aktivitas latihan masih tersimpan di peramban. Jangan gabungkan origin latihan dengan sesi produksi. Pisahkan atau keluarkan /lab sebelum akun nyata digunakan. Jangan meneruskan jalur /internal dari layanan web.

Langkah instalasi, perintah pengujian dan penanganan gangguan ada di [panduan pengembangan](ENGINEERING.md).

## 02 · Urutan sprint menuju pilot

Selesaikan skenario pada satu baris sebelum mengaktifkan kemampuan yang bergantung padanya. Pengujian pengguna dan persiapan bahan evaluasi AI dapat berjalan paralel dengan pengembangan.

| Sprint | Hasil yang didemonstrasikan | Syarat keluar |
| --- | --- | --- |
| S0 · Persiapan | Web, API, skema, validasi kontrak dan build lokal. | Instalasi bersih, pengujian serta pemeriksaan HTTP lulus. Catat status CI secara terpisah. |
| S1 · Akses | Masuk, buat dan buka kembali proyek, pedoman dan paket uji. | Dua akun dengan empat proyek terisolasi. Mode awal manual. U01. |
| S2 · Naskah | Editor paragraf dan tabel, simpan otomatis, perbandingan serta pemulihan. | Dua tab menghasilkan konflik yang dapat diselesaikan. Riwayat utuh. U05. |
| S3 · Revisi | Keputusan, peta hubungan, catatan bimbingan, tugas dan progres. | Skenario Arif 5/8 → 4/8 → 5/8. Penutupan dua arahan independen. U02 dan U06. |
| S4 · Bukti | Pustaka, karantina PDF, ekstraksi, kutipan, matriks serta penilaian klaim. | Skenario Rani dan studi berlawanan. Sumber dicabut tidak dipakai ulang. U03 dan U04. |
| S5 · Karya | Snapshot, kesiapan, DOCX, arsip, unduhan pribadi dan penghapusan. | Versi unduhan tepat, tugas lama tidak memulihkan data. U07 dan U10. |
| S6 · Mentor | Memori, templat, review, alat, usulan dan kuota dengan adaptor uji. | Izin dicabut di tengah proses. Tidak ada tulisan atau tagihan ganda. U05 dan U08. |
| S7 · Evaluasi AI | Dua penyedia yang disetujui, validasi bukti, rekonsiliasi dan draf terbatas. | Ambang mutu per jenjang lulus. Tetap nonaktifkan rute yang gagal. U08. |
| S8 · Pilot | Pengujian terpadu, beban, aksesibilitas, pemulihan serta evaluasi peserta. | U01–U10 terbukti untuk cakupan P0. Pemilik produk menyetujui pilot. |

P1 mencakup riwayat revisi rinci, PDF, laporan AI dan latihan seminar. Pembayaran produksi berada di luar R1. Siapkan sandbox tagihan tanpa memproses uang nyata.

## 03 · Backlog siap dikerjakan untuk S1

### Demo akhir sprint

Rani masuk, membuat proyek S1 tanpa judul final, menyimpan pedoman dan keluar. Setelah masuk lagi ia melihat proyek yang sama. Arif tidak dapat membukanya lewat alamat langsung. Bantuan AI masih manual dan tidak memanggil penyedia.

| ID dan penanggung jawab | Pekerjaan beserta penerimaan |
| --- | --- |
| S1-01 · Platform | Better Auth, verifikasi email, pemulihan, Google opsional, CSRF, audit dan sesi yang dapat dicabut. Uji penolakan, PKCE, nonce dan state sekali pakai. |
| S1-02 · Data | Migrasi 005 dan ProjectStore menyimpan versi proyek, bukti konfirmasi pedoman dan hasil permintaan. Teruji pada skema kosong dan pembaruan dari 004. |
| S1-03 · API | Validasi alur Google dan SMTP di staging. Uji kuki Secure, HttpOnly, SameSite=Lax, CSRF dan Origin melalui HTTPS di belakang proxy. |
| S1-04 · API | Setelah 03, implementasikan createProject, listProjects, getProject dan updateProject. Turunkan aktor dari sesi. Uji ID pengguna lain, proyek terarsip dan pengulangan kunci. |
| S1-05 · Aplikasi | Setelah 04, implementasikan getPolicy, setPolicy dan getEntitlements. Tolak pengaturan yang melonggarkan aturan institusi. Tidak ada periode aktif berarti fitur berbayar tidak tersedia. |
| S1-06 · Web | Hubungkan U03, A02–A04, I01 dan X03 ke tipe kontrak. Sediakan keadaan kosong, kesalahan isian, sesi habis dan perpindahan proyek tanpa data lama. |
| S1-06a · Konteks riset | [Ekstraksi opsional](docs/context-extraction.md) setelah konfirmasi pedoman. Periksa kutipan terhadap draf dan simpan hanya pilihan pengguna ke profil. Uji biaya, pengulangan dan pembatalan akses. |
| S1-07 · QA | Jalankan dua akun, masing-masing dua proyek, melalui HTTP dan browser. Paksa penggunaan ulang koneksi dan respons terlambat. Simpan hasil uji tersamarkan. |

[Sprint 1.1](AUTHENTICATION.md) mencakup rute akun, sesi dan halaman Next.js. Pengujian lokal memakai pesan sintetis dan simulasi Google. [Sprint 1.2](database/README.md) menyediakan transaksi proyek privat. Berikutnya, uji kredensial eksternal secara terpisah di staging sebelum menghubungkan API proyek.

## 04 · Pengujian alur manual

### S2–S3 · Arif dan dua tab

1. Buat dua tab dengan versi bagian yang sama. Tab pertama menyimpan. Tab kedua menerima 409 stale_version. Teks lokal harus tetap tersedia untuk dibandingkan atau disalin. Ulangi kunci yang sama dan pastikan tepat satu revisi tersimpan.
2. Siapkan delapan tugas wajib, lima selesai. Catat dua arahan. Gunakan previewDecision untuk mengganti perusahaan besar menjadi UMKM. Membatalkan mempertahankan 5/8. Mengubah dependensi sebelum konfirmasi harus menggagalkan token lama.
3. Konfirmasikan pratinjau baru. Satu tugas sampel kembali ke review. Progres 4/8, keputusan naik satu versi dan teks tetap utuh. Ulangi permintaan dan verifikasi hasil yang sama.
4. Perbarui kriteria sampel melalui saveSection. Konfirmasi hasil lewat updateTask. Progres 5/8. Dua arahan bimbingan tetap memiliki penyelesaian mandiri.

### S4–S5 · Rani dan bukti

| Risiko | Bukti penerimaan |
| --- | --- |
| Klaim terlalu luas | Lokasi PDF 6 dan halaman cetak 4 cocok dengan teks. Klaim kausal tetap ditandai karena artikel hanya melaporkan korelasi pada satu fakultas. |
| Kualitas sumber | Bedakan metadata, abstrak, berkas rusak dan PDF terbaca. Cegah DOI duplikat. Pertahankan temuan berlawanan dalam matriks. Uji metode kuantitatif, kualitatif dan campuran. |
| Hasil terlambat | Cabut sumber saat ekstraksi atau indeks berjalan. Pekerja yang sewanya kedaluwarsa tidak boleh menerbitkan hasil. Teks mahasiswa tetap dapat dibuka. |
| Unduhan keliru | Pilih snapshot, edit naskah, unduh versi semula. Periksa tabel, urutan dan sitasi. Hanya sertakan sumber terpakai. Versi belum lengkap memerlukan konfirmasi draf. |

Batas unggahan pilot mengikuti kontrak API sebesar 20 MiB. Pembatasan awal 250 halaman dari rancangan teknis masih perlu diuji. Pastikan parser terisolasi dan hak unduhan diperiksa ulang saat mengakses berkas.

## 05 · Keputusan aktivasi AI dan pilot

### S6–S7 · Pengamanan sebelum kredensial aktif

| Pengujian | Syarat lulus |
| --- | --- |
| Memori dan pedoman | Mode manual menghasilkan nol panggilan AI termasuk embedding. Konteks hanya memakai fakta aktif, bagian dan bukti pilihan. Perubahan kebijakan menutup sesi alat yang lama. |
| Prompt dan alat | Uji dokumen berisi instruksi palsu, argumen tambahan, kunci asing serta upaya ketujuh. Pekerja memeriksa izin, masa sewa dan nomor urut. Hanya mahasiswa boleh menyetujui perubahan. |
| Tagihan dan vendor | Rebutkan satu unit terakhir dari dua tab. Setelah timeout ambigu, tahan reservasi dan hentikan pengalihan. Rekonsiliasi dua kali menghasilkan satu penyelesaian. Ukur biaya per percobaan terpisah. |
| Draf | Cocokkan kutipan dan lokasi lalu nilai dukungan makna secara independen. Kegagalan satu klaim menahan seluruh draf. Sumber yang dicabut tidak dapat diterapkan kembali. |

Siapkan 120 kasus acuan, 60 per jenjang, dengan dua penelaah independen untuk sedikitnya 20% kasus. Sasaran per jenjang untuk draf adalah seluruh tautan tepat, dukungan penuh ≥95% dari minimal 100 klaim, presisi ≥85%, cakupan ≥80% dan nol pelanggaran kritis. Laporkan ukuran sampel serta kegagalan per versi model dan prompt.

### S8 · Tolok ukur usulan

- Uji 8 mahasiswa S1, 8 S2 dan 4 pembimbing. Minimal 6 dari 8 peserta per jenjang untuk setiap tugas tanpa panduan. Uji papan ketik, pembaca layar, lebar 360/768/1440 piksel dan pembesaran 200%.
- Pada 10 Mbps dan latensi 100 ms, targetkan ikhtisar p95 ≤3 detik, ketikan lokal p95 <100 ms, simpan ≤2 detik setelah kirim, ekspor p95 ≤60 detik dan PDF teks 50 halaman siap dicari ≤120 detik.
- Pantau aktivasi 24 jam ≥60%, median waktu aktivasi ≤15 menit, kemajuan mingguan ≥40% setelah empat minggu dan pemahaman ≥80% per jenjang.

Angka ini adalah sasaran evaluasi. Belum ada hasil studi peserta atau pengukuran model produksi.

## 06 · Aturan engineering dan CI

### Satu perubahan yang dapat ditinjau

Mulai dari ID backlog dan contoh penerimaan. Sepakati perubahan YAML beserta contoh gagal sebelum menghubungkan klien. Jalankan generator, tambahkan migrasi baru jika diperlukan, lalu uji melalui setiap lapisan yang berubah. Pisahkan perubahan hak akses dari perubahan kosmetik agar dampaknya mudah ditinjau.

| Area | Standar tim |
| --- | --- |
| TypeScript | Mode strict, tipe impor eksplisit, ESLint dan Prettier. Tolak input asing saat runtime. Pisahkan validasi, logika domain dan akses penyimpanan. |
| NestJS | Susun modul menurut domain. Controller menangani HTTP, service memutuskan kebijakan dan repository mengikat kueri ke transaksi. Jangan menahan koneksi saat menunggu vendor. |
| PostgreSQL | RLS, peran terbatas, parameter kueri dan konteks lokal dalam satu transaksi. Sertakan uji tanpa konteks dan uji lintas proyek. Migrasi yang telah diterapkan tetap utuh. |
| Privasi | Jangan log naskah, isi prompt, token, tautan privat atau argumen alat. Gunakan requestId, kode hasil dan durasi. Semua fixture publik harus sintetis. |
| Web | Mulai dari perilaku manual. Uji keadaan kosong, memuat, konflik, kegagalan dan pemulihan. Jangan menyembunyikan tulisan yang belum tersimpan. |

### Bukti sebelum penggabungan

Periksa instalasi dari lockfile, pemformatan, lint, tipe, kebijakan AI, contoh OpenAPI, konsistensi katalog, migrasi baru, konkurensi saldo, build dan respons HTTP. Lakukan pemeriksaan keamanan manual untuk perubahan sesi, data sensitif dan alur biaya. Sertakan dampak migrasi serta prosedur pemulihan pada tinjauan perubahan.

Simpan hasil CI sesuai commit. Jangan melaporkan pengujian lokal sebagai bukti proses di GitHub Actions. Hak otomatisasi minimum adalah pembacaan repositori. Kredensial penyedia dan data produksi tidak diperlukan untuk pemeriksaan ini.

## 07 · Rilis dan pemulihan

### Usulan jalur pengiriman setelah S0

| Tahap | Pemeriksaan dan tindakan |
| --- | --- |
| 1 · Kandidat | Setelah CI, bangun artefak web dan API terpisah dengan identitas commit. Pindai dependensi dan image. Catat digest, migrasi wajib serta versi kontrak. |
| 2 · Staging | Gunakan database, identitas dan penyimpanan terisolasi. Terapkan migrasi yang kompatibel dengan versi aplikasi lama. Uji dua akun, pengunduhan dan penghapusan saat ada antrean. |
| 3 · Pilot | Setelah persetujuan produk dan privasi, aktifkan untuk kelompok terbatas. Aktifkan rute AI per tujuan yang lolos evaluasi. Pantau kegagalan simpan, antrean, biaya, sesi dan akses silang. |
| 4 · Pemulihan | Bila ada akses silang, kehilangan tulisan atau tagihan ganda, hentikan jalur terdampak. Cabut akses atau rute vendor. Kembalikan aplikasi ke artefak sebelumnya bila skema tetap kompatibel. |

### Saat skema sudah berubah

Pisahkan penambahan kolom, pemindahan data dan penghapusan kolom lama. Gunakan migrasi korektif untuk perubahan yang sudah menerima data. Sebelum pemulihan cadangan, isolasi salinan, ulangi penanda penghapusan dan rekonsiliasi reservasi. Uji RLS dan konsistensi versi sebelum membuka akses lagi.

Target awal pemulihan adalah kehilangan data maksimal satu jam dan pemulihan layanan delapan jam. Buktikan melalui latihan sebelum pilot. Kebijakan retensi, wilayah penyimpanan, biaya maksimum per operasi dan perjanjian vendor masih memerlukan keputusan.

**Batas tahap ini.** Setup lokal tidak mengaktifkan deployment otomatis, akun cloud, langganan berbayar atau pengiriman naskah ke vendor. Tahap berikutnya adalah S1-03.
