# Research Workspace

**User Flow & Information Architecture v0.1** · Draf desain untuk S1 dan S2

Bagaimana mahasiswa memulai penelitian, menemukan bukti dan menuntaskan revisi tanpa kehilangan konteks pekerjaan sebelumnya?

> Uji pertama dimulai dari dua momen penting. Rani perlu membedakan hubungan dari sebab-akibat. Arif harus mengganti populasi tanpa menghapus studi pembanding yang masih relevan.

### Panduan tinjauan

| Bagian | Isi | Keputusan yang perlu diuji |
| --- | --- | --- |
| 01–03 | Struktur navigasi dan inventaris layar | Apakah mahasiswa menemukan profil, revisi dan ekspor tanpa petunjuk? |
| 04–05 | Akses, titik masuk dan progres | Apakah pengguna baru bisa menyimpan satu keputusan dan tugas berikutnya? |
| 06–08 | Bukti, penulisan dan perubahan populasi | Apakah alasan perubahan dapat ditelusuri dan dibatalkan sebelum berlaku? |
| 09–10 | Seminar, ekspor dan kondisi antarmuka | Bisakah mahasiswa mengambil versi yang tepat ketika ada masalah? |
| 11–12 | Wireframe dan uji tugas | Bagian mana yang perlu diubah sebelum desain visual? |

**Acuan** · PRD Platform Riset Akademik v0.1 dan [Product Blueprint v0.1](product-blueprint.md). Kode layar dan alamat merupakan usulan desain. P0 adalah pilot terbatas. P1 melengkapi R1 sebelum rilis umum. Bagian yang tidak berlabel P1 dirancang untuk P0, kecuali halaman publik yang bersifat usulan pendukung.

**Berkas pendamping** · Buka [wireframe interaktif](wireframe.html) di peramban setelah diunduh. Contoh memakai data sintetis lokal. Sejumlah tindakan hanya disimulasikan. Cakupan dan batasnya dijelaskan di bagian 11.

## 01 · Peta informasi

![Hierarki publik, akun dan proyek aktif](flows/struktur.svg)

### Tujuh tujuan, satu proyek aktif

| Tujuan utama | Hal yang dicari mahasiswa | Lokasi di dalamnya |
| --- | --- | --- |
| Beranda | Apa yang perlu saya kerjakan sekarang? | Ringkasan, peta kerja, profil dan keputusan |
| Eksplorasi | Topik mana yang layak? | Kendala, pilihan topik, kelayakan |
| Pustaka | Di mana bukti untuk tulisan saya? | Koleksi, pembaca sumber, matriks |
| Rancangan | Bagaimana menjawab pertanyaan ini? | Pemetaan, metode, kontribusi |
| Naskah | Apa yang sudah saya tulis? | Editor, sitasi, perbandingan versi |
| Tinjauan | Apa yang perlu diperbaiki? | Temuan, catatan bimbingan, dampak |
| Seminar | Apa yang siap saya bawa? | Kesiapan, ekspor, latihan P1 |

**Keputusan desain.** Beranda akun dan ikhtisar proyek menjadi satu layar. Peta kerja dan profil menjadi tab Beranda. Klik nama proyek untuk berpindah proyek, membuat proyek baru atau membuka pengelolaan semua proyek. Revisi berada di Tinjauan. Ekspor tersedia dari Seminar dan pintasan Naskah. Pengaturan proyek diakses dari nama proyek. Menu akun tetap terpisah dari pengaturan proyek.

Aktivitas menampung hasil pekerjaan yang tertunda. Usulan notifikasi lintas proyek ditunda untuk mengurangi risiko memperlihatkan isi proyek lain. Mentor dapat ditutup dan selalu menunjukkan cakupan aktif.

## 02 · Inventaris layar dan akses

Alamat di bawah adalah rute tampilan yang diusulkan. **P** mewakili awalan <code>/proyek/{id}</code>. Setiap objek turunan harus dapat ditelusuri ke pemilik dan proyek aktif. Tab dan dialog boleh memiliki tautan sendiri untuk mendukung navigasi kembali.

