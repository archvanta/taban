/*
 * TABAN chair geometry, built procedurally in metres (y up, chair faces +z).
 *
 * Measured: only the catalogue envelopes (W, D, H, seat height).
 * Traced: the back outlines and the Mesh openings, from the supplied catalogue photos
 *         (pixel coordinates are kept below so the trace can be checked and refined).
 * Estimated: section thicknesses, curvature, hidden faces, leg sections.
 * These are visual reconstructions, not manufacturing CAD.
 */
import { perforatedShell, loftLeg } from '../geometry/shell.js';
import { makePolygon, sdPolygon, roundPolygon, smoothClosed, smin, smoothstep, clamp, lerp } from '../geometry/sdf.js';
import * as THREE from 'three';

const DEG = Math.PI / 180;
let Q = 1; // mesh density factor (set per build)
const q = (n) => Math.max(8, Math.round(n * Q));

/** Full outline from a right-hand half (bottom-centre -> around the right side -> top-centre). */
function mirrorOutline(half) {
  const left = half.slice(1, -1).map(([x, y]) => [-x, y]).reverse();
  return [...half, ...left];
}

/** Monotone arc-length table for a polyline profile in the (z, y) plane. */
function profileTable(points) {
  const s = [0];
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const at = (q) => {
    if (q <= 0) { const [a, b] = [points[0], points[1]]; const l = s[1]; return [a[0] + (b[0] - a[0]) * q / l, a[1] + (b[1] - a[1]) * q / l]; }
    let lo = 0, hi = s.length - 1;
    if (q >= s[hi]) { const a = points[hi - 1], b = points[hi], l = s[hi] - s[hi - 1]; const t = 1 + (q - s[hi]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= q) lo = m; else hi = m; }
    const t = (q - s[lo]) / (s[hi] - s[lo]);
    return [points[lo][0] + (points[hi][0] - points[lo][0]) * t, points[lo][1] + (points[hi][1] - points[lo][1]) * t];
  };
  const sAtY = (y, from = 0) => { // first s beyond `from` where profile reaches height y (rising part)
    for (let i = 1; i < points.length; i++) {
      if (s[i] < from) continue;
      const a = points[i - 1][1], b = points[i][1];
      if ((a - y) * (b - y) <= 0 && a !== b) return s[i - 1] + (s[i] - s[i - 1]) * (y - a) / (b - a);
    }
    return s[s.length - 1];
  };
  return { at, sAtY, length: s[s.length - 1] };
}

/** Surface wrapping around a vertical axis: arc length s across, height y. */
function wrapSurface({ zBack, R, curl }) {
  return (s, y) => {
    const r = R(y), th = s / r;
    const x = r * Math.sin(th);
    let z = zBack(y) + r * (1 - Math.cos(th));
    if (curl) z += curl(s, y);
    return [x, y, z];
  };
}

/** Mask from a polygon plus optional holes (all closed point lists). Positive = material. */
function polygonMask(outline, holes = [], fuse = 0, grow = 0) {
  const outer = makePolygon(outline);
  const hs = holes.map(makePolygon);
  return (x, y) => {
    let d = sdPolygon(outer, x, y);
    if (d > 0.03) return -d;
    for (const h of hs) {
      const dh = -(sdPolygon(h, x, y, Math.abs(d) + 0.05) - grow);
      d = fuse ? -smin(-d, -dh, fuse) : Math.max(d, dh);
    }
    return -d;
  };
}

/* ------------------------------------------------------------------------------------------
 * Ego-family base (Luca, Mesh, Lona): one moulded black piece with seat, lumbar tab and legs.
 * ---------------------------------------------------------------------------------------- */
