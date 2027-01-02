// Database Display Informasi Smart TV Multi-Akun - Google Spreadsheet
// Versi bersih ASCII (aman paste ulang dari file ZIP). Backend versi 21 (QA menyeluruh: baca pengaturan broadcast sekali, cari baris Gambar/Video_Data dengan TextFinder, URL video confirm=t, gambar data tidak valid ditolak ramah; versi 20 perbaikan izin DriveApp video: folder lama ditolak scope -> buat file Drive milik aplikasi -> fallback Video_Data di spreadsheet; upload video MP4 maks 2 menit/20MB ke Drive, putar bergantian flyer; efek transisi flyer slide/zoom/fade/merge/flip/ken burns per admin unit + transisi broadcast Super Admin; kunci cepat: gambar diproses sebelum kunci, antre ramah; teks header judul/subjudul per admin unit tersinkron ke akun/Super Admin; Super Admin reset konten semua unit+broadcast atau unit tertentu dengan backup; target display v12, cadangan gambar v11 tetap).
// Satu spreadsheet induk, data tiap unit terpisah:
//   Akun, Flyer_<UNIT>, Informasi_<UNIT>, Pengaturan_<UNIT>
// Sheet lama Flyer/Informasi/Pengaturan dipertahankan sebagai cermin akun
// FISIP agar TV versi lama tetap menampilkan data yang sama.
//
// Script Properties yang dipakai:
//   SPREADSHEET_ID       = ID spreadsheet database (sudah terpasang)
//   ADMIN_TOKEN          = password admin FISIP lama (sudah terpasang;
//                          saat setup() diubah menjadi hash akun fisip)
//   SUPER_ADMIN_PASSWORD = opsional; bila kosong, password Super Admin
//                          memakai ADMIN_TOKEN lama yang sudah terpasang
//                          (atau SUPER_ADMIN_HASH = SHA-256 hex password itu)
//   SESSION_SECRET       = dibuat otomatis oleh setup() bila belum ada
// Jangan kirim password/token lewat chat.
const FOLDER_ID = '1VLg6Nw8pCqCdcIUy9z3deKa78Fz5SlhK'; // FISIP DATABSMART TV
const SPREADSHEET_ID = '';

// Memo per-eksekusi + CacheService: request display tidak membuka spreadsheet
// dan membaca sheet Akun berulang-ulang.
var _ssMemo = null, _akunMemo = null, _secretMemo = null, _adminTokenMemo = undefined, _gambarMemo = {};
function cache_() { try { return CacheService.getScriptCache(); } catch (e) { return null; } }
function hapusCacheAkun_() {
  _akunMemo = null;
  const c = cache_(); if (c) { try { c.remove('akun_v8'); } catch (e) {} }
}

const HEAD_AKUN = ['Username','Nama Unit','Penanggung Jawab','Email/HP','Nama Header','Warna Tema','Status','Aktif','PasswordHash','Salt','Tanggal Daftar','Disetujui Oleh','Tanggal Disetujui','TokenHash','TokenSalt','TokenVersi'];
const HEAD_FLYER = ['ID','Aktif','Jenis','Tema','Judul','Isi','Gambar','Urutan','Tanggal','Label'];
const HEAD_INFO = ['ID','Aktif','Tema','Judul','Isi','Urutan','Tanggal'];
const HEAD_SETTING = ['Kunci','Nilai','Keterangan'];
const HEAD_FLYER_BC = HEAD_FLYER.concat(['Tujuan']);
const HEAD_INFO_BC = HEAD_INFO.concat(['Tujuan']);
const HEAD_FLYER_LAMA = HEAD_FLYER.slice(0,8);
const HEAD_INFO_LAMA = HEAD_INFO.slice(0,6);

const SETTING_KET = {
  nama:'Nama tampil di header display', sub:'Sub judul di bawah nama header',
  logo:'Logo resmi UIN Ar-Raniry (tetap)', running:'Running text di bagian bawah layar',
  durasi:'Durasi tiap slide flyer (detik)', panel:'Tampilkan panel informasi samping: YA / TIDAK',
  warna:'Warna tema display unit', gelap:'Warna gelap gradasi display unit',
  badge:'Label kecil pada flyer teks', transisi_flyer:'Efek transisi flyer unit: slide, zoom, fade, merge, flip, kenburns', transisi_broadcast:'Efek transisi flyer broadcast Super Admin: slide, zoom, fade, merge, flip, kenburns', tema_broadcast:'Tema latar broadcast Super Admin: kosong=ikuti unit, aurora, senja, samudra, zamrud', tema_gerak:'Tema latar bergerak display: kosong/klasik, aurora, senja, samudra, zamrud', running_aktif:'Running text unit tampil: YA / TIDAK',
  running_broadcast:'Running text broadcast Super Admin untuk semua TV',
  running_broadcast_aktif:'Running text broadcast tampil: YA / TIDAK',
  running_broadcast_tujuan:'Tujuan running text broadcast: SEMUA atau daftar username unit dipisah koma', versi_apk:'Versi APK terbaru yang diterbitkan',
  url_apk:'URL unduh APK terbaru (file di folder Drive FISIP DATABSMART TV)'
};

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'health';
    if (action === 'load') {
      const username = usernameBersih_((e.parameter && e.parameter.akun) || '');
      if (!username || username === 'fisip') {
        return json_({ ok:true, data:denganBroadcast_(bacaLegacy_(), 'fisip'), akun:akunPublik_(cariAkun_('fisip') || akunFisipBawaan_()), updated:Date.now() });
      }
      const akunGet = akunWajibAktif_(username);
      return json_({ ok:true, data:denganBroadcast_(bacaUnit_(username, true, akunGet), username), akun:akunPublik_(akunGet), updated:Date.now() });
    }
    if (action === 'accounts') return json_({ ok:true, akun:daftarAkunPublik_() });
    return json_({
      ok:true, app:'display-informasi-smart-tv', versi:21, qaMenyeluruh:true, videoMp4:true, videoDriveFallback:true, transisiFlyer:true, temaBroadcast:true, kunciCepat:true, antreOtomatis:true, simpanCepat:true, temaGerak:true, headerUnit:true, resetKonten:true, targetDisplay:true, driveFallback:true, multiAkun:true, tokenDisplay:true, token4Karakter:true, dashboardAkunLengkap:true, tokenCepat:true, tokenTersimpan:true, runningText:true,
      database:'Google Spreadsheet', spreadsheetTerpasang:!!idSpreadsheet_(),
      sheet:['Akun','Flyer_<UNIT>','Informasi_<UNIT>','Pengaturan_<UNIT>','Flyer','Informasi','Pengaturan']
    });
  } catch (err) { return json_({ ok:false, error:String(err.message || err) }); }
}

const AKSI_TULIS = { register:1, login:1, save:1, super_login:1, super_decide:1,
  super_toggle:1, super_edit:1, super_delete:1,
  super_broadcast_save:1, super_running_save:1, super_transisi_save:1, super_tema_broadcast_save:1, super_reset_konten:1, change_password:1, my_token_reset:1, super_token_reset:1 };
  // Aksi baca (admin_load/my_token/super_list/super_broadcast_load) TANPA lock:
  // polling panel Super Admin tidak lagi mengantrekan simpan broadcast.
