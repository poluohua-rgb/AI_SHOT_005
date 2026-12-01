import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

export const COLORS = {
  sand: 0xe6ae6c,
  water: 0x3fa9e0,
  foam: 0xdaf3ff,
  logSide: 0xb27c50,
  logTop: 0xeed5b8,
  bandBlue: 0x2468e8,
  bandRed: 0xe0262c,
  roofBlue: 0x2a66dc,
  roofBlueDark: 0x1c4cb8,
  roofWood: 0xb98250,
  wall: 0xf0dfc4,
  wood: 0xc08a58,
  woodDark: 0x8a5a3c,
  woodPale: 0xdcb07a,
  gold: 0xffcd2a,
  goldDark: 0xe39a12,
  stone: 0xa9adb6,
  stoneDark: 0x6f7480,
  stoneWhite: 0xe2e0dc,
  sandstone: 0xe9bd7c,
  skin: 0xf6c9a2,
  cloth: 0xe6d6b8,
  blue: 0x2b6bea,
  red: 0xe2302e,
  white: 0xfbfbf8,
  steel: 0xc3cad6,
  grassDry: 0xb18b46,
  green: 0x4fb84a,
  outline: 0x3a2418,
};

// ---------------------------------------------------------------------------
// Materials: Lambert with a soft rim light and darkening toward the ground,
// which gives the toy-like, baked-shading look without any image assets.
// ---------------------------------------------------------------------------
function toyCompile(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vToyY;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 toyPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        toyPos = instanceMatrix * toyPos;
      #endif
      vToyY = ( modelMatrix * toyPos ).y;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vToyY;')
    .replace('#include <opaque_fragment>', `
      float toyAo = mix( 0.6, 1.0, smoothstep( -0.05, 0.75, vToyY ) );
      float toyRim = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 3.0 );
      outgoingLight = outgoingLight * toyAo + toyRim * 0.22 * ( 0.35 + 0.65 * diffuseColor.rgb ) * vec3( 1.0, 0.95, 0.82 );
      #include <opaque_fragment>`);
}

export function toy(material) {
  material.onBeforeCompile = toyCompile;
  return material;
}

const materials = new Map();
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (!materials.has(key)) {
    materials.set(key, toy(new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts })));
  }
  return materials.get(key);
}
/** Smooth-shaded variant for rounded shapes. */
export const smat = (color, opts = {}) => mat(color, { flatShading: false, ...opts });

function shadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

/** Box with softened edges. */
export function rbox(w, h, d, color, x = 0, y = 0, z = 0, r = null, opts) {
  const rad = r ?? Math.min(w, h, d) * 0.22;
  const m = shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, rad), smat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function cyl(rTop, rBottom, h, color, x = 0, y = 0, z = 0, seg = 10, opts) {
  const m = shadow(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function cone(r, h, color, x = 0, y = 0, z = 0, seg = 8, opts) {
  const m = shadow(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function ball(r, color, x = 0, y = 0, z = 0, detail = 1, opts) {
  const m = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

/** Smooth sphere. */
export function sphere(r, color, x = 0, y = 0, z = 0, opts) {
  const m = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), smat(color, opts)));
  m.position.set(x, y, z);
  return m;
}

export function rock(r, color, x = 0, y = 0, z = 0, seed = 1, opts) {
  const geo = new THREE.DodecahedronGeometry(r, 0);
  const rand = rng(seed);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.82 + rand() * 0.36;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = shadow(new THREE.Mesh(geo, mat(color, opts)));
  m.position.set(x, y, z);
  m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
  return m;
}

/** Gable prism: ridge runs along z. */
export function gable(w, h, d, color, x = 0, y = 0, z = 0) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = shadow(new THREE.Mesh(geo, mat(color)));
  m.position.set(x, y, z);
  return m;
}

/** Flat extruded outline (faces +z), from [[x, y], ...]. */
export function plate(points, depth, color, opts) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shadow(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat(color, opts)));
}

const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};
const at = (obj, x, y, z) => {
  obj.position.set(x, y, z);
  return obj;
};

// ---------------------------------------------------------------------------
// Procedural textures (drawn here on canvases)
// ---------------------------------------------------------------------------
function canvasTexture(size, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let brickTex = null;
function brickTexture() {
  if (brickTex) return brickTex;
  brickTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#9d9a98';
    g.fillRect(0, 0, s, s);
    const rand = rng(12);
    const rows = 4;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? s / 4 : 0;
      for (let i = -1; i < 2; i++) {
        const x = i * (s / 2) + off;
        const v = 232 + Math.floor(rand() * 20);
        g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        g.fillRect(x + 3, r * rh + 3, s / 2 - 6, rh - 6);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x + 3, r * rh + 3, s / 2 - 6, 3);
      }
    }
  });
  return brickTex;
}

let plankTex = null;
function plankTexture() {
  if (plankTex) return plankTex;
  plankTex = canvasTexture(128, (g, s) => {
    const rand = rng(4);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const v = 225 + Math.floor(rand() * 30);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((i * s) / n, 0, s / n, s);
      g.fillStyle = 'rgba(70,40,20,0.5)';
      g.fillRect((i * s) / n, 0, 3, s);
      g.fillStyle = 'rgba(120,80,50,0.18)';
      for (let k = 0; k < 3; k++) g.fillRect((i * s) / n + 6 + rand() * (s / n - 12), rand() * s, 2, 14 + rand() * 30);
    }
  });
  return plankTex;
}

