// MORE (more.html): plays each ad in its phone frame. Plain script, no libraries, nothing from other sites.
// It is showcase-film.js made to work for several films on one page.
//
// Nothing plays by itself. An ad's file is asked for only when someone presses its phone; it then plays with
// sound. A second press pauses it. It does not loop: at the end the cover and the button are back.
// Only one ad sounds at a time.
(function () {
  'use strict';
  var figs = Array.prototype.slice.call(document.querySelectorAll('.sd-film'));
  var all = [];

  figs.forEach(function (fig) {
    var screen = fig.querySelector('.sd-film-screen');
    if (!screen) return;
    var img = screen.querySelector('img');
    var bar = screen.querySelector('.sd-bar i');
    var src = screen.getAttribute('data-src');
    var name = screen.getAttribute('data-name') || 'the ad';
    var me = { video: null };
    all.push(me);

    function label(on) { screen.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + name + (on ? '' : ', with sound')); }
    function off() { fig.classList.remove('is-playing', 'is-loading'); label(false); }

    function make() {
      var v = me.video = document.createElement('video');
      v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
      v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      if (img) v.poster = img.currentSrc || img.src;
      v.addEventListener('playing', function () { fig.classList.remove('is-loading'); fig.classList.add('is-playing', 'is-started'); label(true); });
      v.addEventListener('pause', off);
      v.addEventListener('timeupdate', function () { if (bar && v.duration) bar.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration) + ')'; });
      v.addEventListener('ended', function () {
        off(); fig.classList.remove('is-started'); if (bar) bar.style.transform = 'scaleX(0)'; v.currentTime = 0;
      });
      v.addEventListener('error', off);
      v.src = src;
      screen.insertBefore(v, img ? img.nextSibling : screen.firstChild);
    }

    function play() {
      all.forEach(function (o) { if (o !== me && o.video && !o.video.paused) o.video.pause(); });   // the other ads go quiet
      fig.classList.add('is-loading');
      me.video.muted = false;
      var p = me.video.play();
      if (p && p.catch) p.catch(off);
    }

    screen.addEventListener('click', function () {
      if (!me.video) make();
      if (me.video.paused) play(); else me.video.pause();
    });

    // scrolled away: this ad goes quiet
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting && me.video && !me.video.paused) me.video.pause(); }); }, { threshold: 0.15 }).observe(fig);
    }
  });

  // the tab is hidden: everything goes quiet
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) all.forEach(function (o) { if (o.video && !o.video.paused) o.video.pause(); });
  });
})();
