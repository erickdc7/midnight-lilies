import { RGB } from "./palette.js";

// Grupos de dueño: cada punto recuerda a qué pertenece, para trazar una línea
// oscura fina donde una cosa tapa a otra. Los lirios usan 0..99.
export const GROUP = { stem: 2000, leaf: 3000, sprig: 4000, swirl: 5000, spark: 6000, fly: 7000 };
// Capas de profundidad (mayor = más cerca)
export const DEPTH = { spark: -58, swirl: -55, green: -50, trail: 45, fly: 55 };

export const SURFACE = 0; // superficie sombreada: pierde puntos al oscurecerse
export const SOLID = 1; // línea o mota: siempre entera
const NO_PART = 9;
const FAR = -1e9;
const BLACK = 0xff000000;

// Tramado ordenado 4 x 4: qué puntos quedan cuando la superficie se oscurece
const BAYER = Float32Array.from(
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  (v) => (v + 0.5) / 16 - 0.15,
);

const BRAILLE_BITS = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];

const isFillable = (group) => group >= 0 && (group < GROUP.swirl || group >= GROUP.fly);

/** Cuadrícula de puntos con z-buffer. No depende del DOM. */
export class DotBuffer {
  constructor(layout) {
    const { cols, rows, px, py } = layout;
    const n = cols * rows;
    this.cols = cols;
    this.rows = rows;
    this.ix = 1 / px;
    this.iy = 1 / py;
    this.depth = new Float32Array(n);
    this.bright = new Float32Array(n);
    this.tone = new Float32Array(n);
    this.group = new Int16Array(n);
    this.code = new Uint8Array(n);
    this.kind = new Uint8Array(n);
    this.part = new Uint8Array(n);
    this.on = new Uint8Array(n);
    this.busyRows = new Uint8Array(rows); // filas con algo que pueda tener huecos
    this.clear();
  }

  clear() {
    this.depth.fill(FAR);
    this.group.fill(-1);
    this.busyRows.fill(0);
  }

  /** Apunta un punto; gana el más cercano. bright decide también la densidad. */
  put(x, y, depth, code, bright, kind, group, part = NO_PART, tone = 1) {
    if (!(bright > 0.02) || x < 0 || y < 0) return;
    const col = (x * this.ix) | 0, row = (y * this.iy) | 0;
    if (col >= this.cols || row >= this.rows) return;
    const i = row * this.cols + col;
    if (depth < this.depth[i]) return;
    this.depth[i] = depth;
    this.bright[i] = bright;
    this.tone[i] = tone;
    this.group[i] = group;
    this.code[i] = code;
    this.kind[i] = kind;
    this.part[i] = part;
    if (isFillable(group)) this.busyRows[row] = 1;
  }

  /** Un punto brillante con cuatro vecinos tenues, como un destello. */
  putCross(x, y, depth, code, bright, group, pitch) {
    this.put(x + pitch, y, depth, code, bright, SOLID, group);
    this.put(x - pitch, y, depth, code, bright, SOLID, group);
    this.put(x, y + pitch, depth, code, bright, SOLID, group);
    this.put(x, y - pitch, depth, code, bright, SOLID, group);
  }

  copyCell(from, to) {
    this.depth[to] = this.depth[from];
    this.bright[to] = this.bright[from];
    this.tone[to] = this.tone[from];
    this.group[to] = this.group[from];
    this.code[to] = this.code[from];
    this.kind[to] = this.kind[from];
    this.part[to] = this.part[from];
  }

  /** Rellena los puntos vacíos que están entre dos puntos de la misma cosa. */
  fillHoles() {
    const C = this.cols;
    this.fillBetween(-1, 1, -C, C, -1, 2, -C, 2 * C);
    this.fillBetween(-1, 1, -C, C, -C - 1, C + 1, -C + 1, C - 1);
  }

