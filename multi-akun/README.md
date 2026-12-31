# Display TV Multi-Akun — Versi Resmi 2.0

Satu aplikasi, banyak akun user/unit. Tiap akun yang disetujui punya tampilan
display, flyer, informasi, running text, panel pengelolaan, dan database sendiri.
Versi resmi APK v2.0; backend Code.gs versi 3 perlu di-deploy New version oleh Joel (URL /exec tetap), lihat PETUNJUK-MULTI-AKUN.txt.

## Alur akun
1. **Daftar akun** — user/unit mengisi nama unit, nama penanggung jawab,
   email/HP, username, password, nama tampil di header, dan warna tema.
2. **Menunggu Persetujuan** — akun baru berstatus menunggu; belum bisa login
   dan display-nya belum tampil.
3. **Persetujuan Super Admin** — Super Admin memeriksa daftar pendaftar lalu
   menekan **Setujui** atau **Tolak**. Super Admin juga bisa
   mengaktifkan/menonaktifkan akun yang sudah disetujui.
4. **Bisa login** — hanya akun berstatus **Disetujui** dan **Aktif** yang bisa
   login dan menampilkan display-nya. Akun ditolak/nonaktif ditolak saat login.

Akun contoh disetujui & aktif: `fisip` (hijau), `perpus` (biru), `biro`
(marun). Pendaftar contoh menunggu: `fsh`, `pasca`.
Password demo sample akun disetujui = username-nya; password demo Super Admin
= `superadmin`. Keduanya hanya untuk sample.

## Tampilan & pengelolaan tiap user
- Display FISIP / Perpustakaan / Biro AUPK berbeda warna, flyer, informasi,
  dan running text: `sample/display-fisip.png`, `sample/display-perpus.png`,
  `sample/display-biro.png`.
- Panel pengelolaan tiap user hanya menampilkan flyer, informasi, dan running
  text unit itu: `sample/admin-fisip.png`, `sample/admin-perpus.png`,
  `sample/admin-biro.png`.
- Alur akun: `sample/form-daftar-akun.png`,
  `sample/status-menunggu-persetujuan.png`, `sample/panel-super-admin.png`,
  `sample/login-akun-disetujui.png`.


## Desain Islami (revisi)
Gaya Islami elegan emerald-emas-krem dengan beberapa ornamen mandala
(motif geometris bintang delapan, kelopak arabesque, lingkaran bertitik)
di sudut layar login/daftar/menunggu/Super Admin, display, dan panel
pengelolaan; kartu dan panel flyer memakai lengkung mihrab dengan bingkai
emas ganda. Warna aksen tiap unit tetap berbeda (FISIP hijau,
Perpustakaan biru, Biro AUPK marun) dan teks tetap besar terbaca dari jauh.

## Desain database spreadsheet (versi resmi)
Satu spreadsheet induk dengan sheet terpisah per unit
(`Flyer_<UNIT>`, `Informasi_<UNIT>`, `Pengaturan_<UNIT>`), dibuat/diaktifkan
sesudah akun disetujui, plus sheet **Akun** berisi:

`Username | Nama Unit | Penanggung Jawab | Email/HP | Nama Header |
Warna Tema | Status (Menunggu/Disetujui/Ditolak) | Aktif (YA/TIDAK) |
PasswordHash | Salt | Tanggal Daftar | Disetujui Oleh | Tanggal Disetujui`

- Password user **tidak disimpan plaintext**: backend Apps Script menyimpan
  hash password (mis. SHA-256 dengan salt per akun memakai
  `Utilities.computeDigest`) di kolom PasswordHash sheet Akun yang terbatas,
  dan memeriksa hash itu saat login/simpan.
- Password Super Admin diatur Joel sendiri sebagai hash/token di
  **Script Properties** (mis. `SUPER_ADMIN_HASH`), jangan dikirim lewat chat.
- Apps Script menerima parameter akun, menolak login/simpan bila status bukan
  Disetujui atau akun nonaktif, dan hanya membaca/menulis sheet unit itu.
- Bila ada unit sangat sensitif, spreadsheet-nya bisa dipisah penuh dengan
  `SPREADSHEET_ID` per akun di Script Properties.

## Langkah berikutnya
Joel menyetujui sample/alur ini, lalu backend Code.gs multi-akun dibuat
(daftar, persetujuan Super Admin, login, data per unit), aplikasi/APK
diperbarui, dan TV tiap unit login sekali dengan akun yang sudah disetujui.

## Revisi profesional (31 Des 2026)
Desain sample diperhalus menjadi premium: hierarki tipografi serif/sans jelas, spasi konsisten, mandala Islami dilembutkan (tidak ramai), emerald-emas-krem seimbang, kartu/panel lengkung mihrab elegan, form dan tombol rapi tanpa emoji, header display memakai logo resmi UIN Ar-Raniry, teks display besar terbaca dari jauh, aksen unit tetap berbeda (FISIP hijau, Perpustakaan biru, Biro AUPK marun). Screenshot layar utama diperbarui di folder sample/. 

## Editor flyer: Generate Gambar / Upload Sendiri (31 Des 2026)
Di panel pengelolaan setiap user ada **Editor Flyer**. User mengisi tema acara,
judul, isi singkat, dan gaya gambar, lalu memilih sumber gambar:

- **Generate Gambar** — tekan *Generate 3 Pilihan Gambar*, tiga gambar langsung
  hadir sebagai pratinjau, user mengklik satu pilihan, lalu *Pakai Gambar Ini
  di Flyer*. Flyer masuk urutan pertama rotasi display unit itu.
- **Upload Sendiri** — user memilih poster/foto JPG/PNG dari perangkat,
  pratinjau tampil, lalu gambar dipakai dengan cara yang sama.

Contoh tema acara pada screenshot: *Seminar Nasional — Literasi Digital untuk
Kampus Berintegritas* (`sample/editor-flyer-generate-upload.png`, kedua opsi
dan tiga hasil generate terlihat).

### Jalur generate gratis yang realistis untuk versi resmi
1. **Generator template lokal (yang dipakai sample ini).** Gambar desain
   mandala Islami dibuat langsung di aplikasi dari tema, judul, isi, gaya, dan
   warna unit (canvas 1280x720). Gratis, tanpa API key, tanpa kuota, bisa
   offline. Batasnya: hasil berupa desain template profesional, bukan foto/
   ilustrasi AI bebas.
2. **API gambar AI free-tier, bila ingin ilustrasi AI.** Contoh yang saat ini
   punya alokasi gratis harian terpublikasi: Cloudflare Workers AI
   (10.000 Neurons/hari menurut dokumentasi resminya; jumlah gambar per hari
   tergantung model, ukuran, dan langkah inferensi, jadi tidak dijanjikan
   angka gambar tertentu dan harus dicek ulang saat pembangunan). Perlu akun
   dan API token; token disimpan server-side (Script Properties/Worker),
   tidak pernah di APK/browser user. Backend memeriksa akun disetujui,
   membatasi generate per user/hari, menyimpan hasil terpilih ke Drive unit,
   dan URL gambar masuk sheet Flyer unit itu. Bila kuota habis/gagal,
   aplikasi jatuh kembali ke generator template lokal atau Upload Sendiri.
   Free trial/kredit sekali pakai dari provider lain tidak dijadikan fondasi
   karena bisa habis dan syaratnya berubah.

Fitur ini masuk versi resmi v2.0.

## Generate Gambar AI (ditambah 31 Des 2026)
- Editor flyer kini 3 opsi: Generate Template (lokal, offline), Generate Gambar AI, Upload Sendiri.
- AI memakai endpoint gratis tanpa API key Pollinations (`image.pollinations.ai`, model flux).
  Teruji sungguhan 31 Des 2026: hasil JPEG 1024x576 tema Seminar Nasional.
  Batas anonim dari layanan: 1 gambar per 45 detik per jaringan (HTTP 402 FREE_LIMIT bila dilanggar),
  jadi aplikasi generate 1 gambar per klik dan pilihan terkumpul sampai 3. Ada tanda kecil layanan di pojok gambar.
- Prompt otomatis: tema acara + judul + gaya Islami mandala emerald-emas, tanpa teks/huruf acak;
  judul flyer tampil sebagai overlay aplikasi.
- Versi resmi disarankan API key server-side (Script Properties/Worker, tidak di APK),
  backend membatasi generate per user, hasil terpilih disimpan ke Drive unit;
  fallback Generate Template / Upload Sendiri bila kuota habis/gagal.
- Screenshot: `sample/editor-flyer-generate-ai.png`, hasil AI contoh `sample/hasil-generate-ai-seminar.jpg`.
  Catatan: browser di VM pengujian tidak bisa membuka internet langsung (proxy), jadi gambar contoh
  diambil lewat endpoint yang sama lalu ditampilkan di editor untuk screenshot; di HP/TV berinternet
  tombol Generate Gambar AI memuatnya langsung.

## Arsip Saya per user (ditambah 31 Des 2026)
- Panel Arsip Saya di admin tiap user: arsip flyer + informasi milik user itu saja.
- Tombol per item: On/Off (tampil/sembunyi di display), Edit (muat ke editor), Hapus, Post Ulang
  (aktifkan lagi + naik urutan teratas). Display hanya memutar flyer ON dan informasi ON.
- Versi resmi: kolom Aktif di sheet Flyer_<UNIT>/Informasi_<UNIT>.
- Screenshot: `sample/arsip-saya.png` (ada contoh ON dan OFF).

### Pengelompokan arsip per bulan-tahun (ditambah 31 Des 2026)
- Arsip Saya tiap user dikelompokkan berdasarkan bulan-tahun (mis. Desember 2026, November 2026),
  kelompok dan item di dalamnya urut tanggal terbaru; tiap item menampilkan tanggalnya.
- Kelompok bulan bisa dibuka/tutup (klik nama bulan); dua kelompok terbaru terbuka secara bawaan.
- Flyer dan informasi digabung dalam kelompok bulan yang sama, diberi label FLYER/INFORMASI,
  tetap ada On/Off, Edit, Hapus, Post Ulang, dan hanya arsip user yang login.
- Flyer baru dan Post Ulang memakai tanggal hari ini, jadi masuk kelompok bulan berjalan paling atas.
- Versi resmi: kolom Tanggal di sheet Flyer_<UNIT>/Informasi_<UNIT>.
- Screenshot terbaru: `sample/arsip-saya.png` (Desember 2026: 4 arsip, November 2026: 2 arsip).