/** Box whose texture repeats every `tile` world units instead of stretching. */
function tbox(w, h, d, texture, tile, color, x = 0, y = 0, z = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  const key = `tex|${texture.uuid}|${color}`;
  if (!materials.has(key)) materials.set(key, toy(new THREE.MeshLambertMaterial({ color, map: texture })));
  const m = shadow(new THREE.Mesh(geo, materials.get(key)));
  m.position.set(x, y, z);
  return m;
}
export const brickBox = (w, h, d, x, y, z, color = 0xffffff, tile = 0.62) => tbox(w, h, d, brickTexture(), tile, color, x, y, z);
export const plankBox = (w, h, d, color, x, y, z, tile = 0.8) => tbox(w, h, d, plankTexture(), tile, color, x, y, z);

/** A flat panel made of separate boards running along z. */
function boards(w, d, colors, n, thick = 0.07) {
  const g = new THREE.Group();
  const bw = w / n;
  for (let i = 0; i < n; i++) {
    const len = d * (0.96 + ((i * 37) % 5) * 0.012);
    g.add(box(bw - 0.025, thick, len, colors[i % colors.length], -w / 2 + (i + 0.5) * bw, 0, 0));
  }
  return g;
}

const BLUE_BOARDS = [0x2a66dc, 0x2f6fe6, 0x245acc];
const WOOD_BOARDS = [0xb98250, 0xc48c58, 0xad7646];
const RED_BOARDS = [0xd8342e, 0xe24038, 0xc82a26];

/**
 * Pitched board roof: ridge along z, eaves at +-w/2.
 * `rise` is the ridge height above the eaves.
 */
function pitchRoof(w, d, rise, colors, ridgeColor = COLORS.woodPale, n = 4) {
  const g = new THREE.Group();
  const slope = Math.hypot(w / 2, rise) + 0.12;
  const angle = Math.atan2(rise, w / 2);
  for (const sx of [-1, 1]) {
    const panel = boards(d, slope, colors, n);
    // boards() lays planks along z; turn them so they run down the slope
    panel.rotation.y = Math.PI / 2;
    const pivot = new THREE.Group();
    pivot.add(panel);
    panel.position.x = (sx * slope) / 2 - sx * 0.02;
    pivot.rotation.z = -sx * angle;
    pivot.position.y = rise;
    g.add(pivot);
  }
  g.add(box(0.11, 0.1, d + 0.16, ridgeColor, 0, rise + 0.05, 0));
  return g;
}

/** Four-sided stepped roof (two shingle tiers). */
function hipRoof(half, height, color = COLORS.roofBlue, dark = COLORS.roofBlueDark) {
  const g = new THREE.Group();
  const r = half * Math.SQRT2;
  const lower = cyl(r * 0.62, r, height * 0.45, dark, 0, height * 0.225, 0, 4);
  const upper = cyl(0.03, r * 0.72, height * 0.62, color, 0, height * 0.45 + height * 0.3, 0, 4);
  lower.rotation.y = upper.rotation.y = Math.PI / 4;
  g.add(lower, upper);
  return g;
}

/** Crown badge (flat, faces +z). */
export function crownEmblem(size, color = COLORS.gold) {
  const s = size;
  const m = plate([
    [-0.5 * s, -0.3 * s], [0.5 * s, -0.3 * s], [0.5 * s, 0.36 * s], [0.3 * s, 0.36 * s], [0.3 * s, 0.1 * s],
    [0.13 * s, 0.1 * s], [0.13 * s, 0.36 * s], [-0.13 * s, 0.36 * s], [-0.13 * s, 0.1 * s], [-0.3 * s, 0.1 * s],
    [-0.3 * s, 0.36 * s], [-0.5 * s, 0.36 * s],
  ], 0.05, color, { emissive: 0x3a2600 });
  const g = new THREE.Group();
  g.add(m);
  return g;
}

function lantern() {
  const g = new THREE.Group();
  g.add(box(0.07, 0.6, 0.07, COLORS.woodDark, 0, 0.3, 0));
  g.add(box(0.26, 0.05, 0.07, COLORS.woodDark, 0.1, 0.6, 0));
  g.add(box(0.14, 0.18, 0.14, 0xffd070, 0.2, 0.48, 0, { emissive: 0xc07a10 }));
  g.add(box(0.18, 0.04, 0.18, 0x4a4038, 0.2, 0.58, 0));
  return g;
}

function ladder(len = 1.2) {
  const g = new THREE.Group();
  for (const x of [-0.14, 0.14]) g.add(box(0.05, len, 0.05, COLORS.wood, x, len / 2, 0));
  for (let i = 0; i < 5; i++) g.add(box(0.3, 0.045, 0.045, COLORS.woodPale, 0, 0.14 + i * (len / 5.2), 0));
  return g;
}

// ---------------------------------------------------------------------------
// Figures: original stubby toy people with a dark outline
// ---------------------------------------------------------------------------
const outlineMat = new THREE.MeshBasicMaterial({ color: COLORS.outline, side: THREE.BackSide });
function addOutline(mesh, thick = 0.022) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  mesh.geometry.boundingBox.getSize(size);
  mesh.geometry.boundingBox.getCenter(center);
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  const sx = 1 + (2 * thick) / Math.max(0.02, size.x);
  const sy = 1 + (2 * thick) / Math.max(0.02, size.y);
  const sz = 1 + (2 * thick) / Math.max(0.02, size.z);
  o.scale.set(sx, sy, sz);
  o.position.set(center.x * (1 - sx), center.y * (1 - sy), center.z * (1 - sz));
  o.userData.outline = true;
  mesh.add(o);
}

