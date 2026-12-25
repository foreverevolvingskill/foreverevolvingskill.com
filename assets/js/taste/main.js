// taste.html (the second candidate; started as a copy of the 3D page infinity.html): everything on the page that is not the 3D itself,
// and the decision of what to show:
//   live 3D            WebGL works and motion is welcome
//   one still frame    WebGL works, the visitor asked for less motion (or the address has ?still)
//   a still picture    no WebGL (or the address has ?webgl=0)
// The page is complete without any of it. The 3D library is fetched only after the page has painted
// (the files are preloaded by <link rel="modulepreload"> in taste.html, so they are ready by then).
// The countdown is countdown.js, a separate deferred script.
// THE STILL PICTURE of the loop (taste.css, .first-stage::before) stands on the first screen only where no flight
// can play: no WebGL, less motion asked for, ?still (class no-flight, set below), no JavaScript, this file never
// arriving, or a 3D that is still not there INTRO.giveUp ms after the page opened (a slow connection: class
// no-flight again, until the 3D is live). Where a flight can play, the first screen is the sky until the 3D flies in.
//
// THE OPENING. The words of the first screen are in the HTML from the start, hidden by the class intro-hold on
// <html> (taste.css). The scene flies in from the star field and lands; then this file takes the class away
// and the words rise in (class intro-in), and the countdown digits roll. The words never wait long:
//   no flight wanted (less motion, no WebGL, a page opened further down or in a background tab)  -> at once
//   the 3D is not ready to fly INTRO.latest ms after the page opened (a slow start): then, and the flight plays behind them
//   the flight is still under way just before INTRO.safety: then (the camera has arrived by that time)
//   this file never arrived: the CSS shows them by itself after --intro-safety (3 s in taste.css)
// A first visit builds the 3D from nothing (0.75 to 1.75 s measured), so INTRO.latest leaves room for that: with
// less room the words came before the flight on every first visit. This file moves --intro-safety to INTRO.safety.
// While the words wait they cannot be pressed: a press that skips the flight never follows a link it cannot see.
// Hooks, all of them:  <html class="intro-hold">,  [data-intro] on the block whose children rise,
//   classes this file and the engine set on <html>: intro-in (for 1.4 s at the landing), intro-fly (only while the
//   flight plays), vision-in (stays on for good);  CSS: --intro-rise, --intro-safety.
// THE EYE (the block .vision above the loop: the letters F E S and the eye). In the opening it appears when the
// camera is home (the scene says so: E.onCue("eye")), a little before the loop lands; at the landing the eye lights
// up and a light crosses F E S, and INTRO.wordsAfter ms later the words rise. After that, every press on the loop
// lights the eye again as the wave passes the crossing. See "the eye" below.

import { applyPalette, readPalette } from "./palette.js";

const root = document.documentElement;
applyPalette(root);
const params = new URLSearchParams(location.search);
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
let canvas = document.getElementById("space");

// PREVIEW: on this computer (or with ?preview=1 in the address) the frame time can be read while testing; see the last line.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
const PREVIEW = params.has("preview") ? params.get("preview") !== "0" : LOCAL;

// This page shows one scene only: the infinity loop (scene 1). The switcher of infinity.html is not on this copy.
const sceneId = 1;
let engine = null, booting = null;

function setMode(mode) {
  root.classList.remove("mode-live", "mode-still", "mode-still-gl", "mode-still-img");
  if (mode === "live") root.classList.add("mode-live");
  else root.classList.add("mode-still", mode === "gl" ? "mode-still-gl" : "mode-still-img");
}

// Only asks whether the browser knows WebGL 2 at all. The context itself is made once, by the engine; if that
// fails, boot() below falls back to the still picture (making a second context here just to ask is slow).
function hasWebGL() { return "WebGL2RenderingContext" in window; }

