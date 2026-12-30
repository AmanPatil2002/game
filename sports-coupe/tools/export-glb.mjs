#!/usr/bin/env node
/**
 * Export the procedural car (src/car.js) to an optimized binary glTF (.glb).
 * - Same node hierarchy, names and hinge/hub pivots as the Three.js scene.
 * - Textures embedded from textures-glb/ (run tools/postprocess-textures.py first):
 *   base/emissive as JPEG, normal + packed ORM (R=AO,G=rough,B=metal) as PNG.
 * - KHR_materials_clearcoat for paint / carbon / glass.
 * Usage: node tools/export-glb.mjs   ->   models/sports-coupe.glb
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import { weld } from '@gltf-transform/functions';
import { createCarMaterials, buildCar, MATERIAL_DEFS } from '../src/car.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TEX = path.join(ROOT, 'textures-glb');
if (!fs.existsSync(TEX)) { console.error('Missing textures-glb/ — run tools/postprocess-textures.py first'); process.exit(1); }

const mats = createCarMaterials(() => null);
const car = buildCar(mats);
car.group.updateMatrixWorld(true);

const bbox = new THREE.Box3().setFromObject(car.group);
const size = bbox.getSize(new THREE.Vector3());
console.log(`Bounds min ${bbox.min.toArray().map(v => v.toFixed(3)).join(', ')}`);
console.log(`Bounds max ${bbox.max.toArray().map(v => v.toFixed(3)).join(', ')}`);
console.log(`Size    ${size.toArray().map(v => v.toFixed(3)).join(' x ')} m  (L x W x H approx)`);

const doc = new Document();
const buffer = doc.createBuffer();
const ccExt = doc.createExtension(KHRMaterialsClearcoat);

const texCache = new Map();
function loadTex(file) {
  if (texCache.has(file)) return texCache.get(file);
  const bytes = fs.readFileSync(path.join(TEX, file));
  const mime = file.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
  const t = doc.createTexture(file.replace(/\.(jpg|png)$/, '')).setImage(bytes).setMimeType(mime);
  texCache.set(file, t);
  return t;
}
const fileFor = (base, kind) => kind === 'base' || kind === 'emissive' ? `${base}.jpg` : `${base}.png`;

const gltfMats = new Map();
function gltfMaterial(defKey) {
  if (gltfMats.has(defKey)) return gltfMats.get(defKey);
  const def = MATERIAL_DEFS[defKey];
  const mat = doc.createMaterial(def.name);
  const col = new THREE.Color(def.color); // linear working-space components
  const alpha = def.alpha !== undefined && def.alpha < 1 ? def.alpha : 1;
  mat.setBaseColorFactor([col.r, col.g, col.b, alpha]);
  mat.setMetallicFactor(def.metalness ?? 0);
  mat.setRoughnessFactor(def.roughness ?? 1);
  if (alpha < 1) mat.setAlphaMode('BLEND');
  if (def.maps) {
    if (def.maps.base) mat.setBaseColorTexture(loadTex(fileFor(def.maps.base, 'base')));
    if (def.maps.normal) {
      mat.setNormalTexture(loadTex(fileFor(def.maps.normal, 'normal')));
      mat.setNormalScale(def.normalScale ?? 1);
    }
    if (def.maps.base && def.maps.roughness) {
      const prefix = def.maps.base.replace(/_baseColor$/, '');
      const orm = loadTex(`${prefix}_orm.png`);
      mat.setMetallicRoughnessTexture(orm);
      mat.setOcclusionTexture(orm);
      mat.setOcclusionStrength(1.0);
    }
  }
  if (def.emissive) {
    const e = new THREE.Color(def.emissive);
    mat.setEmissiveFactor([e.r, e.g, e.b]);
    if (def.maps && def.maps.emissive) mat.setEmissiveTexture(loadTex(fileFor(def.maps.emissive, 'emissive')));
  }
  if (def.clearcoat) {
    const cc = ccExt.createClearcoat()
      .setClearcoatFactor(def.clearcoat)
      .setClearcoatRoughnessFactor(def.clearcoatRoughness ?? 0.25);
    if (def.maps && def.maps.clearcoat) cc.setClearcoatTexture(loadTex(`${def.maps.clearcoat}.png`));
    if (def.maps && def.maps.clearcoatRoughness) cc.setClearcoatRoughnessTexture(loadTex(`${def.maps.clearcoatRoughness}.png`));
    mat.setExtension('KHR_materials_clearcoat', cc);
  }
  gltfMats.set(defKey, mat);
  return mat;
}

function primFromGeometry(geo, mat) {
  const prim = doc.createPrimitive();
  const pos = geo.attributes.position;
  prim.setAttribute('POSITION', doc.createAccessor()
    .setType('VEC3').setArray(new Float32Array(pos.array)).setBuffer(buffer));
  if (geo.attributes.normal)
    prim.setAttribute('NORMAL', doc.createAccessor()
      .setType('VEC3').setArray(new Float32Array(geo.attributes.normal.array)).setBuffer(buffer));
  if (geo.attributes.uv)
    prim.setAttribute('TEXCOORD_0', doc.createAccessor()
      .setType('VEC2').setArray(new Float32Array(geo.attributes.uv.array)).setBuffer(buffer));
  if (geo.index) {
    prim.setIndices(doc.createAccessor()
      .setType('SCALAR').setArray(new Uint32Array(geo.index.array)).setBuffer(buffer));
  } else {
    prim.setIndices(doc.createAccessor()
      .setType('SCALAR').setArray(new Uint32Array([...Array(pos.count).keys()])).setBuffer(buffer));
  }
  prim.setMaterial(mat);
  return prim;
}

/** Bake InstancedMesh (leather stitching) into one merged primitive. */
function primFromInstanced(inst, mat) {
  const geo = inst.geometry;
  const posA = geo.attributes.position, norA = geo.attributes.normal, uvA = geo.attributes.uv;
  const idx = geo.index ? [...geo.index.array] : [...Array(posA.count).keys()];
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const positions = [], normals = [], uvs = [];
  const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, m4);
    nm.getNormalMatrix(m4);
    for (const vi of idx) {
      v.fromBufferAttribute(posA, vi).applyMatrix4(m4);
      positions.push(v.x, v.y, v.z);
      if (norA) { n.fromBufferAttribute(norA, vi).applyMatrix3(nm).normalize(); normals.push(n.x, n.y, n.z); }
      if (uvA) uvs.push(uvA.getX(vi), uvA.getY(vi));
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length) merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (uvs.length) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return primFromGeometry(merged, mat);
}

