# API Risetku

**Spesifikasi v0.2** · Kontrak REST untuk Next.js, NestJS dengan Fastify dan pekerja privat

> Mahasiswa bisa menelusuri dampak keputusan sebelum menyetujuinya. Jika dua tab menyunting bagian yang sama, tulisan lokal tetap dapat diselamatkan.

Draf pilot ini menetapkan 75 operasi aplikasi dan dua operasi internal. [Kontrak aplikasi](api/openapi.yaml) dan [kontrak internal](api/internal.yaml) memakai OpenAPI 3.1. [Katalog interaktif](docs/api.html) menampilkan parameter, skema dan contoh sintetis tanpa mengirim permintaan.

| Bagian | Pertanyaan untuk tim |
| --- | --- |
| 01–02 | Bagaimana API mengenali pemilik, menangani galat dan menjaga pengulangan aman? |
| 03–04 | Bagaimana editor, revisi Arif dan bukti Rani terhubung ke basis data? |
| 05–06 | Apa yang boleh dilihat AI, kapan alat diizinkan dan kapan kuota dipotong? |
| 07–08 | Bagaimana file dan data pribadi dikelola, lalu apa yang harus dibuktikan sebelum pilot? |

**Status** · Sprint 1.1 menyediakan [autentikasi Better Auth](AUTHENTICATION.md) dan sesi di NestJS. Operasi bisnis lain masih berupa kontrak. Google dan SMTP memerlukan konfigurasi.

## 01 · Batas layanan dan sesi

API aplikasi berada pada origin yang sama dengan Next.js di `/api/v1`. Hanya jaringan layanan yang menjangkau `/internal/v1`. Jangan meneruskan jalur internal melalui gateway publik. Buat klien TypeScript web dari openapi.yaml saja. Gunakan operationId sebagai nama operasi stabil.

### Dari halaman masuk ke proyek

1. Panggil `GET /auth/config` untuk token CSRF tamu. POST ke `/auth/register` lalu `/auth/verify-email` dan `/auth/login`. Kirim Origin yang tepercaya dan X-CSRF-Token. Jangan ulangi otomatis. Gunakan forgot-password dan reset-password untuk pemulihan.
2. Jika Google aktif, `POST /auth/google` memberi URL otorisasi. Better Auth memeriksa state dan PKCE pada callback tetap `GET /auth/callback/google`. Validasi tanda tangan, nonce, penerbit, penerima, waktu dan status email. Ikat akun pada ID stabil penyedia.
3. Kuki HTTPS `__Host-risetku` memakai HttpOnly, Secure, Path=/ dan SameSite=Lax. `GET /session` memberi profil minimal dan token CSRF sesi. Gunakan token ini, Origin dan Idempotency-Key UUID untuk `POST /logout` atau `POST /logout-all`. Sesi yang dicabut menghasilkan 401.

### Otorisasi per permintaan

Tentukan akun dan tenant dari sesi. Pastikan seluruh ID pada jalur dan isi termasuk proyek tersebut. Dalam transaksi, tetapkan konteks RLS lokal dan gunakan peran runtime tanpa BYPASSRLS. Periksa juga referensi bersarang, termasuk setiap sumber, keputusan dan bagian. Kembalikan 404 seragam untuk objek privat yang tak terjangkau.

**Batas kebijakan.** Proyek baru memakai manual. PUT policy mengirim setelan proyek lengkap dan versi kebijakan dasar. Tanpa pedoman yang dapat diverifikasi, pertahankan manual. Ambil izin paling ketat dari kebijakan institusi, pedoman terkonfirmasi dan mode proyek. Naikkan policyVersion dalam transaksi saat izin berubah. Paket hanya dapat membatasi fitur lebih lanjut.

Semua respons privat memakai Cache-Control no-store. Catat requestId, operationId, kode hasil, ukuran, durasi serta ID tersamar. Samarkan pula parameter pencarian, token, kuki, alamat unduhan dan isi akademik pada log proxy.

## 02 · Kontrak HTTP dan pemulihan

Gunakan JSON UTF-8, UUID dan waktu RFC 3339 dalam UTC. Tolak properti tak dikenal, teks wajib yang hanya berisi spasi, format tidak valid dan isi JSON lebih dari 1 MiB. Batas PDF terpisah. Field opsional yang tidak ada dihilangkan. Untuk daftar, limit awal 25 dan maksimum 100. Urutkan berdasarkan kunci stabil dengan ID pemecah seri. Ikat cursor opak ke pemilik, proyek, filter dan urutan. Tanpa nextCursor berarti halaman terakhir.

