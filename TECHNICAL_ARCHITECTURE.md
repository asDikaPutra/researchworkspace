# Risetku

**Arsitektur teknis v0.1** · Research Workspace · Usulan untuk tinjauan

SaaS berlangganan untuk skripsi dan tesis, dengan Next.js, API terpisah dan dukungan beberapa penyedia AI dalam satu lingkungan.

> Keputusan utama adalah memisahkan jalur penyimpanan tulisan dari pekerjaan yang lambat atau mahal. Mahasiswa tetap dapat menyunting proposal ketika antrean PDF penuh atau penyedia AI terganggu.

### Keputusan dan batas rancangan

| Status | Keputusan | Konsekuensi |
| --- | --- | --- |
| Arahan pemilik | SaaS berlangganan, anggaran tersedia, Next.js diperbolehkan, beberapa penyedia AI dapat aktif bersamaan. | Rancang isolasi data, hak paket, pengukuran biaya dan batas penyedia sejak awal. |
| Rekomendasi | NestJS dengan Fastify sebagai API mandiri. PostgreSQL sebagai sumber kebenaran. Pekerja terpisah untuk AI, dokumen dan ekspor. | Kapasitas setiap jenis proses dapat bertambah sendiri. |
| Asumsi awal | Satu pelanggan individu memiliki beberapa proyek privat. Satu wilayah dengan beberapa zona ketersediaan. | Keanggotaan institusi dan kolaborasi memerlukan kajian izin tersendiri. |
| Belum ditetapkan | Anggaran nominal, pola lalu lintas, wilayah, vendor, paket, harga dan tanggal peluncuran. | Gunakan pengukuran dan simulasi sebelum membeli kapasitas atau membuka transaksi nyata. |

**Panduan baca** · Bagian 01–02 membahas komponen dan kepemilikan data. Bagian 03–05 menjelaskan transaksi, AI dan langganan. Bagian 06–08 membahas kapasitas, operasi dan urutan implementasi.

Acuan · PRD Platform Riset Akademik 0.1, khususnya hlm. 7 dan 19–26, [Product Blueprint](docs/product-blueprint.md), [User Flow & IA](docs/user-flow-ia.md) dan [DESIGN.md](DESIGN.md). Repositori saat ini memuat prototipe lokal. Arsitektur berikut belum diterapkan atau diuji beban.

## 01 · Topologi layanan

![Topologi web, API, antrean, pekerja dan penyedia](docs/architecture/system.svg)

Alur utama berjalan dari peramban ke penyeimbang beban, lalu ke Next.js atau API. API menyimpan transaksi di PostgreSQL. Penerbit outbox meneruskan pekerjaan ke antrean masing-masing. Pekerja mengambil masukan yang telah diotorisasi dan menulis status melalui modul pekerjaan. Akses ke berkas dibatasi per tugas. Pesan antrean cukup membawa identitas pekerjaan dan versi skema.

### Pilihan implementasi awal

- **Web.** Next.js dan TypeScript menyajikan antarmuka satu domain. Aset publik boleh disimpan CDN. Respons privat memakai kebijakan tanpa cache bersama.
- **API.** NestJS memakai adaptor Fastify untuk HTTP di Node.js LTS dan TypeScript. Jalankan beberapa replika tanpa ketergantungan pada memori lokal. Dokumentasikan REST dengan OpenAPI. Satu proses API dapat menangani seluruh modul bisnis.
- **Infrastruktur acuan.** AWS ALB mengarahkan halaman ke Next.js dan API ke replika ECS Fargate. RDS PostgreSQL Multi-AZ, S3 privat dan SQS Standard menjadi kandidat layanan terkelola. Periksa wilayah, biaya dan dukungan pgvector sebelum pengadaan.

Alternatif awal yang lebih sederhana adalah memakai Route Handlers Next.js untuk seluruh API. Kebutuhan mengatur kapasitas API, antrean dan rilis web secara terpisah membuat layanan NestJS lebih cocok untuk proyek ini. Biayanya berupa satu unit deploy dan kontrak API tambahan.

## 02 · Modul dan batas kepemilikan

**Monolit modular** berarti kode domain berada dalam satu aplikasi dengan aturan dependensi yang jelas. Modul hanya mengubah tabel miliknya. Operasi lintas modul memakai layanan domain dalam transaksi yang sama. Pekerja yang berjalan terpisah berbagi kontrak versi dan identitas pekerjaan.