| Kode dan layar | Alamat | Aksi utama dan tujuan |
| --- | --- | --- |
| U01 · Publik | / | Masuk ke U03 atau buat akun di U02. Pengguna yang sudah masuk dapat menuju A01. |
| U02 · Daftar | /daftar | Masukkan surel dan kata sandi. Verifikasi lewat tautan lalu masuk di U03. |
| U03 · Masuk | /masuk | Buka A01 atau lanjutkan tautan internal yang masih diizinkan. |
| U04 · Pemulihan | /pulihkan | Minta tautan, ganti kata sandi, lalu masuk ulang di U03. |
| A01 · Beranda | /beranda | Tampilkan I01 untuk proyek terakhir. Jika daftar aktif dan arsip kosong, buka A03 otomatis sekali per akun. Jika ada jawaban tersimpan, tawarkan **Lanjutkan**, **Mulai ulang** atau **Nanti saja**. Setelah ditunda, buka A03 lewat **Lanjutkan persiapan** atau **Buat proyek** jika belum ada jawaban. |
| A02 · Proyek saya | Panel samping Workspace | Cari proyek di tab Aktif atau Arsip, buka I01 atau pulihkan proyek. |
| A03 · Buat proyek | Modal di Beranda, Proyek saya atau pemilih proyek | Untuk proyek pertama di Beranda kosong, pilih titik awal lalu jenjang dan nama kerja opsional. Masuk langsung ke bagian pilihan. Proyek tambahan dan pintasan langsung memakai formulir lengkap lalu A04. |
| A04 · Persiapan | P/mulai | Pilih titik awal dari ide, topik, sumber atau draf. Pilih Atur nanti untuk membuka Beranda. |
| A05 · Akun | /akun | Kelola akses, ambil data pribadi, keluar atau hapus akun dengan autentikasi ulang. |
| I01 · Beranda proyek | P | Tautan langsung ke Beranda untuk proyek tertentu. Lihat progres dan buka tugas prioritas. |
| I02 · Peta kerja | P/tugas | Periksa prasyarat, tenggat dan hasil. Tautkan tugas ke bagian terkait. |
| I03 · Profil | P/profil | Periksa asal, status dan riwayat keputusan. Perubahan aktif menuju T03. |
| E01 · Eksplorasi | P/eksplorasi | Bandingkan topik, lanjut ke I03 atau cari literatur di P01. |

**Pemilihan proyek.** Saat masuk tanpa tautan khusus, buka proyek terakhir yang masih aktif untuk akun itu di peramban ini. Jika pilihan tidak tersedia, buka proyek aktif yang paling baru dibuat. Tautan langsung tetap merujuk pada proyek yang dipilih di tab tersebut.

**Pengelolaan proyek.** Pilih nama proyek lalu **Kelola semua proyek**, atau pilih **Proyek saya** dari menu akun. Panel mempertahankan halaman kerja di belakangnya. Tutup dengan tombol tutup atau Escape untuk melanjutkan pekerjaan. Tautan lama `/proyek`, termasuk pencarian dan `?arsip=1`, membuka panel di Beranda. Ketujuh menu utama tetap tampil, termasuk ketika pengguna belum memiliki proyek aktif. Dalam keadaan ini, memilih bagian riset menawarkan pembuatan atau pemulihan proyek.

**Modal pembuatan.** Tombol Batal, tombol tutup dan Escape mengembalikan pengguna ke halaman sebelumnya tanpa menghapus isian halaman itu. Saat penyimpanan berlangsung, formulir terkunci. Tautan lama `/proyek/baru` membuka modal di Beranda dan tetap mengenali `?jalur=draft`.

**Keadaan kosong.** Beranda pertama menawarkan “Buat proyek” dan “Saya sudah punya draf”. Pilihan kedua mengisi titik masuk A04 dengan jalur draf. Jika persiapan ditunda, proyek tersimpan menawarkan “Lanjutkan persiapan”.

## 03 · Inventaris ruang kerja

