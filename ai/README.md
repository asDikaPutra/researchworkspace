# Simulasi kebijakan AI

Buka [simulator mandiri](../docs/ai/simulator.html) setelah mengunduh HTML. Untuk menguji ulang dari direktori utama, gunakan Node.js 24 dengan dukungan TypeScript bawaan.

~~~bash
node --test ai/policy.test.mjs
node tools/build_ai_demo.mjs
~~~

Perintah kedua membangun kembali satu berkas HTML dari template, policy.ts dan demo.ts. Perintah memakai stripTypeScriptTypes bawaan Node yang dapat memunculkan peringatan eksperimental. Tidak perlu memasang SDK, memasukkan token, atau memanggil penyedia.

- **policy.ts** memeriksa izin, pilihan sumber, rute, jumlah percobaan, versi dan bentuk respons untuk satu pekerjaan simulasi.
- **demo.ts** menyediakan 12 skenario deterministik. Nilai prioritas, biaya relatif, status kelayakan penyedia serta penilaian dukungan adalah masukan contoh.
- **prompts/** memuat usulan instruksi untuk adaptor produksi kelak. Simulator menggunakan keluaran buatan dan tidak menjalankan prompt dengan model.
- **policy.test.mjs** menguji perilaku lokal. Simulasi menerima masukan TypeScript yang sudah dinormalisasi backend. Jangan memakai kode ini sebagai endpoint publik atau otorisasi tunggal.

Satu simulasi mulai dari keadaan baru. Nilai kuota hanya menggambarkan keputusan, tanpa menyimpan reservasi, melakukan pengiriman jaringan atau menerapkan perubahan ke naskah. Percobaan tidak mensimulasikan jeda, antrean atau sinkronisasi terdistribusi. Pencocokan teks sumber bersifat persis. Penilaian makna berasal dari fungsi penilai contoh terpisah sehingga tidak membuktikan kebenaran klaim ilmiah. Lihat [rancangan](../AI_ARCHITECTURE.md) untuk batas produksi.
