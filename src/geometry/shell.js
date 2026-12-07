import * as THREE from 'three';

/**
 * Perforated moulded shell.
 *
 * A parametric mid-surface P(u,v) is cut by a 2D signed mask m(u,v) (positive = material,
 * roughly in metres). The mask's zero contour is extracted with marching squares, both faces
 * are offset along the surface normal, and every cut edge receives a rounded (half-elliptic)
 * wall, so openings read as injection-moulded polymer rather than flat cut-outs.
 *
 * opts: surface(u,v)->[x,y,z], mask(u,v)->number, u0,u1,v0,v1, nu,nv, thickness (number|fn),
 *       wrapU (bool, periodic in u), round (edge bulge as a fraction of half thickness),
 *       ring (segments across an edge), flip (reverse normal orientation)
 */
export function perforatedShell(opts) {
  const {
    surface, mask, u0, u1, v0, v1, nu, nv,
    thickness = 0.01, wrapU = false, round = 0.55, ring = 6, flip = false, offset = 0,
  } = opts;
  const thick = typeof thickness === 'function' ? thickness : () => thickness;
  const du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
  const cols = wrapU ? nu : nu + 1;

  // ---- sample the mask on the grid
  const F = new Float64Array(cols * (nv + 1));
  const gi = (i, j) => (wrapU ? ((i % nu) + nu) % nu : i) + j * cols;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) F[i + j * cols] = mask(u0 + i * du, v0 + j * dv);

  // ---- vertex registry (mid-surface parameter points)
  const keyMap = new Map();
  const U = [], V = [];
  const vert = (key, u, v) => {
    let id = keyMap.get(key);
    if (id === undefined) { id = U.length; keyMap.set(key, id); U.push(u); V.push(v); }
    return id;
  };
  const cornerVert = (i, j) => vert('c' + gi(i, j), u0 + i * du, v0 + j * dv);
  // refined zero crossing on a grid edge
  const cross = (key, ua, va, fa, ub, vb, fb) => {
    let id = keyMap.get(key);
    if (id !== undefined) return id;
    let lo = 0, hi = 1, flo = fa, fhi = fb, t = fa / (fa - fb);
    for (let k = 0; k < 5; k++) {
      const ft = mask(ua + (ub - ua) * t, va + (vb - va) * t);
      if ((ft >= 0) === (flo >= 0)) { lo = t; flo = ft; } else { hi = t; fhi = ft; }
      t = lo + (hi - lo) * (flo / (flo - fhi));
      if (!(t > lo && t < hi)) t = (lo + hi) / 2;
    }
    return vert(key, ua + (ub - ua) * t, va + (vb - va) * t);
  };

  const faces = []; // triangles in mid-surface vertex ids, CCW in (u,v)
  const segs = [];  // boundary segments a->b with material on the left
  const cu = [0, 1, 1, 0], cv = [0, 0, 1, 1];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const f = [F[gi(i, j)], F[gi(i + 1, j)], F[gi(i + 1, j + 1)], F[gi(i, j + 1)]];
      const ins = f.map((x) => x >= 0);
      if (!ins[0] && !ins[1] && !ins[2] && !ins[3]) continue;
      const poly = []; const isX = [];
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        if (ins[k]) { poly.push(cornerVert(i + cu[k], j + cv[k])); isX.push(false); }
        if (ins[k] !== ins[k2]) {
          const ia = i + cu[k], ja = j + cv[k], ib = i + cu[k2], jb = j + cv[k2];
          // canonical edge key independent of traversal direction
          const key = ja === jb ? 'h' + gi(Math.min(ia, ib), ja) : 'v' + gi(ia, Math.min(ja, jb));
          poly.push(cross(key, u0 + ia * du, v0 + ja * dv, f[k], u0 + ib * du, v0 + jb * dv, f[k2]));
          isX.push(true);
        }
      }
      for (let k = 1; k + 1 < poly.length; k++) faces.push(poly[0], poly[k], poly[k + 1]);
      for (let k = 0; k < poly.length; k++) {
        const k2 = (k + 1) % poly.length;
        if (isX[k] && isX[k2]) segs.push(poly[k], poly[k2]);
      }
    }
  }

  // ---- evaluate surface frames
  const n = U.length;
  const P = new Float64Array(n * 3), N = new Float64Array(n * 3), T = new Float64Array(n), D = new Float64Array(n * 3);
  const eps = 1e-4;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let k = 0; k < n; k++) {
    const u = U[k], v = V[k];
    const p = surface(u, v);
    const pu = sub(surface(u + eps, v), surface(u - eps, v));
    const pv = sub(surface(u, v + eps), surface(u, v - eps));
    let nx = pu[1] * pv[2] - pu[2] * pv[1], ny = pu[2] * pv[0] - pu[0] * pv[2], nz = pu[0] * pv[1] - pu[1] * pv[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    P.set(p, k * 3); N[k * 3] = nx; N[k * 3 + 1] = ny; N[k * 3 + 2] = nz;
    T[k] = thick(u, v);
    // in-surface outward direction (toward decreasing mask), for edge walls
    const gu = (mask(u + eps, v) - mask(u - eps, v)), gv = (mask(u, v + eps) - mask(u, v - eps));
    const lu = pu[0] ** 2 + pu[1] ** 2 + pu[2] ** 2, lv = pv[0] ** 2 + pv[1] ** 2 + pv[2] ** 2;
    let dx = -(gu * pu[0] / lu + gv * pv[0] / lv), dy = -(gu * pu[1] / lu + gv * pv[1] / lv), dz = -(gu * pu[2] / lu + gv * pv[2] / lv);
    const dn = dx * nx + dy * ny + dz * nz; dx -= dn * nx; dy -= dn * ny; dz -= dn * nz;
    const dl = Math.hypot(dx, dy, dz) || 1; D[k * 3] = dx / dl; D[k * 3 + 1] = dy / dl; D[k * 3 + 2] = dz / dl;
  }

  const pos = [], nor = [], idx = [];
  const push = (x, y, z, a, b, c) => { pos.push(x, y, z); nor.push(a, b, c); return pos.length / 3 - 1; };

  // faces: front (+N) and back (-N)
  const front = new Int32Array(n).fill(-1), back = new Int32Array(n).fill(-1);
  const fv = (k) => {
    if (front[k] < 0) {
      const h = T[k] / 2 + offset;
      front[k] = push(P[k * 3] + N[k * 3] * h, P[k * 3 + 1] + N[k * 3 + 1] * h, P[k * 3 + 2] + N[k * 3 + 2] * h, N[k * 3], N[k * 3 + 1], N[k * 3 + 2]);
    }
    return front[k];
  };
  const bv = (k) => {
    if (back[k] < 0) {
      const h = -T[k] / 2 + offset;
      back[k] = push(P[k * 3] + N[k * 3] * h, P[k * 3 + 1] + N[k * 3 + 1] * h, P[k * 3 + 2] + N[k * 3 + 2] * h, -N[k * 3], -N[k * 3 + 1], -N[k * 3 + 2]);
    }
    return back[k];
  };
  const orient = flip ? -1 : 1;
  for (let t = 0; t < faces.length; t += 3) {
    const a = faces[t], b = faces[t + 1], c = faces[t + 2];
    if (orient > 0) { idx.push(fv(a), fv(b), fv(c), bv(a), bv(c), bv(b)); }
    else { idx.push(fv(a), fv(c), fv(b), bv(a), bv(b), bv(c)); }
  }

  // rounded edge walls
  const ringStart = new Int32Array(n).fill(-1);
  const ringOf = (k) => {
    if (ringStart[k] >= 0) return ringStart[k];
    const h = T[k] / 2, r = h * round;
    const start = pos.length / 3;
    for (let s = 0; s <= ring; s++) {
      const th = -Math.PI / 2 + Math.PI * (s / ring);
      const sn = Math.sin(th), cs = Math.cos(th);
      const ox = N[k * 3] * (h * sn + offset) + D[k * 3] * r * cs;
      const oy = N[k * 3 + 1] * (h * sn + offset) + D[k * 3 + 1] * r * cs;
      const oz = N[k * 3 + 2] * (h * sn + offset) + D[k * 3 + 2] * r * cs;
      // ellipse normal
      let ax = N[k * 3] * sn / h + D[k * 3] * cs / Math.max(r, 1e-5);
      let ay = N[k * 3 + 1] * sn / h + D[k * 3 + 1] * cs / Math.max(r, 1e-5);
      let az = N[k * 3 + 2] * sn / h + D[k * 3 + 2] * cs / Math.max(r, 1e-5);
      const al = Math.hypot(ax, ay, az) || 1;
      push(P[k * 3] + ox, P[k * 3 + 1] + oy, P[k * 3 + 2] + oz, ax / al, ay / al, az / al);
    }
    ringStart[k] = start;
    return start;
  };
  for (let s = 0; s < segs.length; s += 2) {
    const a = segs[s], b = segs[s + 1];
    if (a === b) continue;
    const ra = ringOf(a), rb = ringOf(b);
    for (let q = 0; q < ring; q++) {
      const a0 = ra + q, a1 = ra + q + 1, b0 = rb + q, b1 = rb + q + 1;
      // decide winding from the geometric normal vs. the outward direction
      const ex = pos[b0 * 3] - pos[a0 * 3], ey = pos[b0 * 3 + 1] - pos[a0 * 3 + 1], ez = pos[b0 * 3 + 2] - pos[a0 * 3 + 2];
      const fx = pos[a1 * 3] - pos[a0 * 3], fy = pos[a1 * 3 + 1] - pos[a0 * 3 + 1], fz = pos[a1 * 3 + 2] - pos[a0 * 3 + 2];
      const gx = ey * fz - ez * fy, gy = ez * fx - ex * fz, gz = ex * fy - ey * fx;
      const dot = gx * (nor[a0 * 3] + nor[a1 * 3]) + gy * (nor[a0 * 3 + 1] + nor[a1 * 3 + 1]) + gz * (nor[a0 * 3 + 2] + nor[a1 * 3 + 2]);
      if (dot >= 0) idx.push(a0, b0, a1, b0, b1, a1); else idx.push(a0, a1, b0, b0, a1, b1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Lofted tapered leg with a rounded-square (superellipse) section.
 * bottom/top: [x,y,z]; size: fn(t) -> [halfWidthX, halfWidthZ], t=0 floor .. 1 top.
 */
export function loftLeg({ bottom, top, size, rings = 28, seg = 28, exponent = 3.2, foot = 0.004 }) {
  const A = new THREE.Vector3(...bottom), B = new THREE.Vector3(...top);
  const axis = B.clone().sub(A); const len = axis.length(); axis.normalize();
  // section frame: keep the section's X close to world X for a consistent square look
  let ex = new THREE.Vector3(1, 0, 0); ex.addScaledVector(axis, -ex.dot(axis)).normalize();
  const ez = new THREE.Vector3().crossVectors(ex, axis).normalize();
  const pos = [], idx = [];
  const p = 2 / exponent;
  const sec = (a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** p, Math.sign(s) * Math.abs(s) ** p];
  };
  // a softened foot: radius shrinks smoothly in the last few millimetres
  const ts = [];
  for (let r = 0; r <= 4; r++) ts.push((foot / len) * (1 - Math.cos((r / 4) * Math.PI / 2)));
  for (let r = 1; r <= rings; r++) ts.push(foot / len + (1 - foot / len) * (r / rings));
  const footScale = (t) => {
    const x = Math.min(1, t * len / foot);
    return 0.72 + 0.28 * Math.sqrt(1 - (1 - x) * (1 - x));
  };
  const C = new THREE.Vector3();
  for (const t of ts) {
    const [hx, hz] = size(t);
    const fs = footScale(t);
    C.copy(A).addScaledVector(axis, t * len);
    for (let k = 0; k < seg; k++) {
      const [cx, cz] = sec((k / seg) * Math.PI * 2);
      const q = C.clone().addScaledVector(ex, cx * hx * fs).addScaledVector(ez, cz * hz * fs);
      pos.push(q.x, q.y, q.z);
    }
  }
  const R = ts.length;
  for (let r = 0; r < R - 1; r++) for (let k = 0; k < seg; k++) {
    const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  // floor cap
  const ci = pos.length / 3; pos.push(A.x, A.y, A.z);
  for (let k = 0; k < seg; k++) idx.push(ci, k, (k + 1) % seg);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // ensure outward normals (flip if the ring order produced inward faces)
  const nrm = geo.attributes.normal, P = geo.attributes.position;
  const v = new THREE.Vector3(P.getX(seg * 6), P.getY(seg * 6), P.getZ(seg * 6));
  const c = A.clone().addScaledVector(axis, ((v.clone().sub(A)).dot(axis)));
  const nn = new THREE.Vector3(nrm.getX(seg * 6), nrm.getY(seg * 6), nrm.getZ(seg * 6));
  if (nn.dot(v.sub(c)) < 0) {
    const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}
