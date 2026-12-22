import { DESIGN_H, LEAF, LILY, STEM, TIME, WIND } from "../config.js";
import { DEPTH, GROUP, SOLID, SURFACE } from "../dot-buffer.js";
import {
  clamp, clamp01, easeOut, lerp, LIGHT, lookRotation, mul, odd, pick, rand, randInt, rotAxisXY,
  rotX, rotZ, smoothstep, Spring, TAU, wind,
} from "../math.js";
import { GREEN, NAVY } from "../palette.js";
import { buildFlower, KIND, randomPetals, STAMEN } from "./flower-shape.js";
import { Leaf } from "./leaf.js";

const BLOOM_STEPS = 90; // formas distintas al abrirse; entre una y otra solo se mece
const RAD = Math.PI / 180;
const MAX_OPEN = { open: 1, half: 0.55, bud: 0 };

// Tabla de x^0.85 para el sombreado: evita miles de Math.pow por cuadro
const GAMMA = Float32Array.from({ length: 1025 }, (_, i) => (i / 800) ** 0.85 * 1.07);

/** Un tallo del ramo con su cabeza: un lirio que se abre o un capullo. */
export class Lily {
  constructor(index, [x, y, kind, facing, tilt], style, back) {
    const dx = x, dy = DESIGN_H + 5 - y;
    this.index = index;
    this.kind = kind;
    this.style = style;
    this.angle = Math.atan2(dx, dy) + rand(-0.01, 0.01);
    this.length = Math.hypot(dx, dy) * rand(0.985, 1.015);
    this.layer = y / 100 + rand(0, 0.2); // las flores bajas van delante
    this.maxOpen = MAX_OPEN[kind];
    const isBud = (this.isBud = kind === "bud");
    this.lean = isBud ? facing * RAD : 0;
    this.faceAz = isBud ? 0 : facing * RAD + rand(-0.05, 0.05);
    this.faceUp = isBud ? 0 : tilt * RAD + rand(-0.04, 0.04);
    this.size = 1 - LILY.depthShrink * back;
    this.dim = 1 - 0.08 * back;
    this.tone = 1 - LILY.depthTone * back;
    this.born = 0;
    this.bloomDelay = TIME.grow; // segundos entre brotar y abrirse
    this.spin = rand(0, TAU);
    this.phase = rand(0, TAU);
    this.speed = rand(0.8, 1.25);
    this.spring = new Spring(STEM.spring * rand(0.85, 1.2), STEM.damping);
    this.petals = randomPetals();
    this.sprigs = [];
    this.sprigAfter = -Infinity;
    this.swirled = false;
    this.top = null; // punta de la flor en pantalla
    this.shape = null;
    this.leaves = this.makeLeaves(x);
  }

  makeLeaves(x) {
    const leaves = [];
    const n = randInt(...LEAF.perStem), first = pick([-1, 1]);
    for (let j = 0; j < n; j++) {
      const sp = n === 1 ? rand(0.45, 0.8) : lerp(0.36, 0.8, j / (n - 1)) + rand(-0.04, 0.04);
      leaves.push(new Leaf(sp, j % 2 ? -first : first));
    }
    const out = Math.abs(x) > 40 ? Math.sign(x) : pick([-1, 1]);
    for (let j = 0; j < LEAF.top; j++) { // hojas largas en abanico bajo la flor
      const leaf = new Leaf(rand(0.8, 0.92), j ? -out : out);
      leaf.length = LEAF.length * rand(1.05, 1.4) * (j ? 0.8 : 1);
      leaf.angle = rand(0.5, 0.9);
      leaf.droop = rand(0.3, 0.8);
      leaf.width = rand(0.1, 0.13);
      leaves.push(leaf);
    }
    return leaves;
  }

  get bloomAt() {
    return this.born + this.bloomDelay;
  }

  /** Dónde estará la cabeza, sin viento. */
  target(L) {
    return [
      L.rootX + Math.sin(this.angle) * this.length * L.s,
      L.rootY - Math.cos(this.angle) * this.length * L.s,
    ];
  }

  /** Segundos tras brotar en que el tallo llega a la fracción sp. */
  reachTime(sp) {
    return TIME.grow * (1 - Math.cbrt(1 - Math.min(sp, 0.999)));
  }

  /** Mueve el tallo: la cabeza cuelga de un muelle y va detrás del viento. */
  update(t, dt, L) {
    this.age = t - this.born;
    if (this.age < 0) return false;
    const { s } = L;
    this.grow = easeOut(this.age / TIME.grow);
    const push = WIND.strength * (this.length / DESIGN_H / 0.6) *
      (0.75 * wind(t - 0.3 * this.angle) + 0.25 * Math.sin(t * this.speed * 1.6 + this.phase));
    const dx = (this.spring.step(push, dt) +
      8 * (1 - this.grow) * Math.sin(this.age * 6 + this.phase)) * s;
    const [hx, hy] = this.target(L);
    this.curve = [
      L.rootX + this.angle * 16 * s, L.rootY,
      L.rootX + (this.angle * 12 + 0.35 * push) * s, L.gatherY,
      hx + dx, hy + Math.abs(dx) * 0.2,
    ];
    return true;
  }

