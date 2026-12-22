import assert from "node:assert/strict";
import { test } from "node:test";
import { BOUQUET } from "../assets/js/config.js";
import { setup } from "./helpers.js";

test("un ciclo completo y el siguiente no producen valores inválidos", () => {
  const { buffer, scene, pixels } = setup(800, 600);
  const first = scene.lilies;
  const end = scene.fadeAt + 3;
  for (let t = 0; t < end; t += 0.05) {
    scene.frame(buffer, 0.05);
    for (const lily of scene.lilies) {
      assert.ok(Number.isFinite(lily.spring.x));
      if (lily.top) assert.ok(lily.top.every(Number.isFinite));
    }
    if (scene.butterfly.position) assert.ok(scene.butterfly.position.every(Number.isFinite));
  }
  buffer.shade(pixels);
  assert.notEqual(scene.lilies, first, "empieza un ramo nuevo");
  assert.equal(scene.lilies.length, BOUQUET.length);
});
