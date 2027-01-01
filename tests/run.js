// node tests/run.js
const assert = require('assert'), { create } = require('./fake-google');
let n = 0;
const test = (name, fn) => { fn(fresh()); n++; console.log('ok  ' + name); };
function fresh() {
  const w = create();
  w.sheets['Delivery areas'].d.push(['560001', 'Test area', 80, 'Yes'], [560002, 'Far away', 0, 'No']);
  w.set('Settings', 'Alert email', 'Value', 'owner@example.com');
  w.date = w.get().dates[0].date;
  w.order = (o = {}) => ({ id: 'BM-0101-AAAA', items: [{ id: 'classic', qty: 2 }], date: w.date, slot: w.get().slots[0], name: 'Test Person', phone: '9000000001', address: '12 Example Street', pincode: '560001', notes: '', itemsTotal: 200, fee: 80, ...o });
  return w;
}
const rejected = (r, re) => { assert.equal(r.code, 'rejected'); if (re) assert.match(r.message, re); };

test('normal order is saved as Awaiting WhatsApp and emailed', w => {
  const r = w.post(w.order()); assert.deepEqual([r.ok, r.itemsTotal, r.fee], [true, 200, 80]);
  const o = w.table('Orders')[0]; assert.equal(o.Status, 'Awaiting WhatsApp'); assert.equal(o.Items, '2 x SAMPLE Brown Butter Classic'); assert.equal(o.Phone, '9000000001'); assert.equal(w.mail.length, 1);
});
test('double tap keeps one row; the same ID from someone else is refused', w => {
  w.post(w.order()); assert.equal(w.post(w.order()).ok, true); assert.equal(w.table('Orders').length, 1);
  assert.equal(w.post(w.order({ phone: '9000000002' })).code, 'id_taken');
});
test('changed or tampered price or fee is not saved', w => {
  assert.equal(w.post(w.order({ itemsTotal: 2 })).code, 'changed');
  w.set('Menu', 'classic', 'Price', 150); const r = w.post(w.order()); assert.deepEqual([r.code, r.itemsTotal], ['changed', 300]);
  assert.equal(w.post(w.order({ itemsTotal: 300, fee: 0 })).code, 'changed'); assert.equal(w.table('Orders').length, 0);
});
test('sold out, hidden and unknown items', w => {
  rejected(w.post(w.order({ items: [{ id: 'seasonal', qty: 1 }] })), /no longer available/);
  w.studio.setMenuStatus('classic', 'Hidden'); rejected(w.post(w.order())); assert(!w.get().menu.some(m => m.id === 'classic'));
  rejected(w.post(w.order({ items: [{ id: 'constructor', qty: 1 }] })));
});
test('bad quantities', w => { for (const qty of [0, -1, 1.5, 21, 'x']) rejected(w.post(w.order({ items: [{ id: 'classic', qty }] }))); });
test('item date window, typed as a date cell', w => {
  w.set('Menu', 'classic', 'Available from', new Date(w.get().dates[3].date + 'T00:00:00+05:30'));
  rejected(w.post(w.order()), /not available on that date/); assert.equal(w.post(w.order({ date: w.get().dates[3].date })).ok, true);
});
test('closed weekday, closed date and past date', w => {
  assert(w.get().dates.every(d => new Date(d.date).getUTCDay() !== 1));
  w.sheets['Closed dates'].d.push([w.date, '']); rejected(w.post(w.order()), /no longer open/); rejected(w.post(w.order({ date: '2020-01-01' })));
});
test('only confirmed orders fill a day; studio warns past the limit', w => {
  w.set('Settings', 'Max orders per day', 'Value', 1);
  w.post(w.order()); w.post(w.order({ id: 'BM-0101-BBBB' })); assert.equal(w.get().dates[0].full, false);
  w.studio.setStatus('BM-0101-AAAA', 'Confirmed', 80); assert.equal(w.get().dates[0].full, true); rejected(w.post(w.order({ id: 'BM-0101-CCCC' })), /filled up/);
  assert.match(w.studio.setStatus('BM-0101-BBBB', 'Confirmed', 80).warning, /limit 1/); assert(w.studio.setStatus('BM-0101-BBBB', 'Confirmed', 80, true).state);
});
test('unlisted pincode has no fee; inactive pincode is declined', w => {
  assert.equal(w.post(w.order({ pincode: '560099', fee: null })).fee, null); rejected(w.post(w.order({ id: 'BM-0101-BBBB', pincode: '560002', fee: 0 })), /do not deliver/);
});
test('formula-like text stays text', w => { w.post(w.order({ notes: '=IMPORTXML("x")', name: '=1+1' })); const o = w.table('Orders')[0]; assert.equal(o.Notes, '=IMPORTXML("x")'); assert.equal(o.Name, '=1+1'); });
test('bots, junk and email failure', w => {
  assert.equal(w.post(w.order({ website: 'x' })).ok, false); const e = console.error; console.error = () => {}; assert.equal(w.post('{').code, 'error');
  w.g.mailFails = true; assert.equal(w.post(w.order()).ok, true); console.error = e;
});
const many = (w, from, to) => { for (let i = from; i < to; i++) assert(w.post(w.order({ id: 'BM-0101-A' + String(i).padStart(3, '0'), phone: '90000001' + String(i).padStart(2, '0') })).ok); };
test('hourly brake', w => { many(w, 0, 15); assert.equal(w.post(w.order()).code, 'error'); assert.equal(w.table('Orders').length, 15); assert.equal(w.mail.length, 15); });
test('daily brake counts orders already in the sheet, but not older ones', w => {
  many(w, 0, 1); const s = w.sheets.Orders.d, row = s[1], c = s[0].indexOf('Created');
  const add = (n, created) => { for (let i = 0; i < n; i++) { const r = row.slice(); r[0] = 'OLD-' + created + i; if (created) r[c] = created; s.push(r); } };
  add(60, '2020-01-01 10:00'); assert(w.post(w.order({ id: 'BM-0101-BBBB' })).ok);
  add(38, ''); assert.equal(w.post(w.order({ id: 'BM-0101-CCCC', phone: '9000000002' })).code, 'error');
});
test('one phone number can have three orders waiting, and more once they move on', w => {
  for (const x of 'ABC') assert(w.post(w.order({ id: 'BM-0101-AAA' + x })).ok);
  assert.equal(w.post(w.order({ id: 'BM-0101-AAAD' })).code, 'error'); assert(w.post(w.order({ id: 'BM-0101-AAAA' })).ok, 'a retry still works');
  assert(w.post(w.order({ id: 'BM-0101-AAAE', phone: '9000000002' })).ok);
  w.studio.setStatus('BM-0101-AAAA', 'Message received'); assert(w.post(w.order({ id: 'BM-0101-AAAD' })).ok);
});
test('studio flow with a final fee different from the estimate', w => {
  w.post(w.order()); const id = 'BM-0101-AAAA'; assert.throws(() => w.studio.setStatus(id, 'Paid'), /Confirm the order/); assert.throws(() => w.studio.setStatus(id, 'Confirmed', ''), /final delivery fee/);
  w.studio.markReminded(id); w.studio.setStatus(id, 'Message received'); w.studio.setStatus(id, 'Confirmed', 110);
  for (const s of ['Paid', 'Dispatched', 'Delivered']) w.studio.setStatus(id, s);
  const o = w.studio.getState().orders[0]; assert.deepEqual([o.status, o.finalFee, o.finalTotal, o.lines[0].qty], ['Delivered', 110, 310, 2]);
});
test('public script reveals no orders, UPI or email', w => {
  w.set('Settings', 'UPI ID', 'Value', 'secret@upi'); w.post(w.order());
  const s = JSON.stringify(w.get()); assert(!/secret@upi|owner@example|Test Person|9000000001|BM-0101/.test(s)); assert.equal(w.pub.setStatus, undefined);
});
test('phone numbers: +91 and 0 prefixes are accepted, wrong ones are not', w => {
  ['+91 90000 00001', '919000000001', '09000000001'].forEach((phone, i) => assert.equal(w.post(w.order({ id: 'BM-0101-AAA' + i, phone })).ok, true));
  assert(w.table('Orders').every(o => o.Phone === '9000000001'));
  for (const phone of ['5000000001', '900000000', '90000000012', '9999999999', '']) rejected(w.post(w.order({ id: 'BM-0101-BBBB', phone })), /10-digit/);
});
test('location: lookup, saved pin, and positions outside India ignored', w => {
  assert.deepEqual(w.post({ action: 'locate', lat: 12.97, lng: 77.59 }), { ok: true, pincode: '560001', area: 'Test Nagar, Bengaluru' });
  assert.equal(w.post({ action: 'locate', lat: 51.5, lng: 0 }).ok, false); assert.equal(w.table('Orders').length, 0);
  w.post(w.order({ lat: 12.97, lng: 77.59 })); assert.equal(w.studio.getState().orders[0].map, 'https://maps.google.com/?q=12.97,77.59');
  w.post(w.order({ id: 'BM-0101-BBBB', lat: '=1', lng: 77 })); assert.equal(w.table('Orders')[1]['Map pin'], '');
});
test('setup adds a missing column to an older sheet', w => { w.sheets.Orders.d[0].pop(); w.studio.setup(); assert(w.sheets.Orders.d[0].includes('Map pin')); });
test('time slots: required, checked, saved, shown in the studio, and optional for the owner', w => {
  assert.deepEqual(w.get().slots, ['10 am – 1 pm', '1 – 4 pm', '4 – 7 pm']);
  rejected(w.post(w.order({ slot: '' })), /pick a time slot/); assert.equal(w.post(w.order({ slot: '=1+1' })).field, 'slot');
  assert(w.post(w.order({ slot: '1 – 4 pm' })).ok); assert.equal(w.studio.getState().orders[0].slot, '1 – 4 pm'); assert.match(JSON.stringify(w.mail), /1 – 4 pm/);
  w.set('Settings', 'Time slots', 'Value', ''); assert.deepEqual(w.get().slots, []); assert(w.post(w.order({ id: 'BM-0101-BBBB', slot: '' })).ok);
});
test('setup adds a missing setting without changing the others', w => {
  const d = w.sheets.Settings.d; d.splice(d.findIndex(r => r[0] === 'Time slots'), 1); w.set('Settings', 'Notice days', 'Value', 4);
  assert.deepEqual(w.get().slots, []); w.studio.setup(); assert.equal(w.get().slots.length, 3); assert.equal(d.filter(r => r[0] === 'Notice days')[0][1], 4);
});
test('menu groups reach the site and studio, and an older sheet without them still works', w => {
  assert.deepEqual([...new Set(w.get().menu.map(m => m.group))], ['Cookies', 'Boxes and gifts']); assert.equal(w.studio.getState().menu[0].group, 'Cookies');
  w.sheets.Menu.d.forEach(r => r.pop()); assert.equal(w.get().menu[0].group, ''); assert(w.post(w.order()).ok); w.studio.setup(); assert(w.sheets.Menu.d[0].includes('Group'));
});
test('file versions in index.html are current (if not: node tests/stamp.js)', () => assert(require('./stamp').current()));
test('about page text comes from the sheet', w => { w.set('Settings', 'About name', 'Value', 'Asha'); assert.equal(w.get().about.name, 'Asha'); assert.match(w.get().about.story, /SAMPLE/); });
test('amounts in the Sheet that are not plain numbers never show as NaN', w => {
  const set = (h, v) => { const s = w.sheets.Orders.d; s[1][s[0].indexOf(h)] = v; }, get = () => w.studio.getState().orders[0];
  w.post(w.order()); assert.equal(get().finalTotal, null); assert.equal(get().problem, '');
  set('Final total', '₹1,280'); assert.equal(get().finalTotal, 1280); assert.equal(get().problem, '');
  set('Final total', 'tbc'); assert.equal(get().finalTotal, null); assert.match(get().problem, /Final total.*tbc/);
  set('Final total', ' '); assert.equal(get().finalTotal, null); assert.equal(get().problem, '');
  set('Items total', '₹200'); w.studio.setStatus('BM-0101-AAAA', 'Confirmed', 90); assert.equal(get().finalTotal, 290);
  const head = w.sheets.Orders.d[0], i = head.indexOf('Final total');
  head[i] = 'Final total '; assert.equal(get().finalTotal, 290);
  head[i] = 'Total'; assert.equal(get().finalTotal, 290); assert.match(get().problem, /no "Final total" column/);
  assert.throws(() => w.studio.setStatus('BM-0101-AAAA', 'Confirmed', 50), /no "Final total" column/); assert.equal(get().finalFee, 90);
});
test('the studio knows when an order was confirmed, for the payment deadline', w => {
  w.post(w.order()); w.studio.setStatus('BM-0101-AAAA', 'Confirmed', 90); assert.match(w.studio.getState().orders[0].updated, /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
});
test('a reminder can be sent again, and the latest time is kept', w => {
  w.post(w.order()); w.studio.markReminded('BM-0101-AAAA'); const s = w.sheets.Orders.d; s[1][s[0].indexOf('Reminder sent')] = '2020-01-01 10:00';
  w.studio.markReminded('BM-0101-AAAA'); const o = w.studio.getState().orders[0]; assert.match(o.reminded, /^20(?!20)\d\d-/); assert.equal(o.status, 'Awaiting WhatsApp');
});
const site = (w, id) => w.get().menu.find(m => m.id === id), entry = (o = {}) => ({ name: 'Almond Crunch', price: 150, desc: 'Nutty', group: 'Specials', status: 'Available', image: '', from: '', to: '', ...o });
test('studio adds, changes and removes menu items, and the site follows', w => {
  w.studio.saveItem(entry()); const m = w.get().menu; assert.deepEqual([m.at(-1).id, m.at(-1).name, m.at(-1).price, m.at(-1).group], ['almond-crunch', 'Almond Crunch', 150, 'Specials']);
  assert(w.post(w.order({ items: [{ id: 'almond-crunch', qty: 1 }], itemsTotal: 150 })).ok);
  w.studio.saveItem(entry({ id: 'almond-crunch', name: '=Almond', price: 175.5, status: 'Sold out' })); assert.deepEqual([site(w, 'almond-crunch').name, site(w, 'almond-crunch').price, site(w, 'almond-crunch').status], ['=Almond', 175.5, 'Sold out']);
  const n = w.get().menu.length; w.studio.removeItem('almond-crunch'); assert.equal(w.get().menu.length, n - 1); assert.equal(site(w, 'almond-crunch'), undefined); assert(site(w, 'gift'));
  assert.equal(w.studio.getState().orders[0].lines[0].name, 'Almond Crunch', 'old orders keep their items');
});
test('studio refuses bad menu entries', w => {
  for (const bad of [{ name: ' ' }, { price: 0 }, { price: 'abc' }, { price: -5 }, { status: 'Nope' }, { image: 'javascript:alert(1)' }, { image: 'http://x.com/a.jpg' }, { from: '2027-02-02', to: '2027-02-01' }, { name: 'sample salted toffee' }, { name: 'x'.repeat(81) }]) assert.throws(() => w.studio.saveItem(entry(bad)), undefined, JSON.stringify(bad));
  assert.equal(w.get().menu.length, 8); assert.throws(() => w.studio.removeItem('nope'));
  w.studio.saveItem(entry({ name: 'Almond' })); w.studio.saveItem(entry({ name: 'Almond!' })); assert(site(w, 'almond') && site(w, 'almond-2'), 'two items never share an id');
});
test('groups can be renamed, moved into another, or removed with their items', w => {
  const groups = () => [...new Set(w.get().menu.map(m => m.group))];
  w.studio.renameGroup('Cookies', 'Classics'); assert.deepEqual(groups(), ['Classics', 'Boxes and gifts']);
  w.studio.removeGroup('Boxes and gifts', 'Classics'); assert.deepEqual(groups(), ['Classics']); assert.equal(w.get().menu.length, 8);
  w.studio.saveItem(entry()); w.studio.removeGroup('Classics', null); assert.deepEqual(w.get().menu.map(m => m.id), ['almond-crunch']);
  assert.throws(() => w.studio.removeGroup('Classics', null));
});
test('delivery areas and closed dates from the studio reach the site', w => {
  w.studio.saveArea({ pin: '560038', name: 'Indiranagar', fee: 70, active: true }, ''); w.studio.saveArea({ pin: '560039', name: 'X', fee: 0, active: false }, '560038');
  const a = w.get().areas; assert(!a.some(x => x.pin === '560038')); assert.deepEqual(a.find(x => x.pin === '560039'), { pin: '560039', name: 'X', fee: 0, active: false });
  for (const bad of [['12', 50], ['560050', ''], ['560050', -1], ['560001', 50]]) assert.throws(() => w.studio.saveArea({ pin: bad[0], name: '', fee: bad[1], active: true }, ''));
  w.studio.removeArea('560039'); assert(!w.get().areas.some(x => x.pin === '560039'));
  w.studio.addClosedDate(w.date, 'Holiday'); assert(!w.get().dates.some(d => d.date === w.date)); assert.throws(() => w.studio.addClosedDate(w.date, ''));
  w.studio.removeClosedDate(w.date); assert(w.get().dates.some(d => d.date === w.date));
});
test('settings saved in the studio are checked, and take effect', w => {
  w.studio.saveSettings({ 'Time slots': '9 am – 12 pm\n\n2 – 5 pm', 'Closed weekdays': 'Sun,Mon', 'Notice days': '3', 'UPI ID': 'butter.matter@okhdfcbank', 'About name': '=Asha' });
  const g = w.get(); assert.deepEqual(g.slots, ['9 am – 12 pm', '2 – 5 pm']); assert(!g.dates.some(d => [0, 1].includes(new Date(d.date).getUTCDay()))); assert.equal(g.about.name, '=Asha'); assert(!JSON.stringify(g).includes('okhdfcbank'));
  assert.equal(w.studio.getState().settings.upi, 'butter.matter@okhdfcbank');
  for (const bad of [{ 'UPI ID': 'nope' }, { 'UPI ID': 'a b@c' }, { 'Notice days': '' }, { 'Notice days': 1.5 }, { 'Max orders per day': 0 }, { 'Alert email': 'x' }, { 'About photo': 'http://x' }, { Other: 1 }, { constructor: 1 }]) assert.throws(() => w.studio.saveSettings(bad), undefined, JSON.stringify(bad));
  w.studio.saveSettings({ 'UPI ID': '', 'Closed weekdays': '' }); assert.equal(w.studio.getState().settings.upi, '');
  w.sheets.Settings.d = w.sheets.Settings.d.filter(r => r[0] !== 'Alert email'); w.studio.saveSettings({ 'Alert email': 'owner@example.com' }); assert.equal(w.studio.getState().config['Alert email'], 'owner@example.com');
});
test('feedback: asked after delivery, again if wanted, or skipped, and older sheets get the column', w => {
  const head = () => w.sheets.Orders.d[0], get = () => w.studio.getState().orders[0]; head().pop(); assert(!head().includes('Feedback asked'));
  w.post(w.order()); assert.equal(get().feedback, ''); assert.throws(() => w.studio.markFeedback('BM-0101-AAAA', false), /delivered first/);
  w.studio.setStatus('BM-0101-AAAA', 'Confirmed', 90); w.studio.setStatus('BM-0101-AAAA', 'Delivered');
  w.studio.markFeedback('BM-0101-AAAA', true); assert.equal(get().feedback, 'Skipped'); w.studio.markFeedback('BM-0101-AAAA', false); assert.match(get().feedback, /^\d{4}-/);
  assert.equal(head().filter(h => h === 'Feedback asked').length, 1); assert.equal(get().slot, w.get().slots[0]); assert(w.post(w.order({ id: 'BM-0101-BBBB' })).ok);
  assert.match(w.studio.getState().config['Website link'], /^https:/); w.studio.saveSettings({ 'Website link': 'https://buttermatter.in/' }); assert.equal(w.studio.getState().config['Website link'], 'https://buttermatter.in/');
  assert.throws(() => w.studio.saveSettings({ 'Website link': 'buttermatter.in' }));
});
test('setup can be run twice safely', w => { w.post(w.order()); w.studio.setup(); assert.equal(w.table('Orders').length, 1); });
console.log('\n' + n + ' passed');
