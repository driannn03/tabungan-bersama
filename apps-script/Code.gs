/**
 * TABUNGAN BERSAMA - Backend Google Sheets (Google Apps Script)
 *
 * Pasang skrip ini dari dalam Google Sheet Anda:
 *   Extensions (Ekstensi) > Apps Script > tempel seluruh isi file ini.
 * Lalu jalankan fungsi setup() sekali, dan deploy sebagai Web app (lihat README).
 */

// ====== UBAH INI ======
const PIN = '435890';   // PIN yang diminta aplikasi. Ganti dengan PIN rahasia grup Anda.
// ======================

const SHEET_TX = 'Transaksi';
const SHEET_SET = 'Pengaturan';
const FOLDER_NAME = 'Bukti Tabungan Bersama';
const TX_HEADERS = ['id', 'createdAt', 'type', 'amount', 'person', 'category', 'desc', 'date', 'proofUrl'];
const TX_FORMATS = ['@', '0', '@', 'General', '@', '@', '@', '@', '@']; // '@' = teks biasa
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/** Jalankan SEKALI secara manual untuk membuat sheet, header, dan folder bukti. */
function setup() {
  getTxSheet_();
  getSettingsSheet_();
  getFolder_();
  SpreadsheetApp.getActiveSpreadsheet().toast('Setup selesai. Sekarang lakukan Deploy > Web app.');
}

// ---------- Endpoint ----------
function doGet() {
  return out_({ ok: true, message: 'API Tabungan Bersama aktif. Gunakan dari aplikasi web.' });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'Request tidak valid.' });
  }

  if (String(body.pin || '') !== String(PIN)) {
    return out_({ ok: false, code: 'BAD_PIN', error: 'PIN salah.' });
  }

  const isWrite = body.action !== 'list';
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    if (isWrite) {
      lock.waitLock(20000);
      locked = true;
    }
    switch (body.action) {
      case 'list':         return out_(Object.assign({ ok: true }, listAll_()));
      case 'add':          return out_(addTransaction_(body.tx));
      case 'delete':       return out_(deleteTransaction_(body.id));
      case 'saveSettings': return out_(saveSettings_(body.groupName, body.targetAmount));
      default:             return out_({ ok: false, error: 'Aksi tidak dikenal.' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Ubah nilai tanggal dari Google Sheets menjadi YYYY-MM-DD.
 * Google Sheets dapat mengembalikan objek Date atau teks tanggal,
 * sedangkan aplikasi frontend mengharapkan string YYYY-MM-DD.
 */
function fmtDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(
      value,
      SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(),
      'yyyy-MM-dd'
    );
  }

  if (value === null || value === undefined || value === '') return '';

  // Pertahankan tanggal ISO yang sudah sesuai.
  var text = String(value).trim();
  var iso = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];

  // Tangani tanggal berbentuk teks dd/MM/yyyy.
  var dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return dmy[3] + '-' + ('0' + dmy[2]).slice(-2) + '-' + ('0' + dmy[1]).slice(-2);
  }

  var parsed = new Date(value);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(
      parsed,
      SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(),
      'yyyy-MM-dd'
    );
  }

  throw new Error('Tanggal transaksi tidak dapat dibaca: ' + text);
}

