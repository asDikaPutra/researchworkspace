# Ekstraksi konteks riset dengan AI

## Penggunaan

1. Pilih **Saya sudah punya draf**, unggah PDF berteks, DOCX atau TXT dan periksa hasil pembacaan peramban. Pertahankan pilihan **Simpan teks di Naskah** jika ingin memakai teks itu pada langkah berikutnya.
2. Konfirmasikan pedoman kampus dan pilih mode Tinjauan atau Draf jika diizinkan. Pilih **Sudah punya draf**. Draf juga bisa dibawa langsung pada langkah ini.
3. Pilih **Ekstrak konteks dengan AI**. Tentukan satu model, periksa pratinjau, hapus identitas, rahasia dan data mentah responden. Untuk dokumen panjang, ganti potongan awal dengan bagian yang relevan. Setujui pengiriman lalu pilih **Ekstrak konteks**.
4. Centang hanya kutipan yang tepat, pilih **Gunakan pilihan** dan koreksi isian. **Mulai riset** menyimpan konteks saat persiapan. Di **Profil penelitian**, gunakan **Simpan konteks**. Menutup modal tanpa memilih tidak mengubah profil.

Jika teks tidak disimpan di Naskah, pengguna dapat menempelkan bagian yang diperlukan di Profil penelitian. Mode manual tetap menyediakan pembacaan berdasarkan struktur dokumen tanpa panggilan model.

## Konfigurasi NestJS

Jalankan `npm run db:up` untuk migrasi 009. Muat variabel berikut lewat pengelola rahasia atau `.env.api` yang diabaikan Git, kemudian mulai ulang API. Jangan menaruh kunci di Next.js, repositori, tiket atau percakapan. Aktifkan hanya model yang mendukung Chat Completions, keluaran JSON dan batas token di adaptor. Tetapkan model setelah memeriksa ketentuan pemrosesan data dan biaya setiap penyedia.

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

Akun harus memiliki langganan aktif atau masa percobaan yang sah, periode kuota yang berlaku, fitur `review` dan minimal satu unit tersedia. Konfigurasi model saja tidak memberi hak atas paket. Proyek wajib memiliki pedoman terkonfirmasi, mode efektif yang mengizinkan tinjauan dan persetujuan untuk teks serta model terpilih. Sesi, Origin, CSRF, isolasi proyek, versi ruang kerja dan versi pedoman diperiksa server.

## Batas dan penyimpanan

- `GET /api/v1/projects/{projectId}/context-extraction` memberikan pilihan model, versi pedoman dan saldo. `POST` menerima kutipan 30–12.000 karakter dengan kunci idempotensi. Dokumen sumber, profil lengkap dan kunci penyedia tidak disertakan dalam pesan pengguna ke model.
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

Jalankan `npm run check`, `npm run db:test`, `npm run build` dan `npm run smoke`. Uji panggilan nyata hanya dengan bahan sintetis dan rute yang disetujui. Pastikan perubahan teks mereset persetujuan, hasil yang dipilih muncul di Profil penelitian, permintaan identik hanya dibebankan sekali dan proyek manual tetap bisa dilanjutkan saat penyedia mati.
