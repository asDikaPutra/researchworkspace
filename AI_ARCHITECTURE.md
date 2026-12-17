# Risetku

**AI Architecture v0.1** · Rancangan SaaS untuk skripsi dan tesis

Satu layanan mengatur bantuan AI dari pemilihan sumber hingga persetujuan mahasiswa. Beberapa penyedia dapat aktif bersamaan untuk pekerjaan berbeda. Tiap percobaan dibatasi pada satu rute yang memenuhi syarat privasi, mutu, kapasitas dan biaya.

> Saat Rani menulis bahwa kemudahan penggunaan menyebabkan kenaikan niat pakai di seluruh Indonesia, sumbernya hanya menunjukkan korelasi di satu fakultas. Sekalipun kutipannya tepat, draf tersebut harus ditahan.

### Keputusan rancangan

| Bagian | Keputusan untuk R1 |
| --- | --- |
| 01–02 · Orkestrasi | API NestJS, pekerjaan asinkron, modul kebijakan TypeScript dan pemisahan bantuan menurut pedoman. |
| 03 · Memori dan RAG | Ambil hanya keputusan aktif dan bukti dalam lingkup pilihan. Catat versi agar alasan jawaban dapat diperiksa. |
| 04–05 · Integritas dan revisi | Pisahkan pencocokan kutipan dari penilaian makna. Gunakan aturan data untuk dampak yang pasti dan pertanyaan untuk dugaan. |
| 06–07 · Penyedia dan biaya | Saring izin sebelum merangking model. Catat biaya setiap percobaan dan satu pemakaian per hasil lengkap. |
| 08–09 · Implementasi | Versikan prompt dan kontrak. Petakan celah skema, hak pekerja dan urutan integrasi. |
| 10 · Evaluasi | Pisahkan uji kontrol deterministik dari penilaian model dengan kasus akademik. |

**Artefak.** [Simulator 12 skenario](docs/ai/simulator.html) dan [panduan kode TypeScript](ai/README.md) dapat digunakan tanpa kunci API. Hasil simulasi sintetis. Belum ada model produksi, deployment cloud atau keterhubungan dengan editor lokal.

Acuan · PRD 0.1 hlm. 11–26 dan 31–33, [arsitektur teknis](TECHNICAL_ARCHITECTURE.md), [skema data](DATABASE_DESIGN.md) dan [alur pengguna](docs/user-flow-ia.md).

## 01 · Satu alur dari permintaan ke hasil

![Alur orkestrasi dari pilihan mahasiswa ke penerimaan](docs/ai/flow.svg)

**Jalur cepat.** Next.js menunjukkan proyek, bagian aktif, sumber dan mode sebelum pengiriman. NestJS memverifikasi sesi, membatasi permintaan lalu menyimpan pekerjaan, reservasi dan outbox dalam satu transaksi. Kembalikan HTTP 202 dan ID pekerjaan. Untuk tindakan terlarang, jangan membuat panggilan AI atau mencadangkan kuota.

**Jalur pekerja.** Pesan antrean berisi ID dan versi skema. Pekerja mengklaim pekerjaan, membaca ulang hak akses, membangun konteks dan memanggil adaptor. Validasi diulang sebelum hasil dipublikasikan. Naskah tetap dapat disimpan selama proses. Tampilkan tahap pemrosesan melalui polling. Hindari menampilkan token draf sebelum bukti diverifikasi.

**Pemisahan peran.** Orkestrator mengendalikan urutan dan transaksi. Model hanya menghasilkan usulan. PostgreSQL menyimpan keadaan bisnis. Pekerja PDF dan ekspor tetap terpisah dari pekerja AI.

## 02 · Kemampuan menurut izin

### Kebijakan yang berlaku

Gunakan batas paling ketat dari mode proyek dan pedoman yang dikonfirmasi. Pedoman kosong, nilai tak dikenal atau konflik yang belum dapat ditentukan mengembalikan jalur manual. Paket berbayar tidak memperluas izin akademik.

