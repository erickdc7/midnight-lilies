// Las pruebas corren sin navegador: la escena y la cuadrícula no dependen del DOM.
import { DotBuffer } from "../assets/js/dot-buffer.js";
import { createLayout } from "../assets/js/layout.js";
import { Scene } from "../assets/js/scene/scene.js";

export function setup(w, h, coarse) {
  const layout = createLayout(w, h, coarse);
  const buffer = new DotBuffer(layout);
  return { layout, buffer, scene: new Scene(layout), pixels: new Uint32Array(layout.cols * layout.rows) };
}

export const lit = (buffer) => buffer.on.reduce((sum, v) => sum + v, 0);
