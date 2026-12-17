# Risetku

**Database Design & ERD v0.2** · PostgreSQL 17 dan pgvector · Rancangan untuk tinjauan

Skema awal SaaS individu mendukung satu pelanggan dengan beberapa proyek privat. Tujuan utamanya adalah menjaga pemisahan proyek, mempertahankan alasan revisi dan mencegah penagihan ganda ketika pekerjaan AI diulang.

> Satu pelanggan dapat memiliki dua penelitian. Saldo kuotanya dipakai bersama, sementara keputusan, kutipan, naskah dan percakapan tetap terpisah per proyek.

### Cara membaca

| Bagian | Pertanyaan | Artefak |
| --- | --- | --- |
| 01 | Siapa pemilik proyek dan kuota? | Akun, ruang pelanggan, proyek, paket |
| 02 | Bagaimana revisi mengubah progres? | Keputusan berversi dan dependensi |
| 03 | Dari mana asal suatu klaim? | Naskah, sumber, bukti dan sitasi |
| 04 | Bagaimana AI dan ekspor diproses? | Pekerjaan, konteks, hasil dan biaya |
| 05–06 | Bagaimana data dilindungi saat terjadi persaingan akses? | RLS, transaksi, konflik dan idempotensi |
| 07 | Apa yang sudah diuji? | Hasil pengujian dan batas implementasi |

**Hasil pembacaan katalog** · 38 tabel, 234 kolom, 52 kunci asing dan satu tampilan progres dalam skema riset. Skema authn terpisah. Gambar per bagian menampilkan kunci primer dan relasi antartabel yang dipilih. Panah menuju tabel yang dirujuk. Garis putus-putus menunjukkan pemeriksaan relasi yang bisa ditunda hingga akhir transaksi.

Lihat [ERD lengkap](docs/database/all.svg) untuk semua kolom dan [kamus data](docs/database/dictionary.md) untuk tipe, aturan dan indeks. [Panduan migrasi](database/README.md) memuat urutan eksekusi dan cara mengulang pengujian.

Acuan · [Arsitektur teknis](TECHNICAL_ARCHITECTURE.md), PRD 0.1 hlm. 11–26, [Blueprint](docs/product-blueprint.md) dan [User Flow](docs/user-flow-ia.md). Skema diuji di basis data lokal terpisah. Prototipe HTML masih menggunakan penyimpanan peramban.

## 01 · Pemilik, proyek dan paket

![Kepemilikan, langganan dan saldo](docs/database/ownership.svg)

**Akun.** Setiap akun Better Auth memakai UUID tetap dan memiliki pasangan penerbit dan subjek yang unik. Satu akun memiliki maksimal satu ruang pelanggan individu. Identitas penyedia disimpan terpisah dari data akademik. Sandi dan kunci layanan tidak disimpan pada tabel ini.

**Proyek.** Satu pelanggan dapat memiliki banyak proyek. Riwayat nama kerja, tahap dan pengarsipan memiliki nomor versi tersendiri. Konfirmasi pedoman mencatat aktor, waktu dan batas mode pada versi kebijakan baru. Proyek baru tetap manual.

**Paket.** Langganan terikat ke versi paket tertentu. Periode menyimpan batas unit, reservasi dan penggunaan final. Aturan saldo menjaga ketiganya tetap tidak negatif dan mencegah jumlah reservasi serta pemakaian melebihi batas.

**Peristiwa pembayaran.** Kunci gabungan penyedia dan ID peristiwa menahan duplikat. Tabel ini sengaja terpisah agar notifikasi dapat diterima sebelum pelanggan berhasil dicocokkan. Proses khusus perlu memverifikasi tanda tangan, urutan perubahan, periode tumpang tindih dan hasil rekonsiliasi.

Pembayaran nyata tetap di luar cakupan R1. Pengujian memakai paket sintetis dan satu unit kuota.

## 02 · Memori riset dan tugas

![Hubungan keputusan, tugas dan catatan bimbingan](docs/database/research.svg)