  /** Punto y dirección unitaria del tallo (curva de Bézier) en la fracción u. */
  stemAt(u) {
    const [x0, y0, x1, y1, x2, y2] = this.curve, v = 1 - u;
    const tx = v * (x1 - x0) + u * (x2 - x1), ty = v * (y1 - y0) + u * (y2 - y1);
    const n = Math.sqrt(tx * tx + ty * ty) + 1e-9;
    return {
      x: v * v * x0 + 2 * v * u * x1 + u * u * x2,
      y: v * v * y0 + 2 * v * u * y1 + u * u * y2,
      tx: tx / n,
      ty: ty / n,
    };
  }

  draw(buffer, t, L, fade) {
    this.drawStem(buffer, L, fade);
    const { index, layer, tone } = this;
    const green = DEPTH.green + layer * 0.5;
    this.leaves.forEach((leaf, j) => {
      if (this.grow < leaf.sp) return;
      const unfurl = easeOut((this.age - this.reachTime(leaf.sp)) / 1.3);
      leaf.draw(buffer, this.stemAt(leaf.sp), t, L, unfurl, -this.spring.v * 0.004,
        { depth: green + 1, dim: fade * this.dim, tone, group: GROUP.leaf + index * 8 + j });
    });
    this.sprigs.forEach((sprig, j) => {
      if (this.grow < sprig.sp) return;
      const age = Math.min(this.age - this.reachTime(sprig.sp) - 0.2, t - this.sprigAfter);
      sprig.draw(buffer, this.stemAt(sprig.sp), t, L, age, -this.spring.v * 0.003,
        { depth: green + 3, fade, tone, group: GROUP.sprig + (index * 8 + j) * 10 });
    });
    this.drawHead(buffer, t, L, fade);
  }

  /** Tallo redondo: más fino arriba, iluminado por un lado y con brillo. */
  drawStem(buffer, L, fade) {
    const n = Math.max(2, Math.floor(((this.length * L.s) / (0.75 * L.pitch)) * this.grow));
    const m = Math.max(3, Math.ceil((STEM.width * L.s) / (0.7 * L.pitch)) + 1);
    const depth = DEPTH.green + this.layer * 0.02;
    const profile = Array.from({ length: m }, (_, j) => {
      const o = (2 * j) / (m - 1) - 1, round = Math.sqrt(Math.max(0, 1 - o * o));
      const light = (0.55 + 0.45 * round) * (1 - 0.2 * o) + 0.25 * Math.exp(-(((o + 0.4) / 0.2) ** 2));
      return [o / 2, depth + 0.01 * round, Math.min(1, light) * fade * this.dim];
    });
    for (let i = 0; i < n; i++) {
      const u = (this.grow * i) / (n - 1);
      const p = this.stemAt(u);
      const width = STEM.width * L.s * (1 - 0.5 * u) * (0.8 + 0.2 * this.size);
      for (const [o, z, light] of profile) {
        buffer.put(p.x - p.ty * o * width, p.y + p.tx * o * width, z, GREEN, light, SURFACE,
          GROUP.stem, undefined, this.tone);
      }
    }
  }

  drawHead(buffer, t, L, fade) {
    const { age, phase } = this;
    const budStart = TIME.grow * 0.45;
    if (age < budStart) return;
    const progress = Math.min(clamp01((t - this.bloomAt) / TIME.bloom), this.maxOpen);
    const ratio = this.maxOpen ? progress / this.maxOpen : 0;
    let alpha = clamp01((age - budStart) / 0.6) * fade;
    if (!this.isBud && t < this.bloomAt && age > TIME.grow) {
      alpha *= 0.85 + 0.15 * Math.sin(t * 3.5); // un capullo que espera late suavemente
    }
    const bud = easeOut((age - budStart) / (TIME.grow - budStart + 0.5));
    const opened = smoothstep(ratio * 1.3);

    // El capullo sigue a su tallo; al abrirse gira hacia su sitio y hacia ti
    const tip = this.stemAt(this.grow);
    const stemAngle = Math.atan2(-tip.ty, tip.tx) + this.lean;
    const turn = Math.atan2(Math.sin(this.faceAz - stemAngle), Math.cos(this.faceAz - stemAngle));
    const a = stemAngle + turn * opened + 0.07 * Math.sin(t * 0.83 * this.speed + phase) +
      0.03 * Math.sin(t * 1.9 + 2 * phase) - this.spring.v * 0.005;
    const elev = lerp(0.22, this.faceUp, opened) + 0.07 * Math.sin(t * 0.61 + 2 * phase) +
      this.spring.v * 0.002;
    const dx = Math.cos(elev) * Math.cos(a), dy = Math.cos(elev) * Math.sin(a), dz = Math.sin(elev);

    const grown = this.isBud ? 0.3 + 0.7 * bud : 0.25 + 0.55 * bud + 0.2 * smoothstep(ratio);
    const pop = 1 + 0.06 * Math.sin(Math.PI * clamp01(progress * 1.4));
    const scale = LILY.size * L.s * this.size * grown * pop * (1 + 0.012 * Math.sin(t * 2 + phase));
    this.top = [tip.x + dx * scale * 1.05, tip.y - dy * scale * 1.05];

    const shape = this.flowerShape(progress, scale / L.pitch);
    const spin = this.spin + 0.22 * Math.sin(t * 0.45 + phase) + 0.06 * Math.sin(t * 1.1 + 3 * phase);
    const look = lookRotation(dx, dy, dz, spin);
    const amount = LILY.flutter * smoothstep(progress * 2);
    for (let k = 0; k <= STAMEN; k++) {
      this.drawPart(buffer, shape, k, mul(look, this.partMotion(k, t, amount)), tip, scale, alpha);
    }
  }

