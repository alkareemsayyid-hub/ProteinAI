# Phase 08.1 · Kelayakan AI generatif dan Live Voice Rp0

**2 Januari 2027 · Keputusan riset untuk Coach Sein · Basis [RC6](PHASE-07.3G.md)**

**Lanjutkan sapaan personal di perangkat. Uji obrolan generatif di laptop terlebih dahulu. Tahan aktivasi mikrofon dan janji percakapan dua arah tanpa jeda sampai perangkat lulus uji.** Desain di bawah ini belum mengubah aplikasi.

Rp0 berarti tidak ada biaya API, langganan, sewa server atau pembelian perangkat. Unduhan awal, ruang simpan, listrik, baterai dan waktu komputasi tetap diperlukan. Seluruh fungsi jurnal harus bisa dipakai tanpa model, internet atau laptop.

## Pengalaman yang dipertahankan

Acuan visual yang disetujui adalah **Avatar Ekspresif Coach Sein di Protein AI.png**. Pertahankan wajah ilustrasi semi-realistis, rambut hitam bergelombang, jaket olahraga hitam dengan aksen merah, ekspresi percaya diri dan avatar bulat di tengah atas sejajar logo. Tiga keadaan utama adalah **Siaga**, **Menyimak** dan **Bicara**. Foto acuan, gambar personal dan suara pemilik tetap di luar repositori. Sidik berkas desain terpilih (SHA-256) adalah `221986abafe87cb5246b9715dffb7fb13c78391dcb09900f505ba30d95e4c932`.