**Keputusan.** Jenis dan kunci butir membedakan nilai tunggal seperti populasi dari daftar pertanyaan. Simpan identitas stabil di decisions, lalu simpan isi, alasan dan asal di decision_versions. Saat menciptakan keputusan pertama, masukkan identitas dan versi 1 dalam transaksi yang sama. Relasi tertunda memastikan versi aktif benar-benar ada saat commit.

**Pemetaan.** research_links menghubungkan dua versi keputusan, misalnya pertanyaan dengan metode. task_decisions mencatat versi yang menjadi dasar tugas. note_tasks memungkinkan arahan asli dipecah atau digabung tanpa menimpa teks awal.

### Contoh Arif

| Peristiwa | Yang berubah | Progres |
| --- | --- | --- |
| Sebelum revisi | Tugas kriteria sampel masih mengacu pada perusahaan besar. | 5/8 · 63% |
| Konfirmasi UMKM | Versi populasi bertambah. Satu tugas terkait berubah menjadi review. Naskah tetap utuh. | 4/8 · 50% |
| Periksa hasil | Perbarui dasar versi tugas, bukti hasil, status dan waktu konfirmasi dalam satu transaksi. | 5/8 · 63% |

Tampilan progress hanya menghitung tugas wajib yang masih berlaku. Proyek tanpa tugas yang memenuhi syarat tidak menghasilkan baris. API menampilkan “Belum ada rencana”. Penambahan prasyarat memakai pemeriksaan rekursif untuk menolak siklus.

## 03 · Bukti, klaim dan naskah

![Kunci dan relasi naskah serta bukti](docs/database/evidence.svg)

**Lokasi dan versi.** Setiap klaim terikat pada satu versi bagian dan penanda teks. Satu klaim dapat mempunyai bukti yang saling bertentangan. Sitasi tetap dapat dicatat meskipun dukungan ilmiah belum dinilai.

**Status independen.** Verifikasi metadata, tingkat akses sumber dan kekuatan dukungan disimpan terpisah. Bukti memerlukan isi serta lokasi. Entri metadata saja ditolak. Nomor halaman PDF dan halaman cetak tidak disamakan. Pemeriksaan arti serta kecocokan kutipan memerlukan layanan akademik.

**Pencabutan.** revoke_source menyamarkan metadata, menandai klaim dan memutus pembacaan potongan, versi sumber serta vektor melalui RLS. Naskah tetap dapat diakses. Berkas fisik, hasil turunan, cache dan cadangan masih memerlukan proses penghapusan terpisah.

## 04 · AI, percakapan dan ekspor

![Pekerjaan, saldo, percobaan penyedia dan ekspor](docs/database/processing.svg)

**Satu pekerjaan, beberapa percobaan.** jobs memiliki kunci permintaan yang unik dalam proyek dan jenis operasi. provider_attempts mencatat setiap percobaan, rute, token dan biaya dengan mata uang eksplisit. usage_entries menyimpan satu siklus reservasi pelanggan per pekerjaan. Biaya vendor tetap bisa timbul walaupun kuota pengguna dilepas.

**Batas penyedia.** ai_routes mencatat penyedia, model, tujuan dan revisi. Rute awal nonaktif. Layanan AI harus memilih hanya rute yang diizinkan oleh pedoman, retensi, wilayah dan evaluasi mutu. Jangan menyalin rahasia API ke basis data atau log. Hasil yang belum pasti perlu rekonsiliasi sebelum pengulangan.

**Pekerjaan keluar.** Reservasi dan pencatatan outbox berada dalam transaksi yang sama. Penerbit akan mengirim identitas pekerjaan ke antrean. Konsumen memeriksa status sebelum menjalankan efek samping. Pengiriman berulang tidak boleh menyebabkan hasil kedua.

**Versi ekspor.** Snapshot menyimpan judul dan daftar bagian beserta urutan serta nomor versi yang dipilih. Gunakan satu transaksi konsisten saat membangun daftar. Perubahan berikutnya tidak mengalihkan ekspor lama ke isi terbaru.

