/* Splash: two short openings. config.js picks one, or lets them take turns.
   "bake": dough drops, bakes and snaps open. "unwrap": a striped packet folds open to show a block of butter.
   Both end with the logo gliding up to its place on the awning. Tap or press a key to skip.
   Preview either with ?splash=bake or ?splash=unwrap */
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

  /* ---------- opening 2: unwrapping a block of butter ---------- */
  // Plain background: only the packet is striped, so it reads as wrapping paper.
  function unwrap() {
    var L = 75, R = 315, TOP = 325, BOT = 455, MID = 390, SIDE = 22; // the block, in drawing units
    var under = scene(), over = scene(), twinkle = stars(over, [[48, 306, .9], [342, 312, .7], [338, 484, 1]]);
    svg.insertBefore(under, logo);

    function paper(turn) { // striped wrapping paper, cut slightly unevenly like the logo
      var id = 'sp' + (++uid), p = el(el(svg, 'defs'), 'pattern', { id: id, width: 48, height: 160, x: L - 7, patternUnits: 'userSpaceOnUse', patternTransform: turn ? 'rotate(90 195 390)' : '' });
      el(p, 'path', { d: 'M0 0H48V160H0Z', fill: '#fbf6f0' });
      el(p, 'path', { d: 'M8 0C7 50 9 100 8 160H24C25 110 23 60 24 0Z', fill: '#a9cde3' });
      el(p, 'path', { d: 'M36 0C37 60 35 110 36 160H41C40 100 42 50 41 0Z', fill: INK });
      return 'url(#' + id + ')';
    }
    var striped = paper(false), crossways = paper(true), PLAIN = '#fffaf3';
    var line = { stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round' };
    function sheet(parent, fill) { var n = el(parent, 'path', line); n.setAttribute('fill', fill); return n; }

    var shadow = el(under, 'rect', { x: L + 7, y: TOP + 14, width: R - L, height: BOT - TOP + SIDE, rx: 10, fill: INK, opacity: .14 });
    // Every flap is drawn twice: striped outside above the butter, plain inside once it folds past flat.
    var ends = [-1, 1].map(function (dir) { return { dir: dir, inside: sheet(under, PLAIN), outside: sheet(over, crossways) }; });
    var backSheet = el(under, 'rect', { x: L, y: TOP, width: R - L, height: BOT - TOP + SIDE - 2, rx: 5, fill: PLAIN });
    var flaps = [1, -1].map(function (dir) { return { dir: dir, inside: sheet(under, PLAIN), crease: el(under, 'path', { fill: 'none', stroke: '#e2cdb8', 'stroke-width': 2 }), outside: sheet(over, striped) }; });
    var front = sheet(over, striped), frontShade = el(over, 'path', { fill: INK, opacity: .22 });
    var strip = 'M' + L + ' ' + BOT + 'H' + R + 'V' + (BOT + SIDE - 6) + 'Q' + R + ' ' + (BOT + SIDE) + ' ' + (R - 6) + ' ' + (BOT + SIDE) + 'H' + (L + 6) + 'Q' + L + ' ' + (BOT + SIDE) + ' ' + L + ' ' + (BOT + SIDE - 6) + 'Z';
    front.setAttribute('d', strip); frontShade.setAttribute('d', strip);
    over.appendChild(flaps[0].outside); // the top flap closes over the bottom one

    var seal = el(over, 'g');
    el(seal, 'circle', { r: 27, fill: '#b5702c', stroke: INK, 'stroke-width': 4 });
    el(seal, 'path', { d: 'M-18 -8C-14 -16 -8 -19 0 -20', fill: 'none', stroke: '#dda55f', 'stroke-width': 4, 'stroke-linecap': 'round' });
    el(seal, 'text', { y: 10, 'text-anchor': 'middle', 'font-family': 'Fraunces,Georgia,serif', 'font-weight': 800, 'font-size': 29, fill: BUTTER }).textContent = 'b';

    // The butter itself, in logo units, so it can soften into the label. Distances from the centre at 72 even steps.
    var RADII = [415,421,431,445,461,469,444,378,342,322,306,291,277,266,257,250,246,243,242,242,244,248,255,263,275,291,313,341,379,423,450,464,457,440,427,422,422,427,437,449,460,462,451,401,353,320,300,284,272,265,259,253,249,245,243,243,245,248,254,262,274,289,308,333,364,397,425,439,434,424,416,412];
    var LABEL = blob.getAttribute('d'), HALFW = (R - L) / 2 / .36, HALFH = (BOT - TOP) / 2 / .36;
    function shape(k, down) {
      var n = RADII.length, pts = RADII.map(function (r, i) {
        var a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        var block = 1 / Math.pow(Math.pow(Math.abs(c) / HALFW, 14) + Math.pow(Math.abs(s) / HALFH, 14), 1 / 14);
        var d = lerp(block, r, k);
        return [500 + d * c, 500 + d * s + down];
      }), d = 'M' + pts[0];
      for (var i = 0; i < n; i++) {
        var a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], e = pts[(i + 2) % n];
        d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(function (v) { return v.toFixed(1); }).join(' ');
      }
      return d + 'Z';
    }
    var side = el(null, 'path', { fill: '#eccb74', stroke: INK, 'stroke-linejoin': 'round' });
    logo.insertBefore(side, blob);
    blob.setAttribute('stroke', INK); blob.setAttribute('stroke-linejoin', 'round');
    var marks = el(null, 'g', { fill: 'none', 'stroke-linecap': 'round' }); // spoon measures and a shine, like a real stick
    logo.insertBefore(marks, blob.nextSibling);
    [-222, -111, 0, 111, 222].forEach(function (x) { el(marks, 'path', { d: 'M' + (500 + x) + ' 672V630', stroke: '#d3a94f', 'stroke-width': 9 }); });
    el(marks, 'path', { d: 'M205 362H400M440 362H462', stroke: '#fffaf0', 'stroke-width': 16 });

    return { end: 3050, speed: 1.35, plain: true, draw: function (t) {
      var pop = back(P(t, 0, 320)), wiggle = Math.sin(P(t, 320, 620) * Math.PI * 4) * 2.2 * (1 - P(t, 320, 620));
      var fallen = cube(P(t, 1720, 2200)), soft = inOut(P(t, 1850, 2300)), drop = P(t, 560, 860);
      var packet = 'translate(' + W / 2 + ' ' + H / 2 + ') rotate(' + wiggle + ') scale(' + q * pop + ') translate(-195 -390)';
      move(over, packet);
      move(under, packet + ' translate(0 ' + fallen * (H / 2 / q + 160) + ') rotate(' + fallen * 9 + ' 195 390)');

      move(seal, 'translate(' + (195 + drop * 70) + ' ' + (MID - Math.sin(drop * Math.PI) * 40 + cube(drop) * (H / 2 / q + 60)) + ') rotate(' + drop * 160 + ')');
      flaps.forEach(function (f, i) {
        var s = Math.cos(inOut(P(t, 760 + i * 200, 1180 + i * 200)) * Math.PI), hinge = f.dir > 0 ? TOP : BOT;
        var tip = hinge + f.dir * 74 * s, lift = (1 - Math.abs(s)) * 16; // the free edge swings towards you
        var d = 'M' + L + ' ' + hinge + 'H' + R + 'L' + (R + lift) + ' ' + tip + 'Q195 ' + (tip + f.dir * s * 7) + ' ' + (L - lift) + ' ' + tip + 'Z';
        f.outside.setAttribute('d', d); f.inside.setAttribute('d', d);
        fade(f.outside, s > 0 ? 1 : 0); fade(f.inside, s > 0 ? 0 : 1);
        var c = hinge + f.dir * 40 * s;
        f.crease.setAttribute('d', 'M' + (L + 8) + ' ' + c + 'H' + (R - 8)); fade(f.crease, s > 0 ? 0 : 1);
        if (i) { fade(front, s > 0 ? 1 : 0); fade(frontShade, s > 0 ? .22 : 0); }
      });
      ends.forEach(function (e) {
        var s = Math.cos(inOut(P(t, 1130, 1500)) * Math.PI), hinge = e.dir > 0 ? R : L, tip = hinge - e.dir * 46 * s;
        var d = 'M' + hinge + ' ' + TOP + 'L' + tip + ' ' + (MID - 12) + 'V' + (MID + 12) + 'L' + hinge + ' ' + BOT + 'Z';
        e.outside.setAttribute('d', d); e.inside.setAttribute('d', d);
        fade(e.outside, s > 0 ? 1 : 0); fade(e.inside, s > 0 ? 0 : 1);
      });
      fade(shadow, .14 * (1 - P(t, 760, 1180)));

      var ready = t > 640 ? 1 : 0; // hidden inside the packet until it has stopped moving
      blob.setAttribute('d', soft === 1 ? LABEL : shape(soft, 0));
      side.setAttribute('d', shape(soft, SIDE / .36 * (1 - soft)));
      [blob, side].forEach(function (n) { n.setAttribute('stroke-width', 11 * (1 - soft)); fade(n, ready); });
      if (soft === 1) fade(side, 0);
      fade(marks, ready * (1 - P(t, 1800, 2000)));
      hop(t, 2060, 40); twinkle(t, 2450);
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
  var EXIT = 500, plain = false, over = false, leaving = null, start = null;
  var target = document.getElementById('logo').getBoundingClientRect(), awning = document.querySelector('.awning').getBoundingClientRect();

  // k = 0: logo in the middle on full stripes. k = 1: logo and stripes exactly where the page has them.
  function handOver(k) {
    var s = lerp(unit, target.width / 890, k), x = lerp(W / 2, target.left + 445 * target.width / 890, k), y = lerp(H / 2, target.top + 245 * target.width / 890, k);
    move(logo, 'translate(' + x + ' ' + y + ') scale(' + s + ') translate(-500 -500)');
    // A plain opening rolls the awning down as the logo rises; a striped one shrinks to it.
    stripes.style.clipPath = 'inset(0 0 ' + (plain ? H - awning.height * k : (H - awning.height) * k) + 'px 0)';
    page.style.opacity = 1 - P(k, .3, 1);
  }
  function finish() {
    if (over) return;
    over = true; root.className = ''; splash.remove();
    dispatchEvent(new Event('bm-open'));
    removeEventListener('keydown', skip); removeEventListener('resize', resized);
  }
  function resized() { if (innerWidth !== screenWidth) finish(); } // phone toolbars change only the height
  // The browser may have restored a scroll position by now, so look up where the header really is.
  function measure() { target = document.getElementById('logo').getBoundingClientRect(); awning = { height: Math.max(0, document.querySelector('.awning').getBoundingClientRect().bottom) }; }
  function skip() { if (leaving === null) { measure(); leaving = performance.now(); } }

  addEventListener('keydown', skip);
  addEventListener('resize', resized);
  splash.addEventListener('click', skip);

  handOver(0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setTimeout(finish, 1200); return; } // just the logo
  var show = choose() === 'unwrap' ? unwrap() : bake();
  plain = !!show.plain;
  handOver(0);
  show.draw(0);
  requestAnimationFrame(function frame(now) {
    if (over) return;
    if (start === null) start = now;
    var t = (now - start) * show.speed;
    if (leaving === null && t >= show.end) { measure(); leaving = now; }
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
