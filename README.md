# World of War

Game strategi real-time 3D di browser, berlatar Vierville-sur-Mer di Pantai Omaha, Normandia, 6 Juni 1944. Kamu memimpin infanteri, senapan mesin, dan tank untuk mendorong garis depan melewati lima sektor. Kameranya miring dari atas dan makin rendah saat didekatkan. Mekaniknya terinspirasi Company of Heroes. Game ini masih prototipe.

## Main

1. Buka `index.html` di browser yang mendukung WebGL 2.
2. Tekan di mana saja, lalu pilih **Lawan komputer**.
3. Pilih operasi, lalu tekan **Lanjut**. Ada tiga di Pantai Omaha: **Wilayah**, **Serang**, dan **Pertahanan**.
4. Pilih tim dan tingkat kesulitan, lalu tekan **Mulai bertempur**. Di Wilayah, panduan sudah menyala untuk pemain baru. Di Serang timnya selalu Amerika, dan di Pertahanan selalu Jerman.

Internet hanya dipakai untuk memuat font.

| Kontrol | HP | Laptop |
|---|---|---|
| Pilih regu | Ketuk regu | Klik, tarik kotak, atau tombol `1`–`8` |
| Pilih semua regu sejenis | Ketuk dua kali | Klik dua kali |
| Pilih beberapa regu | Tahan kartu regu | Tarik kotak, atau `Shift`+klik kartu |
| Pilih semua | Tombol **Semua** | `Q` |
| Batal pilih | Tombol **Batal** | `Esc` |
| Beli regu | Ketuk **Beli** di kartu kosong, lalu pilih regunya | `B` atau klik **Beli**, lalu pilih regunya |
| Batalkan pembelian | Ketuk kartu regu yang masih dikirim, pasokan kembali penuh | Klik kartunya |
| Bergerak | Ketuk tujuan | Klik kanan tujuan |
| Kirim ke titik garis depan | Ketuk titik atau tandanya | Klik kanan, atau `Z`, `X`, `C` dari kiri |
| Menyerang | Ketuk musuh | Klik kanan musuh |
| Serbu | Tombol **Serbu**, lalu ketuk tujuan | `E`, lalu klik tujuan atau tekan `Z`, `X`, `C` |
| Berhenti | Tombol **Berhenti** | `F` |
| Granat | Tombol **Granat**, lalu ketuk sasaran | `G`, lalu klik |
| Mundur | Tombol **Mundur** | `R` |
| Kirim atau alihkan truk | Ketuk sektormu di peta, lalu **Truk** | Klik sektornya, lalu **Truk**. Atau `T` untuk sektormu yang terdekat, lalu `T` lagi |
| Tarik truk | Ketuk sektor tujuannya di peta, lalu **Truk** lagi | Klik sektor tujuannya, lalu **Truk** lagi. Atau `Y` |
| Panggil Droping | Ketuk satu sektor di peta, lalu **Droping** | Klik sektornya, lalu **Droping**. Atau `P` untuk sektor yang terdekat, lalu `P` lagi |
| Bangun garnisun | Pilih infanteri, lalu ketuk petinya. Atau ketuk sektornya di peta, lalu **Bangun** | Pilih infanteri, lalu klik kanan petinya. Atau `V` untuk infanteri terdekat |
| Pasang titik kumpul | Tanpa regu terpilih, ketuk garnisun atau markasmu. Atau ketuk sektornya di peta, lalu **Titik kumpul** | Klik garnisun atau markasmu. Atau `K` untuk yang terdekat |
| Buka Peta komando | Ketuk jam di atas peta | Klik jamnya, atau `M` |
| Tutup Peta komando | Tombol silang | Tombol silang, `M`, atau `Esc` |
| Simpan grup | – | `Shift`+`1`–`8` atau `Ctrl`+`1`–`8` |
| Pilih grup | – | `1`–`8`, tekan lagi untuk melihatnya |
| Kamera | Geser, cubit | `WASD` atau panah, tepi layar, tarik tombol tengah, scroll |
| Lihat satu sektor | Ketuk sektornya di peta | Klik sektornya di peta, atau tarik di atas peta |
| Ke kabar terakhir | Ketuk tanda merah **Regu … diserang** di tepi layar | `Spasi` |
| Lewati panduan | Tombol **Lewati panduan** | `L`, atau klik **Lewati panduan** |
| Jeda | Tombol jeda | `Esc`, saat tidak ada regu terpilih |

