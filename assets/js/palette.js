import { GREEN_BRIGHTNESS, PALETTE } from "./config.js";

// Cada punto guarda un código: color * MIX + mezcla (0 = blanco, FULL = color puro).
const MIX = 6;
const FULL = MIX - 1;
const NAMES = ["white", "blue", "sky", "navy", "orange", "green"];

export const mixCode = (name, mix) => NAMES.indexOf(name) * MIX + mix;

export const WHITE = mixCode("white", 0);
export const BLUE = mixCode("blue", FULL);
export const SKY = mixCode("sky", FULL);
export const NAVY = mixCode("navy", FULL);
export const ORANGE = mixCode("orange", FULL);
export const GREEN = mixCode("green", FULL);
export const BLUE_0 = mixCode("blue", 0);
export const MIX_FULL = FULL;

/** RGB de cada código, tres números seguidos por código. */
export const RGB = new Float32Array(NAMES.length * MIX * 3);
NAMES.forEach((name, c) => {
  for (let m = 0; m < MIX; m++) {
    for (let k = 0; k < 3; k++) {
      const value = PALETTE.white[k] + ((PALETTE[name][k] - PALETTE.white[k]) * m) / FULL;
      RGB[(c * MIX + m) * 3 + k] = name === "green" ? value * GREEN_BRIGHTNESS : value;
    }
  }
});
