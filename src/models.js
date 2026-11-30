import * as THREE from 'three';
import { rng } from './util.js';

export const COLORS = {
  sand: 0xe8af6e,
  water: 0x4aa3e0,
  foam: 0xd8f1ff,
  logSide: 0xc08f62,
  logTop: 0xecd9c4,
  bandBlue: 0x1f55cf,
  bandRed: 0xd3242c,
  roofBlue: 0x1c4fd0,
  roofBlueDark: 0x143a9e,
  roofWood: 0xa9744a,
  wall: 0xf1e6d2,
  wood: 0xb98656,
  woodDark: 0x8a6247,
  gold: 0xf6cb2c,
  goldDark: 0xd99a12,
  stone: 0x9aa0aa,
  stoneDark: 0x6b6f78,
  sandstone: 0xe6c79a,
  skin: 0xf3c9a0,
  cloth: 0xd9c7a6,
  blue: 0x2a5fe0,
  red: 0xd8262e,
  white: 0xfafafa,
  steel: 0xb9c0cc,
  grassDry: 0xb18b46,
  green: 0x4fb84a,
};

const materials = new Map();
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts }));
  }
  return materials.get(key);
}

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

export function rock(r, color, x = 0, y = 0, z = 0, seed = 1) {
  const geo = new THREE.DodecahedronGeometry(r, 0);
  const rand = rng(seed);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.82 + rand() * 0.36;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = shadow(new THREE.Mesh(geo, mat(color)));
  m.position.set(x, y, z);
  m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
  return m;
}

/** Gable roof prism: ridge runs along z. */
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

/** Small crown emblem (flat, faces +z). */
export function crownEmblem(size, color = COLORS.gold) {
  const g = new THREE.Group();
  g.add(box(size, size * 0.34, 0.06, color, 0, 0, 0));
  for (const dx of [-0.36, 0, 0.36]) {
    g.add(box(size * 0.24, size * 0.42, 0.06, color, dx * size, size * 0.3, 0));
  }
  return g;
}

// ---------------------------------------------------------------------------
// Figures: simple original toy-like people built from boxes.
// ---------------------------------------------------------------------------
export function makeFigure({
  body = COLORS.cloth,
  legs = 0x5a4634,
  hair = null,
  cape = null,
  crown = false,
  helmet = null,
  scale = 1,
} = {}) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const torso = box(0.46, 0.5, 0.3, body, 0, 0.66, 0);
  const belt = box(0.48, 0.08, 0.32, crown ? COLORS.gold : 0x6b4a2e, 0, 0.47, 0);
  const head = box(0.4, 0.38, 0.36, COLORS.skin, 0, 1.12, 0);
  rig.add(torso, belt, head);
  // face: two dark eyes so the facing direction reads from above
  rig.add(box(0.06, 0.07, 0.02, 0x2a2018, -0.09, 1.14, 0.185), box(0.06, 0.07, 0.02, 0x2a2018, 0.09, 1.14, 0.185));

  const mkLimb = (w, h, d, color, x, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(w, h, d, color, 0, -h / 2, 0));
    rig.add(pivot);
    return pivot;
  };
  const legL = mkLimb(0.17, 0.42, 0.2, legs, -0.12, 0.42);
  const legR = mkLimb(0.17, 0.42, 0.2, legs, 0.12, 0.42);
  const armL = mkLimb(0.13, 0.4, 0.15, body, -0.31, 0.88);
  const armR = mkLimb(0.13, 0.4, 0.15, body, 0.31, 0.88);

  if (hair !== null) rig.add(box(0.44, 0.14, 0.4, hair, 0, 1.33, -0.01), box(0.44, 0.3, 0.1, hair, 0, 1.18, -0.17));
  if (helmet !== null) {
    rig.add(box(0.46, 0.2, 0.42, helmet, 0, 1.35, 0), box(0.1, 0.12, 0.1, helmet, 0, 1.5, 0));
  }
  let capeMesh = null;
  if (cape !== null) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.92, -0.17);
    capeMesh = box(0.56, 0.74, 0.05, cape, 0, -0.34, -0.03);
    pivot.add(capeMesh);
    pivot.rotation.x = -0.25;
    rig.add(pivot);
    capeMesh = pivot;
    rig.add(box(0.5, 0.1, 0.34, cape, 0, 0.93, 0));
  }
  if (crown) {
    const c = new THREE.Group();
    c.add(cyl(0.2, 0.17, 0.14, COLORS.gold, 0, 0, 0, 8));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      c.add(cone(0.055, 0.16, COLORS.gold, Math.cos(a) * 0.17, 0.14, Math.sin(a) * 0.17, 4));
    }
    c.add(ball(0.05, COLORS.red, 0, 0.02, 0.19, 0));
    c.position.y = 1.4;
    rig.add(c);
  }

  root.scale.setScalar(scale);
  const flashMats = [];
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      flashMats.push(o.material);
    }
  });

  return {
    root,
    rig,
    armL,
    armR,
    /** phase = run cycle phase (radians), amount 0..1 */
    pose(phase, amount, extra = {}) {
      const s = Math.sin(phase) * amount;
      legL.rotation.x = s * 0.95;
      legR.rotation.x = -s * 0.95;
      armL.rotation.x = -s * 0.8 + (extra.armL ?? 0);
      armR.rotation.x = s * 0.8 + (extra.armR ?? 0);
      armL.rotation.z = extra.armLz ?? 0;
      armR.rotation.z = extra.armRz ?? 0;
      rig.position.y = Math.abs(Math.sin(phase)) * 0.09 * amount + (extra.lift ?? 0);
      rig.rotation.x = 0.12 * amount + (extra.lean ?? 0);
      if (capeMesh) capeMesh.rotation.x = -0.25 - 0.55 * amount - Math.sin(phase * 2) * 0.08 * amount;
    },
    flash(k) {
      for (const m of flashMats) m.emissive.setScalar(k);
    },
  };
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
export function makeSheep(seed = 1) {
  const g = new THREE.Group();
  const rand = rng(seed);
  const body = ball(0.42, COLORS.white, 0, 0.42, 0, 1);
  body.scale.set(1, 0.85, 1.35);
  g.add(body);
  for (let i = 0; i < 4; i++) {
    g.add(ball(0.2 + rand() * 0.08, COLORS.white, (rand() - 0.5) * 0.5, 0.5 + rand() * 0.2, (rand() - 0.5) * 0.8, 0));
  }
  g.add(box(0.2, 0.2, 0.24, 0x4a4a52, 0, 0.42, 0.62));
  for (const [x, z] of [[-0.18, -0.3], [0.18, -0.3], [-0.18, 0.3], [0.18, 0.3]]) {
    g.add(box(0.08, 0.2, 0.08, 0x4a4a52, x, 0.1, z));
  }
  return g;
}