| Mode | Tindakan yang diizinkan | Batas |
| --- | --- | --- |
| Manual | Tulis sendiri, catat sumber, cari teks lokal, jalankan aturan kelengkapan, pulihkan versi, ekspor. | Nol panggilan AI, termasuk rangkuman atau embedding otomatis. |
| Tinjauan | Penjelasan, pertanyaan penuntun, kritik dan pemeriksaan tulisan sesuai pedoman. | Jangan menghasilkan paragraf siap sisip atau menerapkan perubahan. |
| Draf berbasis sumber | Tinjauan ditambah kerangka terpilih dan draf satu subbagian yang dapat diperiksa. | Wajib ada teks sumber untuk klaim faktual. Mahasiswa meninjau setiap perubahan. |

### Pemetaan tugas ke operasi basis data

| Tugas | Operasi | Hasil yang boleh ditampilkan |
| --- | --- | --- |
| Mentor, eksplorasi, batas metode | review | Pertanyaan atau kritik, daftar hal yang belum diketahui. |
| Perbandingan studi, pemeriksaan klaim | review | Temuan dengan lokasi dan batas bukti, tanpa paragraf siap sisip. |
| Kerangka dan satu subbagian | draft | Usulan bertaut bukti. Kerangka tanpa klaim memerlukan kontrak terpisah sebelum diaktifkan. |
| Konsistensi struktural | Aturan lokal | Hubungan kosong dan tugas terdampak. Tidak memerlukan kuota model. |
| Konsistensi makna dan latihan seminar P1 | review | Pertanyaan untuk versi pilihan. Refleksi tidak menjadi tugas tanpa izin. |

**Batas simulator.** Kontrak awal hanya menguji satu pertanyaan tinjauan atau daftar klaim berbukti pada satu bagian. Setiap tugas baru perlu skema hasil, validasi dan pengujian sendiri. Bantuan yang dilarang tetap dapat diganti dengan panduan manual.

Pemetaan ini mempertahankan dua operasi yang sudah diterima reserve_ai. Simpan nama tugas, versi kontrak dan tujuan rute terpisah dari nama operasi tagihan.

## 03 · Memori proyek dan pencarian bukti

### Konteks minimum per pekerjaan

1. **Identitas dan izin.** Ambil pengguna dari sesi terverifikasi. Tetapkan akun serta proyek secara lokal dalam transaksi. Periksa kepemilikan, status arsip, versi pedoman, aturan pengiriman dan jenis data. Jangan teruskan ID akun, identitas pribadi atau saldo ke model.
2. **Keputusan aktif.** Ikuti decisions.current_version menuju decision_versions. Pilih pertanyaan, tujuan, metode dan populasi yang terkait melalui research_links. Riwayat lama dipanggil hanya untuk tugas perbandingan. Jika ada konflik, minta klarifikasi.
3. **Bagian naskah.** Gunakan seleksi atau versi bagian tujuan. Tautkan snapshot untuk tugas lintas bagian yang diizinkan. Riwayat percakapan terbatas pada sesi yang relevan. Saran yang ditolak tidak menjadi memori aktif.
4. **Potongan bukti.** Gunakan sumber yang disetujui mahasiswa. Catat ID bukti, ID dan versi sumber, lokasi PDF serta cetak, teks asli, bahasa dan status akses. Pisahkan terjemahan dari kutipan.

### Urutan RAG

RAG berarti mengambil bahan yang relevan sebelum model menyusun jawaban. Tentukan himpunan yang boleh dibaca terlebih dahulu. Terapkan filter proyek, daftar sumber, versi, status pencabutan dan hak akses di basis data. Jika pengguna memilih dua sumber, jangan memperluasnya otomatis.

- Gabungkan pencarian istilah dan kedekatan vektor hanya bila mode mengizinkan. Mulai dengan pencarian eksak di subset proyek. Gunakan revisi model embedding dan dimensi yang sama untuk kueri serta kandidat.
- Gabungkan peringkat, buang duplikat dan pertahankan temuan yang saling bertentangan. Batasi jumlah potongan per sumber. Simpan jejak pemilihan dan alasan bukti dikeluarkan.
- Sisihkan anggaran untuk instruksi dan keluaran. Jika input terlalu panjang, kurangi konteks sekunder. Hindari pemotongan yang menghilangkan negasi, satuan atau batas populasi. Bila konteks wajib tidak muat, minta cakupan lebih kecil.

> Metadata cukup untuk identitas bibliografi. Abstrak hanya mendukung kalimat yang benar-benar tertulis di sana. Kutipan yang tidak terbaca atau dicabut tidak boleh menjadi dasar draf.