| Kode dan layar | Alamat | Aksi utama dan tujuan |
| --- | --- | --- |
| P01 · Koleksi | P/pustaka | Cari, tambah DOI, masukkan manual atau unggah PDF. Buka P02 atau P03. |
| P02 · Pembaca | P/sumber/{s} | Periksa halaman, pilih potongan dan kembali ke klaim semula di N01 atau ke P03. |
| P03 · Matriks | P/matriks | Bandingkan studi dan bukti yang berlawanan. Buka kontribusi di R01. |
| R01 · Rancangan | P/rancangan | Hubungkan pertanyaan dengan tujuan, data, pengumpulan dan analisis. Buka N01. |
| N01 · Editor | P/naskah/{bagian} | Tulis, kutip, buka P02, N02 atau T01. Pintasan ekspor menuju S02. |
| N02 · Versi | P/versi/{versi} | Bandingkan versi, buat salinan atau pulihkan sebagai versi baru. Kembali ke N01. |
| T01 · Temuan | P/tinjauan | Buka lokasi terkait, tandai tidak relevan dengan alasan atau periksa ulang. |
| T02 · Bimbingan | P/revisi | Simpan arahan, pecah tugas, buka T03 dan konfirmasi hasil per tugas. Riwayat rinci P1. |
| T03 · Dampak | P/dampak | Bandingkan nilai dan dampak. Kembali ke pemicu bila batal. Setelah konfirmasi, buka I02 atau T02. |
| S01 · Kesiapan | P/seminar | Periksa pemetaan dan temuan. Pilih versi untuk S02 atau S03. |
| S02 · Ekspor | P/ekspor | Unduh DOCX. PDF dan laporan AI terpisah tersedia pada P1. |
| S03 · Latihan P1 | P/latihan | Jawab, refleksikan dan setujui tugas belajar ke I02. |
| X01 · Mentor | Panel konteks | Pilih lingkup dan tinjau usulan. Tutup untuk kembali ke layar asal. |
| X02 · Aktivitas | P/aktivitas | Tinjau status, batalkan atau buka hasil pada versi asal. |
| X03 · Pengaturan | P/pengaturan | Kelola detail dan arsip proyek. Periksa paket serta kuota. |

**Kontrak kembali.** Simpan identitas bagian, versi, seleksi dan posisi baca sebelum berpindah panel. Jika versi berubah, arahkan ke perbandingan. Tautan tanpa hak akses mengarah ke A02 dengan pesan umum tanpa judul proyek.

## 04 · Akses dan tiga jalur masuk

**F01 · Akun.** U01 → U02 → verifikasi → U03 → A01. Jika lupa kata sandi, U04 memberi pesan yang sama untuk semua surel. Tautan sekali pakai berlaku 30 menit. Jika kedaluwarsa, tawarkan permintaan baru. Setelah berhasil, akhiri sesi lama.

![Pilihan awal dari ide, sumber atau draf](flows/mulai.svg)

**F02 · Persiapan.** A03 menerima nama kerja tanpa judul final. Konteks riset dapat diisi sebagian atau dilewati. Tampilkan judul, topik, rumusan masalah dan tujuan terlebih dahulu. Detail mencakup latar belakang, ruang lingkup, metode, sumber data dan kontribusi. Profil penelitian memperbarui data yang sama dengan Eksplorasi dan Rancangan. A04 menawarkan empat titik awal bila pengguna belum memilih di A03. Pengguna yang memilih ekstraksi AI meninjau dan menyetujui teks sebelum mengirimnya.

- **Ide atau topik.** Bedakan “Belum tahu” dan topik yang sudah ada. Keduanya masuk E01. Pengguna bertopik dapat langsung memeriksa kelayakan tanpa membuat alternatif baru.
- **Sumber.** Bawa DOI, PDF atau entri manual ke P01. Simpan pertanyaan eksplorasi jika bukti belum cukup. Sumber boleh disimpan tanpa keputusan.
- **Draf.** Pilih PDF berteks, DOCX atau TXT di A03 atau saat memilih jalur draf di A04. Isian manual dipertahankan. Periksa usulan bertanda Dari draf, koreksi atau kosongkan, lalu setujui sebelum menyimpan. Teks lengkap dapat disertakan sebagai Draf awal di N01 atau dikecualikan. Jika berkas tak terbaca, pilih berkas lain atau lanjutkan dengan menempel per bagian di N01. Di A03 untuk proyek pertama, **Ya, bantu aku!** membuka pratinjau teks dan model. **Buat proyek dan ekstrak** menyimpan proyek dasar. Setelah izin dikonfirmasi, [ekstraksi AI opsional](context-extraction.md) menawarkan kutipan dari teks pilihan. Persetujuan pengiriman dan persetujuan pengisian profil dilakukan terpisah.

Jika tidak ada topik layak, tawarkan mempersempit objek atau membuat tugas verifikasi akses. Tunda tanpa mengisi keputusan fiktif. Tampilkan kemajuan yang benar saat proyek dibuka kembali.

## 05 · Dari ide ke rencana yang dapat diuji

### F03 · Rani memilih arah penelitian