export function makeDeadTree(h = 2.4, seed = 3) {
  const g = new THREE.Group();
  const rand = rng(seed);
  const trunk = cyl(0.03, 0.17, h, COLORS.woodDark, 0, h / 2, 0, 6);
  trunk.rotation.z = (rand() - 0.5) * 0.12;
  g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const len = 0.5 + rand() * 0.5;
    const b = cyl(0.02, 0.06, len, COLORS.woodDark, 0, 0, 0, 5);
    const a = rand() * Math.PI * 2;
    const y = h * (0.3 + rand() * 0.45);
    b.position.set(Math.cos(a) * len * 0.35, y + len * 0.3, Math.sin(a) * len * 0.35);
    b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    g.add(b);
  }
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI * 2;
    const r = cyl(0.02, 0.07, 0.5, COLORS.woodDark, Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22, 5);
    r.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
    g.add(r);
  }
  return g;
}

/** Stilted hut with a pitched roof. Returns parts so the roof can change colour. */
export function makeHut({ size = 1.5, roof = COLORS.roofWood, emblem = true } = {}) {
  const g = new THREE.Group();
  const s = size;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.add(box(0.14 * s, 0.7 * s, 0.14 * s, COLORS.woodDark, x * 0.55 * s, 0.35 * s, z * 0.5 * s));
  }
  g.add(box(1.45 * s, 0.12 * s, 1.35 * s, COLORS.wood, 0, 0.72 * s, 0));
  g.add(box(1.15 * s, 0.95 * s, 1.05 * s, COLORS.wall, 0, 1.25 * s, 0));
  g.add(box(0.3 * s, 0.5 * s, 0.05 * s, COLORS.woodDark, -0.25 * s, 1.03 * s, 0.53 * s));
  // porch + ladder
  g.add(box(0.7 * s, 0.08 * s, 0.5 * s, COLORS.wood, 0.75 * s, 0.6 * s, 0.4 * s));
  g.add(box(0.1 * s, 0.75 * s, 0.1 * s, COLORS.woodDark, 1.05 * s, 0.3 * s, 0.6 * s));
  const roofA = gable(1.55 * s, 0.8 * s, 1.5 * s, roof, 0, 1.72 * s, 0);
  const roofB = gable(1.55 * s, 0.8 * s, 1.5 * s, COLORS.roofBlue, 0, 1.72 * s, 0);
  roofB.visible = false;
  g.add(roofA, roofB);
  g.add(box(0.12 * s, 0.1 * s, 1.6 * s, COLORS.woodDark, 0, 2.54 * s, 0));
  if (emblem) {
    const e = crownEmblem(0.42 * s);
    e.position.set(0.15 * s, 1.3 * s, 0.54 * s);
    g.add(e);
  }
  // pole with a small pennant
  g.add(cyl(0.03 * s, 0.03 * s, 0.9 * s, COLORS.woodDark, -0.2 * s, 2.9 * s, 0, 5));
  const pennant = box(0.5 * s, 0.14 * s, 0.03 * s, 0x6fd0f2, 0.05 * s, 3.25 * s, 0);
  g.add(pennant);
  return { group: g, roofA, roofB, pennant };
}

