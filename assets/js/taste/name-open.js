/* THE NAME OPENS, version "cinematic spread" (25 Dec; the owner picked it in the video chat: "do this one, make it
   very smoooooothh transition"). The reference is lettering\expand-options\fes_spread_A_60fps.mp4 and its source
   howto-video\src\FesSpread.tsx: the numbers below are the same ones.

   The line "Forever Evolving Skill" always stands in its final place in the page. This script only MOVES things
   on top of that layout, so nothing below the line ever shifts:
     0.0 to 0.9 s  big F E S (3.4 times the final size) arrive close together in the middle, out of a soft blur
     0.9 to 3.2 s  the spread: each capital travels to its place and shrinks to its final size
     1.35 s on     each word's other letters glide out from behind their capital through a soft-edged window;
                   the window is never wider than the room up to the next capital, so words cannot collide
     1.6 to 3.4 s  white cools to the line's green; 3.3 to 4.3 s one soft light passes across the line
   Every value runs on "smootherstep", which has no speed and no acceleration at both ends: nothing jolts.
   It runs at the moment main.js shows the words (the class "words-in" on <html>). When it has finished it takes
   all its inline styles away again. If this script is missing or fails, or the visitor asked for less motion,
   the line simply appears where it stands (taste.css, "THE NAME OPENS"). */
