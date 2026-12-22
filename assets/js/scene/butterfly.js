import { BUTTERFLY, TIME } from "../config.js";
import { DEPTH, GROUP, SOLID, SURFACE } from "../dot-buffer.js";
import {
  clamp, clamp01, lerp, LIGHT, mul, pick, rand, rotX, rotY, rotZ, seededRandom, smoothstep, TAU,
} from "../math.js";
import { BLUE, NAVY, SKY, WHITE } from "../palette.js";

// Zonas del dibujo: [código, tipo, brillo]
const INK = [NAVY, SOLID, 0.5];
const WING = [BLUE, SURFACE, 1];
const PALE = [SKY, SURFACE, 1];
const SPOT = [WHITE, SOLID, 1];
const LINE = [SKY, SOLID, 0.75];

// Contorno de las alas: [ángulo, radio]
const FORE = [[-0.24, 0.96], [-0.16, 1.02], [-0.05, 1], [0.15, 0.9], [0.35, 0.78],
  [0.55, 0.66], [0.75, 0.56], [0.9, 0.42], [1, 0.25], [1.05, 0.1]];
const HIND = [[0.45, 0.3], [0.62, 0.52], [0.85, 0.64], [1.15, 0.69], [1.45, 0.67],
  [1.75, 0.58], [1.98, 0.44], [2.15, 0.25], [2.22, 0.1]];

function radiusAt(outline, phi) {
  let i = 1;
  while (i < outline.length - 1 && phi > outline[i][0]) i++;
  const [p0, r0] = outline[i - 1], [p1, r1] = outline[i];
  return lerp(r0, r1, clamp01((phi - p0) / (p1 - p0)));
}

/** Puntos de un ala en su plano: a (hacia la cola), b (hacia fuera), zona y sombra. */
function makeWing(outline, veins, isFore) {
  const start = outline[0][0], end = outline.at(-1)[0];
  const points = [];
  for (let i = 0; i < 54; i++) {
    const phi = lerp(start, end, i / 53), R = radiusAt(outline, phi);
    for (let j = 0; j < 28; j++) {
      const rho = lerp(0.03, 1, j / 27), r = R * rho;
      const nearVein = rho > 0.15 && veins.some((v) => Math.abs(phi - v) * r < 0.016 + 0.014 * rho);
      const edge = (end - phi) * r < 0.035 || rho > 0.87 || rho < 0.1 ||
        (isFore && ((phi - start) * r < 0.045 || (phi < 0.22 && rho > 0.72)));
      const dotted = [[0.895, 0], [0.945, 0.5]].some(([row, off]) => {
        const k = (phi * R) / 0.1 + off;
        return Math.abs(k - Math.floor(k) - 0.5) < 0.2 && Math.abs(rho - row) * R < 0.018;
      });
      const apexSpot = isFore && [[-0.1, 0.81], [0.02, 0.8], [0.13, 0.79]]
        .some(([p, q]) => Math.hypot((phi - p) * r, (rho - q) * R) < 0.038);
      const zone = apexSpot ? PALE : dotted ? SPOT : nearVein || edge ? INK : rho < 0.6 ? PALE : WING;
      points.push({
        a: r * Math.sin(phi), b: r * Math.cos(phi), zone,
        flex: BUTTERFLY.flex * Math.abs(r * Math.cos(phi)) ** 1.4 + (isFore ? 0 : 0.03),
        shade: 0.75 + 0.25 * Math.sin(Math.PI * rho) - 0.15 * rho ** 3,
      });
    }
  }
  return points;
}

const WINGS = [
  { points: makeWing(HIND, [0.95, 1.45], false), root: 0.06, lift: 0 },
  { points: makeWing(FORE, [0.12, 0.48], true), root: -0.02, lift: 0.02 },
];

