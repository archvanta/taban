import * as THREE from 'three';

// Visual finish presets for injection-moulded polymer. Not measured material data.
const FINISH = {
  gloss: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.035, specularIntensity: 0.75 },
  satin: { roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.32, specularIntensity: 0.5 },
  matte: { roughness: 0.78, clearcoat: 0, clearcoatRoughness: 0.6, specularIntensity: 0.32 },
  clear: { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 0.8 },
};

export function makePolymer(name) {
  const m = new THREE.MeshPhysicalMaterial({ name, color: 0xffffff, metalness: 0, ior: 1.49 });
  m.side = THREE.FrontSide;
  return m;
}

/** Apply a colour + finish to a material in place. */
export function applyFinish(mat, hex, finish) {
  const f = FINISH[finish] || FINISH.gloss;
  mat.color.set(hex);
  mat.roughness = f.roughness;
  mat.clearcoat = f.clearcoat;
  mat.clearcoatRoughness = f.clearcoatRoughness;
  mat.specularIntensity = f.specularIntensity;
  const clear = finish === 'clear';
  mat.transmission = clear ? 0.82 : 0;
  mat.thickness = clear ? 0.012 : 0;
  mat.attenuationColor.set(hex);
  mat.attenuationDistance = clear ? 0.05 : Infinity;
  mat.transparent = false;
  mat.userData.finish = finish;
  mat.needsUpdate = true;
}