function doPost(e) {
  // Aksi baca (display_login/display_load/accounts) TANPA lock: TV yang
  // refresh tiap 30 detik tidak lagi mengantrekan pemeriksaan token.
  let lock = null;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(b.action || '');
    // Gambar (upload Drive / unduh AI) diproses SEBELUM mengambil kunci:
    // proses lambat itu tidak lagi menahan hapus/simpan lain sampai timeout
    // "Batas waktu penguncian habis". Autentikasi dicek dulu agar unggahan
    // tanpa sesi sah tidak diproses.
    if (action === 'super_broadcast_save') {
      sesiWajib_(b.token, 'super');
      siapkanGambarItems_(b.items);
    } else if (action === 'save' && b.data && Array.isArray(b.data.items)) {
      const sesiAwal = sesiOpsional_(b.token);
      if (!sesiAwal || sesiAwal.peran !== 'user') cekTokenLegacy_(b);
      siapkanGambarItems_(b.data.items);
    }
    if (AKSI_TULIS[action]) {
      lock = LockService.getScriptLock();
      try {
        lock.waitLock((action === 'save' || action === 'super_broadcast_save' ||
          action === 'super_running_save' || action === 'super_reset_konten') ? 45000 : 25000);
      } catch (eKunci) {
        lock = null;
        return json_({ ok:false, sibuk:true,
          error:'Server sedang sibuk menyimpan data lain. Tunggu sebentar lalu coba lagi - data Anda tidak hilang.' });
      }
    }
    if (action === 'load' || action === 'display_load') {
      let username = usernameBersih_(b.username || b.akun || 'fisip') || 'fisip';
      const sesiDisplay = sesiOpsional_(b.token);
      if (sesiDisplay && sesiDisplay.peran === 'user') {
        const akunSesi = akunWajibAktif_(sesiDisplay.username);
        // Token tersimpan di TV: bila token sudah dibuat ulang, sesi lama
        // ditolak agar TV membersihkan simpanan dan meminta token baru.
        if (sesiDisplay.tokenVersi && sesiDisplay.tokenVersi !== akunSesi.tokenVersi) {
          throw new Error('Token Verifikasi Display sudah dibuat ulang. Masukkan token baru di TV.');
        }
        username = sesiDisplay.username;
      }
      if (username === 'fisip') return json_({ ok:true, data:denganBroadcast_(bacaLegacy_(), 'fisip'), akun:akunPublik_(cariAkun_('fisip') || akunFisipBawaan_()), updated:Date.now() });
      const akunMuat = akunWajibAktif_(username);
      return json_({ ok:true, data:denganBroadcast_(bacaUnit_(username, true, akunMuat), username), akun:akunPublik_(akunMuat), updated:Date.now() });
    }
    if (action === 'accounts') return json_({ ok:true, akun:daftarAkunPublik_() });
    if (action === 'register') return json_({ ok:true, akun:daftarAkun_(b) });
    if (action === 'login') {
      // Kompatibilitas versi lama: {action:'login', token:'...'}
      if (!b.username && b.token) { cekTokenLegacy_(b); return json_({ ok:true, login:true, legacy:true }); }
      return json_(loginAkun_(b));
    }
    if (action === 'admin_load') {
      const sesi = sesiWajib_(b.token, 'user');
      const akunSaya=akunWajibAktif_(sesi.username); pastikanToken_(akunSaya); return json_({ ok:true, data:bacaUnit_(sesi.username, false, akunSaya), akun:akunPublik_(akunSaya), tokenDisplay:tokenUntukAkun_(akunSaya), updated:Date.now() });
    }
    if (action === 'save') {
      if (!b.data || !b.data.setting || !Array.isArray(b.data.items)) throw new Error('Data display tidak valid');
      const sesi = sesiOpsional_(b.token);
      if (sesi && sesi.peran === 'user') {
        tulisUnit_(sesi.username, b.data);
        return json_({ ok:true, tersimpan:true, username:sesi.username, updated:Date.now() });
      }
      // Simpan versi lama (TV/admin lama akun FISIP).
      cekTokenLegacy_(b);
      tulisLegacy_(b.data);
      return json_({ ok:true, tersimpan:true, username:'fisip', legacy:true, updated:Date.now() });
    }
    if (action === 'super_login') return json_(loginSuper_(b));
    if (action === 'super_list') { sesiWajib_(b.token, 'super'); return json_({ ok:true, akun:daftarAkunSuper_() }); }
    if (action === 'super_decide') { sesiWajib_(b.token, 'super'); return json_({ ok:true, akun:putuskanAkun_(b) }); }
    if (action === 'super_toggle') { sesiWajib_(b.token, 'super'); return json_({ ok:true, akun:toggleAkun_(b) }); }
    if (action === 'super_reset') { sesiWajib_(b.token, 'super'); return json_(resetPasswordAkun_(b)); }
    if (action === 'super_edit') { sesiWajib_(b.token, 'super'); return json_({ ok:true, akun:editAkun_(b) }); }
    if (action === 'super_delete') { sesiWajib_(b.token, 'super'); return json_({ ok:true, akun:hapusAkun_(b) }); }
    if (action === 'super_broadcast_load') { sesiWajib_(b.token, 'super'); const pbMuat = bacaPengaturanBroadcast_(); return json_({ ok:true, items:bacaBroadcast_(false), runningBroadcast:{ teks:pbMuat.teks, aktif:pbMuat.aktif, tujuan:pbMuat.tujuan }, transisiBroadcast:pbMuat.transisi, temaBroadcast:pbMuat.tema }); }
    if (action === 'super_running_save') { sesiWajib_(b.token, 'super'); return json_({ ok:true, runningBroadcast:tulisRunningBroadcast_(b) }); }
    if (action === 'super_transisi_save') { sesiWajib_(b.token, 'super'); return json_({ ok:true, transisiBroadcast:tulisTransisiBroadcast_(b) }); }
    if (action === 'super_tema_broadcast_save') { sesiWajib_(b.token, 'super'); return json_({ ok:true, temaBroadcast:tulisTemaBroadcast_(b) }); }
    if (action === 'super_broadcast_save') { sesiWajib_(b.token, 'super'); return json_({ ok:true, items:tulisBroadcast_(b.items) }); }
    if (action === 'super_reset_konten') { sesiWajib_(b.token, 'super'); return json_(resetKontenSuper_(b)); }
    if (action === 'change_password') { const sesi=sesiWajib_(b.token,'user'); return json_(gantiPasswordSendiri_(sesi.username,b)); }
    if (action === 'display_login') return json_(loginDisplay_(b));
    if (action === 'my_token') { const sesi=sesiWajib_(b.token,'user'); const a=akunWajibAktif_(sesi.username); pastikanToken_(a); return json_({ ok:true, tokenDisplay:tokenUntukAkun_(a), akun:akunPublik_(a) }); }
    if (action === 'my_token_reset') { const sesi=sesiWajib_(b.token,'user'); return json_(resetTokenAkun_(sesi.username)); }
    if (action === 'super_token_reset') { sesiWajib_(b.token,'super'); return json_(resetTokenAkun_(b.username, true)); }
    return json_({ ok:false, error:'Aksi tidak dikenal' });
  } catch (err) {
    const pesan = String(err.message || err);
    if (/penguncian|lock/i.test(pesan)) return json_({ ok:false, sibuk:true,
      error:'Server sedang sibuk menyimpan data lain. Tunggu sebentar lalu coba lagi - data Anda tidak hilang.' });
    return json_({ ok:false, error:pesan });
  }
  finally { if (lock) lock.releaseLock(); }
}

// Jalankan sekali sesudah paste Code.gs ini. Membuat sheet Akun dan sheet
// per unit FISIP dari data lama, tanpa menghapus data display yang berjalan.
function setup() {
  const ss = spreadsheet_();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SESSION_SECRET')) {
    props.setProperty('SESSION_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  hapusCacheAkun_();
  const cSetup = cache_(); if (cSetup) { try { cSetup.remove('struktur_v8'); } catch (e) {} }
  pastikanStruktur_(ss, true);
  const superSiap = !!(props.getProperty('SUPER_ADMIN_PASSWORD') || props.getProperty('SUPER_ADMIN_HASH') || props.getProperty('ADMIN_TOKEN'));
  return 'Database multi-akun siap: ' + ss.getName() +
    ' - sheet Akun, Flyer_FISIP, Informasi_FISIP, Pengaturan_FISIP. ' +
    (superSiap ? 'Password Super Admin sudah terpasang.' :
      'PERINGATAN: SUPER_ADMIN_PASSWORD dan ADMIN_TOKEN belum terpasang, Super Admin belum bisa login.') +
    ' URL: ' + ss.getUrl();
}

function pastikanStruktur_(ss, paksa) {
  // Jalur cepat: struktur sudah pernah disiapkan -> jangan format ulang
  // 6 sheet pada setiap request (ini penyebab utama token lambat).
  if (!paksa) {
    const c = cache_();
    if (c) { try { if (c.get('struktur_v8')) return cariAkun_('fisip'); } catch (e) {} }
  }
  ss = ss || spreadsheet_();
  siapkanSheet_(ss, 'Flyer', HEAD_FLYER_LAMA, [], [10,8,10,12,42,60,42,9]);
  siapkanSheet_(ss, 'Informasi', HEAD_INFO_LAMA, [], [10,8,12,34,64,9]);
  siapkanSheet_(ss, 'Pengaturan', HEAD_SETTING, [], [16,70,52]);
  siapkanSheet_(ss, 'Akun', HEAD_AKUN, [], [16,38,30,30,38,14,16,10,34,20,16,20,18,34,20,11]);
  siapkanSheet_(ss, 'Gambar_Data', ['ID','Urutan','Mime','Data'], [], [28,10,16,60]);
  siapkanSheet_(ss, 'Flyer_BROADCAST', HEAD_FLYER_BC, [], [16,8,10,12,42,60,42,9,14,22,30]);
  siapkanSheet_(ss, 'Informasi_BROADCAST', HEAD_INFO_BC, [], [16,8,12,34,64,9,14,30]);
  siapkanSheet_(ss, 'Pengaturan_BROADCAST', HEAD_SETTING, [], [26,70,52]);
  let fisip = cariAkun_('fisip');
  if (!fisip) {
    fisip = akunFisipBawaan_();
    sheet_(ss, 'Akun').appendRow(barisAkun_(fisip));
    hapusCacheAkun_();
    fisip = cariAkun_('fisip');
  }
  // Password admin FISIP lama menjadi password akun fisip (hash saja).
  const tokenLama = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (tokenLama && !fisip.passwordHash) {
    fisip.salt = Utilities.getUuid();
    fisip.passwordHash = hashPassword_(tokenLama, fisip.salt);
    simpanAkun_(fisip);
  }
  pastikanSheetUnit_(ss, fisip);
  semuaAkun_().forEach(function (a) { pastikanToken_(a); });
  // Migrasi data lama ke sheet FISIP hanya bila sheet unit masih kosong.
  const shFlyer = sheet_(ss, 'Flyer_FISIP');
  if (shFlyer.getLastRow() <= 1 && sheet_(ss, 'Flyer').getLastRow() > 1) {
    const data = bacaLegacy_(true);
    tulisUnit_('fisip', data, true);
  }
  const cAkhir = cache_();
  if (cAkhir) { try { cAkhir.put('struktur_v8', '1', 21600); } catch (e) {} }
  return fisip;
}

function akunFisipBawaan_() {
  return {
    username:'fisip', unit:'Fakultas Ilmu Sosial dan Ilmu Pemerintahan',
    pj:'Admin FISIP', kontak:'', header:'UIN Ar-Raniry Banda Aceh',
    warna:'#0a7a4b', status:'Disetujui', aktif:true, passwordHash:'', salt:'',
    tanggalDaftar:tanggalHariIni_(), disetujuiOleh:'Super Admin',
    tanggalDisetujui:tanggalHariIni_(), tokenHash:'', tokenSalt:'', tokenVersi:1, baris:0
  };
}

function idSpreadsheet_() {
  var nilai = String(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID || '').trim();
  var cocok = nilai.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return cocok ? cocok[1] : nilai;
}
function spreadsheet_() {
  if (_ssMemo) return _ssMemo;
  const id = idSpreadsheet_();
  if (!id) throw new Error('SPREADSHEET_ID belum dipasang di Script Properties.');
  _ssMemo = SpreadsheetApp.openById(id);
  return _ssMemo;
}
function sheet_(ss, nama) {
  const sh = ss.getSheetByName(nama);
  if (!sh) throw new Error('Sheet ' + nama + ' belum ada - jalankan setup() dulu');
  return sh;
}
function siapkanSheet_(ss, nama, header, awal, lebar) {
  let sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    if (awal && awal.length) sh.getRange(2, 1, awal.length, header.length).setValues(awal);
  } else {
    const kepala = sh.getRange(1, 1, 1, header.length).getValues()[0];
    const sama = header.every(function (h, i) { return String(kepala[i] || '') === h; });
    if (sama) return sh; // sudah rapi: tanpa tulis/format ulang
    sh.getRange(1, 1, 1, header.length).setValues([header]);
  }
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setFontColor('#ffffff').setBackground('#064e33');
  sh.setFrozenRows(1);
  (lebar || []).forEach(function (w, i) { sh.setColumnWidth(i + 1, w * 7); });
  return sh;
}
function gantiIsi_(sh, kolom, baris) {
  const lama = sh.getLastRow();
  if (lama > 1) sh.getRange(2, 1, lama - 1, Math.max(kolom, sh.getLastColumn())).clearContent();
  if (baris.length) sh.getRange(2, 1, baris.length, kolom).setValues(baris).setWrap(true).setVerticalAlignment('top');
}

