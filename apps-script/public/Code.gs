/**
 * Butter Matter Co: PUBLIC script.
 * Shows the menu and accepts new orders. It has no code to read orders back
 * or change a status; that lives in the separate studio script.
 *
 * Deploy as Web app > Execute as: Me > Who has access: Anyone
 */

// The long code in your Google Sheet's address: /spreadsheets/d/THIS_PART/edit
var SHEET_ID = 'PASTE_YOUR_SHEET_ID_HERE';

var TZ = 'Asia/Kolkata';
var ACTIVE = ['Confirmed', 'Paid', 'Dispatched', 'Delivered']; // these use up daily capacity
var MAX_QTY = 20;
// Brakes on fake orders. Past a limit nothing is saved or emailed, but the website still opens WhatsApp
// with the full order, so a real customer is never locked out.
var MAX_ORDERS_PER_HOUR = 15;
var MAX_ORDERS_PER_DAY = 40;
var MAX_WAITING_PER_PHONE = 3; // orders from one number still at "Awaiting WhatsApp"
var MAX_LOOKUPS_PER_HOUR = 60; // Google's free location lookups are limited per day

function doGet() {
  try {
    var ss = SpreadsheetApp.openById(SHEET_ID);
    var s = settings_(ss);
    return json_({
      ok: true,
      about: { name: String(s['About name'] || ''), story: String(s['About story'] || ''), photo: String(s['About photo'] || '') },
      menu: readMenu_(ss),
      dates: openDates_(ss),
      slots: slots_(s),
      areas: readAreas_(ss)
    });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, code: 'error' });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var saved = null;
  var result;
  try {
    var input = JSON.parse(e.postData.contents);
    if (input.website) return json_({ ok: false, code: 'rejected', message: 'Sorry, that did not go through.' });
    if (input.action === 'locate') return json_(locate_(input));
    lock.waitLock(10000);
    var ss = SpreadsheetApp.openById(SHEET_ID);
    result = placeOrder_(ss, input);
    saved = result.saved;
    delete result.saved;
    SpreadsheetApp.flush();
  } catch (err) {
    console.error(err);
    result = { ok: false, code: 'error' };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
  if (saved) alertOwner_(saved);
  return json_(result);
}

/** A map position inside India, or null. */
function point_(input) {
  var lat = input.lat, lng = input.lng;
  return typeof lat === 'number' && typeof lng === 'number' && lat > 6 && lat < 38 && lng > 68 && lng < 98 ? { lat: lat, lng: lng } : null;
}

/** Turns a position into an area name and pincode, using the Maps service built into Apps Script. Nothing is stored. */
function locate_(input) {
  var p = point_(input);
  if (!p || !allow_('lookups-this-hour', MAX_LOOKUPS_PER_HOUR)) return { ok: false, code: 'error' };
  var found = { pincode: '', small: '', city: '' };
  (Maps.newGeocoder().reverseGeocode(p.lat, p.lng).results || []).slice(0, 5).forEach(function (r) {
    r.address_components.forEach(function (c) {
      var is = function (t) { return c.types.indexOf(t) >= 0; };
      if (is('postal_code') && /^[1-9]\d{5}$/.test(c.long_name)) found.pincode = found.pincode || c.long_name;
      if (is('sublocality') || is('neighborhood')) found.small = found.small || c.long_name;
      if (is('locality')) found.city = found.city || c.long_name;
    });
  });
  return { ok: true, pincode: found.pincode, area: [found.small, found.city].filter(String).join(', ') };
}

/** Counts uses in the current hour and says whether another is allowed. */
function allow_(key, max) {
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get(key) || 0);
  if (count >= max) return false;
  cache.put(key, String(count + 1), 3600);
  return true;
}

