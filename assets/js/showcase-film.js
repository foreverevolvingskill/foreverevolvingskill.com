// THE FILM on showcase.html: plays the 30-second film in its phone frame. Plain script, no libraries, nothing from
// other sites. If the block is not on the page, this file does nothing.
//
// Nothing plays by itself. The film file is asked for only when someone presses the phone; it then plays with
// sound. A second press pauses it. It does not loop: it ends on the logo, then the cover and the button are back.
// Only one thing sounds at a time: starting the film quiets a playing reel, and starting a reel pauses the film.
(function () {
  'use strict';
  var fig = document.querySelector('.sd-film');
  var screen = fig && fig.querySelector('.sd-film-screen');
  if (!screen) return;
  var img = screen.querySelector('img');
  var bar = screen.querySelector('.sd-bar i');
  var src = screen.getAttribute('data-src');
  var video = null;

  function label(on) { screen.setAttribute('aria-label', (on ? 'Pause' : 'Play') + ' the film, 30 seconds' + (on ? '' : ', with sound')); }
  function off() { fig.classList.remove('is-playing', 'is-loading'); label(false); }

  function make() {
    var v = video = document.createElement('video');
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    if (img) v.poster = img.currentSrc || img.src;
    v.addEventListener('playing', function () { fig.classList.remove('is-loading'); fig.classList.add('is-playing', 'is-started'); label(true); });
    v.addEventListener('pause', off);
    v.addEventListener('timeupdate', function () { if (bar && v.duration) bar.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration) + ')'; });
    v.addEventListener('ended', function () {            // back to the cover: the first frame is the cover picture
      off(); fig.classList.remove('is-started'); if (bar) bar.style.transform = 'scaleX(0)'; v.currentTime = 0;
    });
    v.addEventListener('error', off);
    v.src = src;
    screen.insertBefore(v, img ? img.nextSibling : screen.firstChild);
  }

  function play() {
    document.querySelectorAll('video').forEach(function (o) { if (o !== video && !o.paused && !o.muted) o.pause(); });   // a reel that is sounding goes quiet
    fig.classList.add('is-loading');
    video.muted = false;
    var p = video.play();
    if (p && p.catch) p.catch(off);
  }

  screen.addEventListener('click', function () {
    if (!video) make();
    if (video.paused) play(); else video.pause();
  });

  // a reel started with sound (showcase-deep.js): the film steps back
  document.addEventListener('play', function (e) {
    if (video && e.target !== video && e.target.tagName === 'VIDEO' && !e.target.muted && !video.paused) video.pause();
  }, true);
  // scrolled away, or the tab is hidden: the film goes quiet
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting && video && !video.paused) video.pause(); }); }, { threshold: 0.15 }).observe(fig);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && video && !video.paused) video.pause(); });
})();