/* ---------- the opening: when the words of the first screen appear ---------- */
// INTRO (tune here; the flight itself is tuned in scene-infinity.js, INTRO).
const INTRO = {
  latest: 2800,     // ms after the page opened: if the 3D is not ready to fly by then, the words appear now
                    // (a first visit builds the 3D in 0.75 to 1.75 s and flies from about 1.8 to 2.7 s; at 1600 the words always came first)
  giveUp: 5000,     // ms after the page opened: a 3D that arrives later than this comes in quietly, without a flight
  safety: 5100,     // ms: the words are there by this time whatever the flight does. Keep it above latest + 0.5 s + the
                    // flight's length (1.6 s, INTRO.total in scene-infinity.js; 2.8 + 0.5 + 1.6 = 4.9 s): while the scene is
                    // being built nothing else runs, so a flight can begin up to about half a second after latest, and it
                    // should still land first (at 4800, with the older 1.75 s flight, the words came 70 to 100 ms before the
                    // landing in 2 of 8 first visits measured). The very latest landing (4.9 s) has its words 10 ms early:
                    // the timer below fires at safety - 60 ms = 5.04 s, the landing's own words would come at 5.05 s.
                    // taste.css sets --intro-safety to 3 s for a page whose main.js never arrives; this file moves it here.
  settle: [700, 1150, 1600, 2050],  // ms after the words appear: days, hours, minutes, seconds stop rolling (as SETTLE in countdown.js)
  wordsAfter: 150   // ms from the landing (the eye lights up, the light starts across F E S) to the words rising. The flight
                    // is 1.6 s on this page (scene-infinity.js, INTRO.total), so the words come 1.75 s after the first 3D frame, as before the eye
};
const counting = document.getElementById("count");
// countdown.js never arrived (it sets LAUNCH, and it runs before this file): a row of dashes that never counts is
// not shown. The launch date under it and the buttons stay (taste.css, .no-count).
if (typeof window.LAUNCH !== "number") root.classList.add("no-count");
const HAD_HOLD = root.classList.contains("intro-hold");      // a page without the hook simply has no opening
let wordsShown = !HAD_HOLD, touched = false;

// While the words wait they are invisible but still in their place, links and all. A press or a tap that skips the
// flight must not also follow a link it lands on (the first one is "Pre-order · $1"; once the checkout address is set it goes to the checkout).
// So a click inside the block does nothing while the words wait, during the press that brought them in, and for a
// moment after they start to rise (0.4 s, the rise itself). The next press works as usual.
let heldUntil = HAD_HOLD ? Infinity : 0, pressedHidden = false;
const introBlock = document.querySelector("[data-intro]");
if (HAD_HOLD && introBlock) {
  introBlock.addEventListener("pointerdown", () => { pressedHidden = performance.now() < heldUntil; }, { capture: true, passive: true });
  introBlock.addEventListener("click", e => { if (pressedHidden || performance.now() < heldUntil) e.preventDefault(); pressedHidden = false; }, true);
  // a press that began on the hidden words and ended somewhere else leaves nothing behind
  for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, () => { if (pressedHidden) setTimeout(() => { pressedHidden = false; }, 700); }, { passive: true });
}

// The words rise in. animated: with the 0.4 s rise (not when the CSS safety has already shown them).
function showWords(animated) {
  if (wordsShown) return;
  wordsShown = true;
  root.classList.add("words-in");     // the name under the loop opens from F E S into its three words (taste.css, "THE NAME OPENS")
  // has the CSS safety started to show them itself? Then they are simply left there: no second rise.
  const first = document.querySelector("[data-intro] > *");
  const seen = !first || +getComputedStyle(first).opacity > 0.05;
  heldUntil = seen ? 0 : performance.now() + 400;      // their links can be pressed once they can be seen
  root.classList.remove("intro-hold");
  if (animated && !seen && !lessMotion.matches) {
    root.classList.add("intro-in");
    // After the last child has risen the class goes: no trace is left.
    // KNOWN, and left as it is (tried on 23 Dec): the browser only counts the words as painted when this class goes,
    // so the speed figure search engines use (largest contentful paint) is reported 1.3 to 1.5 s later than the
    // headline really appears. Leaving the class on fixes the figure but keeps the words on layers of their own,
    // where a computer screen draws them a touch bolder; leaving it on the headline alone moves the late report to
    // the sentence under it. Visitors see no difference either way. See NOTES.md, "Optimizing pass, 23 Dec".
    setTimeout(() => root.classList.remove("intro-in"), 1400);
  }
  wakeReel();
  rollDigits();
}

// The sample reel is below the first screen. It is not fetched while the opening plays (preload="none" in taste.html);
// once the words are there the browser may fetch its beginning, so it is ready when the visitor scrolls to it.
function wakeReel() {
  const v = document.getElementById("reel");
  if (v && v.preload === "none") v.preload = "metadata";
}

