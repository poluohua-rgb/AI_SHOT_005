import '@fontsource/noto-sans-sc/chinese-simplified-700.css';
import '@fontsource/noto-sans-sc/chinese-simplified-900.css';
import '@fontsource/noto-sans-sc/latin-700.css';
import '@fontsource/noto-sans-sc/latin-900.css';
import './style.css';
import * as THREE from 'three';
import { DURATION, CUT } from './timeline.js';
import { createWorld, buildPosts } from './world.js';
import { createEndCard } from './endcard.js';
import { createOverlay, W, H, FONT, LEGAL_TEXT, TITLE } from './overlay.js';
import { renderSoundtrack, audioBufferToWav } from './audio.js';

const params = new URLSearchParams(location.search);
const captureMode = params.has('capture') || params.has('t');
if (captureMode) document.body.classList.add('capture');

const stage = document.getElementById('stage');
const glCanvas = document.getElementById('gl');
const uiCanvas = document.getElementById('ui');
const startBtn = document.getElementById('start');
const toggleBtn = document.getElementById('toggle');
const seekInput = document.getElementById('seek');
const timeLabel = document.getElementById('time');
const muteBtn = document.getElementById('mute');

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: captureMode });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const world = createWorld();
const end = createEndCard();
const overlay = createOverlay(uiCanvas);

function layout() {
  const controlsH = captureMode ? 0 : 50;
  const scale = captureMode ? 1 : Math.min((window.innerHeight - controlsH) / H, window.innerWidth / W);
  const w = Math.round(W * scale);
  const h = Math.round(H * scale);
  document.documentElement.style.setProperty('--stage-w', `${w}px`);
  document.documentElement.style.setProperty('--stage-h', `${h}px`);
  const dpr = captureMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  uiCanvas.width = Math.round(w * dpr);
  uiCanvas.height = Math.round(h * dpr);
}

let currentTime = 0;
function renderAt(t) {
  currentTime = Math.max(0, Math.min(DURATION, t));
  const tt = Math.min(currentTime, DURATION - 1e-4);
  if (tt < CUT) {
    world.update(tt);
    renderer.render(world.scene, world.camera);
    overlay.render(tt, { camera: world.camera, anchors: world.anchors, fence: world.fence, end });
  } else {
    end.update(tt);
    renderer.render(end.scene, end.camera);
    overlay.render(tt, { camera: end.camera, anchors: world.anchors, fence: world.fence, end });
  }
  if (!captureMode) {
    seekInput.value = String(currentTime);
    timeLabel.textContent = `${currentTime.toFixed(2)} / ${DURATION.toFixed(2)}`;
  }
}

// ---------------------------------------------------------------------------
// Audio + transport
// ---------------------------------------------------------------------------
let audioCtx = null;
let soundtrack = null;
let source = null;
let gainNode = null;
let muted = params.has('mute');
let playing = false;
let playStartClock = 0;
let playStartTime = 0;

const postTimes = buildPosts().map((p) => p.t);
// Rendering the soundtrack can take a few seconds on a slow machine, so playback never waits for it:
// the picture starts at once and the sound joins in at the right offset as soon as it is ready.
const soundtrackPromise = renderSoundtrack(postTimes).then((buf) => {
  soundtrack = buf;
  if (playing) startSource(playStartTime + (clock() - playStartClock));
  return buf;
}).catch((err) => {
  console.warn('soundtrack unavailable', err);
  return null;
});

const clock = () => (audioCtx ? audioCtx.currentTime : performance.now() / 1000);

function stopSource() {
  if (source) {
    try {
      source.stop();
    } catch (e) {
      // already stopped
    }
    source.disconnect();
    source = null;
  }
}

function startSource(from) {
  stopSource();
  if (!audioCtx || !soundtrack || from >= DURATION) return;
  source = audioCtx.createBufferSource();
  source.buffer = soundtrack;
  source.connect(gainNode);
  source.start(0, Math.max(0, from));
}

function play(from = currentTime) {
  if (from >= DURATION - 0.02) from = 0;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = muted ? 0 : 1;
      gainNode.connect(audioCtx.destination);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  startSource(from);
  playStartClock = clock();
  playStartTime = from;
  playing = true;
  startBtn.hidden = true;
  toggleBtn.textContent = '❚❚';
}

function pause() {
  playing = false;
  stopSource();
  toggleBtn.textContent = '▶';
}

function seek(t) {
  const was = playing;
  renderAt(t);
  if (was) play(currentTime);
}

function tick() {
  if (playing) {
    const t = playStartTime + (clock() - playStartClock);
    if (t >= DURATION) {
      renderAt(DURATION);
      pause();
    } else {
      renderAt(t);
    }
  }
  requestAnimationFrame(tick);
}

startBtn.addEventListener('click', () => play(0));
toggleBtn.addEventListener('click', () => {
  if (playing) pause();
  else play();
});
seekInput.addEventListener('input', () => seek(parseFloat(seekInput.value)));
muteBtn.addEventListener('click', () => {
  muted = !muted;
  if (gainNode) gainNode.gain.value = muted ? 0 : 1;
  muteBtn.textContent = muted ? 'Muted' : 'Sound';
});
muteBtn.textContent = muted ? 'Muted' : 'Sound';
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    toggleBtn.click();
  } else if (e.code === 'ArrowRight') seek(currentTime + (e.shiftKey ? 1 / 30 : 1));
  else if (e.code === 'ArrowLeft') seek(currentTime - (e.shiftKey ? 1 / 30 : 1));
  else if (e.code === 'KeyR') play(0);
});
window.addEventListener('resize', () => {
  layout();
  renderAt(currentTime);
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  layout();
  const glyphs = `${LEGAL_TEXT}${TITLE.join('')}救救我呼…!+0123456789`;
  try {
    await Promise.all([
      document.fonts.load(`700 18px ${FONT}`, glyphs),
      document.fonts.load(`900 32px ${FONT}`, glyphs),
    ]);
  } catch (e) {
    console.warn('font load failed, falling back to system fonts', e);
  }
  const t0 = params.has('t') ? parseFloat(params.get('t')) : 0;
  renderAt(t0);
  requestAnimationFrame(tick);
  if (params.has('autoplay')) play(t0);
}

const ready = boot();

// Hooks used by scripts/capture.mjs for deterministic frame-by-frame rendering.
const compose = document.createElement('canvas');
window.__shot = {
  ready,
  duration: DURATION,
  fps: 30,
  seek: (t) => renderAt(t),
  /** Render time t and return the composited 720x1280 frame as a data URL. */
  frame(t, type = 'image/jpeg', quality = 0.95) {
    renderAt(t);
    compose.width = glCanvas.width;
    compose.height = glCanvas.height;
    const g = compose.getContext('2d');
    g.drawImage(glCanvas, 0, 0);
    g.drawImage(uiCanvas, 0, 0, compose.width, compose.height);
    return compose.toDataURL(type, quality);
  },
  async wavBase64() {
    const buf = await soundtrackPromise;
    if (!buf) return null;
    const bytes = new Uint8Array(audioBufferToWav(buf));
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  },
};