/* ---------------- AKUN ---------------- */
function usernameBersih_(u) {
  return String(u || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
}
function kodeUnit_(username) { return usernameBersih_(username).toUpperCase(); }
function namaSheetUnit_(jenis, username) { return jenis + '_' + kodeUnit_(username); }
function barisAkun_(a) {
  return [a.username, a.unit, a.pj, a.kontak, a.header, a.warna, a.status,
    a.aktif ? 'YA' : 'TIDAK', a.passwordHash || '', a.salt || '',
    a.tanggalDaftar || '', a.disetujuiOleh || '', a.tanggalDisetujui || '',
    a.tokenHash || '', a.tokenSalt || '', a.tokenVersi || 1];
}
function akunDariBaris_(r, i) {
  return {
    username:usernameBersih_(r[0]), unit:String(r[1] || ''), pj:String(r[2] || ''),
    kontak:String(r[3] || ''), header:String(r[4] || ''), warna:String(r[5] || '#0a7a4b'),
    status:statusNormal_(r[6]), aktif:aktif_(r[7]),
    passwordHash:String(r[8] || ''), salt:String(r[9] || ''),
    tanggalDaftar:tanggalTeks_(r[10]), disetujuiOleh:String(r[11] || ''),
    tanggalDisetujui:tanggalTeks_(r[12]),
    tokenHash:String(r[13] || ''), tokenSalt:String(r[14] || ''),
    tokenVersi:Math.max(1, Number(r[15]) || 1), baris:i + 2
  };
}
function semuaAkun_() {
  if (_akunMemo) return _akunMemo;
  const c = cache_();
  if (c) {
    try {
      const mentah = c.get('akun_v8');
      if (mentah) { _akunMemo = JSON.parse(mentah); return _akunMemo; }
    } catch (e) {}
  }
  const ss = spreadsheet_();
  const sh = ss.getSheetByName('Akun');
  if (!sh) return [];
  const baris = sh.getLastRow();
  _akunMemo = (baris > 1
    ? sh.getRange(2, 1, baris - 1, HEAD_AKUN.length).getValues()
    : []).map(function (r, i) { return akunDariBaris_(r, i); })
    .filter(function (a) { return a.username; });
  if (c) {
    try {
      const teks = JSON.stringify(_akunMemo);
      if (teks.length < 90000) c.put('akun_v8', teks, 60);
    } catch (e) {}
  }
  return _akunMemo;
}
function cariAkun_(username) {
  const u = usernameBersih_(username);
  const daftar = semuaAkun_();
  for (let i = 0; i < daftar.length; i++) if (daftar[i].username === u) return daftar[i];
  return null;
}
function simpanAkun_(a) {
  const sh = sheet_(spreadsheet_(), 'Akun');
  if (a.baris > 1) sh.getRange(a.baris, 1, 1, HEAD_AKUN.length).setValues([barisAkun_(a)]);
  else sh.appendRow(barisAkun_(a));
  hapusCacheAkun_();
}
function akunPublik_(a) {
  if (!a) return null;
  return { username:a.username, unit:a.unit, header:a.header, warna:a.warna,
    status:a.status, aktif:a.aktif };
}
function daftarAkunPublik_() {
  return semuaAkun_().filter(function (a) { return a.status === 'Disetujui' && a.aktif; })
    .map(akunPublik_);
}
function hashMasked_(hash) {
  const h = String(hash || '');
  if (!h) return '';
  return h.length > 18 ? h.slice(0, 10) + '...' + h.slice(-6) : h.slice(0, 4) + '...';
}
// Dashboard Super Admin: semua kolom sheet Akun ditampilkan, password hanya
// hash terpotong (masked) dan token yang sudah di-generate. Fungsi ini hanya
// dipanggil sesudah sesi Super Admin terverifikasi.
function temaGerakBersih_(v) {
  const t = String(v || '').trim().toLowerCase();
  return ['aurora','senja','samudra','zamrud'].indexOf(t) >= 0 ? t : '';
}
function transisiBersih_(v) {
  const t = String(v || '').trim().toLowerCase();
  return ['slide','zoom','fade','merge','flip','kenburns'].indexOf(t) >= 0 ? t : 'fade';
}
function transisiAkun_(a) {
  try {
    if (!a || a.status !== 'Disetujui') return 'fade';
    const sh = spreadsheet_().getSheetByName(namaSheetUnit_('Pengaturan', a.username));
    return sh ? transisiBersih_(bacaSettingSheet_(sh, a).transisi) : 'fade';
  } catch (e) { return 'fade'; }
}
function temaGerakAkun_(a) {
  try {
    if (!a || a.status !== 'Disetujui') return '';
    const sh = spreadsheet_().getSheetByName(namaSheetUnit_('Pengaturan', a.username));
    return sh ? temaGerakBersih_(bacaSettingSheet_(sh, a).temaGerak) : '';
  } catch (e) { return ''; }
}
function daftarAkunSuper_() {
  return semuaAkun_().map(function (a) {
    pastikanToken_(a);
    return { username:a.username, unit:a.unit, pj:a.pj, kontak:a.kontak,
      header:a.header, warna:a.warna, temaGerak:temaGerakAkun_(a), transisi:transisiAkun_(a), status:a.status, aktif:a.aktif,
      passwordHashMasked:hashMasked_(a.passwordHash),
      passwordHashAda:!!a.passwordHash,
      tanggalDaftar:a.tanggalDaftar, disetujuiOleh:a.disetujuiOleh,
      tanggalDisetujui:a.tanggalDisetujui,
      tokenDisplay:tokenUntukAkun_(a), tokenVersi:a.tokenVersi || 1 };
  });
}
function statusNormal_(v) {
  const t = String(v || '').trim().toLowerCase();
  if (t.indexOf('setuju') >= 0 && t.indexOf('menunggu') < 0) return 'Disetujui';
  if (t.indexOf('tolak') >= 0) return 'Ditolak';
  return 'Menunggu';
}
function emailDariKontak_(kontak) {
  const m = String(kontak || '').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return m ? m[0] : '';
}
function passwordSementara_() {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let hasil = '';
  for (let i = 0; i < 10; i++) hasil += huruf.charAt(Math.floor(Math.random() * huruf.length));
  return hasil;
}
// Jalankan sekali di editor Apps Script agar izin kirim email diberikan.
function izinKirimEmail() {
  return 'Sisa kuota email hari ini: ' + MailApp.getRemainingDailyQuota();
}
function resetPasswordAkun_(b) {
  // Kunci hanya saat mengganti hash password; kirim email (lambat) di luar
  // kunci agar tidak menahan hapus/simpan lain.
  let dataReset;
  const lockReset = LockService.getScriptLock();
  try { lockReset.waitLock(25000); }
  catch (eKunci) {
    return { ok:false, sibuk:true,
      error:'Server sedang sibuk menyimpan data lain. Tunggu sebentar lalu coba lagi - data Anda tidak hilang.' };
  }
  try {
    pastikanStruktur_();
    const a = cariAkun_(b.username);
    if (!a) throw new Error('Akun tidak ditemukan.');
    const email = emailDariKontak_(a.kontak);
    if (!email) throw new Error('Email user tidak ditemukan pada data pendaftaran akun ' + a.username + '. Edit akun dan isi email yang benar dulu, password belum direset.');
    const sementara = passwordSementara_();
    a.salt = Utilities.getUuid();
    a.passwordHash = hashPassword_(sementara, a.salt);
    simpanAkun_(a);
    dataReset = { email:email, sementara:sementara, unit:a.unit, pj:a.pj, username:a.username };
  } finally { lockReset.releaseLock(); }
  let terkirim = false, pesan = '';
  try {
    MailApp.sendEmail({
      to: dataReset.email,
      subject: 'Password Baru Akun Display TV - ' + dataReset.unit,
      body: 'Assalamualaikum ' + dataReset.pj + ',\n\n' +
        'Password akun Display Informasi TV unit ' + dataReset.unit + ' telah direset oleh Super Admin.\n\n' +
        'Username: ' + dataReset.username + '\n' +
        'Password sementara: ' + dataReset.sementara + '\n\n' +
        'Silakan login di https://joellancana.github.io/display-informasi-smart-tv/ ' +
        'lalu segera ganti password melalui menu Ganti Password di Panel Admin unit.\n\n' +
        'Wassalamualaikum.'
    });
    terkirim = true;
    pesan = 'Password sementara terkirim ke email ' + dataReset.email;
  } catch (e) {
    pesan = 'Password sudah direset, tetapi email gagal terkirim ke ' + dataReset.email + ': ' + String(e.message || e);
  }
  return { ok:true, terkirim:terkirim, email:dataReset.email, pesan:pesan, akun:daftarAkunSuper_() };
}
function editAkun_(b) {
  pastikanStruktur_();
  const a = cariAkun_(b.username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  a.unit = teksBersih_(b.unit, 120) || a.unit;
  a.pj = teksBersih_(b.pj, 120) || a.pj;
  a.kontak = teksBersih_(b.kontak, 120) || a.kontak;
  a.header = teksBersih_(b.header, 120) || a.header;
  a.warna = warnaBersih_(b.warna || a.warna);
  const status = statusNormal_(b.status || a.status);
  a.status = status;
  a.aktif = status === 'Disetujui' && (b.aktif === true || String(b.aktif).toUpperCase() === 'YA');
  if (status === 'Disetujui' && !a.tanggalDisetujui) {
    a.disetujuiOleh = 'Super Admin'; a.tanggalDisetujui = tanggalHariIni_();
  }
  simpanAkun_(a);
  if (a.status === 'Disetujui') { pastikanSheetUnit_(spreadsheet_(), a, true); pastikanToken_(a);
    const shSet = sheet_(spreadsheet_(), namaSheetUnit_('Pengaturan', a.username));
    const setLama = bacaSettingSheet_(shSet, a); setLama.nama = a.header;
    if (b.temaGerak != null) setLama.temaGerak = temaGerakBersih_(b.temaGerak);
    if (b.transisi != null) setLama.transisi = transisiBersih_(b.transisi);
    tulisSetting_(shSet, setLama, a, false); }
  return daftarAkunSuper_();
}
function hapusAkun_(b) {
  pastikanStruktur_();
  const a = cariAkun_(b.username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  if (a.username === 'fisip') throw new Error('Akun FISIP utama tidak bisa dihapus.');
  const ss = spreadsheet_();
  // Arsipkan sheet unit dengan mengganti nama, tidak menghapus datanya.
  ['Flyer','Informasi','Pengaturan'].forEach(function (jenis) {
    const sh = ss.getSheetByName(namaSheetUnit_(jenis, a.username));
    if (sh) {
      let namaBaru = 'ARSIP_' + namaSheetUnit_(jenis, a.username) + '_' +
        Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmm');
      if (ss.getSheetByName(namaBaru)) namaBaru += '_' + Math.floor(Math.random() * 1000);
      sh.setName(namaBaru.slice(0, 100));
    }
  });
  sheet_(ss, 'Akun').deleteRow(a.baris);
  hapusCacheAkun_();
  return daftarAkunSuper_();
}
function gantiPasswordSendiri_(username, b) {
  const a = akunWajibAktif_(username);
  const lama = String(b.passwordLama || ''), baru = String(b.passwordBaru || '');
  if (baru.length < 6) throw new Error('Password baru minimal 6 karakter.');
  let cocok = false;
  if (a.passwordHash && a.salt) cocok = hashPassword_(lama, a.salt) === a.passwordHash;
  else if (a.username === 'fisip') {
    const tokenLama = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
    cocok = !!tokenLama && lama === tokenLama;
  }
  if (!cocok) throw new Error('Password lama salah.');
  a.salt = Utilities.getUuid();
  a.passwordHash = hashPassword_(baru, a.salt);
  simpanAkun_(a);
  return { ok:true, pesan:'Password berhasil diganti.' };
}
function akunWajibAktif_(username) {
  return akunWajibAktifDari_(cariAkun_(username));
}
function akunWajibAktifDari_(a) {
  if (!a) throw new Error('Akun belum terdaftar. Silakan daftar akun terlebih dahulu.');
  if (a.status === 'Menunggu') throw new Error('Akun masih Menunggu Persetujuan Super Admin, belum bisa login.');
  if (a.status === 'Ditolak') throw new Error('Pendaftaran akun ditolak Super Admin.');
  if (a.status !== 'Disetujui') throw new Error('Akun belum disetujui Super Admin.');
  if (!a.aktif) throw new Error('Akun sedang dinonaktifkan Super Admin.');
  return a;
}
function daftarAkun_(b) {
  pastikanStruktur_();
  const username = usernameBersih_(b.username);
  const unit = teksBersih_(b.unit, 120), pj = teksBersih_(b.pj, 120);
  const kontak = teksBersih_(b.kontak, 120);
  const header = teksBersih_(b.header, 120) || unit.toUpperCase();
  const warna = warnaBersih_(b.warna);
  const password = String(b.password || '');
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error('Username 3-24 karakter: huruf kecil, angka, atau garis bawah.');
  if (username === 'superadmin' || username === 'admin') throw new Error('Username itu tidak bisa dipakai.');
  if (!unit || !pj || !kontak) throw new Error('Lengkapi nama unit, penanggung jawab, dan email/HP.');
  if (password.length < 6) throw new Error('Password minimal 6 karakter.');
  if (cariAkun_(username)) throw new Error('Username sudah dipakai. Pilih username lain.');
  const salt = Utilities.getUuid();
  const a = { username:username, unit:unit, pj:pj, kontak:kontak, header:header,
    warna:warna, status:'Menunggu', aktif:false,
    passwordHash:hashPassword_(password, salt), salt:salt,
    tanggalDaftar:tanggalHariIni_(), disetujuiOleh:'', tanggalDisetujui:'', tokenHash:'', tokenSalt:'', tokenVersi:1, baris:0 };
  sheet_(spreadsheet_(), 'Akun').appendRow(barisAkun_(a));
  hapusCacheAkun_();
  pastikanToken_(cariAkun_(username));
  return akunPublik_(a);
}
function loginAkun_(b) {
  pastikanStruktur_();
  const a = akunWajibAktif_(b.username);
  const password = String(b.password || '');
  let cocok = false;
  if (a.passwordHash && a.salt) cocok = hashPassword_(password, a.salt) === a.passwordHash;
  else if (a.username === 'fisip') {
    const tokenLama = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
    cocok = !!tokenLama && password === tokenLama;
    if (cocok) { a.salt = Utilities.getUuid(); a.passwordHash = hashPassword_(password, a.salt); simpanAkun_(a); }
  }
  if (!cocok) throw new Error('Password salah.');
  pastikanSheetUnit_(spreadsheet_(), a);
  pastikanToken_(a);
  return { ok:true, login:true, token:buatSesi_(a.username, 'user', a.tokenVersi),
    akun:akunPublik_(a), tokenDisplay:tokenUntukAkun_(a), data:bacaUnit_(a.username, false, a) };
}
function loginSuper_(b) {
  pastikanStruktur_();
  const props = PropertiesService.getScriptProperties();
  const password = String(b.password || '');
  const hash = String(props.getProperty('SUPER_ADMIN_HASH') || '').trim().toLowerCase();
  const polos = props.getProperty('SUPER_ADMIN_PASSWORD') || props.getProperty('ADMIN_TOKEN');
  if (!hash && !polos) throw new Error('Password Super Admin belum dipasang di Script Properties.');
  const cocok = hash ? sha256Hex_(password) === hash : password === polos;
  if (!cocok) throw new Error('Password Super Admin salah.');
  return { ok:true, login:true, token:buatSesi_('superadmin', 'super'), akun:daftarAkunSuper_() };
}
function putuskanAkun_(b) {
  const a = cariAkun_(b.username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  const keputusan = String(b.keputusan || '');
  if (keputusan === 'Setujui' || keputusan === 'Disetujui') {
    a.status = 'Disetujui'; a.aktif = true;
    a.disetujuiOleh = 'Super Admin'; a.tanggalDisetujui = tanggalHariIni_();
    simpanAkun_(a);
    pastikanSheetUnit_(spreadsheet_(), a, true);
    pastikanToken_(a);
  } else if (keputusan === 'Tolak' || keputusan === 'Ditolak') {
    a.status = 'Ditolak'; a.aktif = false; simpanAkun_(a);
  } else throw new Error('Keputusan tidak dikenal.');
  return daftarAkunSuper_();
}
function toggleAkun_(b) {
  const a = cariAkun_(b.username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  if (a.status !== 'Disetujui') throw new Error('Hanya akun disetujui yang bisa diaktifkan/dinonaktifkan.');
  a.aktif = b.aktif === true || String(b.aktif).toUpperCase() === 'YA';
  simpanAkun_(a);
  if (a.aktif) pastikanToken_(a);
  return daftarAkunSuper_();
}


/* ---------------- TOKEN VERIFIKASI DISPLAY ---------------- */
// Token cukup 4 karakter, unik per akun, mudah diketik di TV. Alfabetnya
// menghindari karakter membingungkan (tanpa I, L, O, 0, 1). Token diturunkan
// dari rahasia server + username + versi token, sehingga bisa ditampilkan
// lagi di Panel Admin/Super Admin. Yang disimpan di sheet Akun hanya hash +
// salt token, bukan token aslinya. Membuat ulang token menaikkan TokenVersi:
// token lama dan sesi TV lama tidak berlaku lagi. Token panjang format lama
// (DSP-XXXX-XXXX-XXXX) tidak berlaku lagi sejak backend versi 7: setup()
// men-generate ulang token semua akun menjadi 4 karakter.
const TOKEN_ALFABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function tokenUntukAkun_(a) {
  const tanda = Utilities.computeHmacSha256Signature(
    'display-token-4:' + a.username + ':' + (a.tokenVersi || 1), rahasiaSesi_(), Utilities.Charset.UTF_8);
  let token = '';
  for (let i = 0; i < 4; i++) {
    const byte = tanda[i] < 0 ? tanda[i] + 256 : tanda[i];
    token += TOKEN_ALFABET.charAt(byte % TOKEN_ALFABET.length);
  }
  return token;
}
function tokenNormal_(kode) {
  return String(kode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
// Pastikan token akun ini tidak sama dengan token akun lain. Bila kandidat
// 4 karakter bentrok, TokenVersi dinaikkan sampai dapat token yang unik.
function tokenUnik_(a) {
  const dipakai = {};
  semuaAkun_().forEach(function (lain) {
    if (lain.username !== a.username) dipakai[tokenUntukAkun_(lain)] = true;
  });
  let token = tokenUntukAkun_(a), coba = 0;
  while (dipakai[token] && coba < 500) {
    a.tokenVersi = (a.tokenVersi || 1) + 1;
    token = tokenUntukAkun_(a);
    coba++;
  }
  return token;
}
function pastikanToken_(a) {
  if (!a) return a;
  // Hash token sudah tercatat (setup/reset yang menulisnya): jangan hitung
  // ulang hash 500 putaran pada setiap request.
  if (a.tokenHash && a.tokenSalt) return a;
  const token = tokenUnik_(a);
  if (!a.tokenHash || !a.tokenSalt) {
    a.tokenSalt = Utilities.getUuid();
    a.tokenHash = hashPassword_(tokenNormal_(token), a.tokenSalt);
    if (a.baris > 1) simpanAkun_(a);
  }
  return a;
}
function cocokToken_(a, kode) {
  // Token diturunkan deterministik dari rahasia server, jadi cukup bandingkan
  // langsung (1 HMAC) - bukan hash 500 putaran untuk tiap akun.
  const normal = tokenNormal_(kode);
  if (normal.length !== 4) return false;
  return tokenUntukAkun_(a) === normal;
}
function cocokPassword_(a, password) {
  if (a.passwordHash && a.salt) return hashPassword_(password, a.salt) === a.passwordHash;
  if (a.username === 'fisip') {
    const tokenLama = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
    return !!tokenLama && password === tokenLama;
  }
  return false;
}
function resetTokenAkun_(username, olehSuper) {
  pastikanStruktur_();
  const a = cariAkun_(username);
  if (!a) throw new Error('Akun tidak ditemukan.');
  if (!olehSuper && a.status !== 'Disetujui') throw new Error('Token Verifikasi hanya untuk akun yang sudah disetujui Super Admin.');
  a.tokenVersi = (a.tokenVersi || 1) + 1;
  const tokenBaru = tokenUnik_(a);
  a.tokenSalt = Utilities.getUuid();
  a.tokenHash = hashPassword_(tokenNormal_(tokenBaru), a.tokenSalt);
  simpanAkun_(a);
  const hasil = { ok:true, tokenDisplay:tokenUntukAkun_(a), akun:akunPublik_(a),
    pesan:'Token Verifikasi Display baru dibuat. Token lama tidak berlaku lagi; masukkan token baru di TV.' };
  if (olehSuper) hasil.daftarAkun = daftarAkunSuper_();
  else hasil.token = buatSesi_(a.username, 'user', a.tokenVersi);
  return hasil;
}
// Login TV/display: cukup Token Verifikasi 4 karakter akun, tanpa username
// dan tanpa sandi. Sistem mengenali akunnya dari token yang unik per akun.
function loginDisplay_(b) {
  // Jalur cepat: validasi format dulu, lalu 1x baca akun (cache) + banding
  // token langsung + baca data unit & broadcast. Tanpa setup/format sheet.
  const kode = tokenNormal_(b.kode || b.tokenDisplay || '');
  if (kode.length !== 4) throw new Error('Masukkan Token Verifikasi Display 4 karakter akun Anda. Token ada di Panel Admin akun Anda dan dapat dilihat Super Admin.');
  const cocok = semuaAkun_().filter(function (a) { return cocokToken_(a, kode); });
  if (!cocok.length) throw new Error('Token Verifikasi tidak dikenali. Periksa kembali 4 karakter token di Panel Admin akun Anda atau tanyakan Super Admin.');
  if (cocok.length > 1) throw new Error('Token Verifikasi bentrok. Hubungi Super Admin untuk membuat ulang token akun Anda.');
  const a = akunWajibAktifDari_(cocok[0]);
  const data = denganBroadcast_(bacaUnit_(a.username, true, a), a.username);
  return { ok:true, login:true, lewat:'token', token:buatSesi_(a.username, 'user', a.tokenVersi),
    akun:akunPublik_(a), data:data };
}

/* ---------------- SESI & HASH ---------------- */
function sha256Hex_(teks) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(teks), Utilities.Charset.UTF_8);
  return bytes.map(function (x) { const h = (x < 0 ? x + 256 : x).toString(16); return h.length === 1 ? '0' + h : h; }).join('');
}
function hashPassword_(password, salt) {
  let h = sha256Hex_(salt + ':' + String(password));
  for (let i = 0; i < 500; i++) h = sha256Hex_(h + ':' + salt);
  return h;
}
function rahasiaSesi_() {
  if (_secretMemo) return _secretMemo;
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SESSION_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SESSION_SECRET', s); }
  _secretMemo = s;
  return s;
}
function b64Url_(teks) {
  return Utilities.base64EncodeWebSafe(String(teks), Utilities.Charset.UTF_8).replace(/=+$/, '');
}
function buatSesi_(username, peran, tokenVersi) {
  const isi = b64Url_(JSON.stringify({ u:username, r:peran, tv:tokenVersi || 0, exp:Date.now() + 30 * 24 * 60 * 60 * 1000 }));
  const tanda = Utilities.computeHmacSha256Signature(isi, rahasiaSesi_(), Utilities.Charset.UTF_8);
  return isi + '.' + Utilities.base64EncodeWebSafe(tanda).replace(/=+$/, '');
}
function sesiOpsional_(token) {
  try {
    const bagian = String(token || '').split('.');
    if (bagian.length !== 2) return null;
    const tanda = Utilities.computeHmacSha256Signature(bagian[0], rahasiaSesi_(), Utilities.Charset.UTF_8);
    if (Utilities.base64EncodeWebSafe(tanda).replace(/=+$/, '') !== bagian[1]) return null;
    let b64 = bagian[0].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const isi = JSON.parse(Utilities.newBlob(Utilities.base64Decode(b64)).getDataAsString());
    if (!isi.u || !isi.r || Number(isi.exp) < Date.now()) return null;
    return { username:usernameBersih_(isi.u), peran:String(isi.r), tokenVersi:Number(isi.tv) || 0 };
  } catch (e) { return null; }
}
function sesiWajib_(token, peran) {
  const sesi = sesiOpsional_(token);
  if (!sesi || sesi.peran !== peran) throw new Error('Sesi login berakhir. Silakan login lagi.');
  if (peran === 'user') {
    const a = akunWajibAktif_(sesi.username);
    if (sesi.tokenVersi && sesi.tokenVersi !== a.tokenVersi) {
      throw new Error('Token Verifikasi Display sudah dibuat ulang. Masukkan token baru di TV.');
    }
  }
  return sesi;
}
function cekTokenLegacy_(b) {
  const token = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (token && String(b.token || '') !== token) throw new Error('Password admin salah');
}

/* ---------------- BROADCAST SUPER ADMIN ---------------- */
// Bahan/pengumuman Super Admin tampil di display SEMUA user, atau hanya
// display/unit tertentu bila kolom Tujuan berisi daftar username unit.
function tujuanNormal_(v) {
  if (Array.isArray(v)) v = v.join(',');
  const daftar = String(v || '').split(',')
    .map(function (x) { return usernameBersih_(x); })
    .filter(function (x, i, a) { return x && x !== 'semua' && a.indexOf(x) === i; });
  return daftar.length ? daftar.join(',') : 'SEMUA';
}
function tujuanCocok_(tujuan, username) {
  const t = tujuanNormal_(tujuan);
  if (t === 'SEMUA' || !username) return true;
  return t.split(',').indexOf(usernameBersih_(username)) >= 0;
}
function bacaBroadcast_(hanyaAktif, username) {
  const ss = spreadsheet_();
  const shF = ss.getSheetByName('Flyer_BROADCAST');
  const shI = ss.getSheetByName('Informasi_BROADCAST');
  if (!shF && !shI) return [];
  return (shF ? bacaBarisFlyer_(shF, hanyaAktif, HEAD_FLYER_BC.length) : [])
    .concat(shI ? bacaBarisInfo_(shI, hanyaAktif, HEAD_INFO_BC.length) : [])
    .filter(function (it) { return tujuanCocok_(it.tujuan, username); })
    .map(function (it) { it.broadcast = true; it.label = it.label || 'Pengumuman Super Admin'; return it; });
}
function bacaTransisiBroadcast_() {
  const sh = spreadsheet_().getSheetByName('Pengaturan_BROADCAST');
  if (!sh) return 'fade';
  let hasil = 'fade';
  nilaiSheet_(sh, HEAD_SETTING.length).forEach(function (r) {
    if (r[0] === 'transisi_broadcast') hasil = transisiBersih_(r[1]);
  });
  return hasil;
}
function tulisTransisiBroadcast_(b) {
  const transisi = transisiBersih_(b && (b.transisiBroadcast != null ? b.transisiBroadcast : b.transisi));
  const rb = bacaRunningBroadcast_();
  tulisPengaturanBroadcast_(rb.teks, rb.aktif, rb.tujuan, transisi, bacaTemaBroadcast_());
  return transisi;
}
function bacaTemaBroadcast_() {
  const sh = spreadsheet_().getSheetByName('Pengaturan_BROADCAST');
  if (!sh) return '';
  let hasil = '';
  nilaiSheet_(sh, HEAD_SETTING.length).forEach(function (r) {
    if (r[0] === 'tema_broadcast') hasil = temaGerakBersih_(r[1]);
  });
  return hasil;
}
function tulisTemaBroadcast_(b) {
  const tema = temaGerakBersih_(b && b.temaBroadcast);
  const rb = bacaRunningBroadcast_();
  tulisPengaturanBroadcast_(rb.teks, rb.aktif, rb.tujuan, bacaTransisiBroadcast_(), tema);
  return tema;
}
function tulisPengaturanBroadcast_(teks, aktif, tujuan, transisi, tema) {
  const ss = spreadsheet_();
  let shRB = ss.getSheetByName('Pengaturan_BROADCAST');
  if (!shRB) shRB = siapkanSheet_(ss, 'Pengaturan_BROADCAST', HEAD_SETTING, [], [26,70,52]);
  gantiIsi_(shRB, HEAD_SETTING.length, [
    ['running_broadcast', teks, SETTING_KET.running_broadcast],
    ['running_broadcast_aktif', aktif ? 'YA' : 'TIDAK', SETTING_KET.running_broadcast_aktif],
    ['running_broadcast_tujuan', tujuan, SETTING_KET.running_broadcast_tujuan],
    ['transisi_broadcast', transisiBersih_(transisi), SETTING_KET.transisi_broadcast],
    ['tema_broadcast', temaGerakBersih_(tema), SETTING_KET.tema_broadcast]
  ]);
}
function bacaRunningBroadcast_() {
  const ss = spreadsheet_();
  const sh = ss.getSheetByName('Pengaturan_BROADCAST');
  const hasil = { teks:'', aktif:true, tujuan:'SEMUA' };
  if (!sh) return hasil;
  nilaiSheet_(sh, HEAD_SETTING.length).forEach(function (r) {
    if (r[0] === 'running_broadcast') hasil.teks = String(r[1] || '');
    if (r[0] === 'running_broadcast_aktif') hasil.aktif = aktif_(r[1]);
    if (r[0] === 'running_broadcast_tujuan') hasil.tujuan = tujuanNormal_(r[1]);
  });
  return hasil;
}
function tulisRunningBroadcast_(b) {
  const ss = spreadsheet_();
  const teks = String((b && b.teks) || '').slice(0, 1000);
  const aktif = !b || b.aktif !== false;
  const tujuan = tujuanNormal_(b && b.tujuan);
  tulisPengaturanBroadcast_(teks, aktif, tujuan, bacaTransisiBroadcast_(), bacaTemaBroadcast_());
  return { teks:teks, aktif:aktif, tujuan:tujuan };
}
function bacaPengaturanBroadcast_() {
  // Sekali baca sheet Pengaturan_BROADCAST untuk running+transisi+tema
  // (sebelumnya 3x baca penuh pada setiap muat display).
  const hasil = { teks:'', aktif:true, tujuan:'SEMUA', transisi:'fade', tema:'' };
  const sh = spreadsheet_().getSheetByName('Pengaturan_BROADCAST');
  if (!sh) return hasil;
  nilaiSheet_(sh, HEAD_SETTING.length).forEach(function (r) {
    if (r[0] === 'running_broadcast') hasil.teks = String(r[1] || '');
    else if (r[0] === 'running_broadcast_aktif') hasil.aktif = aktif_(r[1]);
    else if (r[0] === 'running_broadcast_tujuan') hasil.tujuan = tujuanNormal_(r[1]);
    else if (r[0] === 'transisi_broadcast') hasil.transisi = transisiBersih_(r[1]);
    else if (r[0] === 'tema_broadcast') hasil.tema = temaGerakBersih_(r[1]);
  });
  return hasil;
}
function denganBroadcast_(data, username) {
  try { data.items = bacaBroadcast_(true, username).concat(data.items || []); } catch (e) {}
  try {
    const pb = bacaPengaturanBroadcast_();
    const cocok = tujuanCocok_(pb.tujuan, username);
    data.setting = data.setting || {};
    data.setting.runningBroadcast = (pb.aktif && cocok) ? pb.teks : '';
    data.setting.runningBroadcastAktif = pb.aktif && cocok;
    data.setting.transisiBroadcast = pb.transisi;
    data.setting.temaBroadcast = pb.tema;
  } catch (e) {}
  return data;
}
function tulisBroadcast_(items) {
  const ss = spreadsheet_();
  const pisah = pisahItems_(items || []);
  let shFB = ss.getSheetByName('Flyer_BROADCAST');
  if (!shFB) shFB = siapkanSheet_(ss, 'Flyer_BROADCAST', HEAD_FLYER_BC, [], [16,8,10,12,42,60,42,9,14,22,30]);
  let shIB = ss.getSheetByName('Informasi_BROADCAST');
  if (!shIB) shIB = siapkanSheet_(ss, 'Informasi_BROADCAST', HEAD_INFO_BC, [], [16,8,12,34,64,9,14,30]);
  gantiIsi_(shFB, HEAD_FLYER_BC.length,
    pisah.flyer.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK', it.jenis,
      it.tema, it.judul, it.isi, it.gambar, i + 1, it.tanggal, it.label || 'Pengumuman Super Admin',
      tujuanNormal_(it.tujuan)]; }));
  gantiIsi_(shIB, HEAD_INFO_BC.length,
    pisah.info.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK',
      it.tema, it.judul, it.isi, i + 1, it.tanggal, tujuanNormal_(it.tujuan)]; }));
  // Kembalikan dari data tertulis, bukan baca ulang sheet (sheetimg menjadi
  // data URL raksasa dan membuat respons simpan lambat/timeout).
  return pisah.flyer.map(function (it) { return { id:it.id, aktif:it.aktif, jenis:it.jenis,
      tema:it.tema, judul:it.judul, isi:it.isi, gambar:it.jenis === 'video' ? urlVideoLangsung_(it.gambar) : urlGambarLangsung_(it.gambar),
      durasiVideo:it.durasiVideo || durasiVideoDariLabel_(it.label),
      tanggal:it.tanggal, label:it.label || 'Pengumuman Super Admin', tujuan:tujuanNormal_(it.tujuan),
      broadcast:true }; })
    .concat(pisah.info.map(function (it) { return { id:it.id, aktif:it.aktif, jenis:'info',
      tema:it.tema, judul:it.judul, isi:it.isi, gambar:'', tanggal:it.tanggal, label:'',
      tujuan:tujuanNormal_(it.tujuan), broadcast:true }; }));
}


