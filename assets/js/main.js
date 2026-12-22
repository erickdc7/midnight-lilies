import { RENDER } from "./config.js";
import { Renderer } from "./renderer.js";
import { Scene } from "./scene/scene.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");

const MIN_INTERVAL = 1000 / RENDER.maxFps - 2; // margen para no saltarse cuadros a 60 Hz
const COARSE_STEPS = [1, 1.35, 1.75];

let renderer, scene;
let playing = false;
let raf = 0;
let last = 0;
let quality = 0;
let slowness = 0;

// --- Bucle ---------------------------------------------------------------

function render(dt) {
  scene.frame(renderer.buffer, dt);
  renderer.draw();
}

function tick(now) {
  raf = requestAnimationFrame(tick);
  if (now - last < MIN_INTERVAL) return;
  const dt = Math.min((now - last) / 1000, 0.1); // al volver a la pestaña no da un salto
  last = now;
  const start = performance.now();
  render(dt);
  adaptQuality(performance.now() - start);
}

/** Si el equipo no llega, usa puntos algo más grandes (son menos que calcular). */
function adaptQuality(cost) {
  slowness += (cost - slowness) * 0.03;
  if (slowness < RENDER.slowFrameMs || quality >= COARSE_STEPS.length - 1) return;
  quality++;
  slowness = 0;
  resize();
}

function resize() {
  const layout = renderer.resize(
    stage.clientWidth, stage.clientHeight, window.devicePixelRatio, COARSE_STEPS[quality],
  );
  if (scene) scene.setLayout(layout);
  else scene = new Scene(layout);
}

function setPlaying(value) {
  playing = value;
  cancelAnimationFrame(raf);
  if (playing) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
}

// --- Acciones ------------------------------------------------------------

function restart() {
  scene.restart();
  setPlaying(true);
}

function download(blob, extension) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `midnight-lilies-${new Date().toISOString().slice(0, 19).replace(/\D/g, "")}.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const saveImage = () => stage.toBlob((blob) => blob && download(blob, "png"), "image/png");
const saveText = () =>
  download(new Blob([renderer.buffer.toBraille()], { type: "text/plain;charset=utf-8" }), "txt");

function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch(() => {}); // el navegador puede negarse; no pasa nada
}

const togglePlaying = () => setPlaying(!playing);

const KEYS = {
  " ": togglePlaying,
  r: restart,
  s: saveImage,
  t: saveText,
  f: toggleFullscreen,
};

function bindEvents() {
  stage.addEventListener("click", togglePlaying); // en táctil no hay teclado

  addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const action = KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  });

  let pending = 0;
  const onResize = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      resize();
      render(0); // sin parpadeo, y también si está en pausa
    });
  };
  new ResizeObserver(onResize).observe(stage);
  addEventListener("resize", onResize); // zoom o cambio de monitor
}

function start() {
  try {
    renderer = new Renderer(stage);
    resize();
  } catch (error) {
    console.error(error);
    $("fallback").hidden = false;
    return;
  }
  bindEvents();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scene.skipToBloom();
    render(0);
    setPlaying(false);
  } else {
    setPlaying(true);
  }
}

start();
