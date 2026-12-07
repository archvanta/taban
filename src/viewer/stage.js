import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStudioEnvironment } from './studio-env.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { makePolymer, applyFinish } from './materials.js';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// geometry cache + worker (shared across stages)
let worker = null; let reqId = 0;
const pending = new Map();
const cache = new Map();
function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./geometry.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const p = pending.get(e.data.req); if (!p) return;
      pending.delete(e.data.req);
      if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data);
    };
  }
  return worker;
}
export function loadChairData(id, detail) {
  const key = id + '@' + detail;
  if (!cache.has(key)) {
    cache.set(key, new Promise((resolve, reject) => {
      const req = ++reqId; pending.set(req, { resolve, reject });
      getWorker().postMessage({ id, detail, req });
    }).catch((err) => { cache.delete(key); throw err; }));
  }
  return cache.get(key);
}

export const VIEWS = {
  persp: { theta: 34, phi: 72 },
  front: { theta: 0, phi: 84 },
  side: { theta: 90, phi: 84 },
  back: { theta: 180, phi: 78 },
  top: { theta: 20, phi: 18 },
};

const EXPLODE = {
  luca: { back: [0, 0.07, -0.12] },
  mesh: { back: [0, 0.07, -0.12] },
  lona: { back: [0, 0.07, -0.12] },
  felora: { bowl: [0, 0.17, 0], leg0: [-0.05, -0.04, 0.05], leg1: [0.05, -0.04, 0.05], leg2: [-0.05, -0.04, -0.05], leg3: [0.05, -0.04, -0.05] },
};

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl');
  } catch { return false; }
}

