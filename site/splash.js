/* Splash: a pat of butter melts, foams, toasts, then settles into the logo,
   which glides up to its place on the awning. Tap or press a key to skip. */
(function () {
  var root = document.documentElement;
  if (root.className !== 'splashing') return;
  var $ = function (id) { return document.getElementById(id); };
  var splash = $('splash'), art = $('splash-art'), blob = $('s-blob'), words = $('s-words').children, captions = $('s-caption').children;
  // The label outline: distance from the centre at 72 even steps around it.
  var RADII = [415,421,431,445,461,469,444,378,342,322,306,291,277,266,257,250,246,243,242,242,244,248,255,263,275,291,313,341,379,423,450,464,457,440,427,422,422,427,437,449,460,462,451,401,353,320,300,284,272,265,259,253,249,245,243,243,245,248,254,262,274,289,308,333,364,397,425,439,434,424,416,412];
  var CX = 500, CY = 500, R = 247, LOGO = blob.getAttribute('d');

  // Three shapes with matching points, so each can flow into the next.
  var angles = RADII.map(function (r, i) { return i / RADII.length * 2 * Math.PI; });
  var LABEL = RADII.map(function (r, i) { return [CX + r * Math.cos(angles[i]), CY + r * Math.sin(angles[i])]; });
  var puddle = angles.map(function (a) { return [CX + R * Math.cos(a), CY + R * Math.sin(a)]; });
  var pat = angles.map(function (a) {
    var c = Math.cos(a), s = Math.sin(a), n = 7;
    var r = 1 / Math.pow(Math.pow(Math.abs(c) / 190, n) + Math.pow(Math.abs(s) / 116, n), 1 / n);
    return [CX + r * c, CY + r * s];
  });

  function ns(parent, x, y, r, fill) {
    var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r); c.setAttribute('fill', fill);
    c.style.transformBox = 'fill-box'; c.style.transformOrigin = 'center'; c.style.transform = 'scale(0)';
    parent.appendChild(c); return c;
  }
  var foam = [[430, 445, 30], [560, 470, 40], [470, 570, 26], [585, 575, 20], [400, 530, 14], [505, 405, 15], [610, 520, 11], [520, 520, 12]]
    .map(function (b) { return ns($('s-foam'), b[0], b[1], b[2], '#fff3cb'); });
  var toast = [[430, 440, 12], [540, 420, 9], [590, 500, 13], [480, 520, 10], [400, 540, 8], [545, 585, 12], [450, 610, 8], [620, 570, 7], [520, 480, 6]]
    .map(function (b) { return ns($('s-toast'), b[0], b[1], b[2], '#6f3f1f'); });

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function part(t, a, b) { return clamp((t - a) / (b - a)); }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function pop(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); }
  function mix(A, B, k) { return A.map(function (p, i) { return [p[0] + (B[i][0] - p[0]) * k, p[1] + (B[i][1] - p[1]) * k]; }); }
  function colour(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  function path(P) {
    var n = P.length, d = 'M' + P[0];
    for (var i = 0; i < n; i++) {
      var a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n];
      d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(function (v) { return v.toFixed(1); }).join(' ');
    }
    return d + 'Z';
  }
  function show(list, amount) { list.forEach(function (c, i) { c.style.transform = 'scale(' + amount(i) + ')'; }); }

  var BUTTER = [255, 237, 181], GOLD = [243, 200, 91], TOAST = [184, 113, 45], END = 3400;

  function draw(t) {
    var melt = ease(part(t, 500, 1050)), foaming = part(t, 1050, 1600), toasting = ease(part(t, 1650, 2150)), settle = ease(part(t, 2300, 2850));
    var wobble = Math.sin(t / 90) * 7 * melt * (1 - settle);
    var liquid = puddle.map(function (p, i) {
      var k = 1 + wobble * Math.sin(angles[i] * 3) / R;
      return [CX + (p[0] - CX) * k, CY + (p[1] - CY) * k];
    });
    blob.setAttribute('d', settle === 1 ? LOGO : path(settle ? mix(liquid, LABEL, settle) : mix(pat, liquid, melt)));
    var c = colour(colour(colour(BUTTER, GOLD, ease(foaming)), TOAST, toasting), BUTTER, settle);
    blob.setAttribute('fill', 'rgb(' + c.map(Math.round) + ')');
    blob.setAttribute('stroke', '#775443');
    blob.setAttribute('stroke-width', 9 * (1 - settle));
    blob.style.transformOrigin = '500px 500px';
    blob.style.transform = 'scale(' + pop(part(t, 150, 500)) + ')';
    show(foam, function (i) { return pop(part(t, 1050 + i * 55, 1250 + i * 55)) * (1 - part(t, 1620 + i * 35, 1760 + i * 35)); });
    show(toast, function (i) { return pop(part(t, 1720 + i * 40, 1900 + i * 40)) * (1 - part(t, 2250, 2420)); });
    [[550, 1020], [1080, 1620], [1680, 2250]].forEach(function (w, i) {
      captions[i].style.opacity = Math.min(part(t, w[0], w[0] + 120), 1 - part(t, w[1], w[1] + 80));
    });
    for (var i = 0; i < 3; i++) {
      var k = part(t, 2700 + i * 130, 3000 + i * 130);
      words[i].style.opacity = k;
      words[i].style.transform = 'translateY(' + (1 - ease(k)) * 46 + 'px)';
    }
  }

  var start = null, over = false;
  function frame(now) {
    if (over) return;
    if (start === null) start = now;
    var t = now - start;
    draw(Math.min(t, END));
    if (t < END + 350) requestAnimationFrame(frame); else leave(700);
  }

  function leave(ms) {
    if (over) return;
    over = true;
    draw(END);
    try { sessionStorage.setItem('bm-splash', '1'); } catch (e) {}
    var from = art.getBoundingClientRect(), logo = $('logo').getBoundingClientRect();
    var awning = document.querySelector('.awning').getBoundingClientRect();
    if (!ms || !art.animate) return finish();
    splash.classList.add('leaving');
    var opts = { duration: ms, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' };
    document.querySelector('.splash-stripes').animate(
      [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 ' + (innerHeight - awning.height) + 'px 0)' }], opts);
    art.animate([{ transform: 'none' }, {
      transform: 'translate(' + (logo.left - from.left) + 'px,' + (logo.top - from.top) + 'px) scale(' + logo.width / from.width + ')'
    }], opts);
    setTimeout(finish, ms);
  }
  function finish() { root.className = ''; splash.remove(); removeEventListener('keydown', skip); }
  function skip() { leave(350); }

  addEventListener('keydown', skip);
  splash.addEventListener('click', skip);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    draw(END); // just the finished logo, held briefly
    setTimeout(function () { leave(0); }, 1200);
  } else {
    draw(0);
    requestAnimationFrame(frame);
  }
})();