function egoBase(p) {
  const { S, hw, zf, tilt, zb0, gap, R, lumbar, legs } = p;
  const tSeat = 0.024, tLumbar = 0.015;
  const ym = S - tSeat / 2;
  const zL = (y) => zb0 + gap - (y - S) * Math.tan(tilt);
  // profile: seat line (slight backward drop) -> fillet -> lumbar line
  const drop = 0.016;
  const seatY = (z) => ym - drop * clamp((zf - z) / (zf - zL(ym)), 0, 1);
  const zc = zL(ym - drop), yc = ym - drop;
  const f = 0.055;
  const dirSeat = [-1, 0], dirUp = [-Math.sin(tilt), Math.cos(tilt)];
  const A = [zc + f, seatY(zc + f)], B = [zc + dirUp[0] * f, yc + dirUp[1] * f];
  const pts = [];
  for (let z = zf + 0.04; z > A[0]; z -= 0.01) pts.push([z, seatY(z)]);
  for (let k = 0; k <= 16; k++) {
    const t = k / 16, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
    pts.push([a * A[0] + b * zc + c * B[0], a * A[1] + b * yc + c * B[1]]);
  }
  const yTopProfile = lumbar.top + 0.05;
  for (let y = B[1] + 0.01; y <= yTopProfile; y += 0.01) pts.push([zL(y + tLumbar * 0), y]);
  const prof = profileTable(pts);
  const s0 = 0.04; // seat front edge (profile starts 4 cm ahead of it)
  const sA = prof.sAtY(A[1] - 1e-4) || 0;
  const sCorner = s0 + (zf - A[0]) + f * 0.9;
  const sB = sCorner + f * 0.9;
  const w = (s) => smoothstep(sCorner - 0.02, sB + 0.02, s);
  const sTop = prof.sAtY(lumbar.top, sCorner), sSh = prof.sAtY(lumbar.shoulder, sCorner);

  const surface = (x, s) => {
    const [z, y] = prof.at(s);
    const ws = w(s);
    const r = R(y);
    const xc = Math.min(Math.abs(x), r * 0.98);
    const plan = (r - Math.sqrt(r * r - xc * xc)) * ws;
    const dish = -0.007 * Math.max(0, 1 - (x / hw) ** 2) * smoothstep(s0, s0 + 0.12, s) * (1 - ws);
    return [x, y + dish, z + plan];
  };
  const outline = roundPolygon(mirrorOutline([
    [0, s0], [hw, s0], [hw, sCorner + 0.01], [lumbar.bottomHalf, sB + 0.02],
    [lumbar.shoulderHalf, sSh], [lumbar.topHalf, sTop], [0, sTop],
  ]), [0, 0.055, 0.03, 0.03, 0.02, 0.014, 0, 0.014, 0.02, 0.03, 0.03, 0.055], 10);
  const mask = polygonMask(outline);
  const seat = perforatedShell({
    surface, mask, u0: -hw - 0.03, u1: hw + 0.03, v0: 0, v1: prof.length,
    nu: q(150), nv: q(prof.length / 0.0045),
    thickness: (x, s) => lerp(tSeat, tLumbar, w(s)), round: 0.85, ring: 8, flip: true,
  });

  // legs: floor points are given, tops sit inside the seat solid
  const legGeos = [];
  const inset = 0.032;
  const tops = [
    [-(hw - inset), S - 0.014, zf - 0.034], [hw - inset, S - 0.014, zf - 0.034],
    [-(hw - inset), yc - 0.004, zc + 0.046], [hw - inset, yc - 0.004, zc + 0.046],
  ];
  const feet = [[-legs.fx, 0, legs.fz], [legs.fx, 0, legs.fz], [-legs.rx, 0, legs.rz], [legs.rx, 0, legs.rz]];
  for (let i = 0; i < 4; i++) {
    legGeos.push(loftLeg({
      bottom: feet[i], top: tops[i],
      size: (t) => {
        const base = lerp(0.0105, 0.0145, t);
        const flare = 0.013 * smoothstep(0.78, 1, t) ** 2;
        return [base + flare, base * 1.06 + flare];
      },
    }));
  }
  return { seat, legs: legGeos, zL, yc, zc };
}