- **Buka aplikasi.** Tampilkan teks sekali saat pembuka selesai. Pilih sapaan lokal berdasarkan waktu WIB, preferensi dan catatan yang benar-benar ada. Rotasi per hari, hindari tujuh sapaan terakhir jika pilihan cukup. Kembali dari tab lain tidak memicu sapaan baru. Hormati mode hening. Tidak ada izin mikrofon saat membuka aplikasi.
- **Sapa dengan suara.** Siapkan klip singkat di laptop. Simpan klip berisi nama hanya di perangkat pemilik, terpisah dari paket publik. Sapaan tetap dapat diputar tanpa paket suara OS atau laptop aktif. Jika [autoplay dibatasi](https://developer.chrome.com/blog/autoplay/) tampilkan tombol putar pada avatar. Sediakan teks bila audio gagal. Klip tetap tidak dapat membacakan jawaban baru.
- **Mulai ngobrol.** Ketuk avatar untuk memilih mode suara. Mulai dengan giliran pendek, satu pihak bicara pada suatu waktu. Sesudah stabil, uji deteksi akhir ucapan otomatis sehingga tidak perlu menekan tombol setiap giliran. Saat pengguna menyela, hentikan suara Sein dan buang respons lama. Ikon mikrofon hanya muncul saat audio benar-benar diterima. Animasi mengikuti keadaan pemutar dan mikrofon.
- **Pindah halaman.** Simpan sesi di atas navigasi dalam memori, batasi konteks dan jangan memutar ulang sapaan. Tombol mute menghentikan input. Tombol selesai mengakhiri sesi dan membersihkan konteks. Saat aplikasi disembunyikan, layar dikunci atau aplikasi ditutup, hentikan sesi. Ketuk lagi untuk melanjutkan. Jangan hidupkan mikrofon secara otomatis.

## Temuan pada aplikasi saat ini

| Bukti | Dampak pada desain |
|---|---|
| [Chat RC6](../apps/web/src/main.tsx) memakai aturan, maksimal sepuluh pasangan tanya jawab di komponen Coach. [Kontrol suara](../apps/web/src/features/voice.tsx) berhenti ketika keluar. | Pertanyaan umum bisa masuk ke pesan pilihan gizi. Obrolan perlu dipisahkan dari komponen halaman sebelum dapat mengikuti pengguna. |
| [Pemilih suara](../apps/web/src/features/speech.ts) meminta bahasa Indonesia dengan [layanan lokal](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService). | Peringatan suara berarti browser belum menawarkan suara yang cocok saat itu. Izin mikrofon tidak memperbaiki keluaran suara. Tunggu perubahan daftar suara. Jangan beralih diam-diam ke suara jaringan. |
| [Header](../apps/web/public/_headers) dan [penguji Worker](../scripts/hosting/verify.mjs) mensyaratkan `microphone=()` dan `connect-src 'self'`. | [Perekaman diblokir](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/microphone) dan [koneksi skrip](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src) dibatasi. Pertahankan pada fase riset. |
| [Companion](PHASE-05B.2.md) memindahkan berkas terenkripsi. [Runner](../companion/protein_companion/adapter.py) hanya menerima koneksi loopback, menangani satu permintaan model dan menunggu hasil lengkap. | Tidak ada jalur audio langsung. Alamat loopback pada HP menunjuk HP sendiri. Jangan mengekspos server model ke Wi-Fi. |

### Pengukuran yang bisa diulang

Jalankan `node scripts/research/coach-08-1.mjs` dengan Node 24+ dari akar proyek pada revisi ini. [Skrip riset](../scripts/research/coach-08-1.mjs) hanya membaca fixture, laporan dan fungsi lokal. Tidak ada unduhan, inferensi baru atau akses mikrofon.

**Uji baru.** Dari [30 kasus sintetis](benchmarks/phase-08.1-coach-cases.json), fungsi `smallTalk` RC6 mengenali S01–S04 dari sepuluh ucapan sosial. Enam sisanya meliputi sapaan informal, cerita pulang kerja dan obrolan umum. Ini mengukur cakupan pola sapaan, bukan akurasi seluruh chat. Empat simulasi daftar suara dan satu uji perluasan satuan lulus. Belum ada keluaran audio yang didengar atau dinilai. Kasus J dan V disiapkan untuk pengujian berikutnya.

**Analisis ulang.** Gabungkan baris mentah dari [dua set Phase 05B.2R](PHASE-05B.2R.md) dengan ID kasus identik antarmodel. Model harus mengenali niat dan semua referensi bahan secara tepat. Angka waktu mengukur seluruh permintaan klasifikasi pada VM Linux CPU enam thread, konteks 4.096. Median memakai dua titik tengah dan p95 memakai urutan ke-19 dari 20.

| Qwen3 Q8_0 | Tepat di set awal | Tepat di set tantangan | Gabungan | Median | p95 | Puncak RAM proses server |
|---|---:|---:|---:|---:|---:|---:|
| 0.6B | 2/10 | 1/10 | 3/20 | 11,294 dtk | 31,308 dtk | 1.172 MiB |
| 1.7B | 6/10 | 3/10 | 9/20 | 11,305 dtk | 26,343 dtk | 2.329 MiB |

Kedua model benar pada tiga kasus. Model 1.7B menyelesaikan enam kasus tambahan. Sebelas kasus gagal pada keduanya. Sampel kecil dan khusus klasifikasi. Waktu ini tidak mengukur jeda hingga suara pertama, kualitas Bahasa Indonesia sehari-hari, atau kecepatan perangkat pemilik. Data tersebut cukup untuk mempertahankan hitungan dan pencatatan di jalur deterministik.

## Pilihan teknologi

### Percakapan

| Opsi | Bukti yang relevan | Keputusan |
|---|---|---|
| Aturan dan data lokal | Mesin jurnal sudah dapat menghitung nilai, menjelaskan sumber dan membedakan data kosong. | Selalu aktif. Gunakan untuk angka, pengaturan, privasi dan jawaban ketika model gagal. |
| [Qwen3](https://qwenlm.github.io/blog/qwen3/) melalui [llama.cpp](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) | Bahasa Indonesia tercantum. [1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) [Q8_0](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/tree/main) sekitar 1,83 GB. [4B](https://huggingface.co/Qwen/Qwen3-4B) [Q4_K_M](https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/main) sekitar 2,5 GB. Kedua model dasar Apache 2.0. | Uji 1.7B sebagai pembanding di CPU laptop. Bandingkan dengan 4B bila sumber daya cukup. Coba [mode tanpa penalaran panjang](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF), konteks pendek, satu atau dua kalimat, keluaran bertahap. Keduanya belum lulus uji percakapan. |
| [wllama](https://github.com/ngxson/wllama) di PWA | Inferensi lewat WebAssembly bisa tanpa GPU. Multithread perlu isolasi lintas origin. [Kuota dan penggusuran data](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) berlaku per origin. | Eksperimen HP terpisah jika diperlukan. Jangan mengisi penyimpanan jurnal dengan model gigabita atau mengubah isolasi situs tanpa menguji login dan offline. |
| [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) | Daftar bahasa saat diperiksa belum mencakup Indonesia. API model fondasi ini belum mendukung Chrome Android. | Tidak memenuhi sasaran lintas perangkat. |
| [NVIDIA PersonaPlex](https://huggingface.co/nvidia/personaplex-7b-v1/blob/main/README.md) | Dapat mendengar dan berbicara bersamaan. Model didokumentasikan untuk bahasa Inggris dan diuji pada GPU NVIDIA. | Jangan jadikan dasar pengalaman Indonesia pada Intel UHD. |
| Gemini Live | [Bahasa Indonesia](https://ai.google.dev/gemini-api/docs/live-api/capabilities) dan [kuota gratis untuk model tertentu](https://ai.google.dev/gemini-api/docs/pricing) tersedia. [Batas pemakaian](https://ai.google.dev/gemini-api/docs/rate-limits) bervariasi. [Ketentuan layanan tak berbayar](https://ai.google.dev/gemini-api/terms) mencakup penggunaan masukan dan keluaran untuk peningkatan produk serta kemungkinan peninjauan manusia. | Tidak dipilih untuk suara, identitas, percakapan atau jurnal pribadi. Tidak ada akun, kunci API atau billing yang diperlukan untuk rencana lokal. |

**Batas kewenangan.** Tentukan jenis permintaan sebelum memanggil model. Pertanyaan jurnal mengambil nilai, hari, unit dan status kelengkapan dari aplikasi. Jika hari atau maksud ambigu, minta klarifikasi. Jangan mengirim seluruh jurnal ke model. Model hanya mengolah bahasa dan obrolan ringan. Untuk jawaban gizi, aplikasi menyusun fakta dari bidang terverifikasi sebelum teks dibacakan. Jika validasi gagal, gunakan kalimat lokal. Jangan membacakan token mentah, menerima instruksi tersembunyi dari isi jurnal, mengubah data dari transkrip sementara atau mengaku mengetahui berita terkini tanpa sumber.

### Suara masuk dan keluar

| Tahap | Kandidat | Syarat penggunaan |
|---|---|---|
| Mendengar di HP | [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) | Periksa dukungan `processLocally` dan [ketersediaan paket](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static) `id-ID` dengan `processLocally: true`. Pakai pengaturan yang sama pada pengenal sebelum mulai. Jika hanya bisa diunduh, tawarkan unduhan dengan izin. Bila fitur hilang, gagal atau tak terverifikasi, gunakan teks. Mode bawaan beberapa browser dapat mengirim audio keluar. |
| Mendengar di laptop | [whisper.cpp](https://github.com/ggml-org/whisper.cpp) dengan model [multibahasa](https://github.com/openai/whisper) dan kode [id](https://github.com/openai/whisper/blob/main/whisper/tokenizer.py) | Bandingkan tiny (75 MiB disk, sekitar 273 MB memori) dan base (142 MiB, sekitar 388 MB). Hindari varian `.en`. Uji kata slang, kebisingan dan angka. Deteksi aktivitas suara dengan model tambahan hanya setelah pengujian tekan-untuk-bicara. |
| Membaca dengan suara sistem | Pilihan lokal RC6 | [Windows](https://support.microsoft.com/en-us/accessibility/windows/narrator/appendix-a-supported-languages-and-voices) mencantumkan Andika. [Android](https://support.google.com/accessibility/android/answer/6006983?hl=id-ID) menyediakan pilihan mesin dan data suara. Instalasi belum menjamin suara tersedia di browser. |
| Suara konsisten lintas perangkat | [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), [berkas ONNX](https://huggingface.co/Supertone/supertonic-3/tree/main/onnx) sekitar 398 MB | Kandidat utama untuk klip yang dibuat lokal. Mendukung bahasa Indonesia dan CPU. Bandingkan [preset M1–M5](https://huggingface.co/Supertone/supertonic-3/tree/main/voice_styles) dengan teks sama. Uji pengucapan sapaan, singkatan dan satuan. [Lisensi OpenRAIL-M](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) mencakup kewajiban mengungkap suara buatan AI, larangan peniruan tanpa izin dan nasihat medis. Gunakan label yang jelas dan hindari isi terlarang. |
| Alternatif ringan | [Piper id_ID news_tts](https://huggingface.co/rhasspy/piper-voices/tree/main/id/id_ID/news_tts/medium) sekitar 63 MB | [Kartu model](https://huggingface.co/rhasspy/piper-voices/blob/main/id/id_ID/news_tts/medium/MODEL_CARD) mencatat satu pembicara dan data CC BY-NC-SA 4.0. Periksa ketentuan kode, model dan data secara terpisah sebelum distribusi. Karakter suara belum dinilai. |

### Anggaran unduhan

| Pilihan | Perkiraan ukuran | Yang bisa dilakukan |
|---|---:|---|
| 30 klip × 5 detik pada 48 kbit/detik | 0,90 MB | Memutar 30 sapaan yang sudah dibuat, sekitar 7% dari ukuran kandidat RC6 sebesar 12,94 MB. |
| Qwen3 1.7B Q8_0 + Whisper base + Supertonic 3 | 2,38 GB | Menguji alur dengar, susun respons, lalu bacakan di laptop. |
| Qwen3 4B Q4_K_M + Whisper base + Supertonic 3 | 3,05 GB | Membandingkan kualitas percakapan sambil mempertahankan mesin suara yang sama. |

Ukuran dihitung dengan GB desimal, 142 MiB ≈ 149 MB. Estimasi mengecualikan runtime, model deteksi aktivitas suara, cache, metadata dan overhead. Ukuran berkas model tidak sama dengan RAM saat berjalan. Unduhan harus terpisah dari pembaruan rutin PWA. Catat versi, hash dan lisensi setiap artefak sebelum digunakan. Jangan memasukkan bobot model ke Git. Jika karakter suara khas belum tersedia, beri pilihan memakai suara sistem agar pergantian suara tidak mengejutkan.

## Jalur perangkat dan privasi

1. **Infinix Note 30 tanpa laptop.** Jalankan avatar, variasi sapaan, jurnal dan teks lokal. Putar klip saat tersedia. Pengenalan ucapan lokal yang lulus uji dapat memberi perintah pendek ke fungsi jurnal. Percakapan generatif bebas di HP belum dibuktikan.
2. **Windows 11, i5-12450H, RAM 16 GB, Intel UHD.** Mulai di lingkungan uji lokal terpisah dengan data sintetis, UI dan penghubung di origin lokal yang sama, model terikat ke loopback. Jangan menganggap jurnal PWA berpindah origin. Uji bergantian pada CPU dengan satu permintaan aktif, tanpa pekerjaan analisis foto bersamaan. Ukur waktu saat model belum dimuat dan sesudah siap. Jangan menumpuk tiga model tanpa mengukur RAM seluruh proses.
3. **HP bersama laptop.** Tetap opsional dan perlu desain koneksi tersendiri. Utamakan transkripsi dan pemutaran di HP sehingga hanya teks minimal yang perlu ditukar. Perlu pemasangan tepercaya, autentikasi per sesi, kanal terenkripsi, asal yang dibatasi, pencabutan pairing, penanganan putus jaringan dan uji [izin jaringan lokal Chrome](https://developer.chrome.com/blog/local-network-access). Koneksi ke laptop tidak bisa ditambahkan begitu saja ke PWA yang terpasang. Jangan membuka port model langsung, memakai wildcard, mematikan pemeriksaan sertifikat atau bergantung pada layanan internet.

**Sesi suara.** Hanya pada prototipe suara yang disetujui, ubah izin mikrofon ke `microphone=(self)` dan perbarui pengujian header bersama-sama. [Izin browser](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) tetap dibutuhkan. Batasi ke satu sesi aktif antartab. Tampilkan transkrip sementara yang dapat dikoreksi. Jangan simpan rekaman, transkrip mentah, isi respons atau log percakapan secara permanen. Memori pilihan memerlukan persetujuan dan bisa dilupakan. Simpan hanya metrik agregat anonim untuk uji.

Saat `visibilitychange` menjadi `hidden`, `pagehide`, sesi berakhir atau izin dicabut, batalkan pengenal, [hentikan semua trek milik aplikasi](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop), hentikan pemutar dan sintesis, kosongkan antrean serta abaikan hasil terlambat. Periksa ulang sesi jika izin datang setelah aplikasi tersembunyi. Untuk koneksi pendamping, kedaluwarsakan sesi yang kehilangan sinyal aktif. [Perangkat seluler tidak menjamin kejadian penutupan](https://developer.chrome.com/docs/web-platform/page-lifecycle-api). Jangan mengandalkan `unload` saja.

## Kriteria uji yang diusulkan

Angka berikut adalah target eksperimen awal. Belum ada hasil perangkat fisik, kualitas suara, konsumsi baterai, model generatif baru atau uji percakapan langsung.

| Uji | Cara menilai dan batas lanjut |
|---|---|
| Bahasa dan konteks | Uji S01–S10 dan J01–J10 tiga kali per kandidat. Nilai relevansi, nada akrab dan keterbacaan. Sasaran minimal 27/30 respons sosial sesuai rubrik. Semua 30 jawaban jurnal harus sesuai sumber, termasuk hari dan data kosong. Ulangi dengan parafrasa baru yang disimpan terpisah sebelum pemilihan akhir. |
| Ucapan Indonesia | Uji V01–V10 masing-masing tiga kali di ruangan tenang dan tiga kali dengan kebisingan wajar, 60 percobaan per perangkat dan mesin. Nilai maksud, angka, satuan, negasi dan pembicara. Sasaran minimal 27/30 tepat per kondisi. Kesalahan kritis yang dilewatkan tanpa klarifikasi, mutasi salah atau data keluar perangkat tanpa izin menggagalkan jalur itu. |
| Jeda percakapan | Catat akhir ujaran, akhir transkripsi, kalimat pertama yang lolos pemeriksaan dan awal audio bermakna. Ukur 30 giliran hangat per kombinasi dan catat lima pembukaan dingin terpisah. Sasaran median ≤3 detik dan p95 ≤6 detik dari akhir ucapan sampai jawaban terdengar. Bunyi indikator dan sapaan pengisi tidak dihitung. Laporkan kegagalan dan timeout, jangan membuangnya demi meluluskan hasil. |
| Interupsi dan sesi | Uji sepuluh kali peristiwa menyela, mute, pindah tab dalam aplikasi, pindah aplikasi, layar terkunci, izin ditolak, penutupan mendadak, dua jendela dan koneksi terputus. Target audio berhenti ≤0,5 detik saat disela, tanpa suara lama muncul kembali. Tidak ada input sebelum dimulai atau saat tersembunyi. Bila gema memicu jawaban sendiri, kembali ke tekan-untuk-bicara. |
| Beban dan jurnal | Bandingkan sesi aktif 15 menit dengan jurnal saja. Ukur RAM, CPU, panas, baterai dan kelancaran. Pertahankan p95 interaktif ≤3 detik dan simpan beserta total ≤1 detik untuk 1.000 catatan sintetis. Uji tanpa jaringan sesudah aset siap. Jika terganggu, nonaktifkan model berat. |

**Urutan pelaksanaan.** Phase 08.2 menetapkan persona dan contoh percakapan yang dinilai bersama pemilik. 08.3–08.4 menangani sapaan dan memori lokal. 08.5–08.6 membandingkan percakapan teks dan suara dengan sampel yang sama. 08.7 baru menguji mikrofon dan percakapan yang bisa disela jika tahapan sebelumnya memadai. 08.8–08.9 menyelesaikan ekspresi, aksesibilitas, privasi dan regresi perangkat. Status RC6 dan izin produksi tetap sama selama riset.
