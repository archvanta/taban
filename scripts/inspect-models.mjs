// Build every chair in Node and report envelope vs. catalogue dimensions and triangle counts.
import * as THREE from 'three';
import { buildChairGeometry } from '../src/chairs/models.js';
import { CHAIRS } from '../src/chairs/catalogue.js';

let failed = false;
for (const c of CHAIRS) {
  const t0 = performance.now();
  const g = buildChairGeometry(c.id);
  const ms = performance.now() - t0;
  const box = new THREE.Box3();
  let tris = 0;
  const parts = [...g.shell, ...g.baseParts];
  for (const p of parts) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox);
    tris += (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3;
    const pos = p.geo.attributes.position.array;
    for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) { console.error(c.id, p.id, 'non-finite vertex'); failed = true; break; }
  }
  const size = box.getSize(new THREE.Vector3()).multiplyScalar(100);
  const dims = c.dims;
  const row = (label, got, want) => `${label} ${got.toFixed(1)} / ${want}`;
  console.log(`${c.name.padEnd(7)} ${row('W', size.x, dims.w)}  ${row('D', size.z, dims.d)}  ${row('H', size.y, dims.h)}  seat ${(g.seatHeight * 100).toFixed(1)}/${dims.seat}  tris ${Math.round(tris / 1000)}k  ${ms.toFixed(0)} ms`);
  console.log('        box min', box.min.toArray().map((v) => v.toFixed(3)).join(','), 'max', box.max.toArray().map((v) => v.toFixed(3)).join(','));
  for (const [k, want, got] of [['W', dims.w, size.x], ['D', dims.d, size.z], ['H', dims.h, size.y]]) {
    if (Math.abs(got - want) > 1.5) { console.warn(`  ! ${c.name} ${k} off by ${(got - want).toFixed(1)} cm`); }
  }
}
process.exitCode = failed ? 1 : 0;