export function makeFigure({
  body = COLORS.cloth,
  sleeves = null,
  legs = 0x6b5038,
  boots = 0x5a3a24,
  skin = COLORS.skin,
  hair = null,
  cape = null,
  crown = false,
  shoulders = null,
  helmet = null,
  moustache = null,
  gloves = null,
  bib = null,
  emblem = null,
  belt = 0x6b4a2e,
  scale = 1,
  outline = true,
} = {}) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const own = new Map();
  const m = (color, smooth = true) => {
    const key = `${color}|${smooth}`;
    if (!own.has(key)) own.set(key, toy(new THREE.MeshLambertMaterial({ color, flatShading: !smooth })));
    return own.get(key);
  };
  const paint = (mesh, color, smooth = true) => {
    mesh.material = m(color, smooth);
    return mesh;
  };
  const rb = (w, h, d, color, x, y, z, r) => paint(rbox(w, h, d, color, x, y, z, r), color);

  const mkLimb = (x, y, parts) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(...parts);
    rig.add(pivot);
    return pivot;
  };
  const legL = mkLimb(-0.115, 0.27, [rb(0.19, 0.2, 0.21, legs, 0, -0.09, 0), rb(0.21, 0.11, 0.27, boots, 0, -0.215, 0.025)]);
  const legR = mkLimb(0.115, 0.27, [rb(0.19, 0.2, 0.21, legs, 0, -0.09, 0), rb(0.21, 0.11, 0.27, boots, 0, -0.215, 0.025)]);

  const torso = new THREE.Group();
  torso.position.y = 0.27;
  rig.add(torso);
  torso.add(rb(0.47, 0.38, 0.33, body, 0, 0.19, 0, 0.1));
  torso.add(rb(0.49, 0.07, 0.35, belt, 0, 0.05, 0, 0.03));
  if (bib !== null) {
    torso.add(rb(0.3, 0.2, 0.06, bib, 0, 0.2, 0.16, 0.025));
    for (const sx of [-1, 1]) {
      torso.add(rb(0.07, 0.2, 0.36, bib, sx * 0.13, 0.31, 0, 0.03));
      torso.add(paint(sphere(0.028, 0xdfe4ec, sx * 0.1, 0.27, 0.195), 0xdfe4ec));
    }
    torso.add(rb(0.1, 0.09, 0.05, 0xdfe4ec, 0, 0.05, 0.17, 0.02));
  }
  if (emblem !== null) torso.add(rb(0.14, 0.14, 0.04, emblem, 0, 0.22, 0.165, 0.02));

  const sleeve = sleeves ?? body;
  const hand = gloves ?? skin;
  const armParts = () => [rb(0.14, 0.26, 0.16, sleeve, 0, -0.1, 0, 0.06), paint(sphere(0.085, hand, 0, -0.26, 0), hand)];
  const armL = mkLimb(-0.31, 0.6, armParts());
  const armR = mkLimb(0.31, 0.6, armParts());
  if (shoulders !== null) {
    for (const sx of [-1, 1]) torso.add(rb(0.22, 0.13, 0.27, shoulders, sx * 0.3, 0.37, 0, 0.05));
  }

  // big round head
  const head = new THREE.Group();
  head.position.y = 0.63;
  rig.add(head);
  const skull = paint(sphere(0.3, skin, 0, 0.27, 0), skin);
  skull.scale.set(1.06, 0.94, 1.0);
  head.add(skull);
  for (const sx of [-1, 1]) {
    const eye = paint(sphere(0.035, 0x2a1c14, sx * 0.115, 0.27, 0.275), 0x2a1c14);
    eye.scale.set(1, 1.35, 0.6);
    eye.userData.noOutline = true;
    head.add(eye);
  }
  if (moustache !== null) {
    for (const sx of [-1, 1]) {
      const mo = rb(0.16, 0.085, 0.08, moustache, sx * 0.075, 0.17, 0.285, 0.035);
      mo.rotation.z = sx * -0.25;
      mo.userData.noOutline = true;
      head.add(mo);
    }
    const nose = paint(sphere(0.045, 0xf0a988, 0, 0.225, 0.3), 0xf0a988);
    nose.userData.noOutline = true;
    head.add(nose);
  }
  if (hair !== null) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.325, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), m(hair));
    cap.castShadow = true;
    cap.scale.set(1.07, 0.98, 1.04);
    cap.position.set(0, 0.275, -0.02);
    cap.rotation.x = -0.42;
    cap.userData.noOutline = true;
    head.add(cap);
    head.add(rb(0.5, 0.1, 0.12, hair, 0, 0.47, 0.2, 0.045));
  }
  if (helmet !== null) {
    const h = paint(cyl(0.2, 0.31, 0.3, helmet, 0, 0.44, 0, 6), helmet, false);
    h.rotation.y = Math.PI / 6;
    head.add(h);
    head.add(paint(cyl(0.2, 0.2, 0.03, 0x8e96a4, 0, 0.6, 0, 6), 0x8e96a4, false));
  }
  if (crown) {
    const c = new THREE.Group();
    c.add(paint(cyl(0.27, 0.235, 0.13, COLORS.gold, 0, 0.065, 0, 10), COLORS.gold, false));
    c.add(paint(cyl(0.21, 0.21, 0.1, 0x9c2a22, 0, 0.1, 0, 10), 0x9c2a22, false));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const t = rb(0.15, 0.15, 0.09, COLORS.gold, Math.cos(a) * 0.235, 0.19, Math.sin(a) * 0.235, 0.025);
      t.rotation.y = -a + Math.PI / 2;
      c.add(t);
    }
    c.position.y = 0.5;
    head.add(c);
  }

  let capeSegs = null;
  if (cape !== null) {
    capeSegs = [];
    let parent = torso;
    const widths = [0.5, 0.6, 0.68, 0.72];
    widths.forEach((w, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, i === 0 ? 0.36 : -0.17, i === 0 ? -0.17 : 0);
      pivot.add(rb(w, 0.2, 0.05, cape, 0, -0.085, -0.01, 0.02));
      parent.add(pivot);
      parent = pivot;
      capeSegs.push(pivot);
    });
    torso.add(rb(0.52, 0.09, 0.37, cape, 0, 0.36, 0, 0.04));
  }

  root.scale.setScalar(scale);
  const flashMats = [...own.values()];
  if (outline) {
    const meshes = [];
    rig.traverse((o) => {
      if (o.isMesh && !o.userData.noOutline) meshes.push(o);
    });
    meshes.forEach((o) => addOutline(o));
  }

  return {
    root,
    rig,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    /** phase = run cycle phase (radians), amount 0..1 */
    pose(phase, amount, extra = {}) {
      const s = Math.sin(phase) * amount;
      const c = Math.cos(phase) * amount;
      legL.rotation.x = s * 1.05 + (extra.legL ?? 0);
      legR.rotation.x = -s * 1.05 + (extra.legR ?? 0);
      legL.position.y = 0.27 + Math.max(0, -c) * 0.07;
      legR.position.y = 0.27 + Math.max(0, c) * 0.07;
      legL.rotation.z = extra.legLz ?? 0;
      legR.rotation.z = extra.legRz ?? 0;
      armL.rotation.x = -s * 0.9 + (extra.armL ?? 0);
      armR.rotation.x = s * 0.9 + (extra.armR ?? 0);
      armL.rotation.z = -0.12 + (extra.armLz ?? 0);
      armR.rotation.z = 0.12 + (extra.armRz ?? 0);
      rig.position.y = Math.abs(Math.sin(phase)) * 0.1 * amount + (extra.lift ?? 0);
      rig.rotation.x = 0.16 * amount + (extra.lean ?? 0);
      rig.rotation.z = extra.tilt ?? 0;
      torso.rotation.y = s * 0.16;
      head.rotation.x = -0.08 * amount + (extra.nod ?? 0);
      head.rotation.z = c * 0.05 + (extra.headTilt ?? 0);
      head.rotation.y = extra.headTurn ?? 0;
      if (capeSegs) {
        capeSegs.forEach((p, i) => {
          const flutter = Math.sin(phase * 2 - i * 0.9) * 0.1 * amount + Math.sin(phase * 0.23 + i) * 0.03;
          p.rotation.x = (i === 0 ? -0.22 : -0.06) - (i === 0 ? 0.75 : 0.12) * amount + flutter + (extra.cape ?? 0) * (i === 0 ? 1 : 0.3);
        });
      }
    },
    flash(k) {
      for (const fm of flashMats) fm.emissive.setScalar(k);
    },
  };
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
export function makeSheep(seed = 1) {
  const g = new THREE.Group();
  const rand = rng(seed);
  const wool = 0xfdfcf8;
  const body = sphere(0.4, wool, 0, 0.4, 0);
  body.scale.set(1.05, 0.88, 1.3);
  g.add(body);
  const puffs = [[-0.2, 0.55, -0.25], [0.22, 0.56, -0.2], [0, 0.62, 0.15], [-0.25, 0.42, 0.3], [0.26, 0.44, 0.28], [0, 0.5, -0.45]];
  for (const [x, y, z] of puffs) g.add(sphere(0.2 + rand() * 0.06, wool, x, y, z));
  g.add(rbox(0.2, 0.2, 0.22, 0x4f4a52, 0, 0.4, 0.58, 0.07));
  for (const sx of [-1, 1]) g.add(rbox(0.07, 0.05, 0.12, 0x4f4a52, sx * 0.14, 0.47, 0.5, 0.02));
  for (const [x, z] of [[-0.18, -0.28], [0.18, -0.28], [-0.18, 0.28], [0.18, 0.28]]) {
    g.add(box(0.08, 0.18, 0.08, 0x4f4a52, x, 0.09, z));
  }
  return g;
}

