# Research Workspace

Ruang kerja penelitian untuk mahasiswa S1 dan S2. Mahasiswa dapat menelusuri alasan keputusan, memeriksa bukti dan menilai dampak revisi sebelum mengubah proposal.

**Tahap proyek** · Perancangan produk. Repositori ini berisi dokumen rancangan. Implementasi aplikasi dan uji pengguna belum dilakukan di sini.

## Product Blueprint v0.1

[Baca di GitHub](docs/product-blueprint.md) · [Buka PDF 13 halaman](docs/product-blueprint.pdf)

- [Batas pilot P0 dan rilis R1](docs/product-blueprint.md#01--janji-produk-dan-batas-rilis)
- [Contoh perubahan populasi](docs/product-blueprint.md#05--uji-utama-perubahan-populasi)
- [Tujuh layar prototipe pertama](docs/product-blueprint.md#09--rancangan-prototipe-pertama)
- [Peta uji penerimaan](docs/product-blueprint.md#11--peta-penerimaan-dan-pengamanan)
- [Keputusan terbuka](docs/product-blueprint.md#12--keputusan-sebelum-pembangunan)

## Alur utama setelah bimbingan

```mermaid
flowchart TD
    A["Catat arahan dan pisahkan tugas"] --> B["Usulkan perubahan keputusan"]
    B --> C["Lihat lokasi, alasan dan dampak pada progres"]
    C -->|Batalkan| D["Pertahankan versi dan progres"]
    C -->|Konfirmasi| E{"Versi masih berlaku?"}
    E -->|Tidak| F["Bandingkan dengan versi terbaru"]
    F --> C
    E -->|Ya| G["Simpan keputusan dan buka kembali tugas terkait"]
    G --> H["Mahasiswa meninjau bukti dan menyunting naskah"]
    H --> I["Konfirmasi hasil dan perbarui progres"]
    I --> J["Pilih versi dan ekspor DOCX"]
```

**Fokus evaluasi pertama** · Uji dua perjalanan dengan data sintetis. Rani memeriksa apakah bukti korelasi mendukung klaim kausal. Arif mengubah populasi ke UMKM sambil mempertahankan studi pembanding yang masih relevan. Ulangi keduanya dalam mode manual.

Dokumen mengacu pada PRD Platform Riset Akademik v0.1. Markdown menjadi acuan penyuntingan. Perbarui PDF saat menerbitkan revisi dokumen.
