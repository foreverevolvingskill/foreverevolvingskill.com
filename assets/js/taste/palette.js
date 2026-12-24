// THE SCENE PALETTE, in one place. Change a colour here and both the 3D and the page follow:
// main.js writes these values onto the page as the CSS variables --scene-void, --scene-teal and so on,
// the moment it starts, and the engine turns them into shader colours.
// Without JavaScript the page falls back to the site colours in site.css (no 3D is drawn then anyway).
// No import here: this file must stay tiny, it is on the first-paint path.

export const PALETTE = {
  void:  "#04060B",   // the empty sky (the same as --space in site.css)
  teal:  "#58C79C",   // the main light (the same as --green-tint)
  green: "#0C8A5C",   // deeper green, far light and the shadows of the glow
  deep:  "#053B2A",   // the darkest green, last reflections
  cream: "#FFF7E3",   // the hottest light, the letters (the same as --brand-cream)
  ice:   "#CFEFE4"    // cool white of far stars
};

// Writes the palette onto the page as CSS variables.
export function applyPalette(el = document.documentElement) {
  for (const k in PALETTE) el.style.setProperty("--scene-" + k, PALETTE[k]);
}

// Each colour as [r, g, b], 0 to 1 (what the engine takes).
export function readPalette() {
  const out = {};
  for (const k in PALETTE) {
    const h = PALETTE[k].replace("#", "");
    out[k] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  return out;
}
