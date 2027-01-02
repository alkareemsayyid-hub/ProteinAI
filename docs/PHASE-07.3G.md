# Phase 07.3G · Animasi dan sapaan Coach Sein

Kandidat `0.3.0-rc.6` mempertahankan logo, warna, jurnal dan perhitungan RC5. SHA-256 kandidat `04cfcb42950a3d1c92f8c961f4183a7f76a1b1fac65ea36179dd6e218d457dfd` mencakup 29 file dan 12.940.197 byte.

## Perubahan

- Saat aplikasi dibuka, logo tampil di tengah lalu bergeser sambil menampilkan tulisan Protein AI dari belakangnya. Jurnal dimuat bersamaan. Ketuk atau tekan tombol untuk melewati pembuka setelah aplikasi siap. Pengaturan pengurangan gerakan pada perangkat menonaktifkan animasi.
- Halaman bergeser singkat sesuai arah tab atau tombol Kembali. Indikator merah mengikuti tab aktif. Menu Tambah muncul dari bawah. Perubahan isi jurnal tidak memutar ulang animasi halaman.
- Coach menggunakan sapaan utama, nama santai atau nama depan sesuai konteks. Coba “Halo, Sein”, “Semangatin gw”, “Air”, “Kenapa?” dan “Siapa nama lengkap gw?”. Satu nama pilihan di **Profil → Memori Coach Sein** mengutamakan panggilan itu. Pilih **Lupakan nama** untuk kembali ke variasi bawaan.
- Ketuk speaker di samping sapaan atau jawaban untuk membacakan teks. Ketuk tombol berhenti untuk menyela. Keluar dari Coach, menyembunyikan aplikasi, membersihkan obrolan atau bertanya lagi menghentikan suara. Angka tetap berasal dari jurnal. Satuan dibacakan sebagai gram, kilokalori dan mililiter.
- Suara memakai layanan bahasa Indonesia yang ditandai lokal oleh browser. Jika tidak tersedia, aplikasi menampilkan petunjuk dan tetap bisa dipakai dengan teks. Tidak ada perekaman, izin mikrofon, percakapan suara langsung, atau pemanggilan API suara eksternal.
- Saat chat panjang, posisi gulir memperhitungkan tinggi kolom ketik dan area yang masih terlihat agar balasan terakhir dapat dibaca.

## Privasi

Pengaturan sapaan untuk instalasi satu pemilik berasal dari konfigurasi runtime terpisah. Endpoint hanya mengembalikan empat bidang tampilan kepada sesi pengguna yang terautentikasi. Respons memakai `private, no-store` dan tidak termasuk dalam cache aset service worker. Browser menyimpan salinan lokal untuk sapaan offline. Nama pilihan yang disimpan di Memori Coach tetap mengikuti aturan cadangan jurnal. Nilai profil bawaan tidak ditulis ke repositori, arsip build, atau cadangan jurnal.

Sebelum memperluas audiens, hapus konfigurasi satu pemilik dan ganti dengan pemetaan akun masing-masing. Jangan menggunakan konfigurasi satu pemilik pada situs bersama. Akses fisik ke profil browser tetap perlu dilindungi seperti jurnal lokal.

## Bukti dan batas pengujian

- Build produksi berhasil. Sebanyak 77 tes Node, 14 tes Python, 3 tes paket dan service worker lulus. Pengujian modul hosting mencakup 29 pasang GET dan HEAD, lima header keamanan, aturan cache, isi aset dan isolasi profil dengan nama fiktif.
- Chrome preview menampilkan pembuka dan perubahan tab. Catatan uji 250 ml tetap terbaca. Nama fiktif berubah sesuai konteks dan pertanyaan nama lengkap mendapat respons yang diharapkan. Setelah enam balasan, baris terakhir tetap di atas kolom ketik, termasuk saat petunjuk suara muncul.
- Browser pengujian tidak menyediakan suara Indonesia lokal. Pemilihan suara diuji dengan data sintetis. Keluaran audio nyata, versi suara perangkat, sesi pemilik dan uji perangkat fisik masih memerlukan konfirmasi. Tes Playwright tambahan tersedia untuk pengurangan gerak dan tata letak chat. Suite penuh belum dijalankan ulang pada kandidat ini.

## Reproduksi

Gunakan Node 24+ dari akar proyek.

```sh
npm ci
npm run rc:prepare
npm run rc:verify
npm test
node --test scripts/candidate.test.mjs scripts/hosting/offline.test.mjs
node scripts/candidate.mjs worksheets
```

Jalankan `npm run test:e2e` di lingkungan Chromium yang sesuai. Untuk Infinix Note 30 dan Windows 11 gunakan [panduan sebelumnya](PHASE-07.3F.md) dengan versi, lokasi lembar uji dan hash RC6. Periksa pembuka dalam tema terang dan gelap, pengaturan pengurangan gerakan, ketuk tab dengan cepat, kirim saat keyboard terbuka, coba speaker dan hentikan suara, lalu buka ulang tanpa jaringan di profil uji. Gunakan data sintetis. Rilis publik masih ditahan.
