import * as THREE from 'three';
import { clamp, lerp, lin, sstep, popIn, windowPop, rng, polar } from './util.js';
import {
  CUT, T, PEN, SHEEP, MILLPEN, GOLD, GOLD_RING_R, HALL, wood, meat, gold, MEAT_ROW_T, GOLD_ROW_T, carriedPlanks, carriedMeat, cameraAt,
} from './timeline.js';

export const W = 720;
export const H = 1280;
export const FONT = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
export const LEGAL_TEXT = '广告为宣传创意，相关场景需达到一定关卡或条件后方可触发';
export const TITLE = ['奔', '奔', '王', '国'];

const v3 = new THREE.Vector3();

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------------------------------------------------------------------------
// Icons (all drawn here, no image assets)
// ---------------------------------------------------------------------------
export function drawLog(g, x, y, s, outline = null) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.42);
  const w = s * 1.15;
  const h = s * 0.56;
  if (outline) {
    g.lineWidth = s * 0.2;
    g.strokeStyle = outline;
    roundRect(g, -w / 2, -h / 2, w, h, h / 2);
    g.stroke();
  }
  g.fillStyle = '#8c5a36';
  roundRect(g, -w / 2, -h / 2, w, h, h / 2);
  g.fill();
  g.fillStyle = '#a86e44';
  roundRect(g, -w / 2 + s * 0.1, -h / 2 + s * 0.06, w - s * 0.3, h * 0.36, h * 0.18);
  g.fill();
  g.fillStyle = '#f0d2a8';
  g.beginPath();
  g.ellipse(w / 2 - h * 0.34, 0, h * 0.34, h * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#c99a68';
  g.lineWidth = Math.max(1, s * 0.045);
  g.beginPath();
  g.ellipse(w / 2 - h * 0.34, 0, h * 0.17, h * 0.26, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

export function drawSteak(g, x, y, s, outline = null) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.2);
  const path = () => {
    g.beginPath();
    g.moveTo(-s * 0.52, -s * 0.05);
    g.bezierCurveTo(-s * 0.55, -s * 0.42, -s * 0.05, -s * 0.5, s * 0.22, -s * 0.36);
    g.bezierCurveTo(s * 0.62, -s * 0.2, s * 0.6, s * 0.2, s * 0.38, s * 0.34);
    g.bezierCurveTo(s * 0.1, s * 0.5, -s * 0.3, s * 0.42, -s * 0.52, -s * 0.05);
    g.closePath();
  };
  if (outline) {
    g.lineWidth = s * 0.26;
    g.strokeStyle = outline;
    path();
    g.stroke();
  }
  g.lineJoin = 'round';
  g.lineWidth = s * 0.12;
  g.strokeStyle = '#fbe9e6';
  path();
  g.stroke();
  g.fillStyle = '#ee6f7c';
  path();
  g.fill();
  g.fillStyle = '#f7a2aa';
  g.beginPath();
  g.ellipse(-s * 0.05, -s * 0.08, s * 0.22, s * 0.13, -0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fbe9e6';
  g.beginPath();
  g.arc(s * 0.2, s * 0.1, s * 0.09, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawNugget(g, x, y, s) {
  g.save();
  g.translate(x, y);
  const pts = [[-0.5, 0.1], [-0.3, -0.34], [0.12, -0.45], [0.5, -0.12], [0.42, 0.32], [-0.1, 0.44]];
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s)));
  g.closePath();
  g.fillStyle = '#f2b619';
  g.fill();
  g.beginPath();
  g.moveTo(-0.3 * s, -0.34 * s);
  g.lineTo(0.12 * s, -0.45 * s);
  g.lineTo(0.5 * s, -0.12 * s);
  g.lineTo(0.02 * s, 0.02 * s);
  g.closePath();
  g.fillStyle = '#ffe36a';
  g.fill();
  g.beginPath();
  g.moveTo(-0.5 * s, 0.1 * s);
  g.lineTo(-0.3 * s, -0.34 * s);
  g.lineTo(0.02 * s, 0.02 * s);
  g.lineTo(-0.1 * s, 0.44 * s);
  g.closePath();
  g.fillStyle = '#fbd034';
  g.fill();
  g.restore();
}

