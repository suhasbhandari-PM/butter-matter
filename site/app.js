/* Butter Matter: menu, cart and checkout. Prices always come from the Google Sheet. */
(function () {
  var cfg = window.BM_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var fx = window.BMfx, demo = window.BM_DEMO; // demo: see demo.js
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
  /* +91 is already shown, so keep just the 10 digits, however the number was typed, pasted or autofilled. */
  function tenDigits(v) {
    var d = v.replace(/\D/g, '');
    if (/^\s*\+\s*91/.test(v) || (d.length === 12 && d.slice(0, 2) === '91')) d = d.slice(2);
    return d.replace(/^0+/, '').slice(0, 10);
  }
  function phone() { return tenDigits(field('phone')); }
  /* While typing, only say what is already certainly wrong. When finished, say what is missing. */
  function phoneProblem(finished) {
    var p = phone(), left = 10 - p.length;
    if (p && !/^[6-9]/.test(p)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
    if (/^(\d)\1{9}$/.test(p)) return 'That number doesn\'t look right. Please check it.';
    if (!finished || !left) return '';
    return p ? left + (left === 1 ? ' more digit needed.' : ' more digits needed.') : 'Enter your 10-digit WhatsApp number.';
  }
  function area() { var p = field('pincode'); return data.areas.filter(function (a) { return a.pin === p; })[0]; }
  function chosenSlot() { var r = form.querySelector('[name=slot]:checked'); return r ? r.value : ''; }
  function timeSlots() { return (data && data.slots) || []; }
  function when(o) { return nice(o.date) + (o.slot ? ', ' + o.slot : ''); }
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
    if (!q) return el('button', { 'class': 'add', type: 'button', text: 'Add', 'aria-label': 'Add ' + m.name, on: function (e) { setQty(m.id, 1, e.currentTarget); } });
    return el('span', { 'class': 'step' }, [
      el('button', { type: 'button', text: '−', 'aria-label': 'One less ' + m.name, on: function (e) { setQty(m.id, q - 1, e.currentTarget); } }),
      el('output', { text: q, 'data-id': m.id }),
      el('button', { type: 'button', text: '+', 'aria-label': 'One more ' + m.name, on: function (e) { setQty(m.id, q + 1, e.currentTarget); } })
    ]);
  }
  function setQty(id, q, from) {
    var more = q > (cart[id] || 0) && q <= MAX_QTY, at = from.getBoundingClientRect(), onMenu = !$('view-menu').hidden;
    var label = document.activeElement && document.activeElement.getAttribute('aria-label');
    if (q < 1) delete cart[id]; else cart[id] = Math.min(q, MAX_QTY);
    store.set('bm-cart', cart);
    update();
    fx.buzz(more ? 10 : 5);
    if (more) fx.burst(at.left + at.width / 2, at.top + at.height / 2);
    if (more && onMenu) fx.fly(pics[id], $('bar-pics'), function () { fx.pop($('to-checkout'), 1.04); });
    [].forEach.call(document.querySelectorAll('output[data-id="' + id + '"]'), function (o) { fx.pop(o, 1.45); });
    // Updating replaces the buttons, so put keyboard focus back.
    var name = item(id).name, view = $('view-menu').hidden ? $('view-checkout') : $('view-menu');
    if (label) [label, 'One more ' + name, 'Add ' + name].some(function (l) {
      return [].some.call(view.querySelectorAll('button'), function (b) { if (b.getAttribute('aria-label') === l) { b.focus({ preventScroll: true }); return true; } });
    });
    if (!Object.keys(cart).length && !$('view-checkout').hidden) history.back();
  }

  /* Draws the menu cards. Only needed when the menu itself changes. */
  var pics = {}, slots = {};
  function render() {
    pics = {}; slots = {};
    // Groups appear in the order their first item does. Items without a group come under no heading.
    var groups = [], lists = {};
    data.menu.forEach(function (m, i) {
      var sold = m.status !== 'Available', pic;
      if (m.image) {
        pic = el('img', { 'class': 'pic', src: m.image, alt: '', loading: 'lazy' });
        pic.onerror = function () { pics[m.id] = cookie(i); pic.replaceWith(pics[m.id]); };
      } else pic = cookie(i);
      var when = m.from && m.to ? 'For delivery ' + nice(m.from) + ' to ' + nice(m.to) : m.from ? 'For delivery from ' + nice(m.from) : m.to ? 'For delivery until ' + nice(m.to) : '';
      pics[m.id] = pic;
      if (!sold) slots[m.id] = el('span', {});
      var g = 'g-' + (m.group || '');
      if (!lists[g]) {
        lists[g] = el('ul', { 'class': 'items' });
        groups.push(el('section', { 'class': 'group' }, [m.group ? el('h2', { text: m.group }) : null, lists[g]]));
      }
      lists[g].appendChild(el('li', { 'class': 'item' + (sold ? ' sold' : '') }, [pic, el('div', {}, [
        el('h3', { text: m.name }),
        m.desc ? el('p', { text: m.desc }) : null,
        when ? el('p', { text: when }) : null,
        el('div', { 'class': 'foot' }, [el('span', { 'class': 'price', text: rs(m.price) }), sold ? el('span', { text: 'Sold out' }) : slots[m.id]])
      ])]));
    });
    $('menu').textContent = '';
    if (groups.length) groups.forEach(function (n) { $('menu').appendChild(n); });
    else $('menu').appendChild(el('p', { 'class': 'state', text: 'The menu is resting. Please check back soon.' }));

    update();
  }

  /* Everything that follows the cart: buttons, order bar, checkout lines and totals. */
  function update() {
    Object.keys(slots).forEach(function (id) { slots[id].replaceChildren(stepper(item(id))); });
    var n = lines().reduce(function (s, l) { return s + l.qty; }, 0), wasHidden = $('bar').hidden;
    $('bar').hidden = !n || $('view-menu').hidden;
    if (wasHidden && !$('bar').hidden) { $('bar').classList.remove('rise'); void $('bar').offsetWidth; $('bar').classList.add('rise'); }
    $('bar-count').textContent = 'Continue · ' + n + (n === 1 ? ' item' : ' items');
    fx.roll($('bar-total'), itemsTotal(), rs);
    $('bar-pics').replaceChildren.apply($('bar-pics'), lines().slice(0, 3).map(function (l) { var c = pics[l.m.id].cloneNode(true); c.removeAttribute('loading'); return c; }));

    $('cart-lines').textContent = '';
    lines().forEach(function (l) {
      $('cart-lines').appendChild(el('div', { 'class': 'line' }, [el('span', { text: l.m.name }), stepper(l.m), linePrice(l)]));
    });
    renderDates(); renderSlots(); renderTotals(); ticks();
  }

  var shownPrices = {};
  function linePrice(l) {
    var s = el('span', { 'class': 'price' });
    s._value = shownPrices[l.m.id]; shownPrices[l.m.id] = l.m.price * l.qty;
    fx.roll(s, l.m.price * l.qty, rs);
    return s;
  }

  function renderDates() {
    var keep = chosenDate() || (store.get('bm-form') || {}).date, box = $('dates');
    box.textContent = '';
    data.dates.forEach(function (d) {
      var off = d.full || lines().some(function (l) { return !fits(l.m, d.date); });
      var input = el('input', { type: 'radio', name: 'date', value: d.date, 'aria-label': nice(d.date, { weekday: 'long', day: 'numeric', month: 'long' }) + (d.full ? ', full' : off ? ', not available for your items' : '') });
      input.disabled = off; input.checked = !off && d.date === keep;
      box.appendChild(el('label', {}, [input, el('span', {}, [
        el('i', { text: d.full ? 'Full' : nice(d.date, { weekday: 'short' }), style: 'font-style:normal' }), el('b', { text: nice(d.date, { day: 'numeric', month: 'short' }) })])]));
    });
    if (!data.dates.some(function (d) { return !d.full; })) box.appendChild(el('p', { text: 'No open dates right now. Please check back soon.' }));
  }

  function cheer(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }
  var shownTotals = {};
  function renderSlots() {
    var keep = chosenSlot() || (store.get('bm-form') || {}).slot, box = $('slots');
    box.textContent = ''; $('slot-box').hidden = !timeSlots().length;
    timeSlots().forEach(function (s) {
      var input = el('input', { type: 'radio', name: 'slot', value: s });
      input.checked = s === keep || timeSlots().length === 1;
      box.appendChild(el('label', {}, [input, el('span', { text: s })]));
    });
  }
  function renderTotals() {
    var a = area(), known = a && a.active;
    $('pack-label').textContent = known ? 'Est. total' : 'Items total';
    fx.roll($('pack-total'), itemsTotal() + (known ? a.fee : 0), rs);
    var pinDone = /^\d{6}$/.test(field('pincode')), sum = itemsTotal(), box = $('totals');
    cheer('area-name', known ? 'Yay, we deliver to ' + (a.name || a.pin) + '!' : '');
    if (a && !a.active) fail('pincode', 'Sorry, we do not deliver to ' + a.pin + ' yet.');
    box.textContent = '';
    function row(l, v, cls) {
      var amount = el('span', {});
      amount._value = shownTotals[l]; shownTotals[l] = v;
      box.appendChild(el('div', { 'class': cls || '' }, [el('span', { text: l }), amount]));
      fx.roll(amount, v, rs);
    }
    row('Items total', sum, a && a.active ? '' : 'sum');
    if (a && a.active) {
      row('Delivery (approx.)', a.fee);
      row('Estimated total', sum + a.fee, 'sum');
      box.appendChild(el('p', { text: 'Final amount confirmed on WhatsApp before you pay.' }));
    } else if (!a) box.appendChild(el('p', { text: pinDone ? 'Delivery fee confirmed on WhatsApp before you pay.' : 'Enter your pincode to see the approximate delivery fee.' }));
  }

  /* ---------- views, with a working phone back button ---------- */
  var menuScroll = 0;
  function view(name) {
    if (!$('view-menu').hidden) menuScroll = scrollY;
    ['menu', 'about', 'checkout', 'done'].forEach(function (v) { $('view-' + v).hidden = v !== name; });
    $('awning').classList.toggle('still', name === 'checkout');
    $('awning').classList.toggle('inner', name !== 'menu'); // only the home page gets the full awning
    $('nav').hidden = name === 'checkout' || name === 'done'; // nothing to wander off to mid-order
    $('nav').textContent = name === 'about' ? 'Menu' : 'About';
    $('nav').href = name === 'about' ? './' : '#about';
    if (data) update();
    scrollTo(0, name === 'menu' ? menuScroll : 0); // come back to the same place on the menu
    header();
    if (name === 'checkout') setTimeout(function () { if (!busy && !$('submit').classList.contains('todo')) fx.ready($('submit')); }, 500); // already filled in
    if (name === 'about') fx.arrive([].slice.call(document.querySelectorAll('.stages li, .whys li')));
    if (name !== 'menu') $('view-' + name).querySelector('h1').focus({ preventScroll: true });
  }
  addEventListener('popstate', function (e) {
    var v = (e.state || {}).view || 'menu';
    if (v === 'checkout' && !lines().length) v = 'menu';
    view(v);
  });
  function go(name, e) {
    if (e) e.preventDefault();
    history.pushState({ view: name }, '', name === 'about' ? '#about' : location.pathname + location.search);
    view(name);
  }
  $('nav').addEventListener('click', function (e) { go($('view-about').hidden ? 'about' : 'menu', e); });
  $('foot-about').addEventListener('click', function (e) { go('about', e); });
  $('about-menu').addEventListener('click', function (e) { go('menu', e); });
  $('home').addEventListener('click', function (e) {
    fx.pop($('logo'), 1.08); fx.burstFrom($('logo'), 14);
    if ($('view-menu').hidden) return go('menu', e);
    e.preventDefault(); scrollTo({ top: 0, behavior: fx.calm ? 'auto' : 'smooth' });
  });
  [].forEach.call(document.querySelectorAll('.stage'), function (b) { b.addEventListener('click', function () { fx.buzz(); fx.pop(b, 1.15); fx.burstFrom(b, 10); }); });

  /* The awning rolls up into a slim bar as you scroll, and the logo shrinks to sit inside it. */
  var SLIM = 58, waiting = false;
  function header() {
    waiting = false;
    var full = $('awning').offsetHeight, travel = full - SLIM, k = $('awning').classList.contains('inner') ? 1 : Math.max(0, Math.min(1, scrollY / travel)), logo = $('home');
    var small = 50 / logo.offsetHeight, rest = travel + 4 - logo.offsetTop;
    logo.style.transform = 'translateY(' + rest * k + 'px) scale(' + (1 + (small - 1) * k) + ')';
    $('awning').classList.toggle('slim', k === 1);
  }
  function onScroll() { if (!waiting) { waiting = true; requestAnimationFrame(header); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  $('logo').addEventListener('load', header);

  function about() {
    var a = data.about || {};
    if (a.name) $('about-title').textContent = "hi, I'm " + a.name + '.';
    $('about-story').replaceChildren.apply($('about-story'), String(a.story || '').split(/\n+/).filter(Boolean).map(function (t) { return el('p', { text: t }); }));
    if (a.photo) { $('about-photo').src = a.photo; $('about-photo').hidden = false; $('about-photo').alt = a.name || 'The baker'; }
  }

  $('to-checkout').addEventListener('click', function () { history.pushState({ view: 'checkout' }, ''); view('checkout'); });
  $('back').addEventListener('click', function () { history.back(); });
  $('again').addEventListener('click', function () { store.set('bm-done', null); history.replaceState({ view: 'menu' }, ''); view('menu'); });

  /* ---------- form ---------- */
  function fail(name, text) {
    $('err-' + name).textContent = text;
    var i = form.elements[name];
    if (i && i.setAttribute) { if (text) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  }
  function notice(text) { $('notice').textContent = text; $('notice').hidden = !text; if (text) $('notice').scrollIntoView({ block: 'center' }); }
  function saveForm() {
    store.set('bm-form', { name: field('name'), phone: field('phone'), address: field('address'), pincode: field('pincode'), notes: field('notes'), date: chosenDate(), slot: chosenSlot() });
  }
  form.addEventListener('input', function (e) {
    var n = e.target.name;
    if ($('err-' + n)) fail(n, '');
    if (n === 'phone') {
      var tidy = tenDigits(e.target.value);
      if (tidy !== e.target.value) e.target.value = tidy;
      fail('phone', phoneProblem(false));
    }
    if (n === 'pincode') {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
      showPin(); renderTotals(); if (area() && area().active) fx.pop($('totals'), 1.03); }
    if (n === 'date' || n === 'slot') { fx.buzz(); fx.pop(e.target.nextSibling, 1.14); }
    ticks();
    saveForm();
  });

  form.elements.phone.addEventListener('blur', function () { if (phone()) fail('phone', phoneProblem(true)); });

  /* ---------- current location (optional) ---------- */
  var pin = store.get('bm-pin');
  function say(text) { $('locate-msg').textContent = text; }
  function showPin() {
    $('pin').hidden = !pin; $('spots').hidden = !!pin;
    if (!pin) return;
    $('pin-text').textContent = 'Pinned' + (pin.area ? ' near ' + pin.area : ' on the map');
    var typed = field('pincode');
    say(pin.pincode && typed.length === 6 && typed !== pin.pincode
      ? 'Your pin is in ' + pin.pincode + ', not ' + typed + '. Adjust or remove it if this order is going somewhere else.'
      : 'Now add your flat or house number below' + (pin.pincode ? '.' : ', and your pincode.'));
  }
  function setPin(p) { pin = p; store.set('bm-pin', p); }
  function resting(text) { $('locate').disabled = false; $('locate').lastChild.textContent = 'Use my location'; if (text) say(text); }

  /* Keep a spot, then look up its area and pincode. The lookup is a bonus: the pin stays even if it fails. */
  function take(p, fromMap) {
    function place() {
      resting(); setPin(p);
      // OpenStreetMap's pincodes are less exact, so they never replace one the customer typed.
      if (p.pincode && !(p.rough && field('pincode').length === 6)) { form.elements.pincode.value = p.pincode; fail('pincode', ''); renderTotals(); }
      showPin(); ticks(); saveForm(); fx.buzz(12); fx.pop($('pin'), 1.04); fx.burstFrom($('pin'), 12);
    }
    p.rough = !!(fromMap || demo);
    if (fromMap) { $('spots').hidden = true; $('pin').hidden = false; $('pin-text').textContent = 'Saving your spot…'; }
    (p.rough ? window.BMmap.describe(p) : send(cfg.api, { action: 'locate', lat: p.lat, lng: p.lng })).then(function (r) {
      if (r.ok) { p.area = r.area; p.pincode = r.pincode; }
      place();
    }, place);
  }
  function pickOnMap() {
    var typed = field('pincode'), c = cfg.mapStart || [22, 79];
    var start = pin || { lat: c[0], lng: c[1] };
    window.BMmap.open(start, pin ? 17 : cfg.mapStart ? 12 : 5, !pin && typed.length === 6 ? typed : '', function (p) { take(p, true); })
      .catch(function () { say("The map couldn't load. Please type your address below."); });
  }
  $('pick').addEventListener('click', pickOnMap);
  $('repin').addEventListener('click', pickOnMap);

  $('unpin').addEventListener('click', function () {
    setPin(null); showPin(); say('Location removed.'); $('locate').focus();
  });
  $('locate').addEventListener('click', function () {
    if (!navigator.geolocation) return say("This browser can't share your location. Please type your address below.");
    $('locate').disabled = true; $('locate').lastChild.textContent = 'Finding you…'; say('Your phone may ask for permission.');
    navigator.geolocation.getCurrentPosition(function (g) {
      if (g.coords.accuracy > 500) return resting("We couldn't get an exact spot. Turn on precise location and try again, or type your address below.");
      take({ lat: +g.coords.latitude.toFixed(6), lng: +g.coords.longitude.toFixed(6), area: '', pincode: '' }, false);
    }, function (err) {
      resting(err.code === 1
        ? 'Location is turned off for this site. You can type your address below instead.'
        : "We couldn't find your location. Please try again, or type your address below.");
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });

  function problems() {
    var a = area();
    return {
      date: chosenDate() ? '' : 'Pick a delivery date.',
      slot: !timeSlots().length || chosenSlot() ? '' : 'Pick a time slot.',
      name: field('name').length > 1 ? '' : 'Enter your name.',
      phone: phoneProblem(true),
      address: field('address').length > 9 ? '' : 'Enter your flat or house number, street and a landmark.',
      pincode: !/^[1-9]\d{5}$/.test(field('pincode')) ? 'Enter a 6-digit pincode.' : a && !a.active ? 'Sorry, we do not deliver to ' + a.pin + ' yet.' : ''
    };
  }
  /* A tick beside each finished field. Mistakes are only pointed out on submit. */
  function ticks() {
    var bad = problems();
    Object.keys(bad).forEach(function (k) {
      var l = k === 'date' ? form.querySelector('legend') : k === 'slot' ? $('slot-box').querySelector('legend') : form.querySelector('label[for=f-' + k + ']');
      l.classList.toggle('ok', !bad[k]);
    });
    var d = chosenDate();
    cheer('date-note', d ? 'Fresh for you on ' + nice(d, { weekday: 'long', day: 'numeric', month: 'long' }) + (chosenSlot() ? ', ' + chosenSlot() : '') + '.' : '');
    pack(bad);
  }

  /* The parcel in the order bar gets packed as the form is filled in. */
  var packed = null, target = null; // what the parcel shows, and what it should show
  function pack(bad) {
    var left = Object.keys(bad).filter(function (k) { return bad[k]; }).length;
    var now = { date: !bad.date, time: !bad.date && !bad.slot, name: !bad.name, phone: !bad.phone, address: !bad.address, pin: !bad.pincode, all: !left };
    if (now.name) $('box-initial').textContent = Array.from(field('name'))[0].toUpperCase();
    if (!busy) {
      $('submit').textContent = left ? left + (left === 1 ? ' thing left' : ' things left') : 'Order on WhatsApp';
      var turned = packed && !left && $('submit').classList.contains('todo');
      $('submit').classList.toggle('todo', !!left);
      if (turned) fx.ready($('submit'));
    }
    target = now;
    settle();
  }
  function settle() {
    var open = packed && !$('view-checkout').hidden;
    if (open && $('pack').classList.contains('away')) return; // the bar is hidden: save the packing until it can be seen
    var gained = Object.keys(target).filter(function (k) { return packed && target[k] && !packed[k]; });
    Object.keys(target).forEach(function (k) { $('box').classList.toggle('has-' + k, target[k]); });
    packed = target;
    if (open) fx.pack($('box'), gained, $('submit'), $('ready'));
  }

  /* While the on-screen keyboard is open, the bar gets slimmer and moves to the top of the screen.
     Not onto the keyboard: phones report its height too differently, which left gaps under the bar. */
  var tallest = 0, lastWidth = 0;
  function keyboard() {
    var vv = window.visualViewport, bar = $('pack'), el = document.activeElement;
    var h = vv ? vv.height * vv.scale : innerHeight, zoomed = vv && vv.scale > 1.02;
    if (innerWidth !== lastWidth) { lastWidth = innerWidth; tallest = 0; }
    tallest = Math.max(tallest, h);
    var was = bar.className, typing = h < tallest * .75 && !!el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.type !== 'radio';
    var away = typing && (h < 260 || zoomed); // sideways or zoomed in there is no room to spare
    bar.className = 'pack' + (typing ? ' typing' : '') + (away ? ' away' : '');
    bar.style.top = typing && !away && vv && vv.offsetTop > 0 ? Math.round(vv.offsetTop) + 'px' : ''; // follow the visible part if the phone has moved it
    if (was !== bar.className) {
      if (typing && !away) uncover();
      // People look back at the bar when the keyboard closes, so show them again that the order is ready.
      if (/typing/.test(was) && !typing) setTimeout(function () { if (!busy && !$('submit').classList.contains('todo')) fx.ready($('submit')); }, 250);
      if (/away/.test(was)) setTimeout(settle, 220); // once the bar has slid back
    }
  }
  function uncover() { // keep the field being typed in, and its label, between the bar and the keyboard
    var el = document.activeElement, bar = $('pack'), vv = window.visualViewport;
    if (!bar.classList.contains('typing') || bar.classList.contains('away') || !form.contains(el) || bar.contains(el)) return;
    var start = vv ? vv.offsetTop : 0, end = start + (vv ? vv.height : innerHeight);
    var label = form.querySelector('label[for="' + el.id + '"]') || el;
    var under = start + bar.offsetHeight + 10 - label.getBoundingClientRect().top, below = el.getBoundingClientRect().bottom + 14 - end;
    if (under > 0) scrollBy(0, -under); else if (below > 0) scrollBy(0, Math.min(below, -under));
  }
  // Phones report the keyboard early, late or in steps, so look again once it has settled.
  var checks = [];
  function settleKeyboard() {
    keyboard();
    checks.forEach(clearTimeout);
    checks = [120, 350, 700].map(function (ms) { return setTimeout(keyboard, ms); });
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', settleKeyboard); visualViewport.addEventListener('scroll', keyboard); }
  addEventListener('resize', settleKeyboard);
  form.addEventListener('focusin', function () { settleKeyboard(); setTimeout(uncover, 350); }); // after the browser's own scrolling
  form.addEventListener('focusout', function () { setTimeout(keyboard, 50); });
  // Tapping the bar while typing shouldn't close the keyboard: it may be about to move to the next field.
  $('pack').addEventListener('mousedown', function (e) { if (this.classList.contains('typing')) e.preventDefault(); });
  keyboard();
  function check() {
    var bad = problems(), first = null;
    Object.keys(bad).some(function (k) { if (bad[k]) first = k; return bad[k]; });
    if (first) { fail(first, bad[first]); focusOn(first); } // one thing at a time, in order
    return !first;
  }
  function focusOn(name) {
    var pick = name === 'date' || name === 'slot';
    var t = pick ? form.querySelector('[name=' + name + ']:not(:disabled)') : form.elements[name];
    if (t && t.focus) { t.focus({ preventScroll: true }); (pick ? $(name + 's') : t).scrollIntoView({ block: 'center' }); }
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
      '\n\nDelivery: ' + when(o) + '\nName: ' + o.name;
    // The sheet may not have this order, so the message carries everything.
    if (unsaved) t += '\nPhone: +91 ' + o.phone + '\nAddress: ' + o.address + ', ' + o.pincode + (o.lat === null ? '' : '\nMap: https://maps.google.com/?q=' + o.lat + ',' + o.lng) + (o.notes ? '\nNotes: ' + o.notes : '') + '\n\n(Please verify the total: the website could not confirm it was saved.)';
    return t;
  }

  /* text/plain avoids a CORS preflight, which Apps Script cannot answer. */
  function send(url, body) {
    if (demo) return demo(body);
    var c = new AbortController(), timer = setTimeout(function () { c.abort(); }, TIMEOUT);
    return fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal })
      .then(function (r) { return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  function finish(o, unsaved) {
    var link = waLink((demo ? '[DEMO, not a real order]\n\n' : '') + message(o, unsaved));
    store.set('bm-done', { id: o.id, link: link, name: o.name.split(/\s+/)[0] });
    setPin(null); showPin(); say('Optional. Helps the courier find you. Only used to deliver this order.'); // ask afresh for each order
    cart = {}; attempt = null; store.set('bm-cart', cart);
    history.replaceState({ view: 'done' }, '');
    showDone();
    location.href = link;
  }
  function showDone() {
    var d = store.get('bm-done');
    if (!d) return false;
    var tag = d.name || 'you';
    $('parcel-name').textContent = tag;
    $('parcel-name').setAttribute('font-size', Math.min(16, 74 / tag.length)); // long names still fit the tag
    $('done-id').textContent = d.id; $('done-link').href = d.link;
    view('done');
    stamp();
    return true;
  }

  /* The parcel gets its sticker. WhatsApp opens at the same moment, so it plays again when they come back. */
  function stamp() {
    var p = $('parcel');
    p.classList.remove('stamp'); void p.getBoundingClientRect(); p.classList.add('stamp');
    setTimeout(function () { if (!document.hidden && !$('view-done').hidden) { fx.buzz(20); fx.burstFrom(p.querySelector('.seal'), 18); } }, fx.calm ? 0 : 380);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !$('view-done').hidden) stamp(); });

  function submit(retried) {
    var a = area(), o = {
      items: lines().map(function (l) { return { id: l.m.id, qty: l.qty }; }),
      date: chosenDate(), slot: chosenSlot(), name: field('name'), phone: phone(), address: field('address'), pincode: field('pincode'),
      notes: field('notes'), itemsTotal: itemsTotal(), fee: a ? a.fee : null, website: form.elements.website.value,
      lat: pin ? pin.lat : null, lng: pin ? pin.lng : null
    };
    // Same details keep the same ID, so a retry can never become a second order.
    var key = JSON.stringify(o);
    if (!attempt || attempt.key !== key) attempt = { key: key, id: newId(o.date) };
    o.id = attempt.id;
    if (document.activeElement) document.activeElement.blur(); // put the keyboard away
    busy = true; $('submit').disabled = true; $('submit').textContent = 'Wrapping your order…'; $('submit').classList.add('busy'); notice(''); stuck('');
    var done = function () { busy = false; $('submit').disabled = false; $('submit').classList.remove('busy'); ticks(); };

    send(cfg.api, o).then(function (r) {
      done();
      if (r.ok) return finish(o, false);
      if (r.code === 'id_taken' && !retried) { attempt = null; return submit(true); }
      if (r.code === 'changed') {
        data.menu = r.menu; data.areas = r.areas; render();
        return notice('Our prices were just updated, so your total has changed. Please check it above, then tap Order on WhatsApp again.');
      }
      if (r.code === 'rejected') {
        stuck(r.message);
        if (r.field === 'date' || r.field === 'slot' || r.field === 'pincode') { fail(r.field, r.message); focusOn(r.field); } else notice(r.message);
        if (r.field === 'date' || r.field === 'slot' || r.field === 'items') refresh();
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
  function hello() { fx.hop([].slice.call($('hero').children)); }
  function whenOpen(fn) { if (document.documentElement.className === 'splashing') addEventListener('bm-open', fn, { once: true }); else fn(); }
  function ticksLater() { setTimeout(function () { ticks(); whenOpen(function () { fx.arrive(cards()); }); }, 0); }
  function cards() { return [].slice.call(document.querySelectorAll('.item')); }
  whenOpen(hello);
  function use(r) {
    if (!r || !r.ok) throw new Error('menu unavailable');
    data = r;
    Object.keys(cart).forEach(function (id) { var m = item(id); if (!m || m.status !== 'Available') delete cart[id]; });
    store.set('bm-cart', cart);
  }
  function refresh() {
    return send(cfg.api).then(function (r) { use(r); render(); if (!lines().length && !$('view-checkout').hidden) history.back(); }).catch(function () {});
  }
  /* Share the website. WhatsApp lets them choose who gets it; the other button opens the phone's own share menu, or copies the link. */
  (function () {
    var url = location.origin + location.pathname, words = 'I found these eggless brown butter cookies, baked to order by Butter Matter:', more = $('share-more');
    $('share-wa').href = 'https://wa.me/?text=' + encodeURIComponent(words + '\n' + url);
    if (navigator.share) more.textContent = 'More ways to share';
    function copied(ok) { $('share-msg').textContent = ok ? 'Link copied.' : 'Here is the link: ' + url; }
    more.addEventListener('click', function () {
      fx.buzz(10);
      if (navigator.share) return navigator.share({ title: 'Butter Matter', text: words, url: url }).catch(function (e) { if (e.name !== 'AbortError') copied(false); });
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { copied(true); }, function () { copied(false); });
      else copied(false);
    });
  })();

  /* Help buttons open a chat that already says what the customer was doing. The address is left out. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.help');
    if (!a || !cfg.whatsapp) return;
    var last = $('view-done').hidden ? null : store.get('bm-done'), trouble = $('stuck').hidden ? '' : $('stuck').dataset.why;
    var t = 'Hi Butter Matter! I need some help' + (last ? ' with my order ' + last.id + '.' : ' with the website.');
    if (!last && data && lines().length) t += '\n\nI was ordering:\n' + lines().map(function (l) { return l.qty + ' x ' + l.m.name; }).join('\n') + (chosenDate() ? '\nFor: ' + when({ date: chosenDate(), slot: chosenSlot() }) : '');
    if (!last && trouble) t += '\n\nThe website said: ' + trouble;
    a.href = waLink((demo ? '[DEMO, not a real order]\n\n' : '') + t);
  });
  function stuck(why) { $('stuck').hidden = !why; $('stuck').dataset.why = why || ''; }

  function sorry() {
    var box = $('menu'); box.textContent = '';
    box.appendChild(el('p', { 'class': 'state', text: "We couldn't load the menu just now." + (cfg.whatsapp ? ' You can still order with us directly.' : ' Please try again in a little while.') }));
    if (cfg.whatsapp) box.appendChild(el('a', { 'class': 'primary wa', href: waLink("Hi Butter Matter! I'd like to place a preorder."), text: 'Order on WhatsApp' }));
  }

  var saved = store.get('bm-form') || {};
  ['name', 'phone', 'address', 'pincode', 'notes'].forEach(function (n) { if (saved[n]) form.elements[n].value = saved[n]; });
  if (pin) showPin();
  var state = (history.state || {}).view;
  if (state === 'done') showDone();
  else if (location.hash === '#about') { state = 'about'; view('about'); }
  header();
  if (demo) document.querySelectorAll('.demo, .demo-note').forEach(function (n) { n.hidden = false; });
  (cfg.api || demo ? send(cfg.api) : Promise.reject()).then(function (r) {
    use(r);
    about();
    ticksLater();
    if (state === 'checkout' && lines().length) { render(); view('checkout'); }
    else { if (state === 'checkout') history.replaceState({ view: 'menu' }, ''); render(); }
    fx.hide(cards());
  }).catch(sorry);
})();
