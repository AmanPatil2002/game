/**
 * sports-coupe/src/car.js
 * Procedural, production-structured original sports coupe (no logos/badging).
 *
 * Coordinate system (metres, real-world scale):
 *   +X = car right, +Y = up, +Z = rearward  (front of car faces -Z), ground plane y = 0.
 * Every opening panel is a Group whose pivot sits on its real hinge line:
 *   - Hood_Pivot     at the cowl (windshield base), axis = X
 *   - Door_L_Pivot / Door_R_Pivot at the A-pillar front edge, axis = Y
 *   - Wheel_*        at hub centre; child *_Spin rotates about the axle (X)
 *   - SteeringWheel_Pivot on the column axis
 * Node names are stable and documented in README.md (GLB uses the same names).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DIMENSIONS = {
  length: 4.61, width: 1.92, height: 1.17, wheelbase: 2.68,
  trackFront: 1.62, trackRear: 1.60,
  frontAxleZ: -1.38, rearAxleZ: 1.30,
  tireFront: '265/35 ZR20', tireRear: '295/30 ZR20',
  tireRadiusFront: 0.347, tireRadiusRear: 0.342,
  tireWidthFront: 0.265, tireWidthRear: 0.295, rimRadius: 0.254,
};

/* Material definitions. `maps` keys are file basenames under textures/.
   Used by the Three.js viewer (PNG sets) and by the GLB exporter (ORM-packed). */
