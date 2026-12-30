/**
 * Vesper GT — Three.js showroom viewer.
 * Builds the car from src/car.js with the 2K PBR texture set (correct colour spaces:
 * base/emissive = sRGB, normal/roughness/metallic/AO/clearcoat = linear).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createCarMaterials, buildCar } from './car.js';

const LITE = new URLSearchParams(location.search).has('lite'); // ?lite=1 : mobile textures, no PMREM/shadows (weak GPUs)
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e13);
scene.fog = new THREE.Fog(0x0b0e13, 16, 38);

if (!LITE) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
}

/* studio lighting (environment provides reflections only — no baked lighting on the car) */
const key = new THREE.DirectionalLight(0xffffff, 2.0);
key.position.set(5, 8, -4);
key.castShadow = !LITE;
if (LITE) key.intensity = 2.6;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -4; key.shadow.camera.right = 4;
key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
key.shadow.camera.far = 25; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015;
scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 1.1);
rim.position.set(-6, 3, 6); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe2b8, 0.35);
fill.position.set(-4, 2, -5); scene.add(fill);

/* studio floor */
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 64),
  new THREE.MeshStandardMaterial({ color: 0x12151c, roughness: 0.92, metalness: 0.05 })
);
floor.name = 'Studio_Floor';
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(30, 30, 0x2a3344, 0x1a2029);
grid.position.y = 0.0015;
grid.material.transparent = true; grid.material.opacity = 0.35;
grid.name = 'Studio_Grid';
scene.add(grid);
const ringMesh = new THREE.Mesh(
  new THREE.RingGeometry(3.35, 3.40, 96),
  new THREE.MeshBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
);
ringMesh.rotation.x = -Math.PI / 2; ringMesh.position.y = 0.003;
ringMesh.name = 'Studio_AccentRing';
scene.add(ringMesh);

/* ---- materials (2K PBR set) ---- */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const manager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(manager);
const getTexture = (file, { srgb, repeat }) => {
  const t = texLoader.load(`${LITE ? 'textures-mobile' : 'textures'}/${file}.png`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  return t;
};
const mats = createCarMaterials(getTexture);

/* ---- car ---- */
const car = buildCar(mats);
scene.add(car.group);

/* exploded-view registry (base positions captured before any animation) */
const explodeItems = [];
function regExplode(obj, dx, dy, dz) {
  if (obj) explodeItems.push({ obj, base: obj.position.clone(), dir: new THREE.Vector3(dx, dy, dz) });
}
for (const w of car.wheels) regExplode(w, Math.sign(w.position.x) * 0.42, 0, 0);
regExplode(car.doorL, -0.26, 0, 0);
regExplode(car.doorR, 0.26, 0, 0);
regExplode(car.hoodPivot, 0, 0.38, 0);
regExplode(car.group.getObjectByName('EngineBay'), 0, 0.20, 0);
regExplode(car.group.getObjectByName('Taillight_Bar'), 0, 0, 0.34);
regExplode(car.group.getObjectByName('Headlight_L'), 0, 0, -0.30);
regExplode(car.group.getObjectByName('Headlight_R'), 0, 0, -0.30);
regExplode(car.group.getObjectByName('Grille_Front'), 0, 0, -0.34);
regExplode(car.group.getObjectByName('Diffuser_Rear'), 0, -0.04, 0.36);
regExplode(car.group.getObjectByName('Splitter_Front'), 0, -0.05, -0.28);
regExplode(car.group.getObjectByName('Roof_Panel'), 0, 0.30, 0);

/* ---- camera ---- */
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 120);
camera.position.set(4.9, 1.45, -4.4);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.55, 0);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.minDistance = 0.35; controls.maxDistance = 20;
controls.maxPolarAngle = 1.54;
controls.autoRotateSpeed = 1.4;

let camAnim = null;
function flyTo(pos, tgt, dur = 1300) {
  camAnim = {
    t0: performance.now(), dur,
    p0: camera.position.clone(), p1: new THREE.Vector3(...pos),
    g0: controls.target.clone(), g1: new THREE.Vector3(...tgt),
  };
}
controls.addEventListener('start', () => { camAnim = null; });

