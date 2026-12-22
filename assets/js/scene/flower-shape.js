// Geometría 3D de un lirio: seis pétalos sobre el eje +z, desde capullo cerrado
// hasta estrella abierta, con estambres y pistilo.
import {
  clamp, clamp01, easeOutBack, gridNormals, rand, seededRandom, smoothstep, TAU,
} from "../math.js";
import { BLUE_0, GREEN, MIX_FULL, mixCode, ORANGE, SKY, WHITE } from "../palette.js";

export const KIND = { surface: 0, line: 1, freckle: 2, midrib: 3 };
export const STAMEN = 6; // "pétalo" número 6: estambres y pistilo

/** Malla de un pétalo a una resolución, con su dibujo fijo. */
class PetalGrid {
  constructor(nu, nv) {
    const n = nu * nv;
    this.nu = nu;
    this.nv = nv;
    this.U = Float32Array.from({ length: nu }, (_, i) => i / (nu - 1));
    this.V = Float32Array.from({ length: nv }, (_, j) => (2 * j) / (nv - 1) - 1);
    this.bulge = this.U.map((u) => 0.105 * Math.max(0, Math.sin(Math.PI * u ** 1.7)) ** 0.8);
    // Base estrecha, más ancho bajo la mitad y punta larga (forma de lanza)
    this.openWidth = this.U.map((u) => {
      const rise = 0.24 + 0.76 * Math.sin((clamp01(u / 0.4) * Math.PI) / 2) ** 0.8;
      return rise * (1 - clamp01((u - 0.4) / 0.6) ** 1.7) ** 0.85 + 0.012;
    });
    this.theta = this.U.map(
      (u) => 0.3 + smoothstep((u - 0.02) / 0.4) + 0.42 * clamp01((u - 0.58) / 0.42) ** 1.6,
    );
    this.shade = new Float32Array(n);
    this.midrib = new Uint8Array(n);
    this.freckle = new Uint8Array(n);
    this.budGreen = new Int8Array(n).fill(-1);
    this.mix = {
      blue: [new Float32Array(n), new Float32Array(n)],
      white: [new Float32Array(n), new Float32Array(n)],
    };
    this.paint();
  }

  paint() {
    const { nu, nv, U, V, mix } = this;
    const du = 1 / (nu - 1), dv = 2 / (nv - 1);
    const random = seededRandom(11);
    const freckles = Array.from({ length: 22 }, () => [0.12 + 0.38 * random(), 1.4 * random() - 0.7]);
    const ru = Math.max(0.026, 0.9 * du), rv = Math.max(0.08, 0.9 * dv);
    for (let i = 0, m = 0; i < nu; i++) {
      const u = U[i];
      for (let j = 0; j < nv; j++, m++) {
        const v = V[j], av = Math.abs(v);
        // Cuánto azul tiene cada punto: [capullo, abierto]
        const vein = Math.exp(-((v / 0.16) ** 2)) * clamp01(1 - u / 0.8) * 0.35;
        mix.blue[0][m] = clamp(0.95 - 0.5 * u, 0.3, 1);
        mix.blue[1][m] = clamp(1.15 - 0.95 * u ** 1.1, 0.12, 1);
        mix.white[0][m] = clamp01(0.65 * (1 - u) ** 1.4 + 0.05 + vein);
        mix.white[1][m] = clamp01(clamp01(1 - u / 0.4) ** 1.3 * 0.85 + vein);
        // Garganta suave, venas paralelas, surco central, borde oscuro y satinado
        let shade = 0.66 + 0.34 * clamp01(u / 0.28);
        shade *= 1 - 0.34 * (0.5 + 0.5 * Math.cos(v * Math.PI * 5)) ** 3 * clamp01(u / 0.15) * (1 - 0.7 * u);
        shade *= 1 - 0.55 * Math.exp(-((v / 0.08) ** 2)) * clamp01((u - 0.04) / 0.1) * (1 - 0.6 * u);
        shade *= 1 - 0.3 * clamp01((av - 0.84) / 0.16);
        shade *= 1 + 0.1 * Math.exp(-(((u - 0.55) / 0.2) ** 2));
        this.shade[m] = shade;
        this.midrib[m] = av < 0.55 * dv + 1e-6 && u > 0.06 && u < 0.82 ? 1 : 0;
        this.freckle[m] = !this.midrib[m] && av > 0.18 &&
          freckles.some(([fu, fv]) => ((u - fu) / ru) ** 2 + ((v - fv) / rv) ** 2 < 1) ? 1 : 0;
        if (u < 0.5) this.budGreen[m] = u < 0.3 ? GREEN : mixCode("green", 2);
      }
    }
  }
}

