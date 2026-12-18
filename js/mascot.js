// The little green guy. Procedural, so the rig stays simple and a sculpted
// model can replace it later without touching the choreography.
// Units: 1 world unit = character height (floor to horn tips is ~1.0).

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeFurMaterial, makeFurMesh, syncFurForces } from './fur.js';

export const LOOK = {
  furRoot: '#21401a',
  furTip: '#72a049',
  cream: '#efe3c4',
  face: '#f3e8cf',
  seam: '#d8c7a2',
  blush: '240, 146, 146',
  eye: '#050505',
  mouth: '#3a2922',
  mouthIn: '#2a1813',
  tooth: '#fffaf0',
};

const BODY = { cy: 0.47, rx: 0.40, ry: 0.42, rz: 0.35, p: 2.15, pear: 0.13 };
const FACE = { y: 0.625, rx: 0.205, ry: 0.12 };

// z of the (deformed) body surface at object-space (x, y), front side
function bodySurfaceZ(x, y) {
  const ys = (y - BODY.cy) / BODY.ry;
  const k = 1 + BODY.pear * -ys;
  const xs = x / (BODY.rx * k);
  const inner = 1 - Math.pow(Math.abs(xs), BODY.p) - Math.pow(Math.abs(ys), BODY.p);
  if (inner <= 0) return 0;
  return Math.pow(inner, 1 / BODY.p) * BODY.rz * k;
}

function blobGeometry({ rx, ry, rz, p = 2, pear = 0, cy = 0, w = 96, h = 72 }) {
  let g = new THREE.SphereGeometry(1, w, h);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const s = Math.pow(Math.pow(Math.abs(v.x), p) + Math.pow(Math.abs(v.y), p) + Math.pow(Math.abs(v.z), p), -1 / p);
    v.multiplyScalar(s);
    const k = 1 + pear * -v.y;
    pos.setXYZ(i, v.x * rx * k, v.y * ry + cy, v.z * rz * k);
  }
  g.computeVertexNormals();
  return g;
}

function facePatchGeometry() {
  const g = new THREE.RingGeometry(0.0005, 1, 80, 22);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const x = u * FACE.rx;
    const y = FACE.y + v * FACE.ry;
    pos.setXYZ(i, x, y, bodySurfaceZ(x, y) + 0.0035);
    uv.setXY(i, (u + 1) / 2, (v + 1) / 2);
  }
  g.computeVertexNormals();
  return g;
}

function faceTexture() {
  const W = 640, H = 360;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = LOOK.face;
  g.fillRect(0, 0, W, H);
  // fine vinyl/felt grain
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(120,95,60,0.035)' : 'rgba(255,255,255,0.05)';
    g.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }
  // blush under the eyes, outer side
  for (const cx of [0.17, 0.83]) {
    const grd = g.createRadialGradient(cx * W, 0.6 * H, 0, cx * W, 0.6 * H, 0.15 * W);
    grd.addColorStop(0, `rgba(${LOOK.blush},0.55)`);
    grd.addColorStop(0.55, `rgba(${LOOK.blush},0.22)`);
    grd.addColorStop(1, `rgba(${LOOK.blush},0)`);
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(cx * W, 0.6 * H, 0.15 * W, 0.15 * W * 0.7, 0, 0, Math.PI * 2);
    g.fill();
  }
  // stitched seam just inside the edge
  g.strokeStyle = LOOK.seam;
  g.lineWidth = 3.2;
  g.setLineDash([11, 9]);
  g.beginPath();
  g.ellipse(W / 2, H / 2, W * 0.455, H * 0.44, 0, 0, Math.PI * 2);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hornGeometry(points, { r0 = 0.05, r1 = 0.006, ridges = 0.045 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const tub = 56, rad = 28;
  const frames = curve.computeFrenetFrames(tub, false);
  const verts = [];
  const idx = [];
  for (let i = 0; i <= tub; i++) {
    const t = i / tub;
    const P = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let r = r1 + (r0 - r1) * Math.pow(1 - t, 0.85);
    r *= 1 + ridges * Math.sin(t * 54) * Math.pow(1 - t, 0.6);
    if (t > 0.86) r *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.86) / 0.14, 2)));
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(P.x + r * (c * N.x + s * B.x), P.y + r * (c * N.y + s * B.y), P.z + r * (c * N.z + s * B.z));
    }
  }
  for (let i = 0; i < tub; i++) {
    for (let j = 0; j < rad; j++) {
      const a = i * (rad + 1) + j;
      const b = a + rad + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function surfaceCurve(pts, lift = 0.004) {
  return new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, bodySurfaceZ(x, y) + lift)));
}