/** Cuerpo: listas de [x, y, z, zona] para tórax y patas, abdomen y antenas. */
function makeBody() {
  const body = { thorax: [], abdomen: [], antennae: [] };
  const rings = (list, x0, x1, n, y, radius) => {
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), r = radius(f);
      for (let q = 0; q < 16; q++) {
        const a = (q / 16) * TAU;
        list.push([lerp(x0, x1, f), y + r * Math.cos(a), r * Math.sin(a), INK]);
      }
    }
  };
  const oval = (size) => (f) => size * Math.sin(Math.PI * (0.1 + 0.8 * f));
  rings(body.abdomen, 0.07, 0.62, 30, -0.03, (f) => 0.055 * Math.sqrt(1 - f * f) + 0.012);
  rings(body.thorax, -0.12, 0.09, 12, 0, oval(0.075));
  rings(body.thorax, -0.21, -0.12, 6, 0.01, oval(0.05));
  const random = seededRandom(7);
  for (let i = 0; i < 10; i++) {
    const a = random() * TAU;
    body.thorax.push([-0.2 + 0.26 * random(), 0.07 * Math.cos(a), 0.07 * Math.sin(a), SPOT]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 40; i++) {
      const u = i / 39;
      body.antennae.push([-0.22 - 0.48 * u, 0.03 + 0.3 * u - 0.08 * u * u, side * (0.02 + 0.05 * u), LINE]);
    }
    for (const [x, y] of [[0, 0], [-0.012, 0], [0, 0.012], [-0.012, 0.012]]) {
      body.antennae.push([-0.7 + x, 0.25 + y, side * 0.07, LINE]);
    }
    for (const leg of [-0.1, -0.03, 0.04]) {
      for (let i = 0; i < 14; i++) {
        const u = i / 13;
        body.thorax.push([leg - 0.06 * u + 0.03 * u * u, -0.06 - 0.16 * u, side * 0.03, LINE]);
      }
    }
  }
  return body;
}

const BODY = makeBody();

function catmull(p0, p1, p2, p3, f) {
  return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f +
    (3 * p1 - p0 - 3 * p2 + p3) * f ** 3);
}

/** Entra por la derecha, se posa en el primer capullo, pasea y se marcha. */
export class Butterfly {
  constructor(landAt) {
    this.landAt = landAt;
    this.leaveAt = Infinity;
    this.trail = [];
    this.flap = 0;
    this.theta = 0.6; // ángulo de las alas desde la vertical
    this.omega = 0;
    this.heading = 0; // 0 = mira a la izquierda, PI = a la derecha
    this.turnRate = 0;
    this.pitch = BUTTERFLY.tilt;
    this.abdomen = 0;
    this.antenna = 0;
    this.seed = rand(0, 10);
    this.waypoints = Array.from({ length: 24 }, () => [rand(-1, 1), rand(-1, 0.25)]);
    this.position = null;
  }

  /** Deriva irregular para que el vuelo no parezca ir sobre raíles. */
  wobble(t) {
    const s = this.seed;
    return [
      (Math.sin(t * 1.7 + s) + 0.5 * Math.sin(t * 3.1 + 2 * s)) / 1.5,
      (Math.sin(t * 2.3 + 3 * s) + 0.6 * Math.sin(t * 4.3 + s)) / 1.5,
    ];
  }

