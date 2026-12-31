/* Butter Matter: menu, cart and checkout. Prices always come from the Google Sheet. */
(function () {
  var cfg = window.BM_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var MAX_QTY = 20, TIMEOUT = 15000;
  var data = null, busy = false, attempt = null;
  var store = {
    get: function (k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var cart = store.get('bm-cart') || {};
  var form = $('form');

  /* ---------- helpers ---------- */
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'on') n.addEventListener('click', props[k]);
      else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function rs(n) { return '₹' + n.toLocaleString('en-IN'); }
  function dateOf(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function nice(s, o) { return dateOf(s).toLocaleDateString('en-IN', o || { weekday: 'short', day: 'numeric', month: 'short' }); }
  function waLink(text) { return 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(text); }
  function item(id) { return data.menu.filter(function (m) { return m.id === id; })[0]; }
  function lines() { return data.menu.filter(function (m) { return cart[m.id]; }).map(function (m) { return { m: m, qty: cart[m.id] }; }); }
  function itemsTotal() { return lines().reduce(function (s, l) { return s + l.m.price * l.qty; }, 0); }
  function field(n) { return form.elements[n].value.trim(); }
  function phone() { return field('phone').replace(/\D/g, '').slice(-10); }
  function area() { var p = field('pincode'); return data.areas.filter(function (a) { return a.pin === p; })[0]; }
  function chosenDate() { var r = form.querySelector('[name=date]:checked'); return r ? r.value : ''; }
  function fits(m, d) { return (!m.from || d >= m.from) && (!m.to || d <= m.to); }

  /* A drawn cookie for items that have no photo yet. */
  function cookie(i) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'pic'); s.setAttribute('aria-hidden', 'true');
    function c(x, y, r, fill, stroke) {
      var e = document.createElementNS(NS, 'circle');
      e.setAttribute('cx', x); e.setAttribute('cy', y); e.setAttribute('r', r); e.setAttribute('fill', fill);
      if (stroke) { e.setAttribute('stroke', '#775443'); e.setAttribute('stroke-width', 3); }
      s.appendChild(e);
    }
    c(50, 50, 42, ['#dda55f', '#a9682f', '#f0c569'][i % 3], true);
    for (var k = 0; k < 9; k++) {
      var a = k * 2.4 + i, r = 9 + k * 2.9;
      c(50 + r * Math.cos(a), 50 + r * Math.sin(a), 3 + (k * 7 + i) % 4, ['#6b3f22', '#4d2a17', '#fff3cb'][i % 3]);
    }
    return s;
  }

  /* ---------- menu ---------- */
  function stepper(m) {
    var q = cart[m.id] || 0;
    if (!q) return el('button', { 'class': 'add', type: 'button', text: 'Add', 'aria-label': 'Add ' + m.name, on: function () { setQty(m.id, 1); } });
    return el('span', { 'class': 'step' }, [
      el('button', { type: 'button', text: '−', 'aria-label': 'One less ' + m.name, on: function () { setQty(m.id, q - 1); } }),
      el('output', { text: q }),
      el('button', { type: 'button', text: '+', 'aria-label': 'One more ' + m.name, on: function () { setQty(m.id, q + 1); } })
    ]);
  }
  function setQty(id, q) {
    var label = document.activeElement && document.activeElement.getAttribute('aria-label');
    if (q < 1) delete cart[id]; else cart[id] = Math.min(q, MAX_QTY);
    store.set('bm-cart', cart);
    render();
    // Re-rendering replaces the buttons, so put keyboard focus back.
    var name = item(id).name, view = $('view-menu').hidden ? $('view-checkout') : $('view-menu');
    if (label) [label, 'One more ' + name, 'Add ' + name].some(function (l) {
      return [].some.call(view.querySelectorAll('button'), function (b) { if (b.getAttribute('aria-label') === l) { b.focus({ preventScroll: true }); return true; } });
    });
    if (!Object.keys(cart).length && !$('view-checkout').hidden) history.back();
  }

  function render() {
    var ul = el('ul', { 'class': 'items' });
    data.menu.forEach(function (m, i) {
      var sold = m.status !== 'Available', pic;
      if (m.image) {
        pic = el('img', { 'class': 'pic', src: m.image, alt: '', loading: 'lazy' });
        pic.onerror = function () { pic.replaceWith(cookie(i)); };
      } else pic = cookie(i);
      var when = m.from && m.to ? 'For delivery ' + nice(m.from) + ' to ' + nice(m.to) : m.from ? 'For delivery from ' + nice(m.from) : m.to ? 'For delivery until ' + nice(m.to) : '';
      ul.appendChild(el('li', { 'class': 'item' + (sold ? ' sold' : '') }, [pic, el('div', {}, [
        el('h3', { text: m.name }),
        m.desc ? el('p', { text: m.desc }) : null,
        when ? el('p', { text: when }) : null,
        el('div', { 'class': 'foot' }, [el('span', { 'class': 'price', text: rs(m.price) }), sold ? el('span', { text: 'Sold out' }) : stepper(m)])
      ])]));
    });
    $('menu').textContent = '';
    $('menu').appendChild(data.menu.length ? ul : el('p', { 'class': 'state', text: 'The menu is resting. Please check back soon.' }));

    var n = lines().reduce(function (s, l) { return s + l.qty; }, 0);
    $('bar').hidden = !n || $('view-menu').hidden;
    $('bar-count').textContent = 'Continue with ' + n + (n === 1 ? ' item' : ' items');
    $('bar-total').textContent = rs(itemsTotal());

    $('cart-lines').textContent = '';
    lines().forEach(function (l) {
      $('cart-lines').appendChild(el('div', { 'class': 'line' }, [el('span', { text: l.m.name }), stepper(l.m), el('span', { 'class': 'price', text: rs(l.m.price * l.qty) })]));
    });
    renderDates(); renderTotals();
  }

  function renderDates() {
    var keep = chosenDate() || (store.get('bm-form') || {}).date, box = $('dates');
    box.textContent = '';
    data.dates.forEach(function (d) {
      var off = d.full || lines().some(function (l) { return !fits(l.m, d.date); });
      var input = el('input', { type: 'radio', name: 'date', value: d.date, 'aria-label': nice(d.date, { weekday: 'long', day: 'numeric', month: 'long' }) + (d.full ? ', full' : off ? ', not available for your items' : '') });
      input.disabled = off; input.checked = !off && d.date === keep;
      box.appendChild(el('label', {}, [input, el('span', {}, [
        el('i', { text: nice(d.date, { weekday: 'short' }), style: 'font-style:normal' }), el('b', { text: dateOf(d.date).getDate() }),
        el('i', { text: d.full ? 'Full' : nice(d.date, { month: 'short' }), style: 'font-style:normal' })])]));
    });
    if (!data.dates.some(function (d) { return !d.full; })) box.appendChild(el('p', { text: 'No open dates right now. Please check back soon.' }));
  }

  function renderTotals() {
    var a = area(), pinDone = /^\d{6}$/.test(field('pincode')), sum = itemsTotal(), box = $('totals');
    $('area-name').textContent = a && a.active ? a.name : '';
    if (a && !a.active) fail('pincode', 'Sorry, we do not deliver to ' + a.pin + ' yet.');
    box.textContent = '';
    function row(l, v, cls) { box.appendChild(el('div', { 'class': cls || '' }, [el('span', { text: l }), el('span', { text: v })])); }
    row('Items total', rs(sum), a && a.active ? '' : 'sum');
    if (a && a.active) {
      row('Delivery (approx.)', rs(a.fee));
      row('Estimated total', rs(sum + a.fee), 'sum');
      box.appendChild(el('p', { text: 'Final amount confirmed on WhatsApp before you pay.' }));
    } else if (!a) box.appendChild(el('p', { text: pinDone ? 'Delivery fee confirmed on WhatsApp before you pay.' : 'Enter your pincode to see the approximate delivery fee.' }));
  }

  /* ---------- views, with a working phone back button ---------- */
  function view(name) {
    ['menu', 'checkout', 'done'].forEach(function (v) { $('view-' + v).hidden = v !== name; });
    if (data) render();
    scrollTo(0, 0);
    if (name !== 'menu') $('view-' + name).querySelector('h1').focus({ preventScroll: true });
  }
  addEventListener('popstate', function (e) {
    var v = (e.state || {}).view || 'menu';
    if (v === 'checkout' && !lines().length) v = 'menu';
    view(v);
  });
  $('to-checkout').addEventListener('click', function () { history.pushState({ view: 'checkout' }, ''); view('checkout'); });
  $('back').addEventListener('click', function () { history.back(); });
  $('again').addEventListener('click', function () { store.set('bm-done', null); history.replaceState({ view: 'menu' }, ''); view('menu'); });

  /* ---------- form ---------- */
  function fail(name, text) {
    $('err-' + name).textContent = text;
    var i = form.elements[name];
    if (i && i.setAttribute) { if (text) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  }
  function notice(text) { $('notice').textContent = text; $('notice').hidden = !text; }
  function saveForm() {
    store.set('bm-form', { name: field('name'), phone: field('phone'), address: field('address'), pincode: field('pincode'), notes: field('notes'), date: chosenDate() });
  }
  form.addEventListener('input', function (e) {
    var n = e.target.name;
    if ($('err-' + n)) fail(n, '');
    if (n === 'pincode') renderTotals();
    saveForm();
  });

  function check() {
    var a = area(), bad = {
      date: chosenDate() ? '' : 'Pick a delivery date.',
      name: field('name').length > 1 ? '' : 'Enter your name.',
      phone: /^[6-9]\d{9}$/.test(phone()) ? '' : 'Enter a 10-digit mobile number.',
      address: field('address').length > 9 ? '' : 'Enter your full address.',
      pincode: !/^[1-9]\d{5}$/.test(field('pincode')) ? 'Enter a 6-digit pincode.' : a && !a.active ? 'Sorry, we do not deliver to ' + a.pin + ' yet.' : ''
    };
    var first = null;
    Object.keys(bad).forEach(function (k) { fail(k, bad[k]); if (bad[k] && !first) first = k; });
    if (first) focusOn(first);
    return !first;
  }
  function focusOn(name) {
    var t = name === 'date' ? form.querySelector('[name=date]:not(:disabled)') : form.elements[name];
    if (t && t.focus) { t.focus({ preventScroll: true }); (name === 'date' ? $('dates') : t).scrollIntoView({ block: 'center' }); }
  }

  function newId(date) {
    var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(4)), s = '';
    r.forEach(function (b) { s += abc[b % abc.length]; });
    return 'BM-' + date.slice(5, 7) + date.slice(8, 10) + '-' + s;
  }

  function message(o, unsaved) {
    var t = "Hi Butter Matter! I'd like to place this order.\n\n*Order " + o.id + '*\n' +
      lines().map(function (l) { return l.qty + ' x ' + l.m.name + ' - ' + rs(l.m.price * l.qty); }).join('\n') +
      '\n\nItems total: ' + rs(o.itemsTotal) +
      (o.fee === null ? '\nDelivery: to be confirmed' : '\nDelivery (approx.): ' + rs(o.fee) + '\n*Estimated total: ' + rs(o.itemsTotal + o.fee) + '*') +
      '\n\nDelivery date: ' + nice(o.date) + '\nName: ' + o.name;
    // The sheet may not have this order, so the message carries everything.
    if (unsaved) t += '\nPhone: ' + o.phone + '\nAddress: ' + o.address + ', ' + o.pincode + (o.notes ? '\nNotes: ' + o.notes : '') + '\n\n(Please verify the total: the website could not confirm it was saved.)';
    return t;
  }

  /* text/plain avoids a CORS preflight, which Apps Script cannot answer. */
  function send(url, body) {
    var c = new AbortController(), timer = setTimeout(function () { c.abort(); }, TIMEOUT);
    return fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal })
      .then(function (r) { return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  function finish(o, unsaved) {
    var link = waLink(message(o, unsaved));
    store.set('bm-done', { id: o.id, link: link });
    cart = {}; attempt = null; store.set('bm-cart', cart);
    history.replaceState({ view: 'done' }, '');
    showDone();
    location.href = link;
  }
  function showDone() {
    var d = store.get('bm-done');
    if (!d) return false;
    $('done-id').textContent = d.id; $('done-link').href = d.link;
    view('done');
    return true;
  }

  function submit(retried) {
    var a = area(), o = {
      items: lines().map(function (l) { return { id: l.m.id, qty: l.qty }; }),
      date: chosenDate(), name: field('name'), phone: phone(), address: field('address'), pincode: field('pincode'),
      notes: field('notes'), itemsTotal: itemsTotal(), fee: a ? a.fee : null, website: form.elements.website.value
    };
    // Same details keep the same ID, so a retry can never become a second order.
    var key = JSON.stringify(o);
    if (!attempt || attempt.key !== key) attempt = { key: key, id: newId(o.date) };
    o.id = attempt.id;
    busy = true; $('submit').disabled = true; $('submit').textContent = 'Saving your order…'; notice('');
    var done = function () { busy = false; $('submit').disabled = false; $('submit').textContent = 'Order on WhatsApp'; };

    send(cfg.api, o).then(function (r) {
      done();
      if (r.ok) return finish(o, false);
      if (r.code === 'id_taken' && !retried) { attempt = null; return submit(true); }
      if (r.code === 'changed') {
        data.menu = r.menu; data.areas = r.areas; render();
        return notice('Our prices were just updated, so your total has changed. Please check it above, then tap Order on WhatsApp again.');
      }
      if (r.code === 'rejected') {
        if (r.field === 'date' || r.field === 'pincode') { fail(r.field, r.message); focusOn(r.field); } else notice(r.message);
        if (r.field === 'date' || r.field === 'items') refresh();
        return;
      }
      finish(o, true);
    }, function () { done(); finish(o, true); });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!busy && check()) submit(false);
  });

  /* ---------- start ---------- */
  function use(r) {
    if (!r || !r.ok) throw new Error('menu unavailable');
    data = r;
    Object.keys(cart).forEach(function (id) { var m = item(id); if (!m || m.status !== 'Available') delete cart[id]; });
    store.set('bm-cart', cart);
  }
  function refresh() {
    return send(cfg.api).then(function (r) { use(r); render(); if (!lines().length && !$('view-checkout').hidden) history.back(); }).catch(function () {});
  }
  function sorry() {
    var box = $('menu'); box.textContent = '';
    box.appendChild(el('p', { 'class': 'state', text: "We couldn't load the menu just now." + (cfg.whatsapp ? ' You can still order with us directly.' : ' Please try again in a little while.') }));
    if (cfg.whatsapp) box.appendChild(el('a', { 'class': 'primary', href: waLink("Hi Butter Matter! I'd like to place a preorder."), text: 'Order on WhatsApp' }));
  }

  var saved = store.get('bm-form') || {};
  ['name', 'phone', 'address', 'pincode', 'notes'].forEach(function (n) { if (saved[n]) form.elements[n].value = saved[n]; });
  var state = (history.state || {}).view;
  if (state === 'done') showDone();
  (cfg.api ? send(cfg.api) : Promise.reject()).then(function (r) {
    use(r);
    if (state === 'checkout' && lines().length) view('checkout');
    else { if (state === 'checkout') history.replaceState({ view: 'menu' }, ''); render(); }
  }).catch(sorry);
})();
