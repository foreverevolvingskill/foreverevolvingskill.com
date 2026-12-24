// THE EYE WALKS: pick it up (24 Dec 2026, the owner: "can u take the character with the mouse? once they unclick the
// character flies with the wings back to the starting position"). Plain script, no library.
// The walk itself is CSS (taste.css, "THE EYE WALKS"). This file only adds: press and hold the creature to carry it
// with the mouse or a finger; let go and it grows wings, flies back to the start of the name, lands, and the loop
// starts again from its first form. Without this file, or with less motion, the walk is unchanged.
(function () {
  var evo = document.querySelector(".evo");
  if (!evo || !evo.getAnimations || !window.CSS || !CSS.supports("translate", "1px 1px")) return;
  var go = evo.querySelector(".evo-go"), hop = evo.querySelector(".evo-hop");
  var DELAY = 3600;   // the walk starts this long after the name opens (same number as in taste.css)
  var held = false, flying = false, x0 = 0, y0 = 0, timer = 0;

  function anims() {
    var all = go.getAnimations().concat(hop.getAnimations()), s = hop.querySelectorAll("svg");
    for (var i = 0; i < s.length; i++) all = all.concat(s[i].getAnimations());
    return all;
  }
  function centre() { var r = hop.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

  hop.addEventListener("pointerdown", function (e) {
    if (held || flying || e.button > 0) return;
    var all = anims();
    if (!all.length || all[0].currentTime < DELAY) return;        // it is not walking yet
    held = true; x0 = e.clientX; y0 = e.clientY;
    all.forEach(function (a) { a.pause(); });
    evo.classList.add("evo-held");
    try { hop.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault(); e.stopPropagation();
  });
  hop.addEventListener("pointermove", function (e) {
    if (held) hop.style.translate = (e.clientX - x0) + "px " + (e.clientY - y0) + "px";
  });
  function letGo() {
    if (!held) return;
    held = false; flying = true; evo.classList.remove("evo-held");
    var from = centre();
    anims().forEach(function (a) { a.currentTime = DELAY; });     // the loop's first step, still paused
    hop.style.transition = "none"; hop.style.translate = "none";
    var home = centre(), dx = from[0] - home[0], dy = from[1] - home[1];
    var ms = Math.max(450, Math.min(1400, Math.sqrt(dx * dx + dy * dy) * 3));
    evo.classList.add("evo-fly");                                 // wings out
    hop.style.translate = dx + "px " + dy + "px";
    hop.getBoundingClientRect();                                  // make the browser take the start point
    hop.style.transition = "translate " + ms + "ms cubic-bezier(0.45, 0, 0.25, 1)";
    hop.style.translate = "0px 0px";
    clearTimeout(timer);
    timer = setTimeout(function () {                              // landed: wings away, the loop runs again
      hop.style.transition = ""; hop.style.translate = "";
      evo.classList.remove("evo-fly");
      anims().forEach(function (a) { a.play(); });
      flying = false;
    }, ms + 60);
  }
  hop.addEventListener("pointerup", letGo);
  hop.addEventListener("pointercancel", letGo);
  hop.addEventListener("lostpointercapture", letGo);
  evo.classList.add("evo-live");
})();
