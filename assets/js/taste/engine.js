// The 3D stage of taste.html (started as a copy of assets/js/infinity/engine.js, which infinity.html still uses):
// one renderer, one camera, the deep-space look (sky with a faint nebula, a deep star field, vignette and grain),
// pointer, press and scroll input, the quality control and the frame loop.
// One scene plugs into it on this page: scene-infinity.js. (The two spare scenes, the tunnel and the horizon, and
// the HTML letters .fes-mark that the engine used to place in the scene live on in assets/js/infinity/ only.)
//
// ================================ THE SCENE INTERFACE ================================
// A scene module exports   create(E)   (it may be async). E is this Engine. It returns an object:
//
//   group                    THREE.Group, required. The engine adds it to the world only when the scene is
//                            ready, and removes it again on a switch.
//   update(f)                required, called once per drawn frame, before the picture is drawn. f holds:
//       f.dt       seconds since the last drawn frame, clamped to 0.1 (simulation time)
//       f.rdt      real seconds since the last drawn frame, clamped to 0.5 (for purely decorative cycles)
//       f.time     total of f.dt;  E.u.uTime is the same value for shaders, E.u.uRealTime the total of f.rdt
//       f.j        the scroll journey, eased: 0 at the first [data-stop] block, 1 at the second, and so on
//       f.px, f.py the pointer, -1..1, eased (on a phone: tilt and a sideways drag join it)
//       f.cx, f.cy the raw pointer in CSS pixels (-1 when unknown);  f.overObject: it is over E.hit
//       f.press    0..1, eased, rises while the hero object is held;  f.holding: held right now
//       f.scrollV  scroll speed, CSS pixels per second, eased
//       f.still    true when one still frame is drawn (less motion asked for): pose, do not animate
//       f.tier     "low" | "medium" | "high";  f.level 0 (best) to 6;  f.density (share of particles to draw)
//       f.densityS the same share, eased over most of a second after a change: use it for a soft change
//   quality(density, level, tier)   optional. Called on start and whenever the quality changes: scale counts here.
//   pulse()                  optional. The hero object was pressed (mouse at once; a finger after 150 ms
//                            without a scroll, or on a quick tap).
//   release()                optional. The press ended (pointer up, cancel, the window lost focus).
//   intro()                  optional. THE OPENING: the engine calls it once, before the first frame, when the page
//                            asks for an opening (setScene(id, { intro: true })). The scene then plays it from its
//                            update() and calls  E.landed()  when it has landed. While it plays E.introOn is true and
//                            <html> carries the class intro-fly. Give its length in seconds as  introLength.
//   skip()                   optional. Jump to the landing now (a press, a key, the wheel, a scroll). Call E.landed().
//   E.onPulse(seconds, opening)   the page may set this: scene-infinity.js calls it when a pulse of light leaves the
//                            crossing (a press, or the whip of the opening), with the seconds its lap takes.
//   E.onCue(name)            the page may set this: scene-infinity.js calls it with "eye" when, in the opening, the
//                            camera is home and the eye above the loop may appear (also on a skip).
//   dispose()                optional. Free anything the engine cannot see. Geometries, materials and textures
//                            inside group are freed by the engine; a texture with userData.keep = true is not.
//   ratioCap                 optional number: highest pixel ratio this scene wants (costly per pixel).
//   renderScale              optional, 0.3..1: meshes passed through E.lowRes(mesh) are drawn into a smaller
//                            target and laid in at renderOrder  lowResOrder  (default 10). In those meshes
//                            gl_FragCoord is in target pixels: multiply by 1.0 / E.u.uLowScale.value.
//   bloom                    optional, 0..1: a cheap half-size glow over the bright parts. The engine only runs
//                            it at quality levels 0 and 1, and never on a phone with a low particle share.
//
// What E offers a scene (read at any time):
//   E.THREE, E.renderer, E.camera, E.world, E.pal (palette as Vector3, 0..1), E.coarse (a finger device)
//   E.w, E.h (canvas, CSS px), E.viewH (window height), E.ratio (buffer px per CSS px), E.focal
//   E.fov (base field of view); E.fovKick: degrees added on top, set it from update (a warp), never touch camera.fov
//   E.stage {x, y, w, h}: the hero block, page coordinates;  E.stageY: its centre on the screen now
//   E.safeTop: page y under the header (the logo) plus 24 px. Keep the hero object below it.
//   E.end {y, h}: the quiet block before the footer, where it stands on the screen at the end of the page
//   E.stops, E.scrollY, E.hit {x, y, rx, ry} (an ellipse in screen px that answers to a press; the scene sets it)
//   E.sky.uGlow / uGlowSize / uGlowPos (the green pool), E.sky.uNebula (0..1.5, default 1)
//   E.starHole(x, y, r): stars fade inside this screen circle (CSS px); r = 0 switches it off (default)
//   E.starU.uStars (0..1 star brightness);  E.starU.uWarp: world units the camera flies during one streak's
//               "shutter". Above 0 the stars are drawn as streaks away from the point the camera flies towards.
//   E.densityS (see f.densityS)
//   E.u: uTime, uRealTime, uExposure, uProj, uPx, uRes (buffer px), uLowScale, uMask, uMaskN, uMaskSoft
//   E.maskGLSL: a GLSL function  float contentMask(vec2 fragCoord)  that is 1 over the headings, cards and
//               the phone (up to 9 boxes on screen, soft edges, in buffer px). Add  E.maskUniforms()  to the
//               material's uniforms to use it.
//   Helpers: E.fullTriangle(), E.glow(params) (adds light), E.over(params) (premultiplied cover),
//            E.add(mesh, renderOrder), E.lowRes(mesh), E.key(list, j), E.fit(hw, hh, sw, sh), E.anchor(x, y)
//
// Quality: the frame-time probe walks along LEVELS (below): resolution first, then the glow, then particles.
// Nothing pops: the glow fades and the particle share is eased (E.densityS).
//
// The engine pauses when the tab is hidden, draws at half rate below the first screen when nothing has moved
// for 1.5 s, and while the sample reel plays and nothing moves it sleeps: it draws nothing and asks the browser
// for no frames at all (E.quiet, set by main.js). The next pointer move, touch, key or scroll wakes it.
// =====================================================================================

import * as THREE from "../../vendor/three/three.module.min.js";

const LOADERS = {
  1: () => import("./scene-infinity.js")
};