/* ---------------- RESET KONTEN SUPER ADMIN ---------------- */
// Reset bahan/konten/pengumuman/informasi: semua unit+broadcast, atau satu
// unit tertentu. Backup dulu ke sheet Backup_Reset_*, lalu kembali default.
// Akun, password, token, header, dan tema TIDAK diubah.
function resetKontenSuper_(b) {
  if (String(b.konfirmasi || '').trim().toUpperCase() !== 'RESET')
    throw new Error('Konfirmasi reset belum benar. Ketik RESET untuk melanjutkan.');
  const lingkup = String(b.lingkup || '').trim().toLowerCase();
  pastikanStruktur_();
  const ss = spreadsheet_();
  let daftar = [];
  if (lingkup === 'semua') {
    daftar = semuaAkun_().filter(function (a) { return a.username; });
  } else if (lingkup === 'unit') {
    const u = usernameBersih_(b.username || '');
    const a = cariAkun_(u);
    if (!a) throw new Error('Unit tidak ditemukan: ' + (u || '(kosong)'));
    daftar = [a];
  } else throw new Error('Pilih lingkup reset: semua unit + broadcast, atau unit tertentu.');
  const namaBackup = backupSebelumReset_(ss, lingkup, daftar);
  daftar.forEach(function (a) { resetKontenUnit_(ss, a); });
  if (lingkup === 'semua') {
    let shFB = ss.getSheetByName('Flyer_BROADCAST');
  if (!shFB) shFB = siapkanSheet_(ss, 'Flyer_BROADCAST', HEAD_FLYER_BC, [], [16,8,10,12,42,60,42,9,14,22,30]);
  let shIB = ss.getSheetByName('Informasi_BROADCAST');
  if (!shIB) shIB = siapkanSheet_(ss, 'Informasi_BROADCAST', HEAD_INFO_BC, [], [16,8,12,34,64,9,14,30]);
  gantiIsi_(shFB, HEAD_FLYER_BC.length, []);
    gantiIsi_(shIB, HEAD_INFO_BC.length, []);
    tulisRunningBroadcast_({ teks:'', aktif:false, tujuan:'SEMUA' });
  }
  hapusCacheAkun_();
  return { ok:true, lingkup:lingkup, unit:daftar.map(function (a) { return a.username; }),
    backup:namaBackup,
    pesan:'Konten ' + (lingkup === 'semua' ? 'semua unit + broadcast' : 'unit ' + daftar[0].unit) +
      ' sudah direset ke default. Backup: sheet ' + namaBackup +
      '. Akun, token, header, dan tema tetap.' };
}
function backupSebelumReset_(ss, lingkup, daftar) {
  const cap = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd-HHmmss');
  let nama = 'Backup_Reset_' + cap;
  let n = 2;
  while (ss.getSheetByName(nama)) { nama = 'Backup_Reset_' + cap + '_' + n; n++; }
  const sh = ss.insertSheet(nama);
  sh.getRange(1, 1, 1, 4).setValues([['Waktu','Lingkup','Sheet','Data JSON (per baris)']]);
  const baris = [];
  const kumpul = function (namaSheet) {
    const s = ss.getSheetByName(namaSheet);
    if (!s || s.getLastRow() < 1) return;
    const kolom = Math.max(1, s.getLastColumn());
    s.getRange(1, 1, s.getLastRow(), kolom).getValues().forEach(function (r) {
      const teks = JSON.stringify(r);
      for (let i = 0; i < teks.length; i += 40000)
        baris.push([cap, lingkup, namaSheet, teks.slice(i, i + 40000)]);
    });
  };
  daftar.forEach(function (a) {
    kumpul(namaSheetUnit_('Flyer', a.username));
    kumpul(namaSheetUnit_('Informasi', a.username));
    kumpul(namaSheetUnit_('Pengaturan', a.username));
    if (a.username === 'fisip') { kumpul('Flyer'); kumpul('Informasi'); kumpul('Pengaturan'); }
  });
  if (lingkup === 'semua') {
    kumpul('Flyer_BROADCAST'); kumpul('Informasi_BROADCAST'); kumpul('Pengaturan_BROADCAST');
  }
  if (baris.length) sh.getRange(2, 1, baris.length, 4).setValues(baris);
  return nama;
}
function resetKontenUnit_(ss, akun) {
  pastikanSheetUnit_(ss, akun);
  const shSetLama = ss.getSheetByName(namaSheetUnit_('Pengaturan', akun.username));
  const transisiLama = shSetLama ? bacaSettingSheet_(shSetLama, akun).transisi : 'fade';
  const dataDefault = {
    setting:{ nama:akun.header || akun.unit, sub:'Display Informasi ' + akun.unit,
      running:'Selamat datang di ' + akun.unit + '. Jaga kebersihan dan ketertiban lingkungan kampus.',
      runningAktif:true, durasi:8, panel:true, warna:akun.warna || '#0a7a4b',
      gelap:gelapDari_(akun.warna), badge:'SELAMAT DATANG', temaGerak:'', transisi:transisiBersih_(transisiLama) },
    items:[
      { id:'awal-' + akun.username, aktif:true, jenis:'flyer', tema:'emerald',
        judul:'Selamat Datang di ' + akun.unit,
        isi:'Display informasi resmi unit ini. Isi flyer berikutnya dari Panel Admin unit.',
        gambar:'', tanggal:tanggalHariIni_(), label:'Flyer awal' },
      { id:'info-awal-' + akun.username, aktif:true, jenis:'info', tema:'emerald',
        judul:'Pengumuman', isi:'Informasi terbaru unit akan tampil di panel ini.',
        tanggal:tanggalHariIni_(), label:'' }
    ]
  };
  const pisah = pisahItems_(dataDefault.items);
  gantiIsi_(sheet_(ss, namaSheetUnit_('Flyer', akun.username)), HEAD_FLYER.length,
    pisah.flyer.map(function (it, i) { return [it.id, 'YA', it.jenis, it.tema, it.judul, it.isi, it.gambar, i + 1, it.tanggal, it.label]; }));
  gantiIsi_(sheet_(ss, namaSheetUnit_('Informasi', akun.username)), HEAD_INFO.length,
    pisah.info.map(function (it, i) { return [it.id, 'YA', it.tema, it.judul, it.isi, i + 1, it.tanggal]; }));
  tulisSetting_(sheet_(ss, namaSheetUnit_('Pengaturan', akun.username)), dataDefault.setting, akun, false);
  if (akun.username === 'fisip') cerminLegacy_(dataDefault, pisah);
}