| Modul | Data dan wewenang | Larangan dan batas |
| --- | --- | --- |
| Identitas dan proyek | Akun, sesi, pemilik, jenjang, struktur, pedoman dan status penghapusan. | Klien tidak menentukan pemilik melalui badan permintaan. |
| Riset | Keputusan berversi, hubungan metode, tugas, progres dan arahan. | Percakapan tidak otomatis menjadi fakta proyek. |
| Naskah | Bagian, riwayat, sitasi, daftar versi untuk ekspor dan persetujuan. | Saran AI tidak menulis langsung ke editor. |
| Pustaka | Sumber, berkas, potongan, lokasi, hak akses dan indeks. | Metadata saja tidak cukup untuk ringkasan temuan. |
| Pekerjaan dan AI | Antrean, konteks, usulan, percobaan penyedia dan evaluasi. | Pekerja tidak mengubah paket atau mengonfirmasi keputusan. |
| Langganan | Pelanggan, kontrak paket, hak fitur, reservasi, konsumsi dan peristiwa pembayaran. | Klien tidak dapat mengaktifkan paket melalui halaman sukses. |

### Batas pelanggan, proyek dan pengguna

Untuk P0, satu ruang pelanggan per akun. Simpan identitas pelanggan dan proyek pada sumber daya privat. Pakai kunci asing gabungan agar sitasi di proyek A tidak dapat merujuk berkas proyek B. Otorisasi selalu memeriksa pemilik dan status proyek, termasuk ketika dua proyek punya pemilik sama.

Gunakan identitas OIDC terkelola dan kuki sesi HttpOnly, Secure, SameSite. Simpan sesi yang bisa dicabut secara terpusat. Lindungi permintaan perubahan dengan pemeriksaan asal dan token CSRF. Terapkan pembatasan baris PostgreSQL (RLS) pada peran aplikasi tanpa hak bypass. Isi konteks transaksi dari sesi terverifikasi dan uji penggunaan ulang koneksi.

> Uji minimal dua akun dan dua proyek per akun. Ulangi untuk pencarian vektor, riwayat, ekspor, respons mentor dan pekerjaan terlambat. Akses terlarang ke proyek mengembalikan 404 tanpa judul atau rincian privat.

## 03 · Konsistensi naskah dan pekerjaan

### Menyimpan tanpa menimpa tulisan

Klien mengirim perubahan setelah dua detik tanpa ketikan. Setiap perubahan membawa ID unik dan versi dasar. API memeriksa hak akses lalu memperbarui baris dengan syarat versi masih sama. Simpan revisi, versi terbaru dan hasil permintaan secara atomik. Hanya respons simpan yang sesuai dengan perubahan terkini boleh menutup indikator “Belum tersimpan”.

| Operasi relatif terhadap proyek | Hasil yang dijanjikan |
| --- | --- |
| PATCH /sections/{id} | 200 dan versi baru. Jika versi berbeda, 409 dan opsi bandingkan, salin atau muat ulang. Pemulihan membuat versi baru. |
| POST /decisions/preview | Hitung dampak tanpa perubahan. Ikat token ke pengguna, proyek, usulan, versi acuan, dependensi dan batas waktu. |
| POST /decisions/confirm | Verifikasi token, kunci data acuan dan periksa ulang versi. Catat riwayat serta perubahan tugas sekali. Tolak token usang dengan 409. |
| POST /suggestions atau /jobs | 202 dan ID pekerjaan setelah pemeriksaan izin dan transaksi penerimaan. Pengguna dapat meninggalkan layar. |
| GET /jobs/{id} | Periksa pemilik. Sajikan status dan hasil yang masih valid. Klien memakai polling dengan jeda bertambah. |

**Contoh Arif.** Perubahan populasi ke UMKM membuka ulang satu dari lima tugas selesai. Dalam transaksi yang sama, progres menjadi 4/8. Teks tetap utuh. Persetujuan ganda mengembalikan hasil pertama. Perubahan keputusan lain di antara pratinjau dan konfirmasi memerlukan pratinjau baru.

### Menjalankan pekerjaan di latar

Simpan pekerjaan dan pesan keluar di tabel outbox dalam satu transaksi. Penerbit mengirim ulang pesan yang belum diakui. Karena pengiriman bisa berulang, pekerja mengklaim pekerjaan secara atomik dengan batas waktu dan nomor percobaan. Hanya pemegang klaim terbaru dapat menerbitkan hasil. Perbarui batas waktu selama pemrosesan.

Gunakan pekerja Node.js untuk AI dan ekspor DOCX serta kontainer Python terisolasi untuk ekstraksi PDF. Pisahkan antrean AI, ekstraksi, indeks dan ekspor. Maksimal dua pengulangan otomatis untuk kegagalan sementara yang pasti aman. Gunakan jeda meningkat dengan variasi acak. Alihkan kegagalan berulang ke antrean gagal. Jangan mengulang permintaan berbayar yang hasilnya belum diketahui sebelum rekonsiliasi.

