# Purwarupa: garis depan, truk, dan garnisun

Purwarupa sekali pakai untuk #38. Bukan bagian dari game, dan tidak masuk `main`.

**Pertanyaan:** apakah mendorong garis depan sambil memasok truk dan garnisun itu seru, atau merepotkan?

Buka `index.html` di browser. Tidak perlu server.

- `<script id="rules">` berisi aturan murni tanpa DOM: tempur dari `src/sim.ts`, lalu sektor, truk, peti, garnisun, dan AI pasokan.
- `<script id="page">` berisi tampilan 2D, skenario, slider, dan ringkasan hasil.

## Aturan yang diisi sendiri karena spec #41 belum menyebutnya

| Hal | Pilihan di purwarupa |
|---|---|
| Truk ke sektor yang bukan milik sendiri | Ditolak |
| Infanteri di samping peti di sektor lawan | Menjarah dalam 6 detik, mendapat 60 pasokan |
| Kedua pihak di samping peti | Tidak ada yang bisa membangun atau menjarah |
| Merebut titik | 12 detik, bukan 7, karena bantuan butuh waktu di peta panjang |
| Titik di sektor yang tidak lagi menyentuh garis depan | Kembali ke pemilik sektor |
| Mundur | Ke yang terdekat di antara garnisun terbuka dan Markas |
| Garnisun terkunci saat regu sedang mundur ke sana | Regu berganti tujuan |
| Truk | 6 m/detik, 50 HP, kira-kira hancur oleh satu regu infanteri |
| Pasokan awal dan regu awal | 200 pasokan, 3 infanteri |

## Temuan awal dari komputer lawan komputer

- Garis depan tidak diam. Dengan kekuatan sama, sektor pertama jatuh setelah 1 sampai 3 menit, lalu pihak yang unggul biasanya menyapu semua sektor. Match rata-rata selesai dalam 5 menit.
- Pihak tanpa truk menang 84 dari 144 match (58%). Komputer belum mendapat untung dari pasokan. Jarak Markas ke tengah hanya 14 detik jalan kaki, jadi garnisun menghemat sedikit waktu, sedangkan regu pembangun meninggalkan garis depan.
- Komputer bukan pemain. Angka ini petunjuk untuk diperiksa saat bermain, bukan putusan.

## Putusan

29 Desember 2026, dimainkan di iPhone 17 Pro dengan angka awal: **pasokan dipertahankan, lanjut dibangun.**

| Pertanyaan | Jawaban pemain |
|---|---|
| Truk: keputusan atau pekerjaan tambahan? | Aman. Truk dipahami sebagai fondasi garnisun dan pasokan |
| Sadar garnisun terkunci, dan tahu harus apa? | Ya. Panggil regu untuk menyerang musuh yang mengincarnya |
| Garnisun mengubah tempat bertempur? | Ya. Seperti cekpoin tempat regu muncul |
| Garis depan bergerak? | Ya |
| 8 regu terlalu banyak di HP? | Tidak, asalkan UI-nya muat, misalnya lewat modal |
| Angka yang diubah | Tidak ada |

Belum terjawab: apakah truk juga membawa pasokan (mata uang). Di purwarupa, truk hanya membawa peti untuk garnisun.
