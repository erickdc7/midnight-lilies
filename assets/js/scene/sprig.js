import { SPRIG } from "../config.js";
import { SOLID, SURFACE } from "../dot-buffer.js";
import { clamp01, easeOut, easeOutBack, rand, randInt, TAU } from "../math.js";
import { BLUE, GREEN, ORANGE, SKY, WHITE } from "../palette.js";

// Florecita de cinco pétalos: puntos [x, y, zona, sombra]; zona 0 pétalo, 1 aro, 2 centro
const FLORET = [];
for (let i = 0; i < 24; i++) {
  const th = (i / 24) * TAU;
  const lobe = 0.28 + 0.72 * Math.abs(Math.cos(2.5 * th)) ** 0.8;
  for (let q = 0; q < 6; q++) {
    const r = q / 5;
    if (r > lobe) continue;
    const zone = r < 0.2 ? 2 : r < 0.4 ? 1 : 0;
    FLORET.push([Math.cos(th) * r, Math.sin(th) * r, zone, zone ? 1 : 1 - 0.35 * (r / lobe) ** 4]);
  }
}

/** Ramita lateral con florecitas que rellena los huecos entre lirios. */
export class Sprig {
  constructor(sp, side, blue) {
    this.sp = sp;
    this.side = side;
    this.length = rand(85, 135);
    this.angle = rand(0.5, 1);
    this.curl = rand(0.2, 0.6);
    this.phase = rand(0, TAU);
    this.codes = blue ? [BLUE, WHITE, ORANGE] : [WHITE, SKY, ORANGE];
    this.florets = [{ u: 1, side: 0, stalk: 0, size: 1.05, spin: rand(0, TAU), delay: 0.9 }];
    for (let j = randInt(3, 5); j > 0; j--) {
      this.florets.push({
        u: rand(0.4, 0.9), side: j % 2 ? 1 : -1, stalk: rand(14, 26),
        size: rand(0.7, 0.95), spin: rand(0, TAU), delay: rand(0.2, 1.3),
      });
    }
    this.openAge = 1.6 + Math.max(...this.florets.map((f) => f.delay));
    this.cache = null;
  }

  draw(buffer, base, t, L, age, lag, look) {
    if (age <= 0) return;
    const heading = Math.atan2(-base.ty, base.tx);
    let shape = this.cache;
    if (!shape || shape.s !== L.s || shape.pitch !== L.pitch) {
      shape = this.build(heading, L, Math.min(age, this.openAge));
      this.cache = age >= this.openAge ? shape : null;
    }
    const a = heading - shape.heading +
      0.6 * (0.12 * Math.sin(t * 1.3 + this.phase) + 0.04 * Math.sin(t * 2.6 + 2 * this.phase) + lag);
    const ca = Math.cos(a), sa = Math.sin(a); // la y de pantalla baja: gira al revés
    const { stalk, flowers } = shape;
    for (let i = 0; i < stalk.length; i += 2) {
      const x = stalk[i], y = stalk[i + 1];
      buffer.put(base.x + x * ca + y * sa, base.y - x * sa + y * ca, look.depth - 0.5, GREEN,
        0.8 * look.fade, SOLID, look.group + 9, undefined, look.tone);
    }
    for (let i = 0; i < flowers.length; i += 5) {
      const x = flowers[i], y = flowers[i + 1], k = flowers[i + 2];
      buffer.put(base.x + x * ca + y * sa, base.y - x * sa + y * ca, look.depth + 0.01 * k,
        flowers[i + 3], flowers[i + 4] * look.fade * 0.95, SURFACE, look.group + k,
        undefined, look.tone * 0.92);
    }
  }

  /** La ramita en reposo, relativa a su base (en coordenadas de pantalla). */
  build(heading, L, age) {
    const grow = easeOut(age);
    const length = this.length * L.s * grow;
    const gap = 0.75 * L.pitch;
    const n = Math.max(3, Math.floor(length / gap));
    const stalk = [], flowers = [], path = [];
    for (let i = 0, x = 0, y = 0; i < n; i++) {
      const h = heading - this.side * (this.angle - (this.curl * i) / (n - 1));
      path.push([x, y, h]);
      stalk.push(x, y);
      x += (Math.cos(h) * length) / (n - 1);
      y -= (Math.sin(h) * length) / (n - 1);
    }
    this.florets.forEach((f, k) => {
      if (f.u > grow) return;
      let [x, y, h] = path[Math.floor(f.u * (n - 1))];
      if (f.stalk > 0) {
        h += f.side * 0.9;
        const reach = f.stalk * L.s, steps = Math.max(2, Math.ceil(reach / gap));
        for (let q = 1; q <= steps; q++) {
          stalk.push(x + (Math.cos(h) * reach * q) / steps, y - (Math.sin(h) * reach * q) / steps);
        }
        x += Math.cos(h) * reach;
        y -= Math.sin(h) * reach;
      }
      const raw = clamp01((age - 0.6 - f.delay) / 0.9);
      const open = easeOutBack(raw);
      const r = SPRIG.size * L.s * f.size * (0.3 + 0.7 * open);
      const c = Math.cos(f.spin), s = Math.sin(f.spin), squash = 0.75 + 0.25 * s;
      for (const [fx, fy, zone, shade] of FLORET) {
        flowers.push(x + (fx * c - fy * s) * r, y + (fx * s + fy * c) * r * squash, k,
          this.codes[open < 0.15 ? 1 : zone], shade);
      }
    });
    return { stalk, flowers, heading, s: L.s, pitch: L.pitch };
  }
}
