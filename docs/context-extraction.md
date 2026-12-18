# Ekstraksi konteks riset dengan AI

## Penggunaan

### Saat menyiapkan proyek pertama

1. Unggah PDF berteks, DOCX atau TXT. Browser langsung membaca struktur draf. Pemeriksaan paket dan kuota berjalan tanpa mengirim dokumen.
2. Jika tersedia, pilih **Ya, bantu aku!** pada tawaran AI atau **Isi sendiri**. Periksa model dan pratinjau teks. Hapus identitas, rahasia dan data mentah responden. Pada dokumen panjang, ganti potongan awal dengan bagian yang relevan.
3. Beri persetujuan lalu pilih **Buat proyek dan ekstrak**. Risetku menyimpan detail proyek serta isian manual terlebih dahulu. Hanya teks di pratinjau yang dikirim ke model. Perubahan teks atau model membatalkan persetujuan sebelumnya.
4. Tinjau kutipan, centang yang sesuai dan pilih **Gunakan pilihan**. Periksa isian bertanda **Kutipan AI**. Pilih apakah teks lengkap akan disimpan sebagai **Draf awal** di Naskah. Setujui penyimpanan lalu pilih **Mulai riset**.
5. Jika AI gagal, tutup dialog dan lengkapi isian sendiri. Proyek yang sudah dibuat tetap ada. **Atur nanti** membuka Beranda proyek. Unggah ulang berkas jika kamu menunda sebelum menyimpan draf.

### Setelah proyek dibuat

Pada persiapan proyek tambahan, pilih **Sudah punya draf**. Di persiapan atau **Profil penelitian**, pilih **Ekstrak konteks dengan AI**. Periksa teks dan model, beri persetujuan lalu pilih **Ekstrak konteks**. Terapkan kutipan yang sesuai dan simpan dengan **Mulai riset** atau **Simpan konteks**. Jika teks belum disimpan di Naskah, tempelkan bagian yang diperlukan di Profil penelitian.

## Konfigurasi NestJS

Jalankan `npm run db:up` untuk migrasi hingga 011. Muat variabel berikut lewat pengelola rahasia atau `.env.api` yang diabaikan Git, kemudian mulai ulang API. Jangan menaruh kunci di Next.js, repositori, tiket atau percakapan. Aktifkan hanya model yang mendukung Chat Completions, keluaran JSON dan batas token di adaptor. Tetapkan model setelah memeriksa ketentuan pemrosesan data dan biaya setiap penyedia.

| Penyedia | Variabel nama model | Variabel rahasia |
| --- | --- | --- |
| OpenAI | `RISETKU_CONTEXT_OPENAI_MODEL` | `RISETKU_CONTEXT_OPENAI_KEY` |
| Gemini | `RISETKU_CONTEXT_GEMINI_MODEL` | `RISETKU_CONTEXT_GEMINI_KEY` |
| Ollama | `RISETKU_CONTEXT_OLLAMA_MODEL` | Jalankan server di `127.0.0.1:11434` pada host API |

Contoh konfigurasi untuk Ollama yang sudah menjalankan model tersebut

```dotenv
RISETKU_CONTEXT_OLLAMA_MODEL=qwen2.5:7b
```

Beberapa penyedia dapat aktif. Setiap permintaan hanya memakai rute yang dipilih dari daftar server. Tidak ada pengalihan otomatis atau percobaan ulang ke vendor lain. Mengosongkan variabel model lalu memulai ulang layanan menonaktifkan rute. Rute yang sudah terdaftar dan dinonaktifkan di `riset.ai_routes` juga ditolak saat klaim.

Akun harus memiliki langganan aktif atau masa percobaan yang sah, periode kuota yang berlaku, fitur `review` dan minimal satu unit tersedia. Konfigurasi model saja tidak memberi hak atas paket. Pengguna menyetujui pengiriman teks ke model terpilih untuk setiap ekstraksi. Server memeriksa sesi, Origin, CSRF, isolasi proyek dan versi ruang kerja.

## Batas dan penyimpanan

- `GET /api/v1/projects/context-extraction` memeriksa opsi akun sebelum proyek pertama dibuat. Operasi ini tidak memakai kuota.
- `GET /api/v1/projects/{projectId}/context-extraction` memberikan pilihan model dan saldo. `POST` menerima kutipan 30–12.000 karakter dengan kunci idempotensi. Dokumen sumber, profil lengkap dan kunci penyedia tidak disertakan dalam pesan pengguna ke model.
- Pemanggilan sinkron dibatasi 25 detik, 1.500 token keluaran, empat percobaan per proyek per menit dan satu permintaan aktif per proyek. Model tidak mendapat alat. Pemeriksaan pola identitas dan rahasia terbatas. Pengguna tetap harus menyamarkan data sensitif sebelum menyetujui.
- Usulan harus berupa kutipan yang ditemukan dalam teks setelah normalisasi spasi. Pencocokan tidak menjamin klasifikasi akademiknya benar. Ringkasan bebas, OCR dan penentuan keputusan otomatis berada di luar cakupan ini.
- Permintaan menyimpan sidik jari, rute, status, dan jumlah token jika ada. Hasil terverifikasi tersimpan di `job_results` untuk pengulangan dengan kunci sama. Teks masukan tidak disalin ke catatan pekerjaan. Penyimpanan draf dan profil mengikuti pilihan pengguna. Kebijakan retensi penyedia tetap berlaku.
- Satu hasil terverifikasi menggunakan satu unit tinjauan, termasuk ketika pengguna menolak seluruh usulan sesudahnya. Hasil tanpa kutipan valid atau yang sudah usang tidak memotong unit. Biaya aktual penyedia terpisah dari kuota. Tetapkan batas pengeluaran di akun penyedia sebelum mengaktifkan akses berbayar.

## Rekonsiliasi operator

Gangguan setelah permintaan mungkin terkirim menghasilkan status `unknown`. Proses API yang mati mendadak bisa meninggalkan status `running`. Reservasi tetap ditahan dan pengiriman berikutnya untuk proyek itu diblokir. Periksa tabel `jobs`, `provider_attempts`, `usage_entries`, serta dasbor penyedia tanpa menyalin isi dokumen. Jangan kirim ulang. Setelah memastikan panggilan berakhir dan tidak ada hasil yang tersampaikan, operator basis data dapat menjalankan perintah berikut untuk satu pekerjaan.

```sh
psql -v project="$PROJECT_ID" -v job="$JOB_ID" -f database/maintenance/release-context-review.sql
```

Skrip menolak pekerjaan yang telah menghasilkan keluaran, pekerjaan dari operasi lain dan permintaan aktif dengan durasi kurang dari lima menit. Pelepasan kuota pengguna tidak membatalkan biaya penyedia.

## Verifikasi

Jalankan `npm run check`, `npm run db:test`, `npm run build` dan `npm run smoke`. Uji panggilan nyata hanya dengan bahan sintetis dan rute yang disetujui. Pastikan perubahan teks mereset persetujuan, hasil yang dipilih muncul di Profil penelitian, permintaan identik hanya dibebankan sekali dan pengguna tetap dapat bekerja tanpa AI saat penyedia mati.