**Kendali mahasiswa.** Percakapan dapat dihapus bersama pesannya tanpa menghapus keputusan atau naskah. Usulan teks membawa versi dasar dan bisa diterima, ditolak atau dinyatakan usang. Pemeriksaan izin, bukti dan versi saat menerima masih menjadi tanggung jawab layanan.

## 05 · Isolasi dan hak akses

### Batas kepercayaan

Server memvalidasi sesi OIDC, memetakan identitas ke akun internal dan memulai transaksi. Setelah itu server menetapkan dua variabel lokal menggunakan parameter terikat. Nilai akun harus berasal dari sesi yang tervalidasi. Peramban tidak memegang kredensial basis data.

| Lingkup | Aturan pada skema |
| --- | --- |
| Akun dan ruang pelanggan | Akun harus aktif. Kepemilikan ruang ditelusuri melalui akun tersebut. |
| Katalog proyek | Metadata proyek milik pengguna dapat terlihat untuk pemilih proyek. Proyek terhapus disembunyikan. |
| Konten privat | RLS meminta ID proyek aktif serta hak kepemilikan. Proyek diarsipkan atau dihapus tidak membuka konten. |
| Relasi dokumen | Kunci asing gabungan membawa ID proyek agar dua objek dari penelitian berbeda tidak bisa ditautkan. |
| Kuota | Saldo milik ruang pelanggan. Kunci asing gabungan menahan penggunaan periode pelanggan lain. |
| Data lintas layanan | Katalog paket dan model dapat dibaca backend. Peristiwa pembayaran terpisah dari akses runtime. |

### Peran PostgreSQL

- **Pemilik migrasi** memasang skema. Pisahkan dari identitas aplikasi. Pemilik tabel dan administrator dapat melewati RLS.
- **riset_runtime** adalah peran grup untuk backend tepercaya. Tidak memiliki izin login mandiri. Perubahan saldo langsung dan penimpaan versi lama tidak diizinkan.
- **riset_tx** adalah pemilik fungsi transaksi terbatas. Peran ini mewarisi akses runtime dan tetap tunduk pada RLS. Gunakan jalur pencarian tetap tanpa skema yang dapat ditulis klien. Jangan berikan ke akun login aplikasi.

> Variabel sesi PostgreSQL dapat diubah oleh klien SQL. Karena itu RLS di sini melindungi dari kesalahan akses melalui backend yang tepercaya. RLS sendiri tidak mengautentikasi pengguna akhir. Selalu gunakan transaksi dan batasi koneksi database pada proses internal.

Sebelum produksi, pisahkan identitas penerbit outbox, pekerja, sinkronisasi pembayaran, penghapusan dan administrasi. Batasi hak setiap proses serta audit penggunaan hak istimewa.

## 06 · Transaksi dan kapasitas

### Operasi yang dapat diulang

| Fungsi SQL | Hasil dan kasus gagal |
| --- | --- |
| create_project, update_project | Kunci permintaan pembuatan atau baris proyek. Tulis riwayat dan hasil dalam transaksi yang sama. Periksa versi sebelum menyimpan. |
| confirm_guideline | Verifikasi konfirmasi eksplisit dan versi kebijakan. Simpan bukti tanpa mengaktifkan AI. |
| save_section | Kunci bagian, bandingkan versi dasar dan buat revisi. Permintaan identik mengembalikan versi pertama. Tolak teks berbeda dengan kunci sama. |
| revise_decision | Kunci keputusan. Tambah riwayat dan buka kembali tugas selesai yang terkait. Klien perlu pratinjau baru ketika versi dasar berubah. |
| reserve_ai | Periksa mode proyek, fitur paket, waktu berlaku dan saldo. Simpan reservasi, pekerjaan dan outbox secara atomik. |
| settle_ai | Kunci pekerjaan serta reservasi. Keberhasilan memerlukan hasil JSON nonkosong dan kebijakan yang masih berlaku. Kegagalan melepaskan reservasi. Hasil yang berbeda pada pengulangan ditolak. |
| revoke_source | Tandai klaim untuk ditinjau dan putus akses sumber tanpa menghapus tulisan mahasiswa. |