const VIEWS = {
  hero:     [[4.9, 1.45, -4.4], [0, 0.55, 0]],
  front:    [[0, 0.78, -6.6], [0, 0.55, -0.4]],
  side:     [[6.8, 0.82, 0], [0, 0.55, 0]],
  rear:     [[-4.6, 1.5, 4.7], [0, 0.60, 0.2]],
  top:      [[0.02, 8.6, 0.02], [0, 0.2, 0]],
  wheel:    [[1.95, 0.52, -2.25], [0.78, 0.34, -1.38]],
  interior: [[0, 1.02, 0.85], [-0.12, 0.72, -0.45]],
};

/* ---- UI state ---- */
const state = { doors: 0, hood: 0, doorsT: 0, hoodT: 0, spin: false, explode: 0, explodeT: 0, steer: 0 };
const $ = id => document.getElementById(id);
function bindToggle(id, fn) {
  const el = $(id);
  el.addEventListener('click', () => {
    const on = el.getAttribute('aria-pressed') !== 'true';
    el.setAttribute('aria-pressed', String(on));
    fn(on);
  });
  return el;
}
const btnDoors = bindToggle('btnDoors', on => { state.doorsT = on ? 1 : 0; });
bindToggle('btnHood', on => { state.hoodT = on ? 1 : 0; });
bindToggle('btnSpin', on => { state.spin = on; });
bindToggle('btnRotate', on => { controls.autoRotate = on; });

$('explode').addEventListener('input', e => { state.explodeT = e.target.value / 100; });

$('swatches').addEventListener('click', e => {
  const b = e.target.closest('button[data-color]'); if (!b) return;
  document.querySelectorAll('#swatches .sw').forEach(x => x.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  mats.paint.color.setHex(parseInt(b.dataset.color));
});

document.querySelectorAll('#cambar button[data-view]').forEach(b => {
  b.addEventListener('click', () => {
    const v = VIEWS[b.dataset.view]; if (!v) return;
    flyTo(v[0], v[1]);
    if (b.dataset.view === 'interior' && state.doorsT === 0) btnDoors.click();
  });
});

$('btnGlb').addEventListener('click', () => {
  const exporter = new GLTFExporter();
  exporter.parse(car.group,
    res => {
      const blob = new Blob([res], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'vesper-gt-browser.glb';
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    },
    err => console.error('GLB export failed', err),
    { binary: true });
});

$('btnShot').addEventListener('click', () => {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = 'vesper-gt.png'; a.click();
});

/* ---- loader overlay ---- */
let firstFrame = true;
manager.onLoad = () => document.getElementById('loader').classList.add('done');
manager.onError = () => document.getElementById('loadmsg').textContent = 'Some textures failed to load — check the textures/ folder.';

/* ---- loop ---- */
const clock = new THREE.Clock();
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  state.doors += (state.doorsT - state.doors) * Math.min(1, dt * 5);
  state.hood += (state.hoodT - state.hood) * Math.min(1, dt * 5);
  state.explode += (state.explodeT - state.explode) * Math.min(1, dt * 6);

  car.doorL.rotation.y = -state.doors * 0.92;
  car.doorR.rotation.y = state.doors * 0.92;
  car.hoodPivot.rotation.x = -0.16 + state.hood * 0.72;

  for (const it of explodeItems)
    it.obj.position.copy(it.base).addScaledVector(it.dir, state.explode);

  if (state.spin) {
    car.wheelSpins.forEach((spin, i) => {
      spin.rotation.x -= car.wheels[i].userData.spinDir * dt * 7.0;
    });
    if (car.steering) car.steering.rotation.z = Math.sin(t * 0.7) * 0.38;
  } else if (car.steering) {
    car.steering.rotation.z *= 0.9;
  }

  if (camAnim) {
    const k = Math.min(1, (performance.now() - camAnim.t0) / camAnim.dur);
    const e = ease(k);
    camera.position.lerpVectors(camAnim.p0, camAnim.p1, e);
    controls.target.lerpVectors(camAnim.g0, camAnim.g1, e);
    if (k >= 1) camAnim = null;
  }

  controls.update();
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    const info = renderer.info.render;
    document.getElementById('statline').innerHTML =
      `<b>${info.calls}</b> calls · <b>${(info.triangles / 1000).toFixed(0)}k</b> tris<br>2K PBR · ACES · sRGB out`;
  }
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