// The digits roll like a meter and settle one unit after another, exactly as countdown.js does when the page
// opens. That roll is over (or nearly) by the time the words appear, so it is played again here, from the same
// launch moment (LAUNCH, set in countdown.js; that file is not changed). Every frame this writes what it wants
// shown, so the one-second tick of countdown.js never shows through while a unit still spins.
function rollDigits() {
  const launch = window.LAUNCH, els = ["cd-d", "cd-h", "cd-m", "cd-s"].map(id => document.getElementById(id));
  if (typeof launch !== "number" || !counting || counting.hidden || lessMotion.matches || els.some(e => !e)) return;
  if (performance.now() < 500 || launch - Date.now() <= 0) return;      // countdown.js is still rolling them itself
  const two = n => (n < 10 ? "0" + n : "" + n), t0 = performance.now(), spun = ["", "", "", ""];
  let next = 0;
  (function roll() {
    const passed = performance.now() - t0, sec = Math.floor((launch - Date.now()) / 1000);
    if (sec <= 0 || passed >= INTRO.settle[3] || counting.hidden) return;       // countdown.js carries on from here
    const real = ["" + Math.floor(sec / 86400), two(Math.floor(sec % 86400 / 3600)), two(Math.floor(sec % 3600 / 60)), two(sec % 60)];
    const fresh = passed >= next;
    if (fresh) next = passed + 34 + Math.floor(passed / 26);                    // fast at first, slower as each unit is about to land
    for (let i = 0; i < 4; i++) {
      let want = real[i];
      if (passed < INTRO.settle[i]) {
        if (fresh || spun[i].length !== want.length) { spun[i] = ""; for (let k = 0; k < want.length; k++) spun[i] += Math.floor(Math.random() * 10); }
        want = spun[i];
      }
      if (els[i].textContent !== want) els[i].textContent = want;
    }
    requestAnimationFrame(roll);
  })();
}

// Can a flight play? Not with less motion asked for, in a background tab, on a page opened further down
// (scrolled, or by a link to one of its sections), or once the visitor has started to use the page.
const deep = () => window.scrollY > 40 || (location.hash.length > 1 && !!document.getElementById(location.hash.slice(1)));
const flightPossible = () => HAD_HOLD && !lessMotion.matches && !params.has("still") && !document.hidden && !deep() && !touched;
// Asked when the 3D is ready: yes while the words still wait, and for a short while after (they are up, the flight plays behind them).
const flightNow = () => flightPossible() && (!wordsShown || performance.now() < INTRO.giveUp);
// One still frame is on its way (less motion asked for, or ?still): until the 3D has drawn it, the still picture of
// the loop stands in its place, dimmed (taste.css). With less motion the CSS knows that by itself; ?still it cannot see.
if (lessMotion.matches || params.has("still")) root.classList.add("no-flight");
// A slow connection: the 3D files are still on their way at INTRO.giveUp. No flight plays after that, so the still
// picture stands in the place of the loop (dimmed, as above) until the 3D is live; taste.css takes it away then.
if (HAD_HOLD) setTimeout(() => {
  if (!root.classList.contains("mode-live") && !root.classList.contains("mode-still")) root.classList.add("no-flight");
}, Math.max(0, INTRO.giveUp - performance.now()));
if (HAD_HOLD) {
  if (!flightPossible() || params.get("webgl") === "0") showWords(true);
  else {
    // The CSS safety (3 s in taste.css, for a page where this file never arrives) moves to INTRO.safety: a first visit
    // lands at about 3.4 to 4.9 s. Not if this file itself came late: then the words come at once (the next line), and
    // moving the safety after it has begun to show them would hide them again.
    if (performance.now() < INTRO.latest) root.style.setProperty("--intro-safety", (INTRO.safety / 1000) + "s");
    // the latest moment for the words, unless the flight is on its way by then
    setTimeout(() => { if (!(engine && engine.introOn)) showWords(true); }, Math.max(0, INTRO.latest - performance.now()));
    // a flight that started late is still under way at the safety time: the words rise now, a moment before the CSS would show them
    setTimeout(() => showWords(true), Math.max(0, INTRO.safety - 60 - performance.now()));
    // a visitor who already scrolls or presses is not made to wait
    const act = () => { touched = true; if (!(engine && engine.introOn)) showWords(true); };
    for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(ev, act, { once: true, passive: true });
    window.addEventListener("scroll", () => { if (window.scrollY > 24) act(); }, { passive: true });
    document.addEventListener("visibilitychange", () => { if (document.hidden) showWords(false); });
  }
}