**Semantik API.** Petakan konflik versi atau kunci ke HTTP 409. Gunakan pesan umum untuk proyek yang tidak dapat diakses. Kembalikan ID pekerjaan dan status untuk permintaan asinkron. ID permintaan harus dipakai ulang saat mencoba operasi identik. Hitung sidik masukan di server dari konten dan konteks yang sudah dinormalisasi.

**Kapasitas.** Gunakan tingkat isolasi Read Committed untuk alur yang diuji. Pembaruan saldo bersyarat mengunci baris periode, sehingga dua proyek memakai sisa kuota yang sama secara berurutan. Hindari transaksi terbuka saat memanggil penyedia. Jika satu akun menjadi sumber antrean kunci, ukur waktu tunggu sebelum membagi saldo.

**Pencarian.** Gunakan filter proyek, revisi model dan dimensi sebelum pengurutan berdasarkan jarak. Mulai dari pencarian eksak pada subset ini. Ukur jumlah kandidat, latensi dan relevansi sebelum membuat indeks HNSW terpisah untuk dimensi tertentu. Jangan mencampur model dengan ruang vektor berbeda.

Indeks tambahan mencakup katalog proyek, status dan tenggat tugas, dampak keputusan, DOI, bukti per sumber, daftar pekerjaan dan outbox yang belum terkirim. Validasi kebutuhan indeks lain lewat rencana kueri dan data yang menyerupai pilot.

## 07 · Bukti uji dan pekerjaan lanjutan

**Lingkungan lokal** · PostgreSQL 17.12, pgvector 0.8.0, data sintetis dua akun dan empat proyek. Migrasi diuji pada basis data kosong dan dari skema 004 berisi sesi serta proyek sintetis. Uji melakukan transaksi nyata dengan peran runtime dan dua koneksi independen untuk persaingan saldo.

| Kasus | Hasil yang diamati |
| --- | --- |
| Isolasi akun dan proyek | Proyek asing serta konten proyek lain tersembunyi. Tanpa konteks transaksi, katalog kosong. Saldo tidak dapat diubah langsung. |
| Versi proyek | Dua simpan serentak memakai versi yang sama. Satu berhasil dan satu ditolak. Dua pembuatan identik menghasilkan satu proyek. |
| Editor | Pengulangan identik mendapat versi yang sama. Versi dasar lama dan kunci dengan muatan berbeda ditolak. |
| Revisi | Siklus prasyarat ditolak. Perubahan populasi menghasilkan 5/8 → 4/8 → 5/8. Teks tetap sama. |
| Pustaka | DOI duplikat, metadata sebagai bukti, sitasi lintas proyek dan dimensi vektor salah ditolak. |
| AI dan langganan | Mode manual menolak permintaan. Mode tinjauan menolak draf. Permintaan identik menghasilkan satu pesan keluar. Timeout ambigu menahan finalisasi. Perubahan izin memblokir hasil lama. Kegagalan melepas saldo. |
| Perebutan unit terakhir | Dua permintaan berbeda bersamaan menghasilkan satu reservasi berhasil. Pengulangan finalisasi menyimpan tepat satu hasil dan satu pemakaian. |
| Pencabutan | Sumber yang dicabut menandai klaim dan menyembunyikan vektor. Bagian naskah tetap ada. Proyek terhapus tidak membuka bagiannya. |

### Batas kelulusan

Pengujian ini membuktikan kasus integrasi lokal di atas. Belum ada pengujian beban, peninjauan keamanan menyeluruh, integrasi cloud, pengukuran biaya nyata, atau validasi kualitas AI dengan mahasiswa dan pembimbing.

Berikutnya, uji integrasi autentikasi di staging dan hubungkan transaksi proyek ke API. Sebelum pilot, lengkapi siklus penghapusan, audit, pemulihan dan pengujian akses per fungsi.