export function makeDeadTree(h = 2.4, seed = 3) {
  const g = new THREE.Group();
  const rand = rng(seed);
  const color = 0x9a6e4c;
  const trunk = cyl(0.025, 0.16, h, color, 0, h / 2, 0, 6);
  trunk.rotation.z = (rand() - 0.5) * 0.14;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const len = 0.35 + rand() * 0.5;
    const b = cyl(0.015, 0.05, len, color, 0, 0, 0, 5);
    const a = rand() * Math.PI * 2;
    const y = h * (0.25 + rand() * 0.5);
    b.position.set(Math.cos(a) * len * 0.33, y + len * 0.32, Math.sin(a) * len * 0.33);
    b.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
    g.add(b);
  }
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI * 2;
    const r = cyl(0.02, 0.07, 0.5, color, Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22, 5);
    r.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
    g.add(r);
  }
  return g;
}

export function makeCactus(seed = 1) {
  const rand = rng(seed);
  const g = new THREE.Group();
  const c = 0x4a9a5c;
  const h = 1.0 + rand() * 0.6;
  g.add(rbox(0.3, h, 0.3, c, 0, h / 2, 0, 0.13));
  for (const sx of [-1, 1]) {
    if (rand() < 0.25) continue;
    const y = h * (0.35 + rand() * 0.25);
    g.add(rbox(0.3, 0.16, 0.18, c, sx * 0.25, y, 0, 0.07));
    g.add(rbox(0.17, 0.4, 0.18, c, sx * 0.36, y + 0.2, 0, 0.07));
  }
  return g;
}