| Langkah | Tindakan mahasiswa | Respons dan kondisi alternatif |
| --- | --- | --- |
| E01 | Catat minat perpustakaan digital, akses satu fakultas dan waktu. | Bandingkan maksimal tiga pilihan. Jelaskan kebutuhan data lintas kampus yang belum terpenuhi. |
| I03 | Pilih studi lokal dan tulis alasan. | Simpan akses satu fakultas setelah konfirmasi. Jika ditunda, keputusan tetap kosong. |
| I02 | Simpan tugas “Petakan pertanyaan penelitian”. | Tampilkan prioritas, alasan dan hingga dua alternatif. Pengguna boleh mengubah urutan. |
| R01 | Hubungkan pertanyaan, tujuan, data, pengumpulan dan analisis. | Tandai sel belum terisi dan buka lokasi yang tepat. Satu metode dapat melayani beberapa pertanyaan. |
| I01 | Buka kembali proyek. | Tampilkan alasan keputusan aktif dan tugas berikut tanpa mengulang wawancara awal. |

### Variasi rancangan

Kuantitatif menampilkan konstruk dan pengukuran. Kualitatif menampilkan konteks, partisipan dan strategi analisis. Campuran meminta titik integrasi. Sediakan susunan manual untuk metode lain. S2 mendapat panduan membandingkan studi dan menjelaskan kontribusi. S1 dapat membuka panduan yang sama.

### F04 · Perubahan status tugas

**Belum dimulai → Dikerjakan → Selesai** memerlukan hasil dan persetujuan mahasiswa. Jika ada prasyarat yang belum selesai, beri status **Terhambat** dan tautkan penyebabnya. Tolak lingkaran prasyarat. Prioritaskan tugas yang membuka hambatan revisi, lalu tugas wajib siap dikerjakan dengan tenggat terdekat.

**Selesai → Perlu ditinjau → Selesai** berlaku ketika keputusan atau bukti terkait berubah. Minta pemeriksaan dan konfirmasi hasil baru. Tugas tanpa hubungan tetap selesai.

> Hitung hanya tugas wajib yang masih berlaku. Tugas ditunda tetap dihitung. Keluarkan tugas opsional, arsip dan pembatalan. Jika penyebut nol, tampilkan “Belum ada rencana”. Persentase menunjukkan progres kerja, terpisah dari mutu proposal.

## 06 · Pustaka dan bukti

### F05 · Memeriksa satu klaim

![Jalur dari klaim menuju pembaca dan kembali](flows/bukti.svg)

**Contoh latihan.** Naskah Rani menyatakan kemudahan penggunaan menyebabkan kenaikan niat pakai seluruh mahasiswa Indonesia. Bukti latihan hanya menunjukkan korelasi pada sampel satu fakultas. Tampilkan perbedaan jenis hubungan dan cakupan. Rani dapat membatasi kalimat sendiri atau mencari bukti lain. Sitasi tidak otomatis berarti dukungan penuh.

### F06 · Menangani sumber

| Kejadian | Respons dan langkah berikutnya |
| --- | --- |
| Tidak ada hasil atau penyedia gagal | Bedakan kedua pesan. Ubah kueri untuk hasil kosong. Saat layanan gagal, pertahankan kueri dan tawarkan coba lagi atau entri manual. |
| DOI sudah ada | Buka rekaman lama. Judul dan tahun serupa hanya memicu peringatan. Penggabungan menjaga catatan serta tautan. |
| PDF pindaian atau rusak | Jelaskan alasan. Izinkan metadata manual atau penggantian berkas. Abstrak hanya mendukung isi yang tampak. |
| Bukti bertentangan | Simpan relasinya di P03. Tampilkan konteks, metode, sampel, temuan dan batas pencarian. Hindari klaim kebaruan mutlak. |
| Hapus sumber | Tampilkan pemakaian, lalu minta konfirmasi. Pertahankan teks naskah, tandai klaim, putus akses bukti dan keluarkan dari konteks AI. |

P02 menyimpan identitas sumber, versi, halaman PDF, halaman cetak dan kutipan asli. Terjemahan diberi label terpisah. Saat kembali ke N01, fokus jatuh pada klaim yang memicu kunjungan.

## 07 · Menulis dengan kendali penuh

### F07 · Editor dan versi

