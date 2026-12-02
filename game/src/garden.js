// The living garden behind Letterbloom: a canvas scene of sky, hills and a soil
// bed with twelve planting spots. Every word the player plants grows a flower
// here (golden for nature words, orchid for rare letters), petal bursts mark a
// good find, and a bee crosses the bed whenever a combo streak catches fire.

import { rngRange, rngPick } from './random.js';

export const SEASONS = [
  { name: 'Spring', sky: ['#bfe8ff', '#eafbef'], hill: '#9fd67e', soil: '#8a5a33', sun: '#ffd93d' },
  { name: 'Summer', sky: ['#8fd3ff', '#fff6d8'], hill: '#7ec850', soil: '#96633a', sun: '#ffb703' },
  { name: 'Autumn', sky: ['#ffd9a0', '#fff1dc'], hill: '#d9a441', soil: '#7c4f24', sun: '#ff9e4d' },
  { name: 'Winter', sky: ['#cfe4ff', '#f4faff'], hill: '#e8f2e4', soil: '#6e4a2c', sun: '#ffe9a8' },
];

const PETAL_COLORS = ['#ff7bac', '#ff9ecb', '#c39bff', '#ff8c69', '#ffd93d', '#7ec8ff', '#ff6b6b', '#a8e063'];

export class Garden {
  constructor(canvas, rng) {
    this.cv = canvas;
    this.cx = canvas.getContext('2d');
    this.rng = rng;
    this.season = 0;
    this.flowers = []; // {slot, kind, size, color, born, sway}
    this.particles = [];
    this.bee = null; // {t, dur, from, to}
    this.butterflies = [0, 1].map((i) => ({ ph: i * 2.7, hue: i ? '#ff9ecb' : '#7ec8ff' }));
    this.clouds = [0, 1, 2].map((i) => ({ x: 0.12 + i * 0.33, y: 0.06 + (i % 2) * 0.05, s: 0.8 + i * 0.22 }));
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.w = this.cv.width = innerWidth;
    this.h = this.cv.height = innerHeight;
  }

  // Twelve spots in two rows along the bed at the foot of the screen.
  slotPos(slot) {
    const col = slot % 6, row = Math.floor(slot / 6);
    return { x: this.w * (0.09 + col * 0.165), y: this.h - 118 + row * 52 };
  }

  setSeason(i) { this.season = i % SEASONS.length; this.flowers = []; }