function placeOrder_(ss, input) {
  var id = String(input.id || '');
  var name = clean_(input.name, 80);
  var phone = String(input.phone || '').replace(/\D/g, '').replace(/^(?:91(?=\d{10}$)|0+)/, '');
  var spot = point_(input);
  var address = clean_(input.address, 400);
  var pincode = String(input.pincode || '').replace(/\D/g, '');
  var notes = clean_(input.notes, 400);
  var date = String(input.date || '');
  var slot = String(input.slot || '');

  if (!/^BM-\d{4}-[A-Z0-9]{4}$/.test(id)) return reject_('Please refresh the page and try again.');

  // The same order sent twice (double tap, retry) must not create a second row.
  var sheet = ss.getSheetByName('Orders');
  var orders = rows_(sheet);
  for (var i = 0; i < orders.length; i++) {
    if (String(orders[i]['ID']) !== id) continue;
    if (String(orders[i]['Phone']) !== phone) return { ok: false, code: 'id_taken' };
    return {
      ok: true, id: id,
      itemsTotal: Number(orders[i]['Items total']),
      fee: orders[i]['Approx delivery'] === '' ? null : Number(orders[i]['Approx delivery'])
    };
  }

  if (name.length < 2) return reject_('Please enter your name.');
  if (!/^[6-9]\d{9}$/.test(phone) || /^(\d)\1{9}$/.test(phone)) return reject_('Please enter a 10-digit mobile number.');
  if (address.length < 10) return reject_('Please enter your full address.');
  if (!/^[1-9]\d{5}$/.test(pincode)) return reject_('Please enter a 6-digit pincode.');

  var day = openDates_(ss, orders).filter(function (d) { return d.date === date; })[0];
  if (!day) return reject_('That delivery date is no longer open. Please pick another.', 'date');
  if (day.full) return reject_('That delivery date has just filled up. Please pick another.', 'date');
  var slots = slots_(settings_(ss));
  if (slots.length ? slots.indexOf(slot) < 0 : slot) return reject_(slot ? 'That time slot is no longer offered. Please pick another.' : 'Please pick a time slot.', 'slot');

  var menu = {};
  readMenu_(ss).forEach(function (m) { menu[m.id] = m; });
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 50) return reject_('Your order is empty.', 'items');

  var lines = [];
  var itemsTotal = 0;
  var seen = {};
  for (var j = 0; j < input.items.length; j++) {
    var itemId = String(input.items[j].id);
    var qty = Number(input.items[j].qty);
    var m = Object.prototype.hasOwnProperty.call(menu, itemId) ? menu[itemId] : null;
    if (!m || m.status !== 'Available') return reject_((m ? m.name : 'An item') + ' is no longer available.', 'items');
    if (seen[itemId] || qty !== Math.floor(qty) || qty < 1 || qty > MAX_QTY) return reject_('Please check the quantities.', 'items');
    if ((m.from && date < m.from) || (m.to && date > m.to)) return reject_(m.name + ' is not available on that date.', 'date');
    seen[itemId] = true;
    lines.push({ id: m.id, name: m.name, price: m.price, qty: qty });
    itemsTotal += m.price * qty;
  }

  var area = readAreas_(ss).filter(function (a) { return a.pin === pincode; })[0];
  if (area && !area.active) return reject_('Sorry, we do not deliver to ' + pincode + ' yet.', 'pincode');
  var fee = area ? area.fee : null;

  // The sheet decides the price. If the page showed something else, ask again.
  var shownFee = input.fee === null || input.fee === undefined ? null : Number(input.fee);
  if (Number(input.itemsTotal) !== itemsTotal || shownFee !== fee) {
    return { ok: false, code: 'changed', itemsTotal: itemsTotal, fee: fee, menu: readMenu_(ss), areas: readAreas_(ss) };
  }

  var now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  var today = orders.filter(function (o) { return day_(ss, o['Created']).slice(0, 10) === now.slice(0, 10); }).length;
  var waiting = orders.filter(function (o) { return String(o['Phone']) === phone && o['Status'] === 'Awaiting WhatsApp'; }).length;
  if (today >= MAX_ORDERS_PER_DAY || waiting >= MAX_WAITING_PER_PHONE || !allow_('orders-this-hour', MAX_ORDERS_PER_HOUR)) return { ok: false, code: 'error' };

  var order = {
    'ID': text_(id),
    'Created': text_(now),
    'Status': 'Awaiting WhatsApp',
    'Name': text_(name),
    'Phone': text_(phone),
    'Address': text_(address),
    'Pincode': text_(pincode),
    'Map pin': spot ? 'https://maps.google.com/?q=' + spot.lat + ',' + spot.lng : '',
    'Notes': text_(notes),
    'Delivery date': text_(date),
    'Time slot': text_(slot),
    'Items': text_(lines.map(function (l) { return l.qty + ' x ' + l.name; }).join(', ')),
    'Items total': itemsTotal,
    'Approx delivery': fee === null ? '' : fee,
    'Final delivery': '',
    'Final total': '',
    'Reminder sent': '',
    'Last updated': text_(now),
    'Items data': text_(JSON.stringify(lines))
  };
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, headers.length)
    .setValues([headers.map(function (h) { return h in order ? order[h] : ''; })]);

  return {
    ok: true, id: id, itemsTotal: itemsTotal, fee: fee,
    saved: { id: id, date: date + (slot ? ', ' + slot : ''), name: name, lines: lines, itemsTotal: itemsTotal, to: settings_(ss)['Alert email'] }
  };
}

