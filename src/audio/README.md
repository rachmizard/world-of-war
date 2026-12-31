# Suara

Semua berkas berasal dari rekaman CC0 (domain publik), jadi boleh dipakai dan diubah tanpa mencantumkan nama. Lisensi diperiksa di halaman sumbernya pada 27 Desember 2026.

Vite menyalin semua `.mp3` di folder ini ke `dist/`, di sebelah `index.html`. Game memuatnya setelah ketukan pertama. Nama berkas `rifle0-1.mp3` berarti rekaman ke-1 dari suara `rifle0`. `play()` di `src/game/audio.ts` memilih satu rekaman secara acak, jadi menambah variasi cukup dengan menambah berkas.

| Berkas | Dipakai untuk | Sumber | Potongan (detik) |
|---|---|---|---|
| `rifle0-*` | Senapan pemain: M1917 .30-06 | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library), `B_16P` | 0,595 dan 5,95 |
| `rifle1-*` | Senapan musuh: Arisaka | Pustaka yang sama, `E_18P` | 0,355 dan 4,475 |
| `mg0-*` | Senapan mesin pemain, disusun dari tembakan tunggal Mosin-Nagant | Pustaka yang sama, `M_26P` | 1,115, 6,095, dan 10,735 |
| `mg1-*` | Senapan mesin musuh, disusun dari tembakan tunggal Arisaka | Pustaka yang sama, `E_25P` | 0,515 dan 4,015 |
| `cannon-*` | Meriam tank | [Tank Shots](https://freesound.org/s/239135/), qubodup, dari video militer AS | 3,475 dan 8,575 |
| `boom-1` | Granat dan peluru tank | [Explosion](https://freesound.org/s/182429/), qubodup | 0 |
| `boom-2` | Granat dan peluru tank | [Explosion.mp3](https://freesound.org/s/563010/), florianreichelt | 0,76 |
| `boom-3` | Granat dan peluru tank | [Explosion, Medium Blast](https://freesound.org/s/516914/), Kinoton | 0,3 |
| `blast` | Tank hancur | [Bomb Explosion](https://freesound.org/s/523365/), LilMati | 0,82 |
| `clang` | Peluru mengenai lapis baja | [Anvil Hit 2](https://freesound.org/s/270588/), michorvath | 0,41 |
| `die-*` | Tentara gugur | [Medium Male Pain Grunts](https://freesound.org/s/610998/), unfa | 1,1 sampai 21,83 |
| `fall` | Tubuh jatuh | [BODY FALL - V HVY - DIRT](https://freesound.org/s/504626/), leonelmail | 0,3 |
| `whiz-*` | Peluru lewat di dekat kamera | [Bullet Fly By with Ricochet](https://freesound.org/s/886465/), harrisonlace | 0, 1,16, 2,03, dan 2,62 |
| `tank` | Mesin dan rantai tank: T-26 dari museum Parola | [t26_moving_01](https://freesound.org/s/329800/), greatmganga | 4 sampai 11 |
| `waves` | Ombak | [Gentle Ocean Waves Loop](https://freesound.org/s/852826/), kkenny101 | 1 sampai 21 |
| `fire` | Api di markas dan bangkai tank | [Ambiance_Fire_Bushes_Loop](https://freesound.org/s/564621/), Nox_Sound | 1 sampai 9 |
| `far-1`, `far-2` | Artileri di kejauhan | [Artillery Guns Firing](https://freesound.org/s/486027/), craigsmith | 13 dan 29,35 |
| `far-3` | Ledakan di kejauhan | [distant explosions](https://freesound.org/s/320788/), Kostrava | 29,95 |
| `music-1` | Musik match | [War Theme](https://opengameart.org/content/war-theme) versi 2, Spring Spring | 0 sampai 144 |
| `music-2` | Musik match | [Battle Theme](https://opengameart.org/content/battle-theme-0), Wolfgang_ | 0 sampai 115 |

Droping tidak memakai rekaman. Dengung pesawat (`fly()`), parasut yang terbuka, dan peti yang mendarat (`SYN`) dibuat langsung oleh `audio.ts`, jadi ketiganya juga berbunyi dari `file://`.

Rekaman Freesound diambil dari pratinjau MP3 128 kbps, bukan berkas aslinya, karena berkas asli butuh akun.

## Mengganti atau menambah suara

- Pakai MP3. Safari lama tidak bisa membaca Ogg.
- Buang jeda di awal, lalu naikkan puncaknya ke sekitar -1 dB. Keras-pelannya di game diatur di `audio.ts`.
- `tank`, `waves`, dan `fire` berputar terus. Beri 0,15 detik isi yang menyambung di kedua ujungnya, lalu tulis panjang putarannya di `LOOP`.
- Musik memakan 70% dari ukuran semua suara. Batas untuk semua berkas suara adalah 5 MB.