/** Larger sandstone hall (upgrade stage). */
export function makeBigHall() {
  const g = new THREE.Group();
  g.add(box(2.9, 0.3, 2.7, 0xcdb086, 0, 0.15, 0));
  g.add(box(2.5, 1.9, 2.3, COLORS.sandstone, 0, 1.25, 0));
  g.add(box(0.7, 1.05, 0.08, 0x6b4630, 0, 0.83, 1.17));
  g.add(box(0.9, 0.14, 0.12, 0xcdb086, 0, 1.42, 1.18));
  for (const x of [-0.85, 0.85]) g.add(box(0.36, 0.44, 0.06, 0x8fc4f2, x, 1.45, 1.17));
  for (const x of [-1.05, -0.35, 0.35, 1.05]) {
    g.add(box(0.42, 0.26, 0.3, COLORS.sandstone, x, 2.33, 1.05));
    g.add(box(0.42, 0.26, 0.3, COLORS.sandstone, x, 2.33, -1.05));
  }
  for (const [x, z] of [[-1.2, 1.1], [1.2, 1.1], [-1.2, -1.1], [1.2, -1.1]]) {
    g.add(box(0.5, 2.5, 0.5, 0xdcbb8c, x, 1.25, z));
  }
  const roof = new THREE.Group();
  const r = gable(3.0, 1.5, 2.9, COLORS.roofBlue, 0, 2.2, 0);
  roof.add(r);
  roof.add(box(0.16, 0.14, 3.05, COLORS.roofBlueDark, 0, 3.72, 0));
  const e = crownEmblem(0.8);
  e.position.set(0, 2.55, 1.48);
  roof.add(e);
  g.add(roof);
  return { group: g, roof };
}

export function makeHouse(seed = 1) {
  const rand = rng(seed);
  const g = new THREE.Group();
  const w = 1.0 + rand() * 0.5;
  const d = 0.9 + rand() * 0.4;
  const h = 0.55 + rand() * 0.25;
  g.add(box(w, h, d, rand() < 0.5 ? COLORS.wall : 0xe0c9a4, 0, h / 2, 0));
  g.add(gable(w * 1.15, 0.55 + rand() * 0.2, d * 1.15, COLORS.roofBlue, 0, h, 0));
  g.add(box(0.2, 0.3, 0.04, COLORS.woodDark, 0, 0.15, d / 2 + 0.01));
  g.rotation.y = (rand() - 0.5) * 2.4;
  return g;
}

export function makeGoldRock() {
  const g = new THREE.Group();
  const spots = [
    [0, 0.75, 0, 1.15, 11], [-0.95, 0.5, 0.35, 0.78, 12], [0.85, 0.55, 0.2, 0.82, 13],
    [0.1, 0.45, 0.85, 0.7, 14], [-0.4, 1.25, -0.2, 0.62, 15], [0.6, 1.2, -0.3, 0.55, 16],
  ];
  for (const [x, y, z, r, s] of spots) {
    const m = rock(r, COLORS.gold, x, y, z, s);
    m.material = mat(COLORS.gold, { emissive: 0x4a3200 });
    g.add(m);
  }
  const greys = [[-1.5, 0.3, 0.7, 0.5, 21], [-1.25, 0.25, -0.5, 0.42, 22], [1.4, 0.25, 0.85, 0.4, 23], [-0.7, 0.2, 1.25, 0.32, 24]];
  for (const [x, y, z, r, s] of greys) g.add(rock(r, COLORS.stoneDark, x, y, z, s));
  return g;
}