Chrome di Windows dan Linux memakai `Ctrl`+angka untuk pindah tab. Di sana, pakai `Shift`. `Ctrl`+`W` menutup tab, jadi browser bertanya dulu kalau match masih berjalan.

Medannya 60 × 180 m. Infanteri butuh sekitar 30 detik dari markas ke markas. Medan terbagi menjadi lima sektor, masing-masing dengan dua atau tiga titik: Pantai, Tembok laut, Tebing, Desa Vierville, dan Jalan pedalaman.

Baris tujuan di kiri atas selalu menyebut langkah berikutnya, dan peta di kanan menunjukkan garis depan dengan sisimu di bawah.

### Panduan

Panduan hanya ada di Wilayah. Satu panah dan satu kalimat pendek menunjukkan langkah berikutnya: pilih regu, rebut titik, kirim truk, bangun garnisun, lalu pasang titik kumpul.

- Selama panduan, regu dan truk musuh diam di markas dan waktu berhenti. Musuh mulai bergerak setelah garnisun pertamamu berdiri dan kamu sudah merebut satu titik.
- Musuh juga bergerak kalau panduan dilewati, atau kalau kamu lebih dulu merebut titik di sektor musuh.
- Urutannya bebas. Langkah yang sudah kamu kerjakan tidak ditanyakan lagi. Droping ke sektormu juga dihitung sebagai pengganti truk.
- Match yang disimpan di tengah panduan berlanjut di langkah yang sama.

### Wilayah

Rebut kelima sektor, atau pegang lebih banyak sektor daripada musuh saat waktu habis.

- Tiap pihak mulai dengan dua sektor. Tebing di tengah belum dikuasai siapa pun.
- Hanya sektor di garis depan yang bisa direbut. Titik di sektor lain bergambar gembok.
- Merebut satu titik butuh 12 detik. Titik itu tetap milikmu walau regumu pergi.
- Sektor jatuh kalau semua titiknya dipegang satu pihak. Sektor berikutnya terbuka 45 detik kemudian, dan sektor yang hilang bisa direbut lagi.
- Titik di sektor yang tidak lagi di garis depan kembali ke pemilik sektornya.
- Tiap sektor menambah pasokan.
- Regu baru tiba di titik kumpul: markas, atau garnisun yang kamu pilih.
- Musuh membagi regunya ke beberapa titik, menjaga sektornya, dan merebut kembali sektor yang hilang. Regu musuh yang terluka mundur dulu ke markas.
- Match berlangsung paling lama 20 menit. Kalau jumlah sektor sama saat waktu habis, hasilnya seri.
- Layar **Hasil** menjelaskan alasan match berakhir dan menggambar garis depan dari awal sampai akhir. Garis putus-putus menandai saat pemenang mulai unggul terus.

### Serang

Mendarat di tepi air, lalu rebut kelima sektor sebelum waktu habis.

- Musuh memegang kelima sektor. Regunya sudah berlindung di Pantai saat kamu mendarat.
- Waktu mulai dari 8 menit. Tiap sektor yang jatuh menambah 4 menit, paling lama 24 menit.
- Sektor yang jatuh tetap milikmu sampai akhir. Titik di sektor yang masih diperebutkan bisa berpindah tangan bolak-balik.
- Truk baru bisa berangkat setelah Pantai jatuh, karena truk hanya melayani sektormu. Droping bisa dipanggil ke Pantai sejak awal, tapi petinya baru milikmu setelah Pantai jatuh.
- Musuh bertahan sektor demi sektor. Saat satu sektor jatuh, regunya mundur ke sektor berikutnya, dan truknya memasok garis depan yang baru.
- Dua senapan mesin menjaga markas musuh di sektor terakhir. Markasmu di pantai tidak punya penjaga.
- Tidak ada seri. Kalau waktu habis, musuh menang.

