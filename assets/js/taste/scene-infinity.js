// Scene 1, INFINITY: an infinity sign made of light.
// A twisted ribbon (a Moebius band laid along Bernoulli's figure of eight, so it truly has one side and no end)
// with a hot spine of light, a soft halo, thousands of particles streaming around it for ever, and a small
// star where the two strands cross. (On taste.html no letters stand in it: F E S and the eye are above the loop.)
// When the page opens: the camera starts deep in the star field, flies in fast, one light whips round the whole
// loop and the star flashes as it lands (THE OPENING, INTRO below). Only then does main.js show the words.
// Press it: one pulse of light races the whole loop and comes home to the star (the same pulse, at its own pace).
// Hold it: the loop charges (it tightens, turns faster, the core gets hotter); let go after a while and it fires.
// Scroll: it recedes and flies to the reel, then the camera passes through one of its lobes, then it stands
// behind the last two cards, then it comes home.

const TAU = Math.PI * 2;

// THE OPENING (tune here). It plays once per page load; a press, a key or a scroll jumps to its end.
const INTRO = {
  total: 1.6,      // seconds from the first frame to the landing (the star's flash). main.js lights the eye then, and shows the words
  fly: 1.1,        // seconds the camera travels; what is left of "total" is the light coming home
  eyeAt: 0.95,     // the second at which the eye and the letters above the loop begin to appear (the camera is home by then)
  far: 14,         // the camera starts this many times further away than its resting place
  lens: 18,        // degrees of extra field of view at the start: a wide rush that narrows as it lands
  swing: 0.7,      // radians the loop is turned away at the start
  bank: -0.5,      // radians it is rolled at the start
  tip: 0.35,       // radians it is tipped back at the start
  whipAt: 0.35,    // the second at which the light leaves the crossing
  whip: 1.25,      // seconds its lap takes, so it is home at "total" (a pressed pulse takes LAP)
  rise: 0.18,      // seconds for the light to come up at the very start
  shutter: 0.03,   // star streaks: the seconds of flight one streak shows
  beacon: 1.5      // how much brighter the star is at the very start (it is the point of light the camera flies towards)
};
// THE NEST (taste.html, tune here): how the loop stands under the eye on the first screen
const LIFT = 0.85;       // how far the two loops are lifted at their far ends, in the sign's own units (it is 4 units to each side)
const NEST = {
  tilt: -0.12,           // radians the sign leans back on the first screen (less than before, so the loops stand taller)
  band: 0.16,            // half the width of the band there: a fine band, so the loop reads as one line under the eye
  line: 0.25,            // width of the bright line along the middle there, in the sign's units (0.08 elsewhere)
  lineGlow: 1.3,         // how much brighter that line is there
  sway: 0.45,            // share of its usual slow turning it keeps there, so the nest stays in place
  halo: 0.75,            // share of the soft halo it keeps there: the space between eye and loop stays dark
  haloSize: 0.95,        // size of the halo's sprites there (2 elsewhere)
  dust: 0.42,            // share of the loose dust it keeps there (24 Dec: was 0.15; more grains fly past the mark)
  white: 0.48            // how far the top of the sign goes towards white (0: all mint)
};
const LAP = 2.4;   // seconds a pressed pulse takes round the loop

const COMMON = /* glsl */`
#define TAU 6.2831853
uniform float uA, uDepth, uTwist, uFocus, uRange, uLift, uBlend, uNest;
uniform vec3 uPulse[3];
// Bernoulli's lemniscate, lifted in depth so the two strands pass over and under each other at the crossing
// taste.html: the two loops are lifted at their sides (uLift at the far ends, nothing at the crossing), so the dip
// between them is a V: the eye's lower point rests in it
float liftAt(float x) { return uLift * 0.5 * (1.0 - cos(3.14159265 * min(1.0, abs(x) / uA))); }
vec3 curve(float t) {
  float s = sin(t), c = cos(t), k = uA / (1.0 + s * s);
  return vec3(k * c, k * s * c + liftAt(k * c), uDepth * s);
}
// how high on the sign a point is: 0 at its lowest part, 1 at its top (the sign blends from mint below to nearly white above)
float upOf(vec3 C) { return clamp((C.y + 1.05) / (2.33 + uLift), 0.0, 1.0) * uBlend; }
// centre C, the direction across the ribbon W and its normal R. The ribbon makes half a turn per loop.
void frame(float t, out vec3 C, out vec3 W, out vec3 R) {
  C = curve(t);
  vec3 T = normalize(curve(t + 0.012) - curve(t - 0.012));
  vec3 N0 = normalize(cross(vec3(0.0, 0.0, 1.0), T));
  vec3 B0 = cross(T, N0);
  float th = t * 0.5 + uTwist;
  W = cos(th) * N0 + sin(th) * B0;
  R = -sin(th) * N0 + cos(th) * B0;
}
// a pulse of light: a sharp head and a long tail behind it (x: place on the loop 0..1, y: strength)
float pulseAt(float ph) {
  float g = 0.0;
  for (int i = 0; i < 3; i++) {
    float d = ph - uPulse[i].x; d -= floor(d + 0.5);
    g += uPulse[i].y * (d >= 0.0 ? exp(-d * d * 6000.0) : exp(d * 14.0));
  }
  return g;
}
// 1 near the camera, 0 far behind the loop's centre
float nearOf(float depth) { return smoothstep(uFocus + uRange, uFocus - uRange, depth); }
// at the crossing, the strand that is further away is half hidden by the one in front of it
// (taste.html has no letters in the crossing, so nothing else steps back there; and the loop is whole from the first
// frame: the old stroke-by-stroke draw-in, drawnAt(), is gone from this copy)
float hiddenAt(vec3 C, vec4 mv) {
  vec4 m = modelViewMatrix * vec4(C.xy, -C.z, 1.0);
  float r2 = dot(C.xy, C.xy);
  return exp(-r2 * 5.0) * smoothstep(0.0, 0.3, m.z - mv.z);
}`;