// marks on the browser's own timeline (DevTools, Performance): when the 3D started, was built, went live, landed
const mark = name => { try { performance.mark(name); } catch (e) { /* no matter */ } };

/* ---------- the eye: it appears in the opening, and lights up when a wave passes ---------- */
// EYE (tune here). All of it is skipped with less motion asked for: the eye, F E S and the words simply stand there.
const EYE = {
  flare: 1100,      // ms the core stays lit (it comes up in the first fifth, then fades)
  sweepAfter: 130,  // ms from the eye lighting up to the light starting across F E S
  sweep: 620        // ms the light takes to cross F E S
};
const eyeHot = document.querySelector(".eye-hot"), fesHot = document.querySelector(".fes-hot"), sweepEl = document.querySelector(".vision-eye .sweep"), sweepIn = document.querySelector(".vision-eye .sweep > svg");
// The eye and the letters appear (the opening only, and only while the words still wait: an eye that already
// stands there is not drawn a second time).
function showVision() {
  if (wordsShown || lessMotion.matches) return;
  root.classList.add("vision-in");
}
// The eye lights up for a moment (brighter glow, the core flares) and one light crosses F E S.
function flare() {
  if (lessMotion.matches || !eyeHot || !eyeHot.animate) return;
  eyeHot.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.8, offset: 0.45 }, { opacity: 0 }], { duration: EYE.flare, easing: "ease-out" });
  // a glow behind the letters, and the light that crosses them
  if (fesHot) fesHot.animate([{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: EYE.sweep + 160, delay: EYE.sweepAfter });
  if (sweepEl && sweepIn) {
    // the window is 16% as wide as the mark (taste.css) and travels across the letters, from 22% to 72% of the
    // mark's width (137.5% to 450% of its own); the white letters inside travel back by the same distance
    const o = { duration: EYE.sweep, delay: EYE.sweepAfter, easing: "cubic-bezier(0.4, 0, 0.2, 1)" };
    sweepEl.animate([{ opacity: 1, transform: "translateX(137.5%)" }, { opacity: 1, transform: "translateX(450%)" }], o);
    sweepIn.animate([{ transform: "translateX(-22%)" }, { transform: "translateX(-72%)" }], o);
  }
}

async function boot() {
  if (params.get("webgl") === "0") { setMode("img"); showWords(true); return; }
  if (!hasWebGL()) { setMode("img"); showWords(true); return; }
  try {
    mark("fes-boot");
    const { Engine } = await import("./engine.js");
    engine = new Engine(canvas, readPalette(), { still: lessMotion.matches || params.has("still") });
    mark("fes-engine");
    engine.onLost = lost;
    // the opening has landed (or was skipped): the eye lights up, the light crosses F E S, then the words
    engine.onLand = () => { mark("fes-landed"); const waiting = !wordsShown; flare(); if (waiting) setTimeout(() => showWords(true), INTRO.wordsAfter); };
    engine.onCue = name => { if (name === "eye") showVision(); };
    // a press on the loop: when that light has gone all the way round, the core of the eye glows (not for the
    // opening's own whip). The owner, 25 Dec: "when the infinity loop finished the eye core should glow". The eye
    // no longer closes, and it no longer lights up early in the lap.
    engine.onPulse = (seconds, opening) => { if (!opening) setTimeout(flare, seconds * 1000); };
    engine.quiet = reelPlaying;
    engine.onStillResize = redrawStill;              // the still frame after a change of size: drawn once more (see SAFARI below)
    if (performance.now() > INTRO.latest) showWords(true);      // a slow start: the words first, the flight behind them
    await engine.setScene(sceneId, { intro: flightNow() });
    setMode(engine.still ? "gl" : "live");
    redrawStill();
    mark("fes-live");
    if (!engine.introOn) showWords(true);           // no flight (a scene without one, a still, a late 3D): the words at once
  } catch (e) {
    if (engine) engine.dispose();
    engine = null; setMode("img"); showWords(true);
  }
}

