// Ajustes de la animación. Es el archivo que conviene tocar para personalizarla.
// Las medidas están en "píxeles de diseño" (lienzo de 1280 x 800) y se escalan
// a la pantalla real, de modo que el ramo siempre cabe entero.

export const DESIGN_W = 1280;
export const DESIGN_H = 800;
export const BOUQUET_W = 940; // ancho que necesita el ramo (manda en pantallas verticales)

export const PALETTE = {
  background: [3, 4, 11],
  white: [246, 248, 255],
  blue: [64, 132, 255],
  sky: [150, 205, 255],
  navy: [40, 66, 150],
  orange: [255, 140, 30],
  green: [78, 182, 92],
};
export const GREEN_BRIGHTNESS = 0.7;

// Un tallo por línea: [x, y, tipo, dirección, inclinación]
//   x           desde el centro (- = izquierda);  y  desde arriba
//   tipo        "open" (abre del todo), "half" (a medias) o "bud" (capullo cerrado)
//   dirección   hacia dónde mira, en grados (0 = derecha, 90 = arriba). En un
//               capullo: cuánto se aparta de su tallo
//   inclinación cuánto se gira hacia ti (90 = de frente, 30 = de perfil)
// En el primero se posa la mariposa.
export const BOUQUET = [
  [-20, 505, "open", 268, 78],
  [-60, 165, "open", 98, 50],
  [-125, 305, "open", 145, 68],
  [105, 312, "open", 42, 70],
  [-275, 360, "open", 196, 34],
  [285, 392, "half", -18, 36],
  [-205, 478, "open", 212, 70],
  [200, 490, "open", 322, 70],
  [-285, 205, "bud", 16, 0],
  [112, 175, "bud", 0, 0],
  [28, 222, "bud", -6, 0],
  [215, 262, "bud", -34, 0],
];

export const LILY = {
  size: 158, // largo del pétalo
  whiteShare: 0.5, // proporción de lirios blancos (el resto, azules)
  depthShrink: 0.12, // los del fondo, más pequeños...
  depthTone: 0.2, // ...y más oscuros
  flutter: 1, // movimiento de cada pétalo (0 = quietos)
};

export const STEM = { width: 12, spring: 0.55, damping: 0.2 };
export const LEAF = { perStem: [2, 3], top: 2, length: 150 };
export const SPRIG = { count: 14, low: 5, size: 16 };
export const WIND = { strength: 26, speed: 1 };

// Tiempos en segundos
export const TIME = { grow: 2, bloom: 3.6, hold: 12, fade: 2 };

export const BUTTERFLY = {
  delay: 1,
  flight: 4.8,
  rest: 2.6,
  size: 92,
  flap: 3.4, // aleteos por segundo
  tilt: 0.55,
  view: 0.42,
  flex: 0.06,
  sparks: 60, // chispas al posarse
  spread: 300, // velocidad a la que el ramo se extiende desde el primer capullo
};

export const SWIRL = {
  speed: 300,
  count: 7,
  length: 320,
  hold: 1.6,
  fade: 1.8,
  ambient: 4, // un rizo cada N segundos con el ramo abierto (0 = ninguno)
};

export const STARS = 90;

export const RENDER = {
  maxFps: 60,
  maxPixelRatio: 3,
  glow: 0.3, // intensidad del resplandor (0 = sin él)
  slowFrameMs: 13, // si un cuadro cuesta más que esto, se usan puntos más grandes
};