## 04 · Beberapa penyedia AI sekaligus

**Usulan awal** · Sediakan adaptor untuk OpenAI, Anthropic dan Google Gemini dengan antarmuka internal seragam. Jalankan dua atau lebih penyedia yang telah lolos evaluasi secara bersamaan untuk pekerjaan berbeda. Satu permintaan memakai satu penyedia secara bawaan untuk mengendalikan biaya dan penyebaran data.

### Urutan pemilihan model

1. **Periksa izin.** Validasi pemilik, pedoman, mode bantuan, status proyek, batas paket, versi, sumber terpilih dan izin pemrosesan. Mode manual menutup seluruh jalur AI, termasuk embedding eksternal. Pustaka tetap dapat memakai pencarian teks lokal.
2. **Saring kandidat.** Gunakan daftar model yang lolos untuk tugas, bahasa, kemampuan, wilayah, retensi dan kebijakan penggunaan data. Singkirkan kandidat yang gagal memenuhi ketentuan, meskipun biayanya rendah.
3. **Pilih dan batasi biaya.** Prioritaskan mutu tugas, lalu ketersediaan, latensi dan biaya sesuai batas. Batasi permintaan serta token per menit per model. Simpan versi kebijakan, model dan estimasi biaya.
4. **Kirim konteks minimum.** Ambil keputusan aktif dan bukti pilihan dengan filter proyek sebelum pengambilan hasil. Teks PDF adalah data sumber. Pisahkan dari instruksi. Jangan kirim seluruh naskah untuk kritik satu paragraf.
5. **Validasi keluaran.** Periksa struktur, dukungan klaim, lokasi dan kecocokan kutipan. Tampilkan perbedaan dan batas bukti. Periksa kembali izin dan versi sebelum penerimaan. Usulan usang atau ditolak tidak mengubah naskah.

| Kejadian | Tindakan |
| --- | --- |
| A menangani mentor, B menangani tinjauan | Atur kapasitas dan batas biaya masing-masing. Gangguan A tidak menghentikan B. |
| A menolak sebelum pemrosesan | Alihkan ke B hanya bila B disetujui untuk data dan tugas tersebut. Jika tidak, tawarkan jalur manual. |
| A melewati batas waktu setelah pengiriman | Tahan pengulangan dan pengalihan. Rekonsiliasi lewat ID permintaan penyedia. Pengguna tidak dikenai kuota ganda. |
| Pengguna mencabut izin | Batalkan pekerjaan yang belum dikirim. Blokir penerapan hasil lama. Jelaskan permintaan yang sudah diproses. |

Indeks vektor harus menyimpan identitas model dan dimensi. Saat berganti model embedding, bangun indeks baru dan uji relevansi sebelum peralihan. Jangan membandingkan vektor dari ruang berbeda.

## 05 · SaaS, hak paket dan biaya

**Batas rilis.** Model bisnis berlangganan sudah dipilih. PRD menempatkan pembayaran produksi di luar R1. Bangun hak akses, pengukuran dan simulasi tagihan sejak P0. Gunakan lingkungan uji penyedia pembayaran sampai ada keputusan mengaktifkan transaksi nyata.

### Dari tagihan ke hak akses

| Peristiwa | Aturan server |
| --- | --- |
| Mulai langganan | Buat sesi pembayaran dari ID paket dan harga versi server. Simpan hubungan pelanggan internal dan eksternal. |
| Notifikasi penyedia | Periksa tanda tangan pada badan asli, waktu dan identitas peristiwa. Simpan sekali sebelum memberi respons sukses. Rekonsiliasi peristiwa terlambat dengan status terbaru penyedia. |
| Aktif atau diperpanjang | Tetapkan hak berdasarkan versi paket dan periode. Hindari pengisian ulang kuota ganda untuk periode yang sama. |
| Tagihan tertunda atau dibatalkan | Ikuti masa tenggang dan akhir hak yang tercatat. Saat hak berakhir, hentikan aksi premium baru. Pertahankan akses baca dan pengambilan karya sendiri. |

### Mencegah tagihan ganda

Gunakan kunci unik pelanggan, operasi dan ID permintaan. Tolak pemakaian kunci yang sama dengan masukan berbeda. Dalam satu transaksi, periksa sisa hak periode, sisihkan kuota, buat pekerjaan dan tulis outbox. Kunci baris saldo atau pakai pembaruan bersyarat agar dua tab tidak memakai unit terakhir sekaligus.