export const MATERIAL_DEFS = {
  paint: {
    name: 'Paint_MetallicBlue_Clearcoat', color: 0x0b55d9, roughness: 1.0, metalness: 1.0,
    clearcoat: 1.0, clearcoatRoughness: 0.02, repeat: [3, 3], normalScale: 1.0, envMapIntensity: 1.35,
    maps: { base: 'paint_baseColor', normal: 'paint_normal', roughness: 'paint_roughness', metallic: 'paint_metallic', ao: 'paint_ao', clearcoat: 'paint_clearcoat', clearcoatRoughness: 'paint_clearcoatRoughness', emissive: 'paint_emissive' },
  },
  carbon: {
    name: 'CarbonFiber_2x2Twill_Clearcoat', color: 0xffffff, roughness: 1.0, metalness: 1.0,
    clearcoat: 0.85, clearcoatRoughness: 0.03, repeat: [6, 6], normalScale: 1.0, envMapIntensity: 1.25,
    maps: { base: 'carbon_baseColor', normal: 'carbon_normal', roughness: 'carbon_roughness', metallic: 'carbon_metallic', ao: 'carbon_ao', clearcoat: 'carbon_clearcoat', clearcoatRoughness: 'carbon_clearcoatRoughness', emissive: 'carbon_emissive' },
  },
  aluminum: {
    name: 'BrushedAluminum', color: 0xffffff, roughness: 1.0, metalness: 1.0,
    repeat: [2, 2], normalScale: 0.7,
    maps: { base: 'aluminum_baseColor', normal: 'aluminum_normal', roughness: 'aluminum_roughness', metallic: 'aluminum_metallic', ao: 'aluminum_ao', emissive: 'aluminum_emissive' },
  },
  exhaustMetal: {
    name: 'Exhaust_PolishedTitanium', color: 0xf2f4f6, roughness: 0.45, metalness: 1.0,
    repeat: [1, 1], normalScale: 0.5,
    maps: { base: 'aluminum_baseColor', normal: 'aluminum_normal', roughness: 'aluminum_roughness', metallic: 'aluminum_metallic', ao: 'aluminum_ao', emissive: 'aluminum_emissive' },
  },
  rubber: {
    name: 'Rubber_Sidewall', color: 0xffffff, roughness: 1.0, metalness: 0.0,
    repeat: [4, 4], normalScale: 0.8,
    maps: { base: 'rubber_baseColor', normal: 'rubber_normal', roughness: 'rubber_roughness', metallic: 'rubber_metallic', ao: 'rubber_ao', emissive: 'rubber_emissive' },
  },
  tread: {
    name: 'Rubber_Tread_Siped', color: 0xffffff, roughness: 1.0, metalness: 0.0,
    repeat: [3, 1], normalScale: 0.85,
    maps: { base: 'tread_baseColor', normal: 'tread_normal', roughness: 'tread_roughness', metallic: 'tread_metallic', ao: 'tread_ao', emissive: 'tread_emissive' },
  },
  brake: {
    name: 'BrakeDisc_MachinedDrilledSlotted', color: 0xffffff, roughness: 1.0, metalness: 1.0,
    repeat: [1, 1], normalScale: 1.0,
    maps: { base: 'brake_baseColor', normal: 'brake_normal', roughness: 'brake_roughness', metallic: 'brake_metallic', ao: 'brake_ao', emissive: 'brake_emissive' },
  },
  leather: {
    name: 'Leather_Black_PebbleGrain', color: 0xffffff, roughness: 1.0, metalness: 0.0,
    repeat: [3, 3], normalScale: 1.0, sheen: 0.35,
    maps: { base: 'leather_baseColor', normal: 'leather_normal', roughness: 'leather_roughness', metallic: 'leather_metallic', ao: 'leather_ao', emissive: 'leather_emissive' },
  },
  grille: {
    name: 'Grille_DiamondMesh', color: 0xffffff, roughness: 1.0, metalness: 1.0,
    repeat: [5, 2], normalScale: 1.0,
    maps: { base: 'grille_baseColor', normal: 'grille_normal', roughness: 'grille_roughness', metallic: 'grille_metallic', ao: 'grille_ao', emissive: 'grille_emissive' },
  },
  ledHead: {
    name: 'LED_Headlamp_Emissive', color: 0x111111, roughness: 0.35, metalness: 0.2,
    emissive: 0xdff2ff, emissiveIntensity: 2.8, repeat: [1, 1], normalScale: 1.0,
    maps: { base: 'ledHead_baseColor', normal: 'ledHead_normal', roughness: 'ledHead_roughness', metallic: 'ledHead_metallic', ao: 'ledHead_ao', emissive: 'ledHead_emissive' },
  },
  ledTail: {
    name: 'LED_TaillightBar_Emissive', color: 0x1a0505, roughness: 0.4, metalness: 0.2,
    emissive: 0xff2018, emissiveIntensity: 2.6, repeat: [1, 1], normalScale: 1.0,
    maps: { base: 'ledTail_baseColor', normal: 'ledTail_normal', roughness: 'ledTail_roughness', metallic: 'ledTail_metallic', ao: 'ledTail_ao', emissive: 'ledTail_emissive' },
  },
  display: {
    name: 'Display_Emissive', color: 0x050505, roughness: 0.3, metalness: 0.0,
    emissive: 0xffffff, emissiveIntensity: 1.7, repeat: [1, 1], normalScale: 1.0,
    maps: { base: 'display_baseColor', normal: 'display_normal', roughness: 'display_roughness', metallic: 'display_metallic', ao: 'display_ao', emissive: 'display_emissive' },
  },
  /* ---- untextured production trim ---- */
  darkMetal:   { name: 'DarkMetal_Trim', color: 0x2b2f33, roughness: 0.42, metalness: 0.85 },
  blackTrim:   { name: 'BlackTrim_Matte', color: 0x0d0e10, roughness: 0.62, metalness: 0.25 },
  carpet:      { name: 'Carpet_Interior', color: 0x16171a, roughness: 0.96, metalness: 0.0 },
  seatbelt:    { name: 'Seatbelt_Webbing', color: 0x22242a, roughness: 0.9, metalness: 0.0 },
  caliper:     { name: 'BrakeCaliper_BluePaint', color: 0x1246c8, roughness: 0.32, metalness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  glass:       { name: 'Glass_Tinted', color: 0x1e2c3a, roughness: 0.22, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.06, alpha: 0.58, envMapIntensity: 1.4 },
  lens:        { name: 'Lens_SmokedPolycarbonate', color: 0x767f88, roughness: 0.08, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08, alpha: 0.34, envMapIntensity: 1.1 },
  amber:       { name: 'LED_Amber_Indicator', color: 0x2a1200, roughness: 0.4, metalness: 0.1, emissive: 0xff8a00, emissiveIntensity: 1.8 },
  thread:      { name: 'Stitching_Thread', color: 0xd9d0bf, roughness: 0.82, metalness: 0.0 },
};

/**
 * Build the material set. getTexture(file, {srgb, repeat}) -> THREE.Texture | null.
 * Pass a function returning null for a texture-free build (GLB geometry export).
 */
export function createCarMaterials(getTexture = () => null) {
  const mats = {};
  for (const [key, def] of Object.entries(MATERIAL_DEFS)) {
    const m = new THREE.MeshPhysicalMaterial({
      color: def.color, roughness: def.roughness, metalness: def.metalness,
      envMapIntensity: def.envMapIntensity ?? 1.0,
    });
    if (def.clearcoat) { m.clearcoat = def.clearcoat; m.clearcoatRoughness = def.clearcoatRoughness ?? 0.25; }
    if (def.sheen) { m.sheen = def.sheen; m.sheenRoughness = 0.55; m.sheenColor = new THREE.Color(0x8a8f98); }
    if (def.alpha !== undefined && def.alpha < 1) {
      m.transparent = true; m.opacity = def.alpha; m.depthWrite = false;
    }
    if (def.emissive) { m.emissive = new THREE.Color(def.emissive); m.emissiveIntensity = def.emissiveIntensity ?? 1; }
    if (def.maps) {
      const rep = def.repeat || [1, 1];
      const tex = (name, srgb) => getTexture(name, { srgb, repeat: rep });
      if (def.maps.base) m.map = tex(def.maps.base, true);
      if (def.maps.normal) { m.normalMap = tex(def.maps.normal, false); m.normalScale = new THREE.Vector2(def.normalScale ?? 1, def.normalScale ?? 1); }
      if (def.maps.roughness) m.roughnessMap = tex(def.maps.roughness, false);
      if (def.maps.metallic) m.metalnessMap = tex(def.maps.metallic, false);
      if (def.maps.ao) m.aoMap = tex(def.maps.ao, false);
      if (def.maps.clearcoat) m.clearcoatMap = tex(def.maps.clearcoat, false);
      if (def.maps.clearcoatRoughness) m.clearcoatRoughnessMap = tex(def.maps.clearcoatRoughness, false);
      if (def.maps.emissive) m.emissiveMap = tex(def.maps.emissive, true);
    }
    m.name = def.name;
    m.userData.defKey = key;
    mats[key] = m;
  }
  return mats;
}

/* ------------------------------------------------------------------ helpers */
function grp(name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); return g;
}
function mesh(geo, mat, name, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name; m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, mat, name, x, y, z, rx, ry, rz) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, name, x, y, z, rx, ry, rz);
const rbox = (w, h, d, r, mat, name, x, y, z, rx, ry, rz) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, name, x, y, z, rx, ry, rz);
const cylX = (r, len, mat, name, x, y, z, seg = 32) => { // cylinder with axis = X
  const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2);
  return mesh(g, mat, name, x, y, z);
};
const cylZ = (r, len, mat, name, x, y, z, seg = 32) => { // cylinder with axis = Z
  const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2);
  return mesh(g, mat, name, x, y, z);
};

/** Side-profile extrusion: pts are Vector2(longitudinalZ, height). Extrudes across car width (X), centred. */
function extrudeProfile(pts, width, bevelSize, bevelThickness, mat, name) {
  const shape = new THREE.Shape(); shape.setFromPoints(pts);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width, steps: 1, bevelEnabled: bevelThickness > 0,
    bevelThickness, bevelSize, bevelSegments: 4,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // shape X -> world +Z, extrusion -> world X
  return mesh(geo, mat, name);
}
function smoothTop(ctrl, samples = 90) {
  return new THREE.SplineCurve(ctrl.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(samples);
}
function archPts(cz, cy, r, a0, a1, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    pts.push(new THREE.Vector2(cz + r * Math.cos(a), cy + r * Math.sin(a)));
  }
  return pts;
}
const V2 = (z, y) => new THREE.Vector2(z, y);