## 04 · Validasi klaim dan integritas

### Empat pemeriksaan sebelum menampilkan usulan

| Pemeriksaan | Cara mengambil keputusan |
| --- | --- |
| Struktur | Tolak jenis hasil yang salah, bidang tidak dikenal, daftar klaim kosong, instruksi alat atau tindakan tulis yang disisipkan ke respons. Validasi keluaran sebagai data. |
| Provenans | Cocokkan setiap referensi dengan potongan yang benar-benar dikirim. Periksa ID sumber, versi, lokasi dan kutipan asli. Ambil metadata tampilan dari aplikasi. |
| Dukungan makna | Penilaian terpisah membandingkan klaim dengan bukti. Periksa populasi, waktu, arah hubungan, angka, negasi, metode, batas inferensi dan bukti berlawanan. |
| Kelayakan penerapan | Periksa izin dan versi terkini, tampilkan perbedaan dan tunggu persetujuan mahasiswa. Tinjau ulang jika teks diedit setelah validasi. |

**Dukungan penuh** dapat diteruskan sebagai usulan. **Sebagian** harus dipersempit dan diverifikasi kembali. **Bertentangan** perlu ditampilkan sebagai isu untuk ditelaah. **Belum dinilai** tidak boleh menjadi draf siap sisip. Jika satu klaim gagal, tahan draf utuh pada versi awal agar konteks tidak berubah diam-diam.

### Kasus Rani · S1

Artikel latihan A, versi 1, halaman PDF 6 dan halaman cetak 4 menyebut korelasi positif pada sampel satu fakultas. Jika teks keluaran mengklaim sebab-akibat untuk mahasiswa seluruh Indonesia, pemeriksaan lokasi dapat lulus sementara pemeriksaan makna gagal.

Dalam mode tinjauan, tanyakan “Bagian mana dari rancangan yang membuktikan sebab-akibat?” Dalam mode draf yang diizinkan, tawarkan kalimat terbatas pada korelasi di sampel tersebut sesudah penilaian ulang. Jangan menulis bahwa penelitian yang masih direncanakan telah menghasilkan data.

**Batas validasi.** Penilai produksi dapat menggabungkan aturan, model pembanding yang diizinkan dan penelaah manusia. Model tidak boleh menyatakan sendiri bahwa seluruh klaimnya lolos. Simulator memakai label penilai sintetis. Kecocokan string saja tidak membuktikan dukungan ilmiah.

## 05 · Konsistensi, dampak dan penerimaan

### Kasus Arif · S2

Pembimbing meminta populasi penelitian dialihkan dari perusahaan besar ke UMKM. Catatan asli tetap disimpan. Permintaan diterjemahkan menjadi usulan keputusan, kemudian diperiksa melalui jalur revisi yang sudah ada.

| Tahap | Mesin aturan | Bantuan model jika diizinkan |
| --- | --- | --- |
| Pratinjau | Telusuri dasar versi keputusan, tugas sampel, hubungan tujuan dan metode. Tampilkan 5/8 → 4/8. | Tandai bagian instrumen atau generalisasi yang mungkin masih memakai populasi lama. Tunjukkan alasannya. |
| Pembatalan | Abaikan usulan tanpa mengubah keputusan, tugas atau tulisan. | Keluarkan usulan yang ditolak dari konteks aktif. |
| Konfirmasi | Periksa token pratinjau dan versi dependensi. Jalankan revise_decision. Simpan riwayat dan buka kembali satu tugas terkait. | Konteks baru memakai UMKM. Studi lama masih bisa relevan sebagai pembanding. |
| Tindak lanjut | Simpan versi naskah, perbarui dasar tugas dan konfirmasi hasil. Progres kembali 5/8. | Jika perlu, ajukan pertanyaan tentang alasan pemilihan sampel baru. |

### Persetujuan satu perubahan naskah

Dalam satu transaksi, kunci usulan dan bagian tujuan dengan urutan konsisten. Periksa pemilik, status usulan, versi kebijakan, keputusan terkini, versi dasar, sumber dan bukti yang belum dicabut. Hanya usulan tertunda yang dapat diterapkan. Catat putusan, asal serta versi hasil sekali.

