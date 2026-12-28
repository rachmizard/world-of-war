# World of War

Game strategi real-time 3D di browser. Kamera miring dari atas, makin rendah saat didekatkan. Latarnya Pantai Tarakan 1945, dengan mekanik yang terinspirasi Company of Heroes. Status: prototipe.

## Main

1. Buka `index.html` di browser yang mendukung WebGL 2.
2. Pilih tingkat kesulitan.
3. Tekan **Mulai dengan panduan**.

Internet hanya dipakai untuk memuat font.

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

Butuh [Bun](https://bun.sh) 1.3 atau lebih baru. Jalankan `bun install` sekali.

1. Jalankan `bun run dev`, lalu buka alamat yang tampil.
2. Ubah berkas di `src/`. Jangan ubah `index.html` di folder utama, karena berkas itu hasil build.
3. Jalankan `bun run check` untuk memeriksa tipe, lalu `bun run build`.

| Berkas | Isi |
|---|---|
| `src/index.html` | Halaman, kanvas, dan ikon |
| `src/sim.ts` | Angka balancing (`CFG`), aturan perang, pencarian jalan, dan AI. Tanpa DOM |
| `src/ui/App.tsx` | Akar React: HUD atau menu, tergantung mode |
| `src/ui/Hud.tsx` | Kartu regu, pembelian, peta kecil, panduan, pesan |
| `src/ui/Menu.tsx` | Menu utama, jeda, hasil match, pengaturan grafis |
| `src/ui/style.css` | Tema Tailwind: warna, font, dan tampilan dasar tombol |
| `src/scene/Scene.tsx` | Adegan 3D dengan React Three Fiber |
| `src/game/state.ts` | State bersama (`app`) dan store UI (`ui`) |
| `src/game/core.ts` | Renderer, kamera, matahari |
| `src/game/materials.ts` | Tekstur prosedural, material, air, partikel |
| `src/game/world.ts` | Medan, bangunan, tanaman, tentara, tank |
| `src/game/pipeline.ts` | Tingkat grafis dan pasca-render |
| `src/game/audio.ts` | Suara (sintesis WebAudio) |
| `src/game/soldier.ts` | Pose tiap tentara: langkah, bidik, tiarap, lempar granat, jatuh |
| `src/game/tank.ts` | Gerak tank: suspensi, track, roda, hentakan meriam, bangkai |
| `src/game/fx.ts` | Ledakan, asap, dan formasi regu |
| `src/game/camera.ts` | Kamera dan bayangan |
| `src/game/steps.ts` | Isi panduan dan tip |
| `src/game/overlay.ts` | Ikon regu, HP, dan penanda di atas 3D |
| `src/game/hud.ts` | Isi HUD untuk React, perintah tombol, gambar peta kecil |
| `src/game/tutorial.ts` | Jalannya panduan dan tip |
| `src/game/input.ts` | Sentuh, mouse, keyboard |
| `src/game/menu.ts` | Mulai, jeda, dan akhiri match, ganti pengaturan |
| `src/game/loop.ts` | Putaran utama, tingkat grafis otomatis |
| `src/game/main.ts` | Titik masuk |

Vite menggabungkan semuanya, termasuk React, React Three Fiber, dan Three.js, menjadi satu `index.html`.

## Terbitkan

Game terbit di Cloudflare Workers sebagai berkas statis, di <https://world-of-war.mizarlabs.tech>. Pengaturannya di `wrangler.jsonc`.

1. Jalankan `bunx wrangler login` sekali.
2. Jalankan `bun run deploy`. Perintah ini memeriksa tipe, membangun, lalu menerbitkan `dist/`.

`bun run preview:cf` membuat URL pratinjau untuk branch yang aktif. URL itu publik. `bunx wrangler rollback` mengembalikan versi sebelumnya.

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
