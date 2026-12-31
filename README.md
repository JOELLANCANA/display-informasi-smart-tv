# Display Informasi Smart TV

Aplikasi display informasi untuk Smart TV / Android TV / HP Android:
flyer teks, flyer gambar, informasi teks panel samping, running text,
jam & tanggal live, dan Panel Admin.

## Database Google Spreadsheet
Data pengumuman/informasi disimpan di Google Spreadsheet Joel
(link menyusul; backend memakai spreadsheet itu, tidak membuat yang lain)
lewat Apps Script (`apps-script/Code.gs`), dengan sheet yang mudah
diedit manual:

- **Flyer** — ID | Aktif | Jenis | Tema | Judul | Isi | Gambar | Urutan
- **Informasi** — ID | Aktif | Tema | Judul | Isi | Urutan
- **Pengaturan** — Kunci | Nilai | Keterangan (nama, sub, logo,
  running text, durasi, panel)

`SPREADSHEET_ID` dan `ADMIN_TOKEN` dipasang di Script Properties.
TV menarik data otomatis tiap 30 detik; perubahan dari Panel Admin
terkirim otomatis ke spreadsheet, dan edit langsung di spreadsheet
tampil di TV. Gambar flyer hasil upload disimpan sebagai file di folder
Drive **FISIP DATABSMART TV**, URL-nya masuk kolom Gambar.
Tanpa endpoint, aplikasi tetap jalan lokal (localStorage).
Langkah setup lengkap: `PETUNJUK-SPREADSHEET-DAN-APK.txt`.

## Web (Vercel)
`index.html` di root — import repo ini ke Vercel, Framework Preset: Other.
Panel Admin: tambahkan `#admin` di akhir URL, lalu login dengan
password admin (password yang sama dengan `ADMIN_TOKEN` di Apps Script;
password login dipakai otomatis saat menyimpan, tanpa tempel token).

## APK Android
Source di `android-app/` (WebView fullscreen landscape, remote TV:
◀ ▶ ganti slide, ▲ login admin, ▼ display; di layar login/admin
tombol arah remote bebas untuk navigasi formulir, Back kembali ke display). Build tanpa Gradle:

```bash
cd android-app && ./build.sh   # perlu JDK 17 + Android SDK platform 34/build-tools 34
```

## Cek update otomatis APK
Aplikasi Android memeriksa versi terbaru saat mulai dan berkala dari sheet
**Pengaturan** (`versi_apk` / `url_apk`) dan cadangan `update.json` di repo
ini. Bila ada versi lebih baru, tampil pemberitahuan **Versi baru tersedia**
dengan tombol **Unduh & Install**; Android tetap meminta konfirmasi Install
sekali (update senyap hanya lewat Play Store/MDM). APK terbaru ada di folder
Drive **FISIP DATABSMART TV**. Cara merilis versi berikutnya:
`PETUNJUK-UPDATE-APK.txt`.


## Multi-Akun v2.0
Daftar akun -> Menunggu Persetujuan -> Super Admin setujui/tolak -> hanya akun Disetujui+Aktif bisa login. Tiap unit punya sheet Flyer_<UNIT>/Informasi_<UNIT>/Pengaturan_<UNIT>, Arsip Saya per bulan-tahun/tanggal (On/Off, Edit, Hapus, Post Ulang), editor Generate Template/AI/Upload. Akun FISIP pertama sudah disetujui dari data lama. Petunjuk deploy: PETUNJUK-MULTI-AKUN.txt.
