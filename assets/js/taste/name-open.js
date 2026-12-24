/* THE NAME OPENS, the measuring part (24 Dec). The motion itself is in taste.css ("THE NAME OPENS").
   The line "Forever Evolving Skill" always stands in its final place. To open from F E S, each word starts moved
   to the middle and enlarged, then glides home. This script works out those starts: it reads where the three
   words stand and how wide their first letters are, lines the three letters up in the middle, and writes for each
   word how far it starts from home (--dx) and how large (--s). It runs at the moment main.js shows the words.
   If this script is missing or fails, nothing breaks: the words simply fade in where they stand. */
(function () {
  "use strict";
  var line = document.querySelector(".fes-open .line");
  if (!line || !window.matchMedia || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  var root = document.documentElement;
  var BIG = 1.9;            // how large F E S start
  function measure() {
    var words = line.querySelectorAll(":scope > .w");   // only the three words: the walking eye has parts called "w" too
    if (words.length !== 3) return;
    var space = parseFloat(getComputedStyle(line).letterSpacing) || 0;   // the air after every letter
    var gap = space * BIG * 1.5;                                          // extra air between the big letters
    var box = [], total = 0, i;
    for (i = 0; i < 3; i++) {
      var letter = words[i].querySelector(".l");
      if (!letter) return;
      box.push({ x: words[i].offsetLeft, w: letter.offsetWidth, right: words[i].offsetLeft + words[i].offsetWidth });
      total += letter.offsetWidth * BIG;
    }
    total += gap * 2 - space * BIG;                                       // the last letter's own air is not seen
    var centre = (box[0].x + box[2].right - space) / 2;                   // the middle of the finished line
    var x = centre - total / 2;
    for (i = 0; i < 3; i++) {
      words[i].style.setProperty("--dx", (x - box[i].x).toFixed(2) + "px");
      words[i].style.setProperty("--s", String(BIG));
      x += box[i].w * BIG + gap;
    }
  }
  if (root.classList.contains("words-in")) return;                        // too late: the words fade in as they stand
  new MutationObserver(function (list, watcher) {
    if (!root.classList.contains("words-in")) return;
    watcher.disconnect();
    try { measure(); } catch (e) { /* the words fade in as they stand */ }
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
})();
