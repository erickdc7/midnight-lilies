import { WIND } from "./config.js";

export const TAU = Math.PI * 2;

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(x) {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
}

export const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;

/** Se pasa un poco de 1 y vuelve: da vida a la apertura de los pétalos. */
export function easeOutBack(x) {
  x = clamp01(x) - 1;
  return 1 + 2.2 * x ** 3 + 1.2 * x ** 2;
}

/** Impar más cercano entre lo y hi: así cada pétalo tiene una fila central. */
export const odd = (x, lo, hi) => clamp(2 * Math.round((x - 1) / 2) + 1, lo, hi);

export const rand = (lo = 0, hi = 1) => lo + Math.random() * (hi - lo);
export const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Generador con semilla (mulberry32), para detalles que no deben cambiar. */
export function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Viento suave e irregular: ondas lentas y alguna ráfaga. */
export function wind(t) {
  t *= WIND.speed;
  const base =
    (Math.sin(t * 0.8) + 0.45 * Math.sin(t * 1.9 + 1.3) + 0.2 * Math.sin(t * 3.7 + 0.4)) / 1.65;
  return base + Math.max(0, Math.sin(t * 0.31 + 1)) ** 6 * 1.2;
}

/** Muelle amortiguado: sigue a su objetivo con retraso y un leve rebote. */
export class Spring {
  constructor(freq, damping) {
    this.x = 0;
    this.v = 0;
    this.k = (TAU * freq) ** 2;
    this.c = 2 * damping * Math.sqrt(this.k);
  }

  step(target, dt) {
    dt = Math.min(dt, 0.05);
    this.v += (this.k * (target - this.x) - this.c * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

// --- Matrices 3 x 3 en una lista de 9 números, por filas ---

export function mul(a, b) {
  const m = new Array(9);
  for (let r = 0; r < 9; r += 3) {
    for (let c = 0; c < 3; c++) {
      m[r + c] = a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6];
    }
  }
  return m;
}

export function rotX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

export function rotY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

export function rotZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

/** Giro de ángulo a alrededor del eje unitario (x, y, 0). */
export function rotAxisXY(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return [c + x * x * k, x * y * k, y * s, x * y * k, c + y * y * k, -x * s, -y * s, x * s, c];
}

/** Lleva el eje +z del modelo a la dirección unitaria (dx, dy, dz) y gira sobre ella. */
export function lookRotation(dx, dy, dz, spin) {
  let xx, xy, xz;
  if (Math.abs(dy) < 0.9) [xx, xy, xz] = [dz, 0, -dx];
  else [xx, xy, xz] = [0, -dz, dy];
  const n = Math.hypot(xx, xy, xz);
  xx /= n; xy /= n; xz /= n;
  const yx = dy * xz - dz * xy, yy = dz * xx - dx * xz, yz = dx * xy - dy * xx;
  const c = Math.cos(spin), s = Math.sin(spin);
  return [
    c * xx + s * yx, -s * xx + c * yx, dx,
    c * xy + s * yy, -s * xy + c * yy, dy,
    c * xz + s * yz, -s * xz + c * yz, dz,
  ];
}

const lightLength = Math.hypot(-0.45, 0.55, 0.7);
export const LIGHT = [-0.45 / lightLength, 0.55 / lightLength, 0.7 / lightLength];

/**
 * Normales de una malla nu x nv (puntos xyz seguidos), por diferencias entre
 * vecinos. Devuelve un Float32Array del mismo tamaño.
 */
export function gridNormals(P, nu, nv, out = new Float32Array(nu * nv * 3), start = 0) {
  for (let i = 0; i < nu; i++) {
    const up = start + Math.max(i - 1, 0) * nv * 3;
    const down = start + Math.min(i + 1, nu - 1) * nv * 3;
    const row = start + i * nv * 3;
    for (let j = 0; j < nv; j++) {
      const c = j * 3, l = row + Math.max(j - 1, 0) * 3, r = row + Math.min(j + 1, nv - 1) * 3;
      const ax = P[down + c] - P[up + c];
      const ay = P[down + c + 1] - P[up + c + 1];
      const az = P[down + c + 2] - P[up + c + 2];
      const bx = P[r] - P[l], by = P[r + 1] - P[l + 1], bz = P[r + 2] - P[l + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const n = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12;
      out[row + c] = nx / n;
      out[row + c + 1] = ny / n;
      out[row + c + 2] = nz / n;
    }
  }
  return out;
}