/* ------------------------------------------------------------------ body */
function buildBody(m) {
  const body = grp('Body');
  const FRONT = DIMENSIONS.frontAxleZ, REAR = DIMENSIONS.rearAxleZ;
  const rF = DIMENSIONS.tireRadiusFront, rR = DIMENSIONS.tireRadiusRear;

  /* Main tub silhouette with real wheel-arch cutouts in the outline. */
  const top = smoothTop([
    [-2.17, 0.16], [-2.22, 0.30], [-2.16, 0.50], [-1.92, 0.62], [-1.68, 0.71], [-1.40, 0.765],
    [-1.08, 0.79], [-0.88, 0.815], [-0.82, 0.55], [-0.78, 0.32], [0.20, 0.29], [1.15, 0.30],
    [1.42, 0.90], [1.70, 0.945], [1.92, 0.97], [2.14, 0.93], [2.22, 0.70], [2.20, 0.42], [2.07, 0.20], [2.00, 0.13],
  ], 130);
  const bottom = [
    V2(1.86, 0.11),
    ...archPts(REAR, rR, 0.44, -0.35, Math.PI + 0.35),
    V2(0.55, 0.11), V2(-0.58, 0.11),
    ...archPts(FRONT, rF, 0.40, -0.35, Math.PI + 0.35),
    V2(-1.96, 0.11),
  ];
  const main = extrudeProfile([...top, ...bottom], 1.78, 0.04, 0.07, m.paint, 'Body_Main');
  body.add(main);

  /* Inner structure: blocks see-through in the arch tunnels, sits clear of both tyres. */
  body.add(rbox(1.24, 0.20, 3.80, 0.03, m.blackTrim, 'Underbody_Core', 0, 0.15, 0));
  body.add(box(1.70, 0.03, 4.10, m.blackTrim, 'Undertray_FlatFloor', 0, 0.095, 0));

  /* Wheel-well tubs (dark domes inside each arch). */
  for (const [tag, x, z, r] of [
    ['FL', -0.60, FRONT, rF], ['FR', 0.60, FRONT, rF],
    ['RL', -0.59, REAR, rR], ['RR', 0.59, REAR, rR]]) {
    const g = new THREE.SphereGeometry(r + 0.075, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const liner = mesh(g, m.blackTrim, `WheelWell_${tag}`, x, r - 0.03, z);
    liner.scale.set(0.38, 0.92, 1.0);
    body.add(liner);
  }

  /* Rear haunch muscle over the rear wheels. */
  for (const s of [-1, 1]) {
    const h = mesh(new THREE.SphereGeometry(1, 36, 20), m.paint,
      s < 0 ? 'RearHaunch_L' : 'RearHaunch_R', s * 0.70, 0.74, 1.32);
    h.scale.set(0.30, 0.205, 0.74);
    body.add(h);
    /* Side skirts (carbon) between the arches. */
    body.add(rbox(0.05, 0.09, 1.18, 0.015, m.carbon, s < 0 ? 'SideSkirt_L' : 'SideSkirt_R', s * 0.945, 0.155, 0.02));
    /* Front fender vent, ahead of the door. */
    const vent = grp(s < 0 ? 'FenderVent_L' : 'FenderVent_R', s * 0.956, 0.685, -1.06);
    vent.add(box(0.012, 0.13, 0.26, m.blackTrim, 'VentPocket', 0, 0, 0));
    vent.add(box(0.010, 0.11, 0.035, m.carbon, 'VentBlade', s * 0.006, 0, 0.03, 0.5, 0, 0));
    body.add(vent);
    /* Rear quarter vent behind the door. */
    const rv = grp(s < 0 ? 'QuarterVent_L' : 'QuarterVent_R', s * 0.95, 0.80, 1.50);
    rv.add(box(0.012, 0.11, 0.24, m.blackTrim, 'VentPocket', 0, 0, 0));
    rv.add(box(0.010, 0.095, 0.035, m.carbon, 'VentBlade', s * 0.006, 0, -0.02, -0.55, 0, 0));
    body.add(rv);
  }

  /* ---- greenhouse: tinted core (windshield / rear glass), roof, pillars ---- */
  const ghTop = smoothTop([
    [-0.98, 0.76], [-0.76, 0.96], [-0.42, 1.095], [0.0, 1.13], [0.45, 1.125],
    [0.85, 1.06], [1.25, 0.96], [1.58, 0.885], [1.70, 0.855],
  ], 60);
  const ghBottom = [V2(1.55, 0.80), V2(0.8, 0.79), V2(-0.2, 0.78)];
  const glassCore = extrudeProfile([...ghTop, ...ghBottom], 1.30, 0.04, 0.085, m.glass, 'Glass_GreenhouseCore');
  glassCore.castShadow = false;
  body.add(glassCore);

  const roofTop = smoothTop([[-0.50, 1.075], [-0.28, 1.12], [0.05, 1.135], [0.38, 1.13], [0.60, 1.105]], 36);
  const roofPts = [...roofTop, V2(0.58, 1.06), V2(0.20, 1.075), V2(-0.20, 1.07), V2(-0.48, 1.03)];
  body.add(extrudeProfile(roofPts, 1.22, 0.03, 0.05, m.paint, 'Roof_Panel'));

  for (const s of [-1, 1]) {
    body.add(rbox(0.055, 0.52, 0.075, 0.015, m.paint, s < 0 ? 'PillarA_L' : 'PillarA_R',
      s * 0.685, 0.955, -0.72, 0.98, 0, 0));
    const cPts = [V2(0.82, 0.855), V2(1.02, 1.03), V2(1.32, 0.99), V2(1.60, 0.87)];
    const cp = extrudeProfile(cPts, 0.018, 0.012, 0.006, m.paint, s < 0 ? 'PillarC_L' : 'PillarC_R');
    cp.position.x = s * 0.745;
    body.add(cp);
  }
  /* Windshield wiper parked at the cowl. */
  body.add(box(0.52, 0.014, 0.03, m.blackTrim, 'Wiper_Front', 0, 0.795, -0.965, 0.95, 0, 0.06));

  /* ---- front aero & intake ---- */
  const splitter = rbox(1.66, 0.045, 0.32, 0.012, m.carbon, 'Splitter_Front', 0, 0.105, -2.09, -0.05, 0, 0);
  body.add(splitter);
  const grilleG = grp('Grille_Front', 0, 0.335, -2.218);
  grilleG.rotation.x = -0.16;
  grilleG.add(rbox(1.34, 0.24, 0.055, 0.02, m.grille, 'Grille_MeshPanel', 0, 0, 0));
  grilleG.add(box(1.30, 0.013, 0.02, m.darkMetal, 'Grille_Slat_Top', 0, 0.055, -0.035));
  grilleG.add(box(1.30, 0.013, 0.02, m.darkMetal, 'Grille_Slat_Bottom', 0, -0.060, -0.035));
  grilleG.add(box(0.10, 0.20, 0.02, m.carbon, 'Grille_Divider', 0, 0, -0.038));
  body.add(grilleG);
  for (const s of [-1, 1]) {
    body.add(rbox(0.36, 0.15, 0.07, 0.02, m.blackTrim, s < 0 ? 'IntakeCorner_L' : 'IntakeCorner_R',
      s * 0.80, 0.33, -2.15, 0, -s * 0.45, 0));
    body.add(box(0.20, 0.018, 0.02, m.carbon, s < 0 ? 'Canard_L' : 'Canard_R',
      s * 0.86, 0.44, -2.08, 0, -s * 0.5, s * 0.15));
  }

  /* ---- rear: ducktail, panel, light bar, diffuser, exhausts ---- */
  body.add(rbox(1.55, 0.04, 0.20, 0.012, m.carbon, 'Ducktail_SpoilerLip', 0, 0.955, 2.10, -0.32, 0, 0));
  body.add(rbox(1.72, 0.36, 0.06, 0.02, m.blackTrim, 'Rear_Panel', 0, 0.575, 2.225));
  body.add(box(0.54, 0.15, 0.02, m.darkMetal, 'PlateRecess', 0, 0.65, 2.26));
  body.add(box(0.16, 0.035, 0.015, m.lens, 'ReverseLight', 0, 0.475, 2.26));

  const tail = grp('Taillight_Bar', 0, 0.845, 2.235);
  tail.add(rbox(1.58, 0.105, 0.07, 0.025, m.darkMetal, 'Taillight_Housing', 0, 0, 0));
  tail.add(box(1.50, 0.038, 0.018, m.ledTail, 'Taillight_LEDStrip', 0, 0.008, 0.038));
  tail.add(box(1.50, 0.012, 0.014, m.ledTail, 'Taillight_LEDStrip_Lower', 0, -0.032, 0.036));
  for (const s of [-1, 1]) tail.add(box(0.07, 0.05, 0.018, m.amber, s < 0 ? 'Indicator_L' : 'Indicator_R', s * 0.72, 0, 0.038));
  body.add(tail);

  const diffuser = grp('Diffuser_Rear', 0, 0.175, 2.12);
  diffuser.rotation.x = 0.16;
  diffuser.add(rbox(1.62, 0.17, 0.26, 0.02, m.carbon, 'Diffuser_Blade', 0, 0, 0));
  for (let i = -2; i <= 2; i++)
    diffuser.add(box(0.018, 0.20, 0.28, m.carbon, `Diffuser_Fin_${i + 3}`, i * 0.30, -0.015, 0.02));
  body.add(diffuser);

  for (const s of [-1, 1]) {
    const ex = grp(s < 0 ? 'Exhaust_L' : 'Exhaust_R', 0, 0, 0);
    for (const dx of [0.52, 0.665]) {
      ex.add(cylZ(0.046, 0.15, m.exhaustMetal, `ExhaustTip_${s < 0 ? 'L' : 'R'}${dx < 0.6 ? 1 : 2}`, s * dx, 0.305, 2.25));
      ex.add(cylZ(0.036, 0.155, m.blackTrim, 'ExhaustBore', s * dx, 0.305, 2.247));
      const ring = mesh(new THREE.TorusGeometry(0.047, 0.0075, 10, 28), m.exhaustMetal, 'ExhaustLip', s * dx, 0.305, 2.32);
      ex.add(ring);
    }
    body.add(ex);
  }
  return body;
}

/* ------------------------------------------------------------------ hood */
function buildHood(m) {
  const pivot = grp('Hood_Pivot', 0, 0.815, -0.92);
  pivot.rotation.x = -0.16; // closed rake; opening adds +angle about X
  pivot.add(rbox(1.52, 0.018, 1.12, 0.008, m.blackTrim, 'Hood_GapUnderlay', 0, -0.014, -0.555));
  pivot.add(rbox(1.46, 0.034, 1.05, 0.014, m.paint, 'Hood_Panel', 0, 0, -0.545));
  pivot.add(box(0.07, 0.014, 0.88, m.paint, 'Hood_CenterCrease', 0, 0.018, -0.55));
  for (const s of [-1, 1]) {
    const vent = grp(s < 0 ? 'HoodVent_L' : 'HoodVent_R', s * 0.36, 0.018, -0.42);
    vent.add(box(0.32, 0.010, 0.36, m.blackTrim, 'HoodVent_Pocket', 0, 0, 0));
    for (let i = -1; i <= 1; i++)
      vent.add(box(0.30, 0.012, 0.035, m.carbon, 'HoodVent_Blade', 0, 0.004, i * 0.11, 0.35, 0, 0));
    pivot.add(vent);
    pivot.add(box(0.09, 0.025, 0.06, m.aluminum, s < 0 ? 'HoodHinge_L' : 'HoodHinge_R', s * 0.55, -0.01, 0.03));
  }
  return pivot;
}
function buildEngineBay(m) {
  const g = grp('EngineBay');
  g.add(rbox(1.28, 0.09, 0.95, 0.02, m.blackTrim, 'Engine_Block', 0, 0.655, -1.42));
  g.add(rbox(0.88, 0.025, 0.58, 0.01, m.carbon, 'Engine_Cover', 0, 0.71, -1.42));
  g.add(box(0.60, 0.012, 0.10, m.aluminum, 'Engine_CoverStripe', 0, 0.725, -1.42));
  for (const s of [-1, 1])
    g.add(cylX(0.016, 0.5, m.aluminum, s < 0 ? 'StrutBrace_L' : 'StrutBrace_R', s * 0.52, 0.72, -1.42));
  return g;
}

/* ------------------------------------------------------------------ doors */
function buildDoor(m, s) { // s: +1 right (+X), -1 left (-X)
  const side = s > 0 ? 'R' : 'L';
  const pivot = grp(`Door_${side}_Pivot`, s * 0.945, 0, -0.93);
  const outline = [
    V2(0.04, 0.205), V2(0.04, 0.58), V2(0.10, 0.815), V2(0.52, 0.875), V2(1.12, 0.895),
    V2(1.46, 0.86), V2(1.50, 0.45), V2(1.44, 0.205),
  ];
  /* dark gap shadow plate behind the door skin */
  pivot.add(box(0.014, 0.70, 1.46, m.blackTrim, `Door_${side}_GapUnderlay`, -s * 0.006, 0.54, 0.76));
  const skin = extrudeProfile(outline, 0.026, 0.010, 0.008, m.paint, `Door_${side}_Panel`);
  skin.position.x = s * 0.008;
  pivot.add(skin);

  /* frameless side glass, carried by the door */
  const glassPts = smoothTop([[0.06, 0.855], [0.30, 1.075], [0.64, 1.125], [1.28, 1.125], [1.60, 1.005], [1.66, 0.87]], 36);
  const glass = extrudeProfile([...glassPts, V2(1.30, 0.855), V2(0.60, 0.85)], 0.016, 0.006, 0.006, m.glass, `Door_${side}_Glass`);
  glass.position.x = s * 0.004;
  glass.castShadow = false;
  pivot.add(glass);
  pivot.add(box(0.02, 0.30, 0.05, m.blackTrim, `Door_${side}_BPillar`, s * 0.006, 0.99, 1.60, 0.18, 0, 0));

  /* handle, mirror */
  pivot.add(rbox(0.028, 0.024, 0.22, 0.008, m.darkMetal, `Door_${side}_Handle`, s * 0.032, 0.795, 1.30));
  const mir = grp(`Mirror_${side}`, s * 0.02, 0.98, 0.10);
  mir.add(box(0.09, 0.018, 0.032, m.paint, 'Mirror_Stalk', s * 0.045, -0.01, 0));
  mir.add(rbox(0.075, 0.095, 0.17, 0.02, m.paint, 'Mirror_Housing', s * 0.095, 0.015, 0));
  mir.add(box(0.06, 0.075, 0.012, m.exhaustMetal, 'Mirror_Glass', s * 0.095, 0.015, 0.088));
  pivot.add(mir);

  /* inner door card: leather, armrest, pull, speaker, switch trim */
  const card = grp(`DoorCard_${side}`, -s * 0.045, 0, 0);
  card.add(rbox(0.035, 0.54, 1.02, 0.015, m.leather, 'Card_Panel', 0, 0.56, 0.78));
  card.add(rbox(0.075, 0.065, 0.46, 0.02, m.leather, 'Card_Armrest', -s * 0.045, 0.71, 0.82));
  card.add(box(0.05, 0.025, 0.30, m.aluminum, 'Card_PullHandle', -s * 0.03, 0.775, 0.42));
  card.add(box(0.03, 0.018, 0.20, m.carbon, 'Card_SwitchPanel', -s * 0.035, 0.745, 0.55));
  card.add(cylX(0.095, 0.022, m.blackTrim, 'Card_Speaker', -s * 0.012, 0.33, 0.38));
  card.add(cylX(0.055, 0.026, m.darkMetal, 'Card_SpeakerCone', -s * 0.014, 0.33, 0.38));
  pivot.add(card);
  return pivot;
}

/* ------------------------------------------------------------------ lights */
function buildHeadlight(m, s) {
  const side = s > 0 ? 'R' : 'L';
  const g = grp(`Headlight_${side}`, s * 0.615, 0.615, -2.145);
  g.rotation.y = -s * 0.34;
  g.add(rbox(0.50, 0.125, 0.11, 0.025, m.darkMetal, 'Headlight_Housing', 0, 0, 0));
  g.add(box(0.46, 0.095, 0.016, m.lens, 'Headlight_Lens', 0, 0, -0.057));
  g.add(box(0.43, 0.022, 0.012, m.ledHead, 'Headlight_DRL_Strip', 0, 0.030, -0.068));
  for (const dx of [-0.12, 0.12]) {
    g.add(cylZ(0.040, 0.035, m.darkMetal, 'Projector_Barrel', dx, -0.020, -0.050));
    g.add(cylZ(0.030, 0.02, m.ledHead, 'Projector_Lens', dx, -0.020, -0.072));
  }
  g.add(box(0.055, 0.038, 0.012, m.amber, 'Headlight_Indicator', s * 0.21, -0.022, -0.066));
  return g;
}

/* ------------------------------------------------------------------ interior */
function stitchRect(m, w, hgt, name) {
  const pitch = 0.034, dash = new THREE.BoxGeometry(0.019, 0.0055, 0.005);
  const nx = Math.max(2, Math.round(w / pitch)), ny = Math.max(2, Math.round(hgt / pitch));
  const count = 2 * (nx + ny);
  const inst = new THREE.InstancedMesh(dash, m.thread, count);
  inst.name = name;
  const d = new THREE.Object3D(); let i = 0;
  for (let k = 0; k < nx; k++) {
    const x = -w / 2 + (k + 0.5) * (w / nx);
    d.rotation.set(0, 0, 0); d.position.set(x, hgt / 2, 0); d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
    d.position.set(x, -hgt / 2, 0); d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
  }
  for (let k = 0; k < ny; k++) {
    const y = -hgt / 2 + (k + 0.5) * (hgt / ny);
    d.rotation.set(0, 0, Math.PI / 2);
    d.position.set(-w / 2, y, 0); d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
    d.position.set(w / 2, y, 0); d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
  }
  inst.count = i;
  inst.castShadow = false;
  return inst;
}

function buildSeat(m, s, tag) {
  const g = grp(tag, s * 0.38, 0, 0.02);
  for (const dx of [-0.18, 0.18])
    g.add(box(0.05, 0.045, 0.42, m.aluminum, 'Seat_Rail', dx, 0.285, 0.02));
  g.add(rbox(0.54, 0.13, 0.55, 0.045, m.leather, 'Seat_Cushion', 0, 0.36, -0.04));
  for (const bs of [-1, 1])
    g.add(rbox(0.10, 0.17, 0.50, 0.04, m.leather, 'Seat_CushionBolster', bs * 0.245, 0.415, -0.04, 0, 0, -bs * 0.32));
  const cushionStitch = stitchRect(m, 0.40, 0.40, 'Seat_Cushion_Stitching');
  cushionStitch.rotation.x = -Math.PI / 2;
  cushionStitch.position.set(0, 0.428, -0.04);
  g.add(cushionStitch);

  const back = grp('Seat_Backrest_Pivot', 0, 0.38, 0.24);
  back.rotation.x = 0.32;
  back.add(rbox(0.54, 0.60, 0.13, 0.05, m.leather, 'Seat_Backrest', 0, 0.30, 0));
  for (const bs of [-1, 1])
    back.add(rbox(0.10, 0.50, 0.17, 0.04, m.leather, 'Seat_BackBolster', bs * 0.245, 0.30, -0.01, 0, 0, -bs * 0.22));
  back.add(rbox(0.34, 0.15, 0.11, 0.05, m.leather, 'Seat_Headrest', 0, 0.66, 0.01));
  for (const px of [-0.08, 0.08])
    back.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.10, 10), m.exhaustMetal, 'Seat_HeadrestPost', px, 0.615, 0.01));
  back.add(box(0.50, 0.56, 0.020, m.carbon, 'Seat_BackShell', 0, 0.30, 0.078));
  const backStitch = stitchRect(m, 0.38, 0.44, 'Seat_Backrest_Stitching');
  backStitch.position.set(0, 0.30, -0.068);
  back.add(backStitch);
  back.add(box(0.055, 0.52, 0.012, m.seatbelt, 'Seatbelt_Shoulder', -s * 0.13, 0.30, -0.072, 0, 0, s * 0.42));
  g.add(back);
  return g;
}

