/**
 * Butter Matter Co: STUDIO script (private).
 * Create this from inside the Google Sheet (Extensions > Apps Script), or as its own project with SHEET_ID filled in.
 *
 * 1. Run setup() once to create the tabs.
 * 2. Deploy as Web app > Execute as: Me > Who has access: Only myself
 */

// Blank when this script was created from inside the Sheet. Otherwise the long code in the Sheet's address.
var SHEET_ID = '';

var TZ = 'Asia/Kolkata';
var STATUSES = ['Awaiting WhatsApp', 'Message received', 'Confirmed', 'Paid', 'Dispatched', 'Delivered', 'Cancelled'];
var MENU_STATUSES = ['Available', 'Sold out', 'Hidden'];
var ACTIVE = ['Confirmed', 'Paid', 'Dispatched', 'Delivered'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Butter Matter studio')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Creates any missing tabs. Safe to run again: existing tabs are left alone. */
function setup() {
  var ss = book_();
  ss.setSpreadsheetTimeZone(TZ);

  tab_(ss, 'Menu', ['ID', 'Name', 'Description', 'Price', 'Image', 'Sort', 'Status', 'Available from', 'Available until', 'Group'], [
    ['classic', 'SAMPLE Brown Butter Classic', 'Replace this with your own item.', 100, 'images/sample-classic.jpg', 1, 'Available', '', '', 'Cookies'],
    ['chocolate', 'SAMPLE Dark Chocolate Chunk', 'Replace this with your own item.', 120, 'images/sample-chocolate.jpg', 2, 'Available', '', '', 'Cookies'],
    ['toffee', 'SAMPLE Salted Toffee', 'Replace this with your own item.', 130, 'images/sample-toffee.svg', 3, 'Available', '', '', 'Cookies'],
    ['oat', 'SAMPLE Oat and Raisin', 'Replace this with your own item.', 110, 'images/sample-oat.svg', 4, 'Sold out', '', '', 'Cookies'],
    ['seasonal', 'SAMPLE Seasonal Cookie', 'Replace this with your own item.', 140, 'images/sample-seasonal.jpg', 5, 'Sold out', '', '', 'Cookies'],
    ['box4', 'SAMPLE Box of 4', 'Replace this with your own item.', 420, 'images/sample-box4.svg', 6, 'Available', '', '', 'Boxes and gifts'],
    ['box12', 'SAMPLE Party Box of 12', 'Replace this with your own item.', 1200, 'images/sample-box12.svg', 7, 'Available', '', '', 'Boxes and gifts'],
    ['gift', 'SAMPLE Festive Gift Box', 'Replace this with your own item.', 950, 'images/sample-gift.svg', 8, 'Sold out', '', '', 'Boxes and gifts']
  ], { 'Status': MENU_STATUSES });

  tab_(ss, 'Settings', ['Setting', 'Value', 'What it does'], [
    ['Notice days', 2, 'Earliest delivery is this many days from today'],
    ['Booking window days', 21, 'How far ahead customers can order'],
    ['Closed weekdays', 'Mon', 'For example: Mon, Tue. Leave blank for none'],
    ['Time slots', '10 am – 1 pm, 1 – 4 pm, 4 – 7 pm', 'Separate with commas, earliest first. Leave blank to not ask for a time'],
    ['Max orders per day', 5, 'Counts Confirmed, Paid, Dispatched and Delivered orders'],
    ['UPI ID', '', 'Sent to customers after you confirm. Never shown on the website'],
    ['UPI name', '', 'The name customers should see when paying'],
    ['Alert email', '', 'Gets an email for every new order. Leave blank for none'],
    ['About name', '', 'Your name, for the About page heading'],
    ['About story', 'SAMPLE: Tell customers who you are and how you started baking.\n\nSAMPLE: Add a second paragraph about why you bake in small batches.', 'Your story. Press Ctrl+Enter for a new paragraph'],
    ['About photo', 'images/sample-about.svg', 'A public image address. Leave blank for none']
  ]);

  tab_(ss, 'Delivery areas', ['Pincode', 'Area', 'Approx fee', 'Active'], [
    ["'000001", 'SAMPLE: replace with your pincodes', 80, 'Yes']
  ], { 'Active': ['Yes', 'No'] });

  tab_(ss, 'Closed dates', ['Date', 'Reason'], []);

  tab_(ss, 'Orders', ['ID', 'Created', 'Status', 'Name', 'Phone', 'Address', 'Pincode', 'Notes', 'Delivery date', 'Items',
    'Items total', 'Approx delivery', 'Final delivery', 'Final total', 'Reminder sent', 'Last updated', 'Items data', 'Map pin', 'Time slot', 'Feedback asked'], [], { 'Status': STATUSES });
}

function tab_(ss, name, headers, rows, dropdowns) {
  var old = ss.getSheetByName(name);
  if (old) { // keep everything, but add any column or setting a newer version needs
    var have = old.getRange(1, 1, 1, old.getLastColumn()).getValues()[0];
    headers.filter(function (h) { return have.indexOf(h) < 0; }).forEach(function (h) {
      old.getRange(1, old.getLastColumn() + 1, 1, 1).setValues([[h]]);
    });
    if (name === 'Settings') {
      var known = table_(ss, name).rows.map(function (r) { return r['Setting']; });
      rows.filter(function (r) { return known.indexOf(r[0]) < 0; }).forEach(function (r) {
        old.getRange(old.getLastRow() + 1, 1, 1, r.length).setValues([r]);
      });
    }
    return;
  }
  var sheet = ss.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#ffedb5');
  sheet.setFrozenRows(1);
  if (rows.length) sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  Object.keys(dropdowns || {}).forEach(function (h) {
    sheet.getRange(2, headers.indexOf(h) + 1, sheet.getMaxRows() - 1, 1)
      .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(dropdowns[h], true).setAllowInvalid(false).build());
  });
}

