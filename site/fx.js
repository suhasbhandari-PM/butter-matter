/* Small rewards for things people already do. Nothing here blocks a tap or delays a step,
   and everything switches off for visitors who ask for reduced motion. */
window.BMfx = (function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate;

  function buzz(ms) { try { if (!calm && navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} }

  function pop(el, size) {
    if (calm || !el) return;
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(' + (size || 1.12) + ')', offset: .35 }, { transform: 'scale(.97)', offset: .7 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }

  function loose(node, x, y) { // a decoration floating above the page, never in the way of a tap
    node.setAttribute('aria-hidden', 'true');
    node.style.cssText += ';position:fixed;left:' + x + 'px;top:' + y + 'px;margin:0;pointer-events:none;z-index:20';
    document.body.appendChild(node);
    return node;
  }

  /* Crumbs and a star or two, thrown out from a point. */
  function burst(x, y, count) {
    if (calm) return;
    for (var i = 0; i < (count || 9); i++) {
      var star = i % 4 === 0, size = star ? 18 : 5 + i * 3 % 6, d = document.createElement('i');
      d.className = star ? 'fx-star' : 'fx-crumb';
      d.style.width = d.style.height = size + 'px';
      if (!star) d.style.background = ['#c98a45', '#5a321c', '#f3c85b'][i % 3];
      loose(d, x - size / 2, y - size / 2);
      var a = i / (count || 9) * Math.PI * 2 + Math.random() * .6, r = 34 + Math.random() * 38, dx = Math.cos(a) * r, dy = Math.sin(a) * r - 22;
      d.animate([
        { transform: 'translate(0,0) scale(.3)' },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1) rotate(90deg)', offset: .45, easing: 'ease-in' },
        { transform: 'translate(' + dx * 1.25 + 'px,' + (dy + 60) + 'px) scale(0) rotate(200deg)' }
      ], { duration: 520 + Math.random() * 160, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = d.remove.bind(d);
    }
  }
  function burstFrom(el, count) { var r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, count); }

  /* The item's picture hops from its card into the order bar. */
  function fly(pic, target, landed) {
    if (calm || !pic || !target) return landed && landed();
    var a = pic.getBoundingClientRect(), b = target.getBoundingClientRect(), size = 74;
    var path = document.createElement('div'), copy = pic.cloneNode(true);
    copy.removeAttribute('loading');
    copy.style.cssText = 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;clip-path:none;object-fit:cover;display:block;opacity:1';
    path.appendChild(copy);
    loose(path, a.left + a.width / 2 - size / 2, a.top + a.height / 2 - size / 2);
    var dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, t = { duration: 460, fill: 'forwards' };
    path.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + dx + 'px)' }], t);
    copy.animate([
      { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.2,.7,.5,1)' },
      { transform: 'translateY(-54px) scale(1.08) rotate(-14deg)', offset: .32, easing: 'cubic-bezier(.6,0,.9,.6)' },
      { transform: 'translateY(' + dy + 'px) scale(.36) rotate(30deg)' }
    ], t).onfinish = function () { path.remove(); if (landed) landed(); };
  }

  /* Money that rolls to its new value. The real figure is always what it ends on. */
  function roll(el, to, format) {
    var from = el._value;
    el._value = to;
    cancelAnimationFrame(el._roll);
    if (calm || from === undefined || from === to) { el.textContent = format(to); return; }
    var start = null;
    (function step(now) {
      if (now !== undefined && start === null) start = now;
      var k = start === null ? 0 : Math.min(1, (now - start) / 360);
      el.textContent = format(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) el._roll = requestAnimationFrame(step);
    })();
    pop(el, 1.1);
  }

  /* Cards leap in as they scroll into view: the card first, then its picture, then its button.
     Each does it once. They can be tapped the whole time. */
  function leap(card, i, wait) {
    var tilt = i % 2 ? 1 : -1;
    card.animate([
      { transform: 'translateY(110px) scale(.7) rotate(' + 7 * tilt + 'deg)', opacity: 0, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'translateY(-16px) scale(1.05) rotate(' + -2 * tilt + 'deg)', opacity: 1, offset: .48, easing: 'ease-in-out' },
      { transform: 'translateY(6px) scale(.98) rotate(' + .7 * tilt + 'deg)', offset: .75, easing: 'ease-in-out' },
      { transform: 'none' }
    ], { duration: 620, delay: wait, fill: 'backwards' });
    var pic = card.querySelector('.pic'), button = card.querySelector('.add, .step');
    if (pic) {
      pic.animate([
        { transform: 'scale(.2) rotate(' + 50 * tilt + 'deg)', easing: 'cubic-bezier(.2,.7,.3,1)' },
        { transform: 'scale(1.2) rotate(' + -9 * tilt + 'deg)', offset: .5, easing: 'ease-in-out' },
        { transform: 'scale(.95) rotate(' + 3 * tilt + 'deg)', offset: .76, easing: 'ease-in-out' },
        { transform: 'none' }
      ], { duration: 640, delay: wait + 130, fill: 'backwards' });
      setTimeout(function () { if (pic.getClientRects().length) burstFrom(pic, 10); }, wait + 330);
    }
    if (button) button.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.22)', offset: .5 }, { transform: 'none' }], { duration: 380, delay: wait + 380, easing: 'ease-out', fill: 'backwards' });
  }
  /* Call in the same step that draws the cards, so they are never seen before their entrance. */
  function hide(nodes) {
    if (!calm && window.IntersectionObserver) nodes.forEach(function (n) { n.classList.add('fx-wait'); });
  }
  function arrive(nodes) {
    if (calm || !window.IntersectionObserver) return;
    hide(nodes);
    var first = true, free = 0; // free: when the next card may start
    var seen = new IntersectionObserver(function (list) {
      if (!list.some(function (e) { return e.boundingClientRect.height; })) return; // their page isn't open yet
      // On opening, every card on screen takes part, even one just peeking in. After that, wait until enough of it shows.
      var ready = list.filter(function (e) { return e.isIntersecting && (first || e.intersectionRatio >= .22); });
      // On opening they go one by one, each starting as the last one lands. Many cards (a wide screen) share about 1.6s.
      var gap = first ? Math.min(340, 1600 / ready.length) : 90, now = performance.now();
      first = false;
      ready.forEach(function (e) {
        seen.unobserve(e.target);
        if (!e.target.classList.contains('fx-wait')) return;
        e.target.classList.remove('fx-wait');
        var start = Math.max(now, free);
        free = start + gap;
        leap(e.target, nodes.indexOf(e.target), start - now);
      });
    }, { threshold: [0, .22] });
    nodes.forEach(function (n) { seen.observe(n); });
  }

  function hop(nodes) {
    if (calm) return;
    nodes.forEach(function (n, i) {
      n.animate([{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.04,.98)', offset: .4 }, { transform: 'scale(1.05,.9)', offset: .75 }, { transform: 'none' }], { duration: 420, delay: i * 60, easing: 'ease-out' });
    });
  }

  return { calm: calm, buzz: buzz, pop: pop, burst: burst, burstFrom: burstFrom, fly: fly, roll: roll, hide: hide, arrive: arrive, hop: hop };
})();
