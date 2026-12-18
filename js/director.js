// Choreography: two intros behind a switch, the settled hero, blink, press-hop,
// skip, once-per-session, reduced motion. GSAP drives mascot.state + the DOM.

const FINAL_YAW = -0.16; // settled: mostly facing us, a touch toward the name
const FALLEN = { r: 20, y: 0 }; // the last "a" tipped onto its corner (must match css .intro-a .ch.fallen)
const SEEN_KEY = 'rc-intro-seen';
const VARIANT_KEY = 'rc-intro-variant';

export class Director {
  constructor({ stage, mascot, name, hero, reduced, coarse }) {
    this.gsap = window.gsap;
    this.stage = stage;
    this.mascot = mascot;
    this.S = mascot.state;
    this.name = name;
    this.hero = hero;
    this.reduced = reduced;
    this.coarse = coarse;
    this.ui = {
      letter: hero.querySelector('.ch.fallen'),
      guide: hero.querySelector('.guide'),
      bubble: hero.querySelector('.bubble'),
      bubbleText: hero.querySelector('.bubble-text'),
      skip: document.querySelector('.skip'),
      hit: hero.querySelector('.mascot-hit'),
    };
    this.pos = {};
    this.playing = false;
    this.tl = null;
    this.bubbleOn = false;
    this.presses = 0;
    this.variant = readVariant();
    this.onAnyInput = this.onAnyInput.bind(this);
    this.bindPress();
    this.ui.skip?.addEventListener('click', () => this.finish());
  }

  // ---------- layout ----------
  layout() {
    const m = this.name.measure(this.hero);
    this.m = m;
    const narrow = m.W < 768;
    const gutter = parseFloat(getComputedStyle(this.hero).paddingRight) || 16;
    const free = m.W - gutter - m.line2Right - (narrow ? 4 : 28);
    let P = m.cap * (narrow ? 3.2 : 1.78);
    P = Math.max(60, Math.min(P, free / 1.12));
    this.P = P;
    this.stage.setMapping({ P, floorPx: m.baseline, W: m.W, H: m.H });
    this.mascot.setStrandDensity(Math.max(40, P / 1.9));

    const toX = (px) => this.stage.toWorldX(px);
    const L = m.letter;
    this.pos.final = toX(L.right) + 0.58;
    const lean = m.xh * Math.sin(FALLEN.r * Math.PI / 180); // how far the tipped letter's top pokes out to the right
    this.pos.nudge = toX(L.right + lean) + 0.54; // lands clear of the leaning letter; the hip-check then reaches its corner
    this.pos.off = toX(m.W) + 0.8;

    // letter pivots on its bottom-right corner, on the baseline
    this.ui.letter.style.transformOrigin = `${L.width}px ${L.originY}px`;

    // alignment guide along the second line's baseline
    const g = this.ui.guide;
    g.style.left = `${m.line2Left - 8}px`;
    g.style.width = `${m.line2Right - m.line2Left + 16}px`;
    g.style.top = `${m.baseline - 0.75}px`;

    this.placeHit();
  }

  placeHit() {
    const h = this.ui.hit;
    if (!h) return;
    const c = this.stage.toScreen(this.pos.final, 0);
    const w = this.P * 0.95;
    h.style.left = `${c.x - w / 2}px`;
    h.style.top = `${c.y - this.P * 1.08}px`;
    h.style.width = `${w}px`;
    h.style.height = `${this.P * 1.08}px`;
  }

