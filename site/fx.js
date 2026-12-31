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
  /* The checkout parcel. Newly finished steps play one after another, ending with the finish if everything is done. */
  function pack(box, steps, button, badge) {
    if (calm) return;
    var OUT = 'cubic-bezier(.2,.7,.3,1)', DROP = 'cubic-bezier(.5,0,.9,.5)', at = 0;
    function part(sel, frames, ms, wait) {
      [].forEach.call(box.querySelectorAll(sel), function (n, i) {
        n.animate(frames, { duration: ms, delay: at + (wait || 0) + i * 110, fill: 'backwards', easing: 'ease-out' });
      });
    }
    function squash(wait, much) { // the box gives a little when something lands on it
      box.animate([{ transform: 'none' }, { transform: 'scale(' + (1 + much) + ',' + (1 - much) + ')', offset: .3 }, { transform: 'scale(' + (1 - much / 2) + ',' + (1 + much / 2) + ')', offset: .65 }, { transform: 'none' }],
        { duration: 260, delay: at + wait, easing: 'ease-out' });
    }
    function later(wait, fn) { // skipped if the page has moved on by then
      setTimeout(function () { if (box.getClientRects().length) fn(); }, at + wait);
    }
    function cookies(sel, count) { // plop, plop
      part(sel, [{ transform: 'translateY(-62px) rotate(-70deg)', opacity: 0, easing: DROP }, { transform: 'translateY(5px) scale(1.12,.86)', opacity: 1, offset: .62 }, { transform: 'translateY(-4px)', offset: .82 }, { transform: 'none' }], 400);
      for (var i = 0; i < count; i++) squash(240 + i * 110, .07);
      return 340 + count * 110;
    }
    var play = {
      date: function () { return cookies('.cookie:not(.late)', 2); },
      time: function () { return cookies('.late', 1); },
      name: function () { // the tag swings to a stop
        part('.tag', [{ transform: 'translate(30px,-22px) rotate(-60deg) scale(.5)', opacity: 0, easing: OUT }, { transform: 'rotate(34deg)', opacity: 1, offset: .35, easing: 'ease-in-out' }, { transform: 'rotate(-12deg)', offset: .6, easing: 'ease-in-out' }, { transform: 'rotate(15deg)', offset: .8, easing: 'ease-in-out' }, { transform: 'rotate(7deg)' }], 720);
        squash(230, .05);
        return 420;
      },
      phone: function () { // ribbon goes round one way, then the other, and pulls tight
        [].forEach.call(box.querySelectorAll('.string'), function (n, i) { // each ribbon is an outline and a fill, drawn together
          n.animate([{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 260, delay: at + (i > 1 ? 200 : 0), fill: 'backwards', easing: 'ease-out' });
        });
        box.animate([{ transform: 'none' }, { transform: 'scale(.9,1.04)', offset: .4 }, { transform: 'scale(1.05,.98)', offset: .7 }, { transform: 'none' }], { duration: 280, delay: at + 430, easing: 'ease-out' });
        return 560;
      },
      address: function () { // the label is slapped on
        part('.label', [{ transform: 'translate(-14px,-18px) scale(2.2) rotate(-24deg)', opacity: 0, easing: DROP }, { transform: 'scale(.88) rotate(4deg)', opacity: 1, offset: .5 }, { transform: 'scale(1.08) rotate(-2deg)', offset: .75 }, { transform: 'none' }], 380);
        squash(180, .1);
        return 400;
      },
      pin: function () { // the pin sticks, with a ripple
        part('.dot', [{ transform: 'translateY(-58px)', opacity: 0, easing: DROP }, { transform: 'scale(1.3,.7)', opacity: 1, offset: .5 }, { transform: 'scale(.9,1.15)', offset: .75 }, { transform: 'none' }], 400);
        part('.ring', [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], 480, 200);
        squash(200, .05);
        return 440;
      },
      all: function () { // the lid rests on the cookies, presses them and the paper flaps in, a bow is tied, and the box jumps for joy
        part('.lid', [{ transform: 'translateY(-64px) rotate(-14deg)', opacity: 0, easing: 'ease-in' }, { transform: 'translateY(-26px) rotate(-3deg)', opacity: 1, offset: .28 }, { transform: 'translateY(-31px) rotate(3deg)', offset: .4 }, { transform: 'translateY(-26px)', offset: .5, easing: DROP }, { transform: 'translateY(3px) scale(1.04,.9)', offset: .8 }, { transform: 'translateY(-2px)', offset: .91 }, { transform: 'none' }], 720);
        part('.cookies', [{ transform: 'none' }, { transform: 'none', offset: .28 }, { transform: 'translateY(2px) scale(1.03,.94)', offset: .36 }, { transform: 'none', offset: .5, easing: DROP }, { transform: 'translateY(24px)', offset: .8 }, { transform: 'translateY(22px)' }], 720);
        part('.flaps', [{ transform: 'none' }, { transform: 'none', offset: .28 }, { transform: 'scale(1.05,.85)', offset: .36 }, { transform: 'none', offset: .5, easing: DROP }, { transform: 'scale(.8,.3)', offset: .8 }, { transform: 'scale(.8,.3)' }], 720);
        squash(200, .04); squash(560, .13);
        part('.bow', [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.4,1.25) rotate(-8deg)', offset: .5 }, { transform: 'scale(.88) rotate(4deg)', offset: .76 }, { transform: 'none' }], 420, 690);
        box.animate([
          { transform: 'scale(1.14,.82)', easing: OUT }, { transform: 'translateY(-20px) scale(.95,1.08) rotate(-7deg)', offset: .35, easing: 'ease-in' },
          { transform: 'scale(1.13,.85)', offset: .62, easing: OUT }, { transform: 'translateY(-5px) rotate(3deg)', offset: .8, easing: 'ease-in' }, { transform: 'none' }
        ], { duration: 640, delay: at + 1060 });
        later(1260, function () {
          if (!box.classList.contains('has-all')) return; // something was cleared again meanwhile
          buzz([12, 50, 26]); burstFrom(box, 20);
          badge.animate([
            { transform: 'translateY(26px) scale(.3)', opacity: 0, easing: OUT }, { transform: 'translateY(-5px) scale(1.12) rotate(-4deg)', opacity: 1, offset: .1 }, { transform: 'rotate(-2deg)', opacity: 1, offset: .17 },
            { transform: 'rotate(-2deg)', opacity: 1, offset: .9 }, { transform: 'translateY(8px) scale(.9)', opacity: 0 }
          ], { duration: 2400 });
          pop(button, 1.13); // its shine and pulse are in the css
        });
        return 1700;
      }
    };
    if (steps.length) buzz(10);
    steps.forEach(function (s) { at += play[s](); });
  }

  /* The order button turning green. It should be impossible to miss, and it can be tapped throughout.
     It grows from its right edge, so it never leaves the screen. */
  function ready(button) {
    if (calm || !button.getClientRects().length) return;
    var OUT = 'cubic-bezier(.2,.7,.3,1)';
    button.animate([
      { transform: 'none', transformOrigin: '92% 50%', easing: 'ease-in' },
      { transform: 'scale(.78,.7)', transformOrigin: '92% 50%', offset: .13, easing: OUT },
      { transform: 'scale(1.24,1.3) rotate(-3deg)', transformOrigin: '92% 50%', offset: .33, easing: 'ease-in-out' },
      { transform: 'scale(1.12,1.1) rotate(3deg)', transformOrigin: '92% 50%', offset: .47, easing: 'ease-in-out' },
      { transform: 'scale(1.18) rotate(-2.5deg)', transformOrigin: '92% 50%', offset: .6, easing: 'ease-in-out' },
      { transform: 'scale(.96) rotate(1deg)', transformOrigin: '92% 50%', offset: .8, easing: 'ease-in-out' },
      { transform: 'none', transformOrigin: '92% 50%' }
    ], { duration: 950 });
    button.animate([
      { boxShadow: '0 0 0 0 rgba(27,122,75,.75)' }, { boxShadow: '0 0 0 30px rgba(27,122,75,0)' }
    ], { duration: 620, delay: 210, easing: 'ease-out' });
    setTimeout(function () {
      if (!button.getClientRects().length || button.classList.contains('todo')) return;
      buzz([18, 40, 30]);
      var r = button.getBoundingClientRect(), y = r.top + r.height / 2;
      [.12, .5, .88].forEach(function (x) { burst(r.left + r.width * x, y, 12); }); // along the whole button
    }, 230);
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

  return { calm: calm, buzz: buzz, pop: pop, burst: burst, burstFrom: burstFrom, fly: fly, roll: roll, pack: pack, ready: ready, hide: hide, arrive: arrive, hop: hop };
})();
