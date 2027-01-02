# Phase 07.3F · Header keamanan dan validasi perangkat

**31 Desember 2026** · Kandidat internal `0.3.0-rc.5`. Perbaikan header terverifikasi lewat HTTP. Pengujian perangkat fisik dan sesi pengguna masih terbuka. Rilis publik ditahan.

## Cara cek di perangkat

1. Buka aplikasi saat online dalam profil browser uji terpisah. Cek **Profil → Data dan privasi → Kesiapan offline**. Pastikan versi RC5 dan service worker aktif. Saat pembaruan dari RC4, tutup semua tab dan jendela PWA lalu buka kembali. Jangan menghapus data situs.
2. Pasang PWA dari Chrome di Infinix Note 30 dan Chrome atau Edge di Windows 11. Buka dari ikon. Isi `standaloneInstall` dengan `true` hanya jika aplikasi terbuka dalam jendela mandiri. Catat bila yang tersedia hanya pintasan.
3. Gunakan data sintetis saja. Tambah air 250 ml. Buka Coach dan kirim “Berapa air hari ini?” saat keyboard masih terbuka. Periksa apakah jawaban menyebut 250 ml, tombol tidak tertutup, dan layar tidak pindah ke Profil. Ulangi di lanskap atau jendela pendek dan gunakan Tab serta Enter di Windows.
4. Setelah cache siap, putuskan jaringan, tutup aplikasi, lalu buka dari ikon. Periksa catatan, Riwayat, Coach, Cadangan dan Companion. Sambungkan kembali jaringan. Jika ada data pribadi, lewati seluruh uji tulis dan pemulihan.
5. Pada Windows, periksa respons jaringan saat login seperti di bawah. Lengkapi [uji fisik dan pengukuran](PHASE-06.2.md#bukti-per-perangkat) dengan versi dan hash RC5. Gunakan TalkBack atau Narrator, tolak kamera, uji input manual dan pemulihan cadangan sintetis pada profil terpisah. Verifikasi juga peningkatan dari versi sebelumnya dengan jurnal uji berisi catatan dan target.

Bagikan hanya model, versi OS/browser, versi aplikasi, langkah untuk mengulang masalah dan hasil OK/GAGAL/BELUM. Simpan kata sandi, data jurnal, cadangan, log jaringan, identitas sesi dan lembar mentah di perangkat.

## QA-072-02 · Pemeriksaan saat login

Di Windows, buka DevTools → Application → Service Workers dan aktifkan **Bypass for network** sementara. Di Network aktifkan **Disable cache**. Muat ulang halaman, periksa respons dokumen, `sw.js`, `release.json` dan satu aset CSS atau JS bernama hash. Buka path yang tidak muncul langsung di origin yang sama. Pastikan respons berasal dari jaringan. Jangan membagikan HAR atau cookie. Kembalikan kedua opsi sebelum tes offline.

| Respons | Yang harus terlihat |
|---|---|
| Semua rute aplikasi | Lima nilai persis sesuai [aturan build](../apps/web/public/_headers), termasuk CSP dengan `connect-src 'self'`, `worker-src 'self'` dan `frame-ancestors 'none'` |
| Dokumen, worker dan metadata | HTTP 200, `Cache-Control: no-cache`, metadata menunjukkan RC5 |
| JS, CSS dan font dengan hash | `Cache-Control: public, max-age=31536000, immutable` |
| Halaman aplikasi | Script modul dan CSS termuat. Uji login, pembaruan, Coach, dan kesiapan offline. Catat bila ada pemblokiran CSP yang memengaruhi aplikasi. |

Tandai `liveHeaders` hanya setelah mengamati respons login. Pemeriksaan ini wajib di Windows. Di Android biarkan `null` bila belum diperiksa. Kegagalan eksplisit pada salah satu perangkat tetap menghalangi kelulusan. Hasil otomatis di server tidak mengisi kolom ini.

## Perbaikan dan bukti

- Penyajian beralih ke Worker ES module tanpa dependensi tambahan. Proses build memeriksa setiap hash kandidat, menyematkan aset aplikasi, dan menerapkan aturan dari `_headers` ke setiap respons. Tidak ada API jurnal, perubahan skema, penyimpanan server atau layanan berbayar baru.
- Service worker mengambil ulang halaman utama ketika memasang cache baru dan menolak pengalihan selama pemasangan. Hanya navigasi ke halaman utama atau `index.html` yang dapat dilayani dari cache. Rute autentikasi tetap ditangani platform. OCR menolak menyimpan respons parsial, gagal, atau hasil pengalihan.
- SHA-256 kandidat berisi 29 file, 12.928.525 byte, `1b1c37fee0e81261938eb8fd60063ff5533b6634cbeff6f8cabee98f79ee668b`. Hash ini dihitung dari isi kandidat dengan metode `scripts/candidate.mjs`, bukan dari arsip deployment.
- Build produksi, 73 tes Node, 14 tes Python dan 3 tes paket serta service worker lulus. Modul hasil build lulus 29 pasang GET/HEAD, pemeriksaan isi, tipe, header, cache, 404 dan 405.
- HTTP live melalui akses layanan mengembalikan 200 dengan lima header dan aturan cache yang tepat pada 29 URL. Semua 27 aset non-HTML cocok byte demi byte. Dua URL HTML memuat tag build ditambah satu skrip inline dari lapisan hosting. CSP tetap melarang skrip inline tanpa izin. Dampak saat login perlu diuji. HEAD sesuai GET pada dua URL HTML, worker, metadata dan satu CSS.
- Chrome preview masih menampilkan RC4 saat dibuka pertama kali. Catatan sintetis 250 ml tersimpan, RC5 aktif setelah tutup-buka, dan Coach melaporkan 250 ml. Setelah server preview dihentikan, muat ulang dan buka di tab baru berhasil. Data serta halaman Riwayat, Cadangan dan Companion tetap bisa dibuka. Ini pengujian browser desktop di lingkungan pengembangan. Proses ekspor dan pemulihan belum diuji di perangkat fisik.
- QA-072-01 dan QA-072-03 menunggu uji fisik. Suite Playwright lengkap dan tolok ukur RC4 belum diulang pada RC5. Kualifikasi model serta persetujuan pemilik tetap terpisah.

## Reproduksi

Gunakan Node 24+ di checkout PR ini. Lembar uji baru berisi hash kandidat dan kolom pengamatan kosong. Perintah tidak menimpa lembar yang sudah ada.

```sh
npm ci
npm run rc:prepare
npm run rc:verify
npm test
node --test scripts/candidate.test.mjs scripts/hosting/offline.test.mjs
node scripts/candidate.mjs worksheets
```

Dengan dependensi Python dari `companion/requirements.txt`, jalankan `python -m unittest discover -s tests` di direktori `companion`. Di mesin QA dengan Chromium, jalankan `npm run test:e2e` dari akar proyek. Untuk menyusun ulang modul hosting lokal tanpa kredensial, jalankan

```sh
node scripts/hosting/build.mjs private-data/candidates/0.3.0-rc.5 private-data/rc5-worker.mjs
node scripts/hosting/verify.mjs private-data/candidates/0.3.0-rc.5 private-data/rc5-worker.mjs
```

Isi dua lembar dengan pengamatan aktual. Gunakan 1.000 catatan sintetis dan 30 sampel per metrik. Batas p95 adalah 3.000 ms untuk membuka, 1.000 ms untuk menyimpan dan 1.000 ms untuk menampilkan status proses berat. Setelah pengukuran, jalankan

```sh
npm run rc:devices -- private-data/candidates/0.3.0-rc.5/worksheets/windows.json private-data/candidates/0.3.0-rc.5/worksheets/infinix.json
```

Jangan menyalin hasil RC4 ke RC5. Pertahankan `null` untuk pemeriksaan yang belum dilakukan dan `false` untuk kegagalan. Peninjauan bukti fisik tetap diperlukan sesudah validasi format.
