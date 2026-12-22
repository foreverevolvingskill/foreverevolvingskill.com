// Countdown page: every section with the class "rise" fades up once, the first time it comes on screen.
// Without this file, in an old browser, or when the visitor asked for less motion, the sections are simply there.
(function () {
  var els = document.querySelectorAll(".rise");
  if (!els.length || !("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // What is already on screen when the page opens stays as it is.
  for (var k = 0; k < els.length; k++) {
    if (els[k].getBoundingClientRect().top < window.innerHeight) els[k].classList.add("in");
  }
  document.documentElement.classList.add("rise-on");
  var seen = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        entries[i].target.classList.add("in");
        seen.unobserve(entries[i].target);
      }
    }
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
  for (var i = 0; i < els.length; i++) {
    if (!els[i].classList.contains("in")) seen.observe(els[i]);
  }
})();
