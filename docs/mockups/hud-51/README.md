# Mockup HUD untuk #51 (Three HUD mockups to choose from)

Purwarupa sekali pakai. Pertanyaannya: susunan HUD mana yang dipakai untuk lima sektor, delapan regu, dan logistik? HUD di game tidak berubah; itu tugas #54 (Build the chosen match HUD).

Buka `index.html` di browser. Semua tombol bisa ditekan, dan "Coba selayar penuh" memakai layar perangkat itu sendiri.

| Susunan | Strukturnya |
|---|---|
| A. Satu strip | Semua tombol di strip bawah. Di HP, baris keduanya bergantian: Beli, Logistik, Perintah |
| B. Peta di tepi | Garis depan jadi peta tegak di kanan. Ketuk sektor untuk memasok, ketuk kartu kosong untuk membeli |
| C. Buka saat perlu | Satu bar bawah. Regu dan Logistik terbuka sebagai lembar di atas medan |

`index.html#B-upright-supply` membuka satu susunan saja. Ukuran: `upright`, `sideways`, `laptop`. Keadaan: `normal`, `selected`, `supply`, `hq`.

## Berkas

- `hud.js` dan `hud.css` berisi mockup, `template.html` kerangkanya. Setelah mengubahnya, jalankan `node docs/mockups/hud-51/build.mjs`.
- `capture.ts` mengambil gambar medan dari game dan mencatat posisi regu di `field.json`. Gambar yang sudah ada dilewati, jadi hapus dulu yang ingin diambil ulang. Jalankan lewat `flock -o /tmp/wow-visual.lock node docs/mockups/hud-51/capture.ts`.

## Batasnya

- Medan diambil dari peta 60 × 88 m sekarang, karena peta lima sektor belum ada. Sarang dan garnisun hanya tanda di atas gambar.
- Angka, jam, dan pasokan hanya contoh.
- Peta komando, panduan, dan peringatan regu di luar layar tidak digambar.
- Tombol pintas `T`, `P`, `K`, `L`, dan `Tab` baru usulan.