N01 → ketik → **Belum tersimpan** → dua detik tanpa ketikan → kirim versi dasar → **Tersimpan** sesudah konfirmasi server. Susunan bagian, tabel dan sitasi ikut berpindah ketika struktur diubah. Perlihatkan pratinjau sebelum mengganti struktur wajib.

| Gangguan | Yang dipertahankan | Pilihan pengguna |
| --- | --- | --- |
| Jaringan putus | Teks lokal dan versi dasar | Salin tulisan atau coba lagi setelah tersambung. |
| Dua tab menyunting bagian sama | Versi server dan perubahan lokal | Bandingkan di N02, buat salinan atau muat ulang setelah meninjau dampaknya. |
| Pulihkan versi lama | Riwayat versi setelahnya | Konfirmasi versi baru. Bukti yang dihapus tetap tidak tersedia. |
| AI gagal | Editor, pustaka tersimpan dan ekspor | Lanjut manual atau ulangi dari X02 tanpa tagihan ganda. |

### F08 · Mentor dan bentuk persetujuan

1. **X03 menentukan batas.** Manual tidak mengirim konten ke AI. Tinjauan mengizinkan pertanyaan dan kritik. Draf berbasis sumber menambah kerangka dan satu subbagian berbukti. Periksa aturan di server sebelum mengirim dan sebelum menerapkan.
2. **X01 menampilkan cakupan.** Nama proyek, seleksi, bagian dan sumber pilihan harus terlihat. Dua sumber yang dipilih tidak boleh diperluas diam-diam. Jelaskan tujuan, data dan retensi sebelum aktivasi.
3. **Periksa usulan.** Bandingkan teks lama dan usulan beserta sumber. Tanpa teks bukti, tawarkan kerangka sesuai izin atau minta sumber. Pisahkan perbaikan bahasa dari perubahan angka, makna dan batas klaim.
4. **Terima, ubah atau tolak.** Terima satu perubahan pada versi yang masih berlaku. Menolak atau menutup mempertahankan teks lama. Perubahan keputusan melewati T03. Usulan usang membutuhkan perbandingan ulang.

> Perubahan ke manual membatalkan antrean yang belum dikirim dan menutup penerapan hasil lama. Permintaan yang sudah diproses diberi penjelasan. Hapus percakapan tanpa menghapus keputusan yang telah disimpan terpisah.

## 08 · Revisi setelah bimbingan

### F09 · Arif mengubah populasi

T02 menyimpan catatan asli. Arif menyetujui dua tugas terpisah, yaitu mengganti populasi dan menjelaskan alasan survei. Delapan tugas awal sudah mencakup kedua arahan. Lima selesai, termasuk tugas kriteria sampel. Dua arahan tadi masih terbuka.

![Pratinjau, batal, konflik dan konfirmasi perubahan populasi](flows/dampak.svg)

**Apa yang berubah?** T03 memperlihatkan perusahaan besar → UMKM. Tugas sampel yang semula selesai perlu diperiksa. Instrumen dan batas klaim masih dikerjakan. Kutipan studi perusahaan besar dapat tetap relevan sebagai pembanding. Pertahankan naskah sampai Arif menyuntingnya sendiri.

**Mengapa 63% → 50% → 63%?** Konfirmasi keputusan membuka kembali tepat satu tugas dari lima yang selesai. Setelah Arif menyimpan dan mengonfirmasi kriteria baru, tugas itu selesai kembali. Kedua arahan bimbingan memerlukan penyelesaian tersendiri. P1 membedakan selesai menurut mahasiswa dari konfirmasi dosen yang dicatat manual.

T01 menunjukkan lokasi dan alasan. Temuan yang sudah usang disisihkan. Untuk menolak temuan, minta alasan dan sediakan pemeriksaan ulang. Simpan perubahan keputusan, riwayat dan penandaan tugas dalam satu transaksi.

## 09 · Kesiapan, seminar dan akses data

### F10 · Dari versi proposal ke unduhan

**N01 → S02** membuka pintasan ekspor. **S01 → pilih versi → S02** membuka tujuan yang sama. Tampilkan versi dan waktu simpan, bagian kosong, bukti putus dan temuan. Setiap peringatan mengarah ke lokasi perbaikan. Saat kembali, tetap tampilkan versi pilihan dan beri tahu bila ada versi baru.

