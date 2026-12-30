# Protein AI · Uji kandidat 06.2

Status awal tetap HOLD untuk rilis publik. PR 7–11 berurutan dan masih terbuka saat pemeriksaan. Tinjau dari PR paling awal dan periksa ulang base setiap PR setelah integrasi. Jalankan ulang seluruh pemeriksaan pada hasil integrasi sebelum rilis. Jangan mengaktifkan pengenalan visual otomatis berdasarkan tes simulasi.

## Persiapan Windows 11

Gunakan checkout branch phase-06-2-release-readiness, Node 24+, Python 3.12 dengan venv dan Chromium Playwright. Jalankan dari akar repositori di PowerShell.

```powershell
npm ci
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r companion/requirements.txt
npx playwright install chromium
node scripts/release-check.mjs
node scripts/device-fixture.mjs
New-Item -ItemType Directory -Force private-data
node scripts/device-results.mjs | Set-Content -Encoding utf8 private-data/windows.json
node scripts/device-results.mjs | Set-Content -Encoding utf8 private-data/infinix.json
npm run preview --workspace @protein-ai/web -- --host 127.0.0.1 --port 46127 --strictPort
```

Catat SHA-256 dari pemeriksaan paket. Semua tes otomatis harus lolos. Benchmark otomatis hanya melaporkan waktu. Periksa ambang secara terpisah. Jalankan generator pada hari uji WIB. Simpan kata sandi acak yang dicetak untuk file sintetis tersebut. Jangan commit file atau hasil pengujian lokal.

## Sambungan dan isolasi

Gunakan profil browser QA kosong pada kedua perangkat. Buka http://127.0.0.1:46127/ langsung di laptop. Untuk Infinix Note 30 gunakan kabel USB dan Android Platform Tools pada laptop tepercaya. Aktifkan USB debugging sementara, izinkan hanya laptop pengujian dan jalankan di terminal kedua.

```powershell
adb devices
adb reverse tcp:46127 tcp:46127
```

Buka alamat yang sama di HP. Pakai browser utama. Salin file sintetis via USB. Jika ada catatan, target atau preferensi pribadi, hentikan dan ganti profil. Pemulihan mengganti seluruh jurnal lokal. Di Profil → Data dan privasi → Cadangan terenkripsi, pilih file sintetis, periksa pratinjau 1.000 entri lalu pulihkan. Hari uji harus menampilkan 100 kkal dan 8 g protein. Tunggu aplikasi siap offline, siapkan aset OCR lewat antarmuka sebelum memutus koneksi.

## Bukti per perangkat

Isi model, versi OS, browser beserta versi dan bundleSha256 sesuai build. Gunakan true hanya setelah lulus, false jika gagal dan null jika belum diuji. Jangan masukkan foto, kata sandi, atau data pribadi.

| Kolom | Syarat lulus |
|---|---|
| offlineRestart | Matikan jaringan dan hentikan server sementara. Tutup lalu buka lagi. Hari ini, Coach, Backup dan Companion terbuka. |
| keyboard | Tab dan Enter di Windows atau keyboard virtual di HP dapat mengisi, menyimpan dan mengoreksi tanpa kontrol tertutup. |
| screenReader | Narrator atau TalkBack membacakan label, satuan, kesalahan dan status simpan. |
| rotation | Potret dan lanskap di HP, ubah ukuran jendela di Windows. Tidak ada kontrol terpotong. |
| backupRestore | Ekspor jurnal sintetis. Kata sandi salah tidak mengubah data. Pulihkan dengan kata sandi benar dan cocokkan total serta riwayat. |
| updatePreservesHistory | Di profil QA terpisah pada origin yang sama, mulai dari build lama, isi jurnal dan target, pindah ke build baru, tutup semua tab lalu buka ulang. Verifikasi versi aset baru dan data lama. |
| cameraDenied | Tolak izin kamera. Input manual masih bisa disimpan sekali tanpa duplikat. |
| noExternalRequests | Periksa Network saat aplikasi aktif. Tidak ada pengiriman ke origin eksternal. |

## Pengukuran

Lakukan setelah persiapan awal, dalam satu hari WIB. Gunakan rekaman layar khusus data sintetis atau timeline browser. Ulangi 30 kali untuk masing-masing kolom dalam milidetik. Jangan buang sampel lambat.

- openMs dari reload sampai tombol air siap dipakai, p95 ≤ 3.000 ms.
- saveMs dari tekan Simpan minuman 250 ml sampai total naik tepat 250 ml, p95 ≤ 1.000 ms. Setelah 30 putaran dari nol hasilnya 7.500 ml.
- heavyStatusMs dari mulai OCR label sintetis sampai status proses terlihat, p95 ≤ 1.000 ms. Ukur durasi OCR terpisah. Pastikan jalur manual tetap tersedia jika analisis melebihi 15 detik.

```powershell
node scripts/device-results.mjs private-data/windows.json
node scripts/device-results.mjs private-data/infinix.json
adb reverse --remove tcp:46127
```

Cabut izin debugging dan matikan USB debugging. Hentikan preview. Hasil pemeriksa hanya berlaku untuk perangkat yang diuji. Cocokkan hash kedua perangkat secara manual. Jika ada kegagalan, tahan rilis, catat langkah reproduksi, perbaiki lalu uji ulang. Jika pembaruan gagal, pertahankan data lokal dan cadangan sebelum mencoba pemulihan di profil terpisah. Jangan menurunkan versi basis data aktif.

## Hasil otomatis 30 Desember 2026

Linux Chromium, build 69590e93c2d2b3d57ae3ba2f5b1fb690793d25f35e54b2db1be05f66fee90640. Paket 27 file, Node 73, Python 14 dan browser 21 lulus. P95 buka 885 ms, simpan 559 ms dengan 1.000 entri sintetis dan 30 putaran. Lebar simulasi 360, 390, 768, 1366 px. Pengujian fisik dan respons awal OCR masih terbuka.
