# Patokan

Rekaman perilaku game. Perubahan pada rendering, UI, dan sim dibandingkan dengan ini. Gambar 3D direkam ulang di fase 3 (Three.js r128 ke 0.181), dengan beda rata-rata di bawah 1 dari 255 per piksel.

| Perintah | Yang diperiksa | Lama |
|---|---|---|
| `bun run baseline:sim` | `CFG`, data peta, dan state sim sama persis di 12 match | 3 detik |
| `bun run test:sim` | Aturan sim: peta kedua, aturan Wilayah, Serang, dan Pertahanan di Omaha, batas 8 regu, truk, Droping, peti, garnisun, dan titik kumpul, sarang di markas, perilaku musuh dan pasokannya, baris tujuan, langkah panduan, dan riwayat garis depan | 3 detik |
| `bun run baseline:visual` | Gambar di tiga tingkat grafis, UI, HP, dan semua kontrol | 12 menit |
| `bun run baseline:visual garrison.spec` | Garnisun: bangun, tolak, kunci, dan hancurkan | 2 menit |
| `bun run baseline:visual rally.spec` | Titik kumpul dan mundur: pasang, tolak, terkunci, hancur, regu tiba, dan ganti arah | 3 menit |
| `bun run baseline:visual enemySupply.spec` | Pasokan musuh: truk terlihat, garnisun berdiri, dan penyerbuan ke garnisunmu, di HP tegak dan miring | 1 menit |
| `bun run baseline:visual commandMap.spec` | Peta komando: buka, tutup, tanda, kabut perang, perintah, peringatan, waktu melambat, dan ukuran layar | 4 menit |
| `bun run baseline:visual guide.spec` | Panduan sampai selesai hanya dengan mengikuti panah dan kalimatnya, dengan mouse dan sentuhan, melewatinya, tombol pintas, Peta komando, dan simpanan | 15 menit |
| `bun run baseline:visual offensive.spec` | Mode Serang: pilih, tim tetap, penjelasan, waktu, alasan truk ditolak, hasil, dan simpanan | 3 menit |
| `bun run baseline:visual defence.spec` | Mode Pertahanan: pilih, tim tetap, persiapan 60 detik, pendaratan dari atas, mundur, hasil, dan simpanan | 3 menit |
| `bun run baseline:visual graphics.spec` | Otomatis turun, naik lagi, dan tidak bolak-balik, dengan jam palsu | 7 menit |
| `bun run baseline:visual supply.spec` | Truk dan peti: kirim, alihkan, tarik, tunggu, hancur, dan jarah | 3 menit |
| `bun run baseline:visual drop.spec` | Droping: panggil dari HUD dan Peta komando, alasan ditolak, parasut kedua pihak, simpanan, dan ukuran layar | 5 menit |
| `bun run baseline:visual nests.spec` | Sarang di markas: tanda, HP, baris tujuan, serangan tank dan granat, dan penolakan | 2 menit |
| `bun run baseline:perf` | Panggilan gambar, segitiga, ms per frame, saat tenang, saat perang, dengan 6 dan 8 regu per pihak di layar, dengan truk, peti, garnisun, atau Droping, dan di kedua markas | 2 menit |

`duel.txt` dan `balance.txt` adalah keluaran `bun run duel` dan `bun run balance`.

## Persiapan

1. `bun install`
2. `bunx playwright install --with-deps --no-shell chromium` (memasang pustaka sistem, butuh sudo)

## Catatan

- Butuh Node.js 22.18 atau lebih baru selain Bun. Pembulatan angka di Bun sedikit beda dari Chrome, jadi sim yang harus sama persis dijalankan dengan Node.
- Node dan Chrome membulatkan `sin`, `cos`, dan `atan2` sedikit berbeda pada sebagian angka. Kalau adegan gagal di `browser sim = Node sim` dengan beda hanya di digit terakhir, pilih detik atau seed lain untuk `state()` di `scenes.spec.ts`.
- Gambar dibuat tanpa GPU (SwiftShader), jadi `msPerFrame` jauh lebih lambat dari HP atau laptop asli. Bandingkan hanya di mesin yang sama.
- `settle()` di `harness.ts` menunggu beberapa frame browser tanpa frame game. HUD bawah dipasang dulu, lalu ukuran kanvas berubah, dan perubahan setelah frame game terakhir akan mengosongkan kanvas.
- `GAME_URL` mengarahkan uji ke build lain. `MAX_DIFF` mengatur bagian piksel yang boleh beda (bawaan 0,001), `THRESHOLD` mengatur beda warna yang diabaikan (bawaan 0,01). Bawaan ini menangkap perubahan cahaya matahari 3%.
- `baseline:perf` menghitung jumlah frame genap, karena Sedang menggambar pantulan tiap dua frame. Panggilan gambar dan segitiga tidak bergantung pada mesin.
- Tim pemain datang dari `team` pada state yang disuntikkan (`'america'` atau `'germany'`). Tanpa itu, game membaca `localStorage` kunci `wow.team`, lalu memakai Amerika.
- Uji menyuntik state match lewat `window.claude.hot`. Build baru harus tetap mendukung `data` dan `snapshot`, dan memakai id elemen yang sama.
- Saat ada perbedaan, gambar bandingan ada di `test-results/`. Perbarui patokan hanya kalau perubahannya disengaja: `bun run baseline:visual --update-snapshots`.

## FPS di perangkat asli

Buka menu jeda saat match berjalan. Angka fps ada di sebelah **Grafis**.

Catat saat tenang (awal match) dan saat perang (kedua pihak saling tembak di layar).

| Perangkat | Saat | Ringan | Sedang | Tinggi |
|---|---|---|---|---|
| iPhone 17 Pro, sebelum #44 (Lower the largest rendering cost) | tenang | belum diukur | belum diukur | lancar, angka belum dicatat |
| iPhone 17 Pro, sebelum #44 (Lower the largest rendering cost) | perang | 57–60 | 25–30, kadang 20 | 20–25 |
| iPhone 17 Pro, sesudah #44 (Lower the largest rendering cost) | tenang | belum diukur | belum diukur | belum diukur |
| iPhone 17 Pro, sesudah #44 (Lower the largest rendering cost) | perang | belum diukur | belum diukur | belum diukur |
| Laptop | | belum diukur | belum diukur | belum diukur |