| Keadaan | Aksi dan hasil |
| --- | --- |
| P0 · Versi lengkap | Buat DOCX sesuai urutan editor. Pertahankan tabel dan sitasi, sertakan hanya sumber yang dikutip. Keluarkan percakapan, komentar privat dan usulan tertunda. |
| P0 · Belum lengkap | Tampilkan alasan dan “Unduh sebagai draf”. Akses karya tetap tersedia. |
| Berkas diproses | Alihkan pemantauan ke X02. Hasil dibuka oleh pemilik yang sama. Kegagalan mempertahankan pilihan versi dan menawarkan percobaan ulang. |
| P1 · Paket seminar | PDF dapat dicari. Laporan AI terpisah berisi tindakan, bagian, tanggal dan keputusan tanpa isi percakapan. |

### F11 · Latihan P1

S01 → S03 → pilih versi, fokus dan 3–10 pertanyaan → jawab satu per satu → pertanyaan lanjutan → refleksi → setujui tugas belajar di I02. Nilai kejelasan, bukti, logika metode dan batas klaim. Tandai jawaban kosong “Belum dijawab”. Versi baru tidak mengubah dasar latihan yang sedang berjalan.

### F12 · Keluar dari proyek

- **Pindah proyek.** Jika penulisan belum aman, tawarkan tetap di editor, salin atau selesaikan simpan. Bersihkan panel, riwayat privat dan hasil pencarian lama. Respons tertunda masuk X02 proyek asal.
- **Arsip.** X03 → arsipkan → A02. Pulihkan dari filter Arsip.
- **Hapus.** Dari X03 untuk proyek atau A05 untuk akun, tawarkan ekspor data pribadi, jelaskan cakupan, autentikasi ulang dan minta konfirmasi. Batal menjaga data. Setelah konfirmasi, putus akses dan tautan, hentikan pekerjaan terkait dan cegah hasil lama muncul kembali.

## 10 · Kontrak interaksi lintas layar

### Kondisi, pesan dan pemulihan

| Kondisi | Contoh teks antarmuka | Aksi dan fokus berikutnya |
| --- | --- | --- |
| Proyek baru | “Belum ada rencana.” | Buat tugas atau bawa draf. Fokus pada langkah awal. |
| Masukan tidak lengkap | “Pilih jenjang untuk melanjutkan.” | Pertahankan isian lain. Fokus ke kolom pertama yang perlu diperbaiki. |
| Pemrosesan | “Sumber sedang diproses. Anda boleh melanjutkan menulis.” | Tampilkan status awal dalam dua detik. Buka X02 atau batalkan bila tersedia. |
| Koneksi putus | “Perubahan belum tersimpan di server.” | Salin atau coba lagi. Tetap di posisi kursor. |
| Konflik versi | “Bagian ini berubah di tab lain.” | Bandingkan versi. Jangan terapkan usulan lama. |
| Kuota habis | “Bantuan AI belum tersedia.” | Tampilkan sisa dan waktu pemulihan jika ada. Pertahankan jalur manual. |
| Tautan tidak sah | “Proyek tidak dapat diakses.” | Kembali ke A02 tanpa identitas objek privat. |
| Aksi berhasil | “Keputusan tersimpan. Satu tugas perlu ditinjau.” | Umumkan perubahan. Tawarkan tautan ke tugas terkait. |

### Tata letak dan aksesibilitas

**Desktop.** Navigasi proyek di kiri, area kerja di tengah, panel mentor opsional di kanan. Panel pembaca dapat menggantikan mentor tanpa mengubah pilihan sumber. Pertahankan nama proyek dan bagian aktif di dekat tindakan yang mengirim konteks.

**Ponsel.** Satu panel aktif, pemilih menu dan tombol kembali terlihat. Tabel dan PDF menggulir di panelnya sendiri. Kembali dari pembaca mengembalikan pilihan paragraf. Letakkan tindakan utama sesudah isi dengan label yang jelas.

**Uji.** Jalankan dengan papan ketik, pembaca layar dan sentuhan pada 360, 768 dan 1440 piksel serta pembesaran 200%. Fokus terlihat, dialog mengembalikan fokus ke pemicu, status simpan diumumkan dan kontras teks biasa minimal 4,5 banding 1. Hindari interaksi yang hanya bekerja saat kursor diarahkan.

## 11 · Panduan wireframe interaktif

Buka **wireframe.html** secara lokal. Pilih skenario melalui menu “Skenario” untuk mengulang dari keadaan awal. Data latihan disimpan sementara di memori tab. Memuat ulang mengembalikan contoh awal. Hindari memasukkan naskah nyata.

