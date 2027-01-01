// Just enough of Google Apps Script to run the real .gs files on this computer.
const fs = require('fs'), path = require('path'), vm = require('vm');

class Range {
  constructor(s, r, c, h = 1, w = 1) { Object.assign(this, { s, r, c, h, w }); }
  getValues() { return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) => this.s.d[this.r - 1 + i]?.[this.c - 1 + j] ?? '')); }
  setValues(v) {
    if (v.length !== this.h || v.some(x => x.length !== this.w)) throw new Error('setValues size mismatch');
    v.forEach((row, i) => row.forEach((x, j) => {
      if (typeof x === 'string' && x[0] === "'") x = x.slice(1);
      else if (typeof x === 'string' && x[0] === '=') x = '#FORMULA!'; // makes injection visible in tests
      const R = this.r - 1 + i; while (this.s.d.length <= R) this.s.d.push([]);
      this.s.d[R][this.c - 1 + j] = x;
    }));
    return this;
  }
  setFontWeight() { return this; } setBackground() { return this; } setDataValidation() { return this; }
}
class Sheet {
  constructor() { this.d = []; }
  getRange(r, c, h, w) { return new Range(this, r, c, h, w); }
  getLastRow() { return this.d.length; }
  getLastColumn() { return Math.max(...this.d.map(r => r.length)); }
  deleteRow(r) { if (r < 2 || r > this.d.length) throw new Error('deleteRow ' + r); this.d.splice(r - 1, 1); }
  getMaxRows() { return 1000; } setFrozenRows() {}
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
}
function create() {
  const sheets = {}, mail = [], cache = {};
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet()), setSpreadsheetTimeZone() {}, getSpreadsheetTimeZone: () => 'Asia/Kolkata' };
  const rule = { requireValueInList: () => rule, setAllowInvalid: () => rule, build: () => rule };
  const g = {
    console,
    SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss, flush() {}, newDataValidation: () => rule },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, hasLock: () => true }) },
    Maps: { newGeocoder: () => ({ reverseGeocode: () => ({ results: [{ address_components: [{ long_name: 'Test Nagar', types: ['sublocality', 'political'] }, { long_name: 'Bengaluru', types: ['locality'] }, { long_name: '560001', types: ['postal_code'] }] }] }) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    MailApp: { sendEmail: (...a) => { if (g.mailFails) throw new Error('quota'); mail.push(a); } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
    Utilities: { formatDate: (d, tz, f) => { const s = new Date(+d + 330 * 60000).toISOString(); return f.length > 10 ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); } }
  };
  const load = dir => vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script', dir, 'Code.gs'), 'utf8') + ';this', vm.createContext({ ...g, get MailApp() { return g.MailApp; } }));
  const pub = load('public'), studio = load('studio');
  studio.setup();
  const table = n => { const [h, ...r] = sheets[n].d; return r.map(x => Object.fromEntries(h.map((k, i) => [k, x[i] ?? '']))); };
  const set = (n, key, col, v) => { const [h, ...r] = sheets[n].d; r.find(x => String(x[0]) === key)[h.indexOf(col)] = v; };
  return { g, sheets, mail, pub, studio, table, set, get: () => JSON.parse(pub.doGet().t), post: b => JSON.parse(pub.doPost({ postData: { contents: typeof b === 'string' ? b : JSON.stringify(b) } }).t) };
}
module.exports = { create };
