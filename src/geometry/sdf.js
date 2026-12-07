// 2D signed-distance helpers. Convention: negative inside a shape, metres.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Polynomial smooth minimum (fillet radius ~k). */
export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a, b, k) => -smin(-a, -b, k);

/**
 * Replace every polygon corner with a circular fillet.
 * points: [[x,y],...]; radius: number or array per vertex.
 */
export function roundPolygon(points, radius, segments = 8) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i + n - 1) % n], p1 = points[i], p2 = points[(i + 1) % n];
    const r = Array.isArray(radius) ? radius[i] : radius;
    const ax = p0[0] - p1[0], ay = p0[1] - p1[1], bx = p2[0] - p1[0], by = p2[1] - p1[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb;
    const cos = clamp(ux * vx + uy * vy, -1, 1);
    const half = Math.acos(cos) / 2;
    if (r <= 0 || half < 1e-3 || Math.abs(half - Math.PI / 2) < 1e-3) { out.push(p1); continue; }
    // tangent distance along each edge, limited so neighbouring fillets do not overlap
    let d = r / Math.tan(half);
    d = Math.min(d, la * 0.48, lb * 0.48);
    const rr = d * Math.tan(half);
    const s = [p1[0] + ux * d, p1[1] + uy * d], e = [p1[0] + vx * d, p1[1] + vy * d];
    // bisector toward the arc centre
    let bxn = ux + vx, byn = uy + vy; const bl = Math.hypot(bxn, byn); bxn /= bl; byn /= bl;
    const cd = rr / Math.sin(half);
    const c = [p1[0] + bxn * cd, p1[1] + byn * cd];
    let a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), a1 = Math.atan2(e[1] - c[1], e[0] - c[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= segments; k++) {
      const a = a0 + da * (k / segments);
      out.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]);
    }
  }
  return out;
}

/** Smooth closed curve through control points (Catmull-Rom), for organic outlines. */
export function smoothClosed(points, samples = 10) {
  const out = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i + n - 1) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let k = 0; k < samples; k++) {
      const t = k / samples, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** Exact signed distance to a closed polygon, with a cached bounding box. */
export function makePolygon(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const xs = Float64Array.from(points, (p) => p[0]), ys = Float64Array.from(points, (p) => p[1]);
  return { xs, ys, n: points.length, minX, minY, maxX, maxY };
}

export function sdPolygon(poly, px, py, early = Infinity) {
  // early-out: distance to bbox is a lower bound of |distance| for points outside
  const dx = Math.max(poly.minX - px, 0, px - poly.maxX), dy = Math.max(poly.minY - py, 0, py - poly.maxY);
  const bb = Math.hypot(dx, dy);
  if (bb > early) return bb;
  const { xs, ys, n } = poly;
  let d = Infinity, inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ex = xs[j] - xs[i], ey = ys[j] - ys[i];
    const wx = px - xs[i], wy = py - ys[i];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
    const qx = wx - ex * t, qy = wy - ey * t;
    d = Math.min(d, qx * qx + qy * qy);
    if ((ys[i] > py) !== (ys[j] > py) && px < (xs[j] - xs[i]) * (py - ys[i]) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
  }
  d = Math.sqrt(d);
  return inside ? -d : d;
}

export const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;