/** Stilted lookout hut (first hall). Board roofs exist in a timber and a blue set. */
export function makeHut() {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.5, -0.42], [0.5, -0.42], [-0.5, 0.42], [0.5, 0.42]]) {
    g.add(box(0.12, 1.0, 0.12, COLORS.woodDark, x, 0.5, z));
  }
  const brace = box(1.2, 0.07, 0.07, COLORS.woodDark, 0, 0.5, 0.42);
  brace.rotation.z = 0.5;
  g.add(brace);
  g.add(plankBox(1.35, 0.1, 1.15, COLORS.wood, 0, 1.0, 0));
  g.add(rbox(1.02, 1.2, 0.86, COLORS.wall, 0, 1.65, 0, 0.05));
  for (const [x, z] of [[-0.5, 0.42], [0.5, 0.42], [-0.5, -0.42], [0.5, -0.42]]) g.add(box(0.1, 1.24, 0.1, COLORS.wood, x, 1.65, z));
  g.add(box(1.08, 0.09, 0.1, COLORS.wood, 0, 1.1, 0.43), box(1.08, 0.09, 0.1, COLORS.wood, 0, 2.2, 0.43));
  g.add(box(0.26, 0.34, 0.04, 0x5a4636, -0.26, 1.42, 0.45));
  const e = crownEmblem(0.44);
  e.position.set(0.1, 1.72, 0.44);
  g.add(e);

  const roofSet = (colors, ridge) => {
    const r = new THREE.Group();
    const main = pitchRoof(1.9, 1.45, 0.66, colors, ridge, 5);
    main.position.y = 2.2;
    r.add(main);
    // crossed beams at both gable ends
    for (const z of [-0.75, 0.75]) {
      for (const sx of [-1, 1]) {
        const b = box(0.08, 1.42, 0.07, ridge, sx * 0.42, 2.6, z);
        b.rotation.z = sx * 0.965;
        r.add(b);
      }
    }
    // low lean-to roofs on both sides
    for (const sx of [-1, 1]) {
      const lean = boards(1.0, 0.75, colors, 4);
      lean.rotation.y = Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.add(lean);
      pivot.position.set(sx * 0.86, 1.42 - (sx > 0 ? 0.18 : 0), 0.1);
      pivot.rotation.z = -sx * 0.5;
      r.add(pivot);
    }
    return r;
  };
  const roofA = roofSet(WOOD_BOARDS, COLORS.woodDark);
  const roofB = roofSet(BLUE_BOARDS, COLORS.woodPale);
  roofB.visible = false;
  g.add(roofA, roofB);
  for (const sx of [-1, 1]) g.add(box(0.08, 1.1, 0.08, COLORS.woodDark, sx * 1.12, 0.55, 0.38));

  // bundle of logs leaning on the right
  for (let i = 0; i < 4; i++) {
    const l = cyl(0.07, 0.07, 1.25, i % 2 ? 0x9a6238 : 0x8a5630, 1.0 + i * 0.09, 0.55, -0.25 + (i % 2) * 0.14, 6);
    l.rotation.z = -0.28;
    g.add(l);
  }
  const lamp = lantern();
  lamp.position.set(-1.05, 0, 0.75);
  lamp.rotation.y = Math.PI;
  g.add(lamp);

  g.add(cyl(0.035, 0.035, 1.2, COLORS.woodDark, -0.05, 3.4, 0, 5));
  const pennant = new THREE.Group();
  pennant.position.set(-0.05, 3.9, 0);
  const cloth = plate([[0, 0.1], [0.55, 0.04], [0.42, -0.02], [0.55, -0.1], [0, -0.1]], 0.03, 0x57c8f0);
  pennant.add(cloth);
  g.add(pennant);
  return { group: g, roofA, roofB, pennant };
}

