// Shell-texture fur for the mascot.
// One InstancedMesh per furry part: instance i is shell i, pushed out along the
// normal by (i / (count - 1)) * furLength. Strands are cut per shell from a 3D
// hash of the object-space root point, so there is no UV pinching at poles.
// The canvas is opaque white, so alpha only drives alpha-to-coverage (MSAA),
// which gives soft strand edges without any sorting.
//
// What makes it read as plush rather than needles:
//  - gravity is laid along the surface (it never pushes shells into the body), so the sides hang;
//  - a smooth "comb" field (baked per vertex) makes neighbouring strands lean together into locks;
//  - strands are round in the surface plane and only taper a little;
//  - colour varies by lock, not by strand, so there is no speckle.

import * as THREE from 'three';

export function makeFurMaterial({
  root = '#28411a',
  tip = '#7a9a4a',
  length = 0.07,
  density = 110,
  rim = 0.1,
  strandMin = 0.62,
  lockFreq = 26,
  face = null, // { x, y, rx, ry } in object space, front (+z) only
  ao = null,   // { y0, y1, min }: darker toward the floor (object-space y)
} = {}) {
  const uniforms = {
    uFurLen: { value: length },
    uDensity: { value: density },
    uGravity: { value: new THREE.Vector3(0, -1, 0) },
    uLag: { value: new THREE.Vector3() },
    uRoot: { value: new THREE.Color(root) },
    uTip: { value: new THREE.Color(tip) },
    uFace: { value: face ? new THREE.Vector4(face.x, face.y, face.rx, face.ry) : new THREE.Vector4(0, 0, 1, 1) },
    uFaceOn: { value: face ? 1 : 0 },
    uRim: { value: rim },
    uStrandMin: { value: strandMin },
    uLockFreq: { value: lockFreq },
    uAO: { value: ao ? new THREE.Vector3(ao.y0, ao.y1, ao.min) : new THREE.Vector3(-10, -9, 1) },
  };

  // less flat fill from the environment, so the key light carves the locks
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.7 });
  mat.alphaToCoverage = true;
  mat.userData.fur = uniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aShell;
attribute vec4 aComb;   // xyz: tangent lean of this lock, w: lock tone (-1..1)
attribute float aLen;   // lock length (0.75..1.15)
uniform float uFurLen;
uniform vec3 uGravity;
uniform vec3 uLag;
uniform vec4 uFace;
uniform float uFaceOn;
varying float vShell;
varying vec3 vFurPos;
varying vec3 vFurN;
varying float vLenMask;
varying float vTone;
float furFaceMask(vec3 p) {
  if (uFaceOn < 0.5 || p.z < 0.0) return 1.0;
  vec2 d = (p.xy - uFace.xy) / uFace.zw;
  float e = dot(d, d);
  return smoothstep(0.95, 1.4, e);
}`)
      .replace('#include <begin_vertex>', `
vec3 transformed = vec3(position);
float furMask = furFaceMask(position);
vShell = aShell;
vFurPos = position;
vFurN = objectNormal;
vLenMask = furMask;
vTone = aComb.w;
float furL = uFurLen * furMask * aLen;
vec3 furG = uGravity + uLag;
furG -= objectNormal * dot(furG, objectNormal) * 0.8; // lie along the surface, never sink into it
float furBend = aShell * aShell * furL;
transformed += objectNormal * (aShell * furL);
transformed += (furG + aComb.xyz) * furBend;
`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uDensity;
uniform vec3 uRoot;
uniform vec3 uTip;
uniform float uRim;
uniform float uStrandMin;
uniform float uLockFreq;
uniform vec3 uAO;
varying float vShell;
varying vec3 vFurPos;
varying vec3 vFurN;
varying float vLenMask;
varying float vTone;
float furHash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 furHash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
float furVNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(furHash13(i), furHash13(i + vec3(1.0, 0.0, 0.0)), u.x), mix(furHash13(i + vec3(0.0, 1.0, 0.0)), furHash13(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),
    mix(mix(furHash13(i + vec3(0.0, 0.0, 1.0)), furHash13(i + vec3(1.0, 0.0, 1.0)), u.x), mix(furHash13(i + vec3(0.0, 1.0, 1.0)), furHash13(i + vec3(1.0, 1.0, 1.0)), u.x), u.y),
    u.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float fh = vShell;
vec3 fN = normalize(vFurN);
vec3 fsp = vFurPos * uDensity;
vec3 fcell = floor(fsp);
vec3 fj = furHash33(fcell) - 0.5;
vec3 ff = fract(fsp) - 0.5 - fj * 0.55;
ff -= fN * dot(ff, fN);               // round strands in the surface plane
float frnd = furHash13(fcell + 11.7);
// locks: tufts stretched downward; only a little shorter between them (big gaps read as camouflage)
float fLock = furVNoise(vFurPos * vec3(uLockFreq, uLockFreq * 0.6, uLockFreq) + 3.7);
float fLockLen = mix(0.86, 1.0, smoothstep(0.2, 0.75, fLock));
float fStrand = mix(uStrandMin, 1.0, sqrt(frnd)) * vLenMask * fLockLen;
float fCover = 1.0;
if (fh > 0.001) {
  if (fh > fStrand) discard;
  float ft = fh / max(fStrand, 0.001);
  float fr = mix(0.62, 0.3, ft * ft);  // soft taper, rounded tips
  float fd = length(ff);
  float faa = max(fwidth(fd), 0.04);
  fCover = 1.0 - smoothstep(fr - faa, fr + faa, fd);
  if (fCover < 0.02) discard;
}
float fShade = mix(0.44, 1.0, pow(fh, 0.62));
float fAO = mix(uAO.z, 1.0, smoothstep(uAO.x, uAO.y, vFurPos.y));
vec3 fCol = mix(uRoot, uTip, smoothstep(0.0, 0.95, fh));
fCol *= (1.0 + 0.035 * vTone) * (0.965 + 0.07 * frnd);
diffuseColor.rgb = fCol * fShade * fAO;
diffuseColor.a = fCover;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float fNdv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
totalEmissiveRadiance += uTip * pow(1.0 - fNdv, 3.0) * uRim * vShell;`);
  };
  mat.customProgramCacheKey = () => 'rc-fur-shell-v4';
  return mat;
}