const grids = new Map();

function petalGrid(nu, nv) {
  const key = nu * 100 + nv;
  if (!grids.has(key)) grids.set(key, new PetalGrid(nu, nv));
  return grids.get(key);
}

/** Pequeñas diferencias entre pétalos: no hay dos lirios iguales. */
export function randomPetals() {
  const six = (lo, hi) => Array.from({ length: 6 }, () => rand(lo, hi));
  return {
    phase: six(0, TAU),
    delay: six(0, 0.08),
    jitter: six(-0.05, 0.05),
    twist: six(-0.25, 0.25),
    length: six(0.96, 1.04),
    ruffle: rand(0, TAU),
  };
}

/**
 * Construye un lirio. progress: 0 = capullo, 1 = abierto.
 * Devuelve listas paralelas: posición P, normal N, código, sombra, tipo y pétalo.
 */
export function buildFlower(progress, petals, style, isBud, nu, nv) {
  const grid = petalGrid(nu, nv);
  const size = nu * nv;
  const extra = stamenPoints(progress, nu);
  const n = 6 * size + extra.length;
  const shape = {
    n,
    petalPoints: size,
    P: new Float32Array(n * 3),
    N: new Float32Array(n * 3),
    code: new Uint8Array(n),
    shade: new Float32Array(n),
    kind: new Uint8Array(n),
    part: new Uint8Array(n),
  };
  const opening = petals.delay.map((d, k) => easeOutBack((progress - 0.16 * (k % 2) - d) / 0.76));
  const separate = Math.max(...opening) > 0.2; // un capullo cerrado es una sola pieza
  for (let k = 0; k < 6; k++) {
    addPetal(shape, k, opening[k], grid, petals, style, isBud, separate);
  }
  extra.forEach(([x, y, z, code, shade], e) => {
    const m = 6 * size + e;
    shape.P.set([x, y, z], m * 3);
    shape.N[m * 3 + 2] = 1;
    shape.code[m] = code;
    shape.shade[m] = shade;
    shape.kind[m] = KIND.line;
    shape.part[m] = STAMEN;
  });
  return shape;
}