/** Mine hut beside the gold rock; roof colour is switched over time. */
export function makeMineHut() {
  const g = new THREE.Group();
  g.add(box(1.0, 0.9, 1.0, COLORS.wood, 0, 0.45, 0));
  g.add(box(0.36, 0.55, 0.05, 0x2f2a2a, 0, 0.3, 0.51));
  const roofs = [COLORS.roofWood, COLORS.red, COLORS.roofBlue].map((c) => {
    const r = gable(1.25, 0.55, 1.2, c, 0, 0.9, 0);
    g.add(r);
    return r;
  });
  return { group: g, roofs };
}

export function makeShed() {
  const g = new THREE.Group();
  const w = 2.7;
  const d = 1.7;
  g.add(box(w, 0.32, 0.22, COLORS.stone, 0, 0.16, -d / 2));
  g.add(box(w, 0.32, 0.22, COLORS.stone, 0, 0.16, d / 2));
  g.add(box(0.22, 0.32, d, COLORS.stone, -w / 2, 0.16, 0));
  g.add(box(0.22, 0.32, d, COLORS.stone, w / 2, 0.16, 0));
  g.add(box(w - 0.3, 0.06, d - 0.3, 0xd9b877, 0, 0.04, 0));
  g.add(box(w * 0.55, 0.1, 0.34, 0x9fdcf5, -0.35, 0.2, d / 2 - 0.36));
  for (const [x, z] of [[-1.2, -0.75], [0.2, -0.75], [-1.2, 0.1], [0.2, 0.1]]) {
    g.add(box(0.1, 1.0, 0.1, COLORS.woodDark, x, 0.5, z));
  }
  const roof = box(1.75, 0.1, 1.2, COLORS.roofBlue, -0.5, 1.12, -0.35);
  roof.rotation.x = 0.28;
  g.add(roof);
  g.add(box(1.85, 0.08, 0.12, COLORS.roofBlueDark, -0.5, 1.3, -0.9));
  const sheep = [];
  for (const [x, z, s] of [[0.15, 0.15, 5], [0.75, -0.15, 6], [0.5, 0.45, 7]]) {
    const sh = makeSheep(s);
    sh.scale.setScalar(0.85);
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
  g.add(box(2.1, 0.14, 1.2, COLORS.wood, 0, 0.8, 0));
  for (const [x, z] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) {
    g.add(box(0.14, 0.8, 0.14, COLORS.woodDark, x, 0.4, z));
  }
  g.add(box(2.0, 0.1, 0.1, COLORS.woodDark, 0, 0.35, 0.5));
  const blade = new THREE.Group();
  const disc = cyl(1.05, 1.05, 0.07, COLORS.steel, 0, 0, 0, 20);
  disc.rotation.x = Math.PI / 2;
  blade.add(disc);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const tooth = cone(0.13, 0.3, 0xd7dde6, Math.cos(a) * 1.13, Math.sin(a) * 1.13, 0, 4);
    tooth.rotation.z = a - Math.PI / 2 - 0.5;
    blade.add(tooth);
  }
  const hub = cyl(0.2, 0.2, 0.14, 0x6f7785, 0, 0, 0, 8);
  hub.rotation.x = Math.PI / 2;
  blade.add(hub);
  blade.position.set(-0.3, 1.25, 0);
  g.add(blade);
  // tall stakes around the mill
  const rand = rng(77);
  for (let i = 0; i < 7; i++) {
    const a = 2.2 + i * 0.5;
    const h = 1.6 + rand() * 1.0;
    const st = cyl(0.02, 0.09, h, COLORS.woodDark, Math.cos(a) * 1.75, h / 2, Math.sin(a) * 1.15, 5);
    st.rotation.z = (rand() - 0.5) * 0.3;
    g.add(st);
  }
  const roof = new THREE.Group();
  const r = box(1.5, 0.1, 1.5, COLORS.roofBlue, 0.75, 1.3, 0.15);
  r.rotation.z = -0.22;
  roof.add(r);
  roof.add(box(0.1, 1.3, 0.1, COLORS.woodDark, 1.35, 0.65, 0.75));
  roof.add(box(0.1, 1.3, 0.1, COLORS.woodDark, 1.35, 0.65, -0.45));
  g.add(roof);
  g.rotation.y = 0.5;
  return { group: g, blade, roof };
}

/** Bridge of planks across the river. */
export function makeBridge(len = 4.6, width = 2.2) {
  const g = new THREE.Group();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const p = box(len / n - 0.05, 0.12, width, i % 2 ? 0xc48c5e : 0xb98056, -len / 2 + (i + 0.5) * (len / n), 0.2, 0);
    g.add(p);
  }
  g.add(box(len, 0.1, 0.12, COLORS.woodDark, 0, 0.3, width / 2));
  g.add(box(len, 0.1, 0.12, COLORS.woodDark, 0, 0.3, -width / 2));
  return g;
}