function drawStomach(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#e8566e';
  g.fillStyle = '#f58aa0';
  g.lineWidth = s * 0.1;
  g.beginPath();
  g.moveTo(s * 0.12, -s * 0.42);
  g.bezierCurveTo(s * 0.5, -s * 0.2, s * 0.45, s * 0.38, -s * 0.05, s * 0.36);
  g.bezierCurveTo(-s * 0.42, s * 0.34, -s * 0.45, -s * 0.05, -s * 0.2, -s * 0.08);
  g.bezierCurveTo(0, -s * 0.1, -s * 0.05, -s * 0.3, s * 0.12, -s * 0.42);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

function drawBang(g, x, y, s, color = '#e3202a', count = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(0.22);
  for (let i = 0; i < count; i++) {
    const ox = (i - (count - 1) / 2) * s * 0.46;
    g.lineJoin = 'round';
    g.lineWidth = s * 0.13;
    g.strokeStyle = '#4a0d10';
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(ox - s * 0.15, -s * 0.9);
    g.lineTo(ox + s * 0.15, -s * 0.9);
    g.lineTo(ox + s * 0.07, -s * 0.22);
    g.lineTo(ox - s * 0.07, -s * 0.22);
    g.closePath();
    g.stroke();
    g.fill();
    g.beginPath();
    g.arc(ox, 0, s * 0.11, 0, Math.PI * 2);
    g.stroke();
    g.fill();
  }
  g.restore();
}

function drawStar(g, x, y, r, color = '#ffffff', points = 4, inner = 0.32) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function drawEmoji(g, x, y, r, kind) {
  g.save();
  g.translate(x, y);
  const base = { devil: '#8d4fd6', scared: '#ffd23e', angry: '#f0542e', smile: '#ffd23e', laugh: '#ffd23e' }[kind];
  if (kind === 'star') {
    g.lineWidth = r * 0.25;
    g.strokeStyle = '#d98a00';
    drawStar(g, 0, 0, r * 1.15, '#ffd83a', 5, 0.48);
    g.stroke();
    g.restore();
    return;
  }
  if (kind === 'devil') {
    g.fillStyle = '#6f36b5';
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.45, -r * 0.75);
      g.lineTo(sx * r * 1.0, -r * 1.25);
      g.lineTo(sx * r * 0.85, -r * 0.45);
      g.closePath();
      g.fill();
    }
  }
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = base;
  g.fill();
  g.lineWidth = r * 0.1;
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.stroke();
  if (kind === 'scared') {
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#6aa9f0';
    g.fillRect(-r, -r, r * 2, r * 0.75);
    g.restore();
  }
  const dark = '#3a2410';
  g.fillStyle = dark;
  g.strokeStyle = dark;
  g.lineCap = 'round';
  g.lineWidth = r * 0.14;
  const eye = (ex, ey, er = 0.13) => {
    g.beginPath();
    g.arc(ex * r, ey * r, er * r, 0, Math.PI * 2);
    g.fill();
  };
  if (kind === 'laugh') {
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.6, -r * 0.3);
      g.lineTo(sx * r * 0.3, -r * 0.15);
      g.lineTo(sx * r * 0.6, -r * 0.02);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, r * 0.12, r * 0.55, 0.05, Math.PI - 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(-r * 0.4, r * 0.14, r * 0.8, r * 0.14);
    g.fillStyle = '#58b7f5';
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.ellipse(sx * r * 0.82, r * 0.12, r * 0.13, r * 0.22, sx * 0.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'smile') {
    eye(-0.36, -0.2);
    eye(0.36, -0.2);
    g.beginPath();
    g.arc(0, r * 0.08, r * 0.5, 0.2, Math.PI - 0.2);
    g.stroke();
  } else if (kind === 'scared') {
    g.fillStyle = '#ffffff';
    eye(-0.36, -0.12, 0.22);
    eye(0.36, -0.12, 0.22);
    g.fillStyle = dark;
    eye(-0.36, -0.12, 0.09);
    eye(0.36, -0.12, 0.09);
    g.beginPath();
    g.ellipse(0, r * 0.5, r * 0.2, r * 0.28, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    // angry / devil
    eye(-0.36, -0.05);
    eye(0.36, -0.05);
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.62, -r * 0.42);
      g.lineTo(sx * r * 0.16, -r * 0.2);
      g.stroke();
    }
    g.beginPath();
    if (kind === 'devil') g.arc(0, r * 0.2, r * 0.42, 0.25, Math.PI - 0.25);
    else g.arc(0, r * 0.78, r * 0.42, Math.PI + 0.45, -0.45);
    g.stroke();
  }
  g.restore();
}