/* ---------------- DATA UNIT ---------------- */
function pastikanSheetUnit_(ss, akun, isiAwal) {
  const u = akun.username;
  const adaSemua = ss.getSheetByName(namaSheetUnit_('Flyer', u)) &&
    ss.getSheetByName(namaSheetUnit_('Informasi', u)) &&
    ss.getSheetByName(namaSheetUnit_('Pengaturan', u));
  if (adaSemua && !isiAwal &&
      ss.getSheetByName(namaSheetUnit_('Pengaturan', u)).getLastRow() > 1) return;
  siapkanSheet_(ss, namaSheetUnit_('Flyer', u), HEAD_FLYER, [], [16,8,10,12,42,60,42,9,14,22]);
  siapkanSheet_(ss, namaSheetUnit_('Informasi', u), HEAD_INFO, [], [16,8,12,34,64,9,14]);
  siapkanSheet_(ss, namaSheetUnit_('Pengaturan', u), HEAD_SETTING, [], [16,70,52]);
  const shSetting = sheet_(ss, namaSheetUnit_('Pengaturan', u));
  if (shSetting.getLastRow() <= 1) {
    const awal = [
      ['nama', akun.header || akun.unit, SETTING_KET.nama],
      ['sub', 'Display Informasi ' + akun.unit, SETTING_KET.sub],
      ['logo', 'UIN', SETTING_KET.logo],
      ['running', 'Selamat datang di ' + akun.unit + '. Jaga kebersihan dan ketertiban lingkungan kampus.', SETTING_KET.running],
      ['durasi', 8, SETTING_KET.durasi], ['panel', 'YA', SETTING_KET.panel],
      ['warna', akun.warna || '#0a7a4b', SETTING_KET.warna],
      ['gelap', gelapDari_(akun.warna), SETTING_KET.gelap],
      ['badge', 'SELAMAT DATANG', SETTING_KET.badge]
    ];
    shSetting.getRange(2, 1, awal.length, 3).setValues(awal);
  }
  if (isiAwal) {
    const shFlyer = sheet_(ss, namaSheetUnit_('Flyer', u));
    const shInfo = sheet_(ss, namaSheetUnit_('Informasi', u));
    if (shFlyer.getLastRow() <= 1) shFlyer.appendRow([
      'awal-' + u, 'YA', 'flyer', 'emerald', 'Selamat Datang di ' + akun.unit,
      'Display informasi resmi unit ini. Isi flyer berikutnya dari Panel Admin unit.',
      '', 1, tanggalHariIni_(), 'Flyer awal']);
    if (shInfo.getLastRow() <= 1) shInfo.appendRow([
      'info-awal-' + u, 'YA', 'emerald', 'Pengumuman',
      'Informasi terbaru unit akan tampil di panel ini.', 1, tanggalHariIni_()]);
  }
}
function bacaSettingSheet_(sh, akun) {
  const setting = { nama:(akun && akun.header) || '', sub:'Display Informasi', logo:'UIN',
    running:'', runningAktif:true, runningBroadcast:'', durasi:8, panel:true, warna:(akun && akun.warna) || '#0a7a4b',
    gelap:gelapDari_((akun && akun.warna) || '#0a7a4b'), badge:'SELAMAT DATANG', temaGerak:'', transisi:'fade', transisiBroadcast:'fade',
    versi_apk:'', url_apk:'' };
  nilaiSheet_(sh, HEAD_SETTING.length).forEach(function (r) {
    const k = String(r[0] || '').trim(); if (!k) return;
    if (k === 'durasi') setting.durasi = Math.min(120, Math.max(3, Number(r[1]) || 8));
    else if (k === 'panel') setting.panel = aktif_(r[1]);
    else if (k === 'running_aktif') setting.runningAktif = aktif_(r[1]);
    else if (k === 'tema_gerak') setting.temaGerak = temaGerakBersih_(r[1]);
    else if (k === 'transisi_flyer') setting.transisi = transisiBersih_(r[1]);
    else if (k in setting) setting[k] = String(r[1] == null ? '' : r[1]);
  });
  return setting;
}
function settingGlobal_() {
  const c = cache_();
  if (c) { try { const g = c.get('setting_global_v8'); if (g) return JSON.parse(g); } catch (e) {} }
  const ss = spreadsheet_();
  const hasil = { versi_apk:'', url_apk:'' };
  if (!ss.getSheetByName('Pengaturan')) return hasil;
  nilaiSheet_(sheet_(ss, 'Pengaturan'), HEAD_SETTING.length).forEach(function (r) {
    if (r[0] === 'versi_apk') hasil.versi_apk = String(r[1] || '');
    if (r[0] === 'url_apk') hasil.url_apk = String(r[1] || '');
  });
  if (c) { try { c.put('setting_global_v8', JSON.stringify(hasil), 60); } catch (e) {} }
  return hasil;
}
function nilaiSheet_(sh, kolom) {
  const baris = sh.getLastRow();
  if (baris <= 1) return [];
  return sh.getRange(2, 1, baris - 1, kolom).getValues();
}
function bacaBarisFlyer_(sh, hanyaAktif, kolom) {
  return nilaiSheet_(sh, kolom || HEAD_FLYER.length)
    .filter(function (r) { return (!hanyaAktif || aktif_(r[1])) &&
      (String(r[4] || '').trim() || String(r[5] || '').trim() || String(r[6] || '').trim()); })
    .map(function (r, i) {
      return { id:String(r[0] || ('f' + (i + 1))), aktif:aktif_(r[1]),
        jenis:['gambar','video'].indexOf(String(r[2] || 'flyer').trim().toLowerCase()) >= 0
          ? String(r[2]).trim().toLowerCase() : 'flyer',
        tema:String(r[3] || 'emerald').trim() || 'emerald',
        judul:String(r[4] || ''), isi:String(r[5] || ''),
        gambar:String(r[2] || '').trim().toLowerCase() === 'video'
          ? urlVideoLangsung_(String(r[6] || '').trim())
          : urlGambarLangsung_(String(r[6] || '').trim()),
        durasiVideo:durasiVideoDariLabel_(r[9]),
        urutan:Number(r[7]) || (i + 1), tanggal:tanggalTeks_(r[8]) || tanggalHariIni_(),
        label:String(r[9] || ''), tujuan:tujuanNormal_(r[10]) };
    }).sort(function (a, b) { return a.urutan - b.urutan; });
}
function bacaBarisInfo_(sh, hanyaAktif, kolom) {
  return nilaiSheet_(sh, kolom || HEAD_INFO.length)
    .filter(function (r) { return (!hanyaAktif || aktif_(r[1])) &&
      (String(r[3] || '').trim() || String(r[4] || '').trim()); })
    .map(function (r, i) {
      return { id:String(r[0] || ('i' + (i + 1))), aktif:aktif_(r[1]), jenis:'info',
        tema:String(r[2] || 'emerald').trim() || 'emerald',
        judul:String(r[3] || ''), isi:String(r[4] || ''), gambar:'',
        urutan:Number(r[5]) || (i + 1), tanggal:tanggalTeks_(r[6]) || tanggalHariIni_(), label:'', tujuan:tujuanNormal_(r[7]) };
    }).sort(function (a, b) { return a.urutan - b.urutan; });
}
function bacaUnit_(username, hanyaAktif, akunSiap) {
  const akun = akunSiap || akunWajibAktif_(username);
  const ss = spreadsheet_();
  if (!ss.getSheetByName(namaSheetUnit_('Flyer', username)) ||
      !ss.getSheetByName(namaSheetUnit_('Informasi', username)) ||
      !ss.getSheetByName(namaSheetUnit_('Pengaturan', username))) {
    pastikanSheetUnit_(ss, akun);
  }
  const setting = bacaSettingSheet_(sheet_(ss, namaSheetUnit_('Pengaturan', username)), akun);
  const global = settingGlobal_();
  setting.versi_apk = global.versi_apk; setting.url_apk = global.url_apk;
  const items = bacaBarisFlyer_(sheet_(ss, namaSheetUnit_('Flyer', username)), hanyaAktif)
    .concat(bacaBarisInfo_(sheet_(ss, namaSheetUnit_('Informasi', username)), hanyaAktif));
  return { setting:setting, items:items };
}
function bacaLegacy_(semua) {
  const ss = spreadsheet_();
  const akun = cariAkun_('fisip') || akunFisipBawaan_();
  const setting = bacaSettingSheet_(sheet_(ss, 'Pengaturan'), akun);
  if (!setting.warna) setting.warna = '#0a7a4b';
  if (!setting.gelap) setting.gelap = gelapDari_(setting.warna);
  const items = bacaBarisFlyer_(sheet_(ss, 'Flyer'), !semua)
    .concat(bacaBarisInfo_(sheet_(ss, 'Informasi'), !semua));
  return { setting:setting, items:items };
}
function pisahItems_(items) {
  const flyer = [], info = [];
  (items || []).slice(0, 300).forEach(function (it) {
    const dasar = { id:teksBersih_(it.id, 80) || ('i' + Date.now() + '-' + (flyer.length + info.length)),
      aktif:it.aktif !== false, tema:teksBersih_(it.tema, 30) || 'emerald',
      judul:teksBersih_(it.judul, 300), isi:String(it.isi || '').slice(0, 4000),
      tanggal:tanggalValid_(it.tanggal) || tanggalHariIni_(), label:teksBersih_(it.label, 120),
      tujuan:tujuanNormal_(it.tujuan) };
    if (it.jenis === 'info') {
      if (!dasar.judul || !String(dasar.isi || '').trim())
        throw new Error('Informasi/pengumuman panel wajib ada judul dan deskripsi.');
      info.push(dasar);
    }
    else { dasar.jenis = it.jenis === 'gambar' ? 'gambar' : it.jenis === 'video' ? 'video' : 'flyer';
      if (dasar.jenis === 'video') {
        const d = Math.round(Number(it.durasiVideo) || 0);
        if (d > 120) throw new Error('Video melebihi durasi maksimal 2 menit.');
        dasar.label = 'Video MP4' + (d > 0 ? ' \u2022 ' + d + ' dtk' : '');
        dasar.durasiVideo = d;
      }
      dasar.gambar = gambarUntukSheet_(it); flyer.push(dasar); }
  });
  return { flyer:flyer, info:info };
}
function sinkronHeaderAkun_(akun, setting) {
  if (!akun || !setting) return;
  const judul = teksBersih_(setting.nama, 120);
  if (judul && judul !== akun.header) { akun.header = judul; simpanAkun_(akun); }
}
function tulisUnit_(username, data, migrasi) {
  const akun = akunWajibAktif_(username);
  const ss = spreadsheet_();
  pastikanSheetUnit_(ss, akun);
  const pisah = pisahItems_(data.items);
  gantiIsi_(sheet_(ss, namaSheetUnit_('Flyer', username)), HEAD_FLYER.length,
    pisah.flyer.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK', it.jenis,
      it.tema, it.judul, it.isi, it.gambar, i + 1, it.tanggal, it.label]; }));
  gantiIsi_(sheet_(ss, namaSheetUnit_('Informasi', username)), HEAD_INFO.length,
    pisah.info.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK',
      it.tema, it.judul, it.isi, i + 1, it.tanggal]; }));
  tulisSetting_(sheet_(ss, namaSheetUnit_('Pengaturan', username)), data.setting, akun, false);
  sinkronHeaderAkun_(akun, data.setting);
  if (username === 'fisip' && !migrasi) cerminLegacy_(data, pisah);
}
function tulisLegacy_(data) {
  pastikanStruktur_();
  const pisah = pisahItems_(data.items);
  cerminLegacy_(data, pisah);
  // Cermin balik ke sheet FISIP agar arsip multi-akun tetap sama.
  const akun = cariAkun_('fisip');
  const ss = spreadsheet_();
  gantiIsi_(sheet_(ss, 'Flyer_FISIP'), HEAD_FLYER.length,
    pisah.flyer.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK', it.jenis,
      it.tema, it.judul, it.isi, it.gambar, i + 1, it.tanggal, it.label]; }));
  gantiIsi_(sheet_(ss, 'Informasi_FISIP'), HEAD_INFO.length,
    pisah.info.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK',
      it.tema, it.judul, it.isi, i + 1, it.tanggal]; }));
  tulisSetting_(sheet_(ss, 'Pengaturan_FISIP'), data.setting, akun, false);
  sinkronHeaderAkun_(akun, data.setting);
}
function cerminLegacy_(data, pisah) {
  const ss = spreadsheet_();
  gantiIsi_(sheet_(ss, 'Flyer'), HEAD_FLYER_LAMA.length,
    pisah.flyer.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK', it.jenis,
      it.tema, it.judul, it.isi, it.gambar, i + 1]; }));
  gantiIsi_(sheet_(ss, 'Informasi'), HEAD_INFO_LAMA.length,
    pisah.info.map(function (it, i) { return [it.id, it.aktif ? 'YA' : 'TIDAK',
      it.tema, it.judul, it.isi, i + 1]; }));
  tulisSetting_(sheet_(ss, 'Pengaturan'), data.setting, cariAkun_('fisip'), true);
}
function tulisSetting_(sh, s, akun, global) {
  s = s || {};
  const lama = bacaSettingSheet_(sh, akun);
  const nilai = {
    nama:teksBersih_(s.nama, 160) || lama.nama, sub:teksBersih_(s.sub, 160) || lama.sub,
    logo:'UIN', running:String(s.running == null ? lama.running : s.running).slice(0, 1000),
    durasi:Math.min(120, Math.max(3, Number(s.durasi) || lama.durasi || 8)),
    panel:s.panel === false ? 'TIDAK' : 'YA',
    running_aktif:(s.runningAktif === false ? 'TIDAK' : 'YA'),
    warna:warnaBersih_(s.warna || lama.warna), gelap:warnaBersih_(s.gelap || lama.gelap),
    badge:teksBersih_(s.badge, 60) || lama.badge,
    tema_gerak:temaGerakBersih_(s.temaGerak == null ? lama.temaGerak : s.temaGerak),
    transisi_flyer:transisiBersih_(s.transisi == null ? lama.transisi : s.transisi)
  };
  if (global) {
    nilai.versi_apk = teksBersih_(s.versi_apk, 30) || lama.versi_apk || settingGlobal_().versi_apk;
    nilai.url_apk = teksBersih_(s.url_apk, 500) || lama.url_apk || settingGlobal_().url_apk;
  }
  const baris = Object.keys(nilai).map(function (k) { return [k, nilai[k], SETTING_KET[k] || '']; });
  gantiIsi_(sh, HEAD_SETTING.length, baris);
  if (global) { const c = cache_(); if (c) { try { c.remove('setting_global_v8'); } catch (e) {} } }
}

