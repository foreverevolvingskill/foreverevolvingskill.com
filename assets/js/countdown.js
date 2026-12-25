// Countdown page.
// THE LAUNCH MOMENT, in one place: 7 January 2027, 11:47 a.m. New York time.
// New York is 5 hours behind UTC in January, so that is 16:47 UTC.
// Date.UTC(year, month - 1, day, hour, minute)
var LAUNCH = Date.UTC(2027, 0, 7, 16, 47, 0);

// THE CHECKOUT ADDRESSES (monthly, 12 months, gift card). Paste the Shopify links between the quotes.
// While one is empty, its button reads "Opens soon" and cannot be clicked.
var CHECKOUT = {
  monthly: "https://shop.foreverevolvingskill.com/products/forever-evolving-skill-premium-monthly",
  yearly: "https://shop.foreverevolvingskill.com/products/forever-evolving-skill-premium-12-months",
  gift: "https://shop.foreverevolvingskill.com/products/forever-evolving-skill-premium-gift-12-months"
};

// THE REFERRAL SIGN-UP ADDRESS (the "Get your code" button). Same rule: empty means "Opens soon".
// 24 Dec 2026, the owner: "Launch without it". It stays empty until the creator program opens
// (its address is in checkout-kit\shopify-finish\LINKS.md).
var REFERRAL = "";

(function () {
  function $(id) { return document.getElementById(id); }
  function two(n) { return n < 10 ? "0" + n : "" + n; }

  // Buttons
  var buttons = document.querySelectorAll("[data-checkout], [data-referral]");
  for (var i = 0; i < buttons.length; i++) {
    var b = buttons[i];
    var url = b.hasAttribute("data-referral") ? REFERRAL : CHECKOUT[b.getAttribute("data-checkout")];
    if (url) {
      b.setAttribute("href", url);
    } else {
      b.removeAttribute("href");
      b.setAttribute("role", "link");
      b.setAttribute("aria-disabled", "true");
      b.textContent = "Opens soon";
    }
  }

  // The same moment in the visitor's own time zone
  try {
    var local = new Intl.DateTimeFormat(undefined, {
      weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit"
    }).format(new Date(LAUNCH));
    var el = $("local");
    el.textContent = "Where you are: " + local;
    el.hidden = false;
  } catch (e) {}

  // The full site (index.html) loads this file for the buttons only. It has no countdown, so stop here.
  if (!$("count")) return;

  var d = $("cd-d"), h = $("cd-h"), m = $("cd-m"), s = $("cd-s");
  var timer = null;

  function tick() {
    var left = LAUNCH - Date.now();
    if (left <= 0) {
      $("count").hidden = true;
      $("live").hidden = false;
      if (timer) clearInterval(timer);
      // The full site replaces this page at launch. Look for it once a minute.
      setTimeout(function () { location.reload(); }, 60000);
      return;
    }
    var sec = Math.floor(left / 1000);
    d.textContent = Math.floor(sec / 86400);
    h.textContent = two(Math.floor(sec % 86400 / 3600));
    m.textContent = two(Math.floor(sec % 3600 / 60));
    s.textContent = two(sec % 60);
  }

  // ROLL-IN. When the page opens the digits spin like a meter and settle, one unit after
  // another, onto the real time left. Skipped when the visitor asked for less motion,
  // and when the launch moment has passed.
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SETTLE = [700, 1150, 1600, 2050];   // when days, hours, minutes, seconds stop (ms after opening)

  function start() {
    tick();
    timer = setInterval(tick, 1000);
  }

  if (still || LAUNCH - Date.now() <= 0) { start(); return; }

  var opened = Date.now();
  function roll() {
    var passed = Date.now() - opened;
    var sec = Math.floor((LAUNCH - Date.now()) / 1000);
    if (sec <= 0 || passed >= SETTLE[3]) { start(); return; }
    var real = [
      "" + Math.floor(sec / 86400),
      two(Math.floor(sec % 86400 / 3600)),
      two(Math.floor(sec % 3600 / 60)),
      two(sec % 60)
    ];
    var els = [d, h, m, s];
    for (var i = 0; i < 4; i++) {
      if (passed >= SETTLE[i]) { els[i].textContent = real[i]; continue; }
      // Same number of digits as the real value, so nothing changes width while it spins.
      var out = "";
      for (var k = 0; k < real[i].length; k++) out += Math.floor(Math.random() * 10);
      els[i].textContent = out;
    }
    // Fast at first, slower as each unit is about to land.
    setTimeout(roll, 34 + Math.floor(passed / 26));
  }
  roll();
})();
