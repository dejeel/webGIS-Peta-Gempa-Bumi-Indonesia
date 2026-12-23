# README – Peta Gempa Indonesia (WebGIS Episentrum Gempa M >= 4,5, 2021–2026)

Cara melihat peta: ekstrak ZIP, lalu buka "index.html" dengan klik dua kali.
Tidak perlu server atau backend. Halaman lain (story.html, map.html, dash.html)
dibuka lewat navigasi di dalam aplikasi. Jangan memindahkan file keluar dari foldernya.
Alternatif (disarankan, agar "Lokasi saya" juga berfungsi): jalankan server lokal
dari folder proyek, misalnya  python -m http.server 8000  lalu buka
http://localhost:8000/

Membutuhkan internet untuk: Leaflet, plugin heatmap, Chart.js, font Public Sans,
peta dasar Esri, dan pencarian tempat (Nominatim). Aplikasi TIDAK dapat berjalan
sepenuhnya offline. Data gempa dimuat dari berkas lokal (data/data.js).

## BARU: StoryMap "Hidup di Atas Cincin Api" (story.html)
Pengalaman scrollytelling: peta Leaflet tetap terlihat (lengket) saat pengguna
menggulir, dan setiap langkah narasi mengubah peta secara otomatis (zoom, pan,
sorotan wilayah, pergantian lapisan, legenda). Buka dari menu "StoryMap" atau
tombol "Mulai StoryMap" di beranda.

Alur 7 bab (20 langkah):
1. Pendahuluan        Cincin Api Pasifik (zona subduksi dunia) + angka kunci Indonesia.
2. Kondisi Tektonik   Batas lempeng PB2002 berlabel, zona subduksi Sunda, ilustrasi
                      penampang subduksi, grafik penampang data nyata Jawa–Bali
                      (lintang vs kedalaman, bujur 105–116° BT), mozaik Indonesia timur.
3. Distribusi Gempa   Menurut magnitudo (warna/ukuran + grafik), kedalaman (bilah
                      kelas), waktu (pilih tahun di chip atau klik batang grafik),
                      dan heatmap kepadatan.
4. Karakteristik      Infografis tiga kelas kedalaman, lalu peta menyaring gempa
                      dangkal, menengah, dan dalam satu per satu.
5. Wilayah Aktif      5 kotak grid 2° x 2° terpadat disorot di peta (klik daftar untuk
                      terbang ke lokasi), wilayah teraktif, grafik 10 titik acuan USGS.
6. Dampak & Mitigasi  Gempa dangkal M >= 6 disorot (5 terkuat berdenyut, dapat diklik),
                      jenis dampak, panduan kesiapsiagaan sebelum/saat/sesudah gempa
                      (tautan BMKG dan InaRISK BNPB).
7. Penutup            Kesimpulan dihitung dari data, tombol ke Peta dan Dashboard.

Fitur interaktif StoryMap:
- Peta lengket; di desktop narasi melayang di kiri peta, di ponsel peta di atas
  (46% layar) dan narasi bergulir di bawahnya.
- Bilah progres di bawah header, navigasi bab bernomor 1–7, tombol langkah
  sebelumnya/berikutnya (juga tombol keyboard N dan P), tautan "Lewati ke kesimpulan".
- Peta tetap bisa dioperasikan manual: geser, tombol zoom, klik dua kali,
  Ctrl + scroll (scroll biasa dipakai untuk menggulir cerita), klik titik untuk popup.
- Panel "Lapisan": pilih peta dasar (Gelap/Terang/Satelit), nyalakan/matikan
  episentrum, heatmap, batas lempeng, wilayah aktif; "Kembalikan tampilan cerita";
  "Buka area ini di Peta utama" (membuka map.html pada posisi peta yang sama).
- Tema gelap/terang memakai tombol yang sama dengan halaman lain.
- Semua angka di narasi DIHITUNG dari data/data.js saat halaman dibuka
  (js/story-data.js); tidak ada statistik yang ditulis manual.
- StoryMap tidak mengubah filter tersimpan milik halaman Peta/Dashboard.

## Struktur folder
index.html      Landing page (beranda) — kini dengan tombol "Mulai StoryMap"
story.html      BARU: StoryMap scrollytelling
map.html        Peta interaktif (webmap)
dash.html       Dashboard statistik
css/            style.css (gaya), fonts.css (deklarasi font lokal), story.css (BARU)
js/             common.js (data, filter, helper), home.js, map.js, tools.js, dash.js,
                story-data.js (BARU, statistik cerita), story.js (BARU, logika scrollytelling)
data/           data.js (katalog USGS, 6.341 kejadian),
                lempeng.js (BARU, batas lempeng PB2002 untuk StoryMap)
img/            BARU: ilustrasi-subduksi.svg (ilustrasi skematis buatan sendiri)
webfonts/       Bricolage Grotesque (Regular, Bold) + lisensi SIL OFL
legend/         Gambar legenda SVG (kedalaman, magnitudo, heatmap); heatmap dipakai ulang di StoryMap
tests/          uji-logika.js   ->  jalankan: node tests/uji-logika.js
                uji-story.js    ->  jalankan: node tests/uji-story.js  (BARU)