// ---------- Akses sheet ----------
function getTxSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_TX);
  if (!sh) {
    sh = ss.insertSheet(SHEET_TX);
    sh.getRange(1, 1, 1, TX_HEADERS.length).setValues([TX_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getSettingsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_SET);
  if (!sh) {
    sh = ss.insertSheet(SHEET_SET);
    sh.getRange(1, 1, 1, 2).setValues([['key', 'value']]).setFontWeight('bold');
    sh.getRange(2, 1, 2, 1).setNumberFormat('@');
    sh.getRange(2, 1, 2, 2).setValues([
      ['groupName', 'Tabungan Pelani & Andrian'],
      ['targetAmount', 5000000]
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('PROOF_FOLDER_ID');
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); } catch (e) { /* dibuat ulang di bawah */ }
  }
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('PROOF_FOLDER_ID', folder.getId());
  return folder;
}

// ---------- Aksi ----------
function listAll_() {
  const txSheet = getTxSheet_();
  const last = txSheet.getLastRow();
  const transactions = [];
  if (last > 1) {
    const rows = txSheet.getRange(2, 1, last - 1, TX_HEADERS.length).getValues();
    rows.forEach(function (r) {
      if (!r[0]) return;
      transactions.push({
        id: String(r[0]),
        createdAt: Number(r[1]) || 0,
        type: String(r[2]),
        amount: Number(r[3]) || 0,
        person: String(r[4]),
        category: String(r[5]),
        desc: String(r[6]),
        date: fmtDate_(r[7]),
        proofUrl: r[8] ? String(r[8]) : null
      });
    });
  }

  const settings = { groupName: 'Tabungan Pelani & Andrian', targetAmount: 5000000 };
  const setSheet = getSettingsSheet_();
  const setLast = setSheet.getLastRow();
  if (setLast > 1) {
    setSheet.getRange(2, 1, setLast - 1, 2).getValues().forEach(function (r) {
      if (r[0] === 'groupName' && r[1]) settings.groupName = String(r[1]);
      if (r[0] === 'targetAmount' && r[1] !== '') settings.targetAmount = Number(r[1]) || 0;
    });
  }
  return { settings: settings, transactions: transactions };
}

function addTransaction_(tx) {
  if (!tx) throw new Error('Data transaksi kosong.');
  const type = String(tx.type);
  const amount = Number(tx.amount);
  const person = String(tx.person || '').trim();
  const category = String(tx.category || '').trim();
  const desc = String(tx.desc || '').trim();
  const date = String(tx.date || '');

  if (type !== 'in' && type !== 'out') throw new Error('Tipe transaksi tidak valid.');
  if (!(amount > 0) || !isFinite(amount)) throw new Error('Nominal tidak valid.');
  if (!person || person.length > 50) throw new Error('Nama tidak valid.');
  if (!category || category.length > 60) throw new Error('Kategori tidak valid.');
  if (!desc || desc.length > 300) throw new Error('Keterangan wajib diisi (maks 300 karakter).');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Format tanggal tidak valid.');

  const id = Utilities.getUuid();
  const proofUrl = tx.proofData ? saveProof_(String(tx.proofData), id) : '';

  const sh = getTxSheet_();
  const row = sh.getLastRow() + 1;
  const range = sh.getRange(row, 1, 1, TX_HEADERS.length);
  range.setNumberFormats([TX_FORMATS]);   // format teks dulu agar "=..." tidak dianggap rumus
  range.setValues([[id, Date.now(), type, amount, person, category, desc, date, proofUrl]]);
  return { ok: true, id: id };
}

function deleteTransaction_(id) {
  if (!id) throw new Error('ID kosong.');
  const sh = getTxSheet_();
  const last = sh.getLastRow();
  if (last < 2) return { ok: true };
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      const proofUrl = String(sh.getRange(i + 2, 9).getValue() || '');
      sh.deleteRow(i + 2);
      trashProof_(proofUrl);
      return { ok: true };
    }
  }
  return { ok: true };
}

function saveSettings_(groupName, targetAmount) {
  const name = String(groupName || '').trim();
  const target = Number(targetAmount);
  if (!name || name.length > 100) throw new Error('Nama grup tidak valid.');
  if (!(target >= 0) || !isFinite(target)) throw new Error('Target tidak valid.');

  const sh = getSettingsSheet_();
  const last = sh.getLastRow();
  const keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues() : [];
  const write = function (key, value) {
    for (let i = 0; i < keys.length; i++) {
      if (keys[i][0] === key) {
        const c = sh.getRange(i + 2, 2);
        c.setNumberFormat('General'); // pastikan tidak terformat teks
        c.setValue(value);
        return;
      }
    }
    const row = sh.getLastRow() + 1;
    sh.getRange(row, 1).setNumberFormat('@').setValue(key);
    sh.getRange(row, 2).setValue(value);
  };
  write('groupName', name);
  write('targetAmount', target);
  return { ok: true };
}

// ---------- Bukti transfer (disimpan di Google Drive) ----------
function saveProof_(dataUrl, id) {
  const comma = dataUrl.indexOf(',');
  const header = dataUrl.substring(0, comma);
  const m = /^data:(image\/(?:jpeg|png|webp));base64$/.exec(header);
  if (comma < 0 || !m) throw new Error('Format gambar tidak valid.');

  const bytes = Utilities.base64Decode(dataUrl.substring(comma + 1));
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error('Gambar terlalu besar (maks 3 MB).');

  const ext = m[1] === 'image/png' ? 'png' : (m[1] === 'image/webp' ? 'webp' : 'jpg');
  const blob = Utilities.newBlob(bytes, m[1], 'bukti-' + id + '.' + ext);
  const file = getFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';
}

function trashProof_(proofUrl) {
  const m = /[?&]id=([^&]+)/.exec(proofUrl || '');
  if (!m) return;
  try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) { /* abaikan */ }
}
