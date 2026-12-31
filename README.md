# Display Informasi Smart TV

Aplikasi display informasi untuk Smart TV / Android TV / HP Android:
flyer teks, flyer gambar, informasi teks panel samping, running text,
jam & tanggal live, dan Panel Admin.

## Database Google Drive
Isi display disimpan sebagai `display-tv-data.json` di folder Drive
**FISIP DATABSMART TV** lewat Apps Script (`apps-script/Code.gs`).
TV menarik data otomatis tiap 30 detik; perubahan admin terkirim otomatis.
Tanpa endpoint, aplikasi tetap jalan lokal (localStorage).
Langkah setup lengkap: `PETUNJUK-DRIVE-DAN-APK.txt`.

## Web (Vercel)
`index.html` di root — import repo ini ke Vercel, Framework Preset: Other.
Panel Admin: tambahkan `#admin` di akhir URL.

## APK Android
Source di `android-app/` (WebView fullscreen landscape, remote TV:
◀ ▶ ganti slide, ▲ admin, ▼ display). Build tanpa Gradle:

```bash
cd android-app && ./build.sh   # perlu JDK 17 + Android SDK platform 34/build-tools 34
```
