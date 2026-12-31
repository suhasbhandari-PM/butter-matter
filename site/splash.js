/* Splash: two short openings that take turns, one per visit.
   "bake": dough drops, bakes and snaps open. "unwrap": striped paper peels off a block of butter.
   Both end with the logo gliding up to its place on the awning. Tap or press a key to skip.
   To always use one, set splash: 'bake' or 'unwrap' in config.js. Preview with ?splash=unwrap */
(function () {
  var root = document.documentElement;
  if (root.className !== 'splashing') return;
  var NS = 'http://www.w3.org/2000/svg', INK = '#775443', BUTTER = '#ffedb5';
  var splash = document.getElementById('splash'), svg = document.getElementById('splash-art');
  var stripes = splash.querySelector('.splash-stripes'), page = splash.querySelector('.splash-page');
  var W = splash.clientWidth, H = splash.clientHeight, screenWidth = innerWidth, uid = 0;
  var unit = Math.min(W * .8, 440) / 890;   // logo units to pixels
  var q = unit / .36;                       // drawing units to pixels; drawings are centred on 195,390
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

  /* ---------- helpers ---------- */
  function el(parent, tag, attrs) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function P(t, a, b) { var v = (t - a) / (b - a); return v < 0 ? 0 : v > 1 ? 1 : v; }
  function inOut(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function cube(x) { return x * x * x; }
  function back(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return 'rgb(' + a.map(function (v, i) { return Math.round(lerp(v, b[i], k)); }) + ')'; }
  function move(n, s) { n.setAttribute('transform', s); }
  function fade(n, v) { n.setAttribute('opacity', v); }
  function clip(parent, d) { var id = 'sp' + (++uid), c = el(el(parent, 'defs'), 'clipPath', { id: id }); return { url: 'url(#' + id + ')', path: el(c, 'path', { d: d }) }; }
  function scene() { return el(svg, 'g', { transform: 'translate(' + W / 2 + ' ' + H / 2 + ') scale(' + q + ') translate(-195 -390)' }); }

  /* ---------- shared pieces ---------- */
  var logo = document.getElementById('s-logo'), blob = document.getElementById('s-blob');
  var letters = [].map.call(document.querySelectorAll('#s-letters path'), function (p) {
    var b = p.getAttribute('data-b').split(' ');
    return { g: p, x: +b[0], y: +b[1] };
  });
  function hop(t, at, gap) {
    letters.forEach(function (l, i) {
      var p = P(t, at + i * gap, at + i * gap + 430);
      var up = Math.sin(Math.min(1, p / .62) * Math.PI) * (i < 12 ? 62 : 18), land = Math.sin(P(p, .62, 1) * Math.PI) * .2, grow = back(P(p, 0, .55));
      fade(l.g, p > 0 ? 1 : 0);
      move(l.g, 'translate(' + l.x + ' ' + (l.y - up) + ') scale(' + grow * (1 + land) + ' ' + grow * (1 - land) + ') translate(' + -l.x + ' ' + -l.y + ')');
    });
  }
  function stars(parent, list) {
    var n = list.map(function () { return el(parent, 'path', { d: 'M0 -30C3 -9 9 -3 30 0C9 3 3 9 0 30C-3 9 -9 3 -30 0C-9 -3 -3 -9 0 -30Z', fill: '#f3c85b', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }); });
    return function (t, at) {
      n.forEach(function (e, i) {
        var s = list[i], p = P(t, at + i * 90, at + i * 90 + 620), k = p <= 0 || p >= 1 ? 0 : p < .45 ? back(p / .45) : 1 - cube((p - .45) / .55);
        move(e, 'translate(' + s[0] + ' ' + s[1] + ') rotate(' + p * 70 + ') scale(' + k * s[2] + ')');
      });
    };
  }

  /* ---------- opening 1: bake and break ---------- */
  function bake() {
    var g = scene(), i, d = '', twinkle = stars(g, [[52, 306, .8], [340, 318, 1], [60, 482, .7]]);
    var shadow = el(g, 'ellipse', { cx: 195, ry: 12, fill: INK });
    var steam = [150, 195, 240].map(function () { return el(g, 'path', { fill: 'none', stroke: '#fffaf3', 'stroke-width': 9, 'stroke-linecap': 'round' }); });
    for (i = 0; i < 48; i++) {
      var a = i / 48 * Math.PI * 2, r = 118 * (1 + .025 * Math.sin(a * 5) + .018 * Math.sin(a * 9 + 1));
      d += (i ? 'L' : 'M') + (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1);
    }
    d += 'Z';
    var crack = '4 -140L-10 -96L12 -62L-14 -24L10 14L-8 52L14 88L0 140';
    var chips = [[-62, -48, 13], [-30, 30, 15], [-78, 18, 10], [-44, 74, 11], [-24, -84, 10], [58, -56, 14], [34, -14, 11], [76, 10, 13], [40, 58, 15], [66, 66, 8], [30, -88, 9]];
    var halves = [-1, 1].map(function (dir) {
      var f = el(g, 'g'), half = el(f, 'g', { 'clip-path': clip(f, 'M' + dir * 170 + ' -160L' + crack + 'L' + dir * 170 + ' 160Z').url });
      var body = el(half, 'path', { d: d, stroke: INK, 'stroke-width': 5 }), inner = el(half, 'g', { 'clip-path': clip(f, d).url });
      el(inner, 'path', { d: 'M-130 40C-90 110 60 130 130 -30L150 150L-140 150Z', fill: INK, opacity: .2 });
      el(inner, 'path', { d: 'M-88 -46C-74 -76 -50 -92 -22 -98', fill: 'none', stroke: BUTTER, 'stroke-width': 9, 'stroke-linecap': 'round', opacity: .75 });
      var edge = el(inner, 'path', { d: 'M' + crack, fill: 'none', stroke: '#ffdf8f', 'stroke-width': 16 });
      return { g: f, dir: dir, body: body, edge: edge, chips: chips.map(function (c) { return el(half, 'circle', { cx: c[0], cy: c[1], fill: '#5a321c' }); }) };
    });
    var crumbs = [];
    for (i = 0; i < 16; i++) crumbs.push(el(g, 'circle', { r: 2.5 + i * 7 % 5, fill: i % 3 ? '#c98a45' : '#5a321c' }));

    return { end: 3300, speed: 1.75, draw: function (t) {
      var fall = cube(P(t, 0, 380)), squash = Math.sin(P(t, 380, 640) * Math.PI) * .22, size = lerp(.5, 1, inOut(P(t, 640, 1500)));
      var open = inOut(P(t, 2000, 2550)), gone = cube(P(t, 2250, 2800)), shake = t > 1720 && t < 2000 ? Math.sin(t / 16) * 3.5 : 0;
      var y = lerp(390 - H / 2 / q - 90, 390, fall);
      halves.forEach(function (f) {
        move(f.g, 'translate(' + (195 + shake + f.dir * (open * 70 + gone * 260)) + ' ' + (y + gone * 40) + ') rotate(' + f.dir * (open * 13 + gone * 20) + ') scale(' + size * (1 + squash) + ' ' + size * (1 - squash) + ')');
        f.body.setAttribute('fill', mix([247, 222, 170], [214, 150, 78], P(t, 800, 1650)));
        fade(f.edge, P(t, 1950, 2050));
        f.chips.forEach(function (c, j) { c.setAttribute('r', chips[j][2] * back(P(t, 850 + j * 45, 1100 + j * 45))); });
        fade(f.g, 1 - P(gone, .6, 1));
      });
      fade(shadow, .18 * fall * (1 - open)); shadow.setAttribute('rx', size * 108); shadow.setAttribute('cy', 390 + size * 112);
      steam.forEach(function (e, i) {
        var p = P(t, 1250 + i * 90, 1950 + i * 90), s = '';
        for (var j = 0; j <= 12; j++) s += (j ? 'L' : 'M') + (150 + i * 45 + Math.sin(j * .75 + t / 130 + i) * 7).toFixed(1) + ' ' + (250 - p * 46 - j * 5 * Math.min(1, p * 2.5)).toFixed(1);
        e.setAttribute('d', s); fade(e, Math.sin(p * Math.PI));
      });
      crumbs.forEach(function (c, i) {
        var p = P(t, 2000, 2750), a = i * 2.4, v = 60 + i * 37 % 110;
        c.setAttribute('cx', 195 + Math.cos(a) * v * p * 1.4); c.setAttribute('cy', 390 + Math.sin(a) * v * p - 60 * p + 330 * p * p);
        fade(c, p > 0 && p < 1 ? 1 : 0);
      });
      move(blob, 'translate(' + 500 * (1 - back(P(t, 2050, 2600))) + ' 0) scale(' + back(P(t, 2050, 2600)) + ' 1)');
      hop(t, 2250, 42); twinkle(t, 2650);
    } };
  }

  /* ---------- opening 2: the unwrap ---------- */
  function unwrap() {
    var cover = Math.max(W / (740 * unit), H / (400 * unit)) * 1.1;
    var flaps = [-1, 1].map(function (dir) {
      var f = el(svg, 'g'), c = clip(f, ''), paper = el(f, 'g', { 'clip-path': c.url });
      for (var x = W / 2 - 179 - Math.ceil(W / 716) * 358; x < W; x += 358) // lines up with the stripes behind
        el(paper, 'image', { href: 'images/stripes.svg', x: x, width: 358.5, height: H, preserveAspectRatio: 'none' });
      return { g: f, dir: dir, clip: c.path, shade: el(f, 'path', { fill: INK, opacity: .14 }), fold: el(f, 'path', { fill: '#fffaf3', stroke: '#e2cdb8', 'stroke-width': 1.5 }) };
    });
    var g = scene(), twinkle = stars(g, [[58, 318, .9], [335, 300, .7], [342, 480, 1]]), seal = el(g, 'g');
    el(seal, 'circle', { r: 44, fill: '#b5702c', stroke: INK, 'stroke-width': 3 });
    el(seal, 'path', { d: 'M-30 -14C-24 -27 -14 -33 0 -35', fill: 'none', stroke: '#dda55f', 'stroke-width': 5, 'stroke-linecap': 'round' });
    el(seal, 'text', { y: 15, 'text-anchor': 'middle', 'font-family': 'Fraunces,Georgia,serif', 'font-weight': 800, 'font-size': 44, fill: BUTTER }).textContent = 'b';
    // An edge of paper bowing as it is pulled: from (x) at the top to (x) at the bottom.
    function band(x1, bow1, x2, bow2) {
      return 'M' + x1 + ' -10Q' + (x1 + bow1) + ' ' + H / 2 + ' ' + x1 + ' ' + (H + 10) + 'L' + x2 + ' ' + (H + 10) + 'Q' + (x2 + bow2) + ' ' + H / 2 + ' ' + x2 + ' -10Z';
    }
    return { end: 2700, speed: 1.6, draw: function (t) {
      var drop = P(t, 450, 750);
      move(seal, 'translate(195 ' + (390 + cube(drop) * (H / 2 / q + 60)) + ') rotate(' + drop * 50 + ') scale(' + back(P(t, 0, 350)) * (1 + .12 * Math.sin(P(t, 350, 450) * Math.PI)) + ')');
      flaps.forEach(function (f, i) {
        var p = inOut(P(t, 650 + i * 170, 1500 + i * 170)), dir = f.dir, edge = W / 2 + dir * p * (W / 2 + 20);
        var bow = -dir * Math.sin(p * Math.PI) * 26 * q, curl = Math.sin(p * Math.PI) * Math.min(W * .24, 240), dark = 26 * q * Math.min(1, p * 6);
        f.clip.setAttribute('d', band(dir > 0 ? W + 10 : -10, 0, edge, bow));
        f.shade.setAttribute('d', band(edge, bow, edge - dir * dark, bow * 1.3));
        f.fold.setAttribute('d', band(edge, bow, edge + dir * curl, bow * .4));
        fade(f.g, p >= 1 ? 0 : 1);
      });
      var s = lerp(cover, 1, inOut(P(t, 1650, 2250)));
      move(blob, 'translate(' + 500 * (1 - s) + ' ' + 500 * (1 - s) + ') scale(' + s + ')');
      hop(t, 1150, 45); twinkle(t, 2150);
    } };
  }

  /* ---------- playing it ---------- */
  function choose() {
    var want = (/[?&]splash=(bake|unwrap)/.exec(location.search) || [])[1] || (window.BM_CONFIG || {}).splash;
    if (want === 'bake' || want === 'unwrap') return want;
    var next = 'bake';
    try { next = localStorage.getItem('bm-splash-last') === 'bake' ? 'unwrap' : 'bake'; localStorage.setItem('bm-splash-last', next); } catch (e) {}
    return next;
  }
  var EXIT = 500, over = false, leaving = null, start = null;
  var target = document.getElementById('logo').getBoundingClientRect(), awning = document.querySelector('.awning').getBoundingClientRect();

  // k = 0: logo in the middle on full stripes. k = 1: logo and stripes exactly where the page has them.
  function handOver(k) {
    var s = lerp(unit, target.width / 890, k), x = lerp(W / 2, target.left + 445 * target.width / 890, k), y = lerp(H / 2, target.top + 245 * target.width / 890, k);
    move(logo, 'translate(' + x + ' ' + y + ') scale(' + s + ') translate(-500 -500)');
    stripes.style.clipPath = 'inset(0 0 ' + (H - awning.height) * k + 'px 0)';
    page.style.opacity = 1 - P(k, .3, 1);
  }
  function finish() {
    if (over) return;
    over = true; root.className = ''; splash.remove();
    removeEventListener('keydown', skip); removeEventListener('resize', resized);
  }
  function resized() { if (innerWidth !== screenWidth) finish(); } // phone toolbars change only the height
  function skip() { if (leaving === null) leaving = performance.now(); }

  try { sessionStorage.setItem('bm-splash', '1'); } catch (e) {}
  addEventListener('keydown', skip);
  addEventListener('resize', resized);
  splash.addEventListener('click', skip);

  handOver(0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setTimeout(finish, 1200); return; } // just the logo
  var show = choose() === 'unwrap' ? unwrap() : bake();
  show.draw(0);
  requestAnimationFrame(function frame(now) {
    if (over) return;
    if (start === null) start = now;
    var t = (now - start) * show.speed;
    if (leaving === null && t >= show.end) leaving = now;
    if (leaving === null) show.draw(t);
    else {
      var k = P(now, leaving, leaving + EXIT);
      show.draw(Math.max(t, show.end + 1000)); // everything settled except the logo
      handOver(inOut(k));
      if (k === 1) return finish();
    }
    requestAnimationFrame(frame);
  });
})();