### Pengulangan yang aman

Untuk mutasi bisnis, buat UUID baru per maksud. Untuk percobaan ulang yang identik, kirim Idempotency-Key semula. Setelah pemeriksaan akses, kunci catatan berdasarkan aktor, tenant, proyek jika ada, operasi dan kunci. Hitung sidik dari jalur konkret, parameter bermakna dan isi kanonis atau hash berkas. Kunci sama dengan masukan berbeda menghasilkan 409 request_conflict.

Simpan referensi hasil bersama transaksi bisnis. Permintaan identik yang bersaing menunggu transaksi pertama atau mendapat 409 in_progress. Setelah sukses kembalikan status dan identitas hasil yang sama, tanpa mengeksekusi ulang. Periksa izin lagi sebelum menampilkan data. Jika akses dicabut, tolak pengulangan. Token kedaluwarsa membutuhkan pratinjau dan kunci baru. Usulan awal retensi catatan HTTP 24 jam. Pertahankan keunikan transaksi versi dan kuota setelah periode itu.

| Respons | Perilaku klien |
| --- | --- |
| 200, 201, 204 | Baca hasil, objek baru atau akhiri tanpa membaca JSON pada 204. |
| 202 | Pekerjaan diterima. Poll dengan ID pada respons. Penghapusan mengembalikan 202 kosong setelah pencabutan akses. |
| 400, 413, 415, 422 | Perbaiki format, ukuran, media atau field. Simpan isian lain. |
| 401, 403, 404 | Masuk ulang, jelaskan batas izin atau tampilkan objek tidak tersedia. |
| 409 | Baca kode. Untuk stale_version, bandingkan dengan versi terbaru. Jangan mengulang penulisan buta. |
| 429, 503 | Patuhi Retry-After dalam detik. Batasi pengulangan dengan jeda meningkat dan variasi acak. |

**Galat.** application/problem+json mengikuti RFC 9457. Gunakan status dan code untuk logika, title untuk pesan aman. Sertakan requestId untuk dukungan. currentVersion, field dan resetAt hanya muncul bila relevan dan aman.

## 03 · Revisi Arif dan konflik editor

Semua jalur proyek diawali `/api/v1/projects/{projectId}`. Sebelum pengujian, siapkan proyek S2 dengan delapan tugas wajib, lima selesai. Tugas kriteria sampel bergantung pada keputusan populasi versi 2. Dua tugas arahan pembimbing sudah termasuk dalam delapan tugas.

| Urutan operasi | Yang dilihat mahasiswa |
| --- | --- |
| createNote, listTasks | Arahan asli tersimpan. Hubungkan tugas melalui noteIds dan dasar keputusan melalui decisions. |
| previewDecision | POST /decisions/preview mengirim decisionId, baseVersion 2, nilai UMKM dan alasan. Bandingkan nilai lama, bagian, tugas serta 5/8 → 4/8. |
| Batal | Buang token. Naskah, progres dan keputusan tetap. |
| confirmDecision | POST /decisions/confirm hanya membawa previewToken. Keputusan menjadi versi 3. Satu tugas masuk review. Progres 50%. |
| saveSection | PATCH /sections/{sectionId} mengirim baseVersion bagian dan content. Nomor versi bagian terpisah dari versi keputusan. |
| updateTask | Konfirmasi hasil dan dasar populasi versi 3. Jika prasyarat terpenuhi, progres kembali ke 5/8 atau 63%. |

### Dua perlindungan berbeda

**Dampak.** Ikat token acak lima menit ke aktor, tujuan, proyek, nilai, alasan, versi serta sidik dependensi. Simpan hash token. Kunci keputusan, hubungan dan tugas terkait secara konsisten. Hitung ulang dampak sebelum memanggil revise_decision. Perubahan dependensi, penggunaan ulang dengan kunci berbeda atau kedaluwarsa menghasilkan 409 preview_stale. Tulis hasil, konsumsi token dan perbarui tugas dalam satu transaksi.