/* ------------------------------------------------------------------------------------------ */
function luca() {
  const S = 0.47, tilt = 13 * DEG, zb0 = -0.188;
  const R = () => 0.46;
  const zBack = (y) => zb0 - (y - S) * Math.tan(tilt);
  const base = egoBase({
    S, hw: 0.205, zf: 0.214, tilt, zb0, gap: 0.0135, R,
    lumbar: { top: 0.618, shoulder: 0.545, topHalf: 0.104, shoulderHalf: 0.165, bottomHalf: 0.19 },
    legs: { fx: 0.243, fz: 0.246, rx: 0.236, rz: -0.226 },
  });
  // Back outline traced from the catalogue photo (wing on the camera-right side), symmetrised.
  const outline = roundPolygon(mirrorOutline([
    [0, 0.5], [0.178, 0.5], [0.183, 0.598], [0.192, 0.622], [0.236, 0.692],
    [0.196, 0.786], [0.15, 0.806], [0.075, 0.818], [0, 0.821],
  ]), [0, 0.02, 0.02, 0.03, 0.016, 0.035, 0.03, 0.05, 0, 0.05, 0.03, 0.035, 0.016, 0.03, 0.02, 0.02], 10);
  const curl = (s, y) => 0.075 * smoothstep(0.14, 0.25, Math.abs(s)) ** 1.6 * smoothstep(0.58, 0.72, y);
  const back = perforatedShell({
    surface: wrapSurface({ zBack, R, curl }), mask: polygonMask(outline),
    u0: -0.27, u1: 0.27, v0: 0.49, v1: 0.84, nu: q(170), nv: q(110), thickness: 0.011, round: 0.9, flip: true,
  });
  return { S, shell: [{ id: 'back', geo: back }], base };
}

/* ------------------------------------------------------------------------------------------ */
// Mesh openings traced in the 576 px catalogue image (references/catalogue/mesh.jpg).
const MESH_PANEL = { top: [109, 294, 218, 292], bottom: [104, 416, 237, 416] };
const MESH_HOLES_PX = [
  [[119, 301], [124, 304], [124.5, 320], [123, 340], [120, 347], [116, 344], [115, 325], [115.5, 305]],
  [[141, 306], [150, 304], [155, 309], [156, 316], [152, 321], [145, 319], [140, 312]],
  [[167, 309], [186, 304], [190, 306], [188, 312], [171, 317], [166, 315]],
  [[205, 302], [213, 301], [217, 307], [219, 337], [215, 341], [196, 340], [192, 336], [198, 318]],
  [[136, 318], [140, 320], [146, 333], [149, 346], [146, 350], [132, 352], [130, 347], [132, 328]],
  [[155, 332], [182, 322], [187, 323], [185, 335], [178, 352], [170, 363], [164, 362], [156, 349], [153, 338]],
  [[129, 357], [147, 355.5], [151, 360], [150, 366], [143, 369], [129, 368], [125, 363]],
  [[188, 351], [214, 350], [219, 354], [219, 362], [214, 366], [190, 365], [184, 359], [185, 353]],
  [[117, 366], [121, 368], [121, 385], [119, 401], [116, 406], [114, 401], [114, 383], [115, 369]],
  [[216, 371], [221, 372], [228, 390], [229, 401], [226, 404], [222, 399], [216, 383], [215, 375]],
];

function mesh() {
  const S = 0.46, tilt = 9.5 * DEG, zb0 = -0.188;
  const R = () => 1.1;
  const zBack = (y) => zb0 - (y - S) * Math.tan(tilt);
  const yTop = 0.868, yBot = 0.5, halfTop = 0.19, halfBot = 0.205;
  const base = egoBase({
    S, hw: 0.198, zf: 0.21, tilt, zb0, gap: 0.0135, R,
    lumbar: { top: 0.622, shoulder: 0.56, topHalf: 0.115, shoulderHalf: 0.15, bottomHalf: 0.185 },
    legs: { fx: 0.214, fz: 0.238, rx: 0.212, rz: -0.226 },
  });
  // pixel -> (arc s, y): rows interpolate between the traced top and bottom edges
  const { top, bottom } = MESH_PANEL;
  const map = ([px, py]) => {
    const v = (py - top[1]) / (bottom[1] - top[1]);
    const l = lerp(top[0], bottom[0], v), r = lerp(top[2], bottom[2], v);
    const u = (px - (l + r) / 2) / ((r - l) / 2);
    return [u * lerp(halfTop, halfBot, v), lerp(yTop, yBot, v)];
  };
  const outline = roundPolygon([
    [-halfBot, yBot], [halfBot, yBot], [halfTop, yTop - 0.004], [0, yTop - 0.009], [-halfTop, yTop - 0.004],
  ], [0.012, 0.012, 0.018, 0, 0.018], 10);
  const holes = MESH_HOLES_PX.map((h) => roundPolygon(h.map(map), 0.011, 8));
  const back = perforatedShell({
    surface: wrapSurface({ zBack, R }), mask: polygonMask(outline, holes, 0, 0.0045),
    u0: -0.23, u1: 0.23, v0: 0.51, v1: 0.89, nu: q(210), nv: q(175), thickness: 0.012, round: 0.9, flip: true,
  });
  return { S, shell: [{ id: 'back', geo: back }], base };
}

