// Windows or Mac: the two lists of steps under "What you need." become two tabs.
// The page is complete without this file: both lists are in the HTML, one after the other, each under its heading.
// What it does: picks the tab for the visitor's own system, lets them switch (click, tap, arrow keys, Home, End).
// It remembers nothing and sends nothing: no storage, no cookie, no request. A reload starts from the system again.
// Hooks (in taste.html, the block .os-choice under "What you need."): .os-choice, [role="tablist"], [role="tab"]
// with data-os and aria-controls, .os-h.
// It sets data-os on the block and data-off on the list that is not chosen (assets/css/taste.css, "Windows or Mac",
// does the rest). Staged as snippet.html, snippet.css and snippet.js in website\_preview\os-choice\; the table of
// sources for every step is in the NOTES.md of that folder.

// "mac" or "windows". iPhone and iPad count as Mac; Android and anything not known count as Windows.
const systemOf = (nav = navigator) => {
  const hint = (nav.userAgentData && nav.userAgentData.platform) || "";   // Chrome and Edge: "Windows", "macOS", "Android" ...
  if (hint) return /^(macos|ios)$/i.test(hint) ? "mac" : "windows";
  return /mac|iphone|ipad|ipod/i.test(`${nav.platform || ""} ${nav.userAgent || ""}`) ? "mac" : "windows";
};

for (const block of document.querySelectorAll(".os-choice")) {
  const list = block.querySelector('[role="tablist"]');
  const tabs = [...block.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
  if (!list || tabs.length < 2 || panels.some(panel => !panel)) continue;   // not the markup this file knows: leave both lists as they are

  // play = the visitor picked this system themselves (a click, a tap or a key): its install video starts from the
  // beginning, without sound; the other one stops. On load nothing plays: the video waits with its cover.
  // (The owner, 25 Dec: "have it play on the website after they click the corresponding how to install".)
  const choose = (os, focus, play) => {
    tabs.forEach((tab, i) => {
      const on = tab.dataset.os === os;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;                      // one stop for the Tab key; the arrows move inside
      panels[i].toggleAttribute("data-off", !on);
      if (on && focus) tab.focus();
      const video = panels[i].querySelector("video");
      if (video) {
        if (on && play) { video.muted = true; try { video.currentTime = 0; } catch (e) {} const p = video.play(); if (p && p.catch) p.catch(() => {}); }
        else if (!on) video.pause();
      }
    });
    block.dataset.os = os;
  };

  panels.forEach((panel, i) => {
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tabs[i].id);
    panel.tabIndex = 0;                                // the list can be reached right after its tab
    const heading = panel.querySelector(".os-h");
    if (heading) heading.hidden = true;                // the tab says it now
  });

  list.addEventListener("click", e => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) choose(tab.dataset.os, false, true);
  });
  list.addEventListener("keydown", e => {
    const at = tabs.indexOf(document.activeElement);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    choose(tabs[(to + tabs.length) % tabs.length].dataset.os, true, true);
  });

  const mine = systemOf();
  choose(tabs.some(tab => tab.dataset.os === mine) ? mine : tabs[0].dataset.os);
  list.hidden = false;
}