/* ---------------- GAMBAR ---------------- */
function urlGambarLangsung_(url) {
  var u = String(url || '').trim();
  if (!u || u.indexOf('data:') === 0) return u;
  if (u.indexOf('sheetimg:') === 0) return bacaGambarSheet_(u.slice(9));
  var m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) ||
          u.match(/[?&]id=([\w-]+)/) ||
          u.match(/googleusercontent\.com\/d\/([\w-]+)/);
  return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w1920' : u;
}
function durasiVideoDariLabel_(label) {
  const m = String(label || '').match(/(\d+)\s*dtk/);
  return m ? Math.min(120, Number(m[1]) || 0) : 0;
}
function urlVideoLangsung_(url) {
  var u = String(url || '').trim();
  if (!u || u.indexOf('data:') === 0) return u;
  if (u.indexOf('drivevideo:') === 0)
    return 'https://drive.usercontent.google.com/download?id=' + u.slice(11) + '&export=download&confirm=t';
  if (u.indexOf('sheetvideo:') === 0) return bacaVideoSheet_(u.slice(11));
  var m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/[?&]id=([\w-]+)/);
  return m ? 'https://drive.usercontent.google.com/download?id=' + m[1] + '&export=download&confirm=t' : u;
}
function siapkanGambarItems_(items) {
  // Jalankan di luar kunci: ubah gambar data:/AI menjadi URL Drive/sheetimg
  // lebih dulu, sehingga penulisan sheet di dalam kunci tinggal cepat.
  (items || []).slice(0, 300).forEach(function (it) {
    if (!it || it.jenis === 'info') return;
    const g = String(it.gambar || '');
    if (g.indexOf('data:') === 0 || /image\.pollinations\.ai/.test(g)) {
      it.gambar = gambarUntukSheet_(it);
    }
  });
}
function gambarUntukSheet_(it) {
  const g = String(it.gambar || '').trim();
  if (it.jenis === 'video') {
    if (!g) throw new Error('Video MP4 belum dipilih.');
    if (g.indexOf('drivevideo:') === 0 || g.indexOf('sheetvideo:') === 0) return g;
    if (g.indexOf('data:') === 0) {
      const mv = g.match(/^data:([^;]+);base64,(.*)$/);
      if (!mv || !/video\/mp4/i.test(mv[1]))
        throw new Error('Hanya video MP4 yang diterima.');
      if (mv[2].length > 28000000)
        throw new Error('Video melebihi ukuran maksimal 20 MB. Kompres video dulu.');
      const blobVideo = Utilities.newBlob(Utilities.base64Decode(mv[2]), 'video/mp4',
        'video-' + String(it.id || Date.now()) + '.mp4');
      return simpanVideoDrive_(blobVideo, mv[2]);
    }
    return g;
  }
  if (!g || g.indexOf('sheetimg:') === 0) return g;
  if (g.indexOf('data:') === 0) {
    const m = g.match(/^data:([^;]+);base64,(.*)$/);
    if (!m) throw new Error('Gambar flyer tidak valid. Upload ulang gambarnya.');
    if (m[2].length > 12000000)
      throw new Error('Gambar flyer terlalu besar (maks sekitar 9 MB). Kecilkan gambar dulu.');
    const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1],
      'flyer-' + String(it.id || Date.now()) + '.' + (m[1].split('/')[1] || 'png'));
    // Utamakan Drive: gambar lama yang tersimpan sebagai sheetimg/data URL
    // bermigrasi menjadi URL lh3 kecil pada simpan berikutnya, sehingga
    // muat display & hapus tidak lagi membawa payload megabyte.
    // Bila Drive gagal, simpanGambarDrive_ jatuh ke sheet Gambar_Data.
    return simpanGambarDrive_(blob);
  }
  // Hasil Generate AI disimpan ke Drive agar URL stabil (lh3), bukan URL AI sementara.
  if (/image\.pollinations\.ai/.test(g)) {
    try {
      const resp = UrlFetchApp.fetch(g, { muteHttpExceptions:true, followRedirects:true });
      if (resp.getResponseCode() === 200) {
        const blob = resp.getBlob().setName('flyer-ai-' + String(it.id || Date.now()) + '.jpg');
        return simpanGambarDrive_(blob);
      }
    } catch (e) {}
  }
  return urlGambarLangsung_(g);
}

