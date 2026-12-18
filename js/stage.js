// Renderer, camera, light and the soft floor shadow.
// The canvas is opaque #FFFFFF and sits behind the DOM text, so the page stays
// exactly white and fur edges never fringe against a transparent backdrop.
// Mapping: on the z = 0 plane, screenX = W/2 + x * P and screenY = floorPx - y * P,
// where P = pixels per world unit (= the character's height in px).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const FOV = 16;      // long lens, product-shot feel, little distortion
const CAM_Y = 1.3;   // camera height in character heights: a slight look down

export class Stage {
  constructor(canvas, { lowPower = false } = {}) {
    this.lowPower = lowPower;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    r.setClearColor(0xffffff, 1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 0.92;
    this.renderer = r;

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pm.dispose();

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xe6dfd0, 0.85);
    const key = new THREE.DirectionalLight(0xfff8ef, 1.95);
    key.position.set(-2.6, 4.2, 5.0);
    const rim = new THREE.DirectionalLight(0xffffff, 1.5);
    rim.position.set(3.2, 3.0, -4.0);
    this.scene.add(hemi, key, rim);

    this.shadow = this.makeShadow();
    this.scene.add(this.shadow);

    this.P = 300; this.floorPx = 600; this.W = 1; this.H = 1;
  }

  makeShadow() {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.62)');
    grd.addColorStop(0.3, 'rgba(0,0,0,0.38)');
    grd.addColorStop(0.62, 'rgba(0,0,0,0.1)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x29321f, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.001;
    m.renderOrder = -1;
    return m;
  }

  setMapping({ P, floorPx, W, H }) {
    this.P = P; this.floorPx = floorPx; this.W = W; this.H = H;
    const dpr = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.75 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(W, H, false);
    const cam = this.camera;
    const D = H / (2 * P * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    cam.fov = FOV;
    cam.aspect = W / H;
    cam.position.set(0, CAM_Y, D);
    cam.rotation.set(0, 0, 0);
    cam.near = Math.max(0.1, D - 8);
    cam.far = D + 8;
    const natural = H / 2 + CAM_Y * P; // where y = 0 would land without a lens shift
    cam.setViewOffset(W, H, 0, -(floorPx - natural), W, H);
    cam.updateProjectionMatrix();
  }

  toWorldX(px) { return (px - this.W / 2) / this.P; }
  toScreen(x, y) { return { x: this.W / 2 + x * this.P, y: this.floorPx - y * this.P }; }

  syncShadow(state) {
    const h = Math.max(0, state.y);
    const spread = 1 + h * 0.55;
    this.shadow.position.x = state.x;
    this.shadow.scale.set(1.08 * spread / Math.sqrt(Math.max(state.squash, 0.6)), 0.74 * spread, 1);
    this.shadow.material.opacity = Math.max(0.15, 0.95 - h * 1.25);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