function buildInterior(m) {
  const g = grp('Interior');
  g.add(rbox(1.42, 0.10, 2.20, 0.03, m.carpet, 'Interior_FloorTub', 0, 0.27, 0.10));
  g.add(rbox(0.32, 0.20, 1.25, 0.05, m.leather, 'CenterTunnel', 0, 0.36, 0.38));

  /* dashboard: wedge profile tucked under the windshield slope (never crosses the glass plane) */
  const dash = grp('Dashboard');
  const dashTop = smoothTop([[-0.97, 0.52], [-0.93, 0.79], [-0.72, 0.925], [-0.55, 0.955]], 24);
  const dashPts = [...dashTop, V2(-0.50, 0.60), V2(-0.62, 0.50), V2(-0.90, 0.48)];
  dash.add(extrudeProfile(dashPts, 1.38, 0.02, 0.03, m.leather, 'Dash_Main'));
  dash.add(box(1.34, 0.022, 0.09, m.carbon, 'Dash_CarbonTrim', 0, 0.935, -0.60, -0.35, 0, 0));
  dash.add(box(1.36, 0.018, 0.04, m.aluminum, 'Dash_AluminumInlay', 0, 0.72, -0.505, 0.14, 0, 0));
  dash.add(box(0.36, 0.17, 0.016, m.display, 'Dash_InstrumentDisplay', -0.38, 0.875, -0.53, -0.30, 0.10, 0));
  dash.add(box(0.32, 0.21, 0.016, m.display, 'Dash_CenterTouchscreen', 0.08, 0.865, -0.53, -0.28, -0.12, 0));
  for (const [vx, nm] of [[-0.62, 'Vent_L'], [0.58, 'Vent_R'], [0.08, 'Vent_Center']]) {
    const v = grp(nm, vx, 0.925, -0.535);
    v.add(rbox(0.17, 0.055, 0.02, 0.008, m.blackTrim, 'AirVent', 0, 0, 0));
    v.add(box(0.15, 0.010, 0.012, m.aluminum, 'AirVent_Slat', 0, 0.008, 0.012));
    v.add(box(0.15, 0.010, 0.012, m.aluminum, 'AirVent_Slat', 0, -0.012, 0.012));
    dash.add(v);
  }
  g.add(dash);
  g.add(rbox(1.44, 0.52, 0.10, 0.03, m.leather, 'Dash_LowerPanel', 0, 0.52, -0.93));

  /* steering wheel on its column pivot (driver = left, LHD) */
  const sw = grp('SteeringWheel_Pivot', -0.38, 0.93, -0.50);
  sw.rotation.x = -0.48;
  const rim = mesh(new THREE.TorusGeometry(0.185, 0.021, 14, 44), m.leather, 'Steering_Rim', 0, 0, 0);
  sw.add(rim);
  for (const [ang, len] of [[0, 0.17], [2.35, 0.16], [-2.35, 0.16]]) {
    const spokeG = grp('Steering_Spoke', 0, 0, 0); spokeG.rotation.z = ang;
    spokeG.add(rbox(0.045, len, 0.028, 0.008, m.carbon, 'Spoke', 0, -len / 2 - 0.01, 0));
    sw.add(spokeG);
  }
  sw.add(cylZ(0.058, 0.055, m.blackTrim, 'Steering_Hub', 0, 0, 0));
  sw.add(cylZ(0.030, 0.02, m.aluminum, 'Steering_CenterCap', 0, 0, 0.032));
  sw.add(cylZ(0.021, 0.34, m.darkMetal, 'Steering_Column', 0, 0, -0.18));
  g.add(sw);

  /* console, shifter, dial */
  const con = grp('CenterConsole', 0, 0.47, -0.12);
  con.add(rbox(0.34, 0.20, 0.90, 0.05, m.leather, 'Console_Body', 0, 0, 0.10));
  con.add(box(0.27, 0.02, 0.62, m.carbon, 'Console_CarbonPanel', 0, 0.105, 0.02));
  const lever = grp('GearLever', 0, 0.11, -0.16); lever.rotation.x = 0.28;
  lever.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.15, 14), m.exhaustMetal, 'GearLever_Shaft', 0, 0.07, 0));
  lever.add(mesh(new THREE.SphereGeometry(0.029, 20, 14), m.leather, 'GearLever_Knob', 0, 0.155, 0));
  con.add(lever);
  con.add(cylZ(0.036, 0.022, m.aluminum, 'Console_Dial', 0, 0.115, 0.22));
  con.children[con.children.length - 1].rotation.x = Math.PI / 2;
  con.add(cylZ(0.048, 0.012, m.blackTrim, 'CupHolder', 0, 0.108, 0.42));
  con.children[con.children.length - 1].rotation.x = Math.PI / 2;
  g.add(con);

  /* pedals (driver footwell) */
  for (const [px, nm] of [[-0.30, 'Pedal_Brake'], [-0.46, 'Pedal_Accelerator']]) {
    g.add(box(0.028, 0.16, 0.025, m.darkMetal, nm + '_Arm', px, 0.40, -0.82, -0.5, 0, 0));
    g.add(rbox(0.075, 0.14, 0.02, 0.008, m.aluminum, nm, px, 0.38, -0.765, -0.55, 0, 0));
  }
  g.add(box(0.10, 0.20, 0.02, m.aluminum, 'Pedal_DeadRest', -0.60, 0.40, -0.78, -0.55, 0, 0));

  g.add(buildSeat(m, -1, 'Seat_FL_Driver'));
  g.add(buildSeat(m, 1, 'Seat_FR_Passenger'));

  /* rear bench + quarter cards closing the cabin sides behind the doors */
  const rear = grp('RearSeat');
  for (const s of [-1, 1]) {
    rear.add(rbox(0.035, 0.52, 0.78, 0.015, m.leather, s < 0 ? 'QuarterCard_L' : 'QuarterCard_R', s * 0.68, 0.57, 0.95));
    rear.add(rbox(0.07, 0.06, 0.50, 0.02, m.leather, s < 0 ? 'QuarterArmrest_L' : 'QuarterArmrest_R', s * 0.66, 0.82, 0.95));
  }
  rear.add(rbox(1.26, 0.12, 0.46, 0.03, m.carpet, 'RearSeat_Base', 0, 0.30, 1.00));
  rear.add(rbox(1.26, 0.13, 0.46, 0.05, m.leather, 'RearSeat_Cushion', 0, 0.40, 1.00));
  rear.add(rbox(1.26, 0.48, 0.12, 0.05, m.leather, 'RearSeat_Backrest', 0, 0.66, 1.24, 0.22, 0, 0));
  for (const hx of [-0.34, 0.34])
    rear.add(rbox(0.24, 0.13, 0.10, 0.04, m.leather, 'RearSeat_Headrest', hx, 0.895, 1.315, 0.22, 0, 0));
  const rs = stitchRect(m, 1.05, 0.34, 'RearSeat_Stitching');
  rs.position.set(0, 0.66, 1.168);
  rs.rotation.set(0.22, 0, 0);
  rear.add(rs);
  g.add(rear);

  /* mirror + sills */
  const mirror = grp('Interior_RearviewMirror', 0, 1.04, -0.50);
  mirror.rotation.x = 0.45;
  mirror.add(rbox(0.27, 0.075, 0.02, 0.008, m.blackTrim, 'Mirror_Housing', 0, 0, 0));
  mirror.add(box(0.24, 0.055, 0.006, m.exhaustMetal, 'Mirror_Face', 0, 0, 0.012));
  g.add(mirror);
  for (const s of [-1, 1])
    g.add(box(0.13, 0.018, 0.55, m.aluminum, s < 0 ? 'SillPlate_L' : 'SillPlate_R', s * 0.66, 0.325, -0.15));
  return g;
}