  /** Una pasada con cuatro parejas de vecinos (a, b), en orden de preferencia. */
  fillBetween(a1, b1, a2, b2, a3, b3, a4, b4) {
    const { cols: C, rows: R, group: g, busyRows: busy } = this;
    const joins = (i, a, b) => g[i + a] >= 0 && g[i + a] === g[i + b] && isFillable(g[i + a]);
    for (let r = 2; r < R - 2; r++) {
      if (!busy[r] && !busy[r - 1]) continue; // sin nada cerca no hay huecos
      for (let i = r * C + 2, end = (r + 1) * C - 2; i < end; i++) {
        if (g[i] >= 0) continue;
        if (joins(i, a1, b1)) this.copyCell(i + a1, i);
        else if (joins(i, a2, b2)) this.copyCell(i + a2, i);
        else if (joins(i, a3, b3)) this.copyCell(i + a3, i);
        else if (joins(i, a4, b4)) this.copyCell(i + a4, i);
      }
    }
  }

  /** ¿El vecino j tapa al punto i? Entonces i se apaga y dibuja el contorno. */
  isOutlined(i, j) {
    const g0 = this.group[i], g1 = this.group[j];
    if (g1 < 0) return false;
    const diff = this.depth[j] - this.depth[i];
    if (g0 !== g1) return diff > 0.3;
    if (diff > 0.35) return true;
    const p0 = this.part[i], p1 = this.part[j];
    if (p0 === p1 || p0 > 5 || p1 > 5) return false;
    return diff > 0.03 || (diff >= -0.03 && p1 > p0);
  }

  /** Convierte la cuadrícula en píxeles RGBA (uno por punto). */
  shade(pixels) {
    const { cols: C, rows: R, group, kind, bright, tone, code, on } = this;
    this.fillHoles();
    for (let r = 0, i = 0; r < R; r++) {
      for (let c = 0; c < C; c++, i++) {
        pixels[i] = 0;
        on[i] = 0;
        if (group[i] < 0) continue;
        const b = bright[i];
        if (kind[i] !== SOLID && b <= BAYER[(r & 3) * 4 + (c & 3)]) continue;
        if (
          (c + 1 < C && this.isOutlined(i, i + 1)) || (c > 0 && this.isOutlined(i, i - 1)) ||
          (r + 1 < R && this.isOutlined(i, i + C)) || (r > 0 && this.isOutlined(i, i - C))
        ) continue;
        const k = code[i] * 3, f = (0.3 + 0.7 * b) * tone[i];
        const hl = b > 0.9 ? Math.min((b - 0.9) * 2.5, 1) * 0.45 : 0; // el brillo tira a blanco
        const red = RGB[k] * f, green = RGB[k + 1] * f, blue = RGB[k + 2] * f;
        pixels[i] = BLACK | ((blue + (255 - blue) * hl) << 16) |
          ((green + (255 - green) * hl) << 8) | (red + (255 - red) * hl);
        on[i] = 1;
      }
    }
  }

  /** El cuadro actual como texto braille Unicode, sin márgenes vacíos. */
  toBraille() {
    const { cols: C, rows: R, on } = this;
    let lines = [];
    for (let r = 0; r < R; r += 4) {
      let line = "";
      for (let c = 0; c < C; c += 2) {
        let bits = 0;
        for (let k = 0; k < 8; k++) {
          if (on[(r + (k >> 1)) * C + c + (k & 1)]) bits |= BRAILLE_BITS[k];
        }
        line += String.fromCharCode(0x2800 + bits);
      }
      lines.push(line.replace(/\u2800+$/, ""));
    }
    while (lines.length && !lines[0]) lines.shift();
    while (lines.length && !lines.at(-1)) lines.pop();
    const margin = Math.min(...lines.filter(Boolean).map((l) => l.search(/[^\u2800]/)));
    if (Number.isFinite(margin)) lines = lines.map((l) => l.slice(margin));
    return `${lines.join("\n")}\n`;
  }
}
