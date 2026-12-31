/* Showcase mode, used only on GitHub Pages (or on this computer with ?demo).
   A sample menu, and orders that are never saved. WhatsApp opens as usual, with the message marked as a demo. */
(function () {
  var here = location.hostname, local = here === 'localhost' || here === '127.0.0.1';
  if (!/\.github\.io$/.test(here) && !(local && /[?&]demo\b/.test(location.search))) return;

  if (/^\?fresh=\d+$/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash); // tidy the address again

  var robots = document.createElement('meta');
  robots.name = 'robots'; robots.content = 'noindex'; // keep sample prices out of search results
  document.head.appendChild(robots);

  /* Start over from the opening animation, with an empty box and form. */
  function forget() {
    try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('bm-') === 0) sessionStorage.removeItem(k); }); } catch (e) {}
  }
  document.querySelectorAll('.replay').forEach(function (b) {
    b.addEventListener('click', function () {
      // The page notes that it was just seen at both of these moments, so forget it after each.
      addEventListener('pagehide', forget);
      document.addEventListener('visibilitychange', forget);
      history.replaceState(null, '', location.pathname + location.search);
      scrollTo(0, 0);
      location.reload();
    });
  });

  function dates() { // from the day after tomorrow, no Mondays, one day already full
    var out = [], now = new Date();
    for (var i = 2; i <= 16; i++) {
      var d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + i));
      if (d.getUTCDay() !== 1) out.push({ date: d.toISOString().slice(0, 10), full: out.length === 3 });
    }
    return out;
  }
  function item(id, name, desc, price, image, group, soldOut) {
    return { id: id, name: name, desc: desc, price: price, image: 'images/sample-' + image, group: group, status: soldOut ? 'Sold out' : 'Available', from: '', to: '' };
  }
  function area(pin, name, fee) { return { pin: pin, name: name, fee: fee, active: true }; }

  window.BM_DEMO = function (body) {
    var reply = body
      ? (body.action ? { ok: false } : { ok: true, id: body.id, itemsTotal: body.itemsTotal, fee: body.fee })
      : {
        ok: true,
        about: { name: '', story: 'This is where your story goes: who you are, and how you started baking.\n\nA second paragraph can say why you bake in small batches.', photo: 'images/sample-about.svg' },
        menu: [
          item('classic', 'Brown Butter Classic', 'Crisp edges, soft middle, chocolate chips.', 100, 'classic.jpg', 'Cookies'),
          item('chocolate', 'Dark Chocolate Chunk', 'Deep cocoa with chunks of dark chocolate.', 120, 'chocolate.jpg', 'Cookies'),
          item('toffee', 'Salted Toffee', 'Bits of toffee and a pinch of sea salt.', 130, 'toffee.svg', 'Cookies'),
          item('oat', 'Oat and Raisin', 'Chewy oats, plump raisins, warm spice.', 110, 'oat.svg', 'Cookies', true),
          item('seasonal', 'Seasonal Cookie', 'A small batch that changes with the season.', 140, 'seasonal.jpg', 'Cookies', true),
          item('box4', 'Box of 4', 'A mix of our cookies, for sharing or not.', 420, 'box4.svg', 'Boxes and gifts'),
          item('box12', 'Party Box of 12', 'A dozen mixed cookies for a crowd.', 1200, 'box12.svg', 'Boxes and gifts'),
          item('gift', 'Festive Gift Box', 'Eight cookies in a ribboned box with a note.', 950, 'gift.svg', 'Boxes and gifts', true)
        ],
        dates: dates(),
        slots: ['10 am – 1 pm', '1 – 4 pm', '4 – 7 pm'],
        areas: [area('560001', 'MG Road', 80), area('560034', 'Koramangala', 90), area('560038', 'Indiranagar', 70), area('560102', 'HSR Layout', 100)]
      };
    return new Promise(function (done) { setTimeout(done, body ? 900 : 150, reply); });
  };
})();