### Pertahanan

Pertempuran yang sama dari sisi Jerman. Tahan satu sektor sampai waktu habis.

- Kamu memegang kelima sektor. Markasmu di bawah layar, dan musuh mendarat dari laut di atas. Dua regu infanterimu sudah berlindung di Pantai.
- Kamu punya 60 detik untuk bersiap. Regu, truk, Droping, dan pembangunan sudah berjalan, tapi musuh belum ada dan waktu belum dihitung.
- Setelah itu musuh mendarat dengan dua infanteri dan satu tank, lalu waktu berjalan dari 8 menit. Tiap sektor yang jatuh memberi musuh 4 menit lagi, paling lama 24 menit.
- Sektor yang jatuh tidak bisa direbut lagi, tapi pertempuran belum kalah. Mundur ke sektor berikutnya. Musuh baru bisa menyerangnya 45 detik kemudian.
- Baris tujuan memberi tahu kapan harus menahan sektor dan kapan harus mundur.
- Musuh membagi serangannya ke beberapa titik, menghancurkan sarang markasmu dengan tank dan granat, dan membangun garnisun di sektor yang sudah direbutnya.
- Dua senapan mesin menjaga markasmu di sektor terakhir. Kamu kalah kalau sektor itu juga jatuh.
- Tidak ada seri. Kalau waktu habis dan kamu masih memegang satu sektor, kamu menang.

Match tersimpan otomatis di browser. Kalau halaman dimuat ulang atau tertutup, pilih **Lanjutkan** di menu utama. Match dibuka dalam keadaan jeda. Untuk membuangnya, jeda match, pilih **Keluar ke menu**, lalu **Hapus dan keluar**. Memulai match baru juga menghapus simpanan yang lama.

## Tim

| | Amerika | Jerman |
|---|---|---|
| Divisi | Infanteri ke-29 | Infanteri ke-352 |
| Tank | M4 Sherman | Panzer IV |
| Tujuan | Mendobrak keluar dari pantai | Mempertahankan desa |
| Seragam | Hijau zaitun | Abu-abu lapangan |
| Tanda | Bintang putih | Balkenkreuz |

Tim hanya mengubah tampilan. Aturan dan kekuatan keduanya sama. Kamu selalu biru dan mulai di bawah layar. Kalau bermain sebagai Jerman, medannya diputar sehingga musuh datang dari pantai.

Pilih tim di layar **Persiapan** untuk Wilayah. Di Serang dan Pertahanan, timnya mengikuti sejarah petanya: di Omaha, Amerika mendarat dan Jerman bertahan. Pilihannya diingat untuk kunjungan berikutnya.

## Mekanik