### Urutan layar utama

| Layar | Susunan dan aksi dominan | Hal yang diamati |
| --- | --- | --- |
| A · Mulai | Jenjang dan bahan awal. Pilih jalur. | Apakah pengguna tahu cara membawa sumber atau draf? |
| B · Ikhtisar | Progres, keputusan, tugas prioritas dan alasannya. | Apakah perubahan progres mudah dijelaskan? |
| C · Eksplorasi dan rancangan | Alternatif, akses data, pertanyaan dan metode. | Dapatkah peserta memilih arah yang layak? |
| D · Bukti dan naskah | Klaim, halaman sumber, kutipan dan pengeditan. | Apakah peserta memeriksa dukungan sebelum menyimpan? |
| E · Tinjauan | Catatan asli dan dua tugas terpisah. | Apakah peserta tahu arahan mana yang sedang ditangani? |
| F · Dampak | Perbandingan keputusan, lokasi dan tindakan batal atau konfirmasi. | Bisakah peserta membedakan kutipan pembanding dan sasaran baru? |
| G · Hasil | Editor, konfirmasi tugas dan ringkasan ekspor. | Apakah peserta memeriksa versi sebelum keluar? |

### Dua cara meninjau

**Sebagai peserta**, coba selesaikan tugas di bagian 12 tanpa petunjuk tombol. **Sebagai penelaah**, ulangi jalur batal lalu jalur konfirmasi. Bandingkan teks dan progres sebelum dan sesudah perubahan.

> Wireframe memperagakan navigasi utama, keputusan, penautan bukti, penyuntingan lokal, revisi dan ringkasan versi. Akun, penyimpanan server, pemrosesan berkas, AI, konflik serentak, ekspor berkas nyata dan latihan P1 berada di luar simulasi. Uji alur tersebut melalui spesifikasi sampai implementasi tersedia.

## 12 · Rencana uji dan keterlacakan

### Tugas untuk peserta

1. **Rani, S1.** Anda hanya punya akses ke satu fakultas. Pilih arah yang dapat diteliti, periksa apakah bukti mendukung kalimat naskah dan simpan versi yang dapat Anda pertanggungjawabkan.
2. **Arif, S2.** Pembimbing meminta fokus UMKM. Tunjukkan dampaknya tanpa menyimpan. Ulangi dan terapkan perubahan. Perbaiki kriteria sampel tanpa menghapus studi pembanding. Jelaskan tugas yang masih terbuka.
3. **Kedua jenjang.** Temukan versi yang bisa dibawa ke bimbingan dan jelaskan peringatan yang tersisa. Ulangi pekerjaan tanpa AI. Cari sumber yang hanya memiliki metadata dan jelaskan simpulan yang boleh ditarik.

### Peta ke PRD

| Kelompok alur | Persyaratan | Bukti pengujian yang diharapkan |
| --- | --- | --- |
| F01, F02, F12 | FR-01–06 · U01 | Akses pulih, proyek privat, empat titik awal, ekstraksi opsional. |
| F03, F04, F09 | FR-07–12 · U02 | Riwayat keputusan tetap ada dan hanya tugas terkait dibuka kembali. |
| F03, F05 | FR-13–18 · U03 | Kelayakan dan kontribusi sesuai bukti dan variasi metode. |
| F05, F06 | FR-19–24 · U04 | Bukti menuju lokasi yang tepat dan sumber hilang ditandai. |
| F07, F08 | FR-25–31 · U05 | Konflik dan penolakan tidak menghilangkan teks. |
| F09 | FR-32–36 · U06 | Dua tugas terpisah dan perubahan dapat dibatalkan sebelum berlaku. |
| F10, F11 | FR-37–41 · U07 | Paket mengacu ke versi pilihan tanpa percakapan privat. |
| F08, F12 | FR-42–46 · U08 | Kuota sekali dan respons tetap di proyek asal. |
| Semua alur | NF-01–07 · U09 | Catatan kinerja, pemulihan dan aksesibilitas. |
| F01, F08, F12 | NF-08–13 · U10 | Isolasi, privasi, pencabutan akses dan pembersihan data. |

Usulan target dari PRD adalah 6 dari 8 peserta per jenjang menyelesaikan setiap tugas inti tanpa arahan. Catat keberhasilan, bantuan, waktu, kesalahan dan alasan. Belum ada hasil uji pengguna.
