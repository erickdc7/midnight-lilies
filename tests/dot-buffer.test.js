import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLID, SURFACE } from "../assets/js/dot-buffer.js";
import { WHITE } from "../assets/js/palette.js";
import { setup } from "./helpers.js";

test("el punto más cercano gana y se ignora lo que cae fuera", () => {
  const { layout: L, buffer } = setup(400, 400);
  buffer.put(50, 50, 5, WHITE, 1, SOLID, 1);
  buffer.put(50, 50, 2, WHITE, 1, SOLID, 2);
  const i = Math.floor(50 / L.py) * L.cols + Math.floor(50 / L.px);
  assert.equal(buffer.group[i], 1);
  const before = buffer.group.slice();
  for (const [x, y] of [[-1, 5], [5, -1], [1e6, 5], [5, 1e6], [NaN, 5]]) {
    buffer.put(x, y, 99, WHITE, NaN, SURFACE, 3);
    if (!Number.isNaN(x)) buffer.put(x, y, 99, WHITE, 1, SURFACE, 3);
  }
  assert.deepEqual(buffer.group, before);
});

test("exporta texto braille", () => {
  const { layout: L, buffer, pixels } = setup(400, 400);
  for (let c = 0; c < 2; c++) {
    for (let r = 0; r < 4; r++) buffer.put((4 + c + 0.5) * L.px, (8 + r + 0.5) * L.py, 1, WHITE, 1, SOLID, 1);
  }
  buffer.shade(pixels);
  assert.equal(buffer.toBraille(), "\u28ff\n");
  buffer.clear();
  buffer.shade(pixels);
  assert.equal(buffer.toBraille(), "\n");
});