/** Stone hall: stage 2 is the base with an open timber frame, stage 3 adds the upper room and roof. */
export function makeBigHall() {
  const g = new THREE.Group();
  const frameCol = 0xe0a550;
  const TOP = 1.1; // height of the stone storey

  // Stage 1: stone storey with a parapet, a lower wing on the right and a wooden door.
  const base = new THREE.Group();
  base.add(box(2.62, 0.14, 2.32, 0x8f8b88, 0, 0.07, 0));
  base.add(brickBox(2.5, TOP, 2.2, 0, TOP / 2, 0));
  base.add(plankBox(2.2, 0.06, 1.9, 0xd9a08a, 0, TOP + 0.01, 0));
  for (const [w, d, x, z] of [[2.5, 0.16, 0, 1.02], [2.5, 0.16, 0, -1.02], [0.16, 2.2, -1.17, 0], [0.16, 2.2, 1.17, 0]]) {
    base.add(box(w, 0.2, d, 0xe4e0da, x, TOP + 0.1, z));
  }
  base.add(brickBox(0.95, 0.72, 1.7, 1.7, 0.36, -0.05));
  base.add(plankBox(0.9, 0.06, 1.6, 0xd9a08a, 1.7, 0.74, -0.05));
  base.add(box(0.5, 0.66, 0.06, 0x8a5a34, -0.55, 0.33, 1.11));
  base.add(box(0.03, 0.66, 0.07, 0x4a2e1c, -0.55, 0.33, 1.115));
  base.add(box(0.62, 0.1, 0.08, 0x6f6a68, -0.55, 0.7, 1.11));
  g.add(base);

  // Stage 2: corner pillars with gold caps, open timber frame, ladder.
  const frame = new THREE.Group();
  for (const [x, z] of [[-1.25, 1.1], [1.25, 1.1], [-1.25, -1.1], [1.25, -1.1]]) {
    frame.add(rbox(0.42, TOP + 0.34, 0.42, COLORS.stoneWhite, x, (TOP + 0.34) / 2, z, 0.05));
    frame.add(rbox(0.5, 0.13, 0.5, 0xdc9a44, x, TOP + 0.38, z, 0.04));
  }
  for (const z of [0.78, -0.86]) {
    frame.add(rbox(0.3, 0.92, 0.3, COLORS.stoneWhite, 2.14, 0.46, z, 0.04));
    frame.add(rbox(0.36, 0.1, 0.36, 0xdc9a44, 2.14, 0.95, z, 0.03));
  }
  for (const [x, z] of [[-0.78, 0.68], [0.78, 0.68], [-0.78, -0.68], [0.78, -0.68]]) frame.add(box(0.2, 1.05, 0.2, frameCol, x, TOP + 0.52, z));
  frame.add(box(1.86, 0.2, 0.24, frameCol, 0, TOP + 1.1, 0.68), box(1.86, 0.2, 0.24, frameCol, 0, TOP + 1.1, -0.68));
  frame.add(box(0.24, 0.2, 1.6, frameCol, 0.78, TOP + 1.1, 0), box(0.24, 0.2, 1.6, frameCol, -0.78, TOP + 1.1, 0));
  const lad = ladder(1.0);
  lad.position.set(2.5, 0, 0.2);
  lad.rotation.y = Math.PI / 2;
  lad.rotation.x = -0.3;
  frame.add(lad);
  g.add(frame);

  // Stage 3: white upper room with the crenel emblem, blue porch over the door, lamp.
  const upper = new THREE.Group();
  upper.add(rbox(1.42, 1.0, 1.22, 0xf3f0ea, 0, TOP + 0.52, 0, 0.04));
  const badge = crownEmblem(0.7, 0x9c9ca6);
  badge.position.set(0, TOP + 0.55, 0.62);
  const badgeGold = crownEmblem(0.74, COLORS.gold);
  badgeGold.position.set(0, TOP + 0.55, 0.63);
  upper.add(badge, badgeGold);
  for (const x of [-0.95, -0.15]) {
    upper.add(box(0.2, 0.18, 0.2, COLORS.stoneWhite, x, 0.09, 1.6));
    upper.add(box(0.12, 0.7, 0.12, 0xc98a48, x, 0.5, 1.6));
  }
  const porch = hipRoof(0.62, 0.6);
  porch.position.set(-0.55, 0.84, 1.45);
  upper.add(porch);
  const lamp = lantern();
  lamp.position.set(-1.75, 0, 1.3);
  upper.add(lamp);
  g.add(upper);

  // Stage 4: pale blue band and the big shingle roof.
  const roof = new THREE.Group();
  roof.add(box(1.62, 0.26, 1.42, 0xbcd6f2, 0, TOP + 1.3, 0));
  roof.add(box(1.8, 0.1, 1.6, frameCol, 0, TOP + 1.46, 0));
  const top = hipRoof(1.2, 1.55, 0x3f8fe8, 0x2f72d0);
  top.position.y = TOP + 1.5;
  roof.add(top);
  roof.add(rbox(0.2, 0.24, 0.2, COLORS.gold, 0, TOP + 3.05, 0, 0.05));
  g.add(roof);
  return { group: g, base, frame, upper, roof, badge, badgeGold };
}

/** City house; `kind` picks one of a few silhouettes. */
export function makeHouse(seed = 1) {
  const rand = rng(seed);
  const g = new THREE.Group();
  const w = 1.15 + rand() * 0.45;
  const d = 1.0 + rand() * 0.35;
  const h = 0.6 + rand() * 0.25;
  g.add(rbox(w, h, d, rand() < 0.6 ? COLORS.wall : 0xe6c79c, 0, h / 2, 0, 0.04));
  g.add(box(w + 0.06, 0.1, d + 0.06, COLORS.wood, 0, 0.05, 0));
  const roof = pitchRoof(w * 1.2, d * 1.18, 0.5 + rand() * 0.2, BLUE_BOARDS, COLORS.woodPale, 4);
  roof.position.y = h - 0.02;
  g.add(roof);
  g.add(box(0.22, 0.32, 0.05, 0x5a4030, (rand() - 0.5) * w * 0.4, 0.16, d / 2 + 0.01));
  g.add(box(0.16, 0.16, 0.05, 0xffd070, w * 0.28, h * 0.6, d / 2 + 0.01, { emissive: 0xa86a10 }));
  if (rand() < 0.5) g.add(box(0.18, 0.4, 0.18, 0x5a5f6c, w * 0.25, h + 0.5, -d * 0.15));
  g.rotation.y = (rand() - 0.5) * 1.6;
  return g;
}

export function makeStall() {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.5, -0.35], [0.5, -0.35], [-0.5, 0.35], [0.5, 0.35]]) g.add(box(0.07, 0.8, 0.07, COLORS.woodDark, x, 0.4, z));
  g.add(box(1.0, 0.3, 0.6, COLORS.wood, 0, 0.25, 0));
  for (let i = 0; i < 6; i++) {
    const s = box(0.2, 0.05, 0.95, i % 2 ? 0xf4f1e6 : 0x58c8b0, -0.5 + (i + 0.5) * 0.2, 0.86, 0);
    s.rotation.x = 0.25;
    g.add(s);
  }
  return g;
}

export function makeSilo() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const leg = box(0.1, 1.3, 0.1, COLORS.woodDark, Math.cos(a) * 0.75, 0.6, Math.sin(a) * 0.75);
    leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    g.add(leg);
  }
  g.add(cyl(0.62, 0.55, 0.9, 0xc98a4a, 0, 1.5, 0, 12));
  g.add(cyl(0.64, 0.64, 0.08, 0x6a5a50, 0, 1.25, 0, 12), cyl(0.66, 0.66, 0.08, 0x6a5a50, 0, 1.78, 0, 12));
  const dome = sphere(0.62, 0x8f96a8, 0, 1.95, 0);
  dome.scale.y = 0.55;
  g.add(dome);
  g.add(cyl(1.0, 1.0, 0.1, 0xd9b27c, 0, 0.05, 0.9, 14));
  return g;
}