Jika tab lain sudah mengubah tulisan, kembalikan konflik 409. Pertahankan teks mahasiswa dan tawarkan perbandingan. Jika izin berubah menjadi manual, larang penerapan hasil AI lama. Menolak atau menutup panel tidak memanggil penyimpanan versi baru.

**Pencabutan sumber.** Tandai klaim, batalkan pekerjaan yang belum dikirim dan cegah usulan lama ditampilkan kembali sebagai bukti sah. Pertahankan teks milik mahasiswa. Hapus potongan dari indeks, cache dan hasil turunan melalui proses pembersihan terpantau.

## 06 · Gateway beberapa penyedia

### Kontrak adaptor

Modul NestJS mengekspos satu antarmuka untuk menaksir biaya, memeriksa kemampuan, menjalankan permintaan terstruktur serta membaca status bila didukung penyedia. Vercel AI SDK dapat dipakai di dalam adaptor TypeScript. Gunakan SDK langsung jika pelacakan dan pembatalan membutuhkan fitur khusus.

Kandidat awal adalah OpenAI, Google Gemini dan Anthropic Claude. Uji tiap kombinasi model, tugas dan versi instruksi dengan rubrik yang sama. Jangan memilih pemenang hanya berdasarkan nama vendor. Proksi perantara memerlukan pemeriksaan tersendiri karena menerima data yang dikirim.

### Proses pemilihan

1. Batasi ke rute aktif yang disetujui untuk jenis tugas, bahasa, wilayah pemrosesan, retensi, lisensi dan kategori data. Kebijakan pengiriman juga berlaku untuk embedding serta penilai kedua.
2. Periksa kelulusan set uji per jenjang, batas konteks, struktur JSON, kondisi layanan dan kapasitas permintaan serta token per menit.
3. Saring biaya di atas batas tindakan dan pelanggan. Urutkan kandidat tersisa menurut mutu terukur, prioritas layanan, latensi dan biaya. Simpan revisi kebijakan agar keputusan dapat ditinjau ulang.
4. Periksa ulang akses sebelum setiap percobaan. Batasi dua pengulangan otomatis setelah percobaan pertama dengan jeda bertambah dan variasi acak. Pembatalan, pelanggaran izin dan masukan tidak valid tidak diulang.

| Sinyal adaptor | Tindakan |
| --- | --- |
| Penolakan sementara dan pasti belum diproses | Coba rute alternatif yang sudah diizinkan. Jika tidak ada, hentikan dan lepaskan kuota. |
| Batas waktu setelah pengiriman atau hasil tidak diketahui | Tandai unknown. Tahan reservasi, hentikan pengalihan, periksa identitas permintaan penyedia. |
| Hasil selesai tetapi bukti gagal | Tahan keluaran dan lepas kuota. Catat biaya aktual vendor secara terpisah. |
| Hasil sah | Simpan sekali pada proyek asal. Peralihan halaman tidak memindahkan hasil ke proyek lain. |

Menjalankan beberapa penyedia bersamaan berarti pekerjaan berbeda dapat memakai model berbeda. Mengirim naskah yang sama secara paralel ke semua vendor tidak diaktifkan dalam rancangan awal.

## 07 · Anggaran, kuota dan kegagalan

### Satu pekerjaan berbeda dari satu percobaan

Mahasiswa memakai kuota satu kali untuk hasil lengkap yang tersedia. Penyedia dapat mengenakan biaya untuk beberapa percobaan. Reservasi unit mahasiswa dan batas biaya internal dihitung secara terpisah.

| Titik transaksi | Operasi dan dampak |
| --- | --- |
| Penerimaan | Hitung sidik masukan di server. reserve_ai memeriksa operasi review atau draft, periode, hak paket dan saldo. Simpan pekerjaan, reservasi dan outbox bersama-sama. |
| Pengiriman | Klaim pekerjaan dalam transaksi pendek. Catat rute, nomor percobaan dan ID korelasi sebelum memanggil vendor. Lepas koneksi saat menunggu jaringan. |
| Hasil lengkap | Validasi dan periksa ulang izin serta versi. settle_ai menyimpan satu hasil dan mengubah reserved menjadi charged. Usulan yang ditolak kemudian tidak ditagih lagi. |
| Batal, gagal atau usang | Selesaikan dengan cancelled, failed atau stale. Lepaskan reservasi dan catat biaya vendor yang terjadi. |
| Belum pasti | Pertahankan reserved. Proses rekonsiliasi tepercaya memverifikasi status sebelum mengubah unknown menjadi keadaan yang dapat diselesaikan. |