- **Serbu:** regu berhenti untuk melawan musuh yang ada dalam jangkauannya, lalu maju lagi ke tujuan. Senapan mesin bersiap dulu sebelum menembak.
- **Berlindung:** regu di balik dinding atau karung pasir hanya menerima 40% kerusakan dari arah depan.
- **Tiarap:** infanteri yang terus ditembaki senapan mesin akan tiarap, lalu tertahan.
- **Serangan samping:** tembakan infanteri ke senapan mesin 2,2 kali lebih kuat dari luar kipas tembaknya.
- **Tank:** pelat belakangnya paling tipis. Tank tidak bisa merebut titik.
- **Mundur:** regu lari ke tempat terdekat di antara markas dan garnisunmu yang terbuka, lalu pulih di sana. Kalau garnisun tujuannya terkunci atau hancur di tengah jalan, regu memilih lagi.
- **Truk pasokan:** truk mengantar satu peti ke satu sektormu, lalu pulang. Selama petinya masih ada, truk menunggu di markas. Truk bukan regu, jadi tidak memakan tempat. Kalau hancur, penggantinya siap 45 detik kemudian. Kalau sektor tujuannya jatuh di tengah jalan, truk berbalik.
- **Droping udara:** pesawat menjatuhkan satu peti berparasut, dan petinya mendarat 10 detik kemudian. Biayanya 80 pasokan, dan panggilan berikutnya siap 120 detik kemudian. Droping bisa menuju sektormu, atau sektor garis depan yang bisa kamu rebut. Sektor yang sudah punya peti atau garnisun ditolak. Kedua pihak melihat parasutnya, dan petinya milik pemegang sektor saat mendarat. Regumu tidak menjarah peti Droping yang masih menunggu sektornya jatuh ke tanganmu.
- **Senapan mesin markas:** dua sarang menjaga tiap markas dan menembaki regu yang mendekat. Tandanya menunjukkan HP. Peluru hampir tidak mempan, jadi pakai tank atau granat. Infanteri yang disuruh menyerang sarang mendekat dan melempar granat sendiri. Sarang yang hancur tidak kembali.
- **Peti:** peti ikut pemilik sektornya. Infanteri yang berdiri di samping peti musuh menjarahnya dalam 6 detik dan mendapat 60 pasokan. Kalau kedua pihak ada di sana, tidak ada yang bisa menjarah atau membangun.
- **Garnisun:** infanteri yang berdiri di samping peti di sektormu membangun garnisun dalam 10 detik. Pekerjaan berhenti kalau mereka pergi, lalu lanjut saat ada yang kembali. Satu sektor hanya bisa punya satu garnisun, dan selama garnisunnya berdiri, truk menunggu di markas.
- **Garnisun terkunci dan hancur:** garnisun terkunci selama ada musuh dalam jarak 15 meter. Garnisun hancur kalau infanteri musuh sendirian di sana selama 8 detik, kalau ditembak tank, atau kalau sektornya jatuh.
- **Titik kumpul:** tiap pihak punya satu, dan awalnya markas. Bendera di peta dan di medan menunjukkan tempat regu baru tiba. Kalau garnisun pilihanmu terkunci, regu tiba di markas sampai garnisun itu terbuka lagi. Kalau garnisunnya hancur, titik kumpul kembali ke markas. Regu yang sudah dipesan tetap datang dan tidak dibayar lagi.
- **Peta komando:** peta kertas selayar penuh dengan garis depan, regumu, musuh yang terlihat, garnisun, truk, dan peti. Ketuk satu sektor untuk mengirim truk, memanggil Droping, atau memasang titik kumpul di sana. Ketuk **Truk** lagi untuk menariknya. Pertempuran jalan terus di belakangnya, dan regu yang diserang tetap memberi tanda. Di Mudah, waktu melambat selama peta terbuka.
- **Musuh juga memasok:** musuh mengirim truk, memanggil Droping saat jalan truknya terputus, membangun garnisun, dan mendatangkan regu di sana dengan aturan yang sama. Hancurkan truknya untuk menunda garnisun berikutnya. Musuh juga memburu truk, peti, dan garnisunmu: jarang di Mudah, sering di Sulit.

## Kembangkan

