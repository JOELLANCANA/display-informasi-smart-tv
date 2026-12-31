// Database Display Informasi Smart TV - Google Spreadsheet
// Versi bersih ASCII (aman paste ulang dari file ZIP).
// Data pengumuman/informasi disimpan di spreadsheet Joel (link menyusul).
// Cara pakai:
//   1. Project Settings > Script Properties, tambahkan:
//        SPREADSHEET_ID = ID spreadsheet dari link Joel
//          (bagian di antara /d/ dan /edit pada URL spreadsheet)
//        ADMIN_TOKEN    = token admin pilihan Joel (jangan kirim lewat chat)
//   2. Jalankan fungsi setup() sekali > Allow. Sheet Flyer, Informasi,
//      dan Pengaturan dibuat/dilengkapi di spreadsheet itu (tidak membuat
//      spreadsheet baru).
//   3. Deploy > New deployment > Web app > Execute as: Me,
//      Who has access: Anyone. Salin URL /exec ke Panel Admin aplikasi.
// Folder Drive "FISIP DATABSMART TV" hanya dipakai menyimpan file gambar
// flyer hasil upload (sel spreadsheet tidak muat gambar besar); URL gambar
// tersimpan di kolom Gambar sheet Flyer. Semua data teks ada di spreadsheet.
const FOLDER_ID = '1VLg6Nw8pCqCdcIUy9z3deKa78Fz5SlhK'; // FISIP DATABSMART TV
const SPREADSHEET_ID = ''; // boleh diisi di sini, atau lewat Script Properties (disarankan)

const HEAD_FLYER = ['ID', 'Aktif', 'Jenis', 'Tema', 'Judul', 'Isi', 'Gambar', 'Urutan'];
const HEAD_INFO = ['ID', 'Aktif', 'Tema', 'Judul', 'Isi', 'Urutan'];
const HEAD_SETTING = ['Kunci', 'Nilai', 'Keterangan'];
const SETTING_AWAL = [
  ['nama', 'UIN Ar-Raniry Banda Aceh', 'Nama instansi di layar TV'],
  ['sub', 'Display Informasi', 'Sub judul di bawah nama instansi'],
  ['logo', 'UIN', 'Teks logo bulat (singkatan, maks 5 huruf)'],
  ['running', 'Selamat datang. Jaga kebersihan dan ketertiban lingkungan kampus.', 'Running text di bagian bawah layar'],
  ['durasi', 8, 'Durasi tiap slide flyer (detik)'],
  ['panel', 'YA', 'Tampilkan panel informasi samping: YA / TIDAK'],
  ['versi_apk', '', 'Versi APK terbaru yang diterbitkan, contoh 1.5'],
  ['url_apk', '', 'URL unduh APK terbaru (file di folder Drive FISIP DATABSMART TV)'],
];
const FLYER_AWAL = [
  ['c1', 'YA', 'flyer', 'emerald', 'Selamat Datang', 'di UIN Ar-Raniry Banda Aceh\nKampus Islam, Rahmatan Lil Alamin', '', 1],
  ['c2', 'YA', 'flyer', 'navy', 'Pendaftaran Admin TTE & SRIKANDI', 'Setiap unit kerja mengusulkan:\n1 Admin TTE dan 1 Admin TU Aplikasi SRIKANDI\npendaftaran-admin-tte-srikandi.vercel.app', '', 2],
  ['c3', 'YA', 'flyer', 'marun', 'Sertifikat Bimtek SRIKANDI', 'Peserta Bimtek dapat generate dan mengunduh\nsertifikat (PDF 2 sisi / JPG) secara online.', '', 3],
];
const INFO_AWAL = [
  ['c4', 'YA', 'emerald', 'Jam Layanan', 'Senin - Jumat\n08.00 - 16.30 WIB', 1],
  ['c5', 'YA', 'emerald', 'Pengumuman', 'Surat resmi dan pengumuman terbaru tersedia pada menu Pengumuman website pendaftaran.', 2],
  ['c6', 'YA', 'emerald', 'Tertib Administrasi', 'Gunakan E-mail Kemenag (@kemenag.go.id) untuk layanan persuratan elektronik.', 3],
];

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'health';
    if (action === 'load') return json_({ ok: true, data: baca_(), updated: waktuUbah_() });
    return json_({
      ok: true, app: 'display-informasi-smart-tv', versi: 2,
      database: 'Google Spreadsheet',
      spreadsheetTerpasang: !!idSpreadsheet_(),
      sheet: ['Flyer', 'Informasi', 'Pengaturan'],
    });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.action === 'load') return json_({ ok: true, data: baca_(), updated: waktuUbah_() });
    if (b.action === 'login') {
      cekToken_(b);
      return json_({ ok: true, login: true });
    }
    if (b.action === 'save') {
      cekToken_(b);
      if (!b.data || !b.data.setting || !Array.isArray(b.data.items)) throw new Error('Data display tidak valid');
      tulis_(b.data);
      return json_({ ok: true, tersimpan: true, updated: waktuUbah_() });
    }
    return json_({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
  finally { lock.releaseLock(); }
}

// Jalankan sekali dari editor Apps Script. Memakai spreadsheet Joel yang
// ID-nya dipasang di Script Properties; TIDAK membuat spreadsheet baru.
function setup() {
  const ss = spreadsheet_();
  siapkanSheet_(ss, 'Flyer', HEAD_FLYER, FLYER_AWAL, [10, 8, 10, 12, 42, 60, 42, 9]);
  siapkanSheet_(ss, 'Informasi', HEAD_INFO, INFO_AWAL, [10, 8, 12, 34, 64, 9]);
  siapkanSheet_(ss, 'Pengaturan', HEAD_SETTING, SETTING_AWAL, [16, 70, 52]);
  pastikanSetting_(ss);
  return 'Database spreadsheet siap: ' + ss.getName() + ' - sheet Flyer, Informasi, Pengaturan. URL: ' + ss.getUrl();
}

function idSpreadsheet_() {
  var nilai = String(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID || '').trim();
  var cocok = nilai.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return cocok ? cocok[1] : nilai;
}

function spreadsheet_() {
  const id = idSpreadsheet_();
  if (!id) throw new Error('SPREADSHEET_ID belum dipasang. Isi di Project Settings > Script Properties dengan ID dari link spreadsheet Joel.');
  return SpreadsheetApp.openById(id);
}

function siapkanSheet_(ss, nama, header, awal, lebar) {
  let sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    if (awal.length) sh.getRange(2, 1, awal.length, header.length).setValues(awal);
  } else {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
  }
  sh.getRange(1, 1, 1, header.length)
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#0b6b4f');
  sh.setFrozenRows(1);
  lebar.forEach(function (w, i) { sh.setColumnWidth(i + 1, w * 7); });
  const maxRow = Math.max(sh.getLastRow(), 2);
  sh.getRange(2, 1, maxRow - 1, header.length).setWrap(true).setVerticalAlignment('top');
  return sh;
}

