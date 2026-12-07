import * as THREE from 'three';

/**
 * Procedural photo-studio environment for reflections: a soft grey cyclorama with a large key
 * softbox, two vertical strip lights and a dim overhead panel. Built from geometry so it needs
 * no HDR download, and tuned so glossy black reads black with crisp, controlled highlights.
 */
export function createStudioEnvironment() {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir;
        void main(){
          float y = vDir.y;
          vec3 floorC = vec3(0.16, 0.16, 0.17);
          vec3 horizon = vec3(0.40, 0.41, 0.43);
          vec3 sky = vec3(0.22, 0.225, 0.235);
          vec3 c = y < 0.0 ? mix(horizon, floorC, smoothstep(0.0, 0.35, -y)) : mix(horizon, sky, smoothstep(0.0, 0.6, y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  scene.add(dome);
  const panel = (w, h, intensity, pos, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0.6, 0); scene.add(m); return m;
  };
  panel(4.2, 2.6, 3.4, [2.6, 5.2, 3.6]);            // key softbox, front-right high
  panel(0.9, 5.0, 2.2, [-5.2, 1.6, 1.2], 0xf2f6ff); // cool strip, left
  panel(0.9, 5.0, 1.6, [4.8, 1.4, -3.6], 0xfff4ea); // warm strip, back-right (rim)
  panel(2.6, 2.6, 0.9, [0, 7.5, 0.5]);              // dim overhead
  return scene;
}