function addPetal(shape, k, open, grid, petals, style, isBud, separate) {
  const { nu, nv, U, V } = grid;
  const { P, N } = shape;
  const start = k * nu * nv;
  const inner = k % 2; // los interiores son más anchos y abren después
  const o = clamp01(open);
  const phi = (k * Math.PI) / 3 + petals.jitter[k];
  const cp = Math.cos(phi), sp = Math.sin(phi);
  const step = ((inner ? 1 : 0.96) * petals.length[k]) / nu;
  const fat = isBud ? 1.45 : 1;
  const cup = 0.5 - 0.25 * o;
  const [mixBud, mixOpen] = grid.mix[style];
  const ribCode = style === "white" ? mixCode("blue", 3) : WHITE;
  let along = 0, height = 0; // recorrido hacia fuera y hacia arriba

  for (let i = 0; i < nu; i++) {
    const u = U[i];
    const theta = open * grid.theta[i];
    const st = Math.sin(theta), ct = Math.cos(theta);
    along += st * step;
    height += ct * step;
    const radius = along + 0.03 + (1 - o) * grid.bulge[i] * fat;

    const twist = 0.6 * petals.twist[k] * u * o;
    const cw = Math.cos(twist), sw = Math.sin(twist);
    // Ejes a lo ancho (w) y perpendicular (n) del pétalo; nIn = (-ct cp, -ct sp, st)
    const wx = -cw * sp - sw * ct * cp, wy = cw * cp - sw * ct * sp, wz = sw * st;
    const nx = sw * sp - cw * ct * cp, ny = -sw * cp - cw * ct * sp, nz = cw * st;

    const wBud = 1.12 * grid.bulge[i] * fat + 0.015;
    const width = wBud + ((inner ? 0.25 : 0.2) * grid.openWidth[i] - wBud) * o;
    const ruffle = (0.03 + 0.025 * inner) * Math.sin(u * 19 + petals.ruffle) * clamp01(u / 0.3) * o;
    const furrow = 0.09 * clamp01(1 - u / 0.7);

    for (let j = 0; j < nv; j++) {
      const v = V[j], av3 = Math.abs(v) ** 3, m = start + i * nv + j, g = i * nv + j;
      const curl = 0.14 * av3 + furrow * Math.exp(-((v / 0.18) ** 2));
      const lift = (cup * v * v - curl * o) * width + ruffle * av3;
      const across = v * width;
      P[m * 3] = radius * cp + across * wx + lift * nx;
      P[m * 3 + 1] = radius * sp + across * wy + lift * ny;
      P[m * 3 + 2] = height + across * wz + lift * nz;

      const rib = grid.midrib[g] && o > 0.35;
      const blue = mixBud[g] + (mixOpen[g] - mixBud[g]) * o;
      shape.code[m] = rib ? ribCode
        : isBud && grid.budGreen[g] >= 0 ? grid.budGreen[g]
        : BLUE_0 + Math.round(blue * MIX_FULL);
      shape.kind[m] = rib ? KIND.midrib : grid.freckle[g] && o > 0.55 ? KIND.freckle : KIND.surface;
      shape.shade[m] = grid.shade[g] * (1 - 0.06 * inner);
      shape.part[m] = separate ? k : 0;
    }
  }

  gridNormals(P, nu, nv, N, start * 3);
  // La cara interior del pétalo es siempre +N
  const mid = (start + (nu >> 1) * nv + (nv >> 1)) * 3;
  const theta = open * grid.theta[nu >> 1];
  const facing = -Math.cos(theta) * (N[mid] * cp + N[mid + 1] * sp) + Math.sin(theta) * N[mid + 2];
  if (facing < 0) {
    for (let m = start * 3, end = (start + nu * nv) * 3; m < end; m++) N[m] = -N[m];
  }
}

/** Seis estambres con anteras naranjas y el pistilo: listas [x, y, z, código, sombra]. */
function stamenPoints(progress, nu) {
  const open = clamp01(progress * 1.25 - 0.25);
  const out = [];
  if (open <= 0) return out;
  const ns = Math.max(18, (nu >> 1) + 8);
  const reach = 0.3 + 0.5 * open;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6 + 0.05 * Math.sin(i * 2.3);
    const ca = Math.cos(a), sa = Math.sin(a), step = (reach * 0.84) / ns;
    let r = 0, z = 0;
    for (let q = 0; q < ns; q++) {
      const th = 0.3 * open + 0.55 * open * (q / (ns - 1)) ** 2;
      r += Math.sin(th) * step;
      z += Math.cos(th) * step;
      out.push([r * ca, r * sa, z, SKY, 0.55]);
    }
    const swing = 0.3 * Math.sin(i * 1.7), cs = Math.cos(swing), ss = Math.sin(swing);
    for (let p = -3; p <= 3; p++) {
      for (let c = -1; c <= 1; c++) {
        const l = (p / 3) * 0.05, w = c * 0.017;
        out.push([r * ca - l * cs * sa + w * ca, r * sa + l * cs * ca + w * sa, z + l * ss, ORANGE, 1]);
      }
    }
  }
  const ca = Math.cos(Math.PI / 6), sa = Math.sin(Math.PI / 6), step = (reach * 0.85) / ns;
  let r = 0, z = 0;
  for (let q = 0; q < ns; q++) {
    const th = 0.03 + (0.06 * open * q) / (ns - 1);
    r += Math.sin(th) * step;
    z += Math.cos(th) * step;
    out.push([r * ca, r * sa, z, SKY, 0.55]);
  }
  for (let p = 0; p < 16; p++) {
    const a = ((p >> 2) / 1.5 - 1) * 0.032, c = ((p & 3) / 1.5 - 1) * 0.032;
    out.push([(r + a) * ca - c * sa, (r + a) * sa + c * ca, z, WHITE, 1]);
  }
  return out;
}