// Tambahkan baris Pengaturan yang belum ada (mis. versi_apk/url_apk pada
// spreadsheet lama) tanpa mengubah nilai yang sudah diisi.
function pastikanSetting_(ss) {
  const sh = sheet_(ss, 'Pengaturan');
  const ada = {};
  sh.getDataRange().getValues().slice(1).forEach(function (r) {
    const k = String(r[0] || '').trim(); if (k) ada[k] = true;
  });
  SETTING_AWAL.forEach(function (r) { if (!ada[r[0]]) sh.appendRow(r); });
}

function sheet_(ss, nama) {
  const sh = ss.getSheetByName(nama);
  if (!sh) throw new Error('Sheet ' + nama + ' belum ada - jalankan setup() dulu');
  return sh;
}

function aktif_(v) {
  var nilai = String(v == null ? 'YA' : v).trim().toUpperCase();
  var mati = ['TIDAK', 'NO', 'FALSE', '0'];
  return mati.indexOf(nilai) === -1;
}

function baca_() {
  const ss = spreadsheet_();
  const setting = { nama: '', sub: '', logo: 'TV', running: '', durasi: 8, panel: true, versi_apk: '', url_apk: '' };
  sheet_(ss, 'Pengaturan').getDataRange().getValues().slice(1).forEach(function (r) {
    const k = String(r[0] || '').trim();
    if (!k) return;
    if (k === 'durasi') setting.durasi = Math.min(120, Math.max(3, Number(r[1]) || 8));
    else if (k === 'panel') setting.panel = aktif_(r[1]);
    else if (k in setting) setting[k] = String(r[1] == null ? '' : r[1]);
  });
  const flyer = sheet_(ss, 'Flyer').getDataRange().getValues().slice(1)
    .filter(function (r) { return aktif_(r[1]) && (String(r[4] || '').trim() || String(r[5] || '').trim() || String(r[6] || '').trim()); })
    .map(function (r, i) {
      return {
        id: String(r[0] || ('f' + (i + 1))),
        jenis: String(r[2] || 'flyer').trim().toLowerCase() === 'gambar' ? 'gambar' : 'flyer',
        tema: String(r[3] || 'emerald').trim() || 'emerald',
        judul: String(r[4] || ''), isi: String(r[5] || ''),
        gambar: urlGambarLangsung_(String(r[6] || '').trim()),
        urutan: Number(r[7]) || (i + 1),
      };
    });
  const info = sheet_(ss, 'Informasi').getDataRange().getValues().slice(1)
    .filter(function (r) { return aktif_(r[1]) && (String(r[3] || '').trim() || String(r[4] || '').trim()); })
    .map(function (r, i) {
      return {
        id: String(r[0] || ('i' + (i + 1))), jenis: 'info',
        tema: String(r[2] || 'emerald').trim() || 'emerald',
        judul: String(r[3] || ''), isi: String(r[4] || ''), gambar: '',
        urutan: Number(r[5]) || (i + 1),
      };
    });
  const urut = function (a, b) { return a.urutan - b.urutan; };
  flyer.sort(urut); info.sort(urut);
  const items = flyer.concat(info).map(function (it) { delete it.urutan; return it; });
  return { setting: setting, items: items };
}