  pathAt(t, L, perch, center) {
    const [wx, wy] = this.wobble(t);
    if (t < this.landAt) {
      const s = clamp01((t - BUTTERFLY.delay) / (this.landAt - BUTTERFLY.delay));
      const e = smoothstep(s), v = 1 - e, amp = (1 - s) ** 1.3 * L.s;
      const b0 = v ** 3, b1 = 3 * v * v * e, b2 = 3 * v * e * e, b3 = e ** 3;
      return {
        mode: "approach", s,
        x: b0 * (L.w + 80 * L.s) + b1 * L.w * 0.72 + b2 * (perch[0] + 230 * L.s) + b3 * perch[0] +
          (17 * Math.cos(s * Math.PI * 3) + 14 * wx) * amp,
        y: b0 * L.h * 0.2 + b1 * L.h * 0.02 + b2 * (perch[1] - 170 * L.s) + b3 * perch[1] +
          (34 * Math.sin(s * Math.PI * 4) + 14 * wy) * amp,
      };
    }
    const tt = t - this.landAt - BUTTERFLY.rest;
    if (tt < 0) return { mode: "rest", s: tt + BUTTERFLY.rest, x: perch[0], y: perch[1] };

    const w = Math.max(0, tt / 2.8 + 0.12 * Math.sin(tt * 0.9));
    const i = Math.min(Math.floor(w), this.waypoints.length - 2), f = w - Math.floor(w);
    const stop = (n) => {
      if (n === 0) return [perch[0], perch[1] + 70 * L.s];
      if (n === 1) return perch;
      const [px, py] = this.waypoints[n - 2];
      return [
        clamp(center[0] + px * 420 * L.s, 0.08 * L.w, 0.92 * L.w),
        clamp(center[1] + (py * 200 - 40) * L.s, 0.08 * L.h, 0.7 * L.h),
      ];
    };
    const [a, b, c, d] = [stop(i), stop(i + 1), stop(i + 2), stop(i + 3)];
    const drift = 12 * L.s * smoothstep(tt / 0.6);
    let x = catmull(a[0], b[0], c[0], d[0], f) + wx * drift;
    let y = catmull(a[1], b[1], c[1], d[1], f) + wy * drift;
    if (t > this.leaveAt) {
      const k = smoothstep((t - this.leaveAt) / 2.5) ** 1.4;
      x = lerp(x, -120 * L.s, k);
      y = lerp(y, -100 * L.s, k);
    }
    return { mode: "wander", s: tt, x, y };
  }

  update(t, dt, L, perch, center) {
    this.position = null;
    if (t < BUTTERFLY.delay) return;
    dt = Math.max(dt, 1e-3);
    const { x, y, s, mode } = this.pathAt(t, L, perch, center);
    const before = this.pathAt(t - 0.05, L, perch, center);
    const vx = (x - before.x) / 0.05, vy = (y - before.y) / 0.05;
    const oldTheta = this.theta;
    const ease = (rate) => 1 - Math.exp(-dt * rate);
    const resting = mode === "rest";
    let bob = 0;

    if (resting) { // posada: abre y cierra las alas despacio, como si respirara
      const target = 0.1 + 0.55 * (0.5 - 0.5 * Math.cos(TAU * 0.42 * s)) ** 1.5;
      this.theta = lerp(this.theta, target, ease(7));
      this.pitch = lerp(this.pitch, 0.32 + 0.03 * Math.sin(t * 1.3), ease(4));
      this.flap += dt * 2;
    } else {
      const near = mode === "approach" ? clamp01((s - 0.8) / 0.2) : 0;
      const take = mode === "wander" ? clamp01(s / 0.5) : 1;
      const glide = smoothstep((Math.sin(t * 0.9 + this.seed) - 0.6) / 0.3) * (1 - near) * take;
      const freq = BUTTERFLY.flap * (1 + 0.12 * Math.sin(t * 0.7 + this.seed)) *
        (1.4 - 0.4 * take) * (1 - 0.4 * near);
      this.flap += TAU * freq * dt * (1 - 0.8 * glide);
      const wave = 0.5 + 0.5 * Math.cos(this.flap + 0.4 * Math.sin(this.flap));
      let target = lerp(lerp(1.4, 0.13, wave), 0.34 + 0.06 * Math.sin(t * 2), glide);
      target = lerp(target, 0.13, near ** 2);
      this.theta = lerp(this.theta, target, ease(30));
      const climb = clamp(-vy / (450 * L.s), -0.4, 0.4);
      const beat = 0.07 * Math.sin(this.flap - 1.2) * (1 - glide);
      this.pitch = lerp(this.pitch, BUTTERFLY.tilt + 0.45 * climb + beat, ease(6));
      bob = -Math.sin(this.flap) * 7 * L.s * (1 - glide) * (1 - near);

      const goal = vx < -25 * L.s ? 0 : vx > 25 * L.s ? Math.PI : this.heading;
      const heading = lerp(this.heading, goal, ease(3));
      this.turnRate = lerp(this.turnRate, (heading - this.heading) / dt, 0.2);
      this.heading = heading;
    }

    this.omega = lerp(this.omega, (this.theta - oldTheta) / dt, 0.5);
    this.abdomen = lerp(this.abdomen,
      resting ? 0.04 * Math.sin(t * 1.6) : 0.12 * Math.sin(this.flap + 2), ease(10));
    this.antenna = lerp(this.antenna,
      0.08 * Math.sin(t * 2.1 + this.seed) - vy / (3000 * L.s), ease(5));
    this.position = [x, y + bob];
    this.updateTrail(dt, L, !resting);
  }

