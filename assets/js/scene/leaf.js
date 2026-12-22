import { LEAF } from "../config.js";
import { clamp, gridNormals, LIGHT, odd, rand, TAU, wind } from "../math.js";
import { GREEN } from "../palette.js";
import { SURFACE } from "../dot-buffer.js";

/** Hoja larga y arqueada. Su forma se calcula una vez y luego solo se dobla. */
export class Leaf {
  constructor(sp, side) {
    this.sp = sp; // lugar en el tallo (0..1)
    this.side = side;
    this.length = LEAF.length * rand(0.8, 1.2) * (1.1 - 0.35 * sp);
    this.width = rand(0.12, 0.15);
    this.angle = rand(0.35, 0.75);
    this.droop = rand(0.7, 1.5);
    this.twist0 = rand(-0.6, 0.6);
    this.twist = rand(-1.2, 1.2);
    this.lean = rand(-0.25, 0.45);
    this.phase = rand(0, TAU);
    this.cache = null;
  }

  draw(buffer, base, t, L, unfurl, lag, look) {
    const heading = Math.atan2(-base.ty, base.tx);
    let shape = this.cache;
    if (unfurl < 1 || !shape || shape.s !== L.s || shape.pitch !== L.pitch) {
      shape = this.build(heading, L, unfurl);
      this.cache = unfurl >= 1 ? shape : null;
    }
    const sway = 0.11 * wind(t - 0.3 + this.phase * 0.1) + 0.07 * Math.sin(t * 1.3 + this.phase) +
      0.03 * Math.sin(t * 2.7 + 2 * this.phase) + lag;
    const { nu, nv, P, bright } = shape;
    for (let i = 0, m = 0; i < nu; i++) {
      const u = i / (nu - 1);
      const a = heading - shape.heading + sway * u ** 1.5 +
        0.06 * Math.sin(u * 5 - t * 2.1 + this.phase) * u;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < nv; j++, m++) {
        const x = P[m * 3], y = P[m * 3 + 1];
        buffer.put(base.x + x * ca - y * sa, base.y - x * sa - y * ca,
          look.depth + 0.3 * P[m * 3 + 2], GREEN, bright[m] * look.dim, SURFACE,
          look.group, undefined, look.tone);
      }
    }
  }

  /** La hoja en reposo, relativa a su base (x derecha, y arriba). */
  build(heading, L, unfurl) {
    const length = this.length * L.s * (0.25 + 0.75 * unfurl);
    const nu = Math.floor(clamp((length / L.pitch) * 1.05, 8, 90));
    const nv = odd(((this.width * length * 2 * unfurl) / L.pitch) * 1.2, 5, 21);
    const P = new Float32Array(nu * nv * 3), bright = new Float32Array(nu * nv);
    const step = length / nu, lean = this.lean;
    let x = 0, y = 0, z = 0;
    for (let i = 0, m = 0; i < nu; i++) {
      const u = i / (nu - 1);
      const h = heading - this.side * (this.angle + this.droop * unfurl * u ** 1.4);
      const ch = Math.cos(h), sh = Math.sin(h);
      x += ch * step; y += sh * step; z += lean * step;
      const tw = this.twist0 + this.twist * u;
      const wx = -sh * Math.cos(tw), wy = ch * Math.cos(tw), wz = Math.sin(tw);
      let nx = sh * wz - lean * wy, ny = lean * wx - ch * wz, nz = ch * wy - sh * wx;
      const n = Math.hypot(nx, ny, nz) + 1e-9;
      nx /= n; ny /= n; nz /= n;
      const profile = Math.max(0, Math.sin(Math.PI * u ** 0.7)) ** 0.8 + 0.12 * (1 - u) ** 3;
      const w = this.width * length * profile * unfurl;
      for (let j = 0; j < nv; j++, m++) {
        const v = (2 * j) / (nv - 1) - 1, across = v * w, fold = 0.3 * Math.abs(v) * w;
        P[m * 3] = x + across * wx + fold * nx;
        P[m * 3 + 1] = y + across * wy + fold * ny;
        P[m * 3 + 2] = z + across * wz + fold * nz;
        bright[m] = (1 - 0.25 * v ** 4) * (0.8 + 0.2 * u ** 0.3) *
          (1 - 0.22 * (0.5 + 0.5 * Math.cos(v * Math.PI * 4.5)) ** 3) *
          (1 - 0.45 * Math.exp(-((v / 0.09) ** 2)) * (1 - 0.5 * u));
      }
    }
    const N = gridNormals(P, nu, nv);
    for (let m = 0; m < bright.length; m++) {
      const light = Math.abs(N[m * 3] * LIGHT[0] + N[m * 3 + 1] * LIGHT[1] + N[m * 3 + 2] * LIGHT[2]);
      bright[m] = Math.min(1, (0.55 + 0.45 * light) * bright[m] * 1.12);
      P[m * 3 + 2] /= length;
    }
    return { nu, nv, P, bright, heading, s: L.s, pitch: L.pitch };
  }
}