/* ------------------------------------------------------------------ wheels */
function buildWheel(m, { tag, side, radius, width, front }) {
  const { rimRadius } = DIMENSIONS;
  const root = grp(`Wheel_${tag}`, side * (front ? 0.81 : 0.80), radius, front ? DIMENSIONS.frontAxleZ : DIMENSIONS.rearAxleZ);
  if (side < 0) root.rotation.y = Math.PI; // outboard face -> -X
  root.userData.spinDir = side;             // left roots are Y-flipped; spin sign handled by viewer

  const spin = grp(`Wheel_${tag}_Spin`);
  root.add(spin);

  /* tyre carcass (lathe) + separate tread band so the tread texture sits only on the contact band */
  const w2 = width / 2;
  const prof = [
    [rimRadius + 0.004, -w2 + 0.02], [rimRadius + 0.030, -w2 + 0.006], [radius * 0.76, -w2 - 0.003],
    [radius * 0.93, -w2 * 0.80], [radius - 0.005, -w2 * 0.55], [radius, -w2 * 0.30],
    [radius, w2 * 0.30], [radius - 0.005, w2 * 0.55], [radius * 0.93, w2 * 0.80],
    [radius * 0.76, w2 + 0.003], [rimRadius + 0.030, w2 - 0.006], [rimRadius + 0.004, w2 - 0.02],
  ].map(p => new THREE.Vector2(p[0], p[1]));
  const tireGeo = new THREE.LatheGeometry(prof, 52);
  tireGeo.rotateZ(Math.PI / 2);
  spin.add(mesh(tireGeo, m.rubber, 'Tire_Carcass'));
  const treadGeo = new THREE.CylinderGeometry(radius + 0.0012, radius + 0.0012, width * 0.64, 52, 1, true);
  treadGeo.rotateZ(Math.PI / 2);
  spin.add(mesh(treadGeo, m.tread, 'Tire_TreadBand'));
  for (const sx of [-1, 1]) { // sidewall rings
    const ring = mesh(new THREE.TorusGeometry(radius * 0.80, 0.007, 8, 48), m.rubber, 'Tire_SidewallRing', sx * (w2 - 0.004), 0, 0);
    ring.rotation.y = Math.PI / 2;
    spin.add(ring);
  }

  /* rim barrel + back plate */
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.74, 36, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  spin.add(mesh(barrelGeo, m.darkMetal, 'Rim_Barrel'));
  spin.add(cylX(rimRadius - 0.004, 0.016, m.darkMetal, 'Rim_BackPlate', -width * 0.28, 0, 0, 36));

  /* ventilated brake: friction ring + vent gap + hat (spins with wheel; caliper does not) */
  const brakeG = grp('BrakeDisc', -0.012, 0, 0);
  brakeG.add(cylX(0.185, 0.032, m.brake, 'BrakeDisc_FrictionRing', 0, 0, 0, 44));
  const ventRing = mesh(new THREE.TorusGeometry(0.185, 0.007, 8, 44), m.darkMetal, 'BrakeDisc_VentChannel', 0, 0, 0);
  ventRing.rotation.y = Math.PI / 2;
  brakeG.add(ventRing);
  brakeG.add(cylX(0.072, 0.055, m.aluminum, 'BrakeDisc_Hat', 0.006, 0, 0, 28));
  spin.add(brakeG);

  /* forged 5-spoke face */
  const faceX = width * 0.30;
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(-0.034, 0.052); spokeShape.lineTo(0.034, 0.052);
  spokeShape.lineTo(0.054, rimRadius - 0.018); spokeShape.lineTo(-0.054, rimRadius - 0.018); spokeShape.closePath();
  const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, { depth: 0.030, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  spokeGeo.rotateY(Math.PI / 2);            // radial Y stays, thickness -> X
  spokeGeo.translate(faceX - 0.015, 0, 0);
  for (let i = 0; i < 5; i++) {
    const sg = grp(`Rim_Spoke_${i + 1}`, faceX, 0, 0);
    sg.rotation.x = (i / 5) * Math.PI * 2 + (side < 0 ? 0.35 : 0.12);
    const sp = mesh(spokeGeo, m.aluminum, `Spoke_${i + 1}`);
    sp.position.x = -faceX;
    sg.add(sp);
    spin.add(sg);
  }
  const lip = mesh(new THREE.TorusGeometry(rimRadius - 0.004, 0.013, 10, 48), m.aluminum, 'Rim_LipRing', faceX + 0.012, 0, 0);
  lip.rotation.y = Math.PI / 2;
  spin.add(lip);
  spin.add(cylX(0.060, 0.05, m.aluminum, 'Rim_Hub', faceX - 0.005, 0, 0, 28));
  spin.add(cylX(0.029, 0.016, m.darkMetal, 'Rim_CenterCap', faceX + 0.024, 0, 0, 24));
  spin.add(cylX(0.013, 0.02, m.paint, 'Rim_CenterDot', faceX + 0.026, 0, 0, 16));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.45;
    spin.add(cylX(0.0095, 0.022, m.darkMetal, `LugNut_${i + 1}`, faceX + 0.022, Math.sin(a) * 0.040, Math.cos(a) * 0.040, 6));
  }

  /* caliper (static, does not spin) */
  const cal = grp('BrakeCaliper', -0.012, 0.095, 0.150);
  cal.rotation.x = -0.58;
  cal.add(rbox(0.075, 0.19, 0.095, 0.02, m.caliper, 'Caliper_Body', 0, 0, 0));
  cal.add(box(0.078, 0.05, 0.06, m.darkMetal, 'Caliper_Bridge', 0, 0.075, 0));
  root.add(cal);
  return { root, spin };
}