  updateTrail(dt, L, flying) {
    if (flying && Math.random() < dt * 24) {
      this.trail.push({
        x: this.position[0] + rand(-6, 6) * L.s,
        y: this.position[1] + rand(-4, 10) * L.s,
        life: 1,
        code: pick([SKY, BLUE, WHITE]),
      });
    }
    for (const p of this.trail) {
      p.y += 12 * L.s * dt;
      p.life -= dt * 0.9;
    }
    this.trail = this.trail.filter((p) => p.life > 0);
  }

  draw(buffer, t, L, fade) {
    for (const { x, y, life, code } of this.trail) {
      buffer.put(x, y, DEPTH.trail, code, life * fade, SOLID, GROUP.spark);
      if (life > 0.6) buffer.putCross(x, y, DEPTH.trail, code, life * fade * 0.6, GROUP.spark, L.pitch);
    }
    if (!this.position) return;

    const yaw = this.heading + BUTTERFLY.view * Math.cos(this.heading);
    const view = mul(mul(rotY(yaw), rotX(-0.18)), rotZ(-this.pitch));
    const [a, b, c, d, e, f, g, h, i] = view;
    const [ox, oy] = this.position, size = BUTTERFLY.size * L.s;
    const plot = (x, y, z, zone, shade, part) => {
      const bright = zone[1] === SURFACE ? Math.min(1, shade * 1.12) : zone[2];
      buffer.put(ox + (a * x + b * y + c * z) * size, oy - (d * x + e * y + f * z) * size,
        DEPTH.fly + g * x + h * y + i * z, zone[0], bright * fade, zone[1], GROUP.fly, part);
    };
    const drawPart = (points, angle, px, py) => {
      const ca = Math.cos(angle), sa = Math.sin(angle);
      for (const [x, y, z, zone] of points) {
        plot(px + (x - px) * ca - (y - py) * sa, py + (x - px) * sa + (y - py) * ca, z, zone, 0.75, 6);
      }
    };
    drawPart(BODY.thorax, 0, 0, 0);
    drawPart(BODY.abdomen, -this.abdomen, 0.07, -0.03);
    drawPart(BODY.antennae, this.antenna, -0.21, 0.03);

    const bank = clamp(0.12 * this.turnRate, -0.35, 0.35) + 0.06 * Math.sin(t * 1.7 + this.seed);
    let id = 0;
    for (const side of [1, -1]) {
      for (const { points, root, lift } of WINGS) {
        for (const p of points) { // la punta del ala va detrás del aleteo: se dobla
          const th = clamp(this.theta + side * bank - this.omega * p.flex, -0.1, 1.9);
          const st = Math.sin(th), ct = Math.cos(th), out = p.b + 0.035;
          const light = Math.abs(-st * LIGHT[1] + ct * LIGHT[2]);
          plot(root + p.a, 0.03 + out * ct - lift * side * st, side * (out * st + lift * ct),
            p.zone, p.shade * (0.6 + 0.4 * light), id);
        }
        id++;
      }
    }
  }
}
