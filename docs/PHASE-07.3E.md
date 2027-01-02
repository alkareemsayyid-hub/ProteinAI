# Phase 07.3E · Deployment internal dan pengujian perangkat RC4

Catatan historis RC4. Kandidat aktif dan panduan uji terbaru ada di [Phase 07.3F](PHASE-07.3F.md). Gunakan data uji sintetis selama verifikasi. Rilis publik masih ditahan.

## Uji singkat di Infinix Note 30 dan Windows 11

1. Buka situs saat online di profil browser QA yang kosong. Gunakan Chrome di Android atau Chrome/Edge di Windows. Di **Profil → Data dan privasi → Kesiapan offline**, cek versi `0.3.0-rc.4` dan status service worker. Jika masih RC3, tutup semua tab dan jendela PWA Protein AI lalu buka lagi saat online. Jangan hapus data situs.
2. Di **Coach Sein**, ketik “Berapa air hari ini?” lalu tekan tombol kirim saat keyboard masih terbuka. Periksa apakah jawaban muncul tanpa menggulir manual atau masuk ke Profil. Ulangi di layar lanskap dan jendela pendek di laptop. Cek Tab dan Enter di Windows.
3. Jika opsi instal tersedia, pasang PWA. Dalam profil QA kosong, tambahkan catatan uji air 250 ml. Matikan jaringan, tutup lalu buka aplikasi lagi. Pastikan catatan tetap terlihat dan Riwayat bisa dibuka. Sambungkan kembali jaringan. Jika profil berisi jurnal pribadi, lewati semua uji tulis dan pemulihan.
4. Catat perangkat, versi browser, versi aplikasi, hasil kirim, instalasi dan buka ulang offline. Untuk kegagalan, sertakan langkah singkat dan keadaan layar. Jangan sertakan data jurnal, kata sandi, cookie, berkas cadangan atau rekaman jaringan.

## Hasil verifikasi · 31 Desember 2026

| Pemeriksaan | Hasil |
|---|---|
| Source | [PR #17](https://github.com/alkareemsayyid-hub/ProteinAI/pull/17) di [dfc2436](https://github.com/alkareemsayyid-hub/ProteinAI/commit/dfc243657776cd8afebc7521a6fa99c50ae4ad0c). Seluruh 110 file sesuai dengan snapshot sebelum pembaruan dokumentasi dan alat QA. |
| Build | 29 file, 12.927.996 byte. SHA-256 bundle `745090a47ce2622cebc187213d8b164974cb17eafe5e3ccdcf11c0073a3ae184`. Arsip berisi tepat 29 file yang diverifikasi dan satu manifest hosting. |
| Preview browser | Coach menjawab pertanyaan uji. Halaman Kesiapan offline menunjukkan RC4 dan service worker aktif. |
| Respons live | Pemeriksaan HTTP mengembalikan `0.3.0-rc.4`. Semua 27 aset non-HTML yang disajikan cocok dengan SHA-256 lokal, termasuk `sw.js`, manifest, JavaScript, CSS, ikon, font, dan aset OCR. File konfigurasi `_headers` diperiksa di arsip saja. |
| HTML live | `/index.html` mengembalikan 307 ke `/` di origin yang sama. Halaman utama mengembalikan 200 dan memuat tag asli beserta satu skrip inline tambahan. HTML live berbeda dari HTML build. |

## QA-072-02 saat pengujian RC4

Pada pemeriksaan HTTP, respons halaman utama tidak menyertakan Content-Security-Policy, Referrer-Policy, Permissions-Policy, X-Content-Type-Options atau X-Robots-Tag yang ditetapkan di `_headers`. Halaman utama, `sw.js`, `release.json` dan sampel CSS mengirim `Cache-Control: public, max-age=0, must-revalidate`. Konfigurasi build meminta `no-cache` untuk halaman utama, worker dan metadata, serta cache immutable untuk aset bernama hash. Respons saat diuji lewat browser pada perangkat fisik masih perlu diperiksa.

Periksa respons dari jaringan pada browser penguji, khususnya header dokumen, worker dan metadata saat cache dilewati. Uji pemuatan ulang offline setelah redirect HTML pada PWA yang terpasang. Bandingkan dengan `apps/web/public/_headers`. Perbaiki konfigurasi penyajian dan uji ulang perbedaan yang terkonfirmasi sebelum melanjutkan rilis publik. Jangan mengubah akses atau menghapus penyimpanan browser sebagai langkah pemecahan masalah.

## Lembar uji fisik

Gunakan checkout PR #17 dengan Node 24+. Pada checkout baru, jalankan perintah ini dan cocokkan SHA-256 dengan tabel sebelum mengisi hasil.

```sh
npm ci
npm run rc:prepare
npm run rc:verify
node scripts/candidate.mjs worksheets
```

Perintah terakhir membuat `infinix.json` dan `windows.json` di `private-data/candidates/0.3.0-rc.4/worksheets/` dengan hash kandidat yang sudah diverifikasi. Berkas yang sudah ada dipertahankan. Isi identitas perangkat dan browser berdasarkan pengamatan. Gunakan `null` untuk pemeriksaan yang belum dilakukan. Data uji lokal tidak masuk ke Git.

Ikuti [prosedur uji fisik](PHASE-06.2.md#bukti-per-perangkat) dan [isolasi profil QA](PHASE-07.2.md). Gunakan RC4 pada kedua perangkat, termasuk saat mengikuti panduan fase sebelumnya yang menyebut RC3. Uji TalkBack atau Narrator, izin kamera ditolak, cadangan sintetis, pembaruan, dan 30 pengukuran per metrik untuk 1.000 catatan sintetis. Catat semua sampel tanpa membuang hasil yang lambat. Setelah kedua lembar lengkap, jalankan

```sh
npm run rc:devices -- private-data/candidates/0.3.0-rc.4/worksheets/windows.json private-data/candidates/0.3.0-rc.4/worksheets/infinix.json
```

QA-072-01 dan QA-072-03 masih memerlukan bukti perangkat fisik. Jika ditemukan regresi, pertahankan data lokal dan laporkan masalah.