function buatFileDrive_(blob) {
  // Folder lama (dibuat manual) butuh scope Drive penuh; scope drive.file
  // menolak getFolderById dengan "Akses ditolak: DriveApp". File yang
  // dibuat aplikasi sendiri tetap diizinkan scope drive.file, jadi coba
  // folder tujuan dulu lalu root Drive milik aplikasi.
  try {
    const f = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return f;
  } catch (eFolder) {
    const f2 = DriveApp.createFile(blob);
    f2.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return f2;
  }
}
function simpanVideoDrive_(blobVideo, b64) {
  try {
    return 'drivevideo:' + buatFileDrive_(blobVideo).getId();
  } catch (e) {
    // Cadangan terakhir: potong base64 ke sheet Video_Data (seperti
    // Gambar_Data) agar broadcast video tidak gagal total karena izin.
    try { return simpanVideoSheet_(b64); }
    catch (e2) {
      throw new Error('Video belum bisa disimpan. Periksa izin Drive aplikasi lalu coba lagi. (' +
        String(e.message || e) + ')');
    }
  }
}
function simpanVideoSheet_(b64) {
  const id = 'v' + sha256Hex_(b64.slice(0, 5000) + b64.slice(-5000) + ':' + b64.length).slice(0, 24);
  const ss = spreadsheet_();
  let sh = ss.getSheetByName('Video_Data');
  if (!sh) sh = siapkanSheet_(ss, 'Video_Data', ['ID','Urutan','Mime','Data'], [], [28,10,16,60]);
  const ada = sh.getLastRow() > 1 &&
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().some(function (r) { return String(r[0]) === id; });
  if (!ada) {
    const baris = [], ukuran = 40000;
    for (let i = 0, n = 0; i < b64.length; i += ukuran, n++)
      baris.push([id, n, 'video/mp4', b64.slice(i, i + ukuran)]);
    sh.getRange(sh.getLastRow() + 1, 1, baris.length, 4).setValues(baris);
  }
  _gambarMemo['video:' + id] = 'data:video/mp4;base64,' + b64;
  return 'sheetvideo:' + id;
}
function barisDataSheet_(sh, id) {
  // Cari baris ID dengan TextFinder, bukan membaca seluruh sheet data
  // (Gambar/Video_Data bisa ribuan baris potongan base64).
  try {
    const temuan = sh.getRange(2, 1, sh.getLastRow() - 1, 1)
      .createTextFinder(id).matchEntireCell(true).findAll();
    if (temuan.length) return temuan.map(function (r) {
      return sh.getRange(r.getRow(), 1, 1, 4).getValues()[0]; });
  } catch (e) {}
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues()
    .filter(function (r) { return String(r[0]) === id; });
}
function bacaVideoSheet_(id) {
  if (_gambarMemo['video:' + id]) return _gambarMemo['video:' + id];
  try {
    const sh = spreadsheet_().getSheetByName('Video_Data');
    if (!sh || sh.getLastRow() < 2) return '';
    const rows = barisDataSheet_(sh, id)
      .sort(function (a, b) { return Number(a[1]) - Number(b[1]); });
    if (!rows.length) return '';
    const hasil = 'data:video/mp4;base64,' + rows.map(function (r) { return String(r[3] || ''); }).join('');
    _gambarMemo['video:' + id] = hasil;
    return hasil;
  } catch (e) { return ''; }
}
function simpanGambarDrive_(blob) {
  // DriveApp bawaan (bukan advanced Drive service). Bila project GCP
  // menolak mengaktifkan API drive, simpan gambar terpotong di sheet
  // Gambar_Data agar simpan flyer tidak gagal total dengan alert izin.
  try {
    const f = buatFileDrive_(blob);
    return 'https://lh3.googleusercontent.com/d/' + f.getId() + '=w1920';
  } catch (e) {
    return simpanGambarSheet_(blob);
  }
}
function simpanGambarSheet_(blob) {
  const b64 = Utilities.base64Encode(blob.getBytes());
  const mime = blob.getContentType() || 'image/jpeg';
  const id = 'g' + sha256Hex_(b64.slice(0, 5000) + b64.slice(-5000) + ':' + b64.length).slice(0, 24);
  const ss = spreadsheet_();
  let sh = ss.getSheetByName('Gambar_Data');
  if (!sh) sh = siapkanSheet_(ss, 'Gambar_Data', ['ID','Urutan','Mime','Data'], [], [28,10,16,60]);
  const ada = sh.getLastRow() > 1 &&
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().some(function (r) { return String(r[0]) === id; });
  if (!ada) {
    const baris = [], ukuran = 40000;
    for (let i = 0, n = 0; i < b64.length; i += ukuran, n++) {
      baris.push([id, n, mime, b64.slice(i, i + ukuran)]);
    }
    sh.getRange(sh.getLastRow() + 1, 1, baris.length, 4).setValues(baris);
  }
  _gambarMemo[id] = 'data:' + mime + ';base64,' + b64;
  return 'sheetimg:' + id;
}
function bacaGambarSheet_(id) {
  if (_gambarMemo[id]) return _gambarMemo[id];
  try {
    const sh = spreadsheet_().getSheetByName('Gambar_Data');
    if (!sh || sh.getLastRow() < 2) return '';
    const rows = barisDataSheet_(sh, id)
      .sort(function (a, b) { return Number(a[1]) - Number(b[1]); });
    if (!rows.length) return '';
    const hasil = 'data:' + (String(rows[0][2] || 'image/jpeg')) + ';base64,' +
      rows.map(function (r) { return String(r[3] || ''); }).join('');
    _gambarMemo[id] = hasil;
    return hasil;
  } catch (e) { return ''; }
}

/* ---------------- BANTUAN ---------------- */
function aktif_(v) {
  var nilai = String(v == null ? 'YA' : v).trim().toUpperCase();
  return ['TIDAK','NO','FALSE','0'].indexOf(nilai) === -1;
}
function teksBersih_(v, maks) { return String(v == null ? '' : v).trim().slice(0, maks || 200); }
function warnaBersih_(v) {
  const s = String(v || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : '#0a7a4b';
}
function gelapDari_(warna) {
  const s = warnaBersih_(warna);
  const n = parseInt(s.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * 0.45);
  const g = Math.round(((n >> 8) & 255) * 0.45);
  const b = Math.round((n & 255) * 0.45);
  return '#' + [r,g,b].map(function (x) { const h = x.toString(16); return h.length === 1 ? '0' + h : h; }).join('');
}
function tanggalHariIni_() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
}
function tanggalValid_(v) {
  const s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}
function tanggalTeks_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d) ? s : Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd');
}
function waktuUbah_() {
  const id = idSpreadsheet_();
  if (!id) return null;
  try { return DriveApp.getFileById(id).getLastUpdated().toISOString(); }
  catch (e) { return null; }
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
