// Builds chair geometry off the main thread and transfers the typed arrays back.
import { buildChairGeometry } from '../chairs/models.js';

self.onmessage = (e) => {
  const { id, detail, req } = e.data;
  try {
    const g = buildChairGeometry(id, { detail });
    const parts = [];
    const transfer = [];
    const pack = (p, role) => {
      const position = p.geo.attributes.position.array;
      const normal = p.geo.attributes.normal.array;
      const index = p.geo.index ? p.geo.index.array : null;
      parts.push({ id: p.id, role, position, normal, index });
      transfer.push(position.buffer, normal.buffer);
      if (index) transfer.push(index.buffer);
    };
    g.shell.forEach((p) => pack(p, 'shell'));
    g.baseParts.forEach((p) => pack(p, 'base'));
    self.postMessage({ req, id, parts, seatHeight: g.seatHeight }, transfer);
  } catch (err) {
    self.postMessage({ req, id, error: String(err && err.stack || err) });
  }
};