/* ------------------------------------------------------------------------------------------ */
function lona() {
  const S = 0.46, tilt = 7 * DEG, zb0 = -0.214;
  // the shell flares outward with height; arms wrap past 90 degrees toward the front
  const R = (y) => lerp(0.236, 0.281, clamp((y - 0.5) / 0.32, 0, 1));
  const zBack = (y) => zb0 - (y - S) * Math.tan(tilt);
  const base = egoBase({
    S, hw: 0.205, zf: 0.214, tilt, zb0, gap: 0.0135, R,
    lumbar: { top: 0.64, shoulder: 0.575, topHalf: 0.105, shoulderHalf: 0.135, bottomHalf: 0.165 },
    legs: { fx: 0.236, fz: 0.246, rx: 0.232, rz: -0.228 },
  });
  const thMax = 110 * DEG;
  const sMaxAt = (y) => R(y) * thMax;
  // outline in (t, y); t = 0 at the back centre, 1 at the arm tip. Converted to arc length below.
  const half = [];
  const N = 40;
  for (let k = 0; k <= N; k++) { // lower edge: flat behind the lumbar, then the diagonal arm brace
    const t = k / N; const y = t < 0.46 ? 0.5 : lerp(0.5, 0.645, (t - 0.46) / 0.54);
    half.push([t, y]);
  }
  for (let k = N; k >= 0; k--) { // continuous top edge, highest at the back
    const t = k / N; half.push([t, 0.822 - 0.138 * t ** 2.0]);
  }
  const toS = ([t, y]) => [t * sMaxAt(y), y];
  const right = half.map(toS); // bottom-centre -> tip -> top-centre
  const outline = mirrorOutline(right);
  // soften the tip and the brace corner
  const outlineSoft = roundPolygon(outline, outline.map((p) => (Math.abs(Math.abs(p[0]) - sMaxAt(p[1])) < 0.02 ? 0.012 : 0)), 6);
  const tri = (sign) => roundPolygon([
    [0.53, 0.758], [0.925, 0.672], [0.66, 0.588], [0.53, 0.618],
  ].map(([t, y]) => [sign * t * sMaxAt(y), y]), [0.02, 0.012, 0.02, 0.016], 10);
  const triR = tri(1), triL = tri(-1).reverse();
  const back = perforatedShell({
    surface: wrapSurface({ zBack, R }), mask: polygonMask(outlineSoft, [triR, triL]),
    u0: -0.5, u1: 0.5, v0: 0.49, v1: 0.84, nu: q(300), nv: q(115), thickness: 0.011, round: 0.9, flip: true,
  });
  return { S, shell: [{ id: 'back', geo: back }], base };
}

/* ------------------------------------------------------------------------------------------
 * Felora: tilted bowl of fused curved ribbons on a black four-leg frame.
 * ---------------------------------------------------------------------------------------- */
