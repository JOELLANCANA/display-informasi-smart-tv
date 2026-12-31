// Database Display Informasi Smart TV — Google Drive
// Folder database Joel: "FISIP DATABSMART TV"
const FOLDER_ID = '1VLg6Nw8pCqCdcIUy9z3deKa78Fz5SlhK';
const FILE_NAME = 'display-tv-data.json';
// Token admin (opsional tapi disarankan): Project Settings > Script Properties
//   ADMIN_TOKEN = token pilihan Anda. Isi token yang sama di Panel Admin aplikasi.
//   Jangan kirim token lewat chat.

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'health';
    if (action === 'load') return json_({ ok: true, data: baca_(), updated: waktuFile_() });
    return json_({ ok: true, app: 'display-informasi-smart-tv', versi: 1, database: 'Google Drive', folder: 'FISIP DATABSMART TV', file: FILE_NAME });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.action === 'load') return json_({ ok: true, data: baca_(), updated: waktuFile_() });
    if (b.action === 'save') {
      cekToken_(b);
      if (!b.data || !b.data.setting || !Array.isArray(b.data.items)) throw new Error('Data display tidak valid');
      const teks = JSON.stringify(b.data);
      if (teks.length > 8000000) throw new Error('Data terlalu besar (gambar flyer terlalu banyak/besar)');
      const f = file_(true);
      f.setContent(teks);
      return json_({ ok: true, tersimpan: true, updated: f.getLastUpdated().toISOString(), ukuran: teks.length });
    }
    return json_({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
  finally { lock.releaseLock(); }
}

// Jalankan sekali dari editor Apps Script untuk membuat file database di folder Drive.
function setup() {
  const f = file_(true);
  return 'Database siap: ' + FILE_NAME + ' di folder FISIP DATABSMART TV (' + f.getId() + ')';
}

function folder_() { return DriveApp.getFolderById(FOLDER_ID); }

function file_(buat) {
  const it = folder_().getFilesByName(FILE_NAME);
  if (it.hasNext()) return it.next();
  if (!buat) return null;
  return folder_().createFile(FILE_NAME, 'null', MimeType.PLAIN_TEXT);
}

function baca_() {
  const f = file_(false);
  if (!f) return null;
  const teks = f.getBlob().getDataAsString().trim();
  if (!teks || teks === 'null') return null;
  return JSON.parse(teks);
}

function waktuFile_() {
  const f = file_(false);
  return f ? f.getLastUpdated().toISOString() : null;
}

function cekToken_(b) {
  const token = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (token && String(b.token || '') !== token) throw new Error('Token admin salah');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
