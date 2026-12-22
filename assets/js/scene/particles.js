import { STARS } from "../config.js";
import { DEPTH, GROUP, SOLID } from "../dot-buffer.js";
import { clamp01, pick, rand, TAU } from "../math.js";
import { BLUE, ORANGE, SKY, WHITE } from "../palette.js";

/** Motas de luz que suben despacio por el fondo. Se guardan en fracciones de pantalla. */
export class Stars {
  constructor() {
    this.list = Array.from({ length: STARS }, () => ({
      x: Math.random(), y: Math.random(), speed: rand(15, 45), phase: rand(0, TAU),
      code: pick([WHITE, BLUE, SKY, ORANGE]), big: Math.random() < 0.35,
    }));
  }

  draw(buffer, t, dt, L, fade) {
    for (const star of this.list) {
      star.y -= (star.speed * L.s * dt) / L.h;
      if (star.y < -0.01) {
        star.y = 1.005;
        star.x = Math.random();
      }
      const twinkle = 0.5 + 0.5 * Math.sin(t * 3 + star.phase);
      const x = star.x * L.w + 10 * L.s * Math.sin(t * 0.8 + star.phase), y = star.y * L.h;
      const bright = twinkle * fade * 0.85;
      buffer.put(x, y, DEPTH.spark, star.code, bright, SOLID, GROUP.spark);
      if (star.big && twinkle > 0.6) {
        buffer.putCross(x, y, DEPTH.spark, star.code, bright * 0.55, GROUP.spark, L.pitch);
      }
    }
  }
}

/** Chispas que saltan al posarse la mariposa, frenan, suben y se apagan. */
export class Burst {
  constructor(x, y, s, count) {
    this.sparks = Array.from({ length: count }, () => {
      const a = rand(0, TAU), v = rand(60, 260) * s;
      return {
        x, y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, life: rand(1, 1.8),
        phase: rand(0, TAU), code: pick([WHITE, SKY, SKY, BLUE, ORANGE]),
      };
    });
  }

  draw(buffer, t, dt, L, fade) {
    const drag = Math.exp(-dt * 2.4);
    for (const p of this.sparks) {
      p.vx *= drag;
      p.vy = p.vy * drag - 14 * L.s * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt / 1.6;
      const bright = clamp01(p.life * 1.4) * (0.6 + 0.4 * Math.sin(t * 9 + p.phase)) * fade;
      buffer.put(p.x, p.y, DEPTH.trail, p.code, bright, SOLID, GROUP.spark);
      if (bright > 0.55) {
        buffer.putCross(p.x, p.y, DEPTH.trail, p.code, bright * 0.55, GROUP.spark, L.pitch);
      }
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
  }
}