  /** Forma de la flor. Solo se recalcula mientras se abre o si cambia de resolución. */
  flowerShape(progress, span) {
    if (progress < this.maxOpen) progress = Math.round(progress * BLOOM_STEPS) / BLOOM_STEPS;
    const nu = clamp(2 * Math.round((span * 0.95) / 2), 12, 70);
    const nv = odd(span * 0.5 * (0.3 + 0.7 * Math.min(1, progress * 1.5)), 7, 29);
    const c = this.shape;
    if (!c || c.progress !== progress || c.nu !== nu || c.nv !== nv) {
      this.shape = buildFlower(progress, this.petals, this.style, this.isBud, nu, nv);
      Object.assign(this.shape, { progress, nu, nv });
    }
    return this.shape;
  }

  /** Cada pétalo se mece por su cuenta, girando como una pieza sobre su base. */
  partMotion(k, t, amount) {
    const { phase, petals } = this;
    if (k === STAMEN) {
      return mul(rotZ(amount * 0.08 * Math.sin(t * 1.3 + 2 * phase)),
        rotX(amount * 0.05 * Math.sin(t * 1.9 + phase)));
    }
    const own = petals.phase[k];
    const bend = amount * (0.065 * Math.sin(t * 1.6 * this.speed + own) + 0.035 * Math.sin(t * 0.7 + phase));
    const swing = amount * 0.04 * Math.sin(t * 1.15 + 2 * own);
    const phi = (k * Math.PI) / 3 + petals.jitter[k];
    return mul(rotZ(swing), rotAxisXY(-Math.sin(phi), Math.cos(phi), bend));
  }

  drawPart(buffer, shape, k, M, tip, scale, alpha) {
    const { P, N, code, shade, kind, part, petalPoints } = shape;
    const [a, b, c, d, e, f, g, h, i] = M;
    // La luz y la vista, llevadas al sistema del pétalo: ahorra girar cada normal
    const lx = a * LIGHT[0] + d * LIGHT[1] + g * LIGHT[2];
    const ly = b * LIGHT[0] + e * LIGHT[1] + h * LIGHT[2];
    const lz = c * LIGHT[0] + f * LIGHT[1] + i * LIGHT[2];
    const dim = alpha * this.dim, near = this.layer * 10;
    const end = k === STAMEN ? shape.n : (k + 1) * petalPoints;
    for (let m = k * petalPoints; m < end; m++) {
      const q = m * 3, x = P[q], y = P[q + 1], z = P[q + 2];
      const nx = N[q], ny = N[q + 1], nz = N[q + 2];
      const isBack = g * nx + h * ny + i * nz < 0;
      let depth = near + g * x + h * y + i * z, color = code[m], solid = SOLID, bright;
      if (kind[m] === KIND.line) bright = shade[m];
      else if (kind[m] === KIND.midrib) {
        bright = 0.8;
        depth += 0.03; // nervios y pecas van sobre el pétalo
      } else if (kind[m] === KIND.freckle && !isBack) {
        bright = 0.95;
        color = NAVY;
        depth += 0.03;
      } else {
        const light = 0.42 + 0.58 * Math.abs(nx * lx + ny * ly + nz * lz);
        bright = GAMMA[Math.min(1024, (light * shade[m] * 800) | 0)];
        if (isBack) bright *= 0.8;
        solid = SURFACE;
      }
      buffer.put(tip.x + (a * x + b * y + c * z) * scale, tip.y - (d * x + e * y + f * z) * scale,
        depth, color, Math.min(1, bright * dim), solid, this.index, part[m], this.tone);
    }
  }
}