function tulis_(data) {
  const ss = spreadsheet_();
  siapkanSheet_(ss, 'Flyer', HEAD_FLYER, [], [10, 8, 10, 12, 42, 60, 42, 9]);
  siapkanSheet_(ss, 'Informasi', HEAD_INFO, [], [10, 8, 12, 34, 64, 9]);
  siapkanSheet_(ss, 'Pengaturan', HEAD_SETTING, [], [16, 70, 52]);

  const flyer = [], info = [];
  data.items.forEach(function (it) {
    if (it.jenis === 'info') {
      info.push([String(it.id || ''), 'YA', String(it.tema || 'emerald'),
        String(it.judul || ''), String(it.isi || ''), info.length + 1]);
    } else {
      flyer.push([String(it.id || ''), 'YA', it.jenis === 'gambar' ? 'gambar' : 'flyer',
        String(it.tema || 'emerald'), String(it.judul || ''), String(it.isi || ''),
        gambarUntukSheet_(it), flyer.length + 1]);
    }
  });
  gantiIsi_(sheet_(ss, 'Flyer'), HEAD_FLYER.length, flyer);
  gantiIsi_(sheet_(ss, 'Informasi'), HEAD_INFO.length, info);

  const s = data.setting;
  const lama = baca_().setting;
  if (!s.versi_apk) s.versi_apk = lama.versi_apk;
  if (!s.url_apk) s.url_apk = lama.url_apk;
  const nilai = {
    nama: s.nama || '', sub: s.sub || '', logo: s.logo || 'TV',
    running: s.running || '', durasi: Number(s.durasi) || 8,
    panel: s.panel === false ? 'TIDAK' : 'YA',
    versi_apk: s.versi_apk || '', url_apk: s.url_apk || '',
  };
  const ket = {};
  SETTING_AWAL.forEach(function (r) { ket[r[0]] = r[2]; });
  const barisSetting = Object.keys(nilai).map(function (k) { return [k, nilai[k], ket[k] || '']; });
  gantiIsi_(sheet_(ss, 'Pengaturan'), HEAD_SETTING.length, barisSetting);
}

function gantiIsi_(sh, kolom, baris) {
  const lama = sh.getLastRow();
  if (lama > 1) sh.getRange(2, 1, lama - 1, kolom).clearContent();
  if (baris.length) {
    sh.getRange(2, 1, baris.length, kolom).setValues(baris)
      .setWrap(true).setVerticalAlignment('top');
  }
}


// URL uc?export=view sering gagal dimuat WebView TV (redirect/cookie),
// jadi gambar Drive selalu diberikan sebagai URL langsung lh3.
function urlGambarLangsung_(url) {
  var u = String(url || '').trim();
  if (!u || u.indexOf('data:') === 0) return u;
  var m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) ||
          u.match(/[?&]id=([\w-]+)/) ||
          u.match(/googleusercontent\.com\/d\/([\w-]+)/);
  return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w1920' : u;
}

// Gambar upload (data URL) disimpan sebagai file di folder Drive, URL-nya
// masuk kolom Gambar. Gambar yang sudah berupa URL dibiarkan apa adanya.
function gambarUntukSheet_(it) {
  const g = String(it.gambar || '').trim();
  if (!g) return g;
  if (g.indexOf('data:') !== 0) return urlGambarLangsung_(g);
  const m = g.match(/^data:([^;]+);base64,(.*)$/);
  if (!m) return '';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1],
    'flyer-' + String(it.id || Date.now()) + '.' + (m[1].split('/')[1] || 'png'));
  const f = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://lh3.googleusercontent.com/d/' + f.getId() + '=w1920';
}

function waktuUbah_() {
  const id = idSpreadsheet_();
  if (!id) return null;
  try { return DriveApp.getFileById(id).getLastUpdated().toISOString(); }
  catch (e) { return null; }
}

function cekToken_(b) {
  const token = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (token && String(b.token || '') !== token) throw new Error('Password admin salah');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
