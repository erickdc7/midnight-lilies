import { PALETTE, RENDER } from "./config.js";
import { DotBuffer } from "./dot-buffer.js";
import { createLayout } from "./layout.js";

const BACKGROUND = `rgb(${PALETTE.background.join(" ")})`;

function makeCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/**
 * Lleva los puntos a la pantalla. Solo se escribe un píxel por punto; la GPU los
 * amplía y una máscara en mosaico les da su forma y separación. Así el coste casi
 * no depende de la resolución.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("Este navegador no admite canvas 2D");
  }

  resize(cssW, cssH, pixelRatio, coarse) {
    const ratio = Math.min(pixelRatio || 1, RENDER.maxPixelRatio);
    const w = Math.max(1, Math.round(cssW * ratio)), h = Math.max(1, Math.round(cssH * ratio));
    const L = (this.layout = createLayout(w, h, coarse));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;

    this.buffer = new DotBuffer(L);
    this.dots = makeCanvas(L.cols, L.rows);
    this.dotsCtx = this.dots.getContext("2d");
    this.image = this.dotsCtx.createImageData(L.cols, L.rows);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.blur = makeCanvas(Math.ceil(L.cols / 3), Math.ceil(L.rows / 3));
    this.blurCtx = this.blur.getContext("2d");
    this.mask = this.ctx.createPattern(this.makeMask(L), "repeat");
    return L;
  }

  /** Una celda braille: fondo opaco con 2 x 4 huecos por los que se ven los puntos. */
  makeMask({ cellW, cellH, dotX, dotY, step, dot }) {
    const tile = makeCanvas(cellW, cellH);
    const ctx = tile.getContext("2d");
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, cellW, cellH);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) ctx.clearRect(dotX + c * step, dotY + r * step, dot, dot);
    }
    return tile;
  }

  draw() {
    const { ctx, layout: L } = this;
    const w = (L.cols / 2) * L.cellW, h = (L.rows / 4) * L.cellH;
    this.buffer.shade(this.pixels);
    this.dotsCtx.putImageData(this.image, 0, 0);

    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, L.w, L.h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.dots, 0, 0, w, h);
    ctx.fillStyle = this.mask;
    ctx.fillRect(0, 0, L.w, L.h);

    if (RENDER.glow > 0) {
      this.blurCtx.clearRect(0, 0, this.blur.width, this.blur.height);
      this.blurCtx.drawImage(this.dots, 0, 0, this.blur.width, this.blur.height);
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = RENDER.glow;
      ctx.drawImage(this.blur, 0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }
}
