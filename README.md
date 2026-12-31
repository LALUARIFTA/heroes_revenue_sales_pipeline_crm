# Heroes Revenue & Sales Pipeline CRM

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

Template frontend CRM untuk melihat pipeline penjualan, mengelola deal, dan memantau proyeksi pendapatan. Demo dapat digunakan tanpa akun atau backend.

**[Buka demo interaktif](https://laluarifta.github.io/heroes_revenue_sales_pipeline_crm/)**

![Preview dashboard Heroes CRM: ringkasan pipeline dan tabel deal](docs/images/preview.png)

## Yang bisa dicoba

- Filter, kelompokkan, dan urutkan deal; ubah tahap penjualan atau ekspor tampilan ke CSV.
- Kelola perusahaan, kontak, tugas, dan kotak masuk simulasi.
- Lihat grafik pipeline dan forecast yang diperbarui saat data berubah.

Demo memakai data contoh. Perubahan hanya disimpan di browser (`localStorage`), tidak dikirim ke server, dan tidak dibagikan antar pengguna. Jangan gunakan demo untuk data pelanggan sungguhan.

## Menjalankan di komputer sendiri

Gunakan Node.js 22.12 atau lebih baru. Setelah membuat repositori dari **Use this template** atau mengkloning repositori ini, jalankan:

```bash
npm ci
npm run dev
```

Buka URL lokal yang ditampilkan Vite. Untuk mencoba hasil produksi:

```bash
npm run build
npm run preview
```

## Struktur proyek

```text
frontend/
  index.html          # Kerangka dashboard
  src/
    app.js            # Tampilan dan interaksi CRM
    assets/           # Logo dan avatar
    data/             # Tahap penjualan, tim, dan data contoh
    lib/              # Ikon, penyimpanan, dan utilitas
    styles/           # Tailwind dan gaya dashboard
docs/images/          # Gambar preview untuk README
.github/workflows/    # Build dan publikasi GitHub Pages
```

Untuk menyesuaikan template, ubah data awal di `frontend/src/data/demo.js` dan tema di `tailwind.config.js`. Hasil `npm run build` ada di `dist/` dan dapat dihosting sebagai situs statis, termasuk di subfolder.

## Menerbitkan salinan di GitHub Pages

Di repositori salinan, pilih **Settings → Pages → Source → GitHub Actions**, lalu jalankan workflow **Deploy GitHub Pages** atau push ke `main`. Setelah deploy selesai, gunakan alamat situs dari **Settings → Pages** dan perbarui tautan demo di README.