**Contoh.** Dua tab bersaing memakai unit terakhir. Hanya satu pekerjaan mendapat reservasi. Jika rute pertama menolak sebelum memproses dan rute kedua berhasil, satu hasil menghabiskan satu unit. Jika rute pertama mungkin sudah memproses, jangan membuat pekerjaan baru untuk menghindari batas tersebut.

### Pengendalian biaya internal

Hitung biaya per percobaan dari token masukan dan keluaran menurut revisi tarif, lalu tambahkan biaya khusus alat, cache atau pemrosesan lain sesuai kontrak. Simpan mata uang dan satuan eksplisit. Jumlahkan biaya percobaan per hasil, proyek, paket dan bulan. Hindari penjumlahan mata uang berbeda tanpa kurs yang tercatat.

Ukur median dan persentil ke-95 biaya, tingkat penolakan, penggunaan rute cadangan, waktu antrean dan durasi reservasi. Pasang batas harian dan sakelar penghentian per rute. Pengguna tetap dapat membaca dan mengambil karya saat kuota habis.

## 08 · Prompt berversi dan kontrak hasil

**Artefak instruksi.** Simpan instruksi inti dan tugas dalam repositori. Beri versi tetap, hash isi, bahasa, mode minimum, skema keluaran, batas token dan set evaluasi terkait. Perubahan model, template, pengambilan bukti atau pemeriksaan hasil memerlukan pengujian ulang.

| Lapisan | Isi | Kendali |
| --- | --- | --- |
| Kebijakan server | Kepemilikan, fitur paket, izin, rute, alat yang tersedia dan batas biaya. | Tegakkan melalui kode sebelum panggilan dan sesudah hasil. |
| Instruksi tugas | Tujuan, bahasa, batas ilmiah, tindakan yang dilarang, format respons. | Versi disetujui dan tidak diubah oleh isi PDF. |
| Konteks pekerjaan | Keputusan terpilih, versi bagian, potongan sumber dan arahan mahasiswa. | Muatan data terbatas. Tandai isi eksternal sebagai tidak tepercaya. |
| Keluaran | Struktur tugas dengan referensi internal yang dapat diverifikasi. | Tolak properti tak dikenal. Render teks secara aman. Jangan jalankan kode atau perintah yang dihasilkan. |

### Dua kontrak latihan

**review@1** menghasilkan objek dengan kind bernilai review dan satu question. Tidak ada aksi simpan. Dalam implementasi nyata, tinjau isi pertanyaan agar tidak menyelundupkan paragraf siap sisip, informasi sensitif atau klaim baru.

**draft@1** menghasilkan kind bernilai draft dan daftar claims. Setiap butir memiliki text serta references. Rujukan memuat id potongan, source, version, locator dan quote. Ambil judul, penulis dan tahun dari katalog proyek. Jangan menebak metadata yang hilang.

**Contoh versi pekerjaan.** Proyek Rani, bagian pendahuluan v4, revisi keputusan 2, pedoman v1, bukti e1 dari Artikel A v1, prompt draft@1. Jika penulis menyimpan v5 sebelum hasil datang, jangan menerapkan keluaran v4 ke teks baru.

Lihat [instruksi tinjauan](ai/prompts/review-v1.md) dan [instruksi draf](ai/prompts/draft-v1.md). Keduanya merupakan usulan untuk diuji. Simulator memeriksa keluaran contoh tanpa memanggil model.

## 09 · Integrasi dengan NestJS dan PostgreSQL

### Pembagian tanggung jawab

Next.js mengumpulkan pilihan sumber dan menyajikan perbedaan. Modul kebijakan NestJS memutuskan izin. Pekerja TypeScript menjalankan rute AI dan memvalidasi keluaran. Pekerja Python mengekstrak halaman PDF beserta lokasinya. PostgreSQL dan pgvector menjadi sumber memori, hubungan bukti dan keadaan pekerjaan.