**Tulisan.** Setelah dua detik tanpa ketikan, kirim isi lengkap satu bagian ke save_section. Gunakan kunci sebagai request_id. Bila dua tab mulai dari versi 2, satu mendapat versi 3 dan lainnya 409. Pertahankan teks lokal, tawarkan bandingkan, salin atau muat ulang. Hanya respons yang sesuai perubahan terbaru boleh mematikan indikator belum tersimpan. Pemulihan selalu membuat versi baru.

Progres hanya menghitung tugas wajib selain cancelled dan archived. Jika penyebut nol, hilangkan percent dan tampilkan “Belum ada rencana”.

## 04 · Bukti Rani dan pustaka

Rani memeriksa klaim sebab-akibat dengan artikel yang hanya melaporkan korelasi pada satu fakultas. Ia tetap bisa menyelesaikan seluruh langkah berikut dengan AI dinonaktifkan.

### Dari artikel hingga klaim

1. **createSource** menyimpan judul dan penulis, dengan DOI atau abstrak jika tersedia. Normalisasi DOI dan cek duplikat. Server menetapkan status verifikasi. Metadata belum cukup untuk kutipan.
2. **uploadPdf** menerima badan application/pdf maksimum 20 MiB dan baseVersion di query. Pindai di karantina privat. Verifikasi format aktual, batasi memori, waktu, ukuran hasil dan jumlah halaman. Ekstrak tanpa jaringan. Terbitkan versi hanya setelah pemeriksaan dan verifikasi ulang hak pemilik.
3. **getJob** lalu **getResult** memberi versi sumber hasil ekstraksi. **readSourcePdf** membuka versi tersebut. **createEvidence** menyimpan kutipan asli, halaman PDF 6, halaman cetak 4 dan terjemahan opsional. Untuk abstrak, gunakan locator. Verifikasi teks dan lokasi terhadap versi sumber.
4. **createClaim** menghubungkan jangkar unik di bagian tersimpan ke bukti. Status partial meminta tinjauan. Hanya dukungan penuh yang dapat meloloskan draf AI setelah penilaian terpisah. Rani menulis ulang klaim, menyimpan versi baru dan menilai ulang hubungan.
5. **getSourceUsage** menampilkan dampak. Setelah persetujuan, **withdrawSource** memverifikasi ulang token pemakaian, mencabut akses dan menandai klaim. Keluarkan bukti dari konteks, indeks dan cache. Tulisan mahasiswa dipertahankan.

### Kontrak editor awal

Manuscript menyimpan urutan blok paragraf dan tabel, ditambah sitasi berversi. Validasi jumlah kolom, jangkar dan sumber di server. Perlakukan data sebagai teks biasa ketika ditampilkan. Jika jangkar ambigu atau hilang setelah suntingan, minta penautan ulang. Riwayat lama tidak dapat menghidupkan kembali isi yang telah dicabut.

**Batas pilot.** Pencarian koleksi lokal, DOI manual dan PDF tercakup. Katalog jurnal eksternal, penyuntingan bersama dan impor dokumen kaya format membutuhkan kontrak lanjutan.

## 05 · Memori, Prompt Builder dan alat

### Dari preferensi ke pekerjaan

1. **getMemory** menampilkan keputusan terkonfirmasi, asal dan versi untuk topic, question, method, population dan limits. Saran tertunda dan riwayat percakapan tidak masuk. Konflik fakta memerlukan klarifikasi.
2. **previewTemplate** memeriksa gaya, bahasa, petunjuk, alat dan konteks. Hanya variabel bagian, jenjang dan tugas dalam kurung kurawal ganda yang dapat diperluas. Jangan kembalikan instruksi sistem. Pratinjau tanpa vendor atau biaya tetap tunduk pada izin membaca.
3. **createTemplate** dan **versionTemplate** menyimpan konfigurasi privat. Pemulihan menghasilkan versi baru. Simpan konfigurasi terpisah dari naskah. Versi pribadi tidak menggantikan kebijakan server.
4. **startAI** mengikat satu bagian berversi, templat aktif, keputusan pilihan dan maksimal delapan bukti. review@1 menghasilkan pertanyaan. draft@1 memerlukan bukti dan menghasilkan usulan satu bagian. Versi kontrak hasil dipilih server. Tolak setiap referensi di luar izin. Daftar kosong tidak memperluas cakupan.

### Batas pekerja

