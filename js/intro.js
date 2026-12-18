/* The intro (14 Dec night build: Rakh in 3D).
   Rakh is a real 3D model now (characters/rakh/3d): rendered clips played frame by frame onto a canvas,
   the page moving the floor point between his feet. He walks in from the right, three-quarter toward us,
   down to the crooked a, pushes it upright with both paws, backs off, runs and kicks the end of the name,
   walks down to us, turns to face us, talks, and opens his hands for the choices; a tap twirls him right
   round. ?rig=2d keeps the cut-out puppet described below, for comparison.

   The cut-out version (14 Dec build):
   Blank white, the name on one line with one crooked "a". Far off behind its end stands something
   small. It faces us the whole time: it walks down the page to the "a", looks down at it, shoves it
   upright, checks its work, backs up the page, runs down and kicks the end of the name. The name flies
   up, catches the top edge with its far end, slaps flat, drops a little and hangs. Then it pulls itself
   in: the gaps close and the letters are swallowed into R and C (?merge=elastic, the default) or reel
   into them like a tape measure (?merge=tape). C runs into R, they knock and settle, and RC slides into
   the logo spot. ?merge=break keeps the old shatter, for comparison only. The creature walks up to us,
   says hello, says what Rohant does (each line on a black bar), holds out the two choices. Hover it
   for "tap to dance"; tap it and it twirls (?dance plays that after the intro, for recordings).
   Characters: ?char=rakh (default), rui, neel. Each is cut into a body and two legs (and, for Rakh,
   a head), so a planted foot stays put while the other lifts. No hops, no squash, no stretch.
   Review hooks: ?intro (force it), ?still (end state), ?t=4.2 (freeze at 4.2 s of real time),
   ?cap (manual clock: window.__frame.step(seconds)). */