export function makeCrops(rows = 2) {
  const g = new THREE.Group();
  const kinds = [[0xe8a030, 0xd88a20], [0xe8a030, 0xd88a20], [0x58b048, 0xe04838], [0x58b048, 0xe04838], [0x58b048, 0xe8c030], [0x4aa040, 0xe04838]].slice(0, rows * 2);
  kinds.forEach(([leaf, fruit], k) => {
    const px = (k % 2) * 1.7 - 0.85;
    const pz = (Math.floor(k / 2) - (rows - 1) / 2) * 1.6;
    g.add(box(1.5, 0.08, 1.3, 0x8a5a3a, px, 0.04, pz));
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        const x = px - 0.55 + i * 0.37;
        const z = pz - 0.42 + j * 0.42;
        g.add(ball(0.16, leaf, x, 0.2, z, 0));
        if ((i + j) % 2 === 0) g.add(ball(0.08, fruit, x + 0.05, 0.32, z + 0.04, 0));
      }
    }
  });
  return g;
}

export function makeGoldRock() {
  const g = new THREE.Group();
  const spots = [
    [0.1, 0.95, -0.25, 1.3, 11], [-1.0, 0.55, 0.3, 0.85, 12], [0.95, 0.6, 0.35, 0.8, 13], [0.0, 0.5, 0.85, 0.75, 14],
    [-0.55, 0.5, 0.95, 0.5, 15], [0.75, 1.35, -0.5, 0.55, 16], [-0.75, 1.2, -0.45, 0.6, 17], [1.55, 0.3, 0.75, 0.38, 18],
    [0.55, 0.3, 1.35, 0.36, 19], [-1.75, 0.2, 1.15, 0.24, 20],
  ];
  for (const [x, y, z, r, s] of spots) g.add(rock(r, COLORS.gold, x, y, z, s, { emissive: 0x6a3400 }));
  const greys = [[-1.65, 0.38, 0.45, 0.58, 21], [-1.3, 0.3, -0.6, 0.46, 22], [1.5, 0.3, -0.5, 0.5, 23], [-0.95, 0.2, 1.45, 0.3, 24], [-2.1, 0.16, -0.1, 0.24, 25]];
  for (const [x, y, z, r, s] of greys) g.add(rock(r, 0x6e7078, x, y, z, s));
  return g;
}

/** Timber shelter at the mine entrance; the board roof is swapped as the owner changes. */
export function makeMineHut() {
  const g = new THREE.Group();
  g.add(box(1.05, 0.95, 0.5, 0x3c3230, 0, 0.47, -0.3));
  for (const x of [-0.56, 0.56]) {
    g.add(box(0.13, 1.05, 0.13, COLORS.wood, x, 0.52, 0.35));
    g.add(box(0.2, 0.16, 0.2, COLORS.stone, x, 0.08, 0.35));
    g.add(box(0.12, 1.3, 0.12, COLORS.wood, x, 0.65, -0.5));
  }
  g.add(box(1.36, 0.12, 0.14, COLORS.woodPale, 0, 1.08, 0.38));
  const roofs = [WOOD_BOARDS, RED_BOARDS, BLUE_BOARDS].map((colors) => {
    const r = new THREE.Group();
    const b = boards(1.3, 1.25, colors, 5, 0.08);
    r.add(b);
    r.add(box(1.4, 0.09, 0.1, COLORS.woodPale, 0, 0.06, 0.25));
    r.position.set(0, 1.26, -0.05);
    r.rotation.x = 0.28;
    g.add(r);
    return r;
  });
  return { group: g, roofs };
}

export function makeShed() {
  const g = new THREE.Group();
  const w = 2.9;
  const d = 1.9;
  g.add(brickBox(w, 0.36, 0.26, 0, 0.18, -d / 2, 0xc9ccd4, 0.45));
  g.add(brickBox(w, 0.36, 0.26, 0, 0.18, d / 2, 0xc9ccd4, 0.45));
  g.add(brickBox(0.26, 0.36, d, -w / 2, 0.18, 0, 0xc9ccd4, 0.45));
  g.add(brickBox(0.26, 0.36, d, w / 2, 0.18, 0, 0xc9ccd4, 0.45));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.34, 0.46, 0.34, 0xb4b8c2, (x * w) / 2, 0.23, (z * d) / 2));
  g.add(box(w - 0.3, 0.06, d - 0.3, 0xdcb86e, 0, 0.04, 0));
  // water trough along the front
  g.add(box(1.55, 0.22, 0.5, 0xb4b8c2, -0.45, 0.13, d / 2 - 0.42));
  g.add(box(1.4, 0.05, 0.36, 0x8fe0fa, -0.45, 0.25, d / 2 - 0.42, { emissive: 0x1a5a70 }));
  // lean-to roof at the back
  for (const [x, z, h] of [[-1.3, -0.85, 1.25], [0.25, -0.85, 1.25], [-1.3, 0.05, 0.95], [0.25, 0.05, 0.95]]) {
    g.add(box(0.1, h, 0.1, COLORS.woodDark, x, h / 2, z));
  }
  const roof = boards(1.95, 1.3, BLUE_BOARDS, 6, 0.08);
  roof.position.set(-0.52, 1.18, -0.4);
  roof.rotation.x = 0.3;
  g.add(roof);
  const ridge = box(2.05, 0.1, 0.12, COLORS.woodPale, -0.52, 1.36, -0.9);
  g.add(ridge);
  const sheep = [];
  for (const [x, z, s] of [[0.15, 0.1, 5], [0.8, -0.2, 6], [0.5, 0.42, 7]]) {
    const sh = makeSheep(s);
    sh.scale.setScalar(0.9);
    sh.position.set(x, 0.05, z);
    sh.rotation.y = s;
    g.add(sh);
    sheep.push(sh);
  }
  g.rotation.y = 0.55;
  return { group: g, sheep };
}