function felora() {
  // Bowl of revolution whose wall height varies around the plan: high at the back, low at the
  // front lip, slightly tilted back. Ribbons come from overlapping rings drawn in an unrolled disc.
  const S = 0.43, Rx = 0.291, Rz = 0.3, tilt = 7 * DEG, y0 = S - 0.0045, z0 = -0.012, m = 2.35;
  const Hback = 0.372, Hfront = 0.155;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const H = (phi) => Hfront + (Hback - Hfront) * ((1 + Math.cos(phi)) / 2) ** 1.25;
  const surface = (phi, rho) => {
    const a = Math.min(rho, 1) * Math.PI / 2;
    const r = Math.sin(a) ** (2 / m) * (1 + 0.04 * Math.max(0, rho - 1)), y = H(phi) * (1 - Math.cos(a) ** (2 / m)) + Math.max(0, rho - 1) * 0.25;
    const x = Rx * r * Math.sin(phi), z = -Rz * r * Math.cos(phi);
    return [x, y0 + y * ct - z * st, z0 + y * st + z * ct];
  };
  const L = 0.5;
  const circles = [];
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let k = 0; k < 6; k++) { // inner rosette: large rings crossing the seat
    const a = (k / 6) * Math.PI * 2 + 0.26;
    circles.push({ cx: 0.2 * Math.cos(a), cy: 0.2 * Math.sin(a), r: 0.2 + 0.018 * rnd(k), w: 0.032 + 0.008 * rnd(k + 9), ph: rnd(k + 3) * 6 });
  }
  for (let k = 0; k < 8; k++) { // outer scallops sweeping up to the rim
    const a = (k / 8) * Math.PI * 2 + 0.66;
    circles.push({ cx: 0.4 * Math.cos(a), cy: 0.4 * Math.sin(a), r: 0.19 + 0.03 * rnd(k + 20), w: 0.03 + 0.01 * rnd(k + 31), ph: rnd(k + 7) * 6 });
  }
  circles.push({ cx: 0, cy: 0, r: 0.07, w: 0.03, ph: 0 });
  const mask = (phi, rho) => {
    const px = rho * L * Math.cos(phi), py = rho * L * Math.sin(phi);
    let d = Infinity;
    for (const c of circles) {
      const ang = Math.atan2(py - c.cy, px - c.cx);
      const wob = 1 + 0.07 * Math.sin(ang * 3 + c.ph);
      const w = c.w * (1 + 0.25 * Math.sin(ang * 2 + c.ph * 1.7)); // ribbons swell and thin like a moulded part
      const dc = Math.abs(Math.hypot(px - c.cx, py - c.cy) - c.r * wob) - w / 2;
      d = smin(d, dc, 0.022);
    }
    const rim = Math.abs((0.962 - rho) * L) - 0.016; // continuous rim band
    d = smin(d, rim, 0.02);
    d = Math.max(d, (rho - 0.995) * L);
    return -d;
  };
  const shellGeo = perforatedShell({
    surface, mask, u0: 0, u1: Math.PI * 2, v0: 0.004, v1: 1.03, nu: q(400), nv: q(120),
    wrapU: true, thickness: 0.009, round: 0.9,
  });
  // black base: rounded-square seat plate under the bowl, four splayed tapered legs
  const plateHalf = 0.135, plateT = 0.024, plateTop = y0 - 0.0045 - 0.001;
  const shape = new THREE.Shape();
  const r = 0.05, w = plateHalf;
  shape.moveTo(-w + r, -w); shape.lineTo(w - r, -w); shape.quadraticCurveTo(w, -w, w, -w + r); shape.lineTo(w, w - r);
  shape.quadraticCurveTo(w, w, w - r, w); shape.lineTo(-w + r, w); shape.quadraticCurveTo(-w, w, -w, w - r); shape.lineTo(-w, -w + r);
  shape.quadraticCurveTo(-w, -w, -w + r, -w);
  const plate = new THREE.ExtrudeGeometry(shape, { depth: plateT - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 4, curveSegments: 12 });
  plate.rotateX(-Math.PI / 2); // extrude upward (+y), shape in x/z
  plate.translate(0, plateTop - plateT + 0.004, z0);
  plate.computeVertexNormals();
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    legs.push(loftLeg({
      bottom: [sx * 0.25, 0, sz * 0.262 + z0], top: [sx * (plateHalf - 0.03), plateTop - 0.008, sz * (plateHalf - 0.03) + z0],
      size: (t) => { const b = lerp(0.0175, 0.0225, t); return [b, b]; }, exponent: 3.4,
    }));
  }
  return { S, shell: [{ id: 'bowl', geo: shellGeo }], base: { frame: plate, legs } };
}

const BUILDERS = { luca, mesh, lona, felora };

/** Build the raw geometry for a chair id. Returns { shell:[{id,geo}], baseParts:[{id,geo}] }. */
export function buildChairGeometry(id, { detail = 1 } = {}) {
  Q = detail;
  const g = BUILDERS[id]();
  const baseParts = [];
  if (g.base.seat) baseParts.push({ id: 'seat', geo: g.base.seat });
  if (g.base.frame) baseParts.push({ id: 'plate', geo: g.base.frame });
  g.base.legs.forEach((geo, i) => baseParts.push({ id: 'leg' + i, geo }));
  return { shell: g.shell, baseParts, seatHeight: g.S };
}
