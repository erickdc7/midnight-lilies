import { BOUQUET, BUTTERFLY, LILY, SPRIG, SWIRL, TIME } from "../config.js";
import { pick, rand, shuffle, smoothstep, TAU } from "../math.js";
import { BLUE, SKY, WHITE } from "../palette.js";
import { Butterfly } from "./butterfly.js";
import { Lily } from "./lily.js";
import { Burst, Stars } from "./particles.js";
import { Sprig } from "./sprig.js";
import { Swirl } from "./swirl.js";

/** El ramo completo y su ciclo: brota, florece, se mece, se apaga y vuelve a empezar. */
export class Scene {
  constructor(layout) {
    this.stars = new Stars();
    this.setLayout(layout);
    this.restart();
  }

  /** Cambio de tamaño: solo se pierden los efectos pasajeros, anclados en píxeles. */
  setLayout(layout) {
    const old = this.layout;
    this.layout = layout;
    if (old && old.w === layout.w && old.h === layout.h) return;
    this.swirls = [];
    this.burst = null;
    if (this.butterfly) this.butterfly.trail = [];
    for (const lily of this.lilies ?? []) lily.top = null;
  }

  restart() {
    this.time = 0;
    this.swirls = [];
    this.burst = null;
    this.touched = false;
    this.landAt = BUTTERFLY.delay + BUTTERFLY.flight;
    this.butterfly = new Butterfly(this.landAt);
    this.lilies = this.makeLilies();
    this.hero = this.lilies[0];
    this.schedule();
    this.addSprigs();
  }

  makeLilies() {
    const total = BOUQUET.filter((b) => b[2] !== "bud").length;
    const whites = Math.round(total * LILY.whiteShare);
    const styles = shuffle(Array.from({ length: total }, (_, i) => (i < whites ? "white" : "blue")));
    const ys = BOUQUET.map((b) => b[1]), top = Math.min(...ys), low = Math.max(...ys);
    return BOUQUET.map((spec, i) => new Lily(i, spec,
      spec[2] === "bud" ? pick(["white", "blue"]) : styles.pop(),
      (low - spec[1]) / Math.max(1, low - top)));
  }

  /** El primer tallo espera a la mariposa; los demás brotan en onda desde él. */
  schedule() {
    const { hero } = this;
    hero.bloomDelay = this.landAt + BUTTERFLY.rest * 0.75;
    hero.sprigAfter = this.landAt + 1.2;
    const [heroX, heroY] = BOUQUET[0];
    this.lilies.forEach((lily, i) => {
      if (i === 0) return;
      const distance = Math.hypot(BOUQUET[i][0] - heroX, BOUQUET[i][1] - heroY);
      lily.born = this.landAt + 0.3 + distance / BUTTERFLY.spread;
    });
    for (const lily of this.lilies) lily.swirled = lily.isBud || lily === hero;
    this.fullBloomAt = Math.max(...this.lilies.map((l) => l.bloomAt)) + TIME.bloom;
    this.fadeAt = this.fullBloomAt + TIME.hold;
    this.nextSwirl = this.fullBloomAt - TIME.bloom * 0.3;
    this.butterfly.leaveAt = this.fadeAt - TIME.fade * 0.6;
  }

  addSprigs() {
    const hosts = shuffle([...this.lilies, this.hero]);
    const blue = () => Math.random() < 0.5;
    for (let j = 0; j < SPRIG.count; j++) {
      const lily = hosts[j % hosts.length];
      const out = Math.abs(lily.angle) > 0.05 ? Math.sign(lily.angle) : j % 2 ? -1 : 1;
      lily.sprigs.push(new Sprig(rand(0.55, 0.9), Math.random() < 0.7 ? out : -out, blue()));
    }
    const across = [...this.lilies].sort((a, b) => a.angle - b.angle);
    for (let j = 0; j < SPRIG.low; j++) { // las bajas, repartidas de izquierda a derecha
      const lily = across[Math.floor(((j + 0.5) / SPRIG.low) * across.length)];
      const sprig = new Sprig(rand(0.42, 0.56), lily.angle < 0 ? -1 : 1, blue());
      sprig.angle = rand(0.7, 1.15);
      lily.sprigs.push(sprig);
    }
  }

