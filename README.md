# World of War

Game strategi real-time 3D di browser. Kamera dari atas, latar Pantai Tarakan 1945, dan mekanik yang terinspirasi Company of Heroes. Status: prototipe.

## Main

1. Buka `index.html` di browser yang mendukung WebGL 2.
2. Pilih tingkat kesulitan.
3. Tekan **Mulai dengan panduan**.

Internet diperlukan untuk memuat Three.js dan font.

| Kontrol | HP | Laptop |
|---|---|---|
| Pilih regu | Ketuk regu | Klik, atau tombol `1`–`6` |
| Pilih semua | Tombol **Pilih semua** | `Q` |
| Bergerak | Ketuk tujuan | Klik tujuan |
| Menyerang | Ketuk musuh | Klik musuh |
| Granat | Tombol **Granat**, lalu ketuk sasaran | `G`, lalu klik |
| Mundur | Tombol **Mundur** | `R` |
| Kamera | Geser, cubit | Geser, scroll, `WASD` |

Kuasai lebih banyak titik daripada musuh sampai poin merah habis.

## Mekanik

- **Cover:** regu di balik dinding menerima 40% damage dari arah depan.
- **Tiarap:** senapan mesin membuat infanteri tiarap, lalu tertahan.
- **Serangan samping:** infanteri memberi 2,2 kali damage ke senapan mesin dari luar kipas tembaknya.
- **Tank:** lapis baja paling lemah di belakang.
- **Mundur:** regu pulih di markas.

## Kembangkan

Butuh [Bun](https://bun.sh) 1.3 atau lebih baru. Tidak ada dependensi yang perlu dipasang, kecuali untuk uji visual.

1. Ubah berkas di `src/`. Jangan ubah `index.html` di folder utama, karena berkas itu hasil build.
2. Jalankan `bun run build`.
3. Muat ulang `index.html` di browser.

| Berkas | Isi |
|---|---|
| `src/index.html` | Markup dan CSS untuk menu dan HUD |
| `src/sim.js` | Angka balancing (`CFG`), aturan perang, pencarian jalan, dan AI. Tanpa DOM |
| `src/game/01-setup.js` | Renderer, kamera, matahari |
| `src/game/02-gfx.js` | Tekstur prosedural, material, air, partikel, pasca-render |
| `src/game/03-world.js` | Medan, bangunan, tanaman, tentara, tank |
| `src/game/04-audio.js` | Suara (sintesis WebAudio) |
| `src/game/05-fx.js` | Ledakan, asap, dan gerak tiap tentara |
| `src/game/06-camera.js` | Kamera dan bayangan |
| `src/game/07-overlay.js` | Ikon regu, HP, dan penanda di atas 3D |
| `src/game/08-tutorial.js` | Panduan dan tip |
| `src/game/09-hud.js` | Kartu regu, pembelian, peta kecil |
| `src/game/10-input.js` | Sentuh, mouse, keyboard |
| `src/game/11-menu.js` | Menu, jeda, hasil match, pengaturan grafis |
| `src/game/12-main.js` | Putaran utama |

Berkas di `src/game/` digabung menurut nomor dan berbagi satu scope.

## Uji keseimbangan

- `bun run duel` menguji unit lawan unit, misalnya infanteri lawan senapan mesin.
- `bun run balance` menjalankan match bot lawan AI di tiap tingkat kesulitan.

## Uji visual

Gambar patokan, kontrol, dan beban render ada di `tests/baseline/`. Cara pakainya di [tests/baseline/README.md](tests/baseline/README.md).

## Grafis

Normal map, roughness map, noise prosedural, ambient occlusion, bayangan lembut (PCSS), subsurface scattering, pantulan planar, Fresnel rim light, caustics, kabut volumetrik, bloom, dan ACES Filmic.

Ada tiga tingkat: Ringan, Sedang, dan Tinggi. Mode Otomatis menurunkan tingkat kalau frame rate rendah. Mode Ringan mematikan pantulan planar, kabut volumetrik, dan ambient occlusion layar.

## Rencana

- [ ] Poles UI menu
- [ ] Poles suara
- [ ] Haluskan jarak kesulitan dari Mudah ke Normal
- [ ] Ukur frame rate di HP asli