  plant(kind, size, now) {
    const slot = this.flowers.length % 12;
    const color = kind === 'golden' ? '#ffd93d' : kind === 'orchid' ? '#b388ff' : rngPick(this.rng, PETAL_COLORS);
    const f = { slot, kind, size, color, born: now, sway: rngRange(this.rng, 0, 6.28) };
    this.flowers.push(f);
    const p = this.slotPos(slot);
    this.burst(p.x, p.y - 40 * size, color, 16);
    return p;
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = rngRange(this.rng, 0, 6.283), sp = rngRange(this.rng, 30, 150);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0, ttl: rngRange(this.rng, 0.7, 1.4), color, r: rngRange(this.rng, 3, 7) });
    }
  }

  beeFly(now) {
    this.bee = { born: now, dur: 2600, y0: this.h - 150, y1: this.h - 205 };
  }

  draw(now, dt) {
    const { cx, w, h } = this;
    const S = SEASONS[this.season];
    const sky = cx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, S.sky[0]); sky.addColorStop(1, S.sky[1]);
    cx.fillStyle = sky; cx.fillRect(0, 0, w, h);

    // Sun with a soft halo, top right.
    const sx = w - 110, sy = 92;
    const halo = cx.createRadialGradient(sx, sy, 8, sx, sy, 120);
    halo.addColorStop(0, 'rgba(255,220,90,.85)'); halo.addColorStop(1, 'rgba(255,220,90,0)');
    cx.fillStyle = halo; cx.beginPath(); cx.arc(sx, sy, 120, 0, 6.283); cx.fill();
    cx.fillStyle = S.sun; cx.beginPath(); cx.arc(sx, sy, 38, 0, 6.283); cx.fill();

    // Drifting clouds.
    cx.fillStyle = 'rgba(255,255,255,.88)';
    for (const c of this.clouds) {
      const cxp = ((c.x + now * 0.000004) % 1.25 - 0.1) * w, cyp = c.y * h;
      for (const [dx, dy, r] of [[0, 0, 30], [26, 4, 22], [-26, 5, 20], [8, -10, 20]]) {
        cx.beginPath(); cx.arc(cxp + dx * c.s, cyp + dy * c.s, r * c.s, 0, 6.283); cx.fill();
      }
    }

    // Rolling hill, then the soil bed.
    cx.fillStyle = S.hill;
    cx.beginPath(); cx.moveTo(0, h - 196);
    cx.bezierCurveTo(w * 0.3, h - 248, w * 0.62, h - 150, w, h - 210);
    cx.lineTo(w, h); cx.lineTo(0, h); cx.closePath(); cx.fill();
    cx.fillStyle = S.soil; cx.fillRect(0, h - 142, w, 142);
    cx.fillStyle = 'rgba(0,0,0,.14)';
    for (let i = 0; i < 26; i++) cx.fillRect((i * 173) % w, h - 130 + (i * 37) % 110, 16, 4);
    if (this.season === 3) { // winter snow cap on the bed
      cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillRect(0, h - 148, w, 9);
    }

    // Sprouts wait in empty spots; flowers grow in with a springy ease.
    const taken = new Set(this.flowers.map((f) => f.slot));
    for (let s = 0; s < 12; s++) {
      if (taken.has(s)) continue;
      const p = this.slotPos(s);
      cx.strokeStyle = '#5d9443'; cx.lineWidth = 3;
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x, p.y - 12); cx.stroke();
      cx.fillStyle = '#7ab05c';
      cx.beginPath(); cx.ellipse(p.x - 6, p.y - 13, 7, 4, -0.6, 0, 6.283); cx.fill();
      cx.beginPath(); cx.ellipse(p.x + 6, p.y - 15, 7, 4, 0.6, 0, 6.283); cx.fill();
    }
    for (const f of this.flowers) this.drawFlower(f, now);

    // Butterflies wander the bed; the bee crosses on combo streaks.
    for (const b of this.butterflies) {
      const t = now * 0.00022 + b.ph;
      const bx = w * (0.5 + 0.36 * Math.sin(t * 1.7)), by = h - 210 + 34 * Math.sin(t * 3.1);
      const flap = Math.abs(Math.sin(now * 0.02 + b.ph)) * 0.9 + 0.2;
      cx.fillStyle = b.hue;
      cx.beginPath(); cx.ellipse(bx - 7 * flap, by, 8, 5, -0.5, 0, 6.283); cx.fill();
      cx.beginPath(); cx.ellipse(bx + 7 * flap, by, 8, 5, 0.5, 0, 6.283); cx.fill();
      cx.fillStyle = '#4a3b2a'; cx.fillRect(bx - 1.5, by - 5, 3, 10);
    }
    if (this.bee) {
      const k = (now - this.bee.born) / this.bee.dur;
      if (k >= 1) this.bee = null;
      else {
        const bx = -40 + (w + 80) * k, by = this.bee.y0 + (this.bee.y1 - this.bee.y0) * k + Math.sin(k * 22) * 9;
        cx.fillStyle = '#ffd93d'; cx.beginPath(); cx.ellipse(bx, by, 11, 8, 0, 0, 6.283); cx.fill();
        cx.fillStyle = '#4a3b2a'; cx.fillRect(bx - 2, by - 7, 4, 14); cx.fillRect(bx + 4, by - 6, 3, 12);
        cx.fillStyle = 'rgba(255,255,255,.8)';
        cx.beginPath(); cx.ellipse(bx - 2, by - 10, 8, 4, -0.5, 0, 6.283); cx.fill();
      }
    }

    // Petal bursts drift down and fade.
    this.particles = this.particles.filter((p) => (p.life += dt) < p.ttl);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.vx *= 0.985;
      cx.globalAlpha = 1 - p.life / p.ttl;
      cx.fillStyle = p.color;
      cx.beginPath(); cx.ellipse(p.x, p.y, p.r, p.r * 0.62, p.life * 3, 0, 6.283); cx.fill();
    }
    cx.globalAlpha = 1;
  }

  drawFlower(f, now) {
    const { cx } = this;
    const p = this.slotPos(f.slot);
    const grow = Math.min(1, (now - f.born) / 650);
    const ease = 1 - Math.pow(1 - grow, 3);
    const stemH = (34 + f.size * 46) * ease;
    const sway = Math.sin(now * 0.0016 + f.sway) * 4 * ease;
    const fx = p.x + sway, fy = p.y - stemH;
    cx.strokeStyle = '#4d7c33'; cx.lineWidth = 4;
    cx.beginPath(); cx.moveTo(p.x, p.y);
    cx.quadraticCurveTo(p.x + sway * 0.4, p.y - stemH * 0.55, fx, fy); cx.stroke();
    cx.fillStyle = '#6fa34e';
    cx.beginPath(); cx.ellipse(p.x - 8, p.y - stemH * 0.42, 9, 4.5, -0.55, 0, 6.283); cx.fill();
    cx.beginPath(); cx.ellipse(p.x + 8, p.y - stemH * 0.6, 9, 4.5, 0.55, 0, 6.283); cx.fill();

    const R = (11 + f.size * 15) * ease;
    const petals = f.kind === 'orchid' ? 5 : 7;
    cx.fillStyle = f.color;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * 6.283 + f.sway;
      cx.beginPath();
      cx.ellipse(fx + Math.cos(a) * R * 0.72, fy + Math.sin(a) * R * 0.72, R * 0.62, R * 0.4, a, 0, 6.283);
      cx.fill();
    }
    cx.fillStyle = f.kind === 'golden' ? '#ff9e00' : '#fff3bf';
    cx.beginPath(); cx.arc(fx, fy, R * 0.42, 0, 6.283); cx.fill();
    cx.fillStyle = 'rgba(122,84,0,.55)';
    for (const [dx, dy] of [[-2, -1], [2, 1], [0, 3]]) {
      cx.beginPath(); cx.arc(fx + dx * R * 0.14, fy + dy * R * 0.14, Math.max(1.4, R * 0.07), 0, 6.283); cx.fill();
    }
    if (f.kind === 'golden') { // a soft sparkle ring marks the treasure flowers
      cx.strokeStyle = 'rgba(255,180,0,.55)'; cx.lineWidth = 2.5;
      cx.beginPath(); cx.arc(fx, fy, R * 1.28 + Math.sin(now * 0.005 + f.sway) * 2, 0, 6.283); cx.stroke();
    }
  }
}