// THE QUALITY LADDER (tune here). The frame-time probe walks along this list, one step at a time:
// resolution goes first, then the glow, then the particles.
//   ratio   share of the pixel ratio
//   floor   never fewer buffer pixels per CSS pixel than this (as a share of what the screen has, at most 1)
//   glow    the bloom pass may run (it fades in and out over GLOW_FADE seconds)
//   grains  share of the particles (eased over GRAIN_FADE seconds)
//   cost    rough cost of a frame against step 0: a device that is far too slow jumps straight to the step that fits
const LEVELS = [
  { ratio: 1,    floor: 1,    glow: true,  grains: 1,   cost: 1 },
  { ratio: 0.88, floor: 0.92, glow: true,  grains: 1,   cost: 0.82 },
  { ratio: 0.78, floor: 0.84, glow: true,  grains: 1,   cost: 0.68 },
  { ratio: 0.78, floor: 0.84, glow: false, grains: 1,   cost: 0.5 },
  { ratio: 0.68, floor: 0.74, glow: false, grains: 1,   cost: 0.42 },
  { ratio: 0.6,  floor: 0.66, glow: false, grains: 0.7, cost: 0.33 },
  { ratio: 0.52, floor: 0.58, glow: false, grains: 0.4, cost: 0.26 }
];
const GLOW_FADE = 0.2, GRAIN_FADE = 0.3;                 // time constants, seconds (about three of them to finish)
const SLOW = 1.25, FAST = 1.08;                         // a window is slow above SLOW x the display interval, fast below FAST x
const HELPED = 0.92, TRIAL_STEPS = 3, NO_DOWN_MS = 20000; // see _probe: steps down that buy nothing are taken back
const REFRESH = [6.94, 8.33, 11.11, 16.67, 33.33];      // the usual display intervals (144, 120, 90, 60, 30 Hz)
const IDLE_MS = 1500;
const MASK_N = 9;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);

const FULL_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const MASK_GLSL = /* glsl */`
uniform vec4 uMask[${MASK_N}]; uniform float uMaskN, uMaskSoft;
float contentMask(vec2 fc) {
  float m = 0.0;
  for (int i = 0; i < ${MASK_N}; i++) {
    if (float(i) >= uMaskN) break;
    vec4 r = uMask[i]; vec2 d = max(r.xy - fc, fc - r.zw);
    m = max(m, 1.0 - smoothstep(0.0, uMaskSoft, max(d.x, d.y)));
  }
  return m;
}`;

// what counts as content for the mask (page boxes the scenes may want to keep dark behind)
const MASK_SEL = ".first-copy h1, .what, .launch, .go, #see-h, .steps-line, .phone, #looks-h, .looks-row, #pre-h, .offer, .fine, .mini, #need-h, .need-list, #faq-h, .qa";   // taste.html: its own blocks (the row of links twice: first screen and end of page)

export class Engine {
  constructor(canvas, palette, opts = {}) {
    this.THREE = THREE;
    this.canvas = canvas;
    this.pal = {};
    for (const k in palette) this.pal[k] = new THREE.Vector3(palette[k][0], palette[k][1], palette[k][2]);
    this.still = !!opts.still;
    this.coarse = matchMedia("(pointer: coarse)").matches;
    this.root = document.documentElement;
    this.maskGLSL = MASK_GLSL;

    // "default": a landing page has no business waking the second, power-hungry graphics chip of a laptop
    // The one WebGL context is made here, not by three.js: where the browser has none this fails quietly
    // (main.js then shows the still picture), and no second context is made just to ask the question.
    const attrs = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" };
    const context = canvas.getContext("webgl2", attrs);
    if (!context) throw new Error("no WebGL 2");
    this.renderer = new THREE.WebGLRenderer(Object.assign({ canvas, context }, attrs));
    this.renderer.autoClear = true;
    // Every material here writes its colours itself, so this changes no pixel. It gives a material one program
    // whether it is drawn to the screen or into a target: a quality step never has to compile shaders.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl = this.renderer.getContext();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 4000);
    this.world = new THREE.Scene();
    this.scene = null; this.sceneId = 0; this._tok = 0;
    this.fovKick = 0;

    // what the device can take, before anything is measured
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    this.baseDensity = this.coarse ? (cores >= 8 && mem >= 6 ? 0.62 : 0.45) : (cores >= 8 ? 1 : 0.8);
    this.sizeDensity = 1;
    this.maxRatio = this.coarse ? 1.5 : 2;
    this.maxPixels = this.coarse ? 1.7e6 : 3.4e6;
    this.level = 0; this._levels = {};
    this.levelCount = LEVELS.length;
    this._glow = 0;                 // 0..1, the bloom's eased share
    this.introOn = false; this._introPlayed = false; this.onLand = null; this._holdUntil = 0;
    this.onPulse = null; this.onCue = null; this.onStillResize = null;
    this.tier = "high";
    this.stats = { ms: 0, vsync: 0, level: 0, ratio: 1, density: 1, tier: "high", frames: 0, drawn: 0, mode: "" };
    this._resetProbe(true);

    // shared values every shader can read
    const mask = []; for (let i = 0; i < MASK_N; i++) mask.push(new THREE.Vector4(-1, -1, -1, -1));
    this.u = {
      uTime: { value: 0 },
      uRealTime: { value: 0 },
      uExposure: { value: 1 },
      uProj: { value: 1000 },      // buffer pixels per world unit at distance 1
      uPx: { value: 1 },           // buffer pixels per CSS-ish pixel of a 900 px high screen
      uRes: { value: new THREE.Vector2(1, 1) },
      uLowScale: { value: 1 },
      uMask: { value: mask }, uMaskN: { value: 0 }, uMaskSoft: { value: 40 }
    };

    // input state
    this.w = 1; this.h = 1; this.time = 0;
    this.pt = { tx: 0, ty: 0, x: 0, y: 0, cx: -1, cy: -1, tiltX: 0, tiltY: 0, dragX: 0, dragY: 0, over: false, free: true };
    this.j = 0; this.jS = undefined; this.scrollY = 0; this.scrollV = 0; this._lastScroll = 0;
    this.holding = false; this.press = 0;
    this._quiet = false; this._asleep = false; this._input = performance.now();
    this.stage = { x: 0, y: 0, w: 1, h: 1 };      // where the hero object stands, page coordinates
    this.end = { y: 0, h: 1 };
    this.safeTop = 112;
    this.stops = [0];
    this.hit = { x: 0, y: 0, rx: 0, ry: 0 };
    this._hole = { x: 0, y: 0, r: 0 };
    this._maskEls = [];
    this.frame = this.frame.bind(this);

    this._buildSky();
    this._buildLayers();
    this._bind();
    this.resize();
  }

  /* ---------- the look every scene shares ---------- */

