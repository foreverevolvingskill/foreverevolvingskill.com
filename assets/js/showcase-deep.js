// THE DEEPER SHOWCASE: builds the gallery from the list in reels-list.js. Plain script, no libraries, no outside requests.
//
// What a phone on mobile data pays for: the page, two fonts and one small cover picture per reel that comes near
// the screen (the covers are lazy). NO full video is fetched until someone presses play on that reel, and then only
// that one. Sound starts only from a press.
// ONE exception, so that the first screen moves: a reel whose block in the list has a "preview" (a small silent copy,
// a few hundred KB) plays that copy, without sound, while it is on screen. Only the first reel has one. It is skipped
// when the visitor asks for less motion or has data saving on.
(function () {
  'use strict';
  var data = window.FES_SHOWCASE;
  var grid = document.getElementById('sd-grid');
  var filters = document.getElementById('sd-filters');
  var count = document.getElementById('sd-count');
  if (!grid || !filters) return;
  if (!data || !Array.isArray(data.reels) || !data.reels.length) {
    var none = document.createElement('p'); none.className = 'sd-empty';
    none.textContent = 'The reels could not be loaded. Please reload the page.';
    grid.parentNode.insertBefore(none, grid); return;
  }

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var useLabel = {}; (data.uses || []).forEach(function (u) { useLabel[u.key] = u.label; });
  var next = data.nextVersion || {};      // reels-list.js, "THE NEXT VERSION"
  var cards = [];          // { reel, el, ed, video, screen, bar }
  var playing = null;      // the one card whose reel is playing
  var conn = navigator.connection || {};
  var saver = calm || conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || '');   // no silent preview then

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function editions(reel) { return ['free', 'premium'].filter(function (k) { return reel[k] && reel[k].video; }); }
  function edName(k) { return k === 'premium' ? 'Premium' : 'Free'; }

  // ---------- one card ----------
  function build(reel) {
    var eds = editions(reel); if (!eds.length) return null;
    var c = { reel: reel, ed: eds.indexOf('premium') >= 0 ? 'premium' : eds[0], video: null };   // a pair opens on premium: the stronger of the two
    var card = c.el = el('article', 'sd-card'); card.id = reel.id; card.dataset.use = reel.use || '';

    var head = el('div', 'sd-head');
    head.appendChild(el('span', 'sd-use', useLabel[reel.use] || reel.use || ''));
    var name = el('h2', 'sd-name', reel.name); name.id = 'n-' + reel.id; head.appendChild(name);
    card.appendChild(head); card.setAttribute('aria-labelledby', name.id);

    var said = el('p', 'sd-said'); said.appendChild(el('b', null, 'The sentence')); said.appendChild(document.createTextNode('\u201C' + reel.said + '\u201D'));
    card.appendChild(said);

    var phone = el('div', 'sd-phone');
    var screen = c.screen = el('button', 'sd-screen'); screen.type = 'button';
    var img = c.img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = 540; img.height = 960;
    screen.appendChild(img);
    var play = el('span', 'sd-play'); play.appendChild(el('span', 'sd-tri')); play.setAttribute('aria-hidden', 'true'); screen.appendChild(play);
    c.secs = el('span', 'sd-secs'); screen.appendChild(c.secs);
    var tap = el('span', 'sd-tap', 'Tap for sound'); tap.setAttribute('aria-hidden', 'true'); screen.appendChild(tap);
    var bar = el('span', 'sd-bar'); c.bar = document.createElement('i'); bar.appendChild(c.bar); screen.appendChild(bar);
    phone.appendChild(screen); card.appendChild(phone);

    var under = el('div', 'sd-under');
    if (eds.length > 1) {
      var sw = el('div', 'sd-switch'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Edition of the ' + reel.name + ' reel');
      c.buttons = eds.map(function (k) {
        var b = el('button', null, edName(k)); b.type = 'button'; b.dataset.ed = k;
        b.addEventListener('click', function () { setEdition(c, k, true); });
        sw.appendChild(b); return b;
      });
      under.appendChild(sw);
    } else {
      var one = el('span', 'sd-one', edName(eds[0]) + ' edition'); one.dataset.ed = eds[0]; under.appendChild(one);
    }
    c.note = el('p', 'sd-note'); under.appendChild(c.note);
    if (reel.credit) under.appendChild(el('p', 'sd-note', reel.credit));
    card.appendChild(under);

    screen.addEventListener('click', function () { toggle(c); });
    setEdition(c, c.ed, false);
    return c;
  }

  // what stands under the reel: only what is true for the edition on show
  function noteFor(c) {
    var e = c.reel[c.ed], parts = [];
    // a pair is the same IDEA twice, not the same sentence only: what premium was also given is said under both versions
    var also = c.reel.premium && c.reel.premium.also;
    if (also) parts.push((c.buttons ? 'Same idea. ' : '') + 'Premium also got ' + also + '.');
    if (e.next && next.line) parts.push(next.line);
    if (e.made) parts.push(e.made);
    if (c.reel.sample) parts.push(c.reel.sample === true ? 'A sample business.' : String(c.reel.sample));
    return parts.join(' ');
  }

  function setEdition(c, k, byPress) {
    var was = c.ed; c.ed = k; var e = c.reel[k];
    c.el.dataset.ed = k;
    if (c.buttons) c.buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.ed === k ? 'true' : 'false'); });
    c.img.src = e.poster || '';
    c.secs.textContent = e.seconds ? e.seconds + ' s' : '';
    c.note.textContent = noteFor(c);
    label(c);
    if (!c.video) {                         // not played yet: the silent preview follows the edition on show
      if (c.pre) { if (e.preview) startPreview(c); else stopPreview(c); }
      else if (byPress && e.preview && c.seen) startPreview(c);
      return;
    }
    if (byPress && was !== k) {            // the other version of the same idea: play it from the start, with sound
      c.video.pause(); c.bar.style.transform = 'scaleX(0)';
      c.video.poster = e.poster || ''; c.video.src = e.video; start(c);
    }
  }

  function label(c) {
    var on = c.el.classList.contains('is-playing');
    c.screen.setAttribute('aria-label', (on ? 'Pause' : 'Play') + ' the ' + c.reel.name + ' reel, ' + edName(c.ed).toLowerCase() + ' edition' + (on ? '' : ', with sound'));
  }

  // ---------- the silent preview (only where the list gives one) ----------
  function startPreview(c) {
    var src = c.reel[c.ed].preview;
    if (saver || c.video || !src) return;
    if (!c.pre) {
      var v = c.pre = document.createElement('video'); v.className = 'sd-pre';
      v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.loop = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.preload = 'auto'; v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.addEventListener('playing', function () { if (c.pre === v) c.el.classList.add('is-preview'); });
      c.screen.insertBefore(v, c.img.nextSibling);
    }
    if (c.pre.getAttribute('src') !== src) { c.el.classList.remove('is-preview'); c.pre.poster = c.reel[c.ed].poster || ''; c.pre.setAttribute('src', src); }
    c.pre.muted = true;
    var p = c.pre.play(); if (p && p.catch) p.catch(function () {});
  }
  function stopPreview(c, forGood) {
    if (!c.pre) return;
    c.pre.pause(); c.el.classList.remove('is-preview');
    if (forGood) { c.pre.removeAttribute('src'); c.pre.load(); c.pre.parentNode.removeChild(c.pre); c.pre = null; }
  }

  // ---------- playing ----------
  function start(c) {
    if (playing && playing !== c) stop(playing);
    playing = c; c.el.classList.add('is-loading');
    c.video.muted = false; c.video.currentTime = 0;
    var p = c.video.play();
    if (p && p.catch) p.catch(function () { c.el.classList.remove('is-loading', 'is-playing'); label(c); });
  }
  function stop(c) {
    if (c.video) c.video.pause();
    c.el.classList.remove('is-playing', 'is-loading'); label(c);
    if (playing === c) playing = null;
  }
  function toggle(c) {
    if (!c.video) {                        // first press on this reel: only now is its video asked for
      stopPreview(c, true);
      var v = c.video = document.createElement('video');
      v.playsInline = true; v.setAttribute('playsinline', ''); v.loop = true; v.preload = 'auto';
      v.poster = c.reel[c.ed].poster || ''; v.src = c.reel[c.ed].video;
      v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.addEventListener('playing', function () { c.el.classList.remove('is-loading'); c.el.classList.add('is-playing', 'is-started'); label(c); });
      v.addEventListener('pause', function () { c.el.classList.remove('is-playing', 'is-loading'); label(c); });
      v.addEventListener('timeupdate', function () { if (v.duration) c.bar.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration) + ')'; });
      v.addEventListener('error', function () { c.el.classList.remove('is-loading', 'is-playing'); c.note.textContent = 'This reel could not be loaded.'; });
      c.screen.insertBefore(v, c.img.nextSibling);
      start(c); return;
    }
    if (c.video.paused) { if (playing && playing !== c) stop(playing); playing = c; c.el.classList.add('is-loading'); c.video.muted = false; c.video.play().catch(function () { stop(c); }); }
    else stop(c);
  }
  // a reel that is scrolled out of view goes quiet; a silent preview runs only while its reel is on screen
  var away = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var c = cards.filter(function (x) { return x.el === e.target; })[0]; if (!c) return;
      c.seen = e.isIntersecting;
      if (!e.isIntersecting) { if (playing === c) stop(c); stopPreview(c); }
      else if (!c.video) startPreview(c);
    });
  }, { threshold: 0.15 }) : null;
  document.addEventListener('visibilitychange', function () { if (document.hidden && playing) stop(playing); });

  // ---------- the cards and the filters ----------
  data.reels.forEach(function (r) { if (r.needsNext && next.hideNeedsNext) return; var c = build(r); if (c) { cards.push(c); grid.appendChild(c.el); if (away) away.observe(c.el); } });

  var keys = (data.uses || []).map(function (u) { return u.key; }).filter(function (k) { return cards.some(function (c) { return c.reel.use === k; }); });
  var buttons = [];
  function addFilter(key, text, n) {
    var b = el('button', 'sd-filter'); b.type = 'button'; b.dataset.use = key; b.setAttribute('aria-pressed', key === 'all' ? 'true' : 'false');
    b.appendChild(document.createTextNode(text)); b.appendChild(el('small', null, String(n)));
    b.addEventListener('click', function () { show(key); });
    filters.appendChild(b); buttons.push(b);
  }
  if (keys.length > 1) {
    addFilter('all', 'All', cards.length);
    keys.forEach(function (k) { addFilter(k, useLabel[k] || k, cards.filter(function (c) { return c.reel.use === k; }).length); });
  }
  var pairs = cards.filter(function (c) { return c.buttons; }).length;
  function tell(n) {
    var t = n + (n === 1 ? ' reel' : ' reels') + '. Tap one to play it with sound.';
    if (pairs) t += ' ' + pairs + (pairs === 1 ? ' idea comes' : ' ideas come') + ' as free and as premium: use the switch.';
    count.textContent = t;
  }
  function show(key) {
    var n = 0;
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.use === key ? 'true' : 'false'); });
    cards.forEach(function (c) {
      var on = key === 'all' || c.reel.use === key;
      if (!on && playing === c) stop(c);
      if (!on) stopPreview(c);
      c.el.hidden = !on;
      c.el.classList.remove('sd-in');
      if (on) { n += 1; if (!calm) { void c.el.offsetWidth; c.el.classList.add('sd-in'); } }
    });
    pairs = cards.filter(function (c) { return c.buttons && !c.el.hidden; }).length;
    tell(n);
  }
  tell(cards.length);

  // ---------- a link straight to one reel: index.html#flowers ----------
  function jump() {
    var id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
    var c = cards.filter(function (x) { return x.reel.id === id; })[0]; if (!c) return;
    if (c.el.hidden) show('all');
    c.el.classList.remove('is-linked'); void c.el.offsetWidth; c.el.classList.add('is-linked');
    c.el.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }
  window.addEventListener('hashchange', jump);
  if (location.hash) setTimeout(jump, 60);
})();