// geometry must be unique to this mesh (it gets the per-instance shell attribute)
export function makeFurMesh(geometry, material, shells, { comb = 0.55, combFreq = 5.5, seed = 0, holes = [] } = {}) {
  bakeLocks(geometry, { comb, combFreq, seed, holes });
  const arr = new Float32Array(shells);
  for (let i = 0; i < shells; i++) arr[i] = shells === 1 ? 0 : i / (shells - 1);
  geometry.setAttribute('aShell', new THREE.InstancedBufferAttribute(arr, 1));
  const mesh = new THREE.InstancedMesh(geometry, material, shells);
  mesh.frustumCulled = false;
  return mesh;
}

// Per-vertex lock field: a smooth tangent lean, a tone and a length, from 3D value noise.
function bakeLocks(geometry, { comb, combFreq, seed, holes = [] }) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const n = pos.count;
  const combArr = new Float32Array(n * 4);
  const lenArr = new Float32Array(n);
  const p = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    nv.fromBufferAttribute(nor, i).normalize();
    const f = combFreq;
    c.set(
      vnoise(p.x * f + 17.1 + seed, p.y * f + 3.3, p.z * f + 9.7) * 2 - 1,
      vnoise(p.x * f + 41.7, p.y * f + 23.9 + seed, p.z * f + 5.1) * 2 - 1,
      vnoise(p.x * f + 7.3, p.y * f + 61.2, p.z * f + 33.8 + seed) * 2 - 1,
    );
    c.addScaledVector(nv, -c.dot(nv)).multiplyScalar(comb);
    const tone = vnoise(p.x * 9 + 3.1 + seed, p.y * 9 + 12.4, p.z * 9 + 7.7) * 2 - 1;
    combArr.set([c.x, c.y, c.z, tone], i * 4);
    let len = 0.88 + 0.22 * vnoise(p.x * 7.5 + 91.2, p.y * 7.5 + seed, p.z * 7.5 + 44.4);
    for (const h of holes) {
      const d = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z);
      const k = Math.min(1, Math.max(0, (d - h.r * 0.5) / (h.r * 1.3)));
      len *= h.keep + (1 - h.keep) * k * k * (3 - 2 * k);
    }
    lenArr[i] = len;
  }
  geometry.setAttribute('aComb', new THREE.BufferAttribute(combArr, 4));
  geometry.setAttribute('aLen', new THREE.BufferAttribute(lenArr, 1));
}

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const h = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v),
    L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v),
    w,
  );
}

// Keep gravity and lag in each mesh's object space (they're authored in world space).
const _m3 = new THREE.Matrix3();
const _v = new THREE.Vector3();
export function syncFurForces(mesh, gravityWorld, lagWorld) {
  const u = mesh.material.userData.fur;
  _m3.setFromMatrix4(mesh.matrixWorld).invert();
  u.uGravity.value.copy(gravityWorld).applyMatrix3(_m3);
  u.uLag.value.copy(_v.copy(lagWorld)).applyMatrix3(_m3);
}