export function createStage(host, opts = {}) {
  const { transparent = true, detail = 1, preserve = false, shadows = true } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxPixelRatio || 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.classList.add('stage-canvas');

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'stage-labels';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = createStudioEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 1.0;
  envScene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !prefersReducedMotion();
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.9;
  controls.maxDistance = 4.2;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(92);
  controls.minPolarAngle = THREE.MathUtils.degToRad(4);
  controls.screenSpacePanning = true;
  controls.zoomSpeed = 0.8;
  controls.rotateSpeed = 0.75;
  controls.autoRotateSpeed = 1.2;
  controls.target.set(0, 0.42, 0);

  // lights: key with soft shadow, cool rim, warm fill
  const key = new THREE.DirectionalLight(0xffffff, 1.55);
  key.position.set(0.9, 3.8, 1.5);
  key.castShadow = shadows;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -1.3; key.shadow.camera.right = 1.3; key.shadow.camera.top = 1.3; key.shadow.camera.bottom = -1.3;
  key.shadow.camera.near = 1; key.shadow.camera.far = 7;
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.9); rim.position.set(-2.2, 2.0, -2.6); scene.add(rim);
  const fill = new THREE.HemisphereLight(0xffffff, 0xd9d4cc, 0.7); scene.add(fill);

  // ground: shadow catcher + soft contact blob
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.001; blob.renderOrder = -1; scene.add(blob);

  const shellMat = makePolymer('Shell polymer');
  const baseMat = makePolymer('Base polymer');

  const chairRoot = new THREE.Group(); chairRoot.name = 'TABAN chair'; scene.add(chairRoot);
  const dims = new THREE.Group(); dims.visible = false; scene.add(dims);

  let current = null; // { id, group, parts: Map, box }
  let explodeT = 0, explodeTarget = 0;
  let camAnim = null; let dirty = true; let running = true; let raf = 0;
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f());

  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  function fitDistance() {
    const box = current ? current.box : new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 0.85, 0.3));
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const vfov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hfov = Math.atan(Math.tan(vfov) * camera.aspect);
    return (sphere.radius * (opts.fitPadding || 1.12)) / Math.sin(Math.min(vfov, hfov));
  }
  function viewPose(name) {
    const v = VIEWS[name] || VIEWS.persp;
    const target = current ? current.box.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 0.42, 0);
    target.y = Math.max(0.36, target.y - 0.01);
    return { theta: THREE.MathUtils.degToRad(v.theta), phi: THREE.MathUtils.degToRad(v.phi), radius: fitDistance(), target };
  }
  function currentPose() {
    const off = camera.position.clone().sub(controls.target);
    const s = new THREE.Spherical().setFromVector3(off);
    return { theta: s.theta, phi: s.phi, radius: s.radius, target: controls.target.clone() };
  }
  function applyPose(p) {
    const off = new THREE.Vector3().setFromSpherical(new THREE.Spherical(p.radius, p.phi, p.theta));
    controls.target.copy(p.target);
    camera.position.copy(p.target).add(off);
    camera.lookAt(p.target);
    dirty = true;
  }
  function animatePose(to, ms = 650) {
    if (prefersReducedMotion() || ms === 0) { camAnim = null; applyPose(to); controls.update(); return; }
    const from = currentPose();
    let dt = to.theta - from.theta; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
    camAnim = { from, to: { ...to, theta: from.theta + dt }, t0: performance.now(), ms };
  }

  function setView(name, animate = true) { animatePose(viewPose(name), animate ? 650 : 0); }
  function zoom(factor) {
    const p = currentPose();
    p.radius = THREE.MathUtils.clamp(p.radius * factor, controls.minDistance, controls.maxDistance);
    animatePose(p, 260);
  }
  function orbit(dTheta, dPhi) {
    const p = currentPose();
    p.theta += THREE.MathUtils.degToRad(dTheta);
    p.phi = THREE.MathUtils.clamp(p.phi + THREE.MathUtils.degToRad(dPhi), controls.minPolarAngle, controls.maxPolarAngle);
    animatePose(p, 220);
  }
  function pan(dx, dy) {
    const p = currentPose();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    const k = p.radius * 0.06;
    p.target.addScaledVector(right, dx * k).addScaledVector(up, dy * k);
    clampTarget(p.target);
    animatePose(p, 220);
  }
  function clampTarget(t) {
    t.x = THREE.MathUtils.clamp(t.x, -0.45, 0.45);
    t.y = THREE.MathUtils.clamp(t.y, 0.05, 0.95);
    t.z = THREE.MathUtils.clamp(t.z, -0.45, 0.45);
  }
  controls.addEventListener('change', () => { clampTarget(controls.target); dirty = true; });
  controls.addEventListener('start', () => { camAnim = null; });

  // keyboard on the canvas
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const k = e.key; let handled = true;
    if (e.shiftKey && k.startsWith('Arrow')) {
      pan(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0);
    } else if (k === 'ArrowLeft') orbit(-12, 0);
    else if (k === 'ArrowRight') orbit(12, 0);
    else if (k === 'ArrowUp') orbit(0, -6);
    else if (k === 'ArrowDown') orbit(0, 6);
    else if (k === '+' || k === '=') zoom(0.85);
    else if (k === '-' || k === '_') zoom(1.18);
    else if (k === '0' || k === 'Home') setView('persp');
    else handled = false;
    if (handled) e.preventDefault();
  });

  function disposeChair() {
    if (!current) return;
    chairRoot.remove(current.group);
    current.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    current = null;
  }

  function buildDims(id, box, dimsCm) {
    dims.clear();
    const mat = new THREE.LineBasicMaterial({ color: 0x1b2330, transparent: true, opacity: 0.75, depthTest: false });
    const tick = 0.018, pad = 0.06;
    const addLine = (a, b, label, offsetDir) => {
      const pts = [a, b];
      const dir = b.clone().sub(a).normalize();
      const n = offsetDir.clone().normalize().multiplyScalar(tick);
      const g = new THREE.BufferGeometry().setFromPoints([
        ...pts,
        a.clone().add(n), a.clone().sub(n), b.clone().add(n), b.clone().sub(n),
      ]);
      g.setIndex([0, 1, 2, 3, 4, 5]);
      const line = new THREE.LineSegments(g, mat); line.renderOrder = 10; dims.add(line);
      const el = document.createElement('span'); el.className = 'dim-label'; el.textContent = label; el.dir = 'ltr';
      const obj = new CSS2DObject(el); obj.position.copy(a).add(b).multiplyScalar(0.5); dims.add(obj);
      void dir;
    };
    const { min, max } = box;
    const y0 = 0.003;
    addLine(new THREE.Vector3(min.x, y0, max.z + pad), new THREE.Vector3(max.x, y0, max.z + pad), `W ${dimsCm.w} cm`, new THREE.Vector3(0, 0, 1));
    addLine(new THREE.Vector3(max.x + pad, y0, min.z), new THREE.Vector3(max.x + pad, y0, max.z), `D ${dimsCm.d} cm`, new THREE.Vector3(1, 0, 0));
    addLine(new THREE.Vector3(min.x - pad, 0, min.z), new THREE.Vector3(min.x - pad, max.y, min.z), `H ${dimsCm.h} cm`, new THREE.Vector3(1, 0, 0));
    const sh = dimsCm.seat / 100;
    addLine(new THREE.Vector3(min.x - pad, 0, max.z - 0.02), new THREE.Vector3(min.x - pad, sh, max.z - 0.02), `SH ${dimsCm.seat} cm`, new THREE.Vector3(0, 0, 1));
    void id;
  }

  async function setChair(id, config, dimsCm) {
    const data = await loadChairData(id, detail);
    disposeChair();
    const group = new THREE.Group(); group.name = id;
    const parts = new Map();
    for (const p of data.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p.position.slice(), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(p.normal.slice(), 3));
      if (p.index) g.setIndex(new THREE.BufferAttribute(p.index.slice(), 1));
      g.computeBoundingBox(); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, p.role === 'shell' ? shellMat : baseMat);
      mesh.name = p.id; mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.role = p.role;
      const holder = new THREE.Group(); holder.name = p.id; holder.add(mesh);
      group.add(holder); parts.set(p.id, holder);
    }
    chairRoot.add(group);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    current = { id, group, parts, box };
    const fp = box.getSize(new THREE.Vector3());
    blob.scale.set(fp.x * 1.35 / 0.9, fp.z * 1.35 / 0.9, 1);
    blob.position.x = (box.min.x + box.max.x) / 2; blob.position.z = (box.min.z + box.max.z) / 2;
    if (dimsCm) buildDims(id, box, dimsCm);
    setConfig(config);
    explodeT = explodeTarget; applyExplode();
    dirty = true; emit();
    return current;
  }

  function setConfig(cfg) {
    if (!cfg) return;
    applyFinish(shellMat, cfg.shell.hex, cfg.shell.finish);
    applyFinish(baseMat, cfg.base.hex, cfg.base.finish === 'clear' ? 'gloss' : cfg.base.finish);
    baseMat.envMapIntensity = 1;
    // translucent shells should not cast a solid shadow
    if (current) current.group.traverse((o) => { if (o.isMesh && o.userData.role === 'shell') o.castShadow = cfg.shell.finish !== 'clear'; });
    dirty = true;
  }

  function applyExplode() {
    if (!current) return;
    const offs = EXPLODE[current.id] || {};
    const k = ease(explodeT);
    for (const [pid, holder] of current.parts) {
      const o = offs[pid] || [0, 0, 0];
      holder.position.set(o[0] * k, o[1] * k, o[2] * k);
    }
    dirty = true;
  }
  function setExploded(on) { explodeTarget = on ? 1 : 0; if (prefersReducedMotion()) { explodeT = explodeTarget; applyExplode(); } }
  function setDims(on) { dims.visible = on; labels.domElement.style.display = on ? '' : 'none'; dirty = true; }
  setDims(false);
  function setAutoRotate(on) { controls.autoRotate = on && !prefersReducedMotion(); dirty = true; }

  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (camAnim) {
      const t = Math.min(1, (now - camAnim.t0) / camAnim.ms), k = ease(t);
      const { from, to } = camAnim;
      applyPose({
        theta: from.theta + (to.theta - from.theta) * k, phi: from.phi + (to.phi - from.phi) * k,
        radius: from.radius + (to.radius - from.radius) * k, target: from.target.clone().lerp(to.target, k),
      });
      if (t >= 1) camAnim = null;
    }
    if (explodeT !== explodeTarget) {
      explodeT += Math.sign(explodeTarget - explodeT) * dt * 2.2;
      if ((explodeTarget === 1 && explodeT > 1) || (explodeTarget === 0 && explodeT < 0)) explodeT = explodeTarget;
      applyExplode();
    }
    if (controls.update(dt)) dirty = true;
    if (controls.autoRotate) dirty = true;
    if (dirty) { renderer.render(scene, camera); if (dims.visible) labels.render(scene, camera); dirty = false; }
  }
  raf = requestAnimationFrame(frame);
  const onVis = () => { running = !document.hidden; last = performance.now(); };
  document.addEventListener('visibilitychange', onVis);

  function renderNow() { renderer.render(scene, camera); if (dims.visible) labels.render(scene, camera); }

  function snapshot(type = 'image/png', quality) {
    renderNow();
    return new Promise((res) => renderer.domElement.toBlob(res, type, quality));
  }

  async function exportGLB() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const exporter = new GLTFExporter();
    const root = current.group.clone(true);
    root.position.set(0, 0, 0);
    root.traverse((o) => { if (o.isGroup && o !== root) o.position.set(0, 0, 0); });
    root.userData = { generator: 'TABAN ChairStudio', note: 'Visual reconstruction from catalogue references, metres. Not manufacturing CAD.' };
    return new Promise((resolve, reject) => exporter.parse(root, (glb) => resolve(new Blob([glb], { type: 'model/gltf-binary' })), reject, { binary: true }));
  }

  return {
    renderer, camera, controls, scene,
    setChair, setConfig, setView, zoom, orbit, pan, setDims, setExploded, setAutoRotate, snapshot, exportGLB, renderNow,
    get chair() { return current; },
    materialState: () => ({ shell: "#" + shellMat.color.getHexString(), shellFinish: shellMat.userData.finish, shellRoughness: +shellMat.roughness.toFixed(2), base: "#" + baseMat.color.getHexString(), baseFinish: baseMat.userData.finish }),
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    resize,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onVis);
      disposeChair(); controls.dispose(); renderer.dispose(); pmrem.dispose();
      renderer.domElement.remove(); labels.domElement.remove();
    },
  };
}