/* ------------------------------------------------------------------ assembly */
export function buildCar(mats) {
  const root = grp('SportsCoupe');
  root.userData.dimensions = { ...DIMENSIONS };

  const body = buildBody(mats);
  root.add(body);
  const hoodPivot = buildHood(mats);
  root.add(hoodPivot);
  root.add(buildEngineBay(mats));
  root.add(buildHeadlight(mats, -1));
  root.add(buildHeadlight(mats, 1));

  const doorL = buildDoor(mats, -1);
  const doorR = buildDoor(mats, 1);
  root.add(doorL, doorR);

  const interior = buildInterior(mats);
  root.add(interior);

  const wheels = [
    buildWheel(mats, { tag: 'FL', side: -1, radius: DIMENSIONS.tireRadiusFront, width: DIMENSIONS.tireWidthFront, front: true }),
    buildWheel(mats, { tag: 'FR', side: 1, radius: DIMENSIONS.tireRadiusFront, width: DIMENSIONS.tireWidthFront, front: true }),
    buildWheel(mats, { tag: 'RL', side: -1, radius: DIMENSIONS.tireRadiusRear, width: DIMENSIONS.tireWidthRear, front: false }),
    buildWheel(mats, { tag: 'RR', side: 1, radius: DIMENSIONS.tireRadiusRear, width: DIMENSIONS.tireWidthRear, front: false }),
  ];
  for (const w of wheels) root.add(w.root);

  root.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
  return {
    group: root, hoodPivot, doorL, doorR, interior, body,
    wheels: wheels.map(w => w.root),
    wheelSpins: wheels.map(w => w.spin),
    steering: interior.getObjectByName('SteeringWheel_Pivot'),
    frontAxleZ: DIMENSIONS.frontAxleZ, rearAxleZ: DIMENSIONS.rearAxleZ,
  };
}