  // ---------- start / finish ----------
  start({ late = false, force = false } = {}) {
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) { /* private mode */ }
    if (!force && (this.reduced || late || seen)) {
      const html = document.documentElement;
      const letterOff = html.classList.contains('intro-a');
      this.endPose();
      html.classList.remove('intro-a');
      if (letterOff && !this.reduced) this.settleLetter(); // it was visibly off: let it fix itself
      this.startIdle();
      return;
    }
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* private mode */ }
    this.play();
  }

  play() {
    this.stopIdle();
    this.tl?.kill();
    this.tl = this.variant === 'b' ? this.introB() : this.introA();
    this.playing = true;
    document.documentElement.classList.add('intro-playing');
    document.documentElement.classList.toggle('intro-a', this.variant === 'a');
    this.ui.hit.hidden = true;
    window.addEventListener('wheel', this.onAnyInput, { passive: true, capture: true });
    window.addEventListener('touchmove', this.onAnyInput, { passive: true, capture: true });
    window.addEventListener('keydown', this.onAnyInput, { capture: true });
    document.addEventListener('pointerdown', this.onAnyInput, { capture: true });
    this.tl.eventCallback('onComplete', () => this.done());
    this.tl.play(0);
  }

  // finish without swallowing whatever the person was doing
  onAnyInput(e) {
    if (!this.playing) return;
    if (e.type === 'pointerdown' && e.target.closest('.skip, .proto')) return;
    if (e.type === 'keydown' && (e.key === 'Shift' || e.key === 'Alt' || e.key === 'Meta' || e.key === 'Control')) return;
    this.finish();
  }

  finish() {
    if (!this.playing) return;
    this.tl.progress(1, true); // jump to the end, skip the callbacks (no bubble, no flash)
    this.endPose();
    this.done();
  }

  done() {
    if (!this.playing) return;
    this.playing = false;
    document.documentElement.classList.remove('intro-playing', 'intro-a');
    this.ui.letter.style.transform = '';
    window.removeEventListener('wheel', this.onAnyInput, { capture: true });
    window.removeEventListener('touchmove', this.onAnyInput, { capture: true });
    window.removeEventListener('keydown', this.onAnyInput, { capture: true });
    document.removeEventListener('pointerdown', this.onAnyInput, { capture: true });
    this.S.footRYaw = 0;
    this.S.footLYaw = 0;
    if (!this.reduced && this.S.breath < 1) this.gsap.to(this.S, { breath: 1, duration: 0.8, ease: 'sine.inOut' });
    this.startIdle();
  }

  endPose() {
    this.gsap.killTweensOf(this.S);
    this.resetPose({ x: this.pos.final, yaw: FINAL_YAW });
    this.setLetter(0, 0);
  }

  resetPose(over = {}) {
    Object.assign(this.S, {
      x: this.pos.final, y: 0, yaw: FINAL_YAW, lean: 0, squash: 1, turn: 0, nod: 0,
      blink: 0, eyeScale: 1, eyeX: 0, eyeY: 0, happy: 0, mouth: 0,
      armL: 0, armR: 0, wave: 0, footL: 0, footR: 0, footRYaw: 0, footLYaw: 0, breath: this.reduced ? 0 : 1,
    }, over);
    this.mascot.settle();
  }

  setVariant(v) {
    this.variant = v === 'b' ? 'b' : 'a';
    try { localStorage.setItem(VARIANT_KEY, this.variant); } catch (e) { /* ignore */ }
  }

  replay() {
    if (this.playing) this.finish();
    this.hideBubble(true);
    this.play();
  }

  // ---------- the two intros ----------
  // A, "the nudge": the last "a" sits a hair off; two weighted hops, notice, hip-bump, guide, look back.
  introA() {
    const { gsap, S, pos: p } = this;
    const tl = gsap.timeline({ paused: true });
    const letter = { ...FALLEN };
    const applyLetter = () => this.setLetter(letter.r, letter.y);
    const setup = () => { this.resetPose({ x: p.off, yaw: -1.2 }); applyLetter(); };
    setup(); // before the first frame, not on GSAP's first tick
    tl.add(setup, 0);
    const mid = p.off + (p.nudge - p.off) * 0.5;
    let t = this.hop(tl, p.off, mid, { at: 0.1, air: 0.44, height: 0.34, chain: true });
    t = this.hop(tl, mid, p.nudge, { at: t, air: 0.4, height: 0.24 });

    // notice
    tl.to(S, { eyeX: -0.9, eyeY: -0.45, duration: 0.18, ease: 'power2.out' }, t + 0.18);
    tl.to(S, { nod: 0.14, lean: -0.07, duration: 0.3, ease: 'power2.inOut' }, t + 0.26);
    tl.add(() => this.blink(), t + 0.52);

    // the nudge: wind up, bump, the letter drops into place
    const n = t + 0.7;
    tl.to(S, { lean: -0.13, squash: 0.94, x: '+=0.035', duration: 0.16, ease: 'power2.out' }, n);
    tl.to(S, { lean: 0.2, squash: 1.04, x: '-=0.16', duration: 0.11, ease: 'power3.in' }, n + 0.16); // just touches the tipped corner
    tl.to(letter, { r: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.42)', onUpdate: applyLetter }, n + 0.25);
    tl.to(S, { lean: 0, squash: 1, x: '+=0.05', nod: 0, duration: 0.42, ease: 'elastic.out(1, 0.5)' }, n + 0.27);
    tl.add(() => this.flashGuide(), n + 0.32);

    // hold a beat, step back and look at us
    tl.to(S, { eyeX: 0, eyeY: 0, duration: 0.2, ease: 'power2.out' }, n + 0.66);
    tl.to(S, { x: p.final, yaw: FINAL_YAW, duration: 0.42, ease: 'power2.inOut' }, n + 0.66);
    tl.to(S, { y: 0.05, duration: 0.21, ease: 'sine.out' }, n + 0.66);
    tl.to(S, { y: 0, duration: 0.21, ease: 'sine.in' }, n + 0.87);
    tl.add(() => this.blink(), n + 1.12);
    tl.add(() => this.say("hi. I'm Rohant."), n + 1.16);
    tl.to(S, { happy: 1, duration: 0.12, ease: 'power2.out' }, n + 1.18);
    tl.to(S, { happy: 0, duration: 0.2, ease: 'power2.inOut' }, n + 1.9);
    return tl;
  }

  // B, "wrong way round" (ChatGPT's beat sheet, chatgpt/intro-b-acting-notes.md): exactly 3.00 s.
  // One hop in with its back to us, a dead-still hold, a body-only turn finds us with one eye,
  // two planted shuffles to face us, one small mitten wave, hello.
  introB() {
    const { gsap, S, pos: p } = this;
    const PI = Math.PI;
    const tl = gsap.timeline({ paused: true });
    // world stance angle of each foot; a planted foot keeps its angle while the body turns over it
    const feet = { r: -PI, l: -PI };
    const syncFeet = () => { S.footRYaw = feet.r - S.yaw; S.footLYaw = feet.l - S.yaw; };
    const setup = () => {
      this.resetPose({ x: p.off, yaw: -PI, breath: 0 });
      feet.r = -PI; feet.l = -PI;
      syncFeet();
      this.setLetter(0, 0);
    };
    setup();
    tl.add(setup, 0);
    tl.eventCallback('onUpdate', syncFeet);

    // 0.03–0.90: one hop, back to us the whole way; soft landing, recovered by 0.90
    this.hop(tl, p.off, p.final, {
      at: 0.03, air: 0.52, height: 0.32, antic: 0.84, stretch: 1.08, preLand: 1.04,
      land: 0.82, landDur: 0.07, settle: { squash: 1, duration: 0.16, ease: 'power2.out' },
    });
    // 0.90–1.25: completely still
    // 1.25–1.45: the body (not the feet) turns to find us. -64°, not the sheet's -80°: measured at 390 px,
    // -80° leaves each eye 3.3–3.7 px wide; -64° gives 4–5 px and still reads as a look over the shoulder
    const PEEK = PI - 64 * PI / 180;
    tl.to(S, { turn: PEEK, duration: 0.2, ease: 'power3.out' }, 1.25);
    tl.to(S, { eyeScale: 1.12, duration: 0.08, ease: 'power2.out' }, 1.37);
    // 1.45–1.65: hold that look
    // 1.65–1.98: shuffle 1, right foot steps round the front, left foot stays planted
    tl.to(S, { eyeScale: 1, duration: 0.2, ease: 'power2.inOut' }, 1.65);
    tl.to(S, { footR: 0.7, duration: 0.08, ease: 'power2.out' }, 1.65);
    tl.to(feet, { r: -2 * PI - 0.16, duration: 0.17, ease: 'power2.inOut' }, 1.69);
    tl.to(S, { yaw: -PI / 2, turn: 0.785, duration: 0.22, ease: 'power2.inOut' }, 1.68);
    tl.to(S, { footR: 0, duration: 0.06, ease: 'power2.in' }, 1.85);
    tl.to(S, { squash: 0.97, duration: 0.04, ease: 'power2.out' }, 1.9);
    tl.to(S, { squash: 1, duration: 0.07, ease: 'power2.out' }, 1.94);
    // 1.98–2.35: shuffle 2, left foot steps round the back, right foot stays planted
    tl.to(S, { footL: 0.7, duration: 0.08, ease: 'power2.out' }, 1.98);
    tl.to(feet, { l: -2 * PI - 0.16, duration: 0.17, ease: 'power2.inOut' }, 2.02);
    tl.to(S, { yaw: FINAL_YAW, turn: 0, duration: 0.22, ease: 'power2.inOut' }, 2.01);
    tl.to(S, { footL: 0, duration: 0.06, ease: 'power2.in' }, 2.18);
    tl.to(S, { squash: 0.97, duration: 0.04, ease: 'power2.out' }, 2.24);
    tl.to(S, { squash: 1, duration: 0.11, ease: 'power2.out' }, 2.24 + 0.04);
    // 2.35–3.00: the mitten opposite the bent horn goes up, one small wave, down
    tl.to(S, { armL: 1.55, duration: 0.17, ease: 'power2.out' }, 2.35);
    tl.add(() => this.say("hi. I'm Rohant.", { soft: true }), 2.4);
    tl.to(S, { armL: 1.43, duration: 0.08, ease: 'sine.inOut' }, 2.52);
    tl.to(S, { armL: 1.67, duration: 0.1, ease: 'sine.inOut' }, 2.6);
    tl.to(S, { armL: 1.55, duration: 0.08, ease: 'sine.inOut' }, 2.7);
    tl.to(S, { armL: 0, duration: 0.22, ease: 'power2.inOut' }, 2.78);
    return tl;
  }

  hop(tl, x0, x1, {
    at, air = 0.4, height = 0.3, chain = false, yawTo = null, settle = 'spring',
    antic = 0.8, stretch = 1.15, preLand = 1.07, land = 0.76, landDur = 0.07,
  }) {
    const S = this.S;
    tl.to(S, { squash: antic, duration: 0.12, ease: 'power2.out' }, at);
    const take = at + 0.12;
    tl.to(S, { squash: stretch, duration: 0.08, ease: 'power2.out' }, take);
    tl.to(S, { squash: 1.0, duration: air * 0.42, ease: 'sine.inOut' }, take + 0.08);
    tl.to(S, { x: x1, duration: air, ease: 'power1.inOut' }, take);
    tl.to(S, { y: height, duration: air / 2, ease: 'power2.out' }, take);
    tl.to(S, { y: 0, duration: air / 2, ease: 'power2.in' }, take + air / 2);
    tl.to(S, { lean: 0.09, duration: air * 0.4, ease: 'sine.out' }, take);
    tl.to(S, { lean: -0.04, duration: air * 0.5, ease: 'sine.inOut' }, take + air * 0.45);
    tl.to(S, { squash: preLand, duration: air * 0.25, ease: 'sine.in' }, take + air * 0.7);
    if (yawTo !== null) tl.to(S, { yaw: yawTo, duration: air * 0.9, ease: 'power2.inOut' }, take + air * 0.05);
    const down = take + air;
    tl.to(S, { squash: land, lean: 0, duration: landDur, ease: 'power3.out' }, down);
    if (!chain) {
      if (typeof settle === 'object') tl.to(S, settle, down + landDur);
      else tl.to(S, { squash: 1, duration: 0.5, ease: 'elastic.out(1, 0.38)' }, down + landDur);
    }
    return down + (chain ? landDur : 0);
  }

  // ---------- idle + press ----------
  startIdle() {
    this.ui.hit.hidden = false;
    this.placeHit();
    this.scheduleBlink();
  }

  stopIdle() {
    this.blinkT?.kill();
  }

  blink() {
    this.gsap.timeline()
      .to(this.S, { blink: 1, duration: 0.07, ease: 'power2.in' })
      .to(this.S, { blink: 0, duration: 0.13, ease: 'power2.out' }, 0.11);
  }

  // on GSAP's clock (not setTimeout), so it pauses with the page and steps with recorded frames
  scheduleBlink() {
    this.blinkT?.kill();
    this.blinkT = this.gsap.delayedCall(2.2 + Math.random() * 3.6, () => {
      if (!this.playing) {
        this.blink();
        if (Math.random() < 0.15) this.gsap.delayedCall(0.27, () => this.blink());
      }
      this.scheduleBlink();
    });
  }

  bindPress() {
    const h = this.ui.hit;
    if (!h) return;
    h.addEventListener('pointerdown', (e) => {
      if (this.playing) return;
      h.setPointerCapture?.(e.pointerId);
      this.pressDown();
    });
    h.addEventListener('pointerup', () => { if (!this.playing) this.pressUp(); });
    h.addEventListener('pointercancel', () => this.gsap.to(this.S, { squash: 1, duration: 0.2, overwrite: 'auto' }));
    h.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !this.playing) { e.preventDefault(); this.pressDown(); }
    });
    h.addEventListener('keyup', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !this.playing) { e.preventDefault(); this.pressUp(); }
    });
  }

  pressDown() {
    if (this.reduced) return;
    this.gsap.to(this.S, { squash: 0.84, duration: 0.12, ease: 'power2.out', overwrite: 'auto' });
  }

  pressUp() {
    const { gsap, S } = this;
    if (this.reduced) {
      gsap.timeline().to(S, { happy: 1, duration: 0.12 }).to(S, { happy: 0, duration: 0.2 }, 0.7);
      return;
    }
    this.presses += 1;
    const spin = this.presses % 4 === 0;
    const tl = gsap.timeline();
    tl.to(S, { squash: 1.16, duration: 0.08, ease: 'power2.out', overwrite: 'auto' }, 0);
    tl.to(S, { y: 0.3, duration: 0.24, ease: 'power2.out' }, 0);
    tl.to(S, { squash: 1, duration: 0.14, ease: 'sine.inOut' }, 0.08);
    tl.to(S, { y: 0, duration: 0.24, ease: 'power2.in' }, 0.24);
    tl.to(S, { squash: 0.8, duration: 0.06, ease: 'power3.out' }, 0.48);
    tl.to(S, { squash: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, 0.54);
    tl.to(S, { happy: 1, duration: 0.1 }, 0.04);
    tl.to(S, { happy: 0, duration: 0.2 }, 0.75);
    if (spin) {
      const y0 = S.yaw;
      tl.to(S, { yaw: y0 - Math.PI * 2, duration: 0.46, ease: 'power2.inOut' }, 0.02);
      tl.add(() => { S.yaw = y0; }, 0.5);
    }
  }

  // ---------- bubble + guide + letter ----------
  say(text, { hold = 2.1, soft = false } = {}) {
    const { gsap } = this;
    const b = this.ui.bubble;
    this.ui.bubbleText.textContent = text;
    this.bubbleOn = true;
    this.placeBubble();
    gsap.killTweensOf(b);
    if (soft) {
      gsap.set(b, { opacity: 0, scale: 0.96, rotate: 0 });
      gsap.to(b, { opacity: 1, scale: 1, duration: 0.14, ease: 'power2.out' });
    } else {
      gsap.set(b, { opacity: 0, scale: 0.4, rotate: this.bubbleFlip ? 9 : -9 });
      gsap.to(b, { opacity: 1, duration: 0.12, ease: 'power1.out' });
      gsap.to(b, { scale: 1, rotate: 0, duration: 0.62, ease: 'elastic.out(1, 0.5)' });
    }
    gsap.to(b, { opacity: 0, scale: 0.94, duration: 0.22, ease: 'power2.in', delay: hold, onComplete: () => { this.bubbleOn = false; } });
  }

  hideBubble(now = false) {
    this.gsap.killTweensOf(this.ui.bubble);
    if (now) { this.gsap.set(this.ui.bubble, { opacity: 0 }); this.bubbleOn = false; }
  }

  placeBubble() {
    const b = this.ui.bubble;
    const S = this.S;
    const head = this.stage.toScreen(S.x + 0.14, S.y + 1.1 * S.squash);
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    const edge = this.m.W - 12;
    let left = head.x - 22;
    let flip = false;
    if (left + bw > edge) { left = this.stage.toScreen(S.x - 0.12, 0).x - bw + 22; flip = true; }
    left = Math.max(12, left);
    b.style.left = `${left}px`;
    b.style.top = `${head.y - bh - 10}px`;
    if (flip !== this.bubbleFlip) { this.bubbleFlip = flip; b.classList.toggle('flip', flip); }
  }

  // like Figma's smart guide: snaps on, holds, goes
  flashGuide() {
    const { gsap } = this;
    const g = this.ui.guide;
    gsap.killTweensOf(g);
    gsap.set(g, { opacity: 0 });
    gsap.to(g, { opacity: 1, duration: 0.08, ease: 'power1.out' });
    gsap.to(g, { opacity: 0, duration: 0.3, ease: 'power1.in', delay: 0.56 });
  }

  settleLetter() {
    const letter = { ...FALLEN };
    this.setLetter(letter.r, letter.y);
    this.gsap.to(letter, {
      r: 0, y: 0, duration: 0.65, delay: 0.25, ease: 'elastic.out(1, 0.42)',
      onUpdate: () => this.setLetter(letter.r, letter.y),
    });
    this.gsap.delayedCall(0.32, () => this.flashGuide());
  }

  // always explicit: an empty value would hand the letter back to the CSS start pose (.intro-a) mid-intro
  setLetter(r, y) {
    this.ui.letter.style.transform = `translateY(${y}em) rotate(${r}deg)`;
  }

  // called every frame
  tick() {
    if (this.bubbleOn) this.placeBubble();
  }
}

function readVariant() {
  try {
    const q = new URLSearchParams(location.search).get('intro');
    if (q === 'a' || q === 'b') return q;
    return localStorage.getItem(VARIANT_KEY) === 'b' ? 'b' : 'a';
  } catch (e) {
    return 'a';
  }
}