POST /internal/v1/jobs/{jobId}/tools memerlukan mTLS dan token sewa singkat dengan izin tools:invoke. Periksa audiens, kedaluwarsa, pekerja, pekerjaan dan nomor percobaan. Model hanya mengusulkan nama dan argumen. Pekerja mengisi callId, attempt dan sequence.

| Alat | Batas akses |
| --- | --- |
| read_memory, read_section | Hanya fakta pilihan dan teks yang diizinkan dari bagian itu. |
| find_evidence | Filter berdasarkan sumber dalam pilihan bukti. Tanpa URL bebas. |
| check_alignment | Cari istilah populasi. Hasil perlu ditafsirkan mahasiswa. |
| propose_task, propose_decision | Simpan usulan tertunda. Keputusan harus merujuk kunci aktif dalam pilihan. |

Sebelum setiap panggilan, periksa kembali irisan izin server, proyek, templat dan konteks pekerjaan. Catat maksimal enam upaya unik termasuk penolakan dalam penyimpanan bersama. Urutan dimulai dari satu. Cegah duplikasi callId dengan sidik argumen. Tolak pemakaian ulang berbeda dan sewa lama. Batasi keluaran hingga 6.000 karakter JSON. Perlakukan keluaran alat dan dokumen sebagai data tak tepercaya.

## 06 · Kuota, hasil dan persetujuan

**Penerimaan.** GET /billing/entitlements menampilkan hak dan saldo akun. Server menghitung unit. Periksa periode, versi paket, kebijakan pengiriman serta rute yang layak. Simpan manifest konteks, reserve_ai, pekerjaan dan outbox dalam satu transaksi. Tanpa hak gunakan 403 not_entitled. Ketika saldo habis gunakan 429 quota_exhausted dengan resetAt dan Retry-After. Pertahankan alur manual.

| Status AI | Kuota dan tindakan |
| --- | --- |
| queued, running | reserved. Pantau getJob setelah 2, 4, 8 lalu 15 detik. cancelJob mencatat niat pembatalan. Hentikan jika belum dikirim. |
| unknown | Tetap reserved. Jangan mengirim ulang atau beralih penyedia. Hanya layanan rekonsiliasi boleh memverifikasi status vendor. |
| succeeded | charged sekali untuk hasil valid yang tersedia. getResult memeriksa ulang hak dan versi. |
| stale, failed, cancelled | released sekali setelah hasil akhir pasti. Tahan keluaran terlambat. Pekerjaan berkas selalu memakai usage none. |

POST /internal/v1/jobs/{jobId}/reconcile membutuhkan mandat jobs:reconcile terpisah. Ambil referensi penyedia dari server. Jika status belum jelas, pertahankan unknown. Jika sudah pasti, kunci percobaan, periksa pembatalan, izin, bukti dan konteks. Keluar dari unknown dan jalankan settle_ai secara atomik. Respons internal hanya menyampaikan status dan penggunaan. Proses ini tidak memulai generasi.

### Persetujuan mahasiswa

- **previewProposal** mengikat versi usulan dan muatan persis. Untuk keputusan tampilkan dampak yang sama dengan jalur manual. Token khusus usulan tidak sah di confirmDecision.
- **resolveProposal** dengan accept membutuhkan versi dan token. Kunci seluruh dasar yang relevan. Terapkan satu tugas, keputusan atau versi naskah beserta jejak asal. Konflik atau pencabutan izin menutup penerapan. Untuk reject, kirim versi tanpa token. Menolak tidak menulis naskah atau memotong saldo lagi.
- Validasi keluaran mencakup struktur, kutipan, versi, lokasi dan dukungan makna. Tahan seluruh draf bila satu klaim gagal. Setelah perubahan menjadi manual, blokir hasil AI lama. Hanya pengulangan yang dipastikan aman boleh mencoba rute lain, maksimal tiga percobaan total.

## 07 · Ekspor dan siklus data

### Membawa versi yang benar ke seminar