(() => {
  const root = document.documentElement;
  const gsap = window.gsap;
  const CHARS = window.RC_CHARS;
  if (!gsap || !CHARS) { root.classList.remove('intro'); return; }

  const q = new URLSearchParams(location.search);
  const CAP = q.has('cap') || q.has('t');
  const T_FREEZE = q.has('t') ? parseFloat(q.get('t')) || 0 : null;
  const MERGE = ['tape', 'break'].includes(q.get('merge')) ? q.get('merge') : 'elastic';
  const CHAR = CHARS[q.get('char')] ? q.get('char') : 'rakh';
  const CH = CHARS[CHAR];
  const TOE = { rui: [0.275, 0.95], neel: [0.28, 0.965], rakh: [0.315, 0.955] }[CHAR];   // outside of the left foot
  // Rakh in 3D (Rohant, 14 Dec: "the hands dont open, he doesnt even walk from the side… diagonal walk
  // needed… the twirl is still 2d"): a real model with real fur, rigged and animated in Blender and
  // rendered as clips from one camera (characters/rakh/3d). ?rig=2d keeps the cut-out puppet, for comparison
  // Rakh is ChatGPT's own drawings of him played as frames (characters/rakh/src, js/rakh2d.js): Rohant, 16 Dec,
  // after the 3D model "isn't my character". ?rig=3d keeps the Blender clips, ?rig=2d the cut-out puppet
  const M3 = CHAR !== 'rakh' ? null : q.get('rig') === '3d' ? (window.RC_RAKH3D || null)
    : q.get('rig') === '2d' ? null : (window.RC_RAKH2 || null);
  const SPRITE = !!(M3 && M3.sprite);                    // drawings: he moves only when the drawing changes
  if (M3) root.dataset.mode = SPRITE ? 'frames' : '3d';
  // the front puppet (cast-22, Rohant 18 Dec: "the very first one, when you were showing me three options...
  // walks in like a Pixar character"): ChatGPT's standing drawing cut into a body and two legs, side by
  // side, on the 10 Dec rig (characters/rakh/src/front.py). Its geometry takes the cut-out's place here
  const FRONT = M3 && M3.front ? M3.front : null;
  if (FRONT) Object.assign(CH, FRONT.geom);
  const PUP = { on: 0 };                                 // 1 while the puppet is on and the drawings' canvas off
  // each one moves its own way (chatgpt-004): Rakh walks, Neel waddles, Rui shuffles. Short legs take shorter,
  // quicker steps, so the nubs step faster, lift less and rock more; multipliers on every gait below
  const GAIT = {
    rakh: { T: 1.1, stride: 0.42, maxPairs: 7, lean: 1.2, rock: 0.8, shift: 1, lift: 1, bob: 1 },
    neel: { T: 0.82, stride: 0.34, maxPairs: 9, lean: 0.7, rock: 2, shift: 1.8, lift: 0.5, bob: 0.5 },
    rui: { T: 0.78, stride: 0.32, maxPairs: 9, lean: 0.5, rock: 1.4, shift: 1.3, lift: 0.45, bob: 0.4 },
  }[CHAR];
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  root.dataset.char = CHAR;

  const stage = $('.stage');
  const topBar = $('.top');
  const debris = $('.debris');
  const dctx = debris.getContext('2d');
  const nameEl = $('.name');
  const letters = $$('.name .l');            // R o h a n t C h a d h a
  const tiltA = $('.name .tilt');
  const baseMark = $('.name .bl');
  const guide = $('.guide');
  const plush = $('.plush');
  const rig = $('.plush-rig');
  const feet = $('.plush-feet');
  const legBox = $('.plush-legs');
  const shadow = $('.plush-shadow');
  const poke = $('.poke');
  const hint = $('.hint');
  const bubble = $('.bubble');
  const ghost = $('.bubble .ghost');
  const tx = $('.bubble .tx');
  const work = $('.choice-work');
  const about = $('.choice-about');
  const skip = $('.skip');
  const replay = $('.replay');
  const logo = $('.logo');
  const logoR = $('.logo .lr');
  const logoC = $('.logo .lc');
  const R = letters[0];
  const C = letters[6];

  const LINES = ['Hello hello!\nYes, I am Rohant.', 'A product designer.\nI design apps and websites.\nSimple as that.'];
  const CPS = 27;                       // typing speed, characters per second
  const finePointer = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
  const phoneMQ = matchMedia('(max-width: 640px)');
  const calmMQ = matchMedia('(prefers-reduced-motion: reduce)');
  let stageVisible = true, booted = false, earlyInteraction = false;
  let pokeTween = null;

  /* ---------------- the creature's parts */
  const part = (cls, file, box, parent, before) => {
    const im = document.createElement('img');
    im.className = 'part ' + cls; im.alt = ''; im.decoding = 'async'; im.draggable = false;
    if (!M3) im.src = CH.src + file + '?v=cast-10';       // the layers change between rounds; phones cache hard
    else if (FRONT && FRONT.files.includes(file)) im.src = `${M3.src}${FRONT.src}${file}?v=${M3.v}`;
    im.style.left = box.l * 100 + '%'; im.style.top = box.t * 100 + '%'; im.style.width = box.w * 100 + '%';
    parent.insertBefore(im, before || null);
    return im;
  };
  // the body and head sit in a box that turns about the right foot when it twirls (the legs turn with the feet)
  const turnEl = document.createElement('div');
  turnEl.className = 'plush-turn';
  rig.insertBefore(turnEl, poke);
  const body = part('body', 'body.webp', CH.body, turnEl);
  const head = CH.head ? part('head', 'head.webp', CH.head, turnEl) : null;
  // seen from behind, for the twirl: the same boxes, shown only while its back is turned
  const backBody = CH.back ? part('body back', 'back-body.webp', CH.body, turnEl) : null;
  const backHead = CH.back && CH.head ? part('head back', 'back-head.webp', CH.head, turnEl) : null;
  const legs = { l: part('leg', 'leg-l.webp', CH.legL, legBox), r: part('leg', 'leg-r.webp', CH.legR, legBox) };
  // open hands, for the choices (Rohant, 14 Dec: "should be with hands open"): a half-way pose and the
  // palms-up pose, drawn by ChatGPT's image model, cut like the body and laid over it under the head.
  // ARMS.v: 0 hanging, 1 half-way, 2 palms up
  const poseEls = CH.poses ? {
    half: part('body pose', 'body-half.webp', CH.poses.half, turnEl, head),
    palms: part('body pose', 'body-palms.webp', CH.poses.palms, turnEl, head),
  } : null;
  const ARMS = { v: 0 };
  // seen from the side, for the walk in (Rohant, 14 Dec: "should walk in from the side"): the profile
  // cut at the hip into a body and a leg; both legs are that leg, the far one darker. SD holds their
  // angles (absolute, degrees, + swings the foot forward), their lift (px, slid up under the fur) and
  // how far the paws are up for the push
  const sideEl = CH.side ? document.createElement('div') : null;
  let side = null;
  if (sideEl) {
    sideEl.className = 'plush-side';
    rig.insertBefore(sideEl, poke);
    side = {
      far: part('side-leg far', 'side-leg.webp', CH.side.leg, sideEl),
      near: part('side-leg', 'side-leg.webp', CH.side.leg, sideEl),
      body: part('side-body', 'side-body.webp', CH.side.body, sideEl),
      push: part('side-body push', 'side-push.webp', CH.side.push, sideEl),
    };
  }
  const SD = { n: 0, f: 0, nl: 0, fl: 0, push: 0 };
  // which way it faces: 0 = us, 90 = the left of the page (its profile), 180 = its back
  const FACE = { a: 0 };
  // the turnaround, for the twirl: real views drawn by ChatGPT's image model, registered to the front on
  // the eye line, the ground and the body's axis (Rohant, 14 Dec: "Fucking twirl is 2D"). Going round
  // to his right: front, three-quarter, profile, three-quarter back, back, then the same mirrored
  const TURN = ['front', 'q1', 'p', 'q3', 'b', 'q3m', 'pm', 'q1m'];
  const views = CH.views ? Object.fromEntries(TURN.slice(1).map((k) => {
    const m = k.endsWith('m'), v = CH.views[m ? k.slice(0, -1) : k];
    const el = part('view' + (m ? ' m' : ''), `view-${m ? k.slice(0, -1) : k}.webp`, m ? v.mirror : v.box, rig, poke);
    return [k, el];
  })) : null;
  const fshadow = { l: $('.fshadow-l'), r: $('.fshadow-r') };
  const partEls = [body, head, backBody, backHead, legs.l, legs.r, ...(views ? Object.values(views) : []),
    ...(poseEls ? Object.values(poseEls) : []), ...(side ? Object.values(side) : [])].filter(Boolean);
  const imageReady = (el) => el.complete && el.naturalWidth > 0;
  // the 3D clips: every frame preloaded in the order they play, drawn onto one canvas the size of the
  // full rendered frame, placed so his root (the floor point between his feet) sits on the plush point
  const CL = { c: 'walkL', f: 0 };                        // which clip, which frame (float; loops wrap)
  const m3 = M3 ? (() => {
    const cv = document.createElement('canvas');
    cv.className = 'plush-3d';
    cv.width = M3.frame.w; cv.height = M3.frame.h;
    plush.insertBefore(cv, SPRITE ? shadow.nextSibling : plush.firstChild);   // drawings stand on the page's own shadow
    const imgs = {};
    Object.keys(M3.clips).forEach((c) => {
      imgs[c] = Array.from({ length: M3.clips[c].files || M3.clips[c].n }, (_, i) => {   // drawings: held ones share a file
        const im = new Image();
        im.decoding = 'async';
        im.src = `${M3.src}${c}/${String(i).padStart(3, '0')}.avif?v=${M3.v}`;
        return im;
      });
    });
    return { cv, ctx: cv.getContext('2d', { willReadFrequently: true }), imgs, drawn: '' };
  })() : null;
  function frameOf(c, f) {
    const k = M3.clips[c], i = Math.floor(f + 1e-4);
    return k.loop ? ((i % k.n) + k.n) % k.n : Math.max(0, Math.min(k.n - 1, i));
  }
  // the puppet on or off: the DOM parts show and the canvas hides (css: html.puppet)
  let pupShown = false;
  function puppetShow() {
    const on = PUP.on >= 0.5;
    if (on === pupShown) return;
    pupShown = on; root.classList.toggle('puppet', on);
  }
  function draw3d() {
    if (CL.c === 'puppet') {                              // the puppet's turn: the canvas stays clear
      if (m3.drawn !== '') { m3.ctx.clearRect(0, 0, m3.cv.width, m3.cv.height); m3.drawn = ''; }
      return;
    }
    const k = M3.clips[CL.c];
    if (!k) return;
    const f = frameOf(CL.c, CL.f), i = k.map ? k.map[f] : f, key = CL.c + i;
    if (key === m3.drawn) return;
    const im = m3.imgs[CL.c][i];
    if (!imageReady(im)) return;                          // not here yet: keep the last one up
    m3.ctx.clearRect(0, 0, m3.cv.width, m3.cv.height);
    m3.ctx.drawImage(im, k.crop[0], k.crop[1]);
    m3.drawn = key;
  }
  // the walk's life, on top of the drawings: the body rises and falls twice a cycle (lowest on the
  // contacts, frames 0 and 4, highest passing) and leans into the walk. Drawn frames can't carry this,
  // the page does; it tapers off at either end of a walk so the standing clips take over level
  const LIFE = { walkL: { bob: 0, lean: -1, n: 8 }, walkP: { bob: 0, lean: -1, n: 8 }, back: { bob: 0, lean: 0, n: 8 }, kick: { bob: 0, lean: -1, n: 8, f0: 3, f1: 11 } };   // chatgpt-014: the drawings carry the rise and fall and most of the lean
  function life() {
    if (!SPRITE) return;
    const g = LIFE[CL.c], f0 = g ? (g.f0 || 0) : 0, f1 = g ? (g.f1 ?? CL.fEnd ?? 1e9) : 0;
    if (!g || CL.f < f0 - 1e-4 || CL.f > f1 + 1e-4) {
      if (m3.gait) { gsap.set(m3.cv, { y: 0, rotation: 0 }); m3.gait = false; }
      return;
    }
    // lowest on the 'down' drawings (1 and 5), highest passing (3 and 7)
    const gn = (M3.clips[CL.c] && M3.clips[CL.c].loop) ? M3.clips[CL.c].n : g.n;   // a looping clip's own cycle length (the walk is 6 drawings since cast-20)
    const ph = (((CL.f - f0 - 1) % gn) + gn) % gn / gn, w = Math.min(1, (CL.f - f0) / 2.5, (f1 - CL.f) / 2.5);
    const bob = -g.bob * L.ch1 * (0.5 - 0.5 * Math.cos(ph * Math.PI * 4)) * Math.max(0.35, w);
    const k = L.ch1 / M3.anchor.unit;
    gsap.set(m3.cv, { y: bob, rotation: g.lean * Math.max(0, w), transformOrigin: `${M3.anchor.x * k}px ${M3.anchor.y * k}px` });
    m3.gait = true;
  }
  const pct = (v) => v * 100 + '%';
  function origins() {
    gsap.set(rig, { transformOrigin: `50% ${pct(CH.hip)}` });
    // the twirl is a turn about the right foot's contact point, not the picture's centre (chatgpt-006)
    gsap.set(turnEl, { transformOrigin: `${pct(CH.cr[0])} 100%` });
    gsap.set(feet, { transformOrigin: `${(CH.cr[0] - 0.5) * L.cw1}px 0px` });
    if (head) gsap.set([head, backHead].filter(Boolean), { transformOrigin: `${pct((0.5 - CH.head.l) / CH.head.w)} ${pct((CH.neck - CH.head.t) / CH.head.h)}` });
    [['l', CH.legL, CH.hl], ['r', CH.legR, CH.hr]].forEach(([k, b, h]) =>
      gsap.set(legs[k], { transformOrigin: `${pct((h[0] - b.l) / b.w)} ${pct((h[1] - b.t) / b.h)}` }));
    if (side) {
      const b = CH.side.leg;
      gsap.set([side.near, side.far], { transformOrigin: `${pct((CH.side.axis - b.l) / b.w)} ${pct((CH.side.hip - b.t) / b.h)}` });
    }
  }

  let L = null;         // layout
  let intro = null;     // the intro timeline
  let player = null;    // plays the intro, with the hit held for a beat
  let HIT = 0;          // timeline time of the hit
  let BR = null;        // the broken pieces (?merge=break only)
  let DPR = 1;
  let idle = [];        // idle tweens / calls
  let finished = false;

  /* ---------------- seeded randomness, so every recording is identical */
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  /* ---------------- the pose: everything the creature does is written into S, then drawn.
     Units are px at its full size; the plush element scales the lot. S.l / S.r: where each foot's
     contact point is, relative to where it rests (y < 0 is lifted). */
  const S = { bx: 0, by: 0, br: 0, hr: 0, talk: 0, l: { x: 0, y: 0, r: 0 }, r: { x: 0, y: 0, r: 0 } };
  const resetS = () => {
    Object.assign(S, { bx: 0, by: 0, br: 0, hr: 0, talk: 0 });
    Object.assign(S.l, { x: 0, y: 0, r: 0 }); Object.assign(S.r, { x: 0, y: 0, r: 0 });
  };
  const KEYS = ['bx', 'by', 'br', 'hr', 'talk'], FOOT = ['x', 'y', 'r'];
  const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k]]));
  const snapshot = () => ({ ...pick(S, KEYS), l: pick(S.l, FOOT), r: pick(S.r, FOOT) });   // S carries GSAP's cache too
  const restore = (v) => { Object.assign(S, pick(v, KEYS)); Object.assign(S.l, v.l); Object.assign(S.r, v.r); };
  const D2R = Math.PI / 180;
  const rotv = (v, deg) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; };
  // a point of the picture (fractions of its box), relative to the floor point under it
  const Pt = ([fx, fy]) => ({ x: (fx - 0.5) * L.cw1, y: (fy - 1) * L.ch1 });
  function bodyPoint(f) {
    const hc = Pt([0.5, CH.hip]), p = Pt(f);
    const v = rotv({ x: p.x - hc.x, y: p.y - hc.y }, S.br + S.talk);
    return { x: hc.x + v.x + S.bx, y: hc.y + v.y + S.by };
  }
  // Rakh's legs hang from the hips and point at their foot's x over their full length, so a lifted foot
  // shortens the leg (it slides up behind the body, like a knee coming up toward us) and never kicks it
  // out sideways. A foot out of reach comes along short of its spot rather than the leg leaving the hip.
  // The nub feet of the others just move
  function legPose(k) {
    const hf = k === 'l' ? CH.hl : CH.hr, h = Pt(hf), c = Pt(k === 'l' ? CH.cl : CH.cr), f = S[k];
    const F = { x: c.x + f.x, y: c.y + f.y };
    const a = { x: c.x - h.x, y: c.y - h.y };
    if (!CH.legRot) {
      const cr = rotv(a, f.r);
      return { th: f.r, x: F.x - (h.x + cr.x), y: F.y - (h.y + cr.y), h, c, end: F };
    }
    const hb = bodyPoint(hf), len = Math.hypot(a.x, a.y);
    const dx = F.x - hb.x, dy = F.y - hb.y;
    const th = f.r + (Math.atan2(a.x, a.y) - Math.asin(Math.max(-0.7, Math.min(0.7, dx / len)))) / D2R;   // 44° at most, as on 10 Dec
    const cr = rotv(a, th);
    const reach = Math.max(0.25, Math.min(1, dy / Math.max(1e-6, cr.y)));
    const end = { x: hb.x + cr.x * reach, y: hb.y + cr.y * reach };
    return { th, x: end.x - (h.x + cr.x), y: end.y - (h.y + cr.y), h, c, end };
  }
  function legPoint(k, f) {
    const lp = legPose(k), p = Pt(f), v = rotv({ x: p.x - lp.h.x, y: p.y - lp.h.y }, lp.th);
    return { x: lp.h.x + v.x + lp.x, y: lp.h.y + v.y + lp.y };
  }
  function render() {
    if (!L) return;
    if (M3) { draw3d(); life(); puppetShow(); if (!FRONT || !pupShown) return; }
    gsap.set(rig, { x: S.bx, y: S.by, rotation: S.br + S.talk });
    if (head) gsap.set(backHead ? [head, backHead] : head, { rotation: S.hr + S.talk * 1.8 });
    ['l', 'r'].forEach((k) => {
      const lp = legPose(k);
      gsap.set(legs[k], { x: lp.x, y: lp.y, rotation: lp.th });
      const lift = Math.max(0, -S[k].y) / L.ch1;
      if (fshadow[k]) gsap.set(fshadow[k], { x: lp.end.x, scale: 1 - Math.min(0.5, lift * 4), opacity: 1 - Math.min(0.85, lift * 9) });
    });
    if (poseEls) {
      // one pose at a time, swapped on a cut
      const a = ARMS.v, m1 = a >= 0.5 ? 1 : 0, m2 = a >= 1.5 ? 1 : 0;   // cuts: arms that stick out of the fur must never show half-faded, not even for one frame
      body.style.opacity = m1 >= 1 ? 0 : 1;
      poseEls.half.style.opacity = m2 >= 1 ? 0 : m1;
      poseEls.palms.style.opacity = m2;
      // an open-hands pose is the whole figure down to its feet, so the walking legs step aside, and it
      // sways from the ankles rather than the hip so the feet in the picture stay put
      legs.l.style.opacity = legs.r.style.opacity = m1 ? 0 : 1;
      const og = m1 ? '50% 100%' : `50% ${pct(CH.hip)}`;
      if (rig.style.transformOrigin !== og) gsap.set(rig, { transformOrigin: og });
    }
    if (side) {
      const lean = S.br + S.talk;                     // the rig's lean turns the legs too: take it back off
      gsap.set(side.near, { rotation: SD.n - lean, y: -SD.nl });
      gsap.set(side.far, { rotation: SD.f - lean, y: -SD.fl });
      const pushed = SD.push >= 0.5;                  // a cut, for the same reason as the hands
      side.push.style.opacity = pushed ? 1 : 0;
      side.body.style.opacity = pushed ? 0 : 1;
    }
    spinPose(FACE.a);
  }

  /* ---------------- walking, facing us. Each foot travels only while it is in the air; the one on the
     floor stays where it is. A walk goes toward or away from the viewer (from and to differ in y and
     scale): the swing foot lifts straight up, so its leg shortens behind the body like a knee coming up,
     and lands a little nearer or farther. The body rides over the feet: it rocks over whichever foot
     carries it, rises a little while a foot swings and dips as it lands. What sideways travel there is
     leans the body and is carried by it: a foot trails or leads the body by a quarter step at most, so
     the legs never scissor (Rohant, 14 Dec: "legs moving forward sideways"). */
  const HEAD_LAG = 0.05;                                       // the head answers the body's rock this much later
  function gait(tl, t, o) {
    o = { ...o, T: o.T * GAIT.T, lean: (o.lean || 0) * GAIT.lean, rock: o.rock * GAIT.rock, shift: o.shift * GAIT.shift,
      lift: o.lift * GAIT.lift, bob: o.bob * GAIT.bob, splay: o.splay ?? 0.012, head: o.head || 0 };
    const order = o.lead === 'l' ? ['l', 'r'] : ['r', 'l'];
    const swings = { l: [], r: [] };
    for (let k = 0; k < o.n; k++) swings[order[k % 2]].push(k);
    // a walk can get going and arrive: with o.ramp, the first and last few steps are longer in time
    // (chatgpt-007: speed up over three steps, hold the cadence, slow the last three so the last
    // planted foot reads as arrival). o.fit keeps the whole walk to that many seconds
    const W = Array.from({ length: o.n }, (_, k) => {
      const r = o.ramp || 0;
      if (!r) return 1;
      const a = Math.max(0, r - k) / r, b = Math.max(0, r - (o.n - 1 - k)) / r;
      return 1 + 0.55 * Math.max(a, b);
    });
    if (o.fit) o.T = o.fit / W.reduce((s, w) => s + w, 0);
    const C = [0];
    W.forEach((w, k) => C.push(C[k] + w * o.T));
    const dur = C[o.n];
    const ddx = o.to.x - o.from.x, ddy = o.to.y - o.from.y;
    const dirx = Math.sign(ddx);
    const lat = Math.abs(ddx) / (Math.hypot(ddx, ddy) || 1);     // how much of the walk is sideways
    const rest = { l: Pt(CH.cl), r: Pt(CH.cr) };
    const smooth = (v) => v * v * (3 - 2 * v);
    // sideways, each step carries travel in proportion to its size on screen: a small far-off step goes
    // a little way, a near one further, so every step drifts the same share of the feet's spacing and
    // the legs never splay while it is small (the integral of the scale, normalised)
    const s0w = o.from.s, s1w = o.to.s;
    const X = (m) => lerp(o.from.x, o.to.x, (s0w * m + (s1w - s0w) * m * m / 2) / ((s0w + s1w) / 2));
    // the state of the walk at a moment: which foot swings, how far through the step, and the body's rock
    const phase = (time) => {
      time = Math.max(0, Math.min(dur, time));
      let k = 0;
      while (k < o.n - 1 && C[k + 1] <= time) k++;
      const p = clamp01((time - C[k]) / (C[k + 1] - C[k]));
      const swing = order[k % 2];
      const air = clamp01((p - 0.1) / 0.68);                   // lifts at 10%, lands at 78%
      const up = Math.pow(Math.sin(Math.PI * air), 0.85);
      const env = smooth(clamp01(time / (o.T * 0.7))) * (1 - smooth(clamp01((time - dur + o.T * 0.8) / (o.T * 0.8))));
      const over = swing === 'l' ? 1 : -1;                     // the foot it stands on: right = 1
      return { k, p, swing, air, up, env, over, br: dirx * o.lean * lat * env + over * o.rock * up };
    };
    const at = (u) => {
      const time = u * dur;
      const { k, p, swing, air, up, env, over, br } = phase(time);
      const prog = {};
      ['l', 'r'].forEach((f) => {
        const done = swings[f].filter((j) => j < k).length + (f === swing ? 0.5 - 0.5 * Math.cos(Math.PI * air) : 0);
        prog[f] = swings[f].length ? done / swings[f].length : 1;
      });
      const stance = swing === 'l' ? 'r' : 'l';
      const mid = (prog.l + prog.r) / 2;
      const m = mid + (prog[stance] - mid) * 0.45 * Math.sin(Math.PI * air);   // weight over the planted foot (0.45: 10 Dec)
      const pl = { x: X(m), y: lerp(o.from.y, o.to.y, m), s: lerp(o.from.s, o.to.s, m) };
      gsap.set(plush, { x: pl.x, y: pl.y, scale: pl.s });
      ['l', 'r'].forEach((f) => {
        // a foot is put down at its share of the walk, body position and size included, and stays exactly
        // there until it swings again (chatgpt-006: the planted foot must not drift). The sideways share per
        // step is kept small by the choreography, not by moving the planted foot
        const wx = X(prog[f]) + rest[f].x * lerp(o.from.s, o.to.s, prog[f]);
        const wy = lerp(o.from.y, o.to.y, prog[f]);
        const out = f === 'l' ? -1 : 1;
        S[f].x = (wx - pl.x) / pl.s - rest[f].x + (f === swing ? out * o.splay * L.cw1 * up : 0);
        S[f].y = (wy - pl.y) / pl.s - (f === swing ? o.lift * L.ch1 * up : 0);
        S[f].r = 0;
      });
      const land = p > 0.78 ? Math.sin(Math.PI * (p - 0.78) / 0.22) : 0;
      S.br = br;
      S.bx = over * o.shift * L.cw1 * up + dirx * 0.012 * L.cw1 * lat * env;
      S.by = -o.bob * L.ch1 * up + o.dip * L.ch1 * land;
      // the head stays nearer level than the body, a beat behind; o.look adds where it is looking
      if (o.head && head) S.hr = (o.look ? o.look.hr : 0) - o.head * phase(time - HEAD_LAG).br;
    };
    const g = { u: 0 };
    tl.fromTo(g, { u: 0 }, { u: 1, duration: dur, ease: o.ease || 'none', immediateRender: false, onUpdate: () => at(g.u) }, t);
    return t + dur;
  }

  /* ---------------- walking side on, facing left (Rohant, 14 Dec: "should walk in from the side"). The legs
     are pendulums from the hip. The planted foot stays exactly where it was put: the hip travels over it
     and the leg's angle follows, and the hip rides only as high as that leg reaches, so it is lowest when
     the feet are furthest apart. The other leg swings through, lifted up under the fur. The last step is
     a half step, so it arrives with its feet together; the last few steps are slower (chatgpt-007) */
  function sideWalk(tl, t, o) {
    const Lh = (1 - CH.side.hip) * L.ch1;              // hip to sole, rig px
    const D = (o.from - o.to) / o.s;                    // how far, leftward, rig px
    const n = o.n;
    const th = Math.asin(Math.min(0.5, D / (2 * Lh * (n - 0.5))));
    const half = Lh * Math.sin(th);
    const W = Array.from({ length: n }, (_, k) => (k === n - 1 ? 0.8 : k === n - 2 ? 1.3 : k === n - 3 ? 1.12 : 1));
    const C = [0];
    W.forEach((w, k) => C.push(C[k] + w * o.T));
    const dur = C[n];
    const at = (time) => {
      let k = 0;
      while (k < n - 1 && C[k + 1] <= time) k++;
      const p = clamp01((time - C[k]) / (C[k + 1] - C[k]));
      const last = k === n - 1;
      const pe = p - 0.035 * Math.sin(2 * Math.PI * p);  // a touch quicker through the middle of a step
      const d = -half + (last ? half : 2 * half) * pe;   // the hip, ahead of the planted foot
      const ths = Math.asin(Math.max(-1, Math.min(1, -d / Lh))) / D2R;
      const sw = (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      const thw = (-th + (last ? th : 2 * th) * sw) / D2R;
      const lift = Lh * o.lift * Math.pow(Math.sin(Math.PI * p), 0.8);
      const nearStands = k % 2 === 0;
      SD.n = nearStands ? ths : thw; SD.nl = nearStands ? 0 : lift;
      SD.f = nearStands ? thw : ths; SD.fl = nearStands ? lift : 0;
      const u = 2 * half * k + d + half;                 // travelled so far
      gsap.set(plush, { x: o.from - o.s * u, y: o.y, scale: o.s });
      S.bx = 0;
      S.by = Lh * (1 - Math.cos(ths * D2R));
      S.br = o.lean * (last ? 1 - p : 1) - 0.7 * Math.sin(2 * Math.PI * p);
    };
    const g = { u: 0 };
    tl.fromTo(g, { u: 0 }, { u: dur, duration: dur, ease: 'none', immediateRender: false, onUpdate: () => at(g.u) }, t);
    return { end: t + dur, step: 2 * half * o.s };
  }

  /* ---------------- layout */
  const profileAt = (y) => CH.profile[Math.round(clamp01(y) * 50)];
  function measure() {
    const sr = stage.getBoundingClientRect();
    const vw = sr.width, vh = sr.height, phone = phoneMQ.matches;
    nameEl.style.removeProperty('--fs');
    gsap.set(nameEl, { xPercent: -50, yPercent: -50, x: 0, y: 0, rotation: 0, scale: 1 });
    let fs = parseFloat(getComputedStyle(nameEl).fontSize);
    const margin = phone ? 14 : Math.max(24, vw * 0.04);
    const k = phone ? 1.42 : 1.32;                       // character height beside the name, in ems
    const ASPECT = CH.aspect;

    const geo = () => {
      const nr = nameEl.getBoundingClientRect();
      const aLeft = nr.left - sr.left + tiltA.offsetLeft;
      const aW = tiltA.offsetWidth;
      const baseY = baseMark.getBoundingClientRect().top - sr.top;
      const ch0 = fs * k;
      const cw0 = ch0 * ASPECT;
      // the tilted a leans right: its top reaches about 0.12 em past its upright edge
      const aTip = aLeft + aW + fs * 0.12;
      const yTip = 1 - (fs * 0.5) / ch0;                 // the a's top, as a height on the creature
      const x0 = aTip + fs * 0.06 + (0.5 - profileAt(yTip)[0]) * cw0;   // stands just clear of it
      // room to back up before the run
      const groupL = nr.left - sr.left, groupR = Math.max(nr.right - sr.left, x0 + cw0 * 1.05);
      return { nr, aLeft, aW, baseY, ch0, cw0, x0, yTip, groupL, groupR };
    };
    let g = geo();
    for (let i = 0; i < 4; i++) {
      let f = 1;
      const span = g.groupR - g.groupL;
      if (span > vw - margin * 2) f = (vw - margin * 2) / span;
      if (f > 0.998) break;
      fs *= f;
      nameEl.style.setProperty('--fs', fs + 'px');
      g = geo();
    }
    // centre name + creature as one group
    const shift = (g.groupL + g.groupR) / 2 - vw / 2;
    gsap.set(nameEl, { x: -shift });
    const nameShift = -shift;

    // Reserve the actual bubble and both choices before sizing the character.
    ghost.textContent = LINES[1];
    bubble.style.setProperty('--bw', phone ? '330px' : '460px');
    const bubbleHeight = bubble.offsetHeight;
    const stacked = work.offsetWidth + about.offsetWidth + 12 > vw - margin * 2;
    const choiceHeight = stacked ? work.offsetHeight + about.offsetHeight + 10 : work.offsetHeight;
    const ch1 = phone
      ? Math.max(120, Math.min(vh * 0.4, 330, (vw * 0.74) / ASPECT, vh - 70 - bubbleHeight - 14 - 26 - choiceHeight - 24))
      : Math.min(vh * 0.5, 470, (vw * 0.34) / ASPECT);
    const cw1 = ch1 * ASPECT;
    const s0 = g.ch0 / ch1, x0 = g.x0 - shift;
    // where it ends up: the centre (Rohant, 14 Dec: "Centre him"). It walks there from the end of the
    // name, and a front view can only drift so far sideways per step before its legs open into a V
    // (chatgpt-006), so the walk takes as many short steps as that needs: a third of the feet's spacing
    // a step, at most
    const sep = (CH.cr[0] - CH.cl[0]) * cw1;
    const LAT_STEP = 0.33 * sep * (s0 + 1) / 2;         // sideways travel one step can carry, in page px
    let x1 = vw / 2, y1;
    if (phone) {
      const block = bubbleHeight + 14 + ch1 + 26 + choiceHeight;
      const blockTop = Math.max(70, (vh - block) / 2);
      y1 = blockTop + bubbleHeight + 14 + ch1;
    } else {
      y1 = vh / 2 + ch1 * 0.5 + vh * 0.035;
    }
    const at = ([fx, fy]) => ({ x: x1 + (fx - 0.5) * cw1, y: y1 - (1 - fy) * ch1 });
    // in 3D, points come off the rendered picture (picture px from his root, scaled to the page)
    const k3 = M3 ? ch1 / M3.anchor.unit : 0;
    const pt3 = (p) => ({ x: x1 + (p[0] - M3.anchor.x) * k3, y: y1 + (p[1] - M3.anchor.y) * k3 });

    // where it starts: far off, up the page behind the end of the name, small (and clear of the top bar)
    const sF = s0 * 0.55;
    const far = { x: Math.max(x0 + g.cw0 * 0.3, g.nr.right - sr.left - shift + cw1 * sF * 0.6), s: sF,
      y: Math.max(g.baseY - g.ch0 * 1.45, 56 + ch1 * sF) };
    // where it backs up to before the run: straight away from the name, up the page
    const back = { x: x0 + g.cw0 * 0.08, y: g.baseY - g.ch0 * 0.42, s: s0 * 0.88 };
    // steps for the walk down, in body heights
    const walkN = Math.max(6, Math.min(12, 2 * Math.ceil(Math.hypot(x0 - far.x, g.baseY - far.y) / (ch1 * (sF + s0) / 2) / 0.22)));
    const out = {
      vw, vh, phone, fs, ch1, cw1, s0, nameShift, yTip: g.yTip, walkN, far, back, latStep: LAT_STEP,
      x0, y0: g.baseY,
      pivotY: g.baseY - (g.nr.top - sr.top),             // the name turns about its left end, on the baseline
      x1, y1, nameLeft: g.groupL - shift, aRight: g.aLeft - shift + g.aW, baseY: g.baseY,
      // where the choices sit: on its open paws (the palms-up pose), else at its hands
      // (his right hand is on the left of the page)
      mittL: M3 ? pt3(M3.points.palmR) : at(CH.poses ? CH.poses.palms.pawL.slice(0, 2) : CH.mitt.slice(0, 2)),
      mittR: M3 ? pt3(M3.points.palmL) : at(CH.poses ? CH.poses.palms.pawR.slice(0, 2) : CH.mitt.slice(2, 4)),
      headTop: M3 ? pt3(M3.points.top).y : y1 - (1 - CH.top) * ch1,
    };
    // the words beside its head, 24 px clear of the fur (chatgpt-006), on whichever side has the room;
    // when it stands right of centre, the side with more room is its left
    const gapX = cw1 * 0.5 + 24;
    const bw1 = bubble.offsetWidth;                      // the longest line, measured above
    const roomR = vw - margin - (x1 + gapX), roomL = x1 - gapX - margin;
    const side = !phone && Math.max(roomR, roomL) >= bw1;
    const onLeft = side && (roomR < bw1 || (x1 > vw * 0.55 && roomL >= bw1));
    // "tap to dance", beside it at head height, on the side the words aren't
    out.hint = { left: onLeft ? x1 + cw1 * 0.5 + 10 : x1 - cw1 * 0.5 - 10 - hint.offsetWidth, top: y1 - ch1 * (phone ? 0.5 : 0.72) };
    out.hint.left = Math.min(Math.max(margin, out.hint.left), vw - margin - hint.offsetWidth);

    // the words' placement for each line (needs the line's width)
    out.bub = LINES.map((line) => {
      ghost.textContent = line;
      bubble.style.setProperty('--bw', phone ? '330px' : '460px');
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      let left, top;
      if (side) {
        // centred on his eye line (Rohant, 14 Dec: yes to chatgpt-007), not up at the ear tips
        left = onLeft ? x1 - gapX - bw : x1 + gapX; top = (M3 ? pt3(M3.points.eye) : at([0.5, CH.eye ?? CH.top + 0.33])).y - bh / 2;
      } else {
        left = Math.min(Math.max(margin, x1 - bw / 2), vw - margin - bw);
        top = out.headTop - 14 - bh;
      }
      return { left, top };
    });

    // the two choices, held out at its hands
    const ww = work.offsetWidth, wh = work.offsetHeight, aw = about.offsetWidth;
    const mL = out.mittL, mR = out.mittR;
    let wp, ap;
    const onPaws = !!CH.poses;
    const sideBySide = !phone && (onPaws
      ? mL.x + cw1 * 0.05 - ww >= margin && mR.x - cw1 * 0.05 + aw <= vw - margin
      : mL.x - cw1 * 0.06 - ww >= margin && mR.x + cw1 * 0.08 + aw <= vw - margin);
    if (sideBySide && onPaws) {
      // each label rests on an open paw, its inner end over the palm (Rohant, 14 Dec: "with hands open")
      wp = { left: mL.x + cw1 * 0.05 - ww, top: mL.y - wh + 4 };
      ap = { left: mR.x - cw1 * 0.05, top: mR.y - wh + 4 };
      if (M3) {
        // in 3D his palms are pink and turned up to us: the label sits ON the paw, its bottom edge on the
        // paw's top, so the palm shows under it (it covered them when centred on them)
        // (drawings: the palm point is the top of the paw itself, so the label's bottom edge goes right on it)
        const lift = SPRITE ? -2 : ch1 * 0.024, inset = SPRITE ? cw1 * 0.04 : cw1 * 0.02;
        wp = { left: mL.x + inset - ww, top: mL.y - wh - lift };
        ap = { left: mR.x - inset, top: mR.y - wh - lift };
      }
    } else if (sideBySide) {
      wp = { left: mL.x - cw1 * 0.06 - ww, top: mL.y - wh / 2 };
      ap = { left: mR.x + cw1 * 0.08, top: mR.y - wh / 2 };
    } else if (ww + aw + 12 <= vw - margin * 2) {
      const row = ww + aw + 12, left = x1 - row / 2;
      wp = { left, top: y1 + 30 }; ap = { left: left + ww + 12, top: y1 + 30 };
    } else {
      wp = { left: x1 - ww / 2, top: y1 + 26 }; ap = { left: x1 - aw / 2, top: y1 + 26 + wh + 10 };
    }
    out.work = { ...wp, fx: mL.x - (wp.left + ww / 2), fy: mL.y - (wp.top + wh / 2) };
    out.about = { ...ap, fx: mR.x - (ap.left + aw / 2), fy: mR.y - (ap.top + wh / 2) };
    return out;
  }

  /* ---------------- speech */
  function say(tl, i, t) {
    const text = LINES[i], b = L.bub[i], dur = text.length / CPS;
    const typer = { n: 0 };
    const draw = () => {
      const n = typer.n;
      if (ghost.textContent !== text) ghost.textContent = text;
      tx.textContent = text.slice(0, Math.ceil(n));
      bubble.classList.toggle('said', n >= text.length);
      const c = text[Math.floor(n)] || ' ';
      const talking = n > 0 && n < text.length && /[a-z]/i.test(c);
      S.talk = talking ? Math.sin((n / 3.2) * Math.PI) * 0.7 : 0;   // a small nod on the words, not a squash
    };
    // the words are pushed up as the head comes up: no scaling in (decision 33)
    tl.set(bubble, { left: b.left, top: b.top }, t)
      .fromTo(bubble, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out', immediateRender: false }, t)
      .fromTo(typer, { n: 0 }, { n: text.length, duration: dur, ease: 'none', immediateRender: false, onUpdate: draw, onStart: draw, onComplete: draw, onReverseComplete: draw }, t + 0.1);
    return t + 0.1 + dur;
  }

  /* ---------------- the flight. Everything below is a pure function of time, so it seeks, skips and
     records frame-exactly. */
  const FONT = "Geist, 'Helvetica Neue', Arial, sans-serif";
  const INK = '#0f110d';
  const rs = (deg, s, x, y) => { const a = deg * D2R, c = Math.cos(a), n = Math.sin(a); return { x: s * (c * x - n * y), y: s * (n * x + c * y) }; };
  const polyArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return Math.abs(a) / 2; };
  function halfPlane(poly, px, py, nx, ny) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = (a[0] - px) * nx + (a[1] - py) * ny, db = (b[0] - px) * nx + (b[1] - py) * ny;
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    }
    return out;
  }
  function insidePoly(poly, x, y) {
    let sg = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      if (cr) { const k = cr > 0 ? 1 : -1; if (!sg) sg = k; else if (k !== sg) return false; }
    }
    return true;
  }

  // the name at rest, untransformed, in its own coordinates
  function nameGeometry() {
    gsap.set(tiltA, { rotation: 0 });
    gsap.set(letters, { x: 0, y: 0, rotation: 0, scale: 1 });
    gsap.set(nameEl, { x: 0, y: 0, rotation: 0, scale: 1 });
    const sr = stage.getBoundingClientRect(), nr = nameEl.getBoundingClientRect();
    const bOff = baseMark.getBoundingClientRect().top - tiltA.getBoundingClientRect().top;
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `800 ${L.fs}px ${FONT}`;
    const ls = letters.map((el) => {
      const r = el.getBoundingClientRect();
      const x = r.left - nr.left, y = r.top - nr.top, base = y + bOff, m = ctx.measureText(el.textContent);
      return { el, ch: el.textContent, x, y, w: r.width, h: r.height, base,
        ink: { l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: base - m.actualBoundingBoxAscent } };
    });
    return { K: { x: nr.left - sr.left, y: nr.top - sr.top }, O: { x: 0, y: L.pivotY }, ls };
  }

  // the name's centre of mass flies on a gravity arc and turns at a steady rate while it recedes.
  // its leading corner meets the top edge, then the rest of it slaps flat about that corner. With
  // `hold`, it then drops back a little and hangs there; without, it keeps sliding (the old break)
  function planBreak(G, relRot, flyT, hitRot, hold) {
    const { K, O, ls } = G;
    const sImp = L.phone ? 0.7 : 0.6;                 // how far it has receded when it hits
    const SLAP = 0.07;
    const RB = L.phone ? 10 : 16;                     // the drop after the slap, px
    const c = {
      x: (Math.min(...ls.map((a) => a.ink.l)) + Math.max(...ls.map((a) => a.ink.r))) / 2,
      y: (Math.min(...ls.map((a) => a.ink.t)) + Math.max(...ls.map((a) => a.base))) / 2,
    };
    const A0 = { x: K.x + L.nameShift + O.x, y: K.y + O.y };
    const d0 = rs(relRot, 1, c.x - O.x, c.y - O.y);
    const com0 = { x: A0.x + d0.x, y: A0.y + d0.y };
    let best = null;                                   // the corner that touches the top first
    ls.forEach((a, i) => [[a.ink.l, a.ink.t], [a.ink.r, a.ink.t]].forEach(([px, py]) => {
      const d = rs(hitRot, sImp, px - c.x, py - c.y);
      if (!best || d.y < best.d.y) best = { i, p: { x: px, y: py }, d };
    }));
    const sr = stage.getBoundingClientRect();
    const lr = logoR.getBoundingClientRect();
    const targetRx = lr.left - sr.left + L.vw * (L.phone ? 0.1 : 0.08);
    const dR = rs(hitRot, sImp, ls[0].ink.l - c.x, ls[0].base - c.y);
    const comH = { x: targetRx - dR.x, y: -best.d.y - 1 };
    const vS = Math.min((comH.x - com0.x) / flyT, -L.vw * 0.2);   // leftward, px/s
    const PcH = { x: comH.x + best.d.x, y: comH.y + best.d.y };
    const alpha = 1 / sImp - 1;
    const slideX = (u) => vS * Math.min(u, SLAP);      // flat against the top, it stops
    function poseAt(tau) {
      if (tau <= flyT) {
        const p = Math.max(0, tau / flyT), e = 1.3795 * p - 0.3795 * p * p;   // still rising fast at the top
        const rot = relRot + (hitRot - relRot) * p, s = 1 / (1 + alpha * p);
        const d = rs(rot, s, c.x - O.x, c.y - O.y);
        return { ax: com0.x + (comH.x - com0.x) * p - d.x, ay: com0.y + (comH.y - com0.y) * e - d.y, rot, s };
      }
      const u = tau - flyT, q = Math.min(1, u / SLAP);
      let rot = hitRot * (1 - q * q), dy = 0;
      if (hold && u > SLAP) {                          // bounces down off the edge, then hangs
        const v = u - SLAP, pr = Math.min(1, v / 0.17);
        dy = RB * (1 - Math.pow(1 - pr, 3)) - RB * 0.12 * Math.sin((Math.PI / 2) * clamp01((v - 0.17) / 0.1));
        rot += pr < 1 ? 1.3 * Math.sin(Math.PI * pr) : 0;
      }
      const d = rs(rot, sImp, best.p.x - O.x, best.p.y - O.y);
      return { ax: PcH.x + slideX(u) - d.x, ay: PcH.y - d.y + dy, rot, s: sImp };
    }
    const toScreen = (pose, x, y) => { const d = rs(pose.rot, pose.s, x - O.x, y - O.y); return { x: pose.ax + d.x, y: pose.ay + d.y }; };
    const toLocal = (pose, X, Y) => { const d = rs(-pose.rot, 1 / pose.s, X - pose.ax, Y - pose.ay); return { x: O.x + d.x, y: O.y + d.y }; };
    const apply = (pose) => gsap.set(nameEl, { x: pose.ax - K.x - O.x, y: pose.ay - K.y - O.y, rotation: pose.rot, scale: pose.s });
    return { ls, sImp, SLAP, VCRACK: L.vw * 9, flyT, best, PcH, vS, poseAt, toScreen, toLocal, apply };
  }

  /* ---------------- the merge. The name hangs off the top edge and pulls itself into R and C.
     elastic: the gaps close first, the furthest letters fastest, then the packed letters narrow and
     are swallowed at R's and C's right edge. tape: each half reels in rigidly, faster and faster,
     and the anchor jolts when it clacks home. Then C runs into R, they knock, settle and slide into
     the logo spot. u: seconds since the hit. */
  function mergePlan(P) {
    const ls = P.ls, fs = L.fs, tape = MERGE === 'tape';
    const sr = stage.getBoundingClientRect();
    const T = tape
      ? { R0: 0.31, R1: 0.6, C0: 0.36, C1: 0.64, M0: 0.6, MEET: 0.74, DOCK: 0.95, END: 1.4 }
      : { A0: 0.28, A1: 0.49, R0: 0.4, B1: 0.65, M0: 0.42, MEET: 0.69, DOCK: 0.81, END: 1.2 };   // chatgpt-004: closing and swallowing overlap
    const ovl = fs * 0.004;                            // closed up: just touching
    const groups = [{ a: 0, m: [1, 2, 3, 4, 5] }, { a: 6, m: [7, 8, 9, 10, 11] }].map((g) => ({
      ...g,
      mask: ls[g.a].ink.r,
      w: g.m.map((i) => ls[i].ink.r - ls[i].ink.l),
      span: ls[g.m[g.m.length - 1]].ink.r - ls[g.a].ink.r,
    }));
    const cTravel = ls[0].x + ls[0].w - ls[6].x;        // C ends where it sits in the logo, against R
    const wordGap = ls[6].ink.l - ls[5].ink.r;             // the space between the words, ink to ink
    const gapEnd = cTravel - (ls[0].ink.r - ls[6].ink.l);  // R to C ink gap once they sit together
    const cRise = ls[0].y - ls[6].y;                     // on a phone the name is two lines: C comes up to R's
    if (cRise) Object.assign(T, tape ? { M0: 0.64, MEET: 0.78 } : { M0: 0.58, MEET: 0.74 });   // ...once R's line is in
    const knock = (v, amp, tau = 0.06, per = 0.15) => (v > 0 ? amp * Math.exp(-v / tau) * Math.sin((2 * Math.PI * v) / per) : 0);
    function anchors(u) {
      const pm = clamp01((u - T.M0) / (T.MEET - T.M0));
      const v = u - T.MEET;
      const r = { x: knock(v, -fs * 0.012), y: 0, r: knock(v, -1.4) };
      const c = cRise    // phone: C moves out from under R first, then rises into place beside it
        ? { x: cTravel * (1 - Math.pow(1 - pm, 2)) + knock(v, fs * 0.02), y: cRise * Math.pow(pm, 2.2), r: knock(v, 2.4) }
        : { x: cTravel * Math.pow(pm, tape ? 2.6 : 2.2) + knock(v, fs * 0.02), y: 0, r: knock(v, 2.4) };
      if (tape) {
        r.x += knock(u - T.R1, fs * 0.018, 0.05, 0.12); r.r += knock(u - T.R1, 3, 0.05, 0.12);
        c.r += knock(u - T.C1, 3, 0.05, 0.12);
      }
      return [r, c];
    }
    // elastic: each letter keeps its shape until it nears the throat (R's or C's right edge), then narrows as it
    // goes in; what one letter loses there pulls every letter behind it along, so the far end speeds up.
    const smooth = (v) => v * v * (3 - 2 * v);
    function members(g, gi, ax, u, ay = 0) {
      const maskX = g.mask + ax;
      let a = 0, b, squeeze = 0;
      if (tape) {
        const t0 = gi ? T.C0 : T.R0, t1 = gi ? T.C1 : T.R1;
        b = Math.pow(clamp01((u - t0) / (t1 - t0)), 2.6);
      } else {
        a = smooth(clamp01((u - T.A0) / (T.A1 - T.A0)));
        b = Math.pow(clamp01((u - T.R0) / (T.B1 - T.R0)), 1.6);
        squeeze = smooth(clamp01((u - T.R0 + 0.04) / 0.1));
      }
      const Z = g.w.reduce((p, w) => p + w, 0) / g.w.length;   // the throat's reach: about one letter
      const into = tape ? (g.span + ovl * 2) * b : (g.w.reduce((p, w) => p + w - ovl, 0) + ovl * 2) * b;
      let x = maskX - ovl * 0.5, right = maskX, loss = 0;
      g.m.forEach((i, j) => {
        const lt = ls[i];
        const orig = lt.ink.l + ax;                      // rides along with its anchor
        const packed = x;
        x += g.w[j] - ovl;
        const L0 = tape ? orig - into : orig + (packed - orig) * a - into;   // where it would be, unsqueezed
        const d = L0 + g.w[j] * 0.5 - maskX;             // its middle's distance from the throat
        const sx = 1 - 0.5 * squeeze * (1 - smooth(clamp01(d / Z)));
        const inkL = L0 - loss;
        loss += g.w[j] * (1 - sx);
        const tx = inkL - lt.x - (lt.ink.l - lt.x) * sx;
        const cut = (maskX - (lt.x + tx)) / sx;            // in the letter's own px
        const gone = inkL + g.w[j] * sx <= maskX;
        lt.el.style.opacity = gone ? 0 : 1;
        lt.el.style.clipPath = cut > 0 && !gone ? `inset(-40% -40% -40% ${cut}px)` : '';
        gsap.set(lt.el, { x: tx, y: ay, scaleX: sx, transformOrigin: '0 0' });
        if (!gone) right = Math.max(right, inkL + g.w[j] * sx);
      });
      return right;
    }
    // where R and C are when they start for the logo, and where they end up
    const logoFs = parseFloat(getComputedStyle(logo).fontSize);
    const pD = P.poseAt(P.flyT + T.DOCK), anD = anchors(T.DOCK);
    const docks = [[logoR, ls[0], 0], [logoC, ls[6], 1]].map(([el, lt, i]) => {
      const r = el.getBoundingClientRect();
      const lw = r.width, lh = r.height, lx = r.left - sr.left, ly = r.top - sr.top;
      return { el, lw, lh, lx, ly, c0: P.toScreen(pD, lt.x + lt.w / 2 + anD[i].x, lt.y + lt.h / 2 + anD[i].y), r0: pD.rot + anD[i].r,
        c1: { x: lx + lw / 2, y: ly + lh / 2 }, s0: (pD.s * fs) / logoFs };
    });
    const K = 6.5, pull = (p) => (1 - (1 + K * p) * Math.exp(-K * p)) / (1 - (1 + K) * Math.exp(-K));   // starts from rest, no overshoot
    function at(u) {
      const docking = u >= T.DOCK;
      const an = anchors(u);
      // the strip is one piece: C is pulled along behind R's letters and only meets R once they are in
      const rEdge = members(groups[0], 0, an[0].x, u);
      if (!tape && !cRise) {
        // one band: C is towed along behind the tail of "ohant", the word space closing as it goes, and arrives
        // at R with the tail's speed, which is what makes the knock
        const k = smooth(clamp01((u - T.A0) / (T.MEET - T.A0)));
        an[1].x = rEdge + lerp(wordGap, gapEnd, k) - ls[6].ink.l + knock(u - T.MEET, fs * 0.02);
      } else if (!cRise && rEdge > groups[0].mask + an[0].x + 0.5) an[1].x = Math.max(an[1].x, rEdge + fs * 0.03 - ls[6].ink.l);
      members(groups[1], 1, an[1].x, u, an[1].y);
      [ls[0], ls[6]].forEach((lt, i) => {
        lt.el.style.opacity = docking ? 0 : 1;
        gsap.set(lt.el, { x: an[i].x, y: an[i].y, rotation: an[i].r, transformOrigin: i ? '50% 100%' : '0% 100%' });
      });
      docks.forEach((d) => {
        d.el.style.opacity = docking ? 1 : 0;
        if (!docking) return;
        const e = pull(clamp01((u - T.DOCK) / (T.END - T.DOCK)));
        gsap.set(d.el, { x: lerp(d.c0.x, d.c1.x, e) - d.lx - d.lw / 2, y: lerp(d.c0.y, d.c1.y, e) - d.ly - d.lh / 2,
          scale: lerp(d.s0, 1, e), rotation: lerp(d.r0, 0, e), transformOrigin: '50% 50%' });
      });
    }
    return { at, ...T };
  }

  /* ---------------- the old break (?merge=break): every letter but R and C comes apart */
  function shatter(P) {
    const { ls, sImp, best, PcH, vS, poseAt, toScreen, toLocal, flyT } = P;
    const fsI = L.fs * sImp, g = L.vh * 3.4;
    const hitPose = poseAt(flyT);
    const out = { g, shards: [], chips: [], dust: [], puffs: [], letters: [], wob: {} };
    const midOf = (a) => toScreen(hitPose, (a.ink.l + a.ink.r) / 2, (a.ink.t + a.base) / 2);
    [[0, 'R'], [6, 'C']].forEach(([i, k]) => { const m = midOf(ls[i]); out.wob[k] = P.SLAP + Math.hypot(m.x - PcH.x, m.y - PcH.y) / P.VCRACK; });
    const broken = ls.map((a, i) => ({ a, i })).filter((b) => b.a.el !== R && b.a.el !== C);
    broken.forEach((b) => { const m = midOf(b.a); b.dist = Math.hypot(m.x - PcH.x, m.y - PcH.y); });
    broken.sort((p, q) => p.dist - q.dist);
    const COUNTS = [6, 4, 5, 3, 4, 3, 2, 4, 1, 3, 2, 3];
    const ctx0 = document.createElement('canvas').getContext('2d');
    ctx0.font = `800 ${fsI}px ${FONT}`;
    broken.forEach((b, rank) => {
      const { a, i } = b;
      const first = i === best.i;
      const f = first ? 0.004 : P.SLAP + b.dist / P.VCRACK;
      out.letters.push({ el: a.el, f });
      const pose = poseAt(flyT + f);
      const m = ctx0.measureText(a.ch), pad = 2;
      const gl = m.actualBoundingBoxLeft, gr = m.actualBoundingBoxRight, ga = m.actualBoundingBoxAscent, gd = m.actualBoundingBoxDescent;
      const ox = pad + gl, oy = pad + ga, gw = gl + gr + pad * 2, gh = ga + gd + pad * 2;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(gw * DPR); cv.height = Math.ceil(gh * DPR);
      const gx = cv.getContext('2d');
      gx.scale(DPR, DPR); gx.font = `800 ${fsI}px ${FONT}`; gx.fillStyle = INK; gx.fillText(a.ch, ox, oy);
      const px = gx.getImageData(0, 0, cv.width, cv.height).data;
      const ink = (poly) => {
        let mass = 0, sx = 0, sy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        poly.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
        const i0 = Math.max(0, Math.floor((x0 + ox) * DPR)), i1 = Math.min(cv.width - 1, Math.ceil((x1 + ox) * DPR));
        const j0 = Math.max(0, Math.floor((y0 + oy) * DPR)), j1 = Math.min(cv.height - 1, Math.ceil((y1 + oy) * DPR));
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
          const al = px[(j * cv.width + k) * 4 + 3];
          if (al < 8) continue;
          const lx = (k + 0.5) / DPR - ox, ly = (j + 0.5) / DPR - oy;
          if (!insidePoly(poly, lx, ly)) continue;
          const w = al / 255; mass += w; sx += w * lx; sy += w * ly;
        }
        mass /= DPR * DPR;
        return { mass, cx: mass ? sx / (mass * DPR * DPR) : 0, cy: mass ? sy / (mass * DPR * DPR) : 0 };
      };
      const hl = toLocal(pose, PcH.x, PcH.y);
      const hit = { x: (hl.x - a.x) * sImp, y: (hl.y - a.base) * sImp };
      let pieces = [{ poly: [[-gl - 1, -ga - 1], [gr + 1, -ga - 1], [gr + 1, gd + 1], [-gl - 1, gd + 1]] }];
      pieces[0].k = ink(pieces[0].poly);
      const whole = pieces[0].k.mass;
      const n = COUNTS[rank] ?? 1;
      for (let guard = 0; pieces.length < n && guard < 90; guard++) {
        pieces.sort((p, q) => q.k.mass - p.k.mass);
        const pc = pieces[0], cen = pc.k;
        const radial = Math.atan2(cen.cy - hit.y, cen.cx - hit.x);
        const across = guard % 3 === 2;
        const ang = radial + (across ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.9;
        const spread = Math.sqrt(cen.mass) * 0.45;
        const lx = cen.cx + (rnd() - 0.5) * spread, ly = cen.cy + (rnd() - 0.5) * spread;
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const A = halfPlane(pc.poly, lx, ly, nx, ny), B = halfPlane(pc.poly, lx, ly, -nx, -ny);
        if (A.length < 3 || B.length < 3) continue;
        const kA = ink(A), kB = ink(B);
        if (kA.mass < cen.mass * 0.1 || kB.mass < cen.mass * 0.1) continue;
        pieces.splice(0, 1, { poly: A, k: kA }, { poly: B, k: kB });
      }
      const near = Math.exp(-b.dist / (fsI * 2.4));
      const lc = { x: (gr - gl) / 2, y: -ga / 2 };
      pieces.forEach(({ poly, k }) => {
        if (k.mass < 1.5) return;
        const mN = Math.min(1, Math.sqrt(k.mass / whole));
        const home = toScreen(pose, a.x + k.cx / sImp, a.base + k.cy / sImp);
        const cd = rs(pose.rot, 1, k.cx - lc.x, k.cy - lc.y), cl = Math.hypot(cd.x, cd.y) || 1;
        const crack = (first ? 1.6 + rnd() * 2.2 : 0.6 + rnd() * 1.2) * (n > 1 ? 1 : 0.4);
        const ex = home.x - PcH.x, ey = home.y - PcH.y, el = Math.hypot(ex, ey) || 1;
        const sp = 40 + 820 * near * (1.25 - mN * 0.6) + rnd() * 90;
        const stubborn = !first && rnd() < 0.16;
        out.shards.push({
          cv, ox, oy, poly, cx: k.cx, cy: k.cy, rad: Math.sqrt(k.mass) + fsI * 0.5,
          f, hx: home.x, hy: home.y, r0: pose.rot,
          kx: (cd.x / cl) * crack, ky: (cd.y / cl) * crack, kr: (rnd() - 0.5) * (first ? 8 : 3),
          rel: f + (first ? rnd() * 0.01 : 0.005 + rnd() * 0.04 + mN * 0.04 + (stubborn ? 0.08 + rnd() * 0.18 : 0)),
          vx: (ex / el) * sp + vS * 0.3 + (rnd() - 0.5) * 50,
          vy: Math.max(0, ey / el) * sp * 0.6 + 30 + rnd() * 120 + 380 * near,
          w: ((rnd() - 0.5) * (160 + 1100 * near)) / (0.45 + mN),
          tr: ((rnd() - 0.5) * (5 + 16 * near)) / (0.6 + mN), tb: rnd() * Math.PI,
        });
      });
      const top = toScreen(pose, (a.ink.l + a.ink.r) / 2, a.ink.t);
      const wI = (a.ink.r - a.ink.l) * sImp;
      const nChips = first ? 18 : 3, nDust = first ? 54 : 7;
      for (let j = 0; j < nChips; j++) {
        const sz = (first ? 1.4 : 1.1) + rnd() * (first ? 3.4 : 2.2), ang = Math.PI * (0.04 + 0.92 * rnd());
        const sp = first ? 160 + rnd() * 520 : 60 + rnd() * 200;
        const pts = [0, 1, 2].map((q) => { const t = q * 2.1 + rnd() * 1.2, r = sz * (0.6 + rnd() * 0.6); return [Math.cos(t) * r, Math.sin(t) * r]; });
        const o = first ? { x: PcH.x + (rnd() - 0.5) * fsI * 0.5, y: PcH.y + rnd() * fsI * 0.15 } : { x: top.x + (rnd() - 0.5) * wI, y: top.y + rnd() * 3 };
        out.chips.push({ t0: f, x: o.x, y: o.y, vx: Math.cos(ang) * sp + vS * 0.3, vy: Math.sin(ang) * sp, r: rnd() * 6, w: (rnd() - 0.5) * 2400, pts });
      }
      for (let j = 0; j < nDust; j++) {
        const ang = Math.PI * (-0.08 + 1.16 * rnd()), sp = first ? 60 + rnd() * 480 : 25 + rnd() * 170;
        const o = first ? { x: PcH.x + (rnd() - 0.5) * fsI * 0.4, y: PcH.y + rnd() * 6 } : { x: top.x + (rnd() - 0.5) * wI, y: top.y + rnd() * 4 };
        out.dust.push({ t0: f, x: o.x, y: o.y, vx: Math.cos(ang) * sp + vS * 0.2, vy: Math.sin(ang) * sp, k: 3 + rnd() * 3,
          gd: 200 + rnd() * 220, r: 0.5 + rnd() * 1.5, a: 0.3 + rnd() * 0.45, life: 0.5 + rnd() * 0.9 });
      }
      const nPuff = first ? 6 : 1;
      for (let j = 0; j < nPuff; j++) {
        const o = first ? PcH : top;
        out.puffs.push({ t0: f, x: o.x + (rnd() - 0.5) * fsI * 0.3, y: o.y + rnd() * fsI * 0.1, vx: (rnd() - 0.5) * 90 + vS * 0.12, vy: 20 + rnd() * 50,
          r0: 3 + rnd() * 4, r1: fsI * (first ? 0.35 + rnd() * 0.5 : 0.2 + rnd() * 0.2), a: first ? 0.05 + rnd() * 0.05 : 0.035, life: 0.9 + rnd() * 0.7 });
      }
    });
    return out;
  }

  function sizeDebris() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    debris.width = Math.round(L.vw * DPR);
    debris.height = Math.round(L.vh * DPR);
  }
  function drawDebris(t) {
    dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    dctx.clearRect(0, 0, L ? L.vw : 0, L ? L.vh : 0);
    if (t < 0 || !BR) return;
    const W = L.vw, Hh = L.vh, g = BR.g;
    for (const p of BR.puffs) {
      const u = t - p.t0;
      if (u < 0 || u > p.life) continue;
      const e = 1 - Math.exp(-3 * u / p.life), al = p.a * (1 - u / p.life) ** 2;
      const x = p.x + (p.vx / 2.5) * (1 - Math.exp(-2.5 * u)), y = p.y + (p.vy / 2.5) * (1 - Math.exp(-2.5 * u));
      const r = p.r0 + (p.r1 - p.r0) * e;
      const gr = dctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(15,17,13,${al})`); gr.addColorStop(1, 'rgba(15,17,13,0)');
      dctx.fillStyle = gr; dctx.beginPath(); dctx.arc(x, y, r, 0, Math.PI * 2); dctx.fill();
    }
    for (const s of BR.shards) {
      if (t < s.f) continue;
      let x, y, r, fl = 1;
      if (t < s.rel) {
        const k = Math.min(1, (t - s.f) / 0.03), e = k * (2 - k);
        x = s.hx + s.kx * e; y = s.hy + s.ky * e; r = s.r0 + s.kr * e;
      } else {
        const u = t - s.rel;
        x = s.hx + s.kx + s.vx * u; y = s.hy + s.ky + s.vy * u + 0.5 * g * u * u; r = s.r0 + s.kr + s.w * u;
        fl = Math.cos(s.tr * u);
      }
      if (y - s.rad > Hh || x + s.rad < 0 || x - s.rad > W) continue;
      dctx.save();
      dctx.translate(x, y); dctx.rotate(r * D2R);
      if (fl !== 1) { dctx.rotate(s.tb); dctx.scale(1, fl); dctx.rotate(-s.tb); }
      dctx.beginPath();
      s.poly.forEach(([px, py], j) => (j ? dctx.lineTo(px - s.cx, py - s.cy) : dctx.moveTo(px - s.cx, py - s.cy)));
      dctx.closePath(); dctx.clip();
      dctx.drawImage(s.cv, -s.ox - s.cx, -s.oy - s.cy, s.cv.width / DPR, s.cv.height / DPR);
      dctx.restore();
    }
    dctx.fillStyle = INK;
    for (const c of BR.chips) {
      const u = t - c.t0;
      if (u < 0) continue;
      const x = c.x + c.vx * u, y = c.y + c.vy * u + 0.5 * g * u * u;
      if (y > Hh + 10) continue;
      const a = (c.r + c.w * u) * D2R, cs = Math.cos(a), sn = Math.sin(a);
      dctx.beginPath();
      c.pts.forEach(([px, py], j) => { const X = x + px * cs - py * sn, Y = y + px * sn + py * cs; j ? dctx.lineTo(X, Y) : dctx.moveTo(X, Y); });
      dctx.fill();
    }
    for (const d of BR.dust) {
      const u = t - d.t0;
      if (u < 0 || u > d.life) continue;
      const ek = 1 - Math.exp(-d.k * u);
      const x = d.x + (d.vx / d.k) * ek, y = d.y + (d.vy / d.k) * ek + (d.gd * (u - ek / d.k)) / d.k;
      dctx.fillStyle = `rgba(15,17,13,${d.a * (1 - u / d.life) ** 1.4})`;
      dctx.beginPath(); dctx.arc(x, y, d.r, 0, Math.PI * 2); dctx.fill();
    }
  }
  function dockPlan(P) {
    const sr = stage.getBoundingClientRect();
    const logoFs = parseFloat(getComputedStyle(logo).fontSize);
    const pose = P.poseAt(P.flyT + P.SLAP);
    const S0 = (P.sImp * L.fs) / logoFs;
    const WAIT = 0.3;
    const tR = 0.5, tC = 0.86, tS = 0.6, dur = WAIT + 1.0, NUDGE = 1.6;
    const fric = (p) => 1 - (1 - p) * (1 - p);
    const coast = (p) => p * (1.75 - 0.75 * p);
    const wobble = (u, at, amp) => { const v = u - at; return v > 0 ? amp * Math.exp(-v / 0.28) * Math.sin(2 * Math.PI * 2.3 * v) : 0; };
    const ks = [[logoR, P.ls[0], 'R'], [logoC, P.ls[6], 'C']].map(([el, a, key]) => {
      const r = el.getBoundingClientRect();
      const lw = r.width, lh = r.height, lx = r.left - sr.left, ly = r.top - sr.top;
      const c0 = P.toScreen(pose, a.x + a.w / 2, a.y + a.h / 2);
      return { el, key, lw, lh, lx, ly, c0, c1: { x: lx + lw / 2, y: ly + lh / 2 } };
    });
    const tWob = (k) => Math.max(0, BR.wob[k] - P.SLAP);
    function at(uu) {
      const u = Math.max(0, uu - WAIT);
      const sp = Math.min(1, u / tS), es = 1 - (1 - sp) ** 3;
      const Sc = S0 + (1 - S0) * es;
      ks.forEach((k) => {
        let cx;
        if (k.key === 'R') {
          const e = fric(Math.min(1, u / tR));
          cx = k.c0.x + (k.c1.x + NUDGE - k.c0.x) * e;
          if (u > tC) cx -= NUDGE * (1 - (1 - Math.min(1, (u - tC) / 0.09)) ** 2);
        } else {
          cx = k.c0.x + (k.c1.x - k.c0.x) * coast(Math.min(1, u / tC));
        }
        const cy = k.c0.y + (k.c1.y - k.c0.y) * es;
        let rot = wobble(uu, tWob(k.key), k.key === 'R' ? 5 : -6);
        rot += wobble(u, tC, k.key === 'R' ? -2 : 1.5);
        if (uu >= dur) rot = 0;
        gsap.set(k.el, { x: cx - k.lx - k.lw / 2, y: cy - k.ly - (Sc * k.lh) / 2, scale: Sc, rotation: rot, transformOrigin: '50% 0%' });
      });
    }
    return { at, dur };
  }

  /* ---------------- the player. With the old break, the clock freezes for three frames at the hit,
     runs at 0.28x while it comes apart, then ramps back up. With the merge it only holds for two
     frames: no slow motion. The camera jolts in real time. */
  const WARP = MERGE === 'break' ? { HS: 0.05, SLOW: 0.28, DS: 0.32, DR: 0.36, AMP: 1 } : { HS: 0.035, SLOW: 1, DS: 0, DR: 0, AMP: 0.45 };
  function makePlayer(tl) {
    const { HS, SLOW, DS, DR } = WARP;
    const D = tl.duration(), H = HIT;
    const r2 = H + HS, r3 = r2 + DS, r4 = r3 + DR;
    const tau = (r) => {
      if (r <= H) return r;
      if (r <= r2) return H;
      if (r <= r3) return H + SLOW * (r - r2);
      if (r <= r4) { const u = r - r3; return H + SLOW * DS + SLOW * u + ((1 - SLOW) * u * u) / (2 * DR); }
      return H + SLOW * DS + ((1 + SLOW) * DR) / 2 + (r - r4);
    };
    const Rt = D + HS + DS * (1 - SLOW) + (DR * (1 - SLOW)) / 2;
    return gsap.to(tl, { progress: 1, duration: Rt, ease: (p) => Math.min(1, tau(p * Rt) / D), paused: true,
      onUpdate() { shake(this.time() - H); } });
  }
  let shaken = false;
  function shake(u) {
    if (u < 0 || u > 1.2) {
      if (shaken) { gsap.set([stage, topBar], { x: 0, y: 0 }); shaken = false; }
      return;
    }
    shaken = true;
    const { HS, SLOW, AMP } = WARP;
    const u2 = u - (HS + 0.07 / SLOW);                   // the slap
    const j1 = Math.exp(-u / 0.09), j2 = u2 > 0 ? Math.exp(-u2 / 0.07) : 0;
    const y = -6 * j1 * Math.cos(2 * Math.PI * 12 * u) - (u2 > 0 ? 3 * j2 * Math.cos(2 * Math.PI * 15 * u2) : 0);
    const x = 2 * j1 * Math.sin(2 * Math.PI * 17 * u + 0.8) + (u2 > 0 ? 1.2 * j2 * Math.sin(2 * Math.PI * 21 * u2) : 0);
    gsap.set([stage, topBar], { x: x * AMP, y: y * AMP });
  }

  /* ---------------- the intro, one timeline from blank page to the two choices */
  /* ---------------- Rakh in 3D: the same story, played from rendered clips. Every clip is rendered in place;
     the page moves the plush (the floor point between his feet) by exactly as much as the clip's root
     travels on each frame, so a planted foot stays put on the page (chatgpt-009). He walks in from the
     right, three-quarter toward us, diagonally down to the a (chatgpt-009: from the right, slightly higher
     and further back), pushes it upright with both paws, backs off up the page, runs at the end of the
     name and kicks it, watches it go, walks down to us, turns to face us, talks, and opens his hands */
  function build3d() {
    seed = 7;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' }, onUpdate: render, onComplete: done });
    const { ch1, s0 } = L;
    const ch0 = ch1 * s0;
    const G = nameGeometry();

    resetS();
    gsap.set([stage, topBar], { x: 0, y: 0 });
    gsap.set(nameEl, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, transformOrigin: `0px ${L.pivotY}px` });
    gsap.set(skip, { autoAlpha: 0 });
    gsap.set(guide, { left: L.nameLeft, top: L.baseY - 1, width: L.aRight - L.nameLeft, scaleX: 0, opacity: 0 });
    gsap.set([bubble, work, about], { autoAlpha: 0 });
    gsap.set([logoR, logoC], { opacity: 0, x: 0, y: 0, scale: 1, rotation: 0 });
    gsap.set(letters, { x: 0, y: 0, rotation: 0, scale: 1, skewX: 0, opacity: 1, transformOrigin: '0 0' });
    letters.forEach((el) => { el.style.clipPath = ''; });
    gsap.set(tiltA, { rotation: 19, transformOrigin: '14% 96%' });
    gsap.set(work, { left: L.work.left, top: L.work.top });
    gsap.set(about, { left: L.about.left, top: L.about.top });
    gsap.set(hint, { left: L.hint.left, top: L.hint.top, autoAlpha: 0, y: 3 }); hintOn = false;

    const A = M3.anchor, P = M3.points, K = M3.clips, k = ch1 / A.unit;
    const rel = (p) => ({ x: (p[0] - A.x) * k, y: (p[1] - A.y) * k });   // a picture point from the root, page px at scale 1
    // a clip's heading, off us: this much of a step shows as sideways travel (50° for the three-quarter
    // drawings, 90° for the profile ones, where every bit of a step is sideways)
    const HXof = (c) => Math.sin(Math.abs(K[c].face ?? 50) * D2R);
    const side = (u, sc, c = 'walkL') => u * HXof(c) * ch1 * sc;   // world units along his heading → page px sideways
    const fps = (c) => K[c].fps || M3.fps;
    const trav = (c, f) => {
      const tr = K[c].travel, i = Math.max(0, Math.min(tr.length - 1, Math.floor(f))), j = Math.min(tr.length - 1, i + 1);
      return tr[i] + (tr[j] - tr[i]) * (f - Math.floor(f));
    };
    const at = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), s: lerp(a.s, b.s, u) });
    // a clip from frame f0 to f1 over d seconds; the plush rides from `from` to `to` in step with the root
    // (u1: the travel that counts as `to`; past it the path carries on)
    function clip(c, t, { f0 = 0, f1 = K[c].n - 1, d = (f1 - f0) / fps(c), from = null, to = null, u1 = null } = {}) {
      tl.set(CL, { c }, t).fromTo(CL, { f: f0 }, { f: f1, duration: d, ease: 'none', immediateRender: false }, t);
      if (from && to) {
        const a = trav(c, f0), b = u1 ?? trav(c, f1), Q = { f: f0 };
        tl.fromTo(Q, { f: f0 }, { f: f1, duration: d, ease: 'none', immediateRender: false, onUpdate: () => {
          const p = at(from, to, b === a ? 0 : (trav(c, Q.f) - a) / (b - a));
          gsap.set(plush, { x: p.x, y: p.y, scale: p.s });
        } }, t);
      }
      return t + d;
    }
    // the walk: whole cycles (two steps each), as many as the sideways distance needs for the feet to land
    // where the page carries them. Starts on frame f0, ends on a contact (frame 0), where the next clip
    // begins. Nearer is bigger and covers more page a step: the pace grows with the scale
    // (the feet stay locked to the page: chatgpt-010 turned down letting the page outrun them. His legs
    // are short, so the steps are quick ones)
    function walkTo(t, from, to, { f0 = 0, dur = null, minN = 2, c = 'walkL' } = {}) {
      const n20 = K[c].n, cycleU = K[c].travel[n20 - 1] * n20 / (n20 - 1);   // root travel a cycle
      const perCycle = side(cycleU, (from.s + to.s) / 2, c);
      const n = Math.max(minN, Math.round(Math.abs(to.x - from.x) / perCycle + f0 / n20));
      const frames = n * n20 - f0;
      const T0 = SPRITE ? n20 / fps(c) : 0.44, T1 = SPRITE ? T0 * 1.12 : 0.72;
      const Tc = dur ? Math.min(T1, Math.max(T0 * (SPRITE ? 0.9 : 1), dur * n20 / frames)) : T0;
      const d = frames / n20 * Tc;
      tl.set(CL, { c, fEnd: n * n20 }, t).fromTo(CL, { f: f0 }, { f: n * n20, duration: d, ease: 'none', immediateRender: false }, t);
      const r = to.s / from.s;
      const ease = Math.abs(r - 1) < 0.03 ? (p) => p : (p) => (Math.pow(r, p) - 1) / (r - 1);
      tl.fromTo(plush, { x: from.x, y: from.y, scale: from.s }, { x: to.x, y: to.y, scale: to.s, duration: d, ease, immediateRender: false }, t);
      return t + d;
    }

    /* the front puppet, the 10 Dec rig again (cast-22, Rohant 18 Dec: "the very first one, when you were
       showing me three options... walks in like a Pixar character. Make it simple"). He faces us and
       side-steps in: a foot travels only while it is in the air, the one on the floor stays exactly where
       it is, the body leans into the walk, rocks over whichever foot carries it, rises a touch while a
       foot swings and dips as it lands. Both legs in view, side by side, the whole way. The same puppet
       shoves the a with its shoulder, backs off, runs in and kicks, and walks down to us; at rest it IS the
       standing drawing, so the drawings take over for the hello, the open hands and the twirl with no cut
       to see. Every number is the 10 Dec one (git 1ea663e) */
    const { cw1 } = L, cw0 = cw1 * s0;
    const start = { x: L.vw + cw0 * 0.7, y: L.y0, s: s0 };
    tl.set(PUP, { on: 1 }, 0);
    gsap.set(plush, { x: start.x, y: start.y, scale: start.s, autoAlpha: 1 });
    CL.c = 'puppet'; CL.f = 0; PUP.on = 1;
    render();
    /* 0.0 – 0.6: nothing but the name. then he side-steps in from the right on his own feet */
    const w0 = 0.6;
    const stride = cw0 * GAIT.stride;
    const pairs = Math.max(3, Math.min(GAIT.maxPairs, Math.ceil((start.x - L.x0) / stride)));
    let t = gait(tl, w0, { from: start, to: { x: L.x0, y: L.y0, s: s0 }, n: pairs * 2, T: 0.23,
      lead: 'l', lean: 5, rock: 3, bob: 0.014, lift: 0.05, shift: 0.02, dip: 0.008, splay: 0 });
    tl.to(nameEl, { x: L.nameShift, duration: (t - w0) * 0.9, ease: 'power2.inOut' }, w0 + 0.1)
      .to(skip, { autoAlpha: 1, duration: 0.4 }, 1.1);

    /* he notices the a and looks down at it */
    t += 0.12;
    tl.to(S, { br: -4, duration: 0.4, ease: 'power2.out' }, t);

    /* the fix: weight back onto the right foot (anticipation), then the shoulder into the a */
    const ant = t + 0.75;
    tl.to(S, { br: 5, bx: 0.035 * cw1, duration: 0.22, ease: 'power2.inOut' }, ant)
      .to(S.l, { y: -0.025 * ch1, duration: 0.2, ease: 'power2.out' }, ant + 0.02);
    const push = ant + 0.22;
    const dShoulder = (CH.hip - L.yTip) * ch1;          // how far above the hip the a's top meets him
    const reach = Math.max(0, (L.fs * 0.1) / s0 - dShoulder * Math.sin(9 * D2R));
    tl.to(S, { br: -9, bx: -reach, duration: 0.15, ease: 'power3.in' }, push)
      .to(S.l, { x: -0.08 * cw1, y: 0, duration: 0.15, ease: 'power2.in' }, push);
    const contact = push + 0.13;
    tl.to(tiltA, { rotation: 0, duration: 0.5, ease: 'back.out(2)' }, contact)
      .fromTo(guide, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.3, ease: 'power3.out', immediateRender: false }, contact + 0.2)
      .to(guide, { opacity: 0, duration: 0.35, ease: 'power1.in' }, contact + 0.85);
    // eases off and brings the foot back under him
    tl.to(S, { br: 1.5, bx: 0, duration: 0.36, ease: 'power2.out' }, contact + 0.05)
      .to(S, { br: 0, duration: 0.4, ease: 'sine.inOut' }, contact + 0.41)
      .to(S.l, { keyframes: [{ x: -0.04 * cw1, y: -0.03 * ch1, duration: 0.14 }, { x: 0, y: 0, duration: 0.14 }], ease: 'sine.inOut' }, contact + 0.3);
    /* checks his work */
    tl.to(S, { br: -2.5, duration: 0.3, ease: 'power2.inOut' }, contact + 0.85).to(S, { br: 0, duration: 0.4, ease: 'sine.inOut' }, contact + 1.15);

    /* the kick: backs up, sizes up the end of the name, runs in, kicks it up */
    const T0 = contact + 1.6;
    const back = 0.5 * cw0;
    let tk = gait(tl, T0, { from: { x: L.x0, y: L.y0, s: s0 }, to: { x: L.x0 + back, y: L.y0, s: s0 }, n: 3, T: 0.25,
      lead: 'r', lean: 3, rock: 2.5, bob: 0.012, lift: 0.04, shift: 0.015, dip: 0.012, splay: 0 });
    tl.to(S, { br: 3, duration: 0.3, ease: 'power2.out' }, tk + 0.05);
    // the kick pose: weight on the right foot, body rocked back, the left leg swung out and up from the hip
    const kickPose = (f) => {
      const p = { br: 10 * f, bx: 0.03 * cw1 * f, by: 0, l: { x: 0, y: 0, r: 0 } };
      const save = snapshot(); Object.assign(S, { br: p.br, bx: p.bx, by: 0, talk: 0 });
      const hb = bodyPoint(CH.hl), h = Pt(CH.hl), c = Pt(CH.cl);
      const v = rotv({ x: c.x - h.x, y: c.y - h.y }, 38 * f);
      p.l = { x: hb.x + v.x - c.x, y: hb.y + v.y - c.y, r: 0 };
      restore(save);
      return p;
    };
    const KP = kickPose(1), FT = kickPose(1.3);
    const save = snapshot();
    Object.assign(S, { br: KP.br, bx: KP.bx, by: 0, talk: 0 }); Object.assign(S.l, KP.l); Object.assign(S.r, { x: 0, y: 0, r: 0 });
    const toe = legPoint('l', CH.toe || TOE);
    restore(save);
    const xK = L.aRight - toe.x * s0 + cw0 * 0.05;      // where he has to stand for his toe to meet the end of the name
    const run = tk + 0.5;
    tl.to(S, { br: 0, duration: 0.1, ease: 'sine.out' }, run - 0.1);
    tk = gait(tl, run, { from: { x: L.x0 + back, y: L.y0, s: s0 }, to: { x: xK, y: L.y0, s: s0 }, n: 4, T: 0.16, ease: 'power1.in',
      lead: 'l', lean: 8, rock: 2, bob: 0.01, lift: 0.035, shift: 0.01, dip: 0.004, splay: 0 });
    const strike = 0.11;
    tl.to(S, { br: KP.br, bx: KP.bx, duration: strike, ease: 'power2.in' }, tk)
      .to(S.l, { x: KP.l.x, y: KP.l.y, r: KP.l.r, duration: strike, ease: 'power2.in' }, tk);
    const release = tk + strike;
    // follows through, then steps back down before the name lands
    tl.to(S, { br: FT.br, duration: 0.1, ease: 'power2.out' }, release)
      .to(S.l, { x: FT.l.x, y: FT.l.y, r: FT.l.r, duration: 0.1, ease: 'power2.out' }, release)
      .to(S.l, { x: 0, y: 0, r: 0, duration: 0.28, ease: 'power2.in' }, release + 0.12)
      .to(S, { br: -1.5, bx: 0, duration: 0.28, ease: 'power2.inOut' }, release + 0.12);

    /* the flight, the hit, the slap flat, and (merge) the drop and the hang: one physical path */
    const relRot = 0, flyT = 0.45, hitRot = -9;
    const PB = planBreak(G, relRot, flyT, hitRot, MERGE !== 'break');
    const H = release + flyT;
    HIT = H;
    let after;
    if (MERGE === 'break') {
      const t0 = H + PB.SLAP;
      BR = shatter(PB);
      const nm = { t: 0 };
      tl.fromTo(nm, { t: 0 }, { t: flyT + 0.7, duration: flyT + 0.7, ease: 'none', immediateRender: false,
        onUpdate: () => PB.apply(PB.poseAt(nm.t)) }, release);
      BR.letters.forEach((b) => tl.set(b.el, { opacity: 0 }, H + b.f));
      const db2 = { t: 0 };
      tl.fromTo(db2, { t: 0 }, { t: 2.6, duration: 2.6, ease: 'none', immediateRender: false,
        onUpdate: () => drawDebris(db2.t), onReverseComplete: () => drawDebris(-1) }, H);
      const DK = dockPlan(PB);
      tl.set([R, C], { opacity: 0 }, t0).set([logoR, logoC], { opacity: 1 }, t0);
      const dk = { u: 0 };
      tl.fromTo(dk, { u: 0 }, { u: DK.dur, duration: DK.dur, ease: 'none', immediateRender: false, onUpdate: () => DK.at(dk.u) }, t0);
      after = t0 + DK.dur;
    } else {
      BR = null;
      const MG = mergePlan(PB);
      const nm = { t: 0 };
      tl.fromTo(nm, { t: 0 }, { t: flyT + MG.DOCK, duration: flyT + MG.DOCK, ease: 'none', immediateRender: false,
        onUpdate: () => PB.apply(PB.poseAt(nm.t)) }, release);
      const mg = { u: 0 };
      tl.fromTo(mg, { u: 0 }, { u: MG.END, duration: MG.END, ease: 'none', immediateRender: false, onUpdate: () => MG.at(mg.u) }, H);
      after = H + MG.END;
    }

    /* walks down to us, growing as he comes, while the name pulls itself in: short quick steps, as many as
       the distance needs, so no step carries more sideways travel than a foot can take (10 Dec numbers) */
    t = Math.max(t, H + 0.7);
    const toUs = Math.hypot(L.x1 - xK, L.y1 - L.y0) / (ch1 * (s0 + 1) / 2);
    const nF = Math.max(6, Math.min(24, 2 * Math.ceil(Math.max(toUs / 0.2, Math.abs(L.x1 - xK) / L.latStep) / 2)));
    const walkFor = Math.max(after + 1.2 - t, 0) + 2.6;
    t = gait(tl, t, { from: { x: xK, y: L.y0, s: s0 }, to: { x: L.x1, y: L.y1, s: 1 }, n: nF,
      T: 0.24, ramp: 3, fit: Math.min(nF * 0.3, Math.max(nF * 0.16, walkFor)),
      lead: 'l', lean: 0, rock: 3, bob: 0.012, lift: 0.04, shift: 0.02, dip: 0.008, splay: 0 });
    /* stands there a moment as if nothing happened. At rest the puppet is the standing drawing: the
       drawings take over here, nothing to see */
    tl.set(PUP, { on: 0 }, t);

    /* breathes, blinks, says hello and what Rohant does */
    const tI = t;
    t += 0.42;
    t = say(tl, 0, t);
    t = say(tl, 1, t + 1.0);
    t += 0.55;
    const tO = t - 0.14;
    tl.set(CL, { c: 'idle' }, tI).fromTo(CL, { f: 0 }, { f: (tO - tI) * fps('idle'), duration: tO - tI, ease: 'none', immediateRender: false }, tI);

    /* opens his hands, and the two choices come out of them by moving, not growing (decision 33) */
    const tOe = clip('open', tO);
    tl.set(CL, { c: 'openIdle', f: 0 }, tOe)
      .fromTo(work, { autoAlpha: 0, x: L.work.fx * 0.6, y: L.work.fy * 0.6 },
        { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power3.out', immediateRender: false }, t + 0.06)
      .fromTo(about, { autoAlpha: 0, x: L.about.fx * 0.6, y: L.about.fy * 0.6 },
        { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power3.out', immediateRender: false }, t + 0.14);
    tl.set(skip, { autoAlpha: 0 }, t + 0.5);
    if (CAP) window.__t3 = { walkN: pairs * 2, walkIn: w0, push: ant, contact, back: T0, run, release, H, after, centreWalk: tI, open: tO, end: t + 0.64, s0, ch1, start, xK, nF };
    return tl;
  }

  function build() {
    if (M3) return build3d();
    seed = 7;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' }, onUpdate: render, onComplete: done });
    const { ch1, cw1, s0 } = L;
    const cw0 = cw1 * s0;
    const G = nameGeometry();

    resetS();
    gsap.set([stage, topBar], { x: 0, y: 0 });
    FACE.a = side ? 90 : 0; ARMS.v = 0;
    Object.assign(SD, { n: 0, f: 0, nl: 0, fl: 0, push: 0 });
    gsap.set(plush, side ? { x: L.vw + cw0 * 0.8, y: L.y0, scale: s0, autoAlpha: 1 } : { x: L.far.x, y: L.far.y, scale: L.far.s, autoAlpha: 1 });
    gsap.set(shadow, { scale: 1, opacity: 1 });
    gsap.set(nameEl, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, transformOrigin: `0px ${L.pivotY}px` });
    gsap.set(skip, { autoAlpha: 0 });
    gsap.set(guide, { left: L.nameLeft, top: L.baseY - 1, width: L.aRight - L.nameLeft, scaleX: 0, opacity: 0 });
    gsap.set([bubble, work, about], { autoAlpha: 0 });
    gsap.set([logoR, logoC], { opacity: 0, x: 0, y: 0, scale: 1, rotation: 0 });
    gsap.set(letters, { x: 0, y: 0, rotation: 0, scale: 1, skewX: 0, opacity: 1, transformOrigin: '0 0' });
    letters.forEach((el) => { el.style.clipPath = ''; });
    gsap.set(tiltA, { rotation: 19, transformOrigin: '14% 96%' });
    gsap.set(work, { left: L.work.left, top: L.work.top });
    gsap.set(about, { left: L.about.left, top: L.about.top });
    gsap.set(hint, { left: L.hint.left, top: L.hint.top, autoAlpha: 0, y: 3 }); hintOn = false;
    render();

    let t, T0, xP = L.x0;
    if (side) {
      /* 0.0: the name, alone. From the right edge it walks in side on, already the size it will be beside
         the name, along the baseline (chatgpt-008: walking in at that size, not growing out of the
         distance). It stops where its paws, held out, will just reach the tilted a */
      const Lh = (1 - CH.side.hip) * ch1, Lhs = Lh * s0;
      const pawAt = (br) => {
        const save = snapshot(); Object.assign(S, { br, bx: 0, by: 0, talk: 0 });
        const pt = bodyPoint([CH.side.paw[0], (CH.side.paw[1] + CH.side.paw[2]) / 2]);
        restore(save); return pt;
      };
      const aTip = L.aRight + L.fs * 0.065;
      const xA = aTip - s0 * pawAt(-4).x;              // leaning in a little, its paws meet the a's top
      const xE = L.aRight + 1 - s0 * pawAt(-8.5).x;     // and once the a is upright, they rest on its side
      const xS = L.vw + cw0 * 0.8;
      const n = Math.max(4, Math.round((xS - xA) / (2 * Lhs * Math.sin(24 * D2R)) + 0.5));
      const w0 = 0.35;
      t = sideWalk(tl, w0, { from: xS, to: xA, y: L.y0, s: s0, n, T: 0.27, lean: -2.5, lift: 0.1 }).end;
      tl.to(nameEl, { x: L.nameShift, duration: (t - w0) * 0.85, ease: 'power2.inOut' }, w0 + 0.1)
        .to(skip, { autoAlpha: 1, duration: 0.4 }, 1.1);
      /* arrives, settles back on its heels, then paws up and leans in until they meet the a
         (chatgpt-008: arrive, plant, hands on, lean in, then straighten it) */
      tl.to(S, { br: 1.2, duration: 0.3, ease: 'power2.out' }, t);
      t += 0.22;
      tl.to(SD, { push: 1, duration: 0.035, ease: 'none' }, t)
        .to(S, { br: -4, duration: 0.34, ease: 'power2.inOut' }, t + 0.04);
      const contact = t + 0.38;
      // the a pushes back: a moment of effort, the letter gives a little
      tl.to(tiltA, { rotation: 15.5, duration: 0.42, ease: 'sine.inOut' }, contact)
        .to(S, { br: -5.5, duration: 0.42, ease: 'sine.inOut' }, contact);
      // the shove: the feet stay put and the body goes forward over them, legs braced behind
      const shove = contact + 0.44;
      const thB = Math.asin(Math.min(0.6, Math.max(0, xA - xE) / Lhs)) / D2R;
      tl.to(plush, { x: xE, duration: 0.4, ease: 'power2.out' }, shove)
        .to(S, { br: -8.5, by: Lh * (1 - Math.cos(thB * D2R)), duration: 0.4, ease: 'power2.out' }, shove)
        .to(SD, { n: -thB, f: -thB, duration: 0.4, ease: 'power2.out' }, shove)
        .to(tiltA, { rotation: 0, duration: 0.55, ease: 'back.out(1.8)' }, shove + 0.03)
        .fromTo(guide, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.3, ease: 'power3.out', immediateRender: false }, shove + 0.3)
        .to(guide, { opacity: 0, duration: 0.35, ease: 'power1.in' }, shove + 0.95);
      // straightens up, paws down, and brings its feet back under it: the back one, then the front
      const rec = shove + 0.62;
      tl.to(S, { br: 0, by: 0, duration: 0.42, ease: 'power2.inOut' }, rec)
        .to(SD, { push: 0, duration: 0.035, ease: 'none' }, rec + 0.1)
        .to(SD, { keyframes: [{ fl: 0.1 * Lh, f: -thB * 0.35, duration: 0.12 }, { fl: 0, f: 0, duration: 0.13 }], ease: 'sine.inOut' }, rec + 0.04)
        .to(SD, { keyframes: [{ nl: 0.1 * Lh, n: -thB * 0.35, duration: 0.12 }, { nl: 0, n: 0, duration: 0.13 }], ease: 'sine.inOut' }, rec + 0.28);
      /* turns to us, through three-quarter: real views, not a flip */
      const tr = rec + 0.66;
      tl.to(FACE, { a: 0, duration: 0.5, ease: 'sine.inOut' }, tr)
        .to(S, { keyframes: [{ br: -1.5, duration: 0.2 }, { br: 1, duration: 0.25 }, { br: 0, duration: 0.3 }], ease: 'sine.inOut' }, tr);
      /* checks its work */
      if (head) tl.to(S, { hr: -7, duration: 0.3, ease: 'power2.inOut' }, tr + 0.55).to(S, { hr: 0, duration: 0.45, ease: 'power2.inOut' }, tr + 1.05);
      xP = xE;
      T0 = tr + 1.55;
    } else {
    const w0 = 0.9;
    t = gait(tl, w0, { from: L.far, to: { x: L.x0, y: L.y0, s: s0 }, n: L.walkN, T: 0.24,
      lead: 'l', lean: 2, rock: 2.2, bob: 0.014, lift: 0.05, shift: 0.012, dip: 0.008, head: 0.5 });
    tl.to(nameEl, { x: L.nameShift, duration: (t - w0) * 0.9, ease: 'power2.inOut' }, w0 + 0.1)
      .to(skip, { autoAlpha: 1, duration: 0.4 }, 1.1);

    /* it notices the a and looks down at it */
    t += 0.12;
    if (head) tl.to(S, { hr: -10, br: -1.5, duration: 0.4, ease: 'power2.out' }, t);
    else tl.to(S, { br: -4, duration: 0.4, ease: 'power2.out' }, t);

    /* the fix: weight back onto the right foot (anticipation), then the shoulder into the a */
    const ant = t + 0.75;
    tl.to(S, { br: 5, bx: 0.035 * cw1, hr: head ? -4 : 0, duration: 0.22, ease: 'power2.inOut' }, ant)
      .to(S.l, { y: -0.025 * ch1, duration: 0.2, ease: 'power2.out' }, ant + 0.02);
    const push = ant + 0.22;
    const dShoulder = (CH.hip - L.yTip) * ch1;          // how far above the hip the a's top meets it
    const reach = Math.max(0, (L.fs * 0.1) / s0 - dShoulder * Math.sin(9 * D2R));
    tl.to(S, { br: -9, bx: -reach, duration: 0.15, ease: 'power3.in' }, push)
      .to(S.l, { x: -0.08 * cw1, y: 0, duration: 0.15, ease: 'power2.in' }, push);
    const contact = push + 0.13;
    tl.to(tiltA, { rotation: 0, duration: 0.5, ease: 'back.out(2)' }, contact)
      .fromTo(guide, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.3, ease: 'power3.out', immediateRender: false }, contact + 0.2)
      .to(guide, { opacity: 0, duration: 0.35, ease: 'power1.in' }, contact + 0.85);
    // eases off and brings the foot back under it
    tl.to(S, { br: 1.5, bx: 0, duration: 0.36, ease: 'power2.out' }, contact + 0.05)
      .to(S, { br: 0, duration: 0.4, ease: 'sine.inOut' }, contact + 0.41)
      .to(S.l, { keyframes: [{ x: -0.04 * cw1, y: -0.03 * ch1, duration: 0.14 }, { x: 0, y: 0, duration: 0.14 }], ease: 'sine.inOut' }, contact + 0.3);
    /* checks its work */
    if (head) tl.to(S, { hr: -7, duration: 0.3, ease: 'power2.inOut' }, contact + 0.6).to(S, { hr: 0, duration: 0.45, ease: 'power2.inOut' }, contact + 1.1);
    else tl.to(S, { br: -2.5, duration: 0.3, ease: 'power2.inOut' }, contact + 0.85).to(S, { br: 0, duration: 0.4, ease: 'sine.inOut' }, contact + 1.15);

      T0 = contact + 1.6;
    }

    /* the kick: backs away from the name (up the page), sizes up its end, runs down at it, kicks it up */
    let tk = gait(tl, T0, { from: { x: xP, y: L.y0, s: s0 }, to: L.back, n: 3, T: 0.25,
      lead: 'r', lean: 0, rock: 2, bob: 0.012, lift: 0.05, shift: 0.012, dip: 0.012 });
    tl.to(S, { br: 3, hr: head ? -8 : 0, duration: 0.3, ease: 'power2.out' }, tk + 0.05);
    // the kick pose: weight on the right foot, body rocked back, the left leg swung out and up
    const kickPose = (f) => {
      const p = { br: 10 * f, bx: 0.03 * cw1 * f, by: 0, hr: head ? -10 : 0, l: { x: 0, y: 0, r: 0 } };
      if (CH.legRot) {
        const save = snapshot(); Object.assign(S, { br: p.br, bx: p.bx, by: 0, talk: 0 });
        const hb = bodyPoint(CH.hl), h = Pt(CH.hl), c = Pt(CH.cl);
        const v = rotv({ x: c.x - h.x, y: c.y - h.y }, 38 * f);
        p.l = { x: hb.x + v.x - c.x, y: hb.y + v.y - c.y, r: 0 };
        restore(save);
      } else p.l = { x: -0.13 * cw1 * f, y: -0.06 * ch1 * f, r: 24 * f };
      return p;
    };
    const KP = kickPose(1), FT = kickPose(1.3);
    const save = snapshot();
    Object.assign(S, { br: KP.br, bx: KP.bx, by: 0, talk: 0 }); Object.assign(S.l, KP.l); Object.assign(S.r, { x: 0, y: 0, r: 0 });
    const toe = legPoint('l', TOE);
    restore(save);
    const xK = L.aRight - toe.x * s0 + cw0 * 0.05;      // where it has to stand for its toe to meet the end of the name
    const run = tk + 0.5;
    tl.to(S, { br: 0, hr: 0, duration: 0.1, ease: 'sine.out' }, run - 0.1);
    tk = gait(tl, run, { from: L.back, to: { x: xK, y: L.y0, s: s0 }, n: 4, T: 0.16, ease: 'power1.in',
      lead: 'l', lean: 4, rock: 1.6, bob: 0.01, lift: 0.04, shift: 0.008, dip: 0.004 });
    const strike = 0.11;
    tl.to(S, { br: KP.br, bx: KP.bx, hr: KP.hr, duration: strike, ease: 'power2.in' }, tk)
      .to(S.l, { x: KP.l.x, y: KP.l.y, r: KP.l.r, duration: strike, ease: 'power2.in' }, tk);
    const release = tk + strike;
    const relRot = 0, flyT = 0.45, hitRot = -9;
    // follows through, then steps back down before the name lands
    tl.to(S, { br: FT.br, duration: 0.1, ease: 'power2.out' }, release)
      .to(S.l, { x: FT.l.x, y: FT.l.y, r: FT.l.r, duration: 0.1, ease: 'power2.out' }, release)
      .to(S.l, { x: 0, y: 0, r: 0, duration: 0.28, ease: 'power2.in' }, release + 0.12)
      .to(S, { br: -1.5, bx: 0, duration: 0.28, ease: 'power2.inOut' }, release + 0.12);

    /* the flight, the hit, the slap flat, and (merge) the drop and the hang: one physical path */
    const P = planBreak(G, relRot, flyT, hitRot, MERGE !== 'break');
    const H = release + flyT;
    HIT = H;
    let after;                                         // when it is all in the logo
    if (MERGE === 'break') {
      const t0 = H + P.SLAP;
      BR = shatter(P);
      const nm = { t: 0 };
      tl.fromTo(nm, { t: 0 }, { t: flyT + 0.7, duration: flyT + 0.7, ease: 'none', immediateRender: false,
        onUpdate: () => P.apply(P.poseAt(nm.t)) }, release);
      BR.letters.forEach((b) => tl.set(b.el, { opacity: 0 }, H + b.f));
      const db = { t: 0 };
      tl.fromTo(db, { t: 0 }, { t: 2.6, duration: 2.6, ease: 'none', immediateRender: false,
        onUpdate: () => drawDebris(db.t), onReverseComplete: () => drawDebris(-1) }, H);
      const DK = dockPlan(P);
      tl.set([R, C], { opacity: 0 }, t0).set([logoR, logoC], { opacity: 1 }, t0);
      const dk = { u: 0 };
      tl.fromTo(dk, { u: 0 }, { u: DK.dur, duration: DK.dur, ease: 'none', immediateRender: false, onUpdate: () => DK.at(dk.u) }, t0);
      after = t0 + DK.dur;
    } else {
      BR = null;
      const MG = mergePlan(P);
      const nm = { t: 0 };
      tl.fromTo(nm, { t: 0 }, { t: flyT + MG.DOCK, duration: flyT + MG.DOCK, ease: 'none', immediateRender: false,
        onUpdate: () => P.apply(P.poseAt(nm.t)) }, release);
      const mg = { u: 0 };
      tl.fromTo(mg, { u: 0 }, { u: MG.END, duration: MG.END, ease: 'none', immediateRender: false, onUpdate: () => MG.at(mg.u) }, H);
      after = H + MG.END;
    }

    /* it flinches at the bang, then watches the name pull itself in and go to the corner. Where its head
       points lives in `look`, so it can keep watching while it walks */
    const look = { hr: -14 };
    tl.to(S, { br: 2.5, by: 0.006 * ch1, duration: 0.08, ease: 'power3.out' }, H)
      .to(S, { br: 0, by: 0, duration: 0.45, ease: 'sine.inOut' }, H + 0.08);
    if (head) {
      tl.to(S, { hr: -14, duration: 0.5, ease: 'power2.out' }, release + 0.05)
        .to(look, { hr: -18, duration: 0.6, ease: 'sine.inOut' }, after - 0.5)
        .to(look, { hr: -6, duration: 0.35, ease: 'power2.inOut' }, after + 0.15)      // the empty page
        .to(look, { hr: 0, duration: 0.4, ease: 'power2.inOut' }, after + 0.75);
    } else {
      tl.to(S, { br: -3, duration: 0.5, ease: 'power2.inOut' }, H + 0.6)
        .to(S, { br: 0, duration: 0.45, ease: 'power2.inOut' }, after + 0.15);
    }

    /* walks up to us, growing as it comes. It sets off while the name is still pulling itself in,
       watching it as it walks, so the many short steps the centre needs (L.latStep) don't make the intro
       longer: short quick steps, as many as the distance needs, in body heights for the depth and so
       that no step carries more sideways travel than a foot can take without the legs opening */
    t = H + 0.7;
    const toUs = Math.hypot(L.x1 - xK, L.y1 - L.y0) / (ch1 * (s0 + 1) / 2);
    const nF = Math.max(6, Math.min(36, 2 * Math.ceil(Math.max(toUs / 0.17, Math.abs(L.x1 - xK) / L.latStep) / 2)));
    const walkFor = Math.max(after + 1.2 - t, 0) + 4.1;   // ends where it used to: after the dock, a pause, a walk
    t = gait(tl, t, { from: { x: xK, y: L.y0, s: s0 }, to: { x: L.x1, y: L.y1, s: 1 }, n: nF,
      T: 0.2, ramp: 3, fit: Math.min(nF * 0.22, Math.max(nF * 0.15, walkFor)),
      lead: 'l', lean: 2, rock: 2.2, bob: 0.012, lift: 0.05, shift: 0.014, dip: 0.008, head: 0.5, look: head ? look : null });

    /* stands there for a moment as if nothing happened. then hello: rocks foot to foot, a heel comes up, the head tips */
    t += 0.42;
    tl.to(S, { keyframes: [{ br: 2.5, duration: 0.22 }, { br: -1.5, duration: 0.26 }, { br: 2, duration: 0.26 }, { br: 0, duration: 0.3 }], ease: 'sine.inOut' }, t - 0.05)
      .to(S.r, { keyframes: [{ y: -0.03 * ch1, duration: 0.2 }, { y: 0, duration: 0.22 }], ease: 'sine.inOut' }, t + 0.17);
    if (head) tl.to(S, { keyframes: [{ hr: 7, duration: 0.3 }, { hr: 4, duration: 0.5 }, { hr: 0, duration: 0.5 }], ease: 'sine.inOut' }, t);
    t = say(tl, 0, t);
    t = say(tl, 1, t + 1.0);

    /* then opens its hands and holds out the two choices: they come out of its hands by moving, not
       growing (decision 33) */
    t += 0.55;
    if (poseEls) tl.to(ARMS, { v: 2, duration: 0.4, ease: 'power2.inOut' }, t - 0.14);
    tl.to(S, { by: -0.015 * ch1, duration: 0.18, ease: 'power2.out' }, t)
      .to(S, { by: 0, duration: 0.4, ease: 'power2.inOut' }, t + 0.18)
      .fromTo(work, { autoAlpha: 0, x: L.work.fx * 0.6, y: L.work.fy * 0.6 },
        { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power3.out', immediateRender: false }, t + 0.06)
      .fromTo(about, { autoAlpha: 0, x: L.about.fx * 0.6, y: L.about.fy * 0.6 },
        { autoAlpha: 1, x: 0, y: 0, duration: 0.5, ease: 'power3.out', immediateRender: false }, t + 0.14);
    tl.set(skip, { autoAlpha: 0 }, t + 0.5);
    return tl;
  }

  /* ---------------- after the intro: alive, but quiet. A slow sway over its feet; Rakh's head drifts */
  function startIdle() {
    stopIdle();
    if (calmMQ.matches || document.hidden || !stageVisible || CAP) return;
    if (M3) {
      // breathes and blinks, hands open
      const n = M3.clips.openIdle.n;
      gsap.set(CL, { c: 'openIdle' });
      idle.push(gsap.fromTo(CL, { f: 0 }, { f: n, duration: n / (M3.clips.openIdle.fps || M3.fps), ease: 'none', repeat: -1, onUpdate: render }));
      return;
    }
    idle.push(gsap.to(S, { br: 1.1, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: render }));
    if (head) idle.push(gsap.to(S, { hr: -2.5, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0.8, onUpdate: render }));
  }
  function stopIdle() {
    idle.forEach((x) => x.kill()); idle = [];
    if (finished || calmMQ.matches) { S.br = 0; S.hr = 0; S.talk = 0; if (M3) Object.assign(CL, { c: 'openIdle', f: 0 }); render(); }
  }

  function done() {
    finished = true;
    root.classList.remove('intro');
    gsap.set([stage, topBar], { x: 0, y: 0 });
    drawDebris(-1);
    gsap.set(skip, { autoAlpha: 0 });
    S.talk = 0; render();
    try { sessionStorage.setItem('rc-seen', '1'); } catch (e) {}
    startIdle();
    // the label only ever shows on hover (Rohant, 14 Dec: "only on hover on the character"), so phones
    // get none; a tap still dances. ?dance records the label beside his head, then the twirl
    const demo = q.has('dance');
    if (demo) hintCall = gsap.delayedCall(0.4, () => {
      placeHint(null); showHint(true); hintCall = gsap.delayedCall(0.9, () => showHint(false));
    });
    if (demo) gsap.delayedCall(1.4, dance);
  }

  /* ---------------- interactions */
  function lean(dir) {
    if (!finished || calmMQ.matches || !finePointer.matches || M3) return;
    gsap.to(S, { br: dir * 3.2, bx: dir * L.cw1 * 0.02, duration: 0.45, ease: 'power3.out', overwrite: 'auto', onUpdate: render });
  }
  if (finePointer.matches) {
    work.addEventListener('mouseenter', () => lean(-1));
    about.addEventListener('mouseenter', () => lean(1));
    [work, about].forEach((el) => el.addEventListener('mouseleave', () => lean(0)));
  }
  /* "tap to dance": the label on hover or keyboard focus (phones: once, after the intro), and the twirl.
     A spin about the right foot: head and body turn as one piece (chatgpt-006: separately they read as
     two cards flipping), the front narrows to its fur edge, the back comes round (the back view, where
     there is one), and it comes back to face us with a small over-rotation. The follow-through is in
     the head's tilt, the free leg comes up and out, the body leans with the momentum. 120 ms wind-up,
     600 ms turn, 230 ms settle. It turns; nothing squashes, stretches or hops (decision 34). */
  let hintTween = null, hintCall = null, dancing = false, danceTl = null, hintOn = false;
  function showHint(on) {
    if (!finished || calmMQ.matches || dancing) on = false;
    if (on === hintOn) return;
    hintOn = on;
    hintTween?.kill();
    hintTween = gsap.to(hint, { autoAlpha: on ? 1 : 0, y: on ? 0 : 3, duration: on ? 0.18 : 0.12, ease: 'power2.out' });
  }
  // where the label sits: just off the pointer while it is on him; beside his head for keyboard focus
  function placeHint(e) {
    if (!L) return;
    if (e) {
      const sr = stage.getBoundingClientRect();
      gsap.set(hint, { left: Math.min(e.clientX - sr.left + 14, L.vw - hint.offsetWidth - 8), top: e.clientY - sr.top + 18 });
    } else gsap.set(hint, { left: L.hint.left, top: L.hint.top });
  }
  // his outline, read off the front picture once: the label answers his fur, not the box around him
  let fur = null;
  if (!M3) (() => {
    const im = new Image();
    im.src = CH.src + 'base.webp?v=cast-10';
    im.decode().then(() => {
      const w = 96, h = Math.round(w / CH.aspect), c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, w, h);
      fur = { w, h, d: x.getImageData(0, 0, w, h).data };
    }).catch(() => {});
  })();
  function onFur(e) {
    if (M3) {
      // his fur, read off the frame on the canvas
      const r = m3.cv.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * m3.cv.width), y = Math.floor((e.clientY - r.top) / r.height * m3.cv.height);
      if (x < 0 || y < 0 || x >= m3.cv.width || y >= m3.cv.height) return false;
      try { return m3.ctx.getImageData(x, y, 1, 1).data[3] > 120; } catch (err) { return true; }
    }
    const r = rig.getBoundingClientRect();
    const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    if (!fur) return true;
    return fur.d[(Math.floor(v * fur.h) * fur.w + Math.floor(u * fur.w)) * 4 + 3] > 90;
  }
  let hoverCall = null;
  function hover(e) {
    if (!finished || dancing) { hoverCall?.kill(); hoverCall = null; showHint(false); return; }
    if (onFur(e)) {
      placeHint(e);
      poke.style.cursor = 'pointer';
      if (!hintOn && !hoverCall) hoverCall = gsap.delayedCall(0.25, () => { hoverCall = null; showHint(true); });
    } else {
      poke.style.cursor = 'default';
      hoverCall?.kill(); hoverCall = null; showHint(false);
    }
  }
  // the turn at an angle: the view nearest behind the angle is shown whole, and over the last 40% of each
  // 45° the next one comes in over it, so neighbours overlap for a few hundredths of a second at full
  // speed (chatgpt-008: 40–70 ms, softening the jump, not the effect). The front is the live rig
  function spinPose(th) {
    if (views) {
      const a = ((th % 360) + 360) % 360, f = a / 45, i = Math.floor(f) % 8, j = (i + 1) % 8;
      // in profile, facing left, it is the side rig (legs that walk), not the still profile view
      const sideOn = !!side && Math.abs(a - 90) < 0.5;
      if (side) sideEl.style.visibility = sideOn ? 'visible' : 'hidden';
      if (sideOn) {
        gsap.set([turnEl, feet], { autoAlpha: 0 });
        Object.values(views).forEach((v) => { v.style.opacity = 0; v.style.visibility = 'hidden'; });
        return;
      }
      const mix = clamp01((f - Math.floor(f) - 0.6) / 0.4);
      const front = i === 0 || (j === 0 && mix > 0);
      gsap.set([turnEl, feet], { autoAlpha: front ? 1 : 0 });
      TURN.slice(1).forEach((k, n) => {
        const idx = n + 1;
        let o = 0, z = 1;
        if (i === 0) { if (idx === j) { o = mix; z = 2; } }
        else if (j === 0) { if (idx === i) { o = 1 - mix; z = 2; } }
        else if (idx === i) o = 1;
        else if (idx === j) { o = mix; z = 2; }
        views[k].style.opacity = o; views[k].style.visibility = o > 0 ? 'visible' : 'hidden'; views[k].style.zIndex = z;
      });
      return;
    }
    const c = Math.cos(th * D2R), back = c < 0 && !!backBody;
    const sx = Math.max(0.05, Math.abs(c)) * (back || c >= 0 ? 1 : -1);
    gsap.set([turnEl, feet], { scaleX: sx });
    if (backBody) {
      gsap.set([body, head].filter(Boolean), { autoAlpha: back ? 0 : 1 });
      gsap.set([backBody, backHead].filter(Boolean), { autoAlpha: back ? 1 : 0 });
    }
  }
  function stopDance() {
    danceTl?.kill(); danceTl = null; dancing = false;
    hintCall?.kill(); hintCall = null;
    FACE.a = 0;
    if (M3) {
      Object.assign(CL, { c: 'openIdle', f: 0 });
      if (finished) gsap.set([work, about], { autoAlpha: 1, x: 0, y: 0 });   // they step aside in the twirl
    }
    if (L) { if (finished && poseEls) ARMS.v = 2; spinPose(0); render(); }
  }
  function dance() {
    if (!finished || dancing || calmMQ.matches) return;
    dancing = true; showHint(false); stopIdle();
    gsap.killTweensOf([S, S.l, S.r]);
    if (M3) {
      // the twirl, rendered: he turns right round as one solid thing, ears flying out (chatgpt-009)
      const n = M3.clips.twirl.n;
      danceTl = gsap.timeline({ onUpdate: render, onComplete: () => {
        dancing = false; danceTl = null; Object.assign(CL, { c: 'openIdle', f: 0 }); render(); startIdle();
      } });
      const tf = M3.clips.twirl.fps || M3.fps;
      danceTl.set(CL, { c: 'twirl' }, 0).fromTo(CL, { f: 0 }, { f: n - 1 + 0.999, duration: n / tf, ease: 'none' }, 0);
      // the labels rest on his paws, so they step aside while he turns round and land on them again after
      // (chatgpt-011: facing us while he shows his back, they read as floating buttons)
      const D = (n - 1) / tf;
      danceTl.to([work, about], { autoAlpha: 0, y: 8, duration: 0.14, ease: 'power2.in' }, 0)
        .fromTo(work, { x: L.work.fx * 0.6, y: L.work.fy * 0.6 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.4, ease: 'power3.out', immediateRender: false }, D - 0.05)
        .fromTo(about, { x: L.about.fx * 0.6, y: L.about.fy * 0.6 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.4, ease: 'power3.out', immediateRender: false }, D + 0.03);
      return;
    }
    const d = { b: 0 };
    const armsBack = poseEls ? ARMS.v : 0;
    danceTl = gsap.timeline({
      onUpdate: () => { if (!views) spinPose(d.b); render(); },
      onComplete: () => { dancing = false; danceTl = null; FACE.a = 0; resetS(); ARMS.v = armsBack; render(); startIdle(); },
    });
    if (views) {
      // drops its hands, winds up, turns right round through the real views (each holds about a tenth of
      // a second at full speed) with a small over-rotation, and opens its hands again. The body leans
      // into the spin and out of it; nothing squashes or hops
      const t0 = armsBack ? 0.2 : 0;
      if (armsBack) danceTl.to(ARMS, { v: 0, duration: 0.2, ease: 'power2.in' }, 0)
        .to(ARMS, { v: armsBack, duration: 0.34, ease: 'power2.out' }, t0 + 1.2);
      danceTl.set(FACE, { a: 0 }, 0)
        .to(FACE, { keyframes: [{ a: 372, duration: 0.86, ease: 'sine.inOut' }, { a: 360, duration: 0.26, ease: 'power2.out' }] }, t0 + 0.12)
        .to(S, { keyframes: [{ br: -2.5, duration: 0.14 }, { br: 3, duration: 0.4 }, { br: -1.5, duration: 0.46 }, { br: 0, duration: 0.26 }], ease: 'sine.inOut' }, t0);
      if (head) danceTl.to(S, { keyframes: [{ hr: 4, duration: 0.14 }, { hr: 0, duration: 0.3 }, { hr: -5, duration: 0.56 }, { hr: 0, duration: 0.3 }], ease: 'sine.inOut' }, t0);
      return;
    }
    danceTl.to(d, { keyframes: [{ b: 374, duration: 0.6, ease: 'sine.inOut' }, { b: 360, duration: 0.23, ease: 'power2.out' }] }, 0.12)
      .to(S, { keyframes: [{ br: -4, duration: 0.12 }, { br: 5, duration: 0.3 }, { br: -2, duration: 0.28 }, { br: 0, duration: 0.25 }], ease: 'sine.inOut' }, 0)
      .to(S.l, { keyframes: [{ x: -0.06 * L.cw1, y: -0.05 * L.ch1, duration: 0.2, ease: 'power2.out' }, { x: -0.06 * L.cw1, y: -0.05 * L.ch1, duration: 0.28 }, { x: 0, y: 0, duration: 0.24, ease: 'power2.inOut' }] }, 0.12);
    if (head) danceTl.to(S, { keyframes: [{ hr: 6, duration: 0.3 }, { hr: -4, duration: 0.28 }, { hr: 0, duration: 0.25 }], ease: 'sine.inOut' }, 0.17);
  }
  poke.addEventListener('click', (e) => { if (e.detail === 0 || !finePointer.matches || onFur(e)) dance(); });
  if (finePointer.matches) {
    poke.addEventListener('pointermove', hover);
    poke.addEventListener('pointerleave', () => { hoverCall?.kill(); hoverCall = null; showHint(false); });
  }
  poke.addEventListener('focus', () => { if (poke.matches(':focus-visible')) { placeHint(null); showHint(true); } });
  poke.addEventListener('blur', () => showHint(false));

  const skipAll = () => {
    if (!intro || finished) return;
    const transferFocus = document.activeElement === skip;
    if (player) player.progress(1); else intro.progress(1);
    if (transferFocus) work.focus({ preventScroll: true });
  };
  skip.addEventListener('click', skipAll);
  replay.addEventListener('click', () => {
    if (!booted || calmMQ.matches || CAP) return;
    stopDance(); showHint(false);
    earlyInteraction = false; stageVisible = true;
    window.scrollTo({ top: 0, behavior: 'instant' });
    root.classList.add('intro');
    setup(true);
  });
  // Finish the stage without swallowing the visitor's original scroll, tap or key.
  const interact = (event) => {
    if (event?.target === skip && event.type !== 'keydown') return;
    if (!booted) { earlyInteraction = true; root.classList.remove('intro'); }
    else skipAll();
  };
  addEventListener('wheel', interact, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.target === replay) return;
    if (e.target === skip && ['Enter', ' ', 'Escape'].includes(e.key)) {
      e.preventDefault(); skipAll(); return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) interact();
  });
  const settle = () => { gsap.killTweensOf(S); gsap.killTweensOf(S.l); gsap.killTweensOf(S.r); resetS(); render(); };
  const suspend = () => {
    if (!booted || CAP) return;
    if (document.hidden || !stageVisible) {
      player?.pause(); stopIdle(); stopDance(); showHint(false);
      if (finished) settle();
    } else if (!finished && !calmMQ.matches) player?.resume();
    else if (finished) startIdle();
  };
  document.addEventListener('visibilitychange', suspend);
  new IntersectionObserver(([entry]) => {
    stageVisible = entry.isIntersecting; suspend();
  }).observe(stage);
  calmMQ.addEventListener('change', () => {
    poke.disabled = calmMQ.matches;
    if (calmMQ.matches) {
      skipAll(); stopIdle(); stopDance(); showHint(false);
      if (finished) settle();
    } else if (finished) startIdle();
  });

  /* ---------------- boot */
  function setup(play) {
    if (!booted) return;
    stopIdle(); stopDance();
    if (player) player.kill();
    if (intro) intro.kill();
    player = null;
    gsap.set([letters, nameEl, rig, turnEl, feet, plush, work, about, bubble, hint, logo, logoR, logoC, tiltA, shadow, stage, topBar], { clearProps: 'all' });
    gsap.set([...partEls, fshadow.l, fshadow.r].filter(Boolean), { clearProps: 'transform,visibility,opacity' });   // their box lives in the style attribute
    bubble.classList.remove('said');
    letters.forEach((el) => { el.style.clipPath = ''; });
    finished = false;
    L = measure();
    plush.style.setProperty('--cw', L.cw1 + 'px');
    plush.style.setProperty('--ch', L.ch1 + 'px');
    origins();
    if (m3) {
      const k = L.ch1 / M3.anchor.unit;
      Object.assign(m3.cv.style, { left: -M3.anchor.x * k + 'px', top: -M3.anchor.y * k + 'px',
        width: M3.frame.w * k + 'px', height: M3.frame.h * k + 'px' });
      m3.drawn = '';
    }
    sizeDebris();
    intro = build();
    if (play && !calmMQ.matches) { player = makePlayer(intro); player.play(0); } else intro.progress(1);
  }

  let resizeT = 0, lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    if (!booted) return;
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 80 && finished) return;
    lastW = innerWidth; lastH = innerHeight;
    clearTimeout(resizeT);
    resizeT = setTimeout(() => setup(false), 160);
  });

  const ready = Promise.all([
    document.fonts ? document.fonts.load('800 1em "Geist"').catch(() => {}) : 0,
    document.fonts ? document.fonts.load('700 1em "Satoshi"').catch(() => {}) : 0,
    ...(M3
      // recordings wait for every frame; visitors for the walk in and the push (the rest load meanwhile)
      ? [...(FRONT ? [body, legs.l, legs.r] : []), ...Object.entries(m3.imgs).filter(([c]) => CAP || c === 'idle' || c === 'open').flatMap(([, a]) => a)]
      : partEls).map((el) => (el.decode ? el.decode().catch(() => {}) : 0)),
  ]);
  const boot = () => {
    if (root.classList.contains('live')) return;
    // If the pictures failed, retain the readable name and native links.
    if (M3 ? !(m3.imgs.idle.every(imageReady) && (!FRONT || [body, legs.l, legs.r].every(imageReady))) : !partEls.every(imageReady)) {
      root.classList.remove('live', 'intro'); return;
    }
    root.classList.add('live');
    booted = true;
    poke.disabled = calmMQ.matches;
    const play = root.classList.contains('intro') && !earlyInteraction && !calmMQ.matches;
    if (CAP) {
      gsap.ticker.remove(gsap.updateRoot);
      let T = gsap.ticker.time;
      const dt = 1 / 60;
      window.__frame = {
        step(s) { for (let i = 0, n = Math.round(s / dt); i < n; i++) { T += dt; gsap.updateRoot(T); } },
      };
      setup(play);
      window.__frame.hit = HIT;                          // when the name hits the top, for recordings
      window.__frame.L = L;
      window.__frame.end = intro.duration();
      if (T_FREEZE !== null) window.__frame.step(T_FREEZE);
      root.classList.add('frame-ready');
    } else {
      setup(play);
    }
  };
  // recordings wait for every picture; visitors get the settled page if the pictures are late
  Promise.race([ready, new Promise((r) => setTimeout(r, CAP ? 60000 : M3 ? 3500 : 1500))]).then(boot);
  // A slow picture may arrive after the fallback; reveal the settled pose then.
  ready.then(boot);
})();