export class Mascot {
  constructor({ shells = 40, density = 110 } = {}) {
    this.state = {
      x: 0, y: 0, yaw: 0, lean: 0, squash: 1, turn: 0, nod: 0,
      blink: 0, eyeScale: 1, eyeX: 0, eyeY: 0, happy: 0, mouth: 0,
      armL: 0, armR: 0, wave: 0, footL: 0, footR: 0, breath: 1,
      footRYaw: 0, footLYaw: 0, // stance angle of each foot around the body's centre, relative to yaw (planted steps)
    };
    this.furMeshes = [];

    // rig: root (x, y) > lean (roll at the floor) > yaw (facing) > body (squash, look)
    this.root = new THREE.Group();
    this.leanG = new THREE.Group();
    this.yawG = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.leanG);
    this.leanG.add(this.yawG);
    this.yawG.add(this.body);

    const furBase = { root: LOOK.furRoot, tip: LOOK.furTip, density };

    // body
    const bodyGeo = blobGeometry({ ...BODY, w: 128, h: 96 });
    const hornRoots = [-1, 1].map((s) => ({ x: s * 0.165, y: 0.86, z: 0.03, r: 0.07, keep: 0.35 }));
    const bodyFur = makeFurMesh(bodyGeo, makeFurMaterial({ ...furBase, length: 0.072, face: { x: 0, y: FACE.y, rx: FACE.rx, ry: FACE.ry }, ao: { y0: 0.02, y1: 0.5, min: 0.62 } }), shells, { comb: 0.42, combFreq: 11, seed: 0, holes: hornRoots });
    this.body.add(bodyFur);
    this.furMeshes.push(bodyFur);

    // face patch
    this.face = new THREE.Mesh(facePatchGeometry(), new THREE.MeshPhysicalMaterial({
      map: faceTexture(), roughness: 0.68, sheen: 0.35, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.7,
      clearcoat: 0.06, clearcoatRoughness: 0.6,
    }));
    this.body.add(this.face);