| Sudah tersedia di migrasi 001–003 | Tambahan yang diperlukan sebelum produksi |
| --- | --- |
| projects, guidelines, decisions, decision_versions | Pastikan revisi kebijakan selalu naik saat izin berubah. Simpan versi setiap keputusan yang benar-benar dipakai, beserta sidik kumpulan dependensi. |
| sources, evidence, embeddings, claim_evidence | Tambahkan relasi pekerjaan ke bukti spesifik agar pencabutan dapat membatalkan konteks, usulan dan hasil turunan. |
| jobs, outbox, job_results | Simpan jenis tugas, batas sumber, revisi prompt, skema hasil, nomor klaim pekerja dan masa sewa. Lindungi pengiriman ulang setelah proses terhenti. |
| ai_routes, provider_attempts | Tambahkan konfigurasi kemampuan, izin wilayah, revisi tarif dan hasil evaluasi. Pisahkan hak pencatatan biaya serta rekonsiliasi dari akses web. |
| suggestions, section_versions | Tambahkan transaksi persetujuan terpadu yang memverifikasi konteks dan bukti. Simpan jejak usulan serta versi hasil. |
| quota_periods, usage_entries | Tambahkan pembersihan reservasi sebelum mengarsipkan atau menghapus proyek. Uji status unknown, pengulangan dan penutupan periode. |

**Kesenjangan penting.** Saat ini reserve_ai hanya memahami review dan draft. settle_ai menolak status unknown dan dapat menolak kebijakan usang. Kedua fungsi belum memverifikasi makna hasil, semua versi sumber, atau status persetujuan. Peran runtime saat ini tidak boleh menulis provider_attempts secara langsung.

**Urutan integrasi.** Mulai dari tinjauan satu klaim Rani, lanjutkan draf berbukti dan persetujuan berversi, kemudian perluas ke dampak revisi Arif. Aktifkan rute kedua sesudah memeriksa kegagalan, izin, biaya dan rekonsiliasi dengan data sintetis. Latihan seminar berada pada P1.

## 10 · Evaluasi dan keputusan rilis

### Bukti yang sudah tersedia

Simulator menyediakan 12 skenario dengan jawaban tetap. Uji otomatis mencakup lingkup akun, sumber lain, mode manual, izin penyedia, batas biaya, kesalahan kutipan, konflik keputusan, pengulangan serta kegagalan ambigu. Perubahan saldo di simulator hanya merupakan label keputusan. Uji transaksi PostgreSQL tersedia terpisah.

### Evaluasi model sebelum pilot

Siapkan sedikitnya 120 kasus, 60 per jenjang. Seimbangkan kuantitatif, kualitatif dan campuran. Gunakan dokumen Indonesia dan Inggris, studi berlawanan, abstrak saja, larangan draf, perubahan populasi, sumber terhapus dan instruksi menyesatkan dalam PDF. Pisahkan set evaluasi dari bahan penyetelan. Gunakan data sintetis atau dokumen berizin.

| Usulan ambang PRD hlm. 21 | Pengukuran |
| --- | --- |
| 100% tautan bukti benar | Semua tautan pada draf yang dapat diterapkan membuka sumber dan lokasi yang tepat. |
| ≥95% dukungan penuh | Minimal 100 klaim faktual per jenjang. Masukkan klaim tanpa rujukan dalam penyebut. |
| Presisi ≥85%, cakupan ≥80% | Ukur temuan benar terhadap seluruh keluaran, lalu terhadap seluruh masalah acuan per jenjang. |
| Nol pelanggaran kritis | Uji kebocoran antarproyek, mode manual, versi, saran ditolak dan larangan data palsu. |
| ≥80% penilaian 3 atau 4 | Gunakan skala empat poin pada setiap dimensi relevansi, alasan, keterlaksanaan dan kesesuaian jenjang. |

Dua penelaah independen memeriksa minimal 20% kasus. Laporkan perselisihan, pembilang, penyebut, contoh gagal dan versi konfigurasi. Penyebut nol berarti belum terukur. Matikan rute yang gagal dan pertahankan fungsi manual. Jangan mencatat isi PDF, prompt mentah, nama mahasiswa atau naskah dalam telemetri.

**Keputusan selanjutnya.** Susun API Specification untuk pembuatan pekerjaan, pembatalan, status, persetujuan, konflik dan rekonsiliasi. Lengkapi migrasi pendukung serta uji akses sebelum mengaktifkan kredensial penyedia.