## Sumber data
- USGS Earthquake Catalog (earthquake.usgs.gov/fdsnws/event/1), diunduh 12 Okt 2026.
- Filter unduhan: M >= 4,5; 1 Jan 2021 – 11 Okt 2026 (UTC); lintang -12..8, bujur 94..142.
- Atribut: koordinat, kedalaman, magnitudo, waktu, deskripsi lokasi, ID kejadian USGS.
- Batas lempeng (StoryMap): model PB2002, Bird (2003), G-cubed 4(3):1027,
  doi:10.1029/2001GC000252; versi GeoJSON github.com/fraxen/tectonicplates
  (lisensi ODC-By 1.0; kredit Hugo Ahlenius, Nordpil, Peter Bird). Disaring ke
  sekitar Indonesia + seluruh zona subduksi dunia, koordinat dibulatkan 2 desimal.
- Peta dasar (c) Esri, HERE, Garmin, OpenStreetMap contributors.
- Pencarian tempat: Nominatim (OpenStreetMap).

## Alat di halaman peta
- Galeri Peta dasar: Gelap, Terang, Satelit, Topografi + sakelar lapisan episentrum.
- Titik / Heatmap, legenda dinamis, tooltip hover, popup detail (tautan ke USGS).
- Filter: tahun, rentang tanggal (WIB), kedalaman, magnitudo minimum, wilayah; tombol reset.
- Pencarian: mencocokkan lokasi pada gempa yang difilter, atau mencari tempat.
- Tombol peta: Indonesia, Zoom ke data, Reset tampilan (membersihkan semua layer
  kecuali peta dasar: episentrum, gambar, penanda, popup, animasi), dan Tampilkan data
  (memunculkan kembali episentrum setelah Reset).
- Tampilan awal halaman peta dibuat bersih: panel kontrol, legenda, dan galeri peta dasar
  tertutup. Buka lewat tombol Panel, Legenda, dan Peta dasar.
- Ikon alat memakai SVG garis (gaya Feather) buatan sendiri, tanpa pustaka ikon.
- Lokasi saya (gempa dalam radius 100 km), Gambar & ukur (titik, garis, poligon; luas,
  keliling, jumlah gempa di dalam poligon), Animasi waktu per bulan,
  Ekspor GeoJSON/CSV, Salin tautan tampilan, Layar penuh.
- Pintasan saat menggambar: Enter = selesai, Esc = batal, klik dua kali = selesai.
- Peta dan dashboard memakai filter yang sama (disimpan di peramban).

## Catatan data penting
- Ini episentrum historis, BUKAN peta bahaya atau risiko gempa.
- Waktu ditampilkan dalam WIB. Kejadian terakhir tercatat 12 Okt 2026 WIB.
- 2026 adalah tahun parsial (sampai 12 Okt 2026), ditandai "*".
- Filter "Indonesia" dipilah dari teks lokasi USGS (akhiran "Indonesia" dan nama laut
  tertentu), bukan dari poligon batas negara.
- Semua titik ditampilkan tanpa pembatasan jumlah.
- Kelas kedalaman: dangkal < 70 km, menengah 70–300 km, dalam > 300 km.

- "Wilayah paling aktif" di StoryMap = sel grid 2° x 2° dengan episentrum terbanyak;
  namanya diambil dari titik acuan USGS yang paling sering muncul di sel itu,
  bukan batas administrasi.
- Panduan kesiapsiagaan di Bab 6 bersifat umum (kualitatif), bukan data statistik.

## Keterbatasan
- Bentuk gambar tidak dapat diedit titik demi titik (hanya dihapus lalu digambar ulang).
- "Lokasi saya" dapat diblokir peramban pada file://; gunakan localhost
  (python -m http.server 8000).
- Font Public Sans dimuat dari Google Fonts; tanpa internet dipakai font sistem.
- Uji otomatis logika: tests/uji-logika.js dan tests/uji-story.js. Seluruh halaman
  juga sudah diuji di Chrome headless (desktop 1440x900 dan ponsel 390x844):
  20 langkah StoryMap, navigasi bab, tombol, lapisan, tema, filter peta & dashboard,
  tanpa error JavaScript di console. Ilustrasi berupa SVG buatan sendiri; tidak ada
  foto pihak ketiga agar bebas masalah lisensi dan tetap ringan.

## Panduan demo presentasi (±7 menit)
0. Beranda: klik "Mulai StoryMap", gulir pelan melewati 7 bab (atau klik nomor bab);
   tunjukkan grafik penampang Jawa–Bali, chip tahun, daftar wilayah aktif, lalu
   "Buka area ini di Peta utama" dari panel Lapisan.
1. Beranda: tagline, fakta data, legenda; klik "Jelajahi Peta".
2. Peta: warna = kedalaman, ukuran = magnitudo; klik titik untuk popup.
3. Filter: tahun 2025, magnitudo 6,0; klik gempa pada daftar.
4. Heatmap dan ganti Peta dasar (Satelit).
5. Gambar poligon di sekitar Sulawesi, klik untuk melihat jumlah gempa di dalamnya.
6. Animasi waktu (tombol jam), lalu Ekspor CSV.
7. Dashboard: filter terbawa dari peta, grafik, catatan tahun parsial.
