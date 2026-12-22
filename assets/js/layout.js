import { BOUQUET_W, DESIGN_H } from "./config.js";

/**
 * Margen de los puntos dentro de su celda, para que cada uno caiga entero en el
 * bloque de cuadrícula que le da color (los bloques miden cell / count).
 */
function dotOrigin(cell, count, step, dot, cellGap) {
  const block = cell / count;
  for (let origin = 0; origin <= cellGap; origin++) {
    let fits = true;
    for (let i = 0; i < count; i++) {
      const first = origin + i * step + 0.5, last = first + dot - 1; // centros de píxel
      if (first < i * block || last >= (i + 1) * block) fits = false;
    }
    if (fits) return origin;
  }
  return 0;
}

/**
 * Todo lo que depende del tamaño del lienzo: escala del ramo y cuadrícula braille
 * (celdas de 2 x 4 puntos). `coarse` > 1 agranda los puntos para equipos lentos.
 */
export function createLayout(w, h, coarse = 1) {
  const s = Math.min(w / BOUQUET_W, h / DESIGN_H);
  const unit = Math.max(1, s / 0.9) * coarse;
  const dot = Math.round(2 * unit);
  const gap = Math.max(1, Math.round(0.9 * unit));
  const cellGap = Math.max(1, Math.round(0.8 * unit));
  const step = dot + gap;
  const cellW = 2 * step + cellGap;
  const cellH = 4 * step + cellGap;
  const px = cellW / 2, py = cellH / 4;
  // En pantallas altas el ramo queda centrado y se ven los tallos cortados
  const bottom = (h + DESIGN_H * s) / 2;
  return {
    w, h, s, dot, step, cellW, cellH, px, py,
    dotX: dotOrigin(cellW, 2, step, dot, cellGap),
    dotY: dotOrigin(cellH, 4, step, dot, cellGap),
    pitch: (px + py) / 2, // distancia media entre puntos
    cols: 2 * Math.ceil(w / cellW),
    rows: 4 * Math.ceil(h / cellH),
    rootX: w / 2,
    rootY: bottom + 5 * s,
    gatherY: bottom - 110 * s,
  };
}
