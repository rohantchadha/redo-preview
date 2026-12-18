// Boot: fonts → measure the name → stage + character → intro (or the settled pose) → render loop.
// The page works without any of this: the name, the line and the links are plain HTML.

import { Stage } from './stage.js';
import { Mascot } from './mascot.js';
import { NameBlock } from './name.js';
import { Director } from './director.js';

const root = document.documentElement;
root.classList.add('rc-3d');
const hero = document.getElementById('hero');
const canvas = hero.querySelector('.stage');
const proto = document.querySelector('.proto');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const narrow = matchMedia('(max-width: 767px)').matches;
const lowPower = coarse || narrow || (navigator.hardwareConcurrency || 8) <= 4;
const LATE_MS = 1800; // a late entrance is worse than none
const forced = /[?&]intro=(a|b)\b/.test(location.search);

startClock();
syncProto(readStoredVariant());

boot().catch((err) => {
  console.warn('[rc] 3D is off, the page still works:', err);
  root.classList.add('no-webgl');
  root.classList.remove('intro-a', 'intro-playing');
  if (proto) proto.hidden = true;
});

async function boot() {
  const params = new URLSearchParams(location.search);
  const review = params.has('t') || params.has('still');
  if (params.has('cap')) root.classList.add('capture'); // recording: hide the prototype switch
  await waitFor(() => window.gsap, 5000);
  await fontsIn(review ? 20000 : 2500); // review frames must measure the real font
  await waitFor(() => hero.clientWidth > 200, 3000).catch(() => {}); // a pane or tab can still be opening

  const stage = new Stage(canvas, { lowPower });
  const mascot = new Mascot({ shells: lowPower ? 22 : 40 });
  stage.scene.add(mascot.root);
  const name = new NameBlock(hero.querySelector('.name'));
  const director = new Director({ stage, mascot, name, hero, reduced, coarse });

  director.layout();
  director.resetPose();
  mascot.update(0.016, 0);
  try {
    await stage.renderer.compileAsync(stage.scene, stage.camera);
  } catch (e) {
    stage.renderer.compile(stage.scene, stage.camera);
  }

  // review hook: ?t=1.25 freezes the intro at 1.25 s, ?still shows the settled pose (for frame-by-frame checks)
  if (review) {
    if (params.has('still')) director.start({ late: true });
    else director.start({ force: true });
    freezeAt(params.has('still') ? 1.2 : parseFloat(params.get('t')) || 0, { stage, mascot, director });
    syncProto(director.variant);
    window.__rc = { stage, mascot, director };
    return;
  }

  const late = sinceFirstPaint() > LATE_MS;
  director.start({ late, force: forced });
  syncProto(director.variant);

  // ---------- render loop: only while the page and the hero are visible ----------
  const gap = lowPower ? 1000 / 30 : 0;
  let raf = 0;
  let lastDraw = 0;
  let pageVisible = !document.hidden;
  let heroVisible = true;

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (gap && lastDraw && now - lastDraw < gap - 3) return;
    const dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 1 / 60;
    lastDraw = now;
    mascot.update(dt, now / 1000);
    stage.syncShadow(mascot.state);
    director.tick();
    stage.render();
  };
  const run = () => {
    const go = pageVisible && heroVisible;
    if (go && !raf) { lastDraw = 0; raf = requestAnimationFrame(frame); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  // first frame, then fade the canvas in
  frame(performance.now());
  cancelAnimationFrame(raf);
  raf = 0;
  requestAnimationFrame(() => canvas.classList.add('is-on'));
  run();

  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; run(); });
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; run(); }).observe(hero);

  // ---------- keep the character on the name's baseline when anything reflows ----------
  // compare against the size the last layout actually measured (the pane can still be opening at boot)
  let t = 0;
  const relayout = () => {
    if (director.playing) director.finish();
    director.layout();
    director.S.x = director.pos.final;
    mascot.settle();
    director.placeHit();
  };
  const sizeChanged = () => {
    const r = hero.getBoundingClientRect();
    return Math.abs(r.width - director.m.W) > 0.5 || Math.abs(r.height - director.m.H) > 0.5;
  };
  new ResizeObserver(() => {
    if (!sizeChanged()) return;
    clearTimeout(t);
    t = setTimeout(relayout, 120);
  }).observe(hero);
  document.fonts?.addEventListener?.('loadingdone', () => { clearTimeout(t); t = setTimeout(relayout, 60); });

  // ---------- prototype switch (Rohant compares the two intros) ----------
  proto?.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.variant) director.setVariant(b.dataset.variant);
    syncProto(director.variant);
    if (!heroVisible) hero.scrollIntoView({ behavior: 'instant', block: 'start' });
    director.replay();
  });

  window.__rc = { stage, mascot, director }; // handy in the console while we iterate
}

// ---------- helpers ----------
// step GSAP and the fur springs in fixed 1/60 s ticks, then draw one frame and stop.
// window.__frame.step(s) keeps going from the same clock (used to record the intro frame by frame).
function freezeAt(t, { stage, mascot, director }) {
  const gsap = window.gsap;
  gsap.ticker.remove(gsap.updateRoot);
  let T = gsap.ticker.time;
  const dt = 1 / 60;
  const advance = (s) => {
    for (let i = 0, n = Math.round(s / dt); i < n; i++) {
      T += dt;
      gsap.updateRoot(T);
      mascot.update(dt, T);
    }
    stage.syncShadow(mascot.state);
    director.tick();
    stage.render();
  };
  advance(t);
  canvas.style.transition = 'none';
  canvas.classList.add('is-on');
  root.classList.add('frame-ready');
  window.__frame = { step: advance, get T() { return T; } };
}

function sinceFirstPaint() {
  const fcp = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
  return performance.now() - (fcp ? fcp.startTime : 0);
}

function waitFor(test, ms) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const check = () => {
      const v = test();
      if (v) return resolve(v);
      if (performance.now() - t0 > ms) return reject(new Error('timed out waiting for a script'));
      setTimeout(check, 30);
    };
    check();
  });
}

function fontsIn(ms) {
  if (!document.fonts?.load) return Promise.resolve();
  const both = Promise.all([
    document.fonts.load('800 1em "Cabinet Grotesk"'),
    document.fonts.load('500 1em "Satoshi"'),
  ]).catch(() => {});
  return Promise.race([both, new Promise((r) => setTimeout(r, ms))]);
}

function readStoredVariant() {
  const q = new URLSearchParams(location.search).get('intro');
  if (q === 'a' || q === 'b') return q;
  try { return localStorage.getItem('rc-intro-variant') === 'b' ? 'b' : 'a'; } catch (e) { return 'a'; }
}

function syncProto(v) {
  proto?.querySelectorAll('[data-variant]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.variant === v));
  });
}

function startClock() {
  const el = document.querySelector('.clock-time');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
  const tick = () => {
    const d = new Date();
    el.textContent = fmt.format(d);
    el.dateTime = d.toISOString();
  };
  tick();
  setTimeout(() => { tick(); setInterval(tick, 60000); }, 60000 - (Date.now() % 60000) + 40);
}