function bubble(g, x, y, r, fill = '#ffffff', stroke = 'rgba(60,40,30,0.35)') {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.moveTo(x - r * 0.3, y + r * 0.85);
  g.lineTo(x, y + r * 1.35);
  g.lineTo(x + r * 0.3, y + r * 0.85);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = stroke;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

function tick(g, x, y, s, color = '#ffffff') {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.lineWidth = s * 0.26;
  g.beginPath();
  g.moveTo(x - s * 0.45, y);
  g.lineTo(x - s * 0.1, y + s * 0.34);
  g.lineTo(x + s * 0.5, y - s * 0.36);
  g.stroke();
}

function healthBar(g, x, y, frac, color, k = 1) {
  const w = 44 * k;
  g.fillStyle = 'rgba(30,30,30,0.8)';
  roundRect(g, x - w / 2 - 2 * k, y - 5.5 * k, w + 4 * k, 11 * k, 5 * k);
  g.fill();
  g.fillStyle = color;
  roundRect(g, x - w / 2, y - 3.5 * k, Math.max(4, w * frac), 7 * k, 3.5 * k);
  g.fill();
}

// ---------------------------------------------------------------------------
// Title lettering: typeset in an open-licence font and styled in code
// ---------------------------------------------------------------------------
const glyphCache = new Map();
function titleGlyph(ch, size) {
  const key = `${ch}|${size}`;
  if (glyphCache.has(key)) return glyphCache.get(key);
  const pad = Math.ceil(size * 0.3);
  const c = document.createElement('canvas');
  c.width = size + pad * 2;
  c.height = Math.ceil(size * 1.2) + pad * 2;
  const g = c.getContext('2d');
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const cx = c.width / 2;
  const cy = c.height / 2;
  const depth = size * 0.1;
  const fat = size * 0.03; // the face is stroked as well as filled, which gives the heavy rounded strokes
  const rim = fat + size * 0.06;
  // extruded base
  g.strokeStyle = '#4f2006';
  g.lineWidth = rim;
  for (let d = depth; d >= 0; d -= 1) g.strokeText(ch, cx, cy + d);
  g.strokeStyle = '#a34c0a';
  g.lineWidth = rim * 0.72;
  g.strokeText(ch, cx, cy + depth * 0.5);
  // thin dark outline round the face
  g.strokeStyle = '#6a2a05';
  g.lineWidth = rim;
  g.strokeText(ch, cx, cy);
  // face
  const grad = g.createLinearGradient(0, cy - size * 0.52, 0, cy + size * 0.5);
  grad.addColorStop(0, '#fffcd6');
  grad.addColorStop(0.3, '#ffec72');
  grad.addColorStop(0.55, '#ffc928');
  grad.addColorStop(0.8, '#fba414');
  grad.addColorStop(1, '#f28a0c');
  g.strokeStyle = grad;
  g.fillStyle = grad;
  g.lineWidth = fat;
  g.strokeText(ch, cx, cy);
  g.fillText(ch, cx, cy);
  glyphCache.set(key, c);
  return c;
}

/** chars: optional per-character {dy, sx, sy, alpha} */
export function drawTitle(g, cx, cy, size, chars = null) {
  const step = size * 0.93;
  const scales = [1.02, 0.98, 1, 1.05];
  TITLE.forEach((ch, i) => {
    const st = chars ? chars[i] : null;
    if (st && st.alpha <= 0) return;
    const img = titleGlyph(ch, Math.round(size * 2)); // 2x for crispness
    const x = cx + (i - 1.5) * step + (i === 3 ? size * 0.03 : 0);
    const y = cy + (i % 2 ? size * 0.02 : -size * 0.02) + (st ? st.dy : 0);
    const sx = (st ? st.sx : 1) * scales[i];
    const sy = (st ? st.sy : 1) * scales[i];
    const w = (img.width / 2) * sx;
    const h = (img.height / 2) * sy;
    g.save();
    g.translate(x, y);
    g.rotate([-0.055, 0.03, -0.015, 0.05][i]);
    g.drawImage(img, -w / 2, -h / 2 + (1 - sy) * size * 0.5, w, h);
    g.restore();
  });
}

// ---------------------------------------------------------------------------
// Overlay
// ---------------------------------------------------------------------------
export function createOverlay(canvas) {
  const g = canvas.getContext('2d');
  let camera = null;

  function project(x, y, z) {
    v3.set(x, y, z).project(camera);
    return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H];
  }
  const head = (p, h = 1.9) => project(p.x, h, p.z);

  function hudRow(i, alpha, drawIcon, value) {
    if (alpha <= 0) return;
    const x = 42;
    const y = 53 + i * 73;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(88,86,82,0.93)';
    roundRect(g, x, y, 150, 56, 11);
    g.fill();
    g.lineWidth = 2.2;
    g.strokeStyle = 'rgba(214,210,200,0.9)';
    g.stroke();
    drawIcon(g, x + 31, y + 28, 38);
    g.font = `900 27px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40,38,36,0.55)';
    const text = String(Math.round(value));
    g.strokeText(text, x + 139, y + 30);
    g.fillStyle = '#ffffff';
    g.fillText(text, x + 139, y + 30);
    g.restore();
  }

  function legal() {
    g.save();
    g.font = `700 17.6px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(46,30,16,0.92)';
    g.strokeText(LEGAL_TEXT, 353, 1250);
    g.fillStyle = '#ffffff';
    g.fillText(LEGAL_TEXT, 353, 1250);
    g.restore();
  }

  // --- world-space effects ---------------------------------------------------
  function floaters(t, t0, t1, anchor, text, every = 0.17, seed = 1, z = 1) {
    if (t < t0 || t > t1 + 0.7) return;
    const rand = rng(seed);
    const n = Math.floor((t1 - t0) / every);
    for (let j = 0; j <= n; j++) {
      const jx = (rand() - 0.5) * 70 * z;
      const jy = (rand() - 0.5) * 30 * z;
      const age = t - (t0 + j * every);
      if (age < 0 || age > 0.65) continue;
      const [x, y] = head(anchor, 1.3);
      const k = age / 0.65;
      g.save();
      g.globalAlpha = 1 - sstep(0.6, 1, k);
      g.font = `900 ${24 * z * popIn(age, 0, 0.12)}px ${FONT}`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 5 * z;
      g.strokeStyle = 'rgba(16,60,16,0.9)';
      g.strokeText(text, x + 62 * z + jx, y + jy - k * 60 * z);
      g.fillStyle = '#4cf05a';
      g.fillText(text, x + 62 * z + jx, y + jy - k * 60 * z);
      g.restore();
    }
  }

  function flyers(t, t0, t1, count, from, to, draw, size = 30, flight = 0.36) {
    if (t < t0 - 0.01 || t > t1 + flight) return;
    for (let j = 0; j < count; j++) {
      const ts = lerp(t0, t1, count === 1 ? 0 : j / (count - 1));
      const u = (t - ts) / flight;
      if (u < 0 || u > 1) continue;
      const a = from(j, ts);
      const b = to(j, ts);
      const e = u * u * (3 - 2 * u);
      const x = lerp(a[0], b[0], e) + Math.sin(j * 2.4) * 26 * Math.sin(Math.PI * u);
      const y = lerp(a[1], b[1], e) - Math.sin(Math.PI * u) * (58 + (j % 3) * 14);
      draw(g, x, y, size * (0.75 + 0.35 * Math.sin(Math.PI * u)), '#ffe21a');
    }
  }

  function beam(t, t0, dur, a, b, bend = -120) {
    const u = (t - t0) / dur;
    if (u < 0 || u > 1.35) return;
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2 + bend;
    const pt = (s) => {
      const k = clamp(s);
      return [
        (1 - k) * (1 - k) * a[0] + 2 * (1 - k) * k * mx + k * k * b[0],
        (1 - k) * (1 - k) * a[1] + 2 * (1 - k) * k * my + k * k * b[1],
      ];
    };
    const headU = Math.min(1, u);
    const tailU = Math.max(0, u - 0.45);
    if (tailU >= headU) return;
    g.save();
    g.lineCap = 'round';
    for (const [w, c] of [[9, 'rgba(170,90,255,0.55)'], [4, 'rgba(255,255,255,0.95)']]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i <= 14; i++) {
        const p = pt(lerp(tailU, headU, i / 14));
        if (i) g.lineTo(p[0], p[1]);
        else g.moveTo(p[0], p[1]);
      }
      g.stroke();
    }
    g.restore();
  }

  function puff(x, y, r, alpha, color = '255,255,255') {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${color},${alpha})`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function sparkleTrail(t, t0, t1, trackObj, seed) {
    if (t < t0 || t > t1 + 0.45) return;
    const rand = rng(seed);
    for (let j = 0; j < 16; j++) {
      const u = j / 15;
      const ts = lerp(t0, t1, u);
      const age = t - ts;
      const ox = (rand() - 0.5) * 34;
      const oy = (rand() - 0.5) * 22;
      if (age < 0 || age > 0.45) continue;
      const [wx, wz] = trackObj.pointAt(u);
      const [x, y] = project(wx, 0.2, wz);
      const k = age / 0.45;
      g.save();
      g.globalAlpha = 1 - k;
      drawStar(g, x + ox, y + oy - k * 14, 12 * Math.sin(Math.PI * Math.min(1, k + 0.25)));
      g.restore();
    }
  }

  function worldEffects(t, anchors, fence) {
    const king = anchors.king;
    const z = clamp(cameraAt(t)[2] / 75, 0.45, 1.6);
    const ze = z ** 0.4; // emoji shrink far less than the scene when the camera pulls back
    const [kx, ky] = head(king, 2.3);

    // --- floaters ---------------------------------------------------------
    floaters(t, 3.45, 4.35, king, '+100', 0.17, 1, z);
    floaters(t, 13.3, 14.8, king, '+100', 0.17, 2, z);
    floaters(t, 19.8, 21.6, anchors.villagers[0], '+100', 0.2, 3, z);
    floaters(t, 19.9, 21.6, anchors.villagers[1], '+100', 0.2, 4, z);

    // --- flying resources ---------------------------------------------------
    const stackTop = (j, ts) => project(king.x, 1.0 + carriedPlanks(ts) * 0.11 + carriedMeat(ts) * 0.14, king.z);
    // Logs leave the carried stack and drop into the loose bundle of posts that travels with the builder.
    const toClump = (...ids) => (j) => {
      const c = fence.clumps[ids[j % ids.length]];
      const p = c.pos(clamp(t, c.t0 + 0.01, c.t1));
      return project(p[0], 0.7, p[1]);
    };
    flyers(t, 4.42, 5.1, 12, stackTop, toClump(2), drawLog, 52 * z, 0.3);
    flyers(t, 14.9, 15.24, 16, stackTop, toClump(4), drawLog, 52 * z, 0.3);
    flyers(t, 24.3, 24.72, 20, stackTop, toClump(5, 6), drawLog, 52 * z, 0.3);
    const shedPt = () => project(anchors.shed.x + 0.6, 0.9, anchors.shed.z);
    // Steaks burst out over the shed as a honeycomb cluster, hang there, then stream to the king.
    {
      const n = 20;
      const [bx, by] = project(anchors.shed.x + 0.9, 1.3, anchors.shed.z + 0.3);
      const kingPt = project(king.x, 1.6, king.z);
      for (let j = 0; j < n; j++) {
        const born = T.meatFly[0] - 0.12 + j * 0.012;
        const leave = lerp(T.meatFly[0] + 0.3, T.meatFly[1], j / (n - 1));
        if (t < born || t > leave + 0.3) continue;
        const row = Math.floor(j / 5);
        const col = j % 5;
        const hx = bx + (col - 2 + (row % 2) * 0.5 - 0.25) * 54 * z;
        const hy = by + (row - 1.5) * 40 * z;
        const grow = popIn(t, born + 0.08, 0.3);
        const u = clamp((t - leave) / 0.3);
        const e = u * u;
        drawSteak(g, lerp(hx, kingPt[0], e), lerp(hy, kingPt[1], e) - Math.sin(Math.PI * u) * 30 * z, 52 * z * grow * (1 - 0.45 * e), '#ffe21a');
      }
    }
    flyers(t, T.feed[0], T.feed[1], 22, (j, ts) => project(king.x, 1.2, king.z),
      (j) => project(anchors.villagers[j % 2].x, 0.5, anchors.villagers[j % 2].z), drawSteak, 44 * z, 0.36);

    // --- rival: emoji, projectiles ------------------------------------------
    const [rx, ry] = head(anchors.rival, 2.3);
    if (t < T.rivalGone) {
      let s = windowPop(t, 0.8, 1.35);
      if (s > 0) drawBang(g, rx + 4 * z, ry - 6 * z, 80 * z * s);
      s = windowPop(t, 5.2, 5.5);
      if (s > 0) drawBang(g, rx + 4 * z, ry - 6 * z, 80 * z * s);
      s = windowPop(t, T.redGone, T.redGone + 0.5);
      if (s > 0) {
        // red starburst badge with white marks
        const bx = rx - 6 * z;
        const by = ry - 34 * z;
        const R = 58 * z * s;
        g.save();
        g.translate(bx, by);
        g.rotate(-0.2);
        g.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const rr = i % 2 ? R * 0.72 : R;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fillStyle = '#e8262c';
        g.strokeStyle = '#8f1218';
        g.lineWidth = 3 * z;
        g.lineJoin = 'round';
        g.stroke();
        g.fill();
        g.fillStyle = '#ffffff';
        for (const ox of [-0.2, 0.2]) {
          g.beginPath();
          g.moveTo((ox - 0.11) * R, -0.5 * R);
          g.lineTo((ox + 0.11) * R, -0.5 * R);
          g.lineTo((ox + 0.05) * R, 0.14 * R);
          g.lineTo((ox - 0.05) * R, 0.14 * R);
          g.closePath();
          g.fill();
          g.beginPath();
          g.arc(ox * R, 0.36 * R, 0.09 * R, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      s = windowPop(t, 5.6, 7.3);
      if (s > 0) drawEmoji(g, rx, ry - 20 * z, 28 * ze * s, 'devil');
      if (t > T.fight[0] && t < T.rivalGone) healthBar(g, rx, ry + 8 * z, 1 - lin(T.fight[0] + 0.3, T.rivalGone, t) * 0.95, '#f0413a', z);
    }
    const kingBody = project(king.x, 0.8, king.z);
    const rivalBody = project(anchors.rival.x, 1.0, anchors.rival.z);
    beam(t, 5.8, 0.18, rivalBody, kingBody, -70);
    beam(t, 6.16, 0.16, rivalBody, kingBody, -80);
    beam(t, 6.48, 0.18, rivalBody, kingBody, -90);
    for (const [ht, dx] of [[5.98, 0], [6.32, 0], [6.66, 0]]) {
      const u = (t - ht) / 0.22;
      if (u >= 0 && u <= 1) {
        g.save();
        g.globalAlpha = 1 - u;
        drawStar(g, kingBody[0] + dx, kingBody[1] - 10, 20 + 34 * u, '#ffffff', 6, 0.45);
        g.restore();
      }
    }
    // fight slashes
    for (const [ht, flip] of [[27.5, 1], [28.0, -1], [28.45, 1]]) {
      const u = (t - ht) / 0.22;
      if (u < 0 || u > 1) continue;
      g.save();
      g.globalAlpha = 1 - u * u;
      g.translate(rivalBody[0], rivalBody[1]);
      g.scale(flip, 1);
      g.lineCap = 'round';
      for (const [w, c] of [[10, 'rgba(180,110,255,0.6)'], [4, '#ffffff']]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.arc(-6, 6, 34, -2.4 + u * 1.2, -0.3 + u * 1.2);
        g.stroke();
      }
      g.restore();
    }
    // smoke where the rival vanishes
    {
      const u = (t - T.rivalGone) / 0.6;
      if (u >= 0 && u <= 1) {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          puff(rivalBody[0] + Math.cos(a) * 22 * u * (1 + (i % 2)), rivalBody[1] - 8 - u * 22 + Math.sin(a) * 14 * u, 16 + 26 * u, 0.85 * (1 - u), '150,150,160');
        }
      }
    }

    // --- king: marks, emoji, health -----------------------------------------
    let s = Math.max(windowPop(t, 0.8, 1.35), windowPop(t, 5.95, 6.35));
    if (s > 0) drawBang(g, kx + 8 * z, ky - 8 * z, 84 * z * s);
    s = windowPop(t, 11.5, 12.0);
    if (s > 0 && t < 11.95) drawBang(g, kx + 6 * z, ky - 16 * z, 88 * z * s);
    s = windowPop(t, 11.95, 12.45);
    if (s > 0) drawBang(g, kx + 6 * z, ky - 16 * z, 88 * z * s, '#e3202a', 2);
    s = windowPop(t, 6.7, 7.5);
    if (s > 0) drawEmoji(g, kx, ky - 22 * z, 28 * ze * s, 'scared');
    s = windowPop(t, 7.55, 9.0);
    if (s > 0) drawEmoji(g, kx + 4 * z, ky - 20 * z, 28 * ze * s, 'angry');
    s = windowPop(t, 26.55, 27.55);
    if (s > 0) drawEmoji(g, kx, ky - 20 * z, 28 * ze * s, 'smile');
    s = windowPop(t, 28.6, 29.3);
    if (s > 0) {
      drawEmoji(g, kx, ky - 20 * z, 28 * ze * s, 'laugh');
      for (const sp of anchors.soldiers) {
        const [sx, sy] = head(sp, 2.0);
        drawEmoji(g, sx, sy - 18 * z, 27 * ze * s, 'laugh');
      }
    }
    if (t > 5.9 && t < 7.5) healthBar(g, kx, ky + 8 * z, t < 5.98 ? 1 : t < 6.32 ? 0.8 : t < 6.66 ? 0.6 : 0.42, '#52e04a', z);
    if (t > T.fight[0] && t < T.rivalGone) {
      healthBar(g, kx, ky + 8 * z, 0.9, '#52e04a', z);
      for (const sp of anchors.soldiers) {
        const [sx, sy] = head(sp, 2.0);
        healthBar(g, sx, sy + 8 * z, 0.85, '#52e04a', z);
      }
    }

    // --- villagers -------------------------------------------------------------
    const va = anchors.villagers;
    const vmid = project((va[0].x + va[1].x) / 2, 0.9, (va[0].z + va[1].z) / 2);
    s = windowPop(t, T.helpBubble[0], T.helpBubble[1]);
    if (s > 0) {
      // Red shout: lettering on a slight arc with two long wedges converging on the villagers.
      const wob = 1 + Math.sin(t * 22) * 0.03;
      g.save();
      g.translate(vmid[0] + 18 * z, vmid[1] - 96 * z);
      g.scale(s * z * wob, s * z * wob);
      g.lineJoin = 'round';
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx * 118, -6);
        g.lineTo(sx * 92, -14);
        g.lineTo(sx * 34, 78);
        g.closePath();
        g.lineWidth = 5;
        g.strokeStyle = '#4a0d10';
        g.stroke();
        g.fillStyle = '#e3202a';
        g.fill();
      }
      g.font = `900 46px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const chars = ['救', '救', '我', '!'];
      chars.forEach((ch, i) => {
        const u = i - 1.5;
        g.save();
        g.translate(u * 46 - (i === 3 ? 8 : 0), -24 + u * u * 5);
        g.rotate(u * 0.07);
        g.lineWidth = 9;
        g.strokeStyle = '#4a0d10';
        g.strokeText(ch, 0, 0);
        g.fillStyle = '#e3202a';
        g.fillText(ch, 0, 0);
        g.restore();
      });
      g.restore();
    }
    va.forEach((p, i) => {
      const [x, y] = project(p.x, 1.0, p.z);
      const bx = x - (18 - i * 78) * z;
      const by = y - (92 - i * 56) * z;
      const k = windowPop(t, T.hungry + i * 0.08, T.transform[0] - 0.05) * z;
      if (k > 0) {
        const fed = t > T.feed[0] + 0.55 + i * 0.35;
        bubble(g, bx, by, 40 * k, fed ? '#3fd45a' : '#ffffff');
        drawStomach(g, bx, by, 46 * k);
        if (fed) tick(g, bx + 18 * k, by + 16 * k, 26 * k);
        else if (t < T.feed[0]) drawBang(g, bx + 33 * k, by - 22 * k, 34 * k);
      }
      // light pillar on transformation
      const u = lin(T.transform[0], T.transform[1], t);
      if (u > 0 && u < 1) {
        const a = Math.sin(Math.PI * u);
        g.save();
        g.globalCompositeOperation = 'lighter';
        const grad = g.createLinearGradient(0, y - 120 * z, 0, y + 30 * z);
        grad.addColorStop(0, 'rgba(150,220,255,0)');
        grad.addColorStop(0.7, `rgba(170,230,255,${0.75 * a})`);
        grad.addColorStop(1, `rgba(255,255,255,${0.9 * a})`);
        g.fillStyle = grad;
        g.fillRect(x - 24 * z, y - 120 * z, 48 * z, 150 * z);
        puff(x, y + 6, 54 * z, 0.7 * a, '200,240,255');
        g.restore();
      }
      const sg = windowPop(t, T.sigh[0] + i * 0.15, T.sigh[1]);
      if (sg > 0) {
        g.save();
        g.translate(x + (44 - i * 10) * z, y - (70 - i * 14) * z);
        g.scale(sg * z * 1.6, sg * z * 1.6);
        g.fillStyle = '#ffffff';
        roundRect(g, -24, -10, 48, 20, 9);
        g.fill();
        g.fillStyle = '#3a342e';
        g.font = `700 12px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('呼…', 0, 0);
        g.restore();
      }
    });

    // --- tracks ----------------------------------------------------------------
    sparkleTrail(t, T.millTrack[0], T.millTrack[1], anchors.millTrack, 61);
    sparkleTrail(t, T.goldTrack[0], T.goldTrack[1], anchors.goldTrack, 62);

    // --- hall bubble -------------------------------------------------------------
    const [hx, hy] = project(anchors.hall.x, 3.9, anchors.hall.z);
    s = windowPop(t, T.hallBubble[0], T.hallBubble[1]);
    if (s > 0) {
      g.save();
      g.translate(hx, hy - 30 * z);
      g.scale(s * z * 1.75, s * z * 1.75);
      const paid = t > 30.82; // the bubble turns green once the hall has all it asked for
      g.fillStyle = paid ? '#62d64c' : '#ffffff';
      roundRect(g, -24, -24, 48, 48, 9);
      g.fill();
      g.beginPath();
      g.moveTo(-8, 23);
      g.lineTo(0, 34);
      g.lineTo(8, 23);
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(60,40,30,0.35)';
      roundRect(g, -24, -24, 48, 48, 9);
      g.stroke();
      drawLog(g, -3, 5, 26);
      drawNugget(g, 7, -2, 22);
      // green arrow
      g.fillStyle = '#32c94a';
      g.beginPath();
      g.moveTo(15, -30);
      g.lineTo(27, -16);
      g.lineTo(20, -16);
      g.lineTo(20, -6);
      g.lineTo(10, -6);
      g.lineTo(10, -16);
      g.lineTo(3, -16);
      g.closePath();
      g.fill();
      g.restore();
      if (t < 30.82) drawBang(g, hx + 50 * s * z, hy - 62 * s * z, 44 * s * z);
      else tick(g, hx + 44 * s * z, hy - 74 * s * z, 30 * s * z, '#2fbf3f');
    }

    // --- white flash as each city house pops up ---------------------------------------------
    for (const h of anchors.housePops) {
      const u = (t - h.t) / 0.24;
      if (u < 0 || u > 1) continue;
      const [px, py] = project(h.x, 0.5, h.z);
      puff(px, py, 30 * z * (0.7 + 0.6 * u), 0.95 * (1 - u) ** 0.7, '255,255,255');
    }

    // --- upgrade light: a ring of thin golden shafts shooting up round the hall, then sparks -----
    {
      const u = lin(T.flames[0], T.flames[1], t);
      if (u > 0 && u < 1) {
        const a = Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7;
        const rand = rng(77);
        g.save();
        g.globalCompositeOperation = 'lighter';
        const [fx, fy] = project(anchors.hall.x, 0.6, anchors.hall.z);
        puff(fx, fy - 30 * z, 190 * z, 0.5 * a, '255,196,70');
        for (let i = 0; i < 64; i++) {
          const ang = rand() * Math.PI * 2;
          const rad = 1.3 + rand() * 1.0;
          const [bx, by] = project(anchors.hall.x + Math.cos(ang) * rad * 1.25, 0, anchors.hall.z + Math.sin(ang) * rad);
          const flick = 0.55 + 0.45 * Math.sin(t * 40 + i * 2.7);
          const hgt = (90 + rand() * 230) * z * (0.35 + 0.85 * u) * flick;
          const w = (9 + rand() * 20) * z;
          const rise = u * (40 + rand() * 90) * z;
          const grad = g.createLinearGradient(0, by - rise, 0, by - rise - hgt);
          grad.addColorStop(0, 'rgba(255,170,30,0)');
          grad.addColorStop(0.22, `rgba(255,206,70,${0.8 * a})`);
          grad.addColorStop(0.55, `rgba(255,240,170,${0.62 * a})`);
          grad.addColorStop(1, 'rgba(255,230,120,0)');
          g.fillStyle = grad;
          g.fillRect(bx - w / 2, by - rise - hgt, w, hgt);
        }
        g.restore();
      }
      const v = lin(T.flames[0] + 0.25, T.flames[1] + 0.35, t);
      if (v > 0 && v < 1) {
        const rand = rng(78);
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 22; i++) {
          const ang = rand() * Math.PI * 2;
          const rad = 1.3 + rand() * 1.4;
          const [bx, by] = project(anchors.hall.x + Math.cos(ang) * rad * 1.25, 0.2 + rand() * 1.2 + v * 0.8, anchors.hall.z + Math.sin(ang) * rad);
          const al = Math.sin(Math.PI * v) * (0.5 + 0.5 * Math.sin(t * 30 + i));
          puff(bx, by, (5 + rand() * 4) * z, 0.9 * al, '255,236,150');
        }
        g.restore();
      }
    }
  }

  // --- end card ---------------------------------------------------------------
  function endCard(t, end) {
    // dust where pieces land
    for (const d of end.dust) {
      const u = (t - d.t) / d.dur;
      if (u < 0 || u > 1) continue;
      const [x, y] = project(d.x, d.y, d.z);
      for (let i = 0; i < d.n; i++) {
        const a = (i / d.n) * Math.PI * 2 + d.t;
        const spread = d.size * (0.35 + u);
        puff(x + Math.cos(a) * spread * 1.5, y - Math.abs(Math.sin(a)) * spread * 0.55 - u * 12, d.size * (0.6 + u * 0.9), 0.55 * (1 - u), '226,220,210');
      }
    }
    // title lettering drops in one character at a time
    const lands = [38.7, 38.78, 38.86, 38.95];
    const chars = lands.map((lt) => {
      const fall = lin(lt - 0.17, lt, t);
      if (fall <= 0) return { alpha: 0, dy: 0, sx: 1, sy: 1 };
      const dy = -(1 - fall * fall) * 330;
      const b = clamp((t - lt) / 0.32);
      const squash = t >= lt ? Math.sin(b * Math.PI * 2.2) * (1 - b) * 0.26 : 0;
      return { alpha: 1, dy, sx: 1 + squash, sy: 1 - squash };
    });
    drawTitle(g, 362, 242, 130, chars);
    lands.forEach((lt, i) => {
      const u = (t - lt) / 0.22;
      if (u < 0 || u > 1) return;
      g.save();
      g.globalAlpha = (1 - u) * 0.9;
      drawStar(g, 362 + (i - 1.5) * 121, 242 + 46, 30 + 70 * u, '#fff7c8', 8, 0.5);
      g.restore();
    });
  }

  function render(t, { camera: cam, anchors, fence, end }) {
    camera = cam;
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    g.clearRect(0, 0, W, H);
    if (t < CUT) {
      worldEffects(t, anchors, fence);
      hudRow(0, 1, drawLog, wood(t));
      hudRow(1, lin(MEAT_ROW_T, MEAT_ROW_T + 0.2, t), drawSteak, meat(t));
      hudRow(2, lin(GOLD_ROW_T, GOLD_ROW_T + 0.2, t), drawNugget, gold(t));
      drawTitle(g, 566, 72, 50);
    } else {
      endCard(t, end);
    }
    legal();
  }

  return { render };
}