(function () {
  "use strict";
  var line = document.querySelector(".fes-open .line");
  if (!line || !window.requestAnimationFrame || !window.matchMedia || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  var root = document.documentElement;
  var BIG = 3.4, END = 4.4;
  var WHITE = [255, 255, 255], CREAM = [255, 247, 227], TEAL = [88, 199, 156];
  function cl(x) { return Math.min(1, Math.max(0, x)); }
  function ss(x) { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function rgb(a, b, k) { return "rgb(" + Math.round(mix(a[0], b[0], k)) + "," + Math.round(mix(a[1], b[1], k)) + "," + Math.round(mix(a[2], b[2], k)) + ")"; }

  var W = [], capStart = [], size = 0, track = 0, lineW = 0, sweep = null, t0 = 0;

  function measure() {
    var words = line.querySelectorAll(":scope > .w");   // only the three words: the walking eye has parts called "w" too
    if (words.length !== 3) return false;
    var cs = getComputedStyle(line);
    size = parseFloat(cs.fontSize) || 14;
    track = parseFloat(cs.letterSpacing) || 0;           // the air after every letter
    W = [];
    for (var i = 0; i < 3; i++) {
      var l = words[i].querySelector(":scope > .l"), r = words[i].querySelector(":scope > .r");
      if (!l || !r || !r.firstElementChild) return false;
      // where the letters' baseline sits inside the capital's box: the capital grows and shrinks around that point
      var probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      l.appendChild(probe);
      var base = probe.offsetTop - l.offsetTop;
      l.removeChild(probe);
      if (!(base > 0)) base = l.offsetHeight * 0.78;
      W.push({ l: l, r: r, inner: r.firstElementChild, x: words[i].offsetLeft, capW: Math.max(1, l.offsetWidth - track),
               restLeft: words[i].offsetLeft + l.offsetWidth, restW: r.offsetWidth, base: base });
    }
    lineW = W[2].restLeft + W[2].restW - track;           // the last letter's own air is not seen
    var centre = (W[0].x + lineW) / 2, gap = size * 0.55, total = gap * 2;
    for (i = 0; i < 3; i++) total += W[i].capW * BIG;
    var x = centre - total / 2;
    capStart = [];
    for (i = 0; i < 3; i++) { capStart.push(x); x += W[i].capW * BIG + gap; }
    return true;
  }

  function draw(t) {
    var arrive = ss(t / 0.9), spread = ss((t - 0.9) / 2.3), cool = ss((t - 1.6) / 1.8);
    var breathe = 1 + 0.012 * Math.sin(t * 2.4) * (1 - spread);
    var scale = mix(BIG, 1, spread) * breathe;
    var glow = mix(0.5, 0.107, cool) * size, glowA = mix(0.95, 0.35, cool) * (1 - ss((t - 3.4) / 0.9));   // the extra glow is gone at the end: the line's own halo stays
    var capColor = rgb(WHITE, TEAL, cool), restColor = rgb(CREAM, TEAL, ss((t - 2.5) / 1.3));
    var capX = [], i;
    for (i = 0; i < 3; i++) capX.push(mix(capStart[i], W[i].x, spread));
    for (i = 0; i < 3; i++) {
      var w = W[i], ls = w.l.style, rs = w.r.style;
      ls.transform = "translate(" + (capX[i] - w.x).toFixed(2) + "px," + ((1 - arrive) * 0.32 * size).toFixed(2) + "px) scale(" + scale.toFixed(4) + ")";
      ls.opacity = arrive.toFixed(3);
      ls.filter = arrive < 1 ? "blur(" + ((1 - arrive) * 6).toFixed(2) + "px)" : "none";
      ls.color = capColor;
      ls.textShadow = "var(--type-halo), 0 0 " + glow.toFixed(1) + "px rgba(88,199,156," + glowA.toFixed(3) + ")";
      var r = ss((t - 1.35 - i * 0.07) / 1.55);            // how far this word's window is open
      if (r <= 0) { rs.opacity = "0"; continue; }
      var left = capX[i] + w.capW * scale + track * mix(2, 1, spread);       // the window hangs on the capital's right edge
      var slide = (1 - r) * size * 1.1;                                       // the letters travel out from under the capital
      var edge = 1 + size * (0.6 + 0.6 * (1 - r)) * (1 - ss((r - 0.86) / 0.14));   // soft edge, gone once the word is open
      var next = i < 2 ? capX[i + 1] - track * 1.5 : 1e9;                     // never past the next capital
      var open = Math.max(0, Math.min(w.restW * r + edge, next - left));
      rs.transform = "translateX(" + (left - w.restLeft).toFixed(2) + "px)";
      w.inner.style.transform = "translateX(" + (-slide).toFixed(2) + "px)";
      var m = "linear-gradient(90deg,#000 " + Math.max(0, open - edge).toFixed(1) + "px,transparent " + open.toFixed(1) + "px)";
      rs.webkitMaskImage = m; rs.maskImage = m;
      rs.opacity = ss(r * 1.6).toFixed(3);
      rs.color = restColor;
    }
    if (sweep) {
      var s = ss((t - 3.3) / 1.0);
      sweep.style.opacity = s > 0 && s < 1 ? "1" : "0";
      sweep.style.transform = "translateX(" + (W[0].x - 5 * size + (lineW - W[0].x + 10 * size) * s).toFixed(1) + "px)";
    }
  }

  function finish() {
    for (var i = 0; i < W.length; i++) {
      W[i].l.style.cssText = ""; W[i].r.style.cssText = ""; W[i].inner.style.cssText = "";
    }
    if (sweep && sweep.parentNode) sweep.parentNode.removeChild(sweep);
    sweep = null;
  }

  function tick(now) {
    var t = (now - t0) / 1000;
    if (t >= END) { finish(); return; }
    try { draw(t); } catch (e) { finish(); return; }
    requestAnimationFrame(tick);
  }

  function start() {
    if (!measure()) return;
    root.classList.add("fes-js");                          // taste.css: the older keyframes stand down
    for (var i = 0; i < 3; i++) {
      W[i].l.style.transformOrigin = "0 " + W[i].base.toFixed(1) + "px";
      W[i].l.style.willChange = "transform, opacity";
      W[i].r.style.willChange = "transform, opacity";
      W[i].inner.style.display = "inline-block";
    }
    sweep = document.createElement("span");
    sweep.className = "fes-sweep";
    line.appendChild(sweep);
    draw(0);                                               // before the first paint: nothing flashes in its final place
    t0 = performance.now();
    requestAnimationFrame(tick);
  }

  // For checking only: "?nameat=1.8" in the address holds the opening still at that second.
  var hold = /[?&]nameat=([0-9.]+)/.exec(location.search);

  function go() {
    try {
      if (hold) { if (measure()) { root.classList.add("fes-js"); for (var i = 0; i < 3; i++) { W[i].l.style.transformOrigin = "0 " + W[i].base.toFixed(1) + "px"; W[i].inner.style.display = "inline-block"; }
        sweep = document.createElement("span"); sweep.className = "fes-sweep"; line.appendChild(sweep); draw(parseFloat(hold[1])); } }
      else start();
    } catch (e) { finish(); }
  }
  if (root.classList.contains("words-in")) { if (hold) go(); return; }   // too late for the live opening: the words stand as they are
  new MutationObserver(function (list, watcher) {
    if (!root.classList.contains("words-in")) return;
    watcher.disconnect();
    go();
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
})();