- **Sukses.** Simpan satu hasil lengkap dan satu pemakaian final untuk pekerjaan tersebut. Lepaskan sisa reservasi. Persetujuan teks oleh mahasiswa adalah peristiwa berbeda.
- **Gagal atau dibatalkan.** Lepaskan reservasi setelah status final. Rekonsiliasi reservasi terlantar. Biaya vendor yang telanjur timbul masuk catatan internal terpisah.
- **Pengendalian biaya.** Batasi token, ukuran konteks, konkurensi dan biaya harian per pelanggan serta global. Pantau median dan persentil ke-95 biaya per proyek aktif, per hasil dan per penyedia.

> Hasil kontribusi bulanan per pelanggan = pendapatan bersih dikurangi biaya variabel AI, ekstraksi, penyimpanan, transfer, konversi, pembayaran dan dukungan. Uji pemakaian tinggi sebelum menentukan harga dan kuota. Hindari menghitung biaya pembayaran dua kali.

## 06 · Kapasitas dan pembuktian skala

**Skenario uji awal.** Gunakan proyek dengan 100 sumber, 30.000 kata dan 100 tugas. Jalankan minimal 50 sesi bersamaan sesuai PRD. Naikkan bertahap ke 150 lalu 500 sebagai eksperimen sampai sasaran pertama gagal. Catat beban per detik, ukuran masukan dan waktu pikir pengguna.

| Komponen | Sinyal yang diperiksa | Respons ketika mendekati batas |
| --- | --- | --- |
| Web dan API | Latensi p95, CPU, memori, permintaan per replika dan waktu tunggu koneksi | Mulai uji ketahanan dengan dua replika per layanan di dua zona. Tambah replika jika kapasitas basis data masih tersedia. |
| AI | Umur pekerjaan tertua, token per menit, galat 429, biaya dan slot aktif | Batasi konkurensi per pelanggan serta penyedia. Menambah pekerja tidak mengatasi batas model. |
| PDF dan ekspor | Durasi, memori puncak, jumlah antrean dan halaman | Tambah pekerja hanya untuk antrean padat. Batasi ukuran dan waktu proses per berkas. |
| PostgreSQL | Waktu kunci, kueri lambat, I/O dan koneksi tersisa | Optimalkan indeks dan batas pool. Pisahkan pembacaan yang tahan keterlambatan bila perlu. Simpan konfirmasi versi di basis data utama. |

### Contoh kapasitas untuk satu antrean

Jika tiba 12 pekerjaan per menit, rata-rata proses 20 detik dan target penggunaan 70%, diperlukan pembulatan ke atas dari **12 × 20 / (60 × 0,70) = 5,71**, yaitu **6 slot**. Dengan dua slot per pekerja, mulai uji dengan tiga pekerja. Contoh ini mengasumsikan kedatangan stabil. Ukur lonjakan dan batas penyedia secara terpisah.

Gunakan [kalkulator kapasitas dan biaya AI](docs/architecture/capacity.html) untuk mengubah asumsi dan menghitung skenario per rute. Hasil simulasi memerlukan pembuktian lewat uji beban.

**Anggaran koneksi.** Jumlah replika maksimum setiap layanan dikalikan batas pool masing-masing, lalu dijumlahkan, harus di bawah kapasitas koneksi aman setelah cadangan operasional dan ruang untuk deploy. Hindari menahan koneksi selama menunggu AI atau unggahan.

### Target uji awal dari PRD

Pada 10 Mbps dan latensi 100 ms, ikhtisar p95 ≤3 detik, ketikan lokal p95 <100 ms, konfirmasi simpan ≤2 detik setelah kirim, ekspor p95 ≤60 detik, PDF berteks 50 halaman dapat dicari ≤120 detik. Pantau penyimpanan naskah saat antrean PDF sengaja dipadatkan.

## 07 · Privasi dan kelangsungan layanan

### Data penelitian

- Simpan objek privat terenkripsi dan gunakan TLS. Validasi hak ketika membuka sumber, mengunduh, mencari dan memproses hasil. Gunakan gerbang unduhan yang memeriksa izin pada setiap akses. Token maksimal 15 menit dapat dicabut melalui status proyek.
- Unggah ke lokasi karantina terbatas. Periksa format aktual, ukuran, halaman, dan berkas berbahaya. Jalankan pengurai PDF dalam proses terisolasi dengan batas CPU, memori dan waktu. Usulan PRD adalah 25 MB dan 250 halaman. Tandai halaman gagal tanpa mengarang isi.
- Pisahkan jaringan dan kredensial pengembangan, pengujian dan produksi. Gunakan penyimpanan rahasia terkelola, identitas layanan terbatas dan rotasi. Kunci penyedia tidak berada di bundel web.
- Hindari dataset mentah responden dalam R1. Tampilkan kategori data, tujuan dan retensi sebelum aktivasi AI. Jangan gunakan karya untuk pelatihan tanpa persetujuan terpisah.