/* ---------- called by the studio page ---------- */

function getState() {
  var ss = book_();
  var s = {};
  table_(ss, 'Settings').rows.forEach(function (r) { s[r['Setting']] = r['Value']; });
  return {
    today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'),
    settings: { upi: String(s['UPI ID'] || ''), upiName: String(s['UPI name'] || ''), limit: limit_(s),
      slots: String(s['Time slots'] || '').split(',').map(function (t) { return t.trim(); }) },
    orders: table_(ss, 'Orders').rows.map(function (r) { return order_(ss, r); }).reverse(),
    menu: table_(ss, 'Menu').rows.sort(function (a, b) { return Number(a['Sort'] || 999) - Number(b['Sort'] || 999); }).map(function (r) {
      return {
        id: String(r['ID']), name: String(r['Name']), desc: String(r['Description']), image: String(r['Image']),
        price: typeof r['Price'] === 'number' ? r['Price'] : 0, status: String(r['Status']), group: String(r['Group'] || '').trim(),
        from: day_(ss, r['Available from']), to: day_(ss, r['Available until'])
      };
    }),
    config: SETTINGS.reduce(function (o, k) { o[k] = s[k] === undefined ? '' : String(s[k]); if (k === 'Website link' && !o[k]) o[k] = WEBSITE; return o; }, {}),
    areas: table_(ss, 'Delivery areas').rows.map(function (r) {
      return { pin: String(r['Pincode']).trim(), name: String(r['Area']), fee: money_(r['Approx fee']) === null ? '' : money_(r['Approx fee']), active: r['Active'] !== 'No' };
    }),
    closed: table_(ss, 'Closed dates').rows.map(function (r) { return { date: day_(ss, r['Date']), reason: String(r['Reason']) }; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
  };
}

/**
 * Moves an order to a new status. Confirming also needs the final delivery fee.
 * Returns {warning} instead of saving when the day is already full, unless forced.
 */
function setStatus(id, status, finalFee, force) {
  if (STATUSES.indexOf(status) < 0) throw new Error('Unknown status');
  return locked_(function (ss) {
    var t = table_(ss, 'Orders');
    var row = find_(t, id);
    var changes = { 'Status': status };
    if (status === 'Confirmed') {
      if (finalFee === '' || finalFee === null || finalFee === undefined || !isFinite(finalFee) || Number(finalFee) < 0) throw new Error('Enter the final delivery fee');
      var date = day_(ss, row['Delivery date']);
      var s = {};
      table_(ss, 'Settings').rows.forEach(function (r) { s[r['Setting']] = r['Value']; });
      var others = t.rows.filter(function (r) {
        return String(r['ID']) !== id && ACTIVE.indexOf(r['Status']) >= 0 && day_(ss, r['Delivery date']) === date;
      }).length;
      if (others >= limit_(s) && !force) return { warning: 'You already have ' + others + ' orders for this date (limit ' + limit_(s) + '). Confirm anyway?' };
      changes['Final delivery'] = Number(finalFee);
      var items = order_(ss, row).itemsTotal;
      if (!(items > 0)) throw new Error('Fill in "Items total" for this order in the Sheet first');
      changes['Final total'] = items + Number(finalFee);
    }
    if (status === 'Paid' && order_(ss, row).finalTotal === null) throw new Error('Confirm the order with a final delivery fee first');
    update_(t, row, changes);
    return { state: getState() };
  });
}

function markReminded(id) {
  return locked_(function (ss) {
    var t = table_(ss, 'Orders');
    update_(t, find_(t, id), { 'Reminder sent': "'" + now_() });
    return { state: getState() };
  });
}

/* ---------- menu, areas, closed dates and settings. Everything is checked here before it reaches the Sheet. ---------- */

var SETTINGS = ['UPI ID', 'UPI name', 'Notice days', 'Booking window days', 'Closed weekdays', 'Time slots', 'Max orders per day', 'Alert email', 'About name', 'About story', 'About photo', 'Website link'];
var WEBSITE = 'https://butter-matter.suehsuthegreat.workers.dev/'; // until "Website link" is set
var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function save_(name, fn) {
  return locked_(function (ss) { fn(table_(ss, name), ss); SpreadsheetApp.flush(); return { state: getState() }; });
}

/** Adds an item, or changes one when item.id is given. */
function saveItem(item) {
  var name = words_(item.name, 80, 'Name'), price = Number(item.price);
  if (!name) throw new Error('Enter a name');
  if (!(price > 0 && price <= 100000)) throw new Error('Enter a price above 0');
  if (MENU_STATUSES.indexOf(item.status) < 0) throw new Error('Unknown status');
  var from = date_(item.from), to = date_(item.to);
  if (from && to && from > to) throw new Error('"Available from" must be before "until"');
  var v = {
    'Name': text_(name), 'Description': text_(words_(item.desc, 300, 'Description')), 'Price': price, 'Image': text_(photo_(item.image)),
    'Status': item.status, 'Available from': text_(from), 'Available until': text_(to), 'Group': text_(words_(item.group, 40, 'Group'))
  };
  return save_('Menu', function (t) {
    if (t.rows.some(function (r) { return String(r['Name']).trim().toLowerCase() === name.toLowerCase() && String(r['ID']) !== String(item.id || ''); })) throw new Error('You already have an item called ' + name);
    if (item.id) return update_(t, find_(t, item.id), v);
    var base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'item', id = base, n = 2;
    while (t.rows.some(function (r) { return String(r['ID']) === id; })) id = base + '-' + n++;
    v['ID'] = text_(id);
    v['Sort'] = t.rows.reduce(function (m, r) { return Math.max(m, Number(r['Sort']) || 0); }, 0) + 1;
    append_(t, v);
  });
}

function removeItem(id) { return save_('Menu', function (t) { t.sheet.deleteRow(find_(t, id)._row); }); }

/** A group is just the name its items share. Renaming to an existing name joins the two. */
function renameGroup(from, to) {
  to = words_(to, 40, 'Group');
  if (!to) throw new Error('Enter a group name');
  return save_('Menu', function (t) { inGroup_(t, from).forEach(function (r) { update_(t, r, { 'Group': text_(to) }); }); });
}

/** moveTo is another group's name, or null to delete the group's items too. */
function removeGroup(name, moveTo) {
  return save_('Menu', function (t) {
    var rows = inGroup_(t, name);
    if (typeof moveTo === 'string') return rows.forEach(function (r) { update_(t, r, { 'Group': text_(words_(moveTo, 40, 'Group')) }); });
    rows.sort(function (a, b) { return b._row - a._row; }).forEach(function (r) { t.sheet.deleteRow(r._row); }); // from the bottom, so row numbers stay right
  });
}

/** Adds a delivery area, or changes the one that had the pincode "old". */
function saveArea(area, old) {
  var pin = String(area.pin || '').trim(), fee = Number(area.fee);
  if (!/^[1-9]\d{5}$/.test(pin)) throw new Error('Enter a 6-digit pincode');
  if (String(area.fee).trim() === '' || !(fee >= 0 && fee <= 100000)) throw new Error('Enter the delivery fee');
  var v = { 'Pincode': text_(pin), 'Area': text_(words_(area.name, 60, 'Area')), 'Approx fee': fee, 'Active': area.active ? 'Yes' : 'No' };
  return save_('Delivery areas', function (t) {
    var at = function (p) { return t.rows.filter(function (r) { return String(r['Pincode']).trim() === p; })[0]; };
    if (pin !== old && at(pin)) throw new Error('You already have ' + pin);
    if (!old) return append_(t, v);
    if (!at(old)) throw new Error('Could not find ' + old);
    update_(t, at(old), v);
  });
}
function removeArea(pin) {
  return save_('Delivery areas', function (t) {
    var r = t.rows.filter(function (x) { return String(x['Pincode']).trim() === String(pin); })[0];
    if (!r) throw new Error('Could not find ' + pin);
    t.sheet.deleteRow(r._row);
  });
}

function addClosedDate(date, reason) {
  date = date_(date);
  if (!date) throw new Error('Pick a date');
  return save_('Closed dates', function (t, ss) {
    if (t.rows.some(function (r) { return day_(ss, r['Date']) === date; })) throw new Error('That date is already closed');
    append_(t, { 'Date': text_(date), 'Reason': text_(words_(reason, 80, 'Reason')) });
  });
}
function removeClosedDate(date) {
  return save_('Closed dates', function (t, ss) {
    t.rows.filter(function (r) { return day_(ss, r['Date']) === date; }).reverse().forEach(function (r) { t.sheet.deleteRow(r._row); });
  });
}

function saveSettings(input) {
  var whole = function (k, min, max) {
    var n = Number(input[k]);
    if (String(input[k]).trim() === '' || n !== Math.floor(n) || n < min || n > max) throw new Error(k + ' must be a whole number from ' + min + ' to ' + max);
    return n;
  };
  var check = {
    'UPI ID': function (v) { v = words_(v, 100, 'UPI ID'); if (v && !/^[\w.\-]{2,}@[A-Za-z][A-Za-z0-9]+$/.test(v)) throw new Error('That UPI ID does not look right. It should be like name@bank'); return text_(v); },
    'UPI name': function (v) { return text_(words_(v, 80, 'UPI name')); },
    'Notice days': function () { return whole('Notice days', 0, 30); },
    'Booking window days': function () { return whole('Booking window days', 1, 90); },
    'Max orders per day': function () { return whole('Max orders per day', 1, 100); },
    'Closed weekdays': function (v) { var d = String(v); return text_(WEEKDAYS.filter(function (w) { return d.indexOf(w) >= 0; }).join(', ')); },
    'Time slots': function (v) {
      var all = String(v).split(/[\n,]/).map(function (t) { return t.trim(); }).filter(String);
      if (all.some(function (t) { return t.length > 40; })) throw new Error('Keep each time slot under 40 letters');
      return text_(all.join(', '));
    },
    'Alert email': function (v) { v = words_(v, 120, 'Alert email'); if (v && !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(v)) throw new Error('That email does not look right'); return text_(v); },
    'About name': function (v) { return text_(words_(v, 60, 'Your name')); },
    'About story': function (v) { return text_(words_(v, 3000, 'Your story')); },
    'About photo': function (v) { return text_(photo_(v)); },
    'Website link': function (v) { v = words_(v, 200, 'Website link'); if (v && !/^https:\/\/[^\s"'<>]+$/.test(v)) throw new Error('The website link must start with https://'); return text_(v); }
  };
  var clean = {};
  Object.keys(input).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(check, k)) throw new Error('Unknown setting'); clean[k] = check[k](input[k]); });
  return save_('Settings', function (t) {
    Object.keys(clean).forEach(function (k) {
      var row = t.rows.filter(function (r) { return r['Setting'] === k; })[0];
      if (row) update_(t, row, { 'Value': clean[k] });
      else append_(t, { 'Setting': k, 'Value': clean[k] });
    });
  });
}

function inGroup_(t, name) {
  var rows = t.rows.filter(function (r) { return String(r['Group'] || '').trim() === String(name); });
  if (!rows.length) throw new Error('That group is no longer there');
  return rows;
}
function append_(t, v) {
  Object.keys(v).forEach(function (h) { if (t.headers.indexOf(h) < 0) throw new Error('The Sheet has no "' + h + '" column. Run setup in Apps Script to add it.'); });
  t.sheet.getRange(t.sheet.getLastRow() + 1, 1, 1, t.headers.length).setValues([t.headers.map(function (h) { return h in v ? v[h] : ''; })]);
}
function words_(v, max, label) {
  v = String(v === undefined || v === null ? '' : v).replace(/\r/g, '').trim();
  if (v.length > max) throw new Error(label + ' is too long (' + max + ' letters at most)');
  return v;
}
/** The apostrophe makes Sheets keep plain text: never a formula, number or date. */
function text_(v) { return v === '' ? '' : "'" + v; }
function date_(v) {
  v = String(v || '').trim();
  if (v && !/^\d{4}-\d\d-\d\d$/.test(v)) throw new Error('That date does not look right');
  return v;
}
function photo_(v) {
  v = words_(v, 500, 'Photo link');
  if (v && !/^(images\/[\w.\-]+|https:\/\/[^\s"'<>]+)$/.test(v)) throw new Error('The photo link must start with https://');
  return v;
}

/** Notes when feedback was asked for, or 'Skipped'. Adds its column the first time, so older sheets need no setup. */
function markFeedback(id, skip) {
  return locked_(function (ss) {
    var t = table_(ss, 'Orders'), h = 'Feedback asked', row = find_(t, id);
    if (row['Status'] !== 'Delivered') throw new Error('Mark the order delivered first');
    if (t.headers.indexOf(h) < 0) { t.sheet.getRange(1, t.headers.length + 1, 1, 1).setValues([[h]]); t.headers.push(h); }
    var v = {}; v[h] = skip ? 'Skipped' : "'" + now_();
    update_(t, row, v);
    return { state: getState() };
  });
}

function setMenuStatus(id, status) {
  if (MENU_STATUSES.indexOf(status) < 0) throw new Error('Unknown status');
  return locked_(function (ss) {
    var t = table_(ss, 'Menu');
    update_(t, find_(t, id), { 'Status': status });
    return { state: getState() };
  });
}

/* ---------- helpers (the trailing _ keeps them private) ---------- */

function book_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet(); }

function locked_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var out = fn(book_());
    SpreadsheetApp.flush();
    return out;
  } finally {
    lock.releaseLock();
  }
}

function order_(ss, r) {
  var lines = [];
  try { lines = JSON.parse(r['Items data']); } catch (err) { /* a row typed by hand: Items text is still shown */ }
  var items = money_(r['Items total']);
  if (items === null) items = lines.reduce(function (sum, l) { return sum + l.price * l.qty; }, 0);
  var finalFee = money_(r['Final delivery']), finalTotal = money_(r['Final total']);
  var problem = ['Items total', 'Approx delivery', 'Final delivery', 'Final total'].map(function (h) {
    if (r[h] === undefined) return 'The Orders tab has no "' + h + '" column.';
    return String(r[h]).trim() !== '' && money_(r[h]) === null ? '"' + h + '" in the Sheet says "' + String(r[h]).slice(0, 30) + '", which is not an amount.' : '';
  }).filter(String).join(' ');
  return {
    id: String(r['ID']), created: String(r['Created']), status: String(r['Status']), name: String(r['Name']),
    phone: String(r['Phone']).replace(/\D/g, '').slice(-10), address: String(r['Address']), pincode: String(r['Pincode']),
    map: /^https:\/\/maps\.google\.com\/\?q=[\d.,-]+$/.test(r['Map pin']) ? r['Map pin'] : '',
    notes: String(r['Notes']), date: day_(ss, r['Delivery date']), slot: String(r['Time slot'] || ''), items: String(r['Items']), lines: lines,
    itemsTotal: items, approxFee: money_(r['Approx delivery']), finalFee: finalFee,
    finalTotal: finalTotal === null && finalFee !== null ? items + finalFee : finalTotal,
    problem: problem, updated: stamp_(ss, r['Last updated']), reminded: stamp_(ss, r['Reminder sent']), feedback: stamp_(ss, r['Feedback asked'] || '')
  };
}

/** An amount from the sheet. Accepts 170, "170", "₹1,170" and "Rs 170". Anything else, or nothing, is null. */
function money_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var t = String(v === undefined || v === null ? '' : v).replace(/^\s*(₹|rs\.?|inr)/i, '').replace(/[,\s]/g, '');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

function table_(ss, name) {
  var sheet = ss.getSheetByName(name);
  var values = sheet.getDataRange().getValues();
  var headers = values.shift().map(function (h) { return String(h).trim(); }); // a stray space shouldn't hide a column
  var rows = [];
  values.forEach(function (row, i) {
    if (row[0] === '') return;
    var o = { _row: i + 2 };
    headers.forEach(function (h, c) { o[h] = row[c]; });
    rows.push(o);
  });
  return { sheet: sheet, headers: headers, rows: rows };
}

function find_(t, id) {
  var row = t.rows.filter(function (r) { return String(r['ID']) === String(id); })[0];
  if (!row) throw new Error('Could not find ' + id);
  return row;
}

function update_(t, row, changes) {
  if (t.headers.indexOf('Last updated') >= 0) changes['Last updated'] = "'" + now_();
  Object.keys(changes).forEach(function (h) { // check first, so nothing is half saved
    if (t.headers.indexOf(h) < 0) throw new Error('The Sheet has no "' + h + '" column. Run setup in Apps Script to add it.');
  });
  Object.keys(changes).forEach(function (h) {
    t.sheet.getRange(row._row, t.headers.indexOf(h) + 1, 1, 1).setValues([[changes[h]]]);
  });
}

function limit_(s) { return typeof s['Max orders per day'] === 'number' ? s['Max orders per day'] : 5; }

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }

function isDate_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }

function day_(ss, v) { return isDate_(v) ? Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd') : String(v).trim(); }

function stamp_(ss, v) { return isDate_(v) ? Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm') : String(v); }
