// Measures the big name so the 3D floor lines up with the second line's baseline.

export class NameBlock {
  constructor(h1) {
    this.h1 = h1;
    this.lines = [...h1.querySelectorAll('.line')];
    this.letter = h1.querySelector('.ch.fallen');
    this.probe = h1.querySelector('.probe');
    this.ctx = document.createElement('canvas').getContext('2d');
  }

  measure(host) {
    const hr = host.getBoundingClientRect();
    const cs = getComputedStyle(this.h1);
    const fontSize = parseFloat(cs.fontSize);
    this.ctx.font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
    const cap = this.ctx.measureText('H').actualBoundingBoxAscent || fontSize * 0.7;
    const xh = this.ctx.measureText('x').actualBoundingBoxAscent || fontSize * 0.5;

    const baseline = this.probe.getBoundingClientRect().top - hr.top;

    // the letter's untransformed box
    const prev = this.letter.style.transform;
    this.letter.style.transform = 'none';
    const lr = this.letter.getBoundingClientRect();
    this.letter.style.transform = prev;

    const l1 = this.lines[0].getBoundingClientRect();
    const l2 = this.lines[1].getBoundingClientRect();
    const firstCh = this.lines[1].querySelector('.ch').getBoundingClientRect();
    const line1Right = [...this.lines[0].querySelectorAll('.ch')].pop().getBoundingClientRect().right - hr.left;

    return {
      W: hr.width,
      H: hr.height,
      fontSize, cap, xh, baseline,
      letter: {
        left: lr.left - hr.left,
        right: lr.right - hr.left,
        top: lr.top - hr.top,
        width: lr.width,
        originY: baseline - (lr.top - hr.top),
      },
      line1Top: l1.top - hr.top,
      line1Right,
      line2Left: firstCh.left - hr.left,
      line2Right: lr.right - hr.left,
      line2Top: l2.top - hr.top,
    };
  }
}