Butuh [Bun](https://bun.sh) 1.3 atau lebih baru. Jalankan `bun install` sekali.

1. Jalankan `bun run dev`, lalu buka alamat yang tampil.
2. Ubah berkas di `src/`. Jangan ubah `index.html` di folder utama, karena berkas itu hasil build.
3. Jalankan `bun run check` untuk memeriksa tipe, lalu `bun run build`.

| Berkas | Isi |
|---|---|
| `src/index.html` | Halaman, kanvas, dan ikon |
| `src/maps.ts` | Data tiap peta: ukuran, markas, sektor, titik kuat, rintangan, perlindungan, dan jalan |
| `src/sim.ts` | Angka balancing (`CFG`), aturan perang, pencarian jalan, dan AI. Tanpa DOM |
| `src/ui/App.tsx` | Akar React: HUD atau menu, tergantung mode |
| `src/ui/Hud.tsx` | Peta garis depan, tujuan, kartu regu, pembelian, perintah, panduan, pesan |
| `src/ui/CommandMap.tsx` | Peta komando |
| `src/ui/GuideArrow.tsx` | Panah dan bingkai panduan di HUD dan Peta komando |
| `src/ui/SkipGuide.tsx` | Tombol **Lewati panduan** |
| `src/ui/hudKit.tsx` | Bagian yang dipakai HUD dan Peta komando |
| `src/ui/Menu.tsx` | Kerangka menu: latar, papan ketik, dan pilihan layar |
| `src/ui/menu/` | Satu berkas per layar menu, plus `kit.tsx` untuk bagian yang dipakai bersama |
| `src/game/film.ts` | Adegan 3D di belakang menu dan gerak kameranya |
| `src/ui/Cap.tsx` | Label tombol pintas, hanya untuk mouse |
| `src/ui/style.css` | Tema Tailwind: warna, font, dan tampilan dasar tombol |
| `src/scene/Scene.tsx` | Adegan 3D dengan React Three Fiber |
| `src/game/operations.ts` | Mode dan peta yang bisa dipilih di **Pilih operasi**, dengan nama dan tujuannya |
| `src/game/state.ts` | State bersama (`app`) dan store UI (`ui`) |
| `src/game/core.ts` | Renderer, kamera, matahari |
| `src/game/materials.ts` | Tekstur prosedural, material, air, partikel |
| `src/game/world.ts` | Medan, bangunan, tanaman, tentara, tank, dan tampilan tiap tim |
| `src/game/scenery/shore.ts` | Pemandangan pantai dan tembok laut |
| `src/game/scenery/inland.ts` | Pemandangan tebing, desa, dan jalan pedalaman |
| `src/game/scenery/inlandGround.ts` | Bentuk dan pemakaian tanah di sana: lereng, parit, jalan batu, dan ladang |
| `src/game/pipeline.ts` | Tingkat grafis dan pasca-render |
| `src/game/audio.ts` | Suara: efek, suasana, dan musik |
| `src/audio/` | Rekaman suara CC0. Daftar sumbernya di [README](src/audio/README.md) |
| `src/game/soldier.ts` | Pose tiap tentara: langkah, bidik, tiarap, lempar granat, jatuh |
| `src/game/tank.ts` | Gerak tank: suspensi, track, roda, hentakan meriam, bangkai |
| `src/game/supplyModels.ts` | Model truk dan peti untuk tiap tim |
| `src/game/garrison.ts` | Garnisun, benderanya, dan puingnya |
| `src/game/dropModels.ts` | Model parasut dan pesawat |
| `src/game/drop.ts` | Terbangnya pesawat dan jatuhnya peti berparasut |
| `src/game/truck.ts` | Gerak truk, roda, peti, dan bangkainya |
| `src/game/nestModels.ts` | Model sarang senapan mesin untuk tiap tim, utuh dan hancur |
| `src/game/nest.ts` | Sarang di medan dan awaknya |
| `src/game/fx.ts` | Ledakan, asap, dan formasi regu |
| `src/game/camera.ts` | Kamera dan bayangan |
| `src/game/lessons.ts` | Langkah panduan: kapan selesai, apa kalimatnya, dan ke mana panahnya |
| `src/game/steps.ts` | Keadaan layar yang dibaca panduan |
| `src/game/overlay.ts` | Ikon regu, HP, dan penanda di atas 3D |
| `src/game/goal.ts` | Kalimat tujuan: apa yang berguna dilakukan sekarang |
| `src/game/frontHistory.ts` | Riwayat garis depan dalam kata-kata: siapa merebut sektor mana, dan kapan match berbalik |
| `src/game/hud.ts` | Isi HUD untuk React, perintah tombol, gambar peta kecil |
| `src/game/commandMap.ts` | Tanda di Peta komando: apa yang terlihat dan di mana digambar |
| `src/game/tutorial.ts` | Jalannya panduan dan tip |
| `src/game/input.ts` | Sentuh, mouse, keyboard |
| `src/game/menu.ts` | Mulai, jeda, dan akhiri match, ganti pengaturan |
| `src/game/autoGraphics.ts` | Tingkat grafis otomatis |
| `src/game/save.ts` | Simpan, lanjutkan, dan hapus match |
| `src/game/loop.ts` | Putaran utama |
| `src/game/main.ts` | Titik masuk |

Vite menggabungkan semuanya, termasuk React, React Three Fiber, dan Three.js, menjadi satu `index.html`. Rekaman suara tetap berkas terpisah di `dist/`.

## Terbitkan

Game terbit di Cloudflare Workers sebagai berkas statis, di <https://world-of-war.mizarlabs.tech>. Pengaturannya di `wrangler.jsonc`.

1. Jalankan `bunx wrangler login` sekali.
2. Jalankan `bun run deploy`. Perintah ini memeriksa tipe, membangun, lalu menerbitkan `dist/`.

`bun run preview:cf` membuat URL pratinjau untuk branch yang aktif. URL itu publik. `bunx wrangler rollback` mengembalikan versi sebelumnya.

## Uji keseimbangan

- `bun run duel` menguji unit lawan unit, misalnya infanteri lawan senapan mesin.
- `bun run balance` menjalankan match bot lawan AI di tiap tingkat kesulitan. Hasilnya: menang, seri, lama match, dan seberapa sering garis depan bergeser.
  Ketiga mode diuji: baris *offensive* menyerang sebagai pemain, dan baris *defence* bertahan sebagai pemain.
  Hasilnya juga memuat garnisun yang dibangun dan hancur, serta truk yang hilang, untuk kedua pihak. Bot di kedua pihak mengirim truk, membangun garnisun, dan memasang titik kumpul sendiri. Baris *only I supply*, *only it supplies*, dan *no supply* mengambil truk dan Droping satu atau kedua pihak sepanjang match. Baris *only I drop* hanya mengambil Droping musuh, dan *my drops, its truck* mengadu Droping saja dengan truk saja. Kolom *crates by truck* dan *by air* menghitung peti dari truk dan dari udara.

## Uji visual

Gambar patokan, kontrol, dan beban render ada di `tests/baseline/`. Cara pakainya di [tests/baseline/README.md](tests/baseline/README.md).

## Grafis

Normal map, roughness map, noise prosedural, ambient occlusion, bayangan lembut (PCSS), subsurface scattering, pantulan planar, Fresnel rim light, caustics, kabut volumetrik, bloom, dan ACES Filmic.

Ada tiga tingkat: Ringan, Sedang, dan Tinggi. Mode Otomatis menurunkan tingkat kalau frame rate tertahan di bawah sekitar 48 fps, lalu menaikkannya lagi setelah game lancar dan pertempuran sepi. Mode Ringan mematikan pantulan planar, kabut volumetrik, dan ambient occlusion layar.

## Suara

Tembakan, ledakan, mesin tank, dan suara tentara gugur memakai rekaman asli. Volumenya mengikuti jarak dari kamera. Musik mengecil saat tembak-menembak ramai.

Rekaman hanya terdengar kalau game dibuka lewat server, misalnya `bun run dev` atau situsnya. Kalau `index.html` dibuka langsung dari disk, browser melarang halaman membaca berkas lain, jadi game memakai suara sintetis tanpa musik.

Menu utama dan menu jeda punya tiga tombol: **Efek**, **Suasana**, dan **Musik**. Tombol ♪ saat match mematikan semuanya.

## Rencana

- [ ] Poles UI menu
- [ ] Lengkapi suara: teriakan regu, musik menu, dan halaman kredit
- [x] Haluskan jarak kesulitan dari Mudah ke Normal
- [ ] Ukur frame rate di HP asli
