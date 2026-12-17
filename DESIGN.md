---
name: Risetku
description: "Usulan UI/UX 0.1 untuk Research Workspace, ruang kerja skripsi dan tesis"
colors:
  primary: "#07805A"
  primary-text: "#087954"
  active: "#E1F7ED"
  surface: "#FFFFFF"
  canvas: "#F7F9FA"
  text: "#1E303B"
  secondary-text: "#596C7C"
  line: "#E2E9EB"
  mentor: "#493679"
  mentor-surface: "#F1EEFF"
  warning: "#7B5218"
  warning-surface: "#FFF5E2"
  focus: "#388EE8"
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: "38px"
    fontWeight: 800
  heading:
    fontFamily: Plus Jakarta Sans
    fontSize: "21px"
    fontWeight: 800
  body:
    fontFamily: Nunito Sans
    fontSize: "15px"
    fontWeight: 600
  manuscript:
    fontFamily: Georgia
    fontSize: "19px"
    lineHeight: 1.85
rounded:
  button: "12px"
  card: "21px"
  banner: "25px"
spacing:
  compact: "8px"
  control: "12px"
  group: "16px"
  section: "24px"
---

# Risetku · Panduan desain UI/UX

**Draf v0.1 untuk tinjauan.** Risetku dan Pingo adalah nama kerja. Masukan awal pengguna adalah pengalaman pendidikan yang menyenangkan seperti Duolingo. Warna hijau, bentuk ilustrasi dan tipografi di sini merupakan usulan desain. Lihat [prototipe](prototype/index.html) dan [peta interaksi](docs/user-flow-ia.md).

## Pengalaman yang dituju

Mahasiswa membuka proyek, tahu apa yang perlu dikerjakan, lalu dapat menjelaskan alasan di balik setiap perubahan. Gunakan ilustrasi pada saat orientasi. Pindahkan perhatian ke keputusan, bukti dan kalimat saat menulis. Angka progres menunjukkan pekerjaan yang dikonfirmasi. Penilaian akademik tetap membutuhkan pemeriksaan terpisah.

| Momen | Tampilan | Aturan interaksi |
| --- | --- | --- |
| Memulai sesi | Bentang alam mint, Pingo, satu tombol utama | Sebut jumlah tugas selesai beserta penyebutnya. Buka tugas pertama yang belum selesai pada demo. |
| Memilih tahap | Ikon bergambar dan garis penghubung | Tanda centang untuk selesai, warna dan teks untuk tahap aktif. Semua tahap tetap bisa dibuka. |
| Memeriksa sumber | Judul, lokasi, teks asli, batas klaim | Bedakan bahan yang bisa dibaca dari entri metadata. Tautkan setelah pengguna memilih. |
| Menulis | Bidang putih, teks serif dan panel bukti | Tampilkan versi serta status simpan dekat judul. Jaga akses ke sumber tanpa menutup tulisan. |
| Merevisi | Bandingkan keputusan lama dan baru | Beri pratinjau progres dan tugas yang perlu ditinjau. Membatalkan tidak mengubah keputusan. |
| Meminta bantuan | Panel ungu dengan simbol kilau | Awali dari pertanyaan. Perlihatkan bahwa respons contoh disimulasikan. Mode awal manual. |
| Membawa proposal | Pilihan versi dan cuplikan isi | Beri label draf dan jelaskan cakupan sebelum membuat berkas. |

## Identitas

Tanda buku dengan dua daun mewakili bacaan dan pertumbuhan. Pertahankan proporsi ikon 36 × 36 dan jarak 8 piksel ke teks merek. Gunakan logo berwarna di atas putih. Ikon berwarna menunjukkan tujuan navigasi. Ikon garis Lucide menunjukkan aksi seperti tambah, tutup dan unduh.

Pingo adalah penguin bertopi wisuda yang membaca di jalur perbukitan. Tempatkan di sisi kanan ilustrasi. Lindungi area kiri untuk judul, progres dan tombol. Gunakan karakter sebagai pendamping. Hindari ekspresi kecewa saat progres turun, hukuman karena jeda, perlombaan jumlah kata dan klaim kelulusan.

## Hierarki dan tata letak

- Layar lebar memakai rel navigasi 240 piksel, tinggi bilah atas 79 piksel, area konten maksimum 1470 piksel dan kisi dua kolom dengan celah 22 piksel. Sisi kiri lebih lebar untuk tugas utama.
- Pada lebar hingga 1160 piksel, rel menyusut menjadi 212 piksel. Hingga 980 piksel, menu muncul dari samping. Hingga 760 piksel, jadikan satu kolom dengan tepi 15 piksel dan tombol yang dapat dijangkau tanpa gerakan kursor.
- Gunakan judul sapaan 32–42 piksel pada desktop dan 25–29 piksel di layar kecil. Teks bantu berukuran 12–14 piksel. Dokumen akademik menggunakan Georgia dengan cadangan serif sistem.
- Pertahankan teks gelap di permukaan terang. Gunakan mint untuk progres, ungu untuk bantuan dan kuning lembut untuk pemeriksaan. Setiap status perlu kata atau simbol yang dapat dikenali tanpa warna.
- Tombol utama hijau dengan dasar lebih gelap setinggi 3 piksel. Saat ditekan, geser tombol ke bawah. Tindakan sekunder berlatar putih dengan batas tipis. Letakkan aksi destruktif di belakang konfirmasi terpisah.

## Bahasa, akses dan pemulihan

Gunakan “kamu” di navigasi dan arahan. Pertahankan gaya ilmiah dalam naskah. Pilih “Satu tugas perlu ditinjau” ketika populasi berubah. Beri tahu apa yang tetap aman dan sediakan tautan ke bagian terkait. Bedakan “Belum tersimpan”, “Tersimpan lokal” dan “Sesi sementara”.

Target kontras teks biasa 4,5 banding 1. Gunakan fokus papan ketik yang terlihat, label tombol ikon, dialog dengan judul dan dukungan Escape. Periksa pembesaran 200%, perangkat sentuh dan pembaca layar sebelum pilot. Pengujian otomatis navigasi awal belum mencakup seluruh kriteria aksesibilitas.

## Batas penggunaan

Prototipe ini memakai dua skenario sintetis. Pengaturan, versi dan teks hanya berada di peramban. Simulasi mentor, pratinjau dampak dan pemeriksaan klaim menggunakan contoh tetap. Tautan bukti merupakan relasi latihan pada satu bagian. Jangan masukkan naskah sensitif. Uji ulang izin proyek, versi serentak, pemulihan, ketepatan bukti dan kebijakan kampus saat layanan produksi tersedia.

## Referensi pendekatan

- [Eksplorasi visual Duolingo](https://blog.duolingo.com/core-tabs-redesign/) untuk warna lembut dan pengelompokan tugas.
- [Brilliant](https://brilliant.org/) untuk pertanyaan penuntun.
- [Notion Docs](https://www.notion.com/id/product/docs) untuk ruang menulis.
- [Khan Academy Wonder Blocks](https://khan.github.io/wonder-blocks/) untuk peran warna dan status.
- Lihat lisensi [font dan dependensi lokal](prototype/assets/). Ilustrasi Pingo, bentang alam, avatar dan ikon navigasi dibuat khusus untuk usulan ini.
