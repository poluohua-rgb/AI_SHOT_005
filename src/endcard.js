import * as THREE from 'three';
import { clamp, lerp, lin, sstep, popIn, rng } from './util.js';
import { CUT } from './timeline.js';
import { box, cyl, cone, ball, rock, gable, mat, makeFigure } from './models.js';

const STONE = 0xa29fa6;
const STONE_LIGHT = 0xbdbac0;
const STONE_DARK = 0x7f7b82;
const STONE_DEEP = 0x5f5b62;
const ROOF = 0x2f63e6;
const ROOF_DARK = 0x1f47b8;
const GOLD = 0xf2b521;
const GOLD_LIGHT = 0xffd651;

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 1280;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 1280);
  grad.addColorStop(0, '#c6d6e8');
  grad.addColorStop(0.14, '#b2c9e4');
  grad.addColorStop(0.32, '#a6c2e2');
  grad.addColorStop(0.6, '#c2d6ee');
  grad.addColorStop(1, '#dcebf7');
  g.fillStyle = grad;
  g.fillRect(0, 0, 720, 1280);
  // light shafts
  g.save();
  g.globalAlpha = 0.1;
  g.fillStyle = '#ffffff';
  for (const [x, w] of [[120, 60], [250, 34], [470, 80], [610, 40]]) {
    g.beginPath();
    g.moveTo(x + 260, 0);
    g.lineTo(x + 260 + w, 0);
    g.lineTo(x + w * 1.6, 1000);
    g.lineTo(x, 1000);
    g.closePath();
    g.fill();
  }
  g.restore();
  // clouds
  const rand = rng(8);
  const cloud = (cx, cy, s) => {
    for (let i = 0; i < 9; i++) {
      const x = cx + (rand() - 0.5) * 220 * s;
      const y = cy + (rand() - 0.5) * 70 * s;
      const r = (50 + rand() * 60) * s;
      const rg = g.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
      rg.addColorStop(0, 'rgba(250,250,252,0.98)');
      rg.addColorStop(0.7, 'rgba(232,234,242,0.92)');
      rg.addColorStop(1, 'rgba(214,220,234,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  };
  cloud(170, 110, 1.45);
  cloud(640, 250, 0.9);
  cloud(40, 330, 0.6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEndCard() {
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xa9bde0, 45, 170);

  const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.5, 400);
  camera.position.set(0, 2.3, 21.7);
  camera.lookAt(0, 5.6, 0);

  const hemi = new THREE.HemisphereLight(0xe6f0ff, 0x8f9a8c, 1.15);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7);
  sun.position.set(-9, 16, 14);
  sun.target.position.set(0, 3, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 16;
  sun.shadow.camera.bottom = -8;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);

  // --- ground -------------------------------------------------------------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 200), new THREE.MeshLambertMaterial({ color: 0x1cb43c }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -60;
  ground.receiveShadow = true;
  scene.add(ground);
  {
    const rand = rng(17);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1 + rand() * 2.2, 10), new THREE.MeshLambertMaterial({ color: rand() < 0.5 ? 0x3ccc50 : 0x129a32 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((rand() - 0.5) * 26, 0.01 + i * 0.0005, 2 + rand() * 16);
      m.scale.set(1.6, 0.7, 1);
      m.receiveShadow = true;
      scene.add(m);
    }
    // rolling mounds and tufts in the foreground
    for (let i = 0; i < 22; i++) {
      const left = i % 2 === 0;
      const x = (left ? -1 : 1) * (2.6 + rand() * 6.5) + (left ? -1.2 : 2.4);
      const z = 6 + rand() * 12;
      const r = 1.1 + rand() * 1.5;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: [0x2cc446, 0x1cae3a, 0x42d256][i % 3] }));
      m.scale.set(1.5, 0.3 + rand() * 0.22, 1);
      m.position.set(x, 0, z);
      m.receiveShadow = true;
      scene.add(m);
      for (let k = 0; k < 4; k++) {
        const tuft = cone(0.09, 0.34 + rand() * 0.2, k % 2 ? 0x108a2c : 0x5cdc58, x + (rand() - 0.5) * r * 2.2, 0.3, z + (rand() - 0.5) * r, 4);
        tuft.castShadow = false;
        scene.add(tuft);
      }
    }
    // dirt path from the door curling to the lower right
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 2.2), new THREE.Vector3(0.6, 0, 5), new THREE.Vector3(3.2, 0, 8),
      new THREE.Vector3(4.3, 0, 11.4), new THREE.Vector3(2.2, 0, 15.2), new THREE.Vector3(0.4, 0, 18.6), new THREE.Vector3(-0.4, 0, 24),
    ]);
    const pos = [];
    const idx = [];
    const seg = 50;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u);
      const w = lerp(1.3, 2.3, u);
      pos.push(p.x - (tan.z * w) / 2, 0.03, p.z + (tan.x * w) / 2, p.x + (tan.z * w) / 2, 0.03, p.z - (tan.x * w) / 2);
      if (i < seg) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const path = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xae9676, side: THREE.DoubleSide }));
    path.receiveShadow = true;
    scene.add(path);
    // foreground log and stone
    const log = cyl(0.55, 0.6, 3.2, 0x9b6236, -5.6, 0.5, 15.2, 10);
    log.rotation.set(Math.PI / 2, 0, 0.9);
    scene.add(log);
    scene.add(rock(0.32, 0x8f97a6, -2.9, 0.18, 14.6, 4));
    scene.add(rock(0.2, 0x8f97a6, 2.2, 0.1, 15.5, 5));
  }

  // --- distant cliffs + trees ------------------------------------------------
  {
    const rand = rng(23);
    // Hazy rock pillars: tall faceted columns in clusters, paler with distance.
    for (let i = 0; i < 74; i++) {
      const far = rand();
      const x = -75 + rand() * 150;
      const z = -50 - far * 80;
      const r = 5 + rand() * 7;
      const h = 12 + rand() * 16 + far * 20 + (Math.abs(x) > 22 ? 9 : 0);
      const tone = new THREE.Color(0x6a7ab2).lerp(new THREE.Color(0x93a4d0), far * 0.8 + rand() * 0.2);
      // a little self-light keeps the shaded faces from going dark, as in the hazy reference backdrop
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r * (0.72 + rand() * 0.18), r, h, 5, 1), new THREE.MeshLambertMaterial({ color: tone, emissive: tone.clone().multiplyScalar(0.3), flatShading: true }));
      col.position.set(x, h / 2, z);
      col.rotation.y = rand() * Math.PI;
      scene.add(col);
      const capR = r * 0.55;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(capR * 0.6, capR, h * 0.16, 5, 1), new THREE.MeshLambertMaterial({ color: tone.clone().lerp(new THREE.Color(0xd0dcf2), 0.35), flatShading: true }));
      top.position.set(x + r * 0.1, h + h * 0.08, z);
      top.rotation.y = rand() * Math.PI;
      scene.add(top);
    }
    for (const [x, z, s] of [[9.5, -9, 1.2], [11.2, -12, 1.5], [-10.5, -10, 1.3], [-12.5, -14, 1.6], [13.5, -8, 1.0]]) {
      const tree = new THREE.Group();
      tree.add(cyl(0.14, 0.18, 0.8, 0x7a5a3a, 0, 0.4, 0, 6));
      tree.add(cone(0.95, 1.5, 0x1f8a4a, 0, 1.5, 0, 7), cone(0.72, 1.3, 0x27a058, 0, 2.3, 0, 7), cone(0.48, 1.1, 0x2fb466, 0, 3.0, 0, 7));
      tree.position.set(x, 0, z);
      tree.scale.setScalar(s);
      scene.add(tree);
    }
    scene.add(rock(1.4, 0x9aa3b4, 9.8, 0.6, -4, 9));
  }

  // --- castle parts -----------------------------------------------------------
  const castle = new THREE.Group();
  const CASTLE_SCALE = 0.82;
  const CASTLE_X = 0.3;
  castle.scale.set(CASTLE_SCALE, CASTLE_SCALE * 1.13, CASTLE_SCALE);
  castle.position.x = CASTLE_X;
  scene.add(castle);
  const parts = [];
  const dust = [];
  /** mode: 'drop' (from above), 'side' (slides in from x), 'grow' (scales up from the ground) */
  const part = (obj, land, { mode = 'drop', from = 15, hide = Infinity, dustSize = 0 } = {}) => {
    castle.add(obj);
    parts.push({ obj, land, mode, from, hide, base: obj.position.clone() });
    if (dustSize) dust.push({ t: land, dur: 0.55, x: obj.position.x, y: Math.max(0.2, obj.position.y - 0.6), z: obj.position.z + 1.2, size: dustSize, n: 7 });
    return obj;
  };
  const grp = (...children) => {
    const g = new THREE.Group();
    g.add(...children);
    return g;
  };
  const at = (g, x, y, z) => {
    g.position.set(x, y, z);
    return g;
  };

  // plinth + steps
  part(at(grp(box(3.3, 0.9, 3.0, STONE_DARK, 0, 0.45, 0), box(3.34, 0.14, 3.04, STONE, 0, 0.9, 0)), -1.65, 0, 0), 35.78, { dustSize: 46 });
  part(at(grp(box(3.3, 0.9, 3.0, STONE_DARK, 0, 0.45, 0), box(3.34, 0.14, 3.04, STONE, 0, 0.9, 0)), 1.65, 0, 0), 35.84, { dustSize: 46 });
  part(at(grp(
    box(1.5, 0.3, 0.5, ROOF, 0, 0.15, 0.5), box(1.4, 0.3, 0.5, ROOF, 0, 0.45, 0.15), box(1.3, 0.3, 0.5, ROOF, 0, 0.75, -0.2),
    box(1.5, 0.05, 0.5, 0x5f8cf5, 0, 0.32, 0.5), box(1.4, 0.05, 0.5, 0x5f8cf5, 0, 0.62, 0.15),
  ), 0, 0, 1.75), 35.98, { dustSize: 30 });

  // side wings
  const wing = (sx) => grp(
    box(2.4, 2.6, 1.6, STONE, 0, 1.3, 0),
    box(0.5, 0.35, 1.7, STONE_LIGHT, -0.9, 2.75, 0), box(0.5, 0.35, 1.7, STONE_LIGHT, 0, 2.75, 0), box(0.5, 0.35, 1.7, STONE_LIGHT, 0.9, 2.75, 0),
    box(0.9, 3.3, 0.9, STONE_LIGHT, sx * 1.35, 1.65, 0.5), box(1.05, 0.28, 1.05, STONE, sx * 1.35, 3.4, 0.5),
    box(0.3, 0.42, 0.06, STONE_DEEP, sx * 1.35, 2.6, 0.97),
  );
  part(at(wing(-1), -4.25, 0, -0.9), 36.02, { dustSize: 40 });
  part(at(wing(1), 4.25, 0, -0.9), 36.08, { dustSize: 40 });

  // front towers (tapered shafts)
  const shaft = () => {
    const g = new THREE.Group();
    const s = cyl(0.78, 0.98, 4.3, STONE_LIGHT, 0, 2.15, 0, 4);
    s.rotation.y = Math.PI / 4;
    g.add(s);
    g.add(box(1.5, 0.75, 1.5, STONE_DARK, 0, 0.375, 0));
    g.add(box(0.5, 0.32, 0.05, 0xd9d5cf, -0.2, 1.6, 0.66), box(0.42, 0.28, 0.05, 0xd9d5cf, 0.22, 2.5, 0.62));
    return g;
  };
  part(at(shaft(), -2.7, 0.5, 0.75), 36.7, { dustSize: 34 });
  part(at(shaft(), 2.7, 0.5, 0.75), 36.74, { dustSize: 34 });

  // main wall with arched doorway
  const front = new THREE.Group();
  front.add(box(4.4, 4.9, 1.2, STONE, 0, 2.45, 0));
  front.add(box(0.6, 4.9, 0.3, STONE_DARK, -1.25, 2.45, 0.7), box(0.6, 4.9, 0.3, STONE_DARK, 1.25, 2.45, 0.7));
  front.add(box(0.5, 0.7, 0.1, STONE_DEEP, 0, 4.1, 0.62), box(1.9, 0.14, 0.2, STONE_LIGHT, 0, 3.62, 0.66));
  front.add(box(1.9, 2.4, 0.2, STONE_DEEP, 0, 1.2, 0.62));
  {
    const arch = cyl(0.95, 0.95, 0.2, STONE_DEEP, 0, 2.4, 0.62, 16);
    arch.rotation.x = Math.PI / 2;
    front.add(arch);
    const archIn = cyl(0.62, 0.62, 0.24, 0xa9a6a6, 0, 2.2, 0.66, 16);
    archIn.rotation.x = Math.PI / 2;
    front.add(archIn);
    front.add(box(0.36, 0.5, 0.3, STONE_DARK, 0, 3.25, 0.66));
  }
  front.add(box(1.24, 1.9, 0.14, 0xa5582f, 0, 0.95, 0.78));
  front.add(box(0.05, 1.9, 0.16, 0x6e3a1e, 0, 0.95, 0.79));
  for (const sx of [-1, 1]) {
    front.add(box(0.5, 0.06, 0.16, 0x7c4424, sx * 0.31, 1.5, 0.8), box(0.5, 0.06, 0.16, 0x7c4424, sx * 0.31, 0.5, 0.8));
    const ring = cyl(0.1, 0.1, 0.05, 0x3a3436, sx * 0.14, 0.95, 0.87, 8);
    ring.rotation.x = Math.PI / 2;
    front.add(ring);
  }
  front.add(box(4.6, 0.3, 1.3, STONE_DARK, 0, 4.98, 0));
  part(at(front, 0, 0.95, 0.2), 36.8, { dustSize: 40 });

  // timber roof truss, later hidden by the stone gable
  const truss = new THREE.Group();
  for (const sx of [-1, 1]) {
    const beam = box(3.0, 0.2, 0.2, 0x7d7a80, sx * 1.1, 0.95, 0);
    beam.rotation.z = sx * -0.72;
    truss.add(beam);
    const inner = box(1.6, 0.16, 0.16, 0x7d7a80, sx * 0.55, 0.5, 0);
    inner.rotation.z = sx * 0.75;
    truss.add(inner);
  }
  truss.add(box(4.4, 0.2, 0.2, 0x7d7a80, 0, 0, 0));
  truss.scale.set(1, 1.3, 1);
  part(at(truss, 0, 6.2, 0.5), 36.86, { hide: 37.48 });

  // tower caps
  const cap = () => grp(
    box(1.5, 0.42, 1.5, STONE, 0, 0.21, 0), box(1.62, 0.16, 1.62, STONE_LIGHT, 0, 0.5, 0),
    box(1.0, 0.7, 1.0, STONE_LIGHT, 0, 0.93, 0), box(0.3, 0.38, 0.06, STONE_DEEP, 0, 0.9, 0.5),
  );
  part(at(cap(), -2.7, 4.75, 0.75), 37.38);
  part(at(cap(), 2.7, 4.75, 0.75), 37.42);

  // gable wall + shields
  const gableWall = grp(gable(4.5, 2.6, 1.0, STONE, 0, 0, 0), box(0.5, 0.6, 0.3, STONE_DARK, 0, 2.4, 0.45), box(0.3, 0.3, 0.3, STONE_LIGHT, 0, 2.8, 0.45));
  part(at(gableWall, 0, 6.05, 0.3), 37.48, { dustSize: 26 });
  const shield = () => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-0.52, 0.6);
    shape.lineTo(0.52, 0.6);
    shape.lineTo(0.52, 0.0);
    shape.lineTo(0, -0.85);
    shape.lineTo(-0.52, 0.0);
    shape.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), mat(GOLD));
    m.castShadow = true;
    g.add(m);
    g.add(box(1.16, 0.16, 0.2, GOLD_LIGHT, 0, 0.62, 0.08));
    return g;
  };
  part(at(shield(), -2.7, 4.25, 1.42), 37.52);
  part(at(shield(), 2.7, 4.25, 1.42), 37.56);

  // blue roof slabs sliding in from both sides
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const slab = box(1.22, 0.2, 1.5, i % 2 ? ROOF : ROOF_DARK, 0, 0, 0);
      slab.rotation.z = sx * -0.857;
      const u = 0.45 + i * 1.12;
      part(at(grp(slab), sx * (2.5 - u * 0.655), 6.2 + u * 0.756, 0.25), 37.66 + i * 0.05, { mode: 'side', from: sx * 13 });
    }
  }
  // side wing roof (left)
  part(at(grp(box(2.2, 0.2, 1.5, ROOF, 0, 0, 0), box(2.2, 0.2, 1.5, ROOF_DARK, 0, 0.3, -0.5)), -4.45, 3.3, -1.3), 37.72, { mode: 'side', from: -12 });

  // cone roofs
  const coneRoof = (s = 1) => {
    const g = new THREE.Group();
    g.add(cone(0.98 * s, 0.6 * s, ROOF_DARK, 0, 0.3 * s, 0, 10));
    g.add(cone(0.78 * s, 0.75 * s, ROOF, 0, 0.72 * s, 0, 10));
    g.add(cone(0.52 * s, 0.85 * s, ROOF, 0, 1.2 * s, 0, 10));
    g.add(cone(0.14 * s, 0.75 * s, GOLD, 0, 1.95 * s, 0, 6));
    return g;
  };
  part(at(coneRoof(1), -2.7, 6.02, 0.75), 37.9);
  part(at(coneRoof(1), 2.7, 6.02, 0.75), 37.98);
  part(at(coneRoof(0.82), -5.6, 3.55, -0.4), 37.94);
  part(at(coneRoof(0.82), 5.6, 3.55, -0.4), 38.02);

  // flag pole + flag
  const pole = cyl(0.07, 0.07, 1.9, GOLD, 0, 0.95, 0, 6);
  const poleTop = ball(0.14, GOLD_LIGHT, 0, 1.95, 0, 0);
  part(at(grp(pole, poleTop), 0.0, 8.3, 0.1), 37.78, { mode: 'grow' });
  const flag = new THREE.Group();
  const flagSegs = [];
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    const cloth = box(0.3, 0.86 - i * 0.02, 0.04, i % 2 ? 0x3f72ec : 0x356ae6, -0.15, 0, 0);
    pivot.add(cloth);
    pivot.position.set(i === 0 ? 0 : -0.29, 0, 0);
    (i === 0 ? flag : flagSegs[i - 1]).add(pivot);
    flagSegs.push(pivot);
  }
  part(at(flag, -0.05, 9.7, 0.1), 37.86, { mode: 'grow' });

  // crown emblem on the gable
  const crown = new THREE.Group();
  crown.add(box(2.5, 0.75, 0.4, GOLD, 0, -0.35, 0));
  crown.add(box(0.62, 1.55, 0.4, GOLD, -0.94, 0.4, 0), box(0.62, 1.55, 0.4, GOLD, 0.94, 0.4, 0), box(0.9, 1.0, 0.4, GOLD, 0, 0.3, 0));
  crown.add(box(2.1, 0.4, 0.44, GOLD_LIGHT, 0, -0.3, 0.02), box(0.38, 1.1, 0.44, GOLD_LIGHT, -0.94, 0.45, 0.02), box(0.38, 1.1, 0.44, GOLD_LIGHT, 0.94, 0.45, 0.02), box(0.6, 0.6, 0.44, GOLD_LIGHT, 0, 0.4, 0.02));
  crown.traverse((o) => {
    if (o.isMesh) o.material = mat(o.material.color.getHex(), { emissive: 0x3a2400 });
  });
  part(at(crown, 0, 7.15, 1.0), 38.64, { from: 9 });

  // --- builder (original stand-in figure) ---------------------------------------
  const builder = makeFigure({ body: 0x2f63e6, sleeves: 0xf0b090, helmet: 0x41444e, moustache: 0xe8822a, bib: 0x2a55c8, legs: 0xe9e4da, boots: 0x7a4a2c, gloves: 0xf0b090, scale: 1.12 });
  builder.root.position.set(2.5, 0, 3.4);
  for (const d of dust) {
    d.x = d.x * CASTLE_SCALE + CASTLE_X;
    d.y *= CASTLE_SCALE * 1.13;
    d.z *= CASTLE_SCALE;
  }
  scene.add(builder.root);
  const hammer = new THREE.Group();
  hammer.add(cyl(0.035, 0.035, 0.95, 0x8a5a34, 0, -0.45, 0, 6));
  hammer.add(box(0.26, 0.24, 0.5, 0x6d7482, 0, -0.95, 0));
  hammer.position.set(0, -0.36, 0.05);
  hammer.rotation.x = Math.PI / 2;
  builder.armR.add(hammer);

  function update(t) {
    const lt = t - CUT;
    for (const p of parts) {
      const o = p.obj;
      if (t >= p.hide) {
        o.visible = false;
        continue;
      }
      const u = lin(p.land - 0.17, p.land, t);
      o.visible = u > 0;
      if (!o.visible) continue;
      const fall = 1 - u * u;
      const b = clamp((t - p.land) / 0.3);
      const squash = t >= p.land ? Math.sin(b * Math.PI * 2) * (1 - b) * 0.14 : 0;
      o.position.copy(p.base);
      if (p.mode === 'drop') {
        o.position.y += fall * p.from;
        o.scale.set(1 + squash, 1 - squash, 1 + squash);
      } else if (p.mode === 'side') {
        o.position.x += fall * p.from;
        o.position.y += fall * 3;
        o.scale.set(1 + squash, 1 - squash, 1 + squash);
      } else {
        const k = popIn(t, p.land - 0.17, 0.3);
        o.scale.set(1, Math.max(0.001, k), 1);
      }
    }
    flagSegs.forEach((s, i) => {
      s.rotation.y = Math.sin(t * 5 - i * 0.7) * (0.1 + i * 0.035);
    });

    // builder: hammering until the castle is up, then turns to the viewer
    const done = sstep(38.05, 38.4, t);
    const cycle = ((lt + 0.25) % 0.45) / 0.45;
    const strike = cycle < 0.6 ? lerp(-0.5, -2.7, sstep(0, 0.6, cycle)) : lerp(-2.7, -0.5, sstep(0.6, 0.78, cycle));
    const hop = Math.max(0, Math.sin(Math.PI * lin(36.95, 37.3, t))) * 0.9;
    const wipe = 0;
    // He runs in from the foreground during the first third of a second.
    // He walks in from close to the camera with the hammer over his shoulder.
    const arrive = sstep(CUT - 0.15, CUT + 0.5, t);
    builder.root.position.x = lerp(-1.5, 2.5, arrive);
    builder.root.position.z = lerp(15.6, 3.4, arrive);
    builder.root.rotation.y = lerp(lerp(2.75, -1.25, sstep(CUT + 0.4, CUT + 0.6, t)), 0.15, done);
    builder.root.position.y = hop + (1 - done) * Math.max(0, Math.sin(cycle * Math.PI)) * 0.06;
    const walking = arrive < 1 ? 1 : 0;
    // once the crown lands he turns round and keeps cheering with the hammer in the air
    const cheer = sstep(38.4, 38.65, t);
    builder.root.position.y += cheer * Math.abs(Math.sin((t - 38.4) * 5.2)) * 0.28;
    builder.pose(t * 15, walking * 0.8, {
      armR: walking ? -2.6 : lerp(strike, -0.25 - cheer * (2.3 + 0.25 * Math.sin(t * 10.4)), done),
      armL: walking ? 0 : lerp(strike * 0.8, -cheer * (2.1 + 0.25 * Math.sin(t * 10.4 + 1)), done),
      armLz: -0.5 * cheer * done,
      lean: lerp(0.12 + (cycle > 0.6 ? 0.2 : 0), 0, done),
      lift: Math.sin(t * 3) * 0.015 * done,
    });
    hammer.rotation.x = walking ? 0.5 : lerp(Math.PI / 2, 0.25, done);
  }

  return { scene, camera, update, dust };
}
