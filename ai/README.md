# Studio AI Risetku

Unduh [Prompt Builder](../docs/ai/prompt-builder.html) dan buka secara lokal. Proyek Arif dan Rani memakai contoh terpisah dari aplikasi utama. Gunakan bahan latihan saja. Peramban yang membatasi penyimpanan berkas lokal mungkin hanya menyimpan perubahan selama tab terbuka.

1. Ubah gaya mentor dan arahan. Lihat bagaimana {{jenjang}}, {{bagian}} dan {{tugas}} berubah pada Pratinjau. Simpan versi dan unduh JSON. Arahan yang ditulis sendiri ikut diekspor.
2. Di proyek Arif, pilih **Uji alat** dan jalankan **Usulkan keputusan**. Periksa perubahan populasi ke UMKM. Pilih Setujui, kemudian buka Memori dan Pratinjau. Teks bagian awal tetap menggunakan populasi lama.
3. Coba **Periksa istilah populasi** untuk melihat sinyal pemeriksaan. Coba **Simpan naskah langsung** untuk melihat penolakan. Mode manual memblokir panggilan dan mengosongkan pratinjau AI.
4. Pilih proyek Rani. Periksa bahwa keputusan Arif tidak aktif di proyek Rani. Gunakan tombol penghapusan di bagian bawah untuk mengatur ulang proyek latihan yang sedang dipilih.

Kode kebijakan studio ada pada workspace.ts. Perintah build menggabungkan kode TypeScript dengan antarmuka lokal. Peramban menjalankan simulasi semua peran. Batas otorisasi sesungguhnya harus diterapkan ulang di backend. Tidak ada kredensial, API aktif, eksekusi alat eksternal, atau pembaruan tabel produksi.

## Simulasi kebijakan AI

Buka [simulator mandiri](../docs/ai/simulator.html) setelah mengunduh HTML. Untuk menguji ulang dari direktori utama, gunakan Node.js 24 dengan dukungan TypeScript bawaan.

~~~bash
node --test ai/*.test.mjs
node tools/build_studio.mjs
node tools/build_ai_demo.mjs
~~~

Dua perintah build membentuk studio dan simulator mandiri dari template serta kode kebijakan. Perintah memakai stripTypeScriptTypes bawaan Node yang dapat memunculkan peringatan eksperimental. Tidak perlu memasang SDK, memasukkan token, atau memanggil penyedia.

- **policy.ts** memeriksa izin, pilihan sumber, rute, jumlah percobaan, versi dan bentuk respons untuk satu pekerjaan simulasi.
- **demo.ts** menyediakan 12 skenario deterministik. Nilai prioritas, biaya relatif, status kelayakan penyedia serta penilaian dukungan adalah masukan contoh.
- **prompts/** memuat usulan instruksi untuk adaptor produksi kelak. Simulator menggunakan keluaran buatan dan tidak menjalankan prompt dengan model.
- **policy.test.mjs** menguji perilaku lokal. Simulasi menerima masukan TypeScript yang sudah dinormalisasi backend. Jangan memakai kode ini sebagai endpoint publik atau otorisasi tunggal.

Satu simulasi mulai dari keadaan baru. Nilai kuota hanya menggambarkan keputusan, tanpa menyimpan reservasi, melakukan pengiriman jaringan atau menerapkan perubahan ke naskah. Percobaan tidak mensimulasikan jeda, antrean atau sinkronisasi terdistribusi. Pencocokan teks sumber bersifat persis. Penilaian makna berasal dari fungsi penilai contoh terpisah sehingga tidak membuktikan kebenaran klaim ilmiah. Lihat [rancangan](../AI_ARCHITECTURE.md) untuk batas produksi.