function alertOwner_(o) {
  try {
    if (!o.to) return;
    MailApp.sendEmail(String(o.to), 'New order ' + o.id + ' for ' + o.date,
      o.lines.map(function (l) { return l.qty + ' x ' + l.name; }).join('\n') +
      '\n\nItems total: Rs ' + o.itemsTotal + '\nName: ' + o.name +
      '\n\nStatus: Awaiting WhatsApp. Open the studio page to continue.');
  } catch (err) {
    console.error(err); // the order is already saved, so never fail because of email
  }
}

/* ---------- reading the sheet ---------- */

function readMenu_(ss) {
  return rows_(ss.getSheetByName('Menu'))
    .filter(function (r) {
      return r['ID'] !== '' && (r['Status'] === 'Available' || r['Status'] === 'Sold out') &&
        typeof r['Price'] === 'number' && r['Price'] > 0;
    })
    .sort(function (a, b) { return Number(a['Sort'] || 999) - Number(b['Sort'] || 999); })
    .map(function (r) {
      return {
        id: String(r['ID']), name: String(r['Name']), desc: String(r['Description']),
        price: r['Price'], image: String(r['Image']), status: r['Status'], group: String(r['Group'] || '').trim(),
        from: day_(ss, r['Available from']), to: day_(ss, r['Available until'])
      };
    });
}

function readAreas_(ss) {
  return rows_(ss.getSheetByName('Delivery areas'))
    .filter(function (r) { return r['Pincode'] !== '' && (r['Active'] === 'No' || typeof r['Approx fee'] === 'number'); })
    .map(function (r) {
      return { pin: String(r['Pincode']).trim(), name: String(r['Area']), fee: Number(r['Approx fee'] || 0), active: r['Active'] !== 'No' };
    });
}

function openDates_(ss, orders) {
  var s = settings_(ss);
  var notice = number_(s['Notice days'], 2);
  var windowDays = Math.min(number_(s['Booking window days'], 21), 90);
  var limit = number_(s['Max orders per day'], 5);
  var closedWeekdays = String(s['Closed weekdays'] || '').toLowerCase();
  var closed = {};
  rows_(ss.getSheetByName('Closed dates')).forEach(function (r) { closed[day_(ss, r['Date'])] = true; });
  var used = {};
  (orders || rows_(ss.getSheetByName('Orders'))).forEach(function (o) {
    if (ACTIVE.indexOf(o['Status']) < 0) return;
    var d = day_(ss, o['Delivery date']);
    used[d] = (used[d] || 0) + 1;
  });

  var names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd').split('-').map(Number);
  var out = [];
  for (var i = notice; i <= windowDays; i++) {
    var d = new Date(Date.UTC(today[0], today[1] - 1, today[2] + i));
    var key = d.toISOString().slice(0, 10);
    if (closed[key] || closedWeekdays.indexOf(names[d.getUTCDay()]) >= 0) continue;
    out.push({ date: key, full: (used[key] || 0) >= limit });
  }
  return out;
}

/** The time slots customers can choose, as typed in Settings. None means the site doesn't ask. */
function slots_(s) {
  return String(s['Time slots'] || '').split(',').map(function (t) { return t.trim().slice(0, 40); })
    .filter(function (t, i, all) { return t && all.indexOf(t) === i; });
}

function settings_(ss) {
  var out = {};
  rows_(ss.getSheetByName('Settings')).forEach(function (r) { out[r['Setting']] = r['Value']; });
  return out;
}

/** Sheet rows as objects keyed by the header row, so columns can be reordered safely. */
function rows_(sheet) {
  var values = sheet.getDataRange().getValues();
  var headers = values.shift();
  return values
    .filter(function (row) { return row.some(function (c) { return c !== ''; }); })
    .map(function (row) {
      var o = {};
      headers.forEach(function (h, i) { o[h] = row[i]; });
      return o;
    });
}

/* ---------- small helpers ---------- */

function day_(ss, v) {
  if (v === '' || v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v).trim();
}

function number_(v, fallback) { return typeof v === 'number' && v >= 0 ? v : fallback; }

function clean_(v, max) { return String(v || '').replace(/[\u0000-\u0009\u000B-\u001F]/g, ' ').trim().slice(0, max); }

/** The leading apostrophe makes Sheets store plain text, never a formula, date or number. */
function text_(v) { return v === '' ? '' : "'" + v; }

function reject_(message, field) { return { ok: false, code: 'rejected', message: message, field: field || '' }; }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
