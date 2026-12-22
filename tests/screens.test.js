import assert from "node:assert/strict";
import { test } from "node:test";
import { createLayout } from "../assets/js/layout.js";
import { lit, setup } from "./helpers.js";

const SCREENS = {
  "móvil pequeño": [640, 1136], "móvil vertical": [1170, 2532], "móvil apaisado": [2532, 1170],
  tableta: [1640, 2360], portátil: [1366, 768], escritorio: [1920, 1080], "4K": [3840, 2160],
  ultraancho: [3440, 1440], diminuta: [200, 120],
};

for (const [name, [w, h]] of Object.entries(SCREENS)) {
  test(`${name} (${w}x${h}): el ramo cabe y la cuadrícula es razonable`, () => {
    const { layout: L, buffer, scene, pixels } = setup(w, h);
    assert.ok(L.cols * L.rows < 250_000, `${L.cols * L.rows} puntos`);
    assert.ok((L.cols / 2) * L.cellW >= w && (L.rows / 4) * L.cellH >= h, "cubre la pantalla");
    for (const lily of scene.lilies) {
      const [x, y] = lily.target(L);
      assert.ok(x > 0 && x < w && y > 0 && y < h, "cada flor dentro de la pantalla");
    }
    scene.skipToBloom();
    scene.frame(buffer, 0.016);
    buffer.shade(pixels);
    if (w > 300) assert.ok(lit(buffer) > 3000, `solo ${lit(buffer)} puntos encendidos`);
  });
}

test("ningún punto queda recortado por la máscara, en ningún tamaño", () => {
  for (let w = 300; w <= 5200; w += 50) {
    for (const coarse of [1, 1.35, 1.75]) {
      const L = createLayout(w, w * 0.6, coarse);
      for (const [origin, cell, count] of [[L.dotX, L.cellW, 2], [L.dotY, L.cellH, 4]]) {
        for (let i = 0; i < count; i++) {
          for (let k = 0; k < L.dot; k++) {
            const pixel = origin + i * L.step + k + 0.5;
            if (Math.floor(pixel / (cell / count)) !== i) assert.fail(`ancho ${w}, punto ${L.dot}`);
          }
        }
      }
    }
  }
});