export function makeSawmill() {
  const g = new THREE.Group();
  // bench
  g.add(plankBox(2.2, 0.14, 1.15, COLORS.wood, 0.1, 0.82, 0));
  for (const [x, z] of [[-0.85, -0.47], [1.05, -0.47], [-0.85, 0.47], [1.05, 0.47]]) {
    g.add(box(0.15, 0.82, 0.15, COLORS.woodDark, x, 0.41, z));
  }
  g.add(box(2.0, 0.1, 0.1, COLORS.woodDark, 0.1, 0.32, 0.47), box(2.0, 0.1, 0.1, COLORS.woodDark, 0.1, 0.32, -0.47));
  g.add(plankBox(1.0, 0.1, 0.9, COLORS.woodPale, 0.75, 0.96, 0));
  // saw blade with big teeth
  const blade = new THREE.Group();
  const teeth = 12;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.72) / teeth) * Math.PI * 2;
    pts.push([Math.cos(a0) * 0.86, Math.sin(a0) * 0.86], [Math.cos(a1) * 1.16, Math.sin(a1) * 1.16]);
  }
  const disc = plate(pts, 0.07, 0xb9c1ce);
  disc.position.z = -0.035;
  blade.add(disc);
  const inner = cyl(0.62, 0.62, 0.09, 0xd9dee8, 0, 0, 0, 20);
  inner.rotation.x = Math.PI / 2;
  blade.add(inner);
  const hub = cyl(0.17, 0.17, 0.16, 0x70788a, 0, 0, 0, 8);
  hub.rotation.x = Math.PI / 2;
  blade.add(hub);
  blade.position.set(-0.45, 1.12, 0.05);
  blade.scale.setScalar(0.8);
  g.add(blade);
  // small gear under the bench
  const gear = cyl(0.3, 0.3, 0.1, 0x8a92a2, -0.75, 0.42, 0.62, 8);
  gear.rotation.x = Math.PI / 2;
  g.add(gear);
  // tall stakes around the mill
  const stakes = [[-1.75, -0.2, 2.6], [-1.5, -0.95, 3.0], [-0.7, -1.2, 2.3], [-1.9, 0.75, 2.2], [0.2, -1.25, 2.7], [1.2, 1.15, 2.1], [-1.0, 1.25, 1.8]];
  stakes.forEach(([x, z, h], i) => {
    const st = makeDeadTree(h, 70 + i);
    st.position.set(x, 0, z);
    g.add(st);
  });
  const roof = new THREE.Group();
  const slab = boards(1.5, 1.6, BLUE_BOARDS, 5, 0.08);
  slab.rotation.y = Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.add(slab);
  pivot.position.set(0.95, 1.5, 0);
  pivot.rotation.z = -0.3;
  roof.add(pivot);
  roof.add(box(0.12, 0.12, 1.6, COLORS.woodPale, 0.35, 1.78, 0));
  roof.add(box(0.1, 1.2, 0.1, COLORS.woodDark, 1.6, 0.6, 0.6), box(0.1, 1.2, 0.1, COLORS.woodDark, 1.6, 0.6, -0.6));
  g.add(roof);
  g.rotation.y = -0.7;
  return { group: g, blade, roof };
}

/** Bridge of planks across the river. */
export function makeBridge(len = 4.6, width = 2.2) {
  const g = new THREE.Group();
  const n = 11;
  for (let i = 0; i < n; i++) {
    const p = box(len / n - 0.04, 0.12, width * (0.97 + (i % 3) * 0.02), [0xb07a54, 0xbc8660, 0xa87250][i % 3], -len / 2 + (i + 0.5) * (len / n), 0.2, 0);
    g.add(p);
  }
  for (const z of [-1, 1]) {
    g.add(box(len + 0.2, 0.12, 0.14, COLORS.woodDark, 0, 0.32, (z * width) / 2));
    for (const x of [-1, 1]) g.add(box(0.18, 0.5, 0.18, COLORS.woodDark, (x * len) / 2, 0.25, (z * width) / 2));
  }
  return g;
}

/** Square city-wall tower. */
export function makeWallTower() {
  const g = new THREE.Group();
  g.add(brickBox(1.05, 2.0, 1.05, 0, 1.0, 0, 0xd6d8e0, 0.6));
  g.add(box(1.25, 0.2, 1.25, 0xb9bcc8, 0, 2.05, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.36, 0.34, 0.36, 0xe4e6ee, x * 0.46, 2.3, z * 0.46));
  g.add(box(0.7, 0.1, 0.7, 0x4a4650, 0, 2.18, 0));
  g.add(box(0.22, 0.9, 0.04, COLORS.roofBlue, 0, 1.25, 0.54));
  return g;
}

/** Straight city-wall section of the given length (along x). */
export function makeWallSegment(len) {
  const g = new THREE.Group();
  g.add(brickBox(len, 1.3, 0.55, 0, 0.65, 0, 0xd2d4dc, 0.6));
  const n = Math.max(3, Math.round(len / 0.75));
  for (let j = 0; j < n; j++) g.add(box((len / n) * 0.55, 0.26, 0.6, 0xe4e6ee, -len / 2 + (j + 0.5) * (len / n), 1.43, 0));
  for (let j = 0; j < 3; j++) g.add(box(0.12, 0.5, 0.04, 0x3a3a48, -len / 3 + j * (len / 3), 0.55, 0.29));
  return g;
}

export { group, at, boards, pitchRoof, hipRoof, lantern, BLUE_BOARDS, WOOD_BOARDS };
