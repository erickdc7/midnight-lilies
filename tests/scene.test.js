import assert from "node:assert/strict";
import { test } from "node:test";
import { DotBuffer } from "../assets/js/dot-buffer.js";
import { createLayout } from "../assets/js/layout.js";
import { setup } from "./helpers.js";

test("la mariposa se posa en la punta del primer capullo", () => {
  const { layout: L, buffer, scene } = setup(1280, 800);
  while (scene.time < scene.landAt + 0.5) scene.frame(buffer, 0.02);
  const [bx, by] = scene.butterfly.position, [hx, hy] = scene.hero.top;
  assert.ok(Math.hypot(bx - hx, by - hy) < 40 * L.s);
  assert.ok(scene.touched && scene.swirls.length > 0);
});

test("cambiar de tamaño a mitad de la animación no la reinicia", () => {
  const { buffer, scene } = setup(1280, 800);
  for (let i = 0; i < 200; i++) scene.frame(buffer, 0.05);
  const { time, lilies } = scene;
  const next = createLayout(500, 900);
  scene.setLayout(next);
  scene.frame(new DotBuffer(next), 0);
  assert.equal(scene.time, time);
  assert.equal(scene.lilies, lilies);
});