// SAFARI. The one still frame (less motion asked for, or ?still) is drawn while the canvas is not on screen yet. In
// Safari's engine, version 18 (tested 24 Dec 2026, a 1440 x 900 window), that picture was then sometimes never shown:
// the place of the loop stayed black, in 6 of 20 visits for good (0 of 16 with this in place). So the same frame is
// drawn again once the canvas is on screen, and again when the visitor comes back to the tab (a phone may throw the
// picture away meanwhile). Where the first picture was already there nothing changes: it is the same frame, to the
// pixel (checked in Chrome, Firefox and Safari's engine). Versions 16, 17 and 27 of that engine did not lose it.
// The same happens, every time, when the window changes size while the still frame stands (a Mac window dragged
// wider, a phone turned on its side: 6 of 6 black in that engine before, 0 of 6 now): the engine says so
// (E.onStillResize, set in boot) and the frame is drawn again in the same way. However often this is asked for in
// a row, only the last asking draws: one frame two pictures later, one after 0.4 s.
let stillFrame = 0, stillTimer = 0;
function redrawStill() {
  const e = engine;
  if (!e || !e.still) return;
  const again = () => { if (engine === e && e.still && !e.lost) e.renderOnce(); };
  cancelAnimationFrame(stillFrame); clearTimeout(stillTimer);
  stillFrame = requestAnimationFrame(() => { stillFrame = requestAnimationFrame(again); });
  stillTimer = setTimeout(again, 400);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) redrawStill(); });
window.addEventListener("pageshow", e => { if (e.persisted) redrawStill(); });

// The graphics context was lost: show the picture, and free the old engine now, while its context is gone
// (freed after the return, it would try to delete objects the new context never had).
function lost() {
  setMode("img"); showWords(true);
  const dead = engine; engine = null;
  canvas.addEventListener("webglcontextrestored", restore, { once: true });
  if (dead) dead.dispose();
}
// It came back: start again on a fresh canvas.
function restore() {
  const fresh = canvas.cloneNode(false);
  canvas.replaceWith(fresh); canvas = fresh;
  booting = boot();
}

/* ---------- buy links ----------
   Nothing to do here. countdown.js gives each link its address, or marks it closed and writes "Opens soon" into it;
   taste.css shows a link with an address as a button and a closed one as one plain line in its card. So the buttons
   work even if this file does not load. */

/* ---------- content fades in, once, as it comes on screen ---------- */
(function reveal() {
  const els = document.querySelectorAll(".rise");
  if (!els.length || !("IntersectionObserver" in window) || lessMotion.matches) return;
  root.classList.add("js");
  const watch = o => new IntersectionObserver((entries, seen) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add("in"); seen.unobserve(en.target); }
  }, o);
  // the reel's phone is very tall: it starts to rise just before its top edge enters the screen
  // anything that touches the screen shows itself: nothing can be jumped over by a link to a section further down
  const seen = watch({ rootMargin: "0px", threshold: 0 }), early = watch({ rootMargin: "0px 0px 6% 0px", threshold: 0 });
  for (const el of els) (el.tagName === "FIGURE" ? early : seen).observe(el);
})();

