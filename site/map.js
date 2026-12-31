/* "Pick on map": the customer slides the map under a fixed pin. Nothing is loaded until they ask for it.
   Map and search are OpenStreetMap's free services. Their rules: keep the credit visible, search only when
   someone presses the button, never as they type, and at most one request a second.
   https://operations.osmfoundation.org/policies/ */
window.BMmap = (function () {
  var TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', PLACES = 'https://nominatim.openstreetmap.org/';
  var LIB = 'vendor/leaflet-1.9.4/leaflet';
  var CLOSE = 16; // how far in the map must be before a pin is precise enough
  var $ = function (id) { return document.getElementById(id); };
  var box = $('mapper'), map = null, loading = null, onPick = null, kept = {}, last = 0;

  function load() {
    if (!loading) loading = new Promise(function (done, failed) {
      var css = document.createElement('link'), js = document.createElement('script');
      css.rel = 'stylesheet'; css.href = LIB + '.css'; document.head.appendChild(css);
      js.src = LIB + '.js'; js.onload = done; js.onerror = function () { loading = null; failed(new Error('map')); };
      document.head.appendChild(js);
    });
    return loading;
  }

  function ask(path) {
    if (kept[path]) return Promise.resolve(kept[path]);
    var wait = Math.max(0, last + 1100 - Date.now()), c = new AbortController();
    last = Date.now() + wait;
    return new Promise(function (go) { setTimeout(go, wait); }).then(function () {
      setTimeout(function () { c.abort(); }, 7000);
      return fetch(PLACES + path + '&format=jsonv2&accept-language=en', { signal: c.signal });
    }).then(function (r) { if (!r.ok) throw new Error('places'); return r.json(); }).then(function (r) { return (kept[path] = r); });
  }
  /* A place, landmark or pincode in India: {lat, lng, exact}, or null. */
  function find(words) {
    return ask('search?countrycodes=in&limit=1&q=' + encodeURIComponent(words)).then(function (r) {
      return r[0] ? { lat: +r[0].lat, lng: +r[0].lon, exact: r[0].place_rank >= 26 } : null;
    });
  }
  /* Area name and pincode at a point. */
  function describe(p) {
    return ask('reverse?zoom=18&addressdetails=1&lat=' + p.lat + '&lon=' + p.lng).then(function (r) {
      var a = r.address || {}, pin = String(a.postcode || '').replace(/\s/g, '');
      return {
        ok: true, pincode: /^[1-9]\d{5}$/.test(pin) ? pin : '',
        area: [a.neighbourhood || a.suburb || a.village || '', a.city || a.town || a.county || ''].filter(Boolean).join(', ')
      };
    });
  }

  function say(text) { $('map-msg').textContent = text; }
  function hint() {
    var near = map.getZoom() >= CLOSE;
    $('map-ok').textContent = near ? 'Deliver here' : 'Zoom in';
    say(near ? 'Move the map until the pin is on your building.' : 'Zoom in to your building.');
  }
  function go(p, zoom) { map.setView([p.lat, p.lng], zoom, { animate: false }); hint(); }

  function open(start, zoom, words, picked) {
    onPick = picked;
    return load().then(function () {
      if (!box.open) box.showModal();
      if (!map) {
        map = L.map('map', { zoomControl: false, minZoom: 4, maxZoom: 19, maxBounds: [[6, 68], [38, 98]] });
        L.control.zoom({ position: 'topright' }).addTo(map);
        map.attributionControl.setPrefix(false);
        L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' })
          .on('tileerror', function () { say('Some of the map did not load. Check your connection.'); }).addTo(map);
        map.on('movestart', function () { box.classList.add('moving'); });
        map.on('moveend', function () { box.classList.remove('moving'); hint(); });
      }
      map.invalidateSize({ animate: false });
      go(start, zoom);
      $('map-ok').focus({ preventScroll: true });
      if (words) find(words).then(function (p) { if (p && box.open) go(p, 15); }, function () {});
    });
  }
  function close() { if (box.open) box.close(); }

  $('map-search').addEventListener('submit', function (e) {
    e.preventDefault();
    var words = $('map-words').value.trim();
    if (!words) return $('map-words').focus();
    $('map-words').blur(); say('Looking…');
    find(words).then(function (p) {
      if (p) go(p, p.exact ? 17 : 15); else say("We couldn't find that. Try a nearby landmark, area or pincode.");
    }, function () { say('Search is not working right now. You can still move the map.'); });
  });
  $('map-me').addEventListener('click', function () {
    if (!navigator.geolocation) return say("This browser can't share your location.");
    say('Finding you…');
    navigator.geolocation.getCurrentPosition(function (g) { go({ lat: g.coords.latitude, lng: g.coords.longitude }, g.coords.accuracy > 500 ? 14 : 18); },
      function () { say("We couldn't find you. Search or move the map instead."); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
  $('map-ok').addEventListener('click', function () {
    if (map.getZoom() < CLOSE) return map.setZoom(Math.min(CLOSE, map.getZoom() + 3));
    var c = map.getCenter();
    close();
    onPick({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), area: '', pincode: '' });
  });
  $('map-close').addEventListener('click', close);
  addEventListener('popstate', close);

  return { open: open, describe: describe };
})();