export function create(E) {
  const T = E.THREE, P = E.pal;
  const group = new T.Group();
  const MASK = E.maskGLSL;          // keeps the light low behind headings, cards, small print and the phone
  const pulses = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const pAge = [-1, -1, -1];          // seconds since each pulse started (-1: idle)
  const pDur = [LAP, LAP, LAP];       // seconds each takes for its lap
  const U = Object.assign({
    uA: { value: 4 }, uLift: { value: LIFT }, uBlend: { value: 1 }, uHaloSize: { value: 2 }, uSpineW: { value: 0.08 }, uNest: { value: 1 }, uCross: { value: new T.Vector3() }, uMaxPx: { value: 56 }, uDepth: { value: 0.9 }, uTwist: { value: 0 }, uHalfW: { value: 0.36 },
    uPhase: { value: 0 }, uRush: { value: 0 }, uPulse: { value: pulses },
    uTime: E.u.uTime, uExposure: E.u.uExposure, uProj: E.u.uProj, uRes: E.u.uRes, uLowScale: E.u.uLowScale,
    uFocus: { value: 16 }, uRange: { value: 1.8 }, uAperture: { value: 0.05 },
    uPtr: { value: new T.Vector2(9, 9) }, uPtrOn: { value: 0 }, uAspect: { value: 1 },
    uPar: { value: new T.Vector2() }, uKeep: { value: new T.Vector2(1, 1) },
    uSpine: { value: 1 }, uSpinePx: { value: 5 }, uMaskDim: { value: 0.8 },
    uStarR: { value: 1 }, uStar: { value: 0 }, uFlash: { value: 0 }, uHalo: { value: 1 },
    uTeal: { value: P.teal }, uGreen: { value: P.green }, uCream: { value: P.cream }, uDeep: { value: P.deep }, uIce: { value: P.ice }
  }, E.maskUniforms());

  /* ---------- 1. the ribbon: two fine edge wires and lanes of travelling light ---------- */
  const SEG = 720, rp = new Float32Array((SEG + 1) * 2 * 3), ri = [];
  for (let i = 0; i <= SEG; i++) {
    rp.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6);
    if (i < SEG) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const strip = new T.BufferGeometry();
  strip.setAttribute("position", new T.BufferAttribute(rp, 3));
  strip.setIndex(ri);

  const ptrGLSL = /* glsl */`
    uniform vec2 uPtr; uniform float uPtrOn, uAspect;
    float ptrAt(vec4 clip) {
      vec2 dn = (clip.xy / clip.w - uPtr) * vec2(uAspect, 1.0);
      return exp(-dot(dn, dn) * 28.0) * uPtrOn;
    }`;

  const ribbon = new T.Mesh(strip, E.glow({
    uniforms: U, side: T.DoubleSide,
    vertexShader: COMMON + ptrGLSL + /* glsl */`
      uniform float uHalfW;
      varying vec2 vUv; varying float vPulse, vNear, vHid, vFace, vPtr, vUp;
      void main() {
        vec3 C, W, R; frame(position.x * TAU, C, W, R);
        vUv = position.xy; vPulse = pulseAt(position.x); vUp = upOf(C);
        vec3 p = C + W * position.y * uHalfW;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNear = nearOf(-mv.z);
        vHid = hiddenAt(C, mv);
        // a band seen edge-on would stack all its lanes into one hot line: let it fade instead
        vFace = abs(dot(normalize(normalMatrix * R), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
        vPtr = ptrAt(gl_Position);
      }`,
    fragmentShader: MASK + /* glsl */`
      uniform float uPhase, uExposure, uMaskDim, uNest; uniform vec3 uTeal, uGreen, uCream, uDeep;
      varying vec2 vUv; varying float vPulse, vNear, vHid, vFace, vPtr, vUp;
      float hash(float n) { return fract(sin(n) * 43758.5453123); }
      float pnoise(float x, float per, float seed) {
        float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(hash(mod(i, per) * 12.9898 + seed), hash(mod(i + 1.0, per) * 12.9898 + seed), f);
      }
      void main() {
        float u = vUv.x, av = abs(vUv.y);
        float edge = exp(-pow((1.0 - av) * 11.0, 2.0));
        float lv = av * 5.0, li = floor(lv), lf = fract(lv) - 0.5;
        float line = exp(-lf * lf * 46.0);
        // on each lane, a few long runs of light with a bright head, each lane at its own pace
        float per = 4.0 + li, sp = 1.0 + mod(li * 2.0, 3.0) * 0.6;
        float x = u * per - uPhase * sp * per;
        float cell = mod(floor(x), per), f = fract(x);
        float on = step(0.62, hash(cell * 12.9898 + li * 3.7));
        float run = on * pow(f, 6.0) * (1.0 - smoothstep(0.95, 1.0, f));
        float shimmer = 0.65 + 0.35 * pnoise(u * 90.0 + uPhase * 60.0, 90.0, li);
        float sheen = pnoise(u * 6.0 - uPhase * 6.0, 6.0, 2.0);
        float I = edge * (0.2 + 0.3 * sheen) + line * (0.035 + 1.25 * run) * shimmer * 0.7 + 0.01 + 0.022 * sheen * (1.0 - av);
        I *= mix(0.3, 1.0, vFace);
        I *= mix(0.3, 1.2, vNear) * (1.0 - 0.93 * vHid);
        I *= 1.0 + 4.0 * vPulse * (0.4 + run + edge);
        I *= 1.0 + 1.3 * vPtr;
        // far light is deep green, near light warms towards cream
        vec3 col = mix(mix(uDeep * 2.2, uGreen, 0.6), uTeal, smoothstep(0.0, 0.35, I) * (0.45 + 0.55 * vNear));
        col = mix(col, uCream, smoothstep(0.45, 1.4, I) * (0.4 + 0.6 * vNear) * (1.0 - 0.7 * uNest));
        col = mix(col, uCream, min(1.0, vPulse * 0.9 + vPtr * 0.4));
        col = mix(col, vec3(1.0), ${NEST.white.toFixed(2)} * vUp);
        I *= 1.0 - uMaskDim * contentMask(gl_FragCoord.xy);
        gl_FragColor = vec4(col * I * uExposure, 1.0);
      }`
  }));
  group.add(E.add(ribbon, 10));

  /* ---------- 2. the spine: a thin hot line of light along the middle, always facing the camera ---------- */
  const spine = new T.Mesh(strip, E.glow({
    uniforms: U, side: T.DoubleSide,
    vertexShader: COMMON + /* glsl */`
      uniform float uSpinePx, uSpineW, uProj; uniform vec2 uRes;
      varying float vV, vPulse, vNear, vHid, vUp;
      void main() {
        float t = position.x * TAU;
        vec3 C = curve(t);
        vec4 a = modelViewMatrix * vec4(C, 1.0), b = modelViewMatrix * vec4(curve(t + 0.01), 1.0);
        vec4 pa = projectionMatrix * a, pb = projectionMatrix * b;
        vec2 sa = pa.xy / pa.w * uRes, sb = pb.xy / pb.w * uRes;
        vec2 dir = normalize(sb - sa + 1e-4), perp = vec2(-dir.y, dir.x);
        float depth = max(-a.z, 0.05);
        float wpx = clamp(uSpineW * uProj / depth, 2.0, uSpinePx);
        pa.xy += perp * position.y * wpx * 2.0 / uRes * pa.w;
        vV = position.y; vPulse = pulseAt(position.x);
        vNear = nearOf(depth); vHid = hiddenAt(C, a); vUp = upOf(C);
        gl_Position = pa;
      }`,
    fragmentShader: MASK + /* glsl */`
      uniform float uExposure, uSpine, uMaskDim, uNest; uniform vec3 uTeal, uCream, uGreen;
      varying float vV, vPulse, vNear, vHid, vUp;
      void main() {
        float g = exp(-vV * vV * 10.0) + 0.22 * exp(-vV * vV * 2.2);
        float I = g * 0.5 * uSpine * mix(mix(0.2, 1.3, vNear), 0.9, uNest) * (1.0 - 0.96 * vHid * (1.0 - 0.75 * uNest));
        I *= 1.0 + 9.0 * vPulse;
        vec3 col = mix(mix(uGreen, uTeal, 0.5), mix(uTeal, uCream, 0.85), vNear);
        col = mix(col, uTeal, uNest);
        col = mix(col, uCream, min(1.0, vPulse));
        col = mix(col, vec3(1.0), ${NEST.white.toFixed(2)} * vUp);
        I *= 1.0 - uMaskDim * contentMask(gl_FragCoord.xy);
        gl_FragColor = vec4(col * I * uExposure, 1.0);
      }`
  }));
  // the strip's v runs -1..1: the spine uses it across its few pixels of width
  group.add(E.add(spine, 12));

  /* ---------- 3. the halo: large soft sprites along the loop, drawn at half size (they cannot fold) ---------- */
  const NH = 160, ht = new Float32Array(NH);
  for (let i = 0; i < NH; i++) ht[i] = (i + 0.5) / NH;
  const hg = new T.BufferGeometry();
  hg.setAttribute("position", new T.BufferAttribute(new Float32Array(NH * 3), 3));
  hg.setAttribute("aT", new T.BufferAttribute(ht, 1));
  const halo = new T.Points(hg, E.glow({
    uniforms: U,
    vertexShader: COMMON + /* glsl */`
      attribute float aT;
      uniform float uProj, uLowScale, uHalo, uHaloSize, uExposure; uniform vec3 uTeal, uGreen, uDeep, uCream;
      varying vec3 vCol;
      void main() {
        vec3 C = curve(aT * TAU);
        vec4 mv = modelViewMatrix * vec4(C, 1.0);
        float depth = max(-mv.z, 0.05), near = nearOf(depth), pulse = pulseAt(aT);
        float px = uHaloSize * uProj / depth;
        gl_PointSize = clamp(px, 2.0, 160.0) * uLowScale;
        // the sprites overlap about thirty deep, so each is faint; one that would be clamped gives back its light
        float a = 0.03 * uHalo * min(1.0, 160.0 / px) * mix(0.35, 1.25, near) * (1.0 - 0.6 * hiddenAt(C, mv));
        vCol = mix(mix(uDeep, uGreen, 0.7), uTeal, near) * a * (1.0 + 2.5 * pulse) * uExposure;
        vCol = mix(vCol, uCream * a * 2.0 * uExposure, min(1.0, pulse * 0.5));
        vCol = mix(vCol, vec3(max(vCol.r, max(vCol.g, vCol.b))), ${NEST.white.toFixed(2)} * upOf(C));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0;
        // alpha 0: the half-size layer is laid over the picture by adding light only
        gl_FragColor = vec4(vCol * exp(-r2 * 3.0) * (1.0 - smoothstep(0.7, 1.0, r2)), 0.0);
      }`
  }));
  group.add(E.lowRes(E.add(halo, 5)));

  /* ---------- 4. the particles: a stream on the ribbon, comets, far dust and a few near grains ---------- */
  const TAIL = 28, nComet = 26, nStream = 11000, nFar = 3800, nNear = 1900;   // 24 Dec: more comets, dust and near grains ("more particles flying over"); was 14, 9000, 2100, 700
  const N = nStream + nFar + nNear + nComet * TAIL;
  const aT = new Float32Array(N), aOff = new Float32Array(N * 3), aRnd = new Float32Array(N * 3), aKind = new Float32Array(N), aLag = new Float32Array(N), aCull = new Float32Array(N);
  const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.2; };
  let made = 0;
  const put = (kind, t, ox, oy, oz, lag) => {
    const i = made++;
    aT[i] = t; aOff[i * 3] = ox; aOff[i * 3 + 1] = oy; aOff[i * 3 + 2] = oz;
    aRnd[i * 3] = Math.random() * 2 - 1; aRnd[i * 3 + 1] = Math.random(); aRnd[i * 3 + 2] = Math.random();
    aKind[i] = kind; aLag[i] = lag; aCull[i] = Math.random();
  };
  // comets first (always drawn), then the rest shuffled so a shorter draw range thins every kind evenly
  for (let c = 0; c < nComet; c++) {
    const t = c / nComet + Math.random() * 0.03, ox = (Math.random() * 2 - 1) * 0.7, oy = gauss() * 0.08, r = Math.random() * 2 - 1, r2 = Math.random();
    for (let k = 0; k < TAIL; k++) {
      put(2, t, ox, oy, 0, k / (TAIL - 1));
      aRnd[(made - 1) * 3] = r; aRnd[(made - 1) * 3 + 2] = r2; aCull[made - 1] = 0;
    }
  }
  const rest = [];
  for (let i = 0; i < nStream; i++) rest.push(0);
  for (let i = 0; i < nFar; i++) rest.push(1);
  for (let i = 0; i < nNear; i++) rest.push(3);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const v = rest[i]; rest[i] = rest[j]; rest[j] = v; }
  for (const kind of rest) {
    if (kind === 0) put(0, Math.random(), Math.random() * 2 - 1, gauss() * 0.09, 0, 0);
    else if (kind === 1) put(1, Math.random(), gauss() * 3.2, gauss() * 3.2, -0.4 - Math.random() * 2.6, 0);      // far, behind the loop
    else put(3, Math.random(), gauss() * 7, gauss() * 6, 2.5 + Math.random() * 1.5, 0);                           // near, before it
  }
  const pg = new T.BufferGeometry();
  pg.setAttribute("position", new T.BufferAttribute(new Float32Array(made * 3), 3));
  pg.setAttribute("aT", new T.BufferAttribute(aT, 1));
  pg.setAttribute("aOff", new T.BufferAttribute(aOff, 3));
  pg.setAttribute("aRnd", new T.BufferAttribute(aRnd, 3));
  pg.setAttribute("aKind", new T.BufferAttribute(aKind, 1));
  pg.setAttribute("aLag", new T.BufferAttribute(aLag, 1));
  pg.setAttribute("aCull", new T.BufferAttribute(aCull, 1));
  const points = new T.Points(pg, E.glow({
    uniforms: U,
    vertexShader: COMMON + ptrGLSL + MASK + /* glsl */`
      attribute float aT, aKind, aLag, aCull; attribute vec3 aOff, aRnd;
      uniform float uHalfW, uPhase, uRush, uTime, uProj, uAperture, uExposure, uMaskDim, uMaxPx;
      uniform vec2 uPar, uKeep, uRes; uniform vec3 uTeal, uGreen, uCream, uIce, uDeep;
      varying vec3 vCol;
      void main() {
        float stream = step(aKind, 0.5), far = step(0.5, aKind) * step(aKind, 1.5), comet = step(1.5, aKind) * step(aKind, 2.5), nearL = step(2.5, aKind);
        float dust = far + nearL;
        // fewer to draw: the dust goes first, then the stream thins
        if (aCull > stream * uKeep.x + dust * uKeep.y + comet) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vCol = vec3(0.0); return; }
        float sp = stream * (1.0 + 0.3 * aRnd.x) + dust * (0.3 + 0.2 * aRnd.x) + comet * (2.0 + 0.6 * aRnd.x);
        float ph = fract(aT + uPhase * sp - aLag * (0.075 + 0.03 * uRush) * comet);
        float pulse = pulseAt(ph) * (stream + comet * 0.7);
        vec3 C, W, R; frame(ph * TAU, C, W, R);
        float wob = sin(ph * TAU * 3.0 + aRnd.z * 40.0 + uTime * 0.5) * 0.07;
        vec3 p = C + (W * aOff.x + R * (aOff.y + wob * (1.0 - dust))) * uHalfW + vec3(0.0, 0.0, aOff.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += uPar * (nearL * 0.6 - far * 0.25);
        float depth = max(-mv.z, 0.05);
        float vN = nearOf(depth);
        float hid = hiddenAt(C, mv) * (stream + comet);
        float blur = clamp(abs(depth - uFocus) * uAperture, 0.0, 1.0) * (1.0 - nearL);
        float r3 = aRnd.y * aRnd.y * aRnd.y;
        float size = stream * mix(0.02, 0.06, r3) + far * mix(0.016, 0.05, r3) + nearL * mix(0.08, 0.2, aRnd.y) + comet * mix(0.1, 0.035, sqrt(aLag));
        size *= (1.0 + 0.4 * pulse) * (1.0 + 3.0 * blur);
        float px = size * uProj / depth;
        float tw = 0.72 + 0.28 * sin(uTime * (0.8 + aRnd.z * 2.2) + aRnd.z * 61.0);
        float a = stream * 0.62 + far * 0.3 + nearL * mix(0.08, 0.15, aRnd.z) + comet * (0.42 * pow(1.0 - aLag, 2.5) + 0.9 * step(aLag, 0.001));
        a *= tw / (1.0 + 10.0 * blur * blur);
        a *= min(1.0, px * px / 3.2);
        a *= mix(0.32, 1.2, mix(vN, 1.0, nearL)) * (1.0 - 0.9 * hid);
        vec3 col = stream * mix(mix(uGreen, uTeal, 0.35 + 0.65 * vN), uCream, aRnd.y * aRnd.y * 0.6 * vN)
                 + far * mix(mix(uDeep * 2.5, uGreen, 0.5), uIce * 0.75, aRnd.z * 0.45)
                 + nearL * mix(uTeal, uIce, 0.45)
                 + comet * mix(uCream, mix(uTeal, uGreen, aLag), smoothstep(0.0, 0.35, aLag));
        col = mix(col, uCream, min(1.0, pulse * 1.2));
        gl_Position = projectionMatrix * mv;
        // the cursor: the stream parts a little around it and lights up
        float g = ptrAt(gl_Position) * (1.0 - dust);
        vec2 dn = (gl_Position.xy / gl_Position.w - uPtr) * vec2(uAspect, 1.0);
        gl_Position.xy += normalize(dn + 1e-5) / vec2(uAspect, 1.0) * g * 0.035 * gl_Position.w;
        col = mix(col, uCream, g * 0.5);
        // keep the light low behind the words
        vec2 fc = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uRes;
        a *= 1.0 - uMaskDim * contentMask(fc);
        col = mix(col, vec3(1.0), ${NEST.white.toFixed(2)} * upOf(C) * (stream + comet));
        vCol = col * a * (1.0 + 3.2 * pulse) * (1.0 + 1.5 * g) * uExposure;
        gl_PointSize = clamp(px, 1.5, uMaxPx);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0;
        float a = exp(-r2 * 4.2) * (1.0 - smoothstep(0.75, 1.0, r2));
        gl_FragColor = vec4(vCol * a, 1.0);
      }`
  }));
  group.add(E.add(points, 20));

  /* ---------- 5. the star at the crossing: a hot core, a teal bloom, a faint halo and a thin anamorphic streak ---------- */
  const sq = new T.BufferGeometry();
  sq.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  sq.setIndex([0, 1, 2, 0, 2, 3]);
  const star = new T.Mesh(sq, E.glow({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform float uStarR; uniform vec3 uCross; varying vec2 vQ;
      void main() {
        vec4 mv = modelViewMatrix * vec4(uCross, 1.0);
        vQ = position.xy * vec2(2.6, 1.0);
        mv.xy += vQ * uStarR;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uExposure, uStar, uFlash, uTime; uniform vec3 uTeal, uCream, uGreen;
      varying vec2 vQ;
      void main() {
        float r2 = dot(vQ, vQ);
        float breathe = 0.85 + 0.15 * sin(uTime * 1.5708);
        float core = exp(-r2 * 900.0) * (0.9 + 1.6 * uFlash);
        float bloom = exp(-r2 * 70.0) * (0.32 + 0.5 * uFlash) * breathe;
        float halo = exp(-r2 * 7.0) * (0.07 + 0.12 * uFlash) * breathe;
        float streak = exp(-vQ.y * vQ.y * 2600.0) * exp(-abs(vQ.x) * 1.6) * (0.12 + 0.3 * uFlash);
        float edge = 1.0 - smoothstep(0.85, 1.0, max(abs(vQ.x) / 2.6, abs(vQ.y)));
        vec3 col = uCream * core + mix(uTeal, uCream, 0.25) * bloom + mix(uGreen, uTeal, 0.6) * halo + mix(uTeal, uCream, 0.5) * streak;
        gl_FragColor = vec4(col * edge * uStar * uExposure, 1.0);
      }`
  }));
  group.add(E.add(star, 25));

  /* ---------- the journey ---------- */
  // one idea per scroll stop: 0 the first screen; 1 beside the reel, the light feeding the phone;
  // 2 the offers: the camera rides along the band; 3 share and give: large and quiet behind
  // both cards, its lobes showing left and right; 4 the end
  // dist: the camera's distance as a share of the first screen's (smaller is nearer, so the loop is larger). The last
  // number is the end of the page on a wide screen: 0.8, so the loop is about 360 px wide in the quiet block made
  // for it (at 1.25 it was about 230 px, lost on a laptop). It never outgrows that block: see dist[4] in update().
  // Phones use their own number there (1.12).
  const K = {
    dist: [1, 1, 1, 0.5, 0.8],
    rx: [NEST.tilt, -0.4, -0.3, -0.22, -0.36],
    ry: [0, 0, 0, 0, 0],
    exp: [1, 0.9, 1, 0.7, 0.95]
  };
  const AX = [0.5, 0.735, 0.5, 0.5, 0.5], AY = [0, 0.5, 0.5, 0.5, 0.5];
  const SIZE = [1, 0.5, 1, 1, 1];          // stop 1: the loop's half-width as a share of the screen width (set by layout)
  const dist = K.dist.slice();             // this frame's distances (stops 1, 3 and 4 depend on the layout)
  let moreW = 0.45;                        // stop 3: the loop's half-width, a share of the screen width
  let seenStops = null, phoneY = 384;       // phoneY: where the reel's phone stands on the screen at stop 1
  const pageBox = el => {
    let x = 0, y = 0, n = el;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  function layout() {
    seenStops = E.stops;
    const st = E.stops, vh = E.viewH, wide = E.w / E.h > 1;
    const top = i => (st[i] !== undefined ? st[i] - vh / 2 : 0);
    const phone = document.getElementById("phone");
    if (phone && phone.offsetWidth) {
      const b = pageBox(phone);
      AX[1] = (b.x + b.w / 2) / E.w;
      AY[1] = (b.y + b.h * 0.5 - top(1)) / vh;
      phoneY = AY[1] * vh;
      // wide: the loop reaches a little past both sides of the phone; upright: past the screen edges, like wings
      SIZE[1] = wide ? Math.min(0.3, (b.w * 1.25) / E.w) : 0.62;
    }
    const cards = document.querySelectorAll("#more .mini");
    if (cards.length && cards[0].offsetWidth) {
      const a = pageBox(cards[0]), b = pageBox(cards[cards.length - 1]);
      if (wide) {
        // behind both cards, wider than the two together
        AY[3] = (Math.min(a.y, b.y) + Math.max(a.y + a.h, b.y + b.h)) / 2 / vh - top(3) / vh;
        moreW = Math.min(0.49, ((b.x + b.w - a.x) / 2 + 210) / E.w);
        K.exp[3] = 0.72;
      } else {
        // its crossing in the gap between the two cards, its lobes reaching past their sides
        AY[3] = Math.min(0.8, Math.max(0.2, ((a.y + a.h + b.y) / 2 - top(3)) / vh)); K.exp[3] = 0.6;
      }
    }
  }

  const liftJS = x => LIFT * 0.5 * (1 - Math.cos(Math.PI * Math.min(1, Math.abs(x) / U.uA.value)));      // as liftAt in the shaders
  const curveJS = (t, out) => {
    const s = Math.sin(t), c = Math.cos(t), k = U.uA.value / (1 + s * s);
    return out.set(k * c, k * s * c + liftJS(k * c), U.uDepth.value * s);
  };
  // where the two strands cross on the screen (they pass at different depths, so with the sign tilted that is not its
  // centre): two or three Newton steps from the last answer. The star stands there.
  const cA = new T.Vector3(), cB = new T.Vector3(), cC = new T.Vector3(), cD = new T.Vector3();
  let tA = Math.PI / 2, tB = 3 * Math.PI / 2;
  const onScreen = (t, out) => { group.localToWorld(curveJS(t, out)).project(E.camera); out.x *= E.camera.aspect; return out; };
  function findCross() {
    const H = 0.01;
    for (let i = 0; i < 3; i++) {
      onScreen(tA, cA); onScreen(tB, cB); onScreen(tA + H, cC); onScreen(tB + H, cD);
      const ax = (cC.x - cA.x) / H, ay = (cC.y - cA.y) / H, bx = (cD.x - cB.x) / H, by = (cD.y - cB.y) / H;
      const ex = cB.x - cA.x, ey = cB.y - cA.y, det = by * ax - bx * ay;
      if (Math.abs(det) < 1e-6) break;
      tA += (ex * by - ey * bx) / det; tB += (ay * ex - ax * ey) / det;
    }
    if (!(Math.abs(tA - Math.PI / 2) < 0.6 && Math.abs(tB - 3 * Math.PI / 2) < 0.6)) { tA = Math.PI / 2; tB = 3 * Math.PI / 2; U.uCross.value.set(0, 0, 0); return; }
    // the middle of the two strands, along the line of sight
    U.uCross.value.copy(curveJS(tA, cA)).add(curveJS(tB, cB)).multiplyScalar(0.5);
  }
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), up = new T.Vector3(), orbit = new T.Vector3();
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  // the page's scroll position that belongs to journey position j (so the object moves with the eased journey)
  const scrollOf = j => {
    const st = E.stops, i = Math.max(0, Math.min(st.length - 2, Math.floor(j)));
    return st.length < 2 ? 0 : st[i] + (st[i + 1] - st[i]) * Math.min(1, j - i) - E.viewH / 2;
  };

  let flow = 0.06, pulseN = 0, twist = 0, flashT = 9, holdT = 0, ride = 0, ptrOn = 0, d = 16;
  const isPortrait = () => E.w / E.h <= 1;
  // the opening: t counts its seconds; whip is the pulse it fired; since: seconds since it landed
  const intro = { on: false, t: 0, whip: -1, since: 9, eye: false };

  // One pulse of light round the loop: it leaves fast and settles as it comes home (easeOut), the band turns half
  // a turn with it, and the star flashes when it is home. A press fires it at LAP seconds, the opening quicker.
  function fire(dur) {
    const i = pulseN++ % 3;
    pAge[i] = 0; pDur[i] = dur || LAP;
    pulses[i].set(0.25, 0, 0);       // it leaves from the crossing, where the two strands meet
    if (E.onPulse) E.onPulse(pDur[i], intro.on);      // the page lights the eye as the wave passes (main.js)
    return i;
  }

  // fewer particles to draw (the engine eases this share after a quality step, so the stream thins, it does not pop)
  let seenDensity = -1, dustKeep = 1;
  function thin(density) {
    seenDensity = density;
    const dd = Math.min(1, density);
    pg.setDrawRange(0, Math.max(2000, Math.round(made * Math.min(1, 0.25 + dd))));
    dustKeep = Math.min(1, Math.max(0.2, (dd - 0.3) / 0.5));
    U.uKeep.value.set(Math.min(1, Math.max(0.45, dd / 0.6)), dustKeep);
  }
  hg.setDrawRange(0, NH);

  return {
    group,
    ratioCap: 1.5,
    renderScale: 0.5,
    lowResOrder: 5,
    bloom: E.coarse ? 0 : 0.3,
    introLength: INTRO.total,
    intro() { intro.on = true; intro.t = 0; intro.whip = -1; intro.eye = false; },
    skip() {
      if (!intro.on) return;
      intro.t = INTRO.total;                                             // the camera is home
      if (!intro.eye) { intro.eye = true; if (E.onCue) E.onCue("eye"); }
      if (intro.whip >= 0 && pAge[intro.whip] >= 0) pAge[intro.whip] = pDur[intro.whip];   // so is the light: the star flashes
      else flashT = 0;
    },
    pulse() { fire(); holdT = 0; },
    release() { if (holdT > 0.6) fire(); holdT = 0; },
    update(f) {
      const t = f.time, dt = f.dt, wide = !isPortrait();
      if (seenStops !== E.stops) layout();
      if (E.densityS !== seenDensity) thin(E.densityS);

      // THE OPENING. fl runs from 1 (deep in the star field) to 0 (home): most of the way is covered early and the
      // camera settles into its resting place, like the light of a press. speed is the camera's, in world units a second.
      let fl = 0, flSpeed = 0, lit = 1;
      if (intro.on) {
        if (f.still || f.j > 0.3) intro.t = INTRO.total;      // no flight for a still, or a page opened further down
        intro.t += dt;
        if (intro.whip < 0 && intro.t >= INTRO.whipAt && intro.t < INTRO.total) intro.whip = fire(INTRO.whip);
        if (!intro.eye && intro.t >= INTRO.eyeAt) { intro.eye = true; if (E.onCue) E.onCue("eye"); }
        const k = Math.min(1, intro.t / INTRO.fly);
        fl = Math.pow(1 - k, 5); flSpeed = 5 * Math.pow(1 - k, 4) / INTRO.fly;
        lit = smooth(0, INTRO.rise, intro.t);
        if (intro.t >= INTRO.total) { intro.on = false; intro.since = 0; fl = 0; flSpeed = 0; lit = 1; E.landed(); }
      } else intro.since += dt;

      // the stream: always moving; held, it rushes, the band tightens and turns faster, the core gets hotter
      flow += ((0.06 + 0.26 * f.press) - flow) * (1 - Math.exp(-dt * 3));
      U.uPhase.value += flow * dt;
      U.uRush.value = f.press;
      if (f.holding) holdT += dt;
      twist += dt * (0.11 + 0.49 * f.press);
      let twistX = 0;
      for (let i = 0; i < 3; i++) {
        const p = pulses[i];
        if (pAge[i] < 0) { p.y = 0; continue; }
        pAge[i] += dt;
        // it leaves fast and settles as it comes home; the band makes half a turn with it; home, the star flashes
        const D = pDur[i], z = pAge[i], e = easeOut(Math.min(1, z / D));
        p.x = (0.25 + e) % 1;
        p.y = smooth(0, 0.1, z) * (1 - smooth(D * 5 / 6, D, z));
        twistX += Math.PI * e;
        if (z >= D) { pAge[i] = -1; p.y = 0; twist += Math.PI; twistX -= Math.PI; flashT = 0; }
      }
      U.uTwist.value = twist + twistX;
      flashT += dt;
      U.uFlash.value = 1.6 * Math.pow(Math.max(0, 1 - flashT / 0.6), 2) + 0.5 * f.press;
      const nestNow = 1 - smooth(0.08, 0.5, f.j);
      U.uSpine.value = 1 + 0.8 * f.press + 0.5 * ride + NEST.lineGlow * nestNow;
      U.uSpineW.value = 0.08 + (NEST.line - 0.08) * nestNow;
      U.uNest.value = nestNow;

      const j = f.j;
      ride = smooth(1.3, 1.85, j) * (1 - smooth(2.15, 2.7, j));
      const st = E.stage;
      const nest = 1 - smooth(0.08, 0.5, j);      // 1 on the first screen, where the loop stands under the eye; 0 once it is on its way
      const halfW = (wide ? 0.36 : 0.5) + (NEST.band - (wide ? 0.36 : 0.5)) * nest;
      U.uKeep.value.y = dustKeep * (1 - (1 - NEST.dust) * nest);
      U.uHalfW.value = halfW * (1 - 0.15 * f.press);

      // the pose: a slow tumble, the pointer (or the phone's tilt) leaning it a little
      const calm = 1 - (1 - NEST.sway) * nest;
      const sway = (wide ? 0.26 : 0.08) * (1 - 0.6 * Math.min(1, j)) * calm, pxk = (wide ? 0.3 : 0.15) * calm;
      group.rotation.set(
        E.key(K.rx, j) + Math.sin(t * 0.13) * 0.06 + f.py * (wide ? 0.16 : 0.1) + INTRO.tip * fl,
        E.key(K.ry, j) + Math.sin(t * 0.085) * sway + f.px * pxk + INTRO.swing * fl,
        (wide ? 0 : -0.06) + Math.sin(t * 0.07) * 0.04 + INTRO.bank * fl
      );
      group.updateMatrixWorld();

      // size: the first screen fits the stage (and stays under the header); stop 1 is sized against the phone
      // taste.html: the block #stage is exactly as wide as the loop's centre line (4 units to each side) and its middle
      // is the crossing. taste.css hangs it from the mark's box, so the eye's lower point rests in the dip between the loops.
      const d0 = E.fit(4.0, 0.001, Math.max(st.w, 40), 1e6);
      const dReel = E.fit(4.3, 1.9, E.w * SIZE[1] * 2, E.h * 2);
      dist[1] = dReel / d0;
      // the end (taste.html): sized against the quiet block before the footer, not against the first screen (whose stage
      // is taller on taste.html), so the loop stays inside that block and clear of the footer
      if (wide) { dist[3] = E.fit(4.3, 1.9, E.w * moreW * 2, E.h * 2) / d0; dist[4] = Math.max(K.dist[4], E.fit(4.3, 1.78, E.w, E.end.h * 0.92) / d0); }
      else { dist[3] = 0.8; dist[4] = 1.12; }
      // on its way to the reel it steps back a little, large and quiet behind the words, and opens around the phone
      const away = j < 1 ? Math.pow(Math.sin(Math.PI * j), 2) : 0;
      d = d0 * E.key(dist, j) * (1 + (wide ? 0.35 : 0.2) * away);
      // the opening: the same place, seen from far out; the stars it passes are drawn as streaks
      const dHome = d, apart = 1 + (INTRO.far - 1) * fl;
      d *= apart;
      E.starU.uWarp.value = dHome * (INTRO.far - 1) * flSpeed * INTRO.shutter;

      // the camera: an orbit in front of the loop, or (stop 2) riding along the band
      orbit.set(f.px * d * 0.07, -f.py * d * 0.04, d);
      E.fovKick = 16 * ride + INTRO.lens * fl;
      if (ride > 0.001) {
        // scrolling flies the camera into one lobe and through its eye: the lobe becomes a portal of light
        // around the cards, the stream circling it, and the visitor passes through
        const w = ride * ride * (3 - 2 * ride), rt = Math.min(1, Math.max(0, (j - 1.3) / 1.45));
        const lx = -2.45 + Math.sin(t * 0.21) * 0.12;
        v1.set(lx, liftJS(lx) + Math.sin(t * 0.17) * 0.1, 6.5 - 8 * rt); group.localToWorld(v1);      // (through the lifted loop's own middle)
        v2.set(lx + Math.sin(t * 0.13) * 0.4, liftJS(lx), -10); group.localToWorld(v2);
        up.set(0, 1, 0).transformDirection(group.matrixWorld).lerp(v3.set(0, 1, 0), 1 - w).normalize();
        E.camera.position.copy(orbit).lerp(v1, w);
        E.camera.up.copy(up);
        E.camera.lookAt(v3.set(0, 0, 0).lerp(v2, w));
      } else {
        E.camera.position.copy(orbit);
        E.camera.up.set(0, 1, 0);
        E.camera.lookAt(0, 0, 0);
      }
      const focus = d + (Math.max(1.6, Math.hypot(6.5 - 8 * Math.min(1, Math.max(0, (j - 1.3) / 1.45)), 1.9)) - d) * ride;
      U.uFocus.value = focus;
      U.uRange.value = 1.8 + 2.2 * ride;
      U.uAperture.value = (0.9 - 0.68 * ride) / focus;
      U.uMaxPx.value = 56 + (10 * E.ratio - 56) * ride;      // so close to the band the grains stay fine points of light
      U.uSpinePx.value = ((wide ? 4.5 : 3.5) + 6 * nest) * E.ratio;
      U.uAspect.value = E.w / E.h;
      U.uPar.value.set(f.px * 0.5, -f.py * 0.35);

      // where it stands on the screen
      // Until it is on its way it leaves with the first screen, above the words; then it dives under the words (kept low
      // behind them by the mask) and is at the phone early, so it rises into view together with it.
      // Towards the end it waits in the quiet block before the footer and comes up with the page.
      const endY = E.end.y + scrollOf(E.stops.length - 1) - scrollOf(j);
      const go = wide ? smooth(0.1, 0.52, j) : smooth(0.1, 0.6, j);
      const ax = wide ? (j < 1 ? 0.5 + (AX[1] - 0.5) * smooth(0.05, 0.5, j) : E.key(AX, j)) : 0.5;
      const home = Math.max(-220, E.stageY);
      const reelY = phoneY + (E.stops.length > 1 ? E.stops[1] - E.viewH / 2 - scrollOf(Math.min(j, 2)) : 0);
      const ay = j < 1 ? home + (reelY - home) * go
        : j < 2 ? reelY + (AY[2] * E.viewH - reelY) * smooth(1, 2, j)
          : j < 3 ? E.key(AY, j) * E.viewH : AY[3] * E.viewH + (endY - AY[3] * E.viewH) * smooth(3, 3.7, j);
      E.anchor(ax * E.w + (E.w / 2 - ax * E.w) * ride, ay + (E.h / 2 - ay) * ride);

      // light: dips between stops so it never competes with the words in between
      const dip = j < 1 ? 1 - (wide ? 0.2 : 0.3) * away : j < 4 ? 1 - 0.55 * Math.sin(Math.PI * (j - Math.floor(j))) : 1;
      const expo = E.key(K.exp, j) * dip;
      E.u.uExposure.value = expo * lit;
      U.uHalo.value = (1 - 0.6 * ride) * (1 - (1 - NEST.halo) * nest);
      U.uHaloSize.value = 2 - (2 - NEST.haloSize) * nest;
      E.sky.uGlow.value = 0.07 * (1 - fl); E.sky.uGlowSize.value = wide ? 0.55 : 0.4;

      // the star: lives at the first screen, beside the reel and at the end; brightens when pressed
      const starOn = (1 - ride) * (1 - 0.85 * smooth(1.05, 1.3, j) * (1 - smooth(2.4, 2.8, j))) * (1 - 0.5 * smooth(2.5, 3, j) * (1 - smooth(3.4, 3.9, j)));
      U.uStar.value = starOn * (1 + 0.4 * f.press) * (1 + INTRO.beacon * fl);      // far out, the star is the light to fly towards
      E.camera.updateMatrixWorld();
      if (ride < 0.01) findCross(); else U.uCross.value.set(0, 0, 0);
      U.uMaskDim.value = 0.8 + 0.12 * away;
      const camD = E.camera.position.distanceTo(group.localToWorld(v3.set(0, 0, 0)));
      // (far out in the opening the star is a small beacon, not a glow many times the size of the loop)
      // (on taste.html the loop is smaller than on infinity.html: the star keeps its size against the loop, about a sixth of its width)
      const loopPx = 8.6 * E.focal / dHome;
      U.uStarR.value = Math.min(wide ? 150 : 110, loopPx * 0.13) * camD / E.focal * Math.pow(1 / apart, 0.6);

      // the cursor, eased in and out (a finger has no hover: skipped)
      const on = !E.coarse && f.cx >= 0 && E.pt.free ? 1 : 0;
      ptrOn += (on - ptrOn) * (1 - Math.exp(-dt / 0.13));
      U.uPtrOn.value = ptrOn * (1 - ride);
      if (f.cx >= 0) U.uPtr.value.set(f.cx / E.w * 2 - 1, 1 - f.cy / E.h * 2);

      // the part of the screen that answers to a press
      const s = E.focal / d;
      E.hit.x = E.ax; E.hit.y = E.ay;
      E.hit.rx = ride > 0.5 ? 0 : 4.4 * s; E.hit.ry = Math.max(2.1 * s, 70);
    },
    dispose() { E.fovKick = 0; E.starU.uWarp.value = 0; E.camera.up.set(0, 1, 0); }
  };
}