/* ---------- the reel: plays while it is on screen, one quiet button to pause it ---------- */
let reelPlaying = false;
(function reel() {
  const v = document.getElementById("reel"), btn = document.querySelector(".reel-toggle");
  if (!v) return;
  // taste.html gives the video the browser's own controls, so the reel can be played if this file never arrives.
  // It did arrive: the one quiet button below takes their place.
  if (btn) v.controls = false;
  v.muted = true;
  let userPaused = false;
  const sync = () => {
    reelPlaying = !v.paused && !v.ended;
    if (engine) engine.quiet = reelPlaying;          // while it plays and nothing moves, the 3D rests
    if (btn) {
      btn.setAttribute("aria-label", reelPlaying ? "Pause the reel" : "Play the reel");
      btn.classList.toggle("is-paused", !reelPlaying);
    }
  };
  v.addEventListener("play", sync); v.addEventListener("pause", sync); v.addEventListener("ended", sync);
  if (btn) {
    btn.hidden = false;
    btn.addEventListener("click", () => {
      if (v.paused) { userPaused = false; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      else { userPaused = true; v.pause(); }
    });
  }
  // Sound: the reel starts silent. A tap on the phone (not on the pause button) turns the sound on and starts the
  // reel from the beginning; another tap turns it off. Only one video on the page has sound at a time: the
  // showcase tiles go quiet when this one speaks (and showcase.js quiets this one when a tile is tapped).
  const phone = document.getElementById("phone"), snd = document.querySelector(".reel-sound");
  const setSound = on => {
    v.muted = !on;
    if (snd) { snd.textContent = on ? "Sound on. Tap to mute" : "Tap for sound"; snd.setAttribute("aria-pressed", String(on)); }
    if (phone) phone.classList.toggle("sound-on", on);
  };
  if (phone && snd) {
    snd.hidden = false;
    phone.addEventListener("click", e => {
      if (e.target.closest(".reel-toggle")) return;
      const on = v.muted;
      if (on) {
        document.querySelectorAll(".fes-show video").forEach(o => { o.muted = true; const tile = o.closest(".fs-tile"); if (tile) tile.classList.remove("on"); });
        userPaused = false;
        try { v.currentTime = 0; } catch (err) {}
        setSound(true);
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else setSound(false);
    });
    v.addEventListener("volumechange", () => { if (v.muted && phone.classList.contains("sound-on")) setSound(false); });
  }
  sync();
  if (!("IntersectionObserver" in window)) return;
  new IntersectionObserver(en => {
    if (en[0].isIntersecting && !lessMotion.matches && !userPaused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    else if (!en[0].isIntersecting) { v.pause(); if (!v.muted) setSound(false); }   // off screen: it stops, and stops talking
  }, { threshold: 0.45 }).observe(v);
})();

/* ---------- pointer niceties: a light inside a button, buttons lean towards the pointer, the phone turns ---------- */
(function pointer() {
  const lit = document.querySelectorAll(".button");
  for (const el of lit) {
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--px", (e.clientX - r.left) + "px"); el.style.setProperty("--py", (e.clientY - r.top) + "px");
    }, { passive: true });
  }
  if (!finePointer || lessMotion.matches) return;

  const buttons = [...document.querySelectorAll(".button")], phone = document.getElementById("phone"), glow = document.querySelector(".cursor");
  let mx = -1, my = -1, gx = 0, gy = 0, raf = 0, seen = false;
  function step() {
    raf = 0;
    // buttons that can be pressed lean a little towards the pointer
    for (const b of buttons) {
      if (!b.offsetParent || b.getAttribute("aria-disabled") === "true") continue;   // a buy link without an address is not a button
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = mx - cx, dy = my - cy, near = Math.abs(dx) < r.width / 2 + 36 && Math.abs(dy) < r.height / 2 + 30;
      if (near) { b.classList.add("pull"); b.style.setProperty("--bx", (dx * 0.14).toFixed(1) + "px"); b.style.setProperty("--by", (dy * 0.28).toFixed(1) + "px"); }
      else if (b.classList.contains("pull")) { b.classList.remove("pull"); b.style.setProperty("--bx", "0px"); b.style.setProperty("--by", "0px"); }
    }
    // the phone turns towards the pointer
    if (phone) {
      const r = phone.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const dx = (mx - (r.left + r.width / 2)) / innerWidth, dy = (my - (r.top + r.height / 2)) / innerHeight;
        phone.style.setProperty("--ry", (dx * 16).toFixed(2) + "deg"); phone.style.setProperty("--rx", (-dy * 12).toFixed(2) + "deg");
      }
    }
    // the small ring that opens over the 3D object follows the pointer with a little delay
    if (glow) {
      gx += (mx - gx) * 0.16; gy += (my - gy) * 0.16;
      glow.style.transform = "translate3d(" + gx.toFixed(1) + "px," + gy.toFixed(1) + "px,0)";
      if (Math.abs(mx - gx) + Math.abs(my - gy) > 0.4) raf = requestAnimationFrame(step);
    }
  }
  window.addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; gx = mx; gy = my; if (glow) glow.classList.add("on"); }
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { if (glow) glow.classList.remove("on"); seen = false; });
})();

/* ---------- start the 3D as soon as the page has painted once (its files are preloaded in taste.html) ---------- */
// (making the WebGL context can hold the browser for a moment: the logo and the sky should be on screen before that.
// But the opening does not wait long for that first picture: a quarter of a second at most.)
const go = () => { if (!booting) booting = boot(); };
requestAnimationFrame(() => setTimeout(go, 0));
setTimeout(go, 250);

lessMotion.addEventListener("change", () => {
  if (!engine || engine.lost) return;
  engine.setStill(lessMotion.matches || params.has("still"));
  setMode(engine.still ? "gl" : "live");
  redrawStill();
});

// Preview only: lets the frame time be read while testing (window.__fes.stats, window.__fes.engine; NOTES.md, "taste.html").
if (PREVIEW) window.__fes = { get stats() { return engine ? engine.stats : null; }, get engine() { return engine; } };