| Operasi | Jaminan |
| --- | --- |
| createSnapshot | Kunci urutan bagian, judul dan versi tersimpan yang dipilih. Periksa kelengkapan daftar dan kepemilikan. Suntingan berikutnya tidak mengubah snapshot. |
| getReadiness | Perlihatkan bagian kosong, kutipan putus, bukti kurang dan kebutuhan tinjauan. Beri tahu jika versi lebih baru tersedia. |
| startExport | Dengan masalah tersisa, kembalikan 409 draft_required kecuali asDraft bernilai benar. Periksa lagi saat pekerja mulai. |
| getJob, getResult | Hasil docx menunjuk snapshot semula. Jangan pindahkan hasil ke proyek lain ketika pengguna berpindah halaman. |
| downloadDocx | Periksa akses ulang. Pertahankan tabel dan sitasi yang sah. Kecualikan obrolan, catatan privat, usulan dan sumber yang tidak dikutip. |

### Akses, pemulihan dan penghapusan

**Pindah proyek.** Kosongkan hasil pencarian, saran dan konteks lama. Pisahkan cache per akun, proyek, versi dan izin. Hentikan pembaruan layar dari respons terlambat. Polling dapat dilanjutkan di aktivitas proyek asal.

**Arsip.** Hentikan pekerjaan baru, tutup akses pekerja dan selesaikan reservasi tertunda. Proyek tetap dapat dibaca dan dipulihkan. Jika paket berakhir, pertahankan kemampuan mengambil karya sendiri. Pembayaran produksi berada di luar R1. Hak paket memakai data uji.

**Penghapusan.** Tawarkan downloadAccount terlebih dahulu. Untuk unduhan arsip pribadi serta penghapusan proyek atau akun, wajibkan autentikasi ulang dalam lima menit dengan bukti waktu dari server. Tampilkan cakupan sebelum mengirim konfirmasi eksplisit. Putus akses dan tautan dalam transaksi penerimaan. Cabut sesi untuk penghapusan akun. Proses pembersihan wajib mencakup indeks, objek, log yang relevan dan turunan AI. Cegah pemulihan cadangan menghidupkan data terhapus.

Durasi retensi, pengecualian hukum, batas ekspor arsip dan prosedur konfirmasi penghapusan fisik perlu ditetapkan sebelum uji dengan data nyata.

## 08 · Dari kontrak ke layanan

### Urutan implementasi yang disarankan

| Tahap | Pekerjaan dan syarat lulus |
| --- | --- |
| Fondasi | NestJS, Fastify, Better Auth, sesi, CSRF, validasi JSON Schema, proyek, pedoman dan hak uji. Dua akun dengan empat proyek harus terisolasi termasuk setelah penggunaan ulang koneksi. |
| Revisi manual | Hubungkan save_section dan revise_decision. Tambah versi tugas, tautan bagian, token dampak, catatan idempotensi dan kunci dependensi. Uji dua tab, batal 5/8, konfirmasi 4/8, hasil 5/8. |
| Pustaka dan ekspor | Karantina, pemindai, objek privat, pekerja, outbox dan masa sewa. Uji pencabutan sumber saat ekstraksi dan sebelum unduhan. Ulangi pesan tanpa menggandakan hasil. |
| Mentor | Registri prompt, manifest konteks, panggilan alat, usulan berversi dan transaksi persetujuan. Uji mode manual tanpa panggilan AI, dua penyedia dan hasil usang. |
| Kuota dan privasi | Uji dua permintaan untuk satu unit tersisa, unknown lintas periode, rekonsiliasi ganda dan penghapusan saat aktif. Ukur beban dan uji pemulihan. |

### Bukti saat ini

Jalankan `python api/check.py` untuk validasi dua kontrak, contoh JSON, bentuk izin, kasus negatif serta kesesuaian katalog alat dengan TypeScript. Jalankan `python api/build.py` untuk menerbitkan ulang katalog. Instruksi instalasi tersedia di README.

Migrasi 001–005 menyediakan dasar penyimpanan, RLS, versi, saldo, identitas dan transaksi proyek. Endpoint proyek masih berupa kontrak. Tabel serta transaksi tambahan di atas tetap dibutuhkan. Validasi skema tidak menguji otorisasi saat runtime, keberhasilan transaksi atau mutu akademik. Tambahkan pengujian HTTP dengan dua identitas dan PostgreSQL sebelum pilot.

**Batas cakupan.** Pilot awal mencakup bantuan satu bagian. Percakapan persisten, tinjauan lintas bagian, latihan seminar, pengelolaan paket berbayar dan webhook vendor menunggu kontrak tersendiri. Perubahan kompatibel dapat menambah operasi. Perubahan yang mematahkan klien memerlukan jalur versi baru dan masa migrasi.