function convert(obj) {
  const node = doc.createNode(obj.name || obj.type);
  node.setTranslation([obj.position.x, obj.position.y, obj.position.z]);
  node.setRotation([obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w]);
  node.setScale([obj.scale.x, obj.scale.y, obj.scale.z]);
  if (obj.isMesh) {
    const defKey = obj.material.userData.defKey;
    const gmat = gltfMaterial(defKey);
    const mesh = doc.createMesh(obj.name);
    const prim = obj.isInstancedMesh ? primFromInstanced(obj, gmat) : primFromGeometry(obj.geometry, gmat);
    mesh.addPrimitive(prim);
    node.setMesh(mesh);
  }
  for (const child of obj.children) node.addChild(convert(child));
  return node;
}

const scene = doc.createScene('VesperGT_SportsCoupe');
scene.addChild(convert(car.group));

const out = path.join(ROOT, 'models', 'sports-coupe.glb');
fs.mkdirSync(path.dirname(out), { recursive: true });
await doc.transform(weld()); // merge duplicate vertices -> indexed, GPU-friendly, smaller file

const io = new NodeIO();
io.registerExtensions([KHRMaterialsClearcoat]); // required or clearcoat is dropped on write
await io.write(out, doc);
const stats = fs.statSync(out);
const root = doc.getRoot();
console.log(`Nodes ${root.listNodes().length} · Meshes ${root.listMeshes().length} · Materials ${root.listMaterials().length} · Textures ${root.listTextures().length}`);
console.log(`Wrote ${out} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