  fullTriangle() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    return g;
  }

  // a shader material that only adds light
  glow(params) {
    return new THREE.ShaderMaterial(Object.assign({
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
    }, params));
  }

  // a shader material that covers what is behind it by its alpha (colours already multiplied by alpha)
  over(params) {
    return new THREE.ShaderMaterial(Object.assign({
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
    }, params));
  }

  add(mesh, order) { mesh.frustumCulled = false; mesh.renderOrder = order; return mesh; }

  // a mesh that may be drawn at the scene's renderScale (see the interface above)
  lowRes(mesh) { mesh.userData.lowRes = true; mesh.layers.set(1); return mesh; }

  maskUniforms() { return { uMask: this.u.uMask, uMaskN: this.u.uMaskN, uMaskSoft: this.u.uMaskSoft }; }

  starHole(x, y, r) { this._hole.x = x; this._hole.y = y; this._hole.r = r || 0; }

  _buildSky() {
    const P = this.pal, u = this.u;

    // 1. the void: near-black, a faint nebula that moves a little with the camera, one soft pool of green light
    //    behind the hero object, dithered so it never bands
    this.sky = {
      uVoid: { value: P.void }, uGlowCol: { value: P.green }, uDeep: { value: P.deep }, uIce: { value: P.ice },
      uGlowPos: { value: new THREE.Vector2(0.5, 0.6) }, uPar: { value: new THREE.Vector2() },
      uGlow: { value: 0.0 }, uGlowSize: { value: 0.5 }, uNebula: { value: 1 }, uAspect: { value: 1 },
      uTime: u.uTime, uExposure: u.uExposure
    };
    const back = new THREE.Mesh(this.fullTriangle(), new THREE.ShaderMaterial({
      uniforms: this.sky, depthTest: false, depthWrite: false, vertexShader: FULL_VERT,
      fragmentShader: /* glsl */`
        uniform vec3 uVoid, uGlowCol, uDeep, uIce; uniform vec2 uGlowPos, uPar; uniform float uGlow, uGlowSize, uNebula, uAspect, uTime, uExposure;
        varying vec2 vUv;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 d = (vUv - uGlowPos) * vec2(uAspect, 1.0) / uGlowSize;
          float g = exp(-dot(d, d) * 2.2);
          vec3 col = uVoid * (0.82 + 0.3 * vUv.y) + uGlowCol * g * uGlow * 0.75 * uExposure;
          // the nebula: two octaves of soft noise, very low contrast (a few percent of light at most)
          vec2 q = vUv * vec2(uAspect, 1.0) * 1.6 + uPar + vec2(uTime * 0.003, 0.0);
          float n = vn(q) * 0.65 + vn(q * 2.3 + 4.1) * 0.35;
          float neb = smoothstep(0.42, 0.9, n) * uNebula;
          col += (uDeep * 0.2 + uIce * 0.022 * smoothstep(0.7, 1.0, n)) * neb;
          col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0;
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }`
    }));
    this.world.add(this.add(back, -100));

    // 2. the star field: real points in a box that wraps around the camera, so it has depth and never ends.
    //    Scrolling the page drifts it a little (uDrift), so it has parallax even when the camera stands still.
    const n = Math.round(5200 * (this.coarse ? 0.55 : 1));
    this._starN = n;
    const pos = new Float32Array(n * 3), aux = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() - 0.5; pos[i * 3 + 1] = Math.random() - 0.5; pos[i * 3 + 2] = Math.random() - 0.5;
      const m = Math.random();
      aux[i * 3] = 0.9 + 3.4 * Math.pow(m, 9) + 0.9 * Math.pow(m, 2);   // size: many faint, a few bright
      aux[i * 3 + 1] = Math.random();                                    // tint
      aux[i * 3 + 2] = Math.random() * 6.283;                            // twinkle phase
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    sg.setAttribute("aAux", new THREE.BufferAttribute(aux, 3));
    this.starU = {
      uCam: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uBox: { value: 620 }, uPx: u.uPx, uTime: u.uTime, uExposure: u.uExposure,
      uCream: { value: P.cream }, uIce: { value: P.ice }, uTeal: { value: P.teal }, uStars: { value: 1 },
      uRes: u.uRes, uHoleC: { value: new THREE.Vector2() }, uHoleR: { value: 0 }, uWarp: { value: 0 }
    };
    const stars = new THREE.Points(sg, this.glow({
      uniforms: this.starU,
      vertexShader: /* glsl */`
        attribute vec3 aAux;
        uniform vec3 uCam, uDrift, uCream, uIce, uTeal; uniform vec2 uRes, uHoleC; uniform float uBox, uPx, uTime, uStars, uExposure, uHoleR, uWarp;
        varying vec3 vCol; varying vec3 vStreak;      // vStreak: direction on the screen, and the star's own share of the sprite (0: a round star)
        void main() {
          vec3 rel = mod(position * uBox - uCam - uDrift + 0.5 * uBox, uBox) - 0.5 * uBox;
          float dist = length(rel);
          vec4 mv = viewMatrix * vec4(uCam + rel, 1.0);
          gl_Position = projectionMatrix * mv;
          float fade = (1.0 - smoothstep(0.36 * uBox, 0.5 * uBox, dist)) * smoothstep(24.0, 70.0, dist);
          float tw = 0.82 + 0.18 * sin(uTime * (0.6 + aAux.y * 1.7) + aAux.z);
          float s = aAux.x * uPx * mix(1.25, 0.7, smoothstep(60.0, 0.5 * uBox, dist));
          float a = fade * tw * uStars * mix(0.45, 1.0, uExposure) * min(1.0, s * s / 2.4);
          if (uHoleR > 0.0) {
            vec2 sp = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uRes;
            a *= smoothstep(uHoleR * 0.82, uHoleR, distance(sp, uHoleC));
          }
          vec3 tint = mix(uIce, uCream, smoothstep(0.3, 0.8, aAux.y));
          tint = mix(tint, uTeal, step(0.9, aAux.y) * 0.6);
          float size = max(s, 1.55) * 2.0;
          vStreak = vec3(0.0);
          if (uWarp > 0.0) {
            // the camera is flying: a star becomes a streak that points away from where the camera is heading
            vec4 c0 = projectionMatrix * vec4(0.0, 0.0, -1.0, 1.0);
            vec2 dpx = (gl_Position.xy / gl_Position.w - c0.xy / c0.w) * 0.5 * uRes;
            float len = min(length(dpx) * uWarp / max(-mv.z, 1.0), 96.0 * uPx);
            if (len > size * 0.35) {
              vStreak = vec3(normalize(dpx), size / (size + len));
              a *= mix(1.0, 0.55, smoothstep(0.0, 6.0, len / size));
              size += len;
            }
          }
          vCol = tint * a * mix(0.55, 1.0, smoothstep(1.0, 3.0, aAux.x));
          gl_PointSize = size;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vCol; varying vec3 vStreak;
        void main() {
          vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0;
          if (vStreak.z > 0.0) {
            // a streak: the same soft dot, drawn out along the direction of travel (gl_PointCoord's y runs down)
            vec2 d = vec2(vStreak.x, -vStreak.y);
            float w = vStreak.z, hl = 0.5 * (1.0 - w);
            vec2 c = q - d * clamp(dot(q, d), -hl, hl);
            r2 = dot(c, c) * 4.0 / (w * w);
          }
          float a = exp(-r2 * 5.5) * (1.0 - smoothstep(0.7, 1.0, r2));
          gl_FragColor = vec4(vCol * a, 1.0);
        }`
    }));
    this.stars = stars;
    this.world.add(this.add(stars, -90));

    // 3. last of all: a vignette and a little film grain over the whole picture
    this.lens = { uTime: u.uTime, uVig: { value: 0.62 }, uGrain: { value: 0.045 }, uAspect: this.sky.uAspect };
    const lens = new THREE.Mesh(this.fullTriangle(), this.over({
      uniforms: this.lens, vertexShader: FULL_VERT,
      fragmentShader: /* glsl */`
        uniform float uTime, uVig, uGrain, uAspect; varying vec2 vUv;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          vec2 d = (vUv - 0.5) * vec2(min(uAspect, 1.6) / 1.6 + 0.35, 1.0);
          float vig = smoothstep(0.38, 1.05, length(d) * 1.25) * uVig;
          float n = hash(gl_FragCoord.xy + floor(uTime * 24.0) * 17.0) * 2.0 - 1.0;
          float ga = abs(n) * uGrain;
          float a = 1.0 - (1.0 - vig) * (1.0 - ga);
          float white = n > 0.0 ? ga : 0.0;
          gl_FragColor = vec4(vec3(white * 0.55), a);
        }`
    }));
    this._lensMesh = lens;
    this.world.add(this.add(lens, 1000));
  }

  // the optional low-resolution layer and the optional bloom (both built now, used only when a scene asks)
  _buildLayers() {
    const T = THREE, rt = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false });
    this._lowRT = rt();
    this._lowU = { tLow: { value: this._lowRT.texture } };
    this._lowMesh = this.add(new T.Mesh(this.fullTriangle(), this.over({
      uniforms: this._lowU, vertexShader: FULL_VERT,
      fragmentShader: /* glsl */`uniform sampler2D tLow; varying vec2 vUv; void main() { gl_FragColor = texture2D(tLow, vUv); }`
    })), 10);
    this._lowMesh.visible = false;
    this.world.add(this._lowMesh);

    this._post = null;      // the bloom targets are made the first time a scene asks for bloom
  }

  _bloomKit() {
    if (this._post) return this._post;
    const T = THREE, rt = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false });
    const blurU = { tSrc: { value: null }, uDir: { value: new T.Vector2() }, uThr: { value: 0 } };
    const blur = new T.ShaderMaterial({
      uniforms: blurU, vertexShader: FULL_VERT, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */`
        uniform sampler2D tSrc; uniform vec2 uDir; uniform float uThr; varying vec2 vUv;
        vec3 tap(vec2 o) { return max(texture2D(tSrc, vUv + o).rgb - uThr, 0.0); }
        void main() {
          vec3 c = tap(vec2(0.0)) * 0.227027;
          c += (tap(uDir * 1.3846) + tap(-uDir * 1.3846)) * 0.316216;
          c += (tap(uDir * 3.2308) + tap(-uDir * 3.2308)) * 0.070270;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    // The last pass lays the glow over the picture and, in the same go, the vignette and the grain (the same
    // arithmetic as the lens in _buildSky, which is switched off while the bloom runs: one full-screen pass less).
    const compU = { tBase: { value: null }, tBloom: { value: null }, uAmt: { value: 0.35 }, uTime: this.lens.uTime, uVig: this.lens.uVig, uGrain: this.lens.uGrain, uAspect: this.lens.uAspect };
    const comp = new T.ShaderMaterial({
      uniforms: compU, vertexShader: FULL_VERT, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */`
        uniform sampler2D tBase, tBloom; uniform float uAmt, uTime, uVig, uGrain, uAspect; varying vec2 vUv;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          vec2 d = (vUv - 0.5) * vec2(min(uAspect, 1.6) / 1.6 + 0.35, 1.0);
          float vig = smoothstep(0.38, 1.05, length(d) * 1.25) * uVig;
          float n = hash(gl_FragCoord.xy + floor(uTime * 24.0) * 17.0) * 2.0 - 1.0;
          float ga = abs(n) * uGrain;
          vec3 col = texture2D(tBase, vUv).rgb * ((1.0 - vig) * (1.0 - ga)) + vec3(n > 0.0 ? ga * 0.55 : 0.0);
          gl_FragColor = vec4(col + texture2D(tBloom, vUv).rgb * (uAmt * (1.0 - vig)), 1.0);
        }`
    });
    const quad = new T.Mesh(this.fullTriangle(), blur); quad.frustumCulled = false;
    const scene = new T.Scene(); scene.add(quad);
    this._post = { main: rt(), a: rt(), b: rt(), blur, blurU, comp, compU, quad, scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
    this._sizeTargets();
    return this._post;
  }

  _sizeTargets() {
    const bw = Math.max(1, Math.round(this.w * this.ratio)), bh = Math.max(1, Math.round(this.h * this.ratio));
    const s = clamp((this.scene && this.scene.renderScale) || 1, 0.3, 1);
    this._lowRT.setSize(Math.max(1, Math.round(bw * s)), Math.max(1, Math.round(bh * s)));
    this.u.uLowScale.value = s;
    if (this._post) {
      this._post.main.setSize(bw, bh);
      this._post.a.setSize(Math.max(1, bw >> 1), Math.max(1, bh >> 1));
      this._post.b.setSize(Math.max(1, bw >> 1), Math.max(1, bh >> 1));
    }
  }

  /* ---------- scenes ---------- */

  // Switches are serialised by a token: only the newest call wins. The old scene keeps drawing until the new
  // one is ready, so the world never holds two scenes and the frame loop never sees an empty one.
  // opts.intro: play the scene's opening (once per page load, and only if the scene has one)
  async setScene(id, opts) {
    id = LOADERS[id] ? +id : 1;
    const tok = ++this._tok;
    const mod = await LOADERS[id]();
    if (tok !== this._tok || this.disposed) return false;
    const s = await mod.create(this);
    if (tok !== this._tok || this.disposed) { this._drop(s); return false; }

    if (this.introOn) this.landed();          // a switch in the middle of an opening ends it
    if (this.scene) { this._levels[this.sceneId] = this.level; this._drop(this.scene); }
    // engine state a scene may change goes back to its defaults
    this.sky.uGlow.value = 0; this.sky.uGlowSize.value = 0.5; this.sky.uNebula.value = 1;
    this.starU.uStars.value = 1; this.starU.uWarp.value = 0; this.fovKick = 0; this._hole.r = 0;
    this.hit.rx = 0; this.u.uExposure.value = 1;

    this.world.add(s.group);
    this.scene = s; this.sceneId = id;
    this.level = this._levels[id] !== undefined ? this._levels[id] : 0;
    this._resetProbe(false);
    this.introOn = !!(opts && opts.intro && s.intro && !this.still && !this._introPlayed);
    if (this.introOn) { this._introPlayed = true; s.intro(); this.root.classList.add("intro-fly"); }
    this._applyLevel(); this._settle();
    this.jS = undefined;
    if (this.still) { this.renderOnce(); return true; }
    await this._warm();
    if (this.disposed || this.lost) return false;
    // while the opening plays, only an emergency may change the quality (see _probe)
    if (this.introOn && this.scene === s) this._holdUntil = performance.now() + ((s.introLength || 2) + 0.4) * 1000;
    this.start();
    return true;
  }

  // Before the first frame is shown: compile the shaders off the main thread where the browser can, then draw one
  // frame nobody sees (the canvas is still transparent), so buffers and textures are on the graphics chip.
  // The first visible frame then costs what every other frame costs.
  async _warm() {
    if (this.running) return;                 // a switch: the loop is already drawing
    try {
      if (this.renderer.compileAsync) await Promise.race([this.renderer.compileAsync(this.world, this.camera), new Promise(r => setTimeout(r, 1500))]);
    } catch (e) { /* the first frame compiles them instead */ }
    if (this.disposed || this.lost || !this.scene || this.running) return;
    this._draw(0, 0, false);
  }

  // quality changes arrive softly (see _draw); this makes them arrive at once
  _settle() { this.densityS = this.density; this._glow = this._glowWanted() ? 1 : 0; }

  _glowWanted() {
    const s = this.scene;
    return !!(s && s.bloom > 0 && LEVELS[this.level].glow && !(this.coarse && this.density < 0.5));
  }

  /* ---------- the opening ---------- */

  skipIntro() { if (this.introOn && this.scene && this.scene.skip) this.scene.skip(); else if (this.introOn) this.landed(); }

  // a scene calls this when its opening has landed (also after a skip)
  landed() {
    if (!this.introOn) return;
    this.introOn = false; this._holdUntil = 0;
    this.root.classList.remove("intro-fly");
    if (this.onLand) this.onLand();
  }

  _drop(s) {
    if (!s) return;
    this.world.remove(s.group);
    const free = v => { if (v && v.isTexture && !(v.userData && v.userData.keep)) v.dispose(); };
    s.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        for (const k in m.uniforms || {}) free(m.uniforms[k].value);
        m.dispose();
      }
    });
    if (s.dispose) s.dispose();
  }

  /* ---------- input ---------- */

  _on(t, e, f, o) { if (o === undefined) o = { passive: true }; t.addEventListener(e, f, o); this._offs.push([t, e, f, o]); }

  _bind() {
    this._offs = [];
    const pt = this.pt, on = this._on.bind(this), wake = () => { this._input = performance.now(); this._wake(); };
    const skip = () => { wake(); if (this.introOn) this.skipIntro(); };      // a key, the wheel, a finger: the opening ends
    on(window, "pointermove", e => {
      wake();
      if (e.pointerType === "touch") return;
      pt.tx = e.clientX / this.w * 2 - 1; pt.ty = e.clientY / this.h * 2 - 1;
      pt.cx = e.clientX; pt.cy = e.clientY;
      pt.free = !(e.target.closest && e.target.closest("a, button, video, .card, footer"));
    });
    on(window, "wheel", skip); on(window, "keydown", skip);
    // a finger: dragging sideways nudges the view (scrolling is left alone)
    let sx = 0, sy = 0;
    on(window, "touchstart", e => { skip(); sx = e.touches[0].clientX; sy = e.touches[0].clientY; });
    on(window, "touchmove", e => {
      wake();
      const t = e.touches[0];
      pt.dragX = clamp((t.clientX - sx) / this.w * 2.4, -1, 1);
      pt.dragY = clamp((t.clientY - sy) / this.h * 1.2, -1, 1);
      // a finger that moves more than 10 px is scrolling, not pressing
      if (this._tp && Math.hypot(t.clientX - this._tp.x, t.clientY - this._tp.y) > 10) this._cancelTouchPress();
    });
    const endTouch = () => { pt.dragX = 0; pt.dragY = 0; };
    on(window, "touchend", endTouch); on(window, "touchcancel", endTouch);
    // tilting the phone, where the browser gives it without asking
    if (this.coarse && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function") {
      on(window, "deviceorientation", e => {
        if (e.gamma == null || e.beta == null) return;
        pt.tiltX = clamp(e.gamma / 28, -1, 1); pt.tiltY = clamp((e.beta - 50) / 28, -1, 1);
      });
    }

    // pressing the hero object. A mouse presses at once; a finger only after 150 ms without scrolling
    // (or on a quick tap), so a scroll that starts on the object never makes it rush.
    on(window, "pointerdown", e => {
      wake();
      if (this.introOn) { this.skipIntro(); return; }      // a press during the opening jumps to its end
      if (e.button || !this.scene || this.still) return;
      if (e.target.closest && e.target.closest("a, button, video, .card, footer, nav")) return;
      if (!this._inHit(e.clientX, e.clientY)) return;
      if (e.pointerType === "touch") {
        this._cancelTouchPress();
        this._tp = { x: e.clientX, y: e.clientY };
        this._tpTimer = setTimeout(() => { if (this._tp) { this._tp = null; this._pressStart(); } }, 150);
      } else this._pressStart();
    });
    const up = () => {
      if (this._tp) { this._cancelTouchPress(); this._pressStart(); }      // a quick tap still pulses
      this._release();
    };
    on(window, "pointerup", up);
    on(window, "pointercancel", () => { this._cancelTouchPress(); this._release(); });
    on(window, "blur", () => { this._cancelTouchPress(); this._release(); });

    on(window, "scroll", () => { this.scrollY = window.scrollY; wake(); if (this.introOn && this.scrollY > 24) this.skipIntro(); });
    this.scrollY = window.scrollY;

    // pause when nobody can see it
    // Coming forward again (or for the first time, when the page was opened in a background tab): the browser's
    // first second is slow whatever is drawn (10 to 16 frames, measured), and the quality check read that as a weak
    // device and dropped up to five steps for most of a minute. So the check starts afresh and waits 1.5 s.
    on(document, "visibilitychange", () => {
      if (document.hidden) this.stop();
      else { this._resetProbe(false); this._grace = performance.now() + 1500; this.start(); }
    });
    if ("ResizeObserver" in window) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.canvas); this._ro.observe(document.body);
    }
    on(window, "resize", () => this.resize());
    // the words change width when their fonts arrive, and the blocks the scene is placed by move with them
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.disposed) this.resize(); });
    this._watchRatio();

    on(this.canvas, "webglcontextlost", e => { e.preventDefault(); this.stop(); this.lost = true; if (this.onLost) this.onLost(); }, false);
    // (main.js listens for the return and starts a new engine)
  }

  // the pixel ratio changes when the window moves to another screen, or with browser zoom
  _watchRatio() {
    if (this._mq) this._mq.removeEventListener("change", this._mqf);
    this._dprSeen = window.devicePixelRatio || 1;
    this._mq = matchMedia("(resolution: " + this._dprSeen + "dppx)");
    this._mqf = () => { this._watchRatio(); this.resize(); };
    this._mq.addEventListener("change", this._mqf);
  }

  _pressStart() {
    if (!this.scene || this.still) return;
    this.holding = true; this.root.classList.add("pressing");
    if (this.scene.pulse) this.scene.pulse();
  }
  _release() {
    if (!this.holding) return;
    this.holding = false; this.root.classList.remove("pressing");
    if (this.scene && this.scene.release) this.scene.release();
  }
  _cancelTouchPress() { this._tp = null; clearTimeout(this._tpTimer); }

  _inHit(x, y) {
    const h = this.hit; if (!h.rx) return false;
    const dx = (x - h.x) / h.rx, dy = (y - h.y) / h.ry;
    return dx * dx + dy * dy < 1;
  }

  /* ---------- size and quality ---------- */

  resize() {
    if (this.disposed) return;
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1, dprChanged = dpr !== this._dpr;
    // a phone's address bar showing or hiding changes only the height a little: keep the buffer as it is
    const barOnly = this.coarse && w === this.w && Math.abs(h - this.h) < 140 && !dprChanged && this.h > 1;
    if (!barOnly && (w !== this.w || h !== this.h || dprChanged)) {
      this.w = w; this.h = h; this._dpr = dpr;
      const area = clamp(w * h / (1366 * 768), 0.35, 1.25);
      this.sizeDensity = this.coarse ? 1 : Math.sqrt(area);
      this.stars.geometry.setDrawRange(0, Math.round(this._starN * Math.min(1, this.sizeDensity)));
      this._applyLevel();
    }
    this.viewH = window.innerHeight;
    this.camera.aspect = this.w / this.h;
    this.fov = this.w / this.h < 0.8 ? 50 : 40;
    this.camera.fov = this.fov + this.fovKick;
    this.camera.updateProjectionMatrix();
    this.focal = (this.h / 2) / Math.tan(this.fov * Math.PI / 360);     // CSS pixels per world unit at distance 1
    this.sky.uAspect.value = this.w / this.h;

    const sy = window.scrollY;
    // where the hero object stands (the empty block at the top of the first screen)
    const st = document.getElementById("stage");
    if (st) {
      const r = st.getBoundingClientRect();
      this.stage = { x: r.left + r.width / 2, y: r.top + sy + r.height / 2, w: r.width, h: r.height };
    }
    const top = document.querySelector(".top");
    this.safeTop = (top ? top.getBoundingClientRect().bottom + sy : 88) + 24;
    // the stops of the scroll journey: the middle of each marked block
    const els = document.querySelectorAll("[data-stop]"), doc = document.documentElement.scrollHeight, vh = this.viewH;
    const stops = [];
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      let c = i === 0 ? vh / 2 : r.top + sy + r.height / 2;
      if (i === els.length - 1) c = doc - vh / 2;
      c = clamp(c, vh / 2, Math.max(vh / 2, doc - vh / 2));
      if (i && c <= stops[i - 1]) c = stops[i - 1] + 1;
      stops.push(c);
    }
    this.stops = stops.length ? stops : [vh / 2];
    // the quiet place before the footer: where it stands on the screen once the page is scrolled to its end
    const coda = document.querySelector(".coda");
    if (coda) { const r = coda.getBoundingClientRect(); this.end = { y: r.top + sy + r.height / 2 - Math.max(0, doc - vh), h: r.height }; }
    else this.end = { y: vh * 0.4, h: vh * 0.5 };
    // the content boxes for the mask, in page coordinates (offsets, so a card still floating in does not count)
    this._maskEls = [];
    for (const el of document.querySelectorAll(MASK_SEL)) {
      let x = 0, y = 0, n = el;
      while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      if (!el.offsetWidth) continue;
      const box = [x, y, x + el.offsetWidth, y + el.offsetHeight];
      // A heading that stays on screen beside its card (position: sticky in taste.css, "What you need." and
      // "Questions." on a wide screen): its box moves with the scroll, between the top and the bottom of its parent.
      // Stored as: where it stands unscrolled, its distance from the top of the screen while it sticks, and the page
      // y it may not pass. _updateMask works out where it is now. (offsetTop of a sticky box is where it is NOW,
      // so the unscrolled place is taken from the parent.)
      const cs = getComputedStyle(el), par = el.parentElement;
      if (cs.position === "sticky" && par) {
        let py = 0; n = par;
        while (n) { py += n.offsetTop; n = n.offsetParent; }
        const ps = getComputedStyle(par), h = el.offsetHeight;
        const y0 = py + (parseFloat(ps.borderTopWidth) || 0) + (parseFloat(ps.paddingTop) || 0) + (parseFloat(cs.marginTop) || 0);
        box[1] = y0; box[3] = y0 + h;
        box.push(parseFloat(cs.top) || 0, py + par.offsetHeight - (parseFloat(ps.borderBottomWidth) || 0) - (parseFloat(ps.paddingBottom) || 0));
      }
      this._maskEls.push(box);
    }
    // A still frame drawn straight after the buffer changed size was never shown in Safari's engine, version 18
    // (24 Dec 2026): the page is told, and draws the same frame once more a moment later (main.js, "SAFARI").
    if (this.scene && this.still) { this.renderOnce(); if (this.onStillResize) this.onStillResize(); } else this._redraw();
  }

  _applyRatio() {
    // a scene that is costly per pixel may ask for a lower ceiling
    const cap = this.scene && this.scene.ratioCap;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxRatio, cap || this.maxRatio);
    let budget = Math.sqrt(this.maxPixels / Math.max(1, this.w * this.h));
    if (!this.coarse && !cap) budget = Math.max(1, budget);     // thin lines stay at one buffer pixel per CSS pixel
    const base = Math.min(dpr, budget), L = LEVELS[this.level];
    const ratio = this.still ? base : Math.max(base * L.ratio, Math.min(base, 1) * L.floor);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.w, this.h, false);
    this.stats.ratio = ratio;
    this.ratio = ratio;
    const bufH = this.h * ratio;
    this.u.uPx.value = bufH / 900;
    this.u.uRes.value.set(this.w * ratio, bufH);
    this._sizeTargets();
    this._blank = true;          // a new buffer is empty until something is drawn into it
  }

  // after a change of size or quality: draw at once, so an empty canvas is never shown (also while the reel plays)
  _redraw() { if (this._blank && this.running && this.scene && !this.lost) this._draw(0, 0, false); }

  _applyLevel() {
    this._applyRatio();
    this.density = this.baseDensity * this.sizeDensity * (this.still ? 1 : LEVELS[this.level].grains);
    this.tier = this.level >= 5 || this.density < 0.4 ? "low" : this.level <= 2 && this.density >= 0.75 ? "high" : "medium";
    if (this.densityS === undefined || this.still || !this.running) this.densityS = this.density;
    this.stats.level = this.level; this.stats.density = this.density; this.stats.tier = this.tier;
    if (this.scene && this.scene.quality) this.scene.quality(this.density, this.level, this.tier);
  }

  _resetProbe(all) {
    this._skip = 2;              // the first frames after a start, a return or a switch are not the scene's fault
    this._pAcc = 0; this._pN = 0; this._pT = 0; this._first = true; this._slow = 0; this._fast = 0;
    this._trial = null;
    if (all) { this._vs = []; this._vsync = 0; this._lastUp = 0; this._upWait = 10000; this._lastDown = 0; this._unhelped = 0; this._noDown = 0; }
  }

  // Frame-time probe. It learns the display interval first (a 30 Hz battery saver is not "slow"),
  // jumps straight to the step that fits when the first short window is far too slow, then steps one level
  // at a time, down after two slow windows, and back up after two fast ones (at most once per 10 s).
  // It also asks whether stepping down helped: if TRIAL_STEPS steps in a row did not make frames at least 8%
  // shorter, the slowness is not the picture's fault (a throttled tab, a busy page), so the quality is given
  // back and no step down is tried for NO_DOWN_MS (doubling each time, up to two minutes).
  // While an opening plays (_holdUntil) only the first, emergency jump may change the picture.
  _probe(ms, now) {
    if (now < (this._grace || 0)) return;      // the tab has just come forward (see _bind, visibilitychange)
    if (this._skip > 0) { this._skip--; return; }
    if (!this._vsync) {
      this._vs.push(ms);
      if (this._vs.length >= 60) {
        const s = this._vs.slice().sort((a, b) => a - b), p10 = s[6];
        let v = REFRESH[0];
        for (const r of REFRESH) if (r <= p10 * 1.08) v = r;
        this._vsync = v; this.stats.vsync = v;
      }
    }
    // each sample is clamped to 100 ms; a window closes after 20 (first) or 60 frames, or sooner on a very
    // slow device (2 s or 4 s of real time with at least 3 or 5 frames), so a phone at 1 fps adapts too
    this._pAcc += Math.min(ms, 100); this._pN++; this._pT += ms;
    const enough = this._first ? this._pN >= 20 || (this._pN >= 3 && this._pT > 2000) : this._pN >= 60 || (this._pN >= 5 && this._pT > 4000);
    if (!enough) return;
    // the window's mean, with each sample clamped, but never much less than the real mean (itself capped at 100 ms)
    // (headless and some phones deliver a slow frame as one long and one very short interval)
    const raw = this._pT / this._pN, avg = Math.max(this._pAcc / this._pN, Math.min(raw, 100) * 0.9); this.stats.rawMs = raw;
    this._pAcc = 0; this._pN = 0; this._pT = 0;
    this.stats.ms = avg;
    const max = LEVELS.length - 1, vs = this._vsync || 16.67;
    const to = L => { this.level = L; this._slow = 0; this._fast = 0; this._applyLevel(); this._skip = 2; };
    if (this._first) {
      this._first = false;
      if (avg > 2.2 * 16.67 && this.level < max) {
        // far too slow: straight to the step whose rough cost fits a 60 Hz frame
        const fit = LEVELS[this.level].cost * 16.67 * 1.15 / avg;
        let L = this.level + 1;
        while (L < max && LEVELS[L].cost > fit) L++;
        this._trial = { base: this.level, avg, n: TRIAL_STEPS };
        this._lastDown = now; to(L);
        return;
      }
    }
    // did the last steps down buy anything?
    if (this._trial && avg < this._trial.avg * HELPED) { this._trial = null; this._unhelped = 0; }
    const slow = avg > vs * SLOW && avg > 18, fast = avg < vs * FAST;
    this._slow = slow ? this._slow + 1 : 0;
    this._fast = fast ? this._fast + 1 : 0;
    if (now < this._holdUntil) return;
    if (this._slow >= 2) {
      if (this._trial && this._trial.n >= TRIAL_STEPS) {
        // they bought nothing: give the quality back, and leave it alone for a while
        const back = this._trial.base;
        this._trial = null; this._unhelped++;
        this._noDown = now + Math.min(120000, NO_DOWN_MS * Math.pow(2, this._unhelped - 1));
        to(back);
      } else if (this.level < max && now >= this._noDown) {
        // a step up that did not hold: wait longer before the next try
        if (this._lastUp && now - this._lastUp < 20000) this._upWait = Math.min(this._upWait * 2, 120000);
        if (!this._trial) this._trial = { base: this.level, avg, n: 0 };
        this._trial.n++;
        this._lastDown = now; to(this.level + 1);
      }
    } else if (this._fast >= 2 && this.level > 0 && now - Math.max(this._lastUp, this._lastDown) > this._upWait) {
      this._trial = null; this._lastUp = now; to(this.level - 1);
    }
  }

  /* ---------- helpers for the scenes ---------- */

  // value of a list of keys (one per scroll stop) at journey position j, eased between stops
  key(list, j) {
    const n = list.length - 1, x = clamp(j, 0, n), i = Math.min(n - 1, Math.floor(x));
    return list[i] + (list[i + 1] - list[i]) * smooth(x - i);
  }

  // camera distance at which a box of half-size (hw, hh) fills a screen box of (sw, sh) pixels
  fit(hw, hh, sw, sh) { return Math.max(hw / (sw / 2), hh / (sh / 2)) * this.focal; }

  // the point of the screen (CSS pixels) where the camera's centre line lands
  anchor(x, y) {
    this.ax = x; this.ay = y;
    this.camera.setViewOffset(this.w, this.h, this.w / 2 - x, this.h / 2 - y, this.w, this.h);
    this.sky.uGlowPos.value.set(x / this.w, 1 - y / this.h);
  }

  /* ---------- the loop ---------- */

  start() {
    if (this.running || this.still || this.lost || this.disposed || document.hidden || !this.scene) return;
    this.running = true; this._asleep = false; this._last = performance.now(); this._acc = 0; this._skip = 2;
    this._raf = requestAnimationFrame(this.frame);
  }

  stop() { this.running = false; this._asleep = false; cancelAnimationFrame(this._raf); }

  // E.quiet (main.js sets it): the sample reel is playing. While it is, and nothing has moved for IDLE_MS, the loop
  // sleeps (see frame). It wakes on the next input (_bind) and the moment the reel stops.
  get quiet() { return this._quiet; }
  set quiet(v) { this._quiet = !!v; if (!this._quiet) this._wake(); }

  // asleep: the loop is on (running) but has asked for no next frame. This asks for one again.
  _wake() {
    if (!this._asleep || !this.running) return;
    this._asleep = false;
    this._raf = requestAnimationFrame(this.frame);
  }

  setStill(still) {
    this.still = still; this._applyLevel();
    if (still) { this.stop(); this.renderOnce(); } else this.start();
  }

  renderOnce() {
    if (!this.scene || this.lost || this.disposed) return;
    this.j = 0; this.jS = 0; this.press = 0;
    this.pt.x = 0; this.pt.y = 0;
    // a still belongs to the first screen and scrolls away with it: draw it as if the page stood at its top
    const sy = this.scrollY; this.scrollY = 0;
    this._draw(0, 0, true);
    this.scrollY = sy;
  }

  frame(now) {
    if (!this.running) return;
    const ms = Math.max(0, now - this._last); this._last = now;
    this._acc += ms;
    // nothing has moved for a while: below the first screen draw every other frame; while the reel plays, nothing
    const idle = now - this._input > IDLE_MS;
    const mode = !idle ? "" : this._quiet ? "quiet" : (this.jS || 0) > 0.6 ? "half" : "";
    if (mode !== this.stats.mode) { this.stats.mode = mode; this._skip = Math.max(this._skip, 2); }
    // Quiet: nothing is drawn, so no next frame is asked for either. (Asking 60 times a second for a frame that draws
    // nothing still made the browser do a full frame of work each time, beside a playing video.) _wake() starts it again.
    if (mode === "quiet") { this._asleep = true; return; }
    this._raf = requestAnimationFrame(this.frame);
    if (mode === "half" && (this._half = !this._half)) return;
    const real = this._acc; this._acc = 0;
    if (!this.scene) return;
    this._draw(Math.min(real / 1000, 0.1), Math.min(real / 1000, 0.5), false);
    this.stats.frames++;
    if (!mode) { this._probe(real, now); this._redraw(); }
  }

  _draw(dt, rdt, still) {
    if (!this.scene) return;
    const pt = this.pt;
    this.time += dt; this.u.uTime.value = this.time;
    this.u.uRealTime.value += rdt;

    if (!still) {
      // pointer, eased; tilt and drag join it on a phone
      const k = 1 - Math.exp(-dt * 3.2);
      const tx = clamp(pt.tx + pt.tiltX + pt.dragX, -1, 1), ty = clamp(pt.ty + pt.tiltY + pt.dragY, -1, 1);
      pt.x += (tx - pt.x) * k; pt.y += (ty - pt.y) * k;

      // scroll journey: 0 at the first stop, 1 at the second, and so on
      const s = this.scrollY + this.viewH / 2, st = this.stops;
      let j = 0;
      for (let i = 0; i < st.length - 1; i++) {
        if (s >= st[i]) j = i + clamp((s - st[i]) / (st[i + 1] - st[i]), 0, 1);
      }
      this.j = j;
      if (this.jS === undefined) this.jS = j;
      this.jS += (j - this.jS) * (1 - Math.exp(-dt * 5));
      const v = dt > 0 ? (this.scrollY - this._lastScroll) / dt : 0;
      this._lastScroll = this.scrollY;
      this.scrollV += (v - this.scrollV) * (1 - Math.exp(-dt * 8));

      // press and hold
      this.press += ((this.holding ? 1 : 0) - this.press) * (1 - Math.exp(-dt * (this.holding ? 2.4 : 3.5)));
    }

    // a quality step arrives softly: the particle share and the glow are eased
    const glow = this._glowWanted() ? 1 : 0;
    if (still || dt <= 0) { this.densityS = this.density; this._glow = glow; }
    else {
      this.densityS += (this.density - this.densityS) * (1 - Math.exp(-dt / GRAIN_FADE));
      if (Math.abs(this.density - this.densityS) < 0.004) this.densityS = this.density;
      this._glow += (glow - this._glow) * (1 - Math.exp(-dt / GLOW_FADE));
      if (Math.abs(glow - this._glow) < 0.004) this._glow = glow;
    }

    this.stageY = this.stage.y - this.scrollY;      // the stage scrolls with the page
    this.camera.fov = this.fov + this.fovKick;
    this.camera.updateProjectionMatrix();
    this._updateMask();
    const f = this._f || (this._f = {});
    f.dt = dt; f.rdt = rdt; f.time = this.time; f.j = this.jS || 0; f.px = pt.x; f.py = pt.y; f.cx = pt.cx; f.cy = pt.cy; f.overObject = pt.over;
    f.press = this.press; f.holding = this.holding; f.scrollV = this.scrollV; f.still = still;
    f.tier = this.tier; f.level = this.level; f.density = this.density; f.densityS = this.densityS;
    this.scene.update(f);
    if (this.camera.fov !== this.fov + this.fovKick) { this.camera.fov = this.fov + this.fovKick; this.camera.updateProjectionMatrix(); }

    this.camera.updateMatrixWorld();
    this.starU.uCam.value.copy(this.camera.position);
    this.starU.uDrift.value.set(0, -this.scrollY * 0.012, 0);
    this.sky.uPar.value.set(this.camera.position.x * 0.02, this.camera.position.y * 0.02 - this.scrollY * 0.00012);
    const H = this._hole;
    this.starU.uHoleR.value = H.r * this.ratio;
    this.starU.uHoleC.value.set(H.x * this.ratio, (this.h - H.y) * this.ratio);
    this.u.uProj.value = this.focal * this.ratio;

    // is the pointer over the object? (for the cursor ring)
    if (!still && pt.cx >= 0) {
      const over = pt.free && this._inHit(pt.cx, pt.cy);
      if (over !== pt.over) { pt.over = over; this.root.classList.toggle("over-object", over); }
    }
    this._render();
    this._blank = false;
    this.stats.drawn++;
  }

  // up to nine content boxes that are on screen now, in buffer pixels (origin bottom left)
  _updateMask() {
    const m = this.u.uMask.value, r = this.ratio, sy = this.scrollY, vh = this.h;
    let n = 0;
    for (const b of this._maskEls) {
      let top = b[1];
      if (b.length > 4) top = Math.max(top, Math.min(sy + b[4], b[5] - (b[3] - b[1])));      // a sticky heading (see resize)
      const t = top - sy, bt = t + b[3] - b[1];
      if (bt < 0 || t > vh) continue;
      m[n].set(b[0] * r, (vh - bt) * r, b[2] * r, (vh - t) * r);
      if (++n >= MASK_N) break;
    }
    this.u.uMaskN.value = n;
    this.u.uMaskSoft.value = 40 * r;
  }

  _render() {
    const R = this.renderer, cam = this.camera, s = this.scene;
    const low = s && s.renderScale && s.renderScale < 1;
    // 1. the low-resolution layer, into its own target (transparent, premultiplied)
    if (low) {
      cam.layers.set(1);
      R.setRenderTarget(this._lowRT); R.setClearColor(0x000000, 0); R.clear();
      R.render(this.world, cam);
      R.setClearColor(0x000000, 1);
      this._lowMesh.renderOrder = s.lowResOrder !== undefined ? s.lowResOrder : 10;
    }
    this._lowMesh.visible = !!low;
    cam.layers.set(0);
    if (!low) cam.layers.enable(1);
    // 2. the picture, straight to the screen, or through the bloom
    const bloom = s && s.bloom > 0 && this._glow > 0;
    this._lensMesh.visible = !bloom;      // with the bloom, its last pass lays the vignette and the grain
    if (!bloom) { R.setRenderTarget(null); R.render(this.world, cam); return; }
    const P = this._bloomKit();
    R.setRenderTarget(P.main); R.render(this.world, cam);
    const qa = P.a.width, qb = P.a.height;
    P.quad.material = P.blur;
    P.blurU.tSrc.value = P.main.texture; P.blurU.uDir.value.set(1 / qa, 0); P.blurU.uThr.value = 0.32;
    R.setRenderTarget(P.a); R.render(P.scene, P.cam);
    P.blurU.tSrc.value = P.a.texture; P.blurU.uDir.value.set(0, 1 / qb); P.blurU.uThr.value = 0;
    R.setRenderTarget(P.b); R.render(P.scene, P.cam);
    P.quad.material = P.comp;
    P.compU.tBase.value = P.main.texture; P.compU.tBloom.value = P.b.texture; P.compU.uAmt.value = s.bloom * this._glow;
    R.setRenderTarget(null); R.render(P.scene, P.cam);
  }

  /* ---------- the end ---------- */

  // Frees everything: listeners, observers, the scene, the targets and the WebGL context itself.
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.stop(); this._tok++;
    this._cancelTouchPress();
    for (const [t, e, f, o] of this._offs) t.removeEventListener(e, f, o);
    this._offs = [];
    if (this._ro) this._ro.disconnect();
    if (this._mq) this._mq.removeEventListener("change", this._mqf);
    this._drop(this.scene); this.scene = null;
    this.world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this._lowRT.dispose();
    if (this._post) { this._post.main.dispose(); this._post.a.dispose(); this._post.b.dispose(); this._post.blur.dispose(); this._post.comp.dispose(); this._post.quad.geometry.dispose(); }
    this.root.classList.remove("pressing", "over-object", "intro-fly");
    this.renderer.dispose();
    if (!this.lost) { try { this.renderer.forceContextLoss(); } catch (e) { /* already gone */ } }
  }
}
