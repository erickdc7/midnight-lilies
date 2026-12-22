import { SWIRL } from "../config.js";
import { DEPTH, GROUP, SOLID } from "../dot-buffer.js";
import { clamp01, easeOut, pick, rand, TAU } from "../math.js";
import { BLUE, ORANGE, SKY, WHITE } from "../palette.js";

const LAYER = [DEPTH.swirl, GROUP.swirl];

/** Un zarcillo que crece, se curva y termina en espiral. */
class Tendril {
  constructor({ x, y, angle, length, side, turns, code, thick, delay = 0, grow = 1, fancy }) {
    Object.assign(this, { x, y, angle, length, side, turns, code, thick, delay, grow, fancy });
    this.bend = rand(0.15, 0.6);
    this.power = rand(2.1, 2.6);
    this.phase = rand(0, TAU);
    this.noise = Float32Array.from({ length: 512 }, () => Math.random());
    this.branch = null;
    this.seeds = [];
    if (!fancy) return;
    if (length > 90) { // un rizo pequeño hacia el otro lado
      this.branchAt = rand(0.3, 0.5);
      this.branch = new Tendril({
        length: length * rand(0.25, 0.38), side: -side, turns: rand(0.85, 1.1),
        code, thick: thick * 0.4, fancy: false,
      });
    }
    this.seeds = Array.from({ length: Math.floor(length / 32) }, () => ({
      u: rand(0.1, 0.95),
      offset: rand(2.5, 6) * pick([-1, 1]),
      phase: rand(0, TAU),
      code: pick([WHITE, SKY, SKY, BLUE, ORANGE]),
    }));
  }

  draw(buffer, t, grown, dissolve, pitch, fade) {
    if (grown <= 0) return;
    const plot = (x, y, bright, code) =>
      buffer.put(x, y, LAYER[0], code, Math.min(1, bright) * fade, SOLID, LAYER[1]);
    const n = Math.max(8, Math.floor(this.length / (0.45 * pitch)));
    const step = this.length / (n - 1), { side, code } = this;
    const at = (u) => Math.floor(u * (n - 1));
    const branchIndex = this.branch ? at(this.branchAt) : -1;
    const seeds = new Map(this.seeds.map((seed) => [at(seed.u), seed]));
    const tip = at(grown);

    for (let i = 0, x = this.x, y = this.y; i <= tip; i++) {
      const u = i / (n - 1);
      const h = this.angle + side * (this.bend * u + this.turns * TAU * u ** this.power) +
        0.07 * Math.sin(u * 6 + t * 1.3 + this.phase) * (1 - u);
      const nx = Math.sin(h), ny = Math.cos(h);
      const bright = 0.6 + 0.4 * u + (grown < 1 ? 0.7 * Math.exp(-(((u - grown) / 0.025) ** 2)) : 0);

      // Al disolverse se van soltando puntos; la espiral es lo último en irse
      if (dissolve <= 0 || this.noise[i & 511] * 0.75 + 0.25 * u > dissolve) {
        const width = 1 + this.thick * (1 - u) ** 1.2, o = 0.85 * pitch;
        plot(x, y, bright, code);
        if (width > 1.5) plot(x - nx * o, y - ny * o, bright, code);
        if (width > 1.9) plot(x + nx * o, y + ny * o, bright, code);
        if (this.fancy && i % 5 === 2 && u > 0.1 && u < 0.72) {
          plot(x + nx * 2.8 * pitch * side, y + ny * 2.8 * pitch * side, 0.75 * bright, code);
        }
      }
      const seed = seeds.get(i);
      if (seed && u < grown - 0.05 && (dissolve <= 0 || u * 0.5 + 0.5 > dissolve)) {
        plot(x + nx * seed.offset * pitch, y + ny * seed.offset * pitch,
          0.55 + 0.45 * Math.sin(t * 5 + seed.phase), seed.code);
      }
      if (i === branchIndex) {
        Object.assign(this.branch, { x, y, angle: h - side * 0.75 });
        this.branch.draw(buffer, t, clamp01(((grown - u) / (1 - u)) * 1.3), dissolve, pitch, fade);
      }
      if (i === tip && grown < 1) {
        plot(x, y, 1, WHITE);
        buffer.putCross(x, y, LAYER[0], WHITE, fade, LAYER[1], pitch);
      }
      x += Math.cos(h) * step;
      y -= Math.sin(h) * step;
    }
  }
}

/** Un grupo de zarcillos que nace en un punto y acaba disolviéndose. */
export class Swirl {
  constructor({ start, x, y, s, count, length, radius = 0, thick = 1.2, codes = [WHITE, SKY, BLUE],
    fancy = true, spread = TAU, aim = null }) {
    this.start = start;
    const base = aim === null ? rand(0, TAU) : aim - spread / 2;
    this.tendrils = Array.from({ length: count }, (_, i) => {
      const angle = base + (spread * (i + 0.5)) / count + rand(-0.2, 0.2);
      const own = length * s * rand(0.75, 1.15);
      return new Tendril({
        x: x + Math.cos(angle) * radius, y: y - Math.sin(angle) * radius,
        angle, length: own, side: pick([-1, 1]), turns: rand(0.9, 1.25),
        code: codes[i % codes.length], thick, delay: rand(0, 0.2),
        grow: (own / (SWIRL.speed * s)) * rand(0.9, 1.2), fancy,
      });
    });
    this.dissolveAt = start + SWIRL.hold + Math.max(...this.tendrils.map((d) => d.delay + d.grow));
    this.end = this.dissolveAt + SWIRL.fade;
  }

  draw(buffer, t, pitch, fade) {
    const age = t - this.start;
    if (age < 0) return;
    const dissolve = clamp01((t - this.dissolveAt) / SWIRL.fade);
    for (const d of this.tendrils) {
      d.draw(buffer, t, easeOut((age - d.delay) / d.grow), dissolve, pitch, fade);
    }
  }
}