### Penghapusan dan pemulihan

Sesudah autentikasi ulang dan konfirmasi, tandai proyek terhapus dalam transaksi, putus akses dan batalkan pekerjaan. Sebelum menerbitkan hasil, pekerja memeriksa status dan generasi proyek. Bersihkan objek sementara yang telanjur ditulis. Pertahankan daftar penghapusan tersamar terpisah agar pemulihan cadangan tidak menghidupkan proyek lama.

Sasaran awal PRD adalah pembersihan data aktif, indeks dan salinan sementara dalam 24 jam serta cadangan dalam 30 hari. Verifikasi retensi vendor. Untuk sumber tunggal yang dihapus, pertahankan tulisan mahasiswa dan tandai klaim terkait. Keluarkan potongan sumber dari konteks berikutnya.

### Operasi minimum

Usulan ketersediaan baca dan simpan 99,5% per bulan, kehilangan data maksimum satu jam dan waktu pemulihan delapan jam. Gunakan cadangan dengan pemulihan ke titik waktu. Uji pemulihan sebelum menerima data nyata dan setiap kuartal. Ukur layanan AI terpisah.

> Catat ID tersamar, latensi, biaya, ukuran dan status. Hilangkan isi naskah, prompt, identitas, token dan tautan privat dari log serta jejak galat. Bila ada akses silang atau kehilangan tulisan, hentikan fungsi terdampak, isolasi insiden, pulihkan dan uji ulang.

## 08 · Urutan pembangunan dan keputusan

| Urutan | Hasil implementasi | Syarat melanjutkan |
| --- | --- | --- |
| 1 · Fondasi | Next.js, API NestJS, migrasi PostgreSQL, identitas, proyek, pedoman dan hak paket uji. | Dua akun dan empat proyek terisolasi. Mode manual aktif. Perpindahan proyek bersih. |
| 2 · Satu alur utuh | Edit, simpan, versi, pratinjau perubahan dan konfirmasi tugas. | Dua tab tidak saling menimpa. Pembatalan menjaga 5/8. Konfirmasi membuka tepat satu tugas. |
| 3 · Pemrosesan berkas | Outbox, antrean, penyimpanan, pekerja ekstraksi dan DOCX. | Ulangi pesan dan hentikan pekerja di tengah proses. Tepat satu hasil aktif. Penghapusan tidak memulihkan berkas. |
| 4 · AI dan kuota | Adaptor, evaluasi bukti, reservasi dan metrik per tindakan. | Uji dua penyedia, batas izin, timeout dan konkurensi. Tidak ada pengurangan kuota ganda. |
| 5 · Pilot | Selesaikan P0, uji beban, pemulihan, ketahanan dan sandbox tagihan. | Semua kriteria P0 lulus. Perluasan R1 menunggu P1 dan evaluasi pemilik produk. |

### Kapan memecah layanan lebih jauh?

Pisahkan modul jika pengukuran menunjukkan kebutuhan skala, isolasi kegagalan atau siklus rilis yang tidak dapat dipenuhi oleh replika dan antrean terpisah. Kandidat pertama adalah pencarian vektor jika kuerinya terbukti mengganggu transaksi editor. Pertahankan transaksi keputusan dan tugas bersama selama konsistensi atomik diperlukan.

### Keputusan sebelum masuk produksi

1. **Produk dan bisnis** menentukan harga, kuota, periode, masa tenggang dan kapan pembayaran nyata diaktifkan.
2. **Teknis dan privasi** memeriksa lokasi penyimpanan, syarat vendor, retensi, biaya operasi, dukungan wilayah dan penghapusan.
3. **Akademik dan produk** menyiapkan minimal 120 kasus acuan, 60 per jenjang. Periksa setiap model dan versi kebijakan sesuai ambang PRD hlm. 21 sebelum mengaktifkan tindakan terkait.

Dokumen berikutnya adalah DATABASE_DESIGN.md. Mulai dari hubungan pemilik, proyek, versi bagian, keputusan, dependensi tugas, langganan dan buku penggunaan. Sertakan aturan RLS, keunikan, indeks dan pengujian konkurensi.