    // eyes
    const eyeGeo = new THREE.SphereGeometry(0.0255, 36, 28);
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: LOOK.eye, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
    const glintGeo = new THREE.SphereGeometry(0.0048, 12, 10);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const arcCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.021, -0.004, 0), new THREE.Vector3(0, 0.017, 0), new THREE.Vector3(0.021, -0.004, 0));
    const arcGeo = new THREE.TubeGeometry(arcCurve, 24, 0.0045, 8);
    const darkMat = new THREE.MeshPhysicalMaterial({ color: LOOK.eye, roughness: 0.25, clearcoat: 0.6 });
    this.eyeRoot = new THREE.Group();
    this.body.add(this.eyeRoot);
    this.eyes = [];
    this.arcs = [];
    for (const side of [-1, 1]) {
      const x = side * 0.088;
      const y = FACE.y + 0.016;
      const g = new THREE.Group();
      g.position.set(x, y, bodySurfaceZ(x, y) + 0.004);
      const blinkG = new THREE.Group();
      const bead = new THREE.Mesh(eyeGeo, eyeMat);
      bead.scale.z = 0.7;
      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(-0.0072, 0.009, 0.0148);
      blinkG.add(bead, glint);
      const arc = new THREE.Mesh(arcGeo, darkMat);
      arc.position.z = 0.002;
      arc.scale.setScalar(0.0001);
      g.add(blinkG, arc);
      this.eyeRoot.add(g);
      this.eyes.push(blinkG);
      this.arcs.push(arc);
    }

    // mouth: a small stitched smile, two square teeth, and an open-mouth disc
    const my = FACE.y - 0.047;
    const mouthCurve = surfaceCurve([[-0.03, my + 0.004], [-0.012, my - 0.005], [0.012, my - 0.005], [0.03, my + 0.004]], 0.0045);
    this.mouthLine = new THREE.Mesh(new THREE.TubeGeometry(mouthCurve, 32, 0.0033, 8), new THREE.MeshPhysicalMaterial({ color: LOOK.mouth, roughness: 0.5 }));
    this.body.add(this.mouthLine);
    this.mouthOpen = new THREE.Mesh(new THREE.CircleGeometry(0.018, 40), new THREE.MeshPhysicalMaterial({ color: LOOK.mouthIn, roughness: 0.6 }));
    this.mouthOpen.position.set(0, my - 0.012, bodySurfaceZ(0, my - 0.012) + 0.0042);
    this.mouthOpen.scale.set(0.0001, 0.0001, 1);
    this.body.add(this.mouthOpen);
    const toothGeo = new RoundedBoxGeometry(0.0175, 0.0195, 0.0075, 2, 0.004);
    const toothMat = new THREE.MeshPhysicalMaterial({ color: LOOK.tooth, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    for (const side of [-1, 1]) {
      const x = side * 0.0098;
      const y = my - 0.0135;
      const t = new THREE.Mesh(toothGeo, toothMat);
      t.position.set(x, y, bodySurfaceZ(x, y) + 0.005);
      this.body.add(t);
    }

    // horns: viewer's right stands up, viewer's left has flopped over (the ownable bit)
    const hornMat = new THREE.MeshPhysicalMaterial({
      color: LOOK.cream, roughness: 0.86, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color('#fff6e6'),
    });
    const felt = { r0: 0.062, r1: 0.03, ridges: 0 };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const hornUp = new THREE.Mesh(hornGeometry([V(0, -0.04, 0), V(0.004, 0.05, 0), V(0.018, 0.13, -0.005), V(0.04, 0.2, -0.012), V(0.056, 0.24, -0.016)], felt), hornMat);
    hornUp.position.set(0.165, 0.8, 0.02);
    // rises, then folds outward and droops, with clear air under the tip (reads at 144 px)
    const hornBent = new THREE.Mesh(hornGeometry([V(0, -0.04, 0), V(-0.004, 0.06, 0.002), V(-0.016, 0.13, 0.006), V(-0.05, 0.175, 0.012), V(-0.1, 0.165, 0.016), V(-0.13, 0.13, 0.018)], felt), hornMat);
    hornBent.position.set(-0.165, 0.8, 0.02);
    this.body.add(hornUp, hornBent);
    this.horns = [hornUp, hornBent];

    // arms: mitten paddles, pivot at the shoulder
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.372, 0.52, 0.09);
      const geo = blobGeometry({ rx: 0.09, ry: 0.15, rz: 0.095, w: 64, h: 48 });
      const arm = makeFurMesh(geo, makeFurMaterial({ ...furBase, length: 0.05 }), Math.max(12, Math.round(shells * 0.8)), { comb: 0.4, combFreq: 13, seed: side * 7 });
      arm.position.set(side * 0.03, -0.115, 0.012);
      pivot.add(arm);
      pivot.userData.side = side;
      this.body.add(pivot);
      this.arms.push(pivot);
      this.furMeshes.push(arm);
    }

    // feet: chunky, planted (outside the squash group), three tiny cream claws
    const clawGeo = new THREE.CapsuleGeometry(0.0115, 0.016, 6, 14);
    clawGeo.translate(0, 0.014, 0);
    const clawMat = new THREE.MeshPhysicalMaterial({ color: LOOK.cream, roughness: 0.45, clearcoat: 0.3 });
    this.feet = [];
    for (const side of [-1, 1]) {
      const footG = new THREE.Group();
      footG.position.set(side * 0.152, 0.06, 0.105);
      const geo = blobGeometry({ rx: 0.115, ry: 0.062, rz: 0.135, w: 64, h: 40 });
      const foot = makeFurMesh(geo, makeFurMaterial({ ...furBase, length: 0.036, ao: { y0: -0.06, y1: 0.05, min: 0.7 } }), Math.max(10, Math.round(shells * 0.6)), { comb: 0.3, combFreq: 14, seed: 20 + side });
      footG.add(foot);
      for (const a of [-0.45, 0, 0.45]) {
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(Math.sin(a) * 0.088, -0.032, Math.cos(a) * 0.128 + 0.004);
        claw.rotation.set(Math.PI / 2 * 0.92, 0, -a * 0.7);
        footG.add(claw);
      }
      this.yawG.add(footG);
      this.feet.push(footG);
      this.furMeshes.push(foot);
    }

    // fur secondary motion (a damped spring driven by acceleration)
    this.gravityWorld = new THREE.Vector3(0, -1.1, 0);
    this.lag = new THREE.Vector3();
    this.lagVel = new THREE.Vector3();
    this.prevPos = new THREE.Vector3();
    this.prevVel = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._vel = new THREE.Vector3();
    this._acc = new THREE.Vector3();
  }

  setStrandDensity(d) {
    for (const m of this.furMeshes) m.material.userData.fur.uDensity.value = d;
  }

  // screen-space helpers are owned by the stage; this just answers in world units
  headTop() { return this.state.y + 1.06 * this.state.squash; }

  update(dt, t) {
    const s = this.state;
    dt = Math.min(Math.max(dt, 1 / 240), 1 / 30);

    this.root.position.set(s.x, s.y, 0);
    this.leanG.rotation.z = s.lean;
    this.yawG.rotation.y = s.yaw;

    const breath = 1 + Math.sin(t * 1.85) * 0.011 * s.breath;
    const sy = s.squash * breath;
    const sxz = 1 / Math.sqrt(sy);
    this.body.scale.set(sxz, sy, sxz);
    this.body.rotation.set(s.nod, s.turn, 0);

    // eyes
    const open = Math.max(0.06, 1 - s.blink);
    const bead = 1 - s.happy;
    for (const e of this.eyes) e.scale.set(s.eyeScale * Math.max(bead, 0.0001), s.eyeScale * open * Math.max(bead, 0.0001), s.eyeScale);
    for (const a of this.arcs) a.scale.setScalar(Math.max(s.happy, 0.0001));
    this.eyeRoot.position.set(s.eyeX * 0.014, s.eyeY * 0.01, 0);

    // mouth
    const m = Math.max(s.mouth, 0.0001);
    this.mouthOpen.scale.set(m, m * 0.8, 1);
    this.mouthLine.visible = s.mouth < 0.35;

    // arms: rest slightly out; raise toward the sky; wave wiggles the raised arm
    const [armR, armL] = this.arms; // side -1 = character's right (viewer's left)
    const wiggle = Math.sin(t * 15) * 0.38 * s.wave;
    armR.rotation.set(-0.14, 0, -(0.16 + s.armR));
    armL.rotation.set(-0.14, 0, 0.16 + s.armL + wiggle);

    // feet: lift for steps; each foot can hold its own stance angle (a planted foot while the body turns)
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      const a = i ? s.footLYaw : s.footRYaw;
      const bx = i ? 0.152 : -0.152, bz = 0.105;
      const c = Math.cos(a), sn = Math.sin(a);
      f.position.set(bx * c + bz * sn, 0.06 + (i ? s.footL : s.footR) * 0.05, -bx * sn + bz * c);
      f.rotation.y = a;
    }

    // fur lag spring (world space)
    this._pos.set(s.x, s.y, 0);
    this._vel.copy(this._pos).sub(this.prevPos).divideScalar(dt);
    this._acc.copy(this._vel).sub(this.prevVel).divideScalar(dt);
    this.prevPos.copy(this._pos);
    this.prevVel.copy(this._vel);
    if (this._acc.lengthSq() > 4e4) this._acc.setLength(200);
    const k = 70, c = 9, g = 0.0042;
    this.lagVel.x += (-k * this.lag.x - c * this.lagVel.x - this._acc.x * g) * dt;
    this.lagVel.y += (-k * this.lag.y - c * this.lagVel.y - this._acc.y * g) * dt;
    this.lag.addScaledVector(this.lagVel, dt);
    if (this.lag.length() > 1.1) this.lag.setLength(1.1);

    this.root.updateMatrixWorld(true);
    for (const mesh of this.furMeshes) syncFurForces(mesh, this.gravityWorld, this.lag);
  }

  // reset the spring when teleporting (skip, resize, replay)
  settle() {
    this._pos.set(this.state.x, this.state.y, 0);
    this.prevPos.copy(this._pos);
    this.prevVel.set(0, 0, 0);
    this.lag.set(0, 0, 0);
    this.lagVel.set(0, 0, 0);
  }
}