  /** Salta al ramo ya abierto (para quien prefiere menos movimiento). */
  skipToBloom() {
    this.time = this.fullBloomAt + 1;
    this.touched = true;
    for (const lily of this.lilies) lily.swirled = true;
  }

  heroTop() {
    return this.hero.top ?? this.hero.target(this.layout);
  }

  frame(buffer, dt) {
    this.time += dt;
    if (this.time > this.fadeAt + TIME.fade) this.restart();
    const { time: t, layout: L } = this;
    const fade = 1 - smoothstep((t - this.fadeAt) / TIME.fade);

    buffer.clear();
    this.stars.draw(buffer, t, dt, L, Math.max(fade, 0.3));
    for (const lily of this.lilies) {
      if (!lily.update(t, dt, L)) continue;
      lily.draw(buffer, t, L, fade);
      if (!lily.swirled && t >= lily.bloomAt) this.addBloomSwirl(lily, t);
    }

    const [hx, hy] = this.heroTop();
    this.butterfly.update(t, dt, L, [hx + 4 * L.s, hy - 0.2 * BUTTERFLY.size * L.s], this.center());
    this.butterfly.draw(buffer, t, L, fade);
    if (!this.touched && t >= this.landAt) this.touch(t);
    this.burst?.draw(buffer, t, dt, L, fade);

    this.addAmbientSwirl(t);
    this.swirls = this.swirls.filter((swirl) => t <= swirl.end);
    for (const swirl of this.swirls) swirl.draw(buffer, t, L.pitch, fade);
  }

  center() {
    const targets = this.lilies.map((l) => l.target(this.layout));
    return [0, 1].map((k) => targets.reduce((sum, p) => sum + p[k], 0) / targets.length);
  }

  /** La mariposa toca el capullo: rizos y una lluvia de chispas. */
  touch(t) {
    this.touched = true;
    const [x, y] = this.heroTop(), { s } = this.layout;
    this.swirls.push(
      new Swirl({ start: t, x, y, s, count: SWIRL.count, length: SWIRL.length, radius: 14 * s, thick: 1.6 }),
      new Swirl({ start: t + 0.45, x, y, s, count: 5, length: SWIRL.length * 0.45, radius: 40 * s,
        thick: 0.8, fancy: false }),
    );
    this.burst = new Burst(x, y, s, BUTTERFLY.sparks);
  }

  addBloomSwirl(lily, t) {
    lily.swirled = true;
    const { s } = this.layout, [x, y] = lily.target(this.layout);
    this.swirls.push(new Swirl({
      start: t + 0.6, x, y, s, count: 3, length: 95, thick: 0.7, spread: 2.4,
      radius: LILY.size * s * lily.size * 0.75,
      codes: lily.style === "white" ? [WHITE, SKY] : [BLUE, SKY],
      aim: Math.PI / 2 - lily.angle * 1.5 - (lily.angle > 0 ? 0.6 : -0.6),
    }));
  }

  addAmbientSwirl(t) {
    if (!SWIRL.ambient || t < this.nextSwirl || t > this.fadeAt - 3) return;
    this.nextSwirl = t + SWIRL.ambient * rand(0.7, 1.3);
    const lily = pick(this.lilies);
    if (!lily.top) return;
    const a = rand(0, TAU), { s } = this.layout, r = LILY.size * s * rand(0.9, 1.3);
    this.swirls.push(new Swirl({
      start: t, x: lily.top[0] + Math.cos(a) * r, y: lily.top[1] - Math.sin(a) * r, s,
      count: 2, length: 110, thick: 0.7,
    }));
  }
}
