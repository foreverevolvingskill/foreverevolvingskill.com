// Play the sample reel quietly, unless the visitor asked for less motion.
// If the browser blocks it, the poster and the play button are still there.
(function () {
  var reel = document.getElementById("reel");
  if (!reel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  reel.muted = true;
  var p = reel.play();
  if (p && p.catch) p.catch(function () {});
})();
