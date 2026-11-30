import * as THREE from 'three';
import { DEG, clamp, lerp, lin, sstep, popIn, popOut, rng, polar } from './util.js';
import {
  HALL, PEN, GOLD, GOLD_RING_R, SHEEP, MILLPEN, MILL, VILLAGERS, RIVAL, NOOK_DEG, NECK_DEG, T, CAMERA_FOV, CAMERA_PITCH,
  kingPos, kingSpeed, kingHeading, kingAngle, cameraAt, carriedPlanks, carriedMeat, dusk,
} from './timeline.js';
import {
  COLORS, mat, box, cyl, cone, ball, rock, makeFigure, makeSheep, makeDeadTree, makeHut, makeBigHall,
  makeHouse, makeGoldRock, makeMineHut, makeShed, makeSawmill, makeBridge,
} from './models.js';

const FOCAL = 640 / Math.tan((CAMERA_FOV / 2) * DEG); // px, for a 1280-tall frame

// ---------------------------------------------------------------------------
// Ground texture (procedural mottled sand)
// ---------------------------------------------------------------------------
function sandTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#e9b171';
  g.fillRect(0, 0, 512, 512);
  const rand = rng(5);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 30 + rand() * 80;
    const light = rand() < 0.5;
    for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) {
      const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grad.addColorStop(0, light ? 'rgba(246,198,134,0.35)' : 'rgba(214,150,92,0.3)');
      grad.addColorStop(1, 'rgba(232,175,110,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// River ribbon
// ---------------------------------------------------------------------------
const RIVER_POINTS = [
  [1.2, -31], [-0.4, -25.5], [-2.5, -18.7], [-5.5, -15.0], [-8.9, -12.1], [-13.2, -9.0], [-18.2, -5.6], [-19.9, -1.0], [-19.0, 3.6], [-17.6, 8.4], [-17.7, 13], [-20.5, 17.5], [-23, 25], [-23, 46],
];

function ribbon(curve, width, y, color, segments = 120, opts = {}) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const p = curve.getPoint(u);
    const tan = curve.getTangent(u);
    const nx = -tan.z;
    const nz = tan.x;
    const w = typeof width === 'function' ? width(u) : width;
    pos.push(p.x + (nx * w) / 2, y, p.z + (nz * w) / 2, p.x - (nx * w) / 2, y, p.z - (nz * w) / 2);
    if (i < segments) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...opts }));
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Fence posts
// ---------------------------------------------------------------------------
export function buildPosts() {
  const posts = [];
  const rand = rng(42);
  const add = (x, z, t, off, band) => {
    const big = posts.length % 5 === 0;
    posts.push({
      x, z, t, off, band,
      r: big ? 1.3 : 0.92 + rand() * 0.14,
      h: big ? 1.22 : 0.92 + rand() * 0.14,
      rot: rand() * Math.PI,
    });
  };
  const gone = () => T.fencesGone + rand() * 0.22;

  const arc = (c, r, a0, a1, fn) => {
    const n = Math.max(1, Math.round((r * Math.abs(a1 - a0) * DEG) / 0.5));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = a0 + (a1 - a0) * u;
      const [x, z] = polar(c[0], c[1], r, a);
      const info = fn(a, u);
      if (info) add(x, z, info.t, info.off ?? gone(), info.band ?? 'blue');
    }
  };
  const line = (a, b, fn) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 0.5));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const info = fn(u);
      add(lerp(a[0], b[0], u), lerp(a[1], b[1], u), info.t, info.off ?? gone(), info.band ?? 'blue');
    }
  };

  // Main pen: 15..150 deg is thrown up as the king runs past, the rest is already standing.
  arc(PEN.c, PEN.r, 15, 375, (a) => {
    const t = a <= 150 ? (a - 44) / 62.4 : -10;
    let off;
    if (a > NOOK_DEG - 8.5 && a < NOOK_DEG + 8.5) off = 5.22 + rand() * 0.08;
    else if (a >= NOOK_DEG + 8.5 && a < NECK_DEG + 9) off = 7.4 + rand() * 0.08;
    else if (a > 175.8 && a < 224.2) off = 15.3 + ((a - 175.8) / 48) * 0.3;
    else if (a > 66 && a < 88) off = T.goldCorridor[0] + rand() * 0.1;
    return { t, off };
  });
  // The wall closes again beside the neck once the sheep ring is finished.
  arc(PEN.c, PEN.r, NOOK_DEG - 8.5, NECK_DEG - 9, () => ({ t: 7.38 + rand() * 0.1 }));

  // Rival's red pen around the gold rock.
  arc(GOLD.c, GOLD.r, 0, 360, (a) => ({ t: -10, band: 'red', off: T.redGone + (((a + 100) % 360) / 360) * 0.22 }));

  // Nook pushed out of the main pen toward the sheep.
  const apex = polar(PEN.c[0], PEN.c[1], 6.6, NOOK_DEG);
  const nookT = () => lerp(T.nookBuild[0], T.nookBuild[1], rand());
  line(polar(PEN.c[0], PEN.c[1], 5, NOOK_DEG - 10.5), apex, () => ({ t: nookT(), off: 6.5 + rand() * 0.08 }));
  line(apex, polar(PEN.c[0], PEN.c[1], 5, NOOK_DEG + 10.5), () => ({ t: nookT(), off: 6.5 + rand() * 0.08 }));

  // Sheep ring, thrown up while the king runs round the flock.
  arc(SHEEP.c, SHEEP.r, -18.5, 307.5, (a, u) => ({ t: lerp(T.sheepRing[0], T.sheepRing[1], u) }));

  // Sawmill pen merging into the main pen.
  arc(MILLPEN.c, MILLPEN.r, 51.7, 348.3, (a, u) => ({ t: lerp(T.millPen[0], T.millPen[1], u) }));

  // Corridor and ring that swallow the rival's pen.
  const gp = (deg) => polar(GOLD.c[0], GOLD.c[1], GOLD_RING_R, deg);
  line(polar(PEN.c[0], PEN.c[1], 5, 88), gp(245), (u) => ({ t: lerp(T.goldCorridor[0], T.goldCorridor[1], u) }));
  line(polar(PEN.c[0], PEN.c[1], 5, 66), gp(269), (u) => ({ t: lerp(T.goldCorridor[0], T.goldCorridor[1], u) }));
  arc(GOLD.c, GOLD_RING_R, 269, 437, (a, u) => ({ t: lerp(T.goldRing[0], T.goldRing[1], u) }));
  arc(GOLD.c, GOLD_RING_R, 245, 77, (a, u) => ({ t: lerp(T.goldRing[0], T.goldRing[1], u) }));
  return posts;
}

function makeFence() {
  const posts = buildPosts();
  const n = posts.length;
  const sideGeo = new THREE.CylinderGeometry(0.235, 0.25, 1, 10, 1, true);
  sideGeo.translate(0, 0.5, 0);
  const capGeo = new THREE.CircleGeometry(0.235, 10);
  capGeo.rotateX(-Math.PI / 2);
  capGeo.translate(0, 1, 0);
  const bandGeo = new THREE.CylinderGeometry(0.262, 0.262, 0.17, 10, 1, true);
  bandGeo.translate(0, 0.6, 0);

  const white = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
  const side = new THREE.InstancedMesh(sideGeo, white(), n);
  const cap = new THREE.InstancedMesh(capGeo, white(), n);
  const band = new THREE.InstancedMesh(bandGeo, white(), n);
  for (const m of [side, cap, band]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
  }
  const group = new THREE.Group();
  group.add(side, cap, band);

  const cSide = new THREE.Color(COLORS.logSide);
  const cTop = new THREE.Color(COLORS.logTop);
  const cBlue = new THREE.Color(COLORS.bandBlue);
  const cRed = new THREE.Color(COLORS.bandRed);
  const cWhite = new THREE.Color(0xffffff);
  const tmp = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();

  function update(t) {
    for (let i = 0; i < n; i++) {
      const p = posts[i];
      const k = popIn(t, p.t, 0.2) * popOut(t, p.off, 0.16);
      const flash = p.t > -1 ? 1 - lin(p.t + 0.02, p.t + 0.14, t) : 0;
      q.setFromAxisAngle(up, p.rot);
      v.set(p.x, 0, p.z);
      s.set(p.r * Math.max(k, 0.0001), p.h * Math.max(k, 0.0001), p.r * Math.max(k, 0.0001));
      m4.compose(v, q, s);
      side.setMatrixAt(i, m4);
      cap.setMatrixAt(i, m4);
      band.setMatrixAt(i, m4);
      side.setColorAt(i, tmp.copy(cSide).lerp(cWhite, flash * 0.5));
      cap.setColorAt(i, tmp.copy(cTop).lerp(cWhite, flash * 0.5));
      band.setColorAt(i, tmp.copy(p.band === 'red' ? cRed : cBlue).lerp(cWhite, flash * 0.3));
    }
    for (const m of [side, cap, band]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
  return { group, update, posts };
}

// ---------------------------------------------------------------------------
// Rail track with items riding along it
// ---------------------------------------------------------------------------
function makeTrack(a, b, itemFactory, itemCount) {
  const g = new THREE.Group();
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  g.position.set(a[0], 0, a[1]);
  g.rotation.y = Math.atan2(dx, dz);
  const bed = box(0.78, 0.06, 1, 0x93a0c2, 0, 0.03, 0.5);
  const bedPivot = new THREE.Group();
  bedPivot.add(bed);
  g.add(bedPivot);
  const sleepers = [];
  const n = Math.floor(len / 0.5);
  for (let i = 0; i < n; i++) {
    const s = box(0.95, 0.07, 0.16, COLORS.wood, 0, 0.07, (i + 0.5) * (len / n));
    g.add(s);
    sleepers.push(s);
  }
  const railL = box(0.07, 0.07, 1, 0x6f7a96, -0.3, 0.12, 0.5);
  const railR = box(0.07, 0.07, 1, 0x6f7a96, 0.3, 0.12, 0.5);
  const railPivot = new THREE.Group();
  railPivot.add(railL, railR);
  g.add(railPivot);
  const items = [];
  for (let i = 0; i < itemCount; i++) {
    const it = itemFactory(i);
    g.add(it);
    items.push(it);
  }
  return {
    group: g,
    len,
    /** progress 0..1 = how much of the track is unrolled; flow = seconds of item motion */
    update(progress, flow, speed = 0.22) {
      g.visible = progress > 0.001;
      bedPivot.scale.z = Math.max(0.001, progress * len);
      railPivot.scale.z = Math.max(0.001, progress * len);
      sleepers.forEach((s, i) => {
        const k = popIn(progress * n, i, 1.2);
        s.visible = k > 0;
        s.scale.setScalar(Math.max(0.001, k));
      });
      items.forEach((it, i) => {
        const u = (((flow * speed + i / items.length) % 1) + 1) % 1;
        it.visible = progress >= 1 && flow > 0 && flow * speed + i / items.length >= 1;
        it.position.set(0, 0.24, u * len);
      });
    },
    pointAt(u) {
      return [a[0] + dx * u, a[1] + dz * u];
    },
  };
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
export function createWorld() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe8af6e);

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 9 / 16, 1, 800);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xf0c090, 1.55);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  // --- ground -------------------------------------------------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshLambertMaterial({ map: sandTexture() }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // --- river + bridge -----------------------------------------------------
  const riverCurve = new THREE.CatmullRomCurve3(RIVER_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  scene.add(ribbon(riverCurve, 5.0, 0.012, 0xdca468));
  // Water and lamp-lit ground keep their own glow when the light turns to dusk.
  const glow = [];
  const glowing = (mesh, strength) => {
    glow.push({ material: mesh.material, base: mesh.material.color.clone(), strength });
    return mesh;
  };
  scene.add(glowing(ribbon(riverCurve, 4.2, 0.02, COLORS.foam), 0.3));
  scene.add(glowing(ribbon(riverCurve, 3.8, 0.03, COLORS.water), 0.55));
  scene.add(glowing(ribbon(riverCurve, 1.6, 0.035, 0x3b93d6), 0.55));
  for (const [bx, bz] of [[-4.8, -16.2], [-17.6, 8.4]]) {
    const bridge = makeBridge(5.4, 2.3);
    let u = 0;
    let best = Infinity;
    for (let i = 0; i <= 400; i++) {
      const q = riverCurve.getPoint(i / 400);
      const d = Math.hypot(q.x - bx, q.z - bz);
      if (d < best) {
        best = d;
        u = i / 400;
      }
    }
    const p = riverCurve.getPoint(u);
    const tan = riverCurve.getTangent(u);
    bridge.position.set(p.x, 0, p.z);
    bridge.rotation.y = Math.atan2(tan.x, tan.z) + Math.PI / 2;
    scene.add(bridge);
  }

  // --- cliffs + waterfall (seen in the pull-out) ----------------------------
  const cliffs = new THREE.Group();
  {
    const rand = rng(9);
    for (let i = 0; i < 60; i++) {
      const x = -50 + rand() * 100;
      const front = x > 1.5 ? Math.min(-9.5, -22 + (x - 1.5) * 1.2) : -23.5;
      const w = 4 + rand() * 6;
      const h = 2.5 + rand() * 5.5;
      const d = 4 + rand() * 6;
      const z = front - d / 2 - 0.8 - rand() * 20;
      if (Math.abs(x + 0.5) < 2.3 + w / 2 && z > -34) continue;
      const b = box(w, h, d, rand() < 0.5 ? 0xb9684a : 0xa85b42, x, h / 2, z);
      b.rotation.y = (rand() - 0.5) * 0.5;
      cliffs.add(b);
      cliffs.add(box(w * 0.96, 0.25, d * 0.96, 0xd6905f, x, h + 0.12, z).rotateY(b.rotation.y));
    }
    cliffs.add(box(140, 2.4, 40, 0xb06046, 0, 1.2, -56));
    cliffs.add(box(60, 2.2, 16, 0xb06046, 45, 1.1, -19));
    cliffs.add(box(46, 2.2, 10, 0xb06046, -26, 1.1, -31));
    cliffs.add(box(8, 5.5, 6, 0xa85b42, -0.5, 2.75, -31.5));
    // waterfall
    const fall = box(3.4, 6.5, 0.6, 0x6fc0f5, -0.5, 3.1, -28.2);
    fall.material = new THREE.MeshLambertMaterial({ color: 0x6fc0f5, emissive: 0x1a4a7a, flatShading: true });
    cliffs.add(fall);
    glow.push({ material: fall.material, base: new THREE.Color(0x1a4a7a), strength: 2.2, floor: 1 });
    cliffs.add(box(4.6, 0.5, 1.8, 0xe9f7ff, -0.5, 0.25, -27.2));
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2;
      const r = 18 + rand() * 26;
      const x = Math.cos(a) * r + 6;
      const z = Math.sin(a) * r * 0.9;
      if (x < 14 || z < -16) continue;
      cliffs.add(rock(0.5 + rand() * 0.9, 0xb86f4c, x, 0.3, z, 100 + i));
    }
  }
  scene.add(cliffs);

  // --- fences ---------------------------------------------------------------
  const fence = makeFence();
  scene.add(fence.group);

  // --- hall -----------------------------------------------------------------
  const hut = makeHut({ size: 1.45 });
  hut.group.position.set(HALL[0], 0, HALL[1]);
  hut.group.rotation.y = 0.5;
  scene.add(hut.group);
  const bigHall = makeBigHall();
  bigHall.group.position.set(HALL[0], 0, HALL[1]);
  bigHall.group.rotation.y = 0.35;
  scene.add(bigHall.group);

  // --- gold rock, mine hut, rival -------------------------------------------
  const goldRock = makeGoldRock();
  goldRock.position.set(GOLD.c[0] + 0.3, 0, GOLD.c[1] - 0.2);
  scene.add(goldRock);
  const mineHut = makeMineHut();
  mineHut.group.position.set(GOLD.c[0] + 1.75, 0, GOLD.c[1] + 0.35);
  mineHut.group.rotation.y = -0.3;
  scene.add(mineHut.group);

  const rival = makeFigure({ body: 0x40363a, cape: COLORS.red, crown: true, legs: 0x2c2426 });
  rival.root.position.set(RIVAL[0], 0, RIVAL[1]);
  scene.add(rival.root);

  // --- sheep ----------------------------------------------------------------
  const grassPatch = new THREE.Group();
  {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 14), new THREE.MeshLambertMaterial({ color: 0xcf9f58 }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.015;
    disc.scale.set(1.2, 0.85, 1);
    disc.receiveShadow = true;
    grassPatch.add(disc);
    const rand = rng(31);
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const r = rand() * 1.7;
      grassPatch.add(cone(0.06, 0.22 + rand() * 0.15, rand() < 0.3 ? 0x9cb05a : 0x9a7a3c, Math.cos(a) * r * 1.2, 0.1, Math.sin(a) * r * 0.85, 4));
    }
    grassPatch.position.set(SHEEP.c[0] + 1.15, 0, SHEEP.c[1] - 0.4);
  }
  scene.add(grassPatch);
  const looseSheep = [[-0.7, -0.3, 0.6], [0.7, 0.0, 2.4], [0.2, 1.0, 4.0]].map(([dx, dz, rot], i) => {
    const s = makeSheep(i + 1);
    s.position.set(SHEEP.c[0] + 1.15 + dx, 0, SHEEP.c[1] - 0.4 + dz);
    s.rotation.y = rot;
    scene.add(s);
    return s;
  });
  const shed = makeShed();
  shed.group.position.set(SHEEP.c[0] - 0.1, 0, SHEEP.c[1] - 0.3);
  scene.add(shed.group);

  // --- sawmill, villagers, workers -------------------------------------------
  const mill = makeSawmill();
  mill.group.position.set(MILL[0], 0, MILL[1]);
  scene.add(mill.group);

  const villagers = VILLAGERS.map(([x, z], i) => {
    const f = makeFigure({ body: COLORS.cloth, hair: i === 0 ? 0xe8c877 : 0x7a4a2c, legs: 0x8a7458 });
    f.root.position.set(x, 0.22, z);
    f.root.rotation.set(-Math.PI / 2, 0, i === 0 ? 1.1 : 0.5);
    scene.add(f.root);
    return f;
  });
  const workers = VILLAGERS.map(([x, z], i) => {
    const f = makeFigure({ body: COLORS.blue, hair: i === 0 ? 0xe8c877 : 0x7a4a2c, legs: 0x2a3a6a });
    f.root.position.set(x, 0, z);
    f.root.rotation.y = i === 0 ? -1.9 : -2.3;
    scene.add(f.root);
    return f;
  });
  const plankPiles = [[-6.5, 0.9], [-5.6, 2.2]].map(([x, z]) => {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) g.add(box(0.5, 1, 0.08, i % 2 ? 0xc79a68 : 0xb98656, 0, 0.5, (i - 2) * 0.09));
    g.position.set(x, 0, z);
    g.rotation.y = 0.5;
    scene.add(g);
    return g;
  });

  // --- dead trees -----------------------------------------------------------
  const trees = [[-3.2, 2.8, 2.5, 3], [-2.2, 3.45, 2.9, 4], [-1.2, 4.0, 2.2, 5], [4.4, 6.9, 2.6, 6], [-11.6, 5.2, 2.4, 7]].map(([x, z, h, s]) => {
    const tr = makeDeadTree(h, s);
    tr.position.set(x, 0, z);
    scene.add(tr);
    return tr;
  });

  // --- king -----------------------------------------------------------------
  const king = makeFigure({ body: 0xf4ecd8, cape: COLORS.blue, crown: true, legs: 0x2a3a6a });
  scene.add(king.root);
  const plankStack = [];
  const meatStack = [];
  for (let i = 0; i < 30; i++) {
    const p = box(0.66, 0.15, 0.32, i % 2 ? 0xc79a68 : 0xb98656, 0, 0, -0.42);
    king.rig.add(p);
    plankStack.push(p);
  }
  for (let i = 0; i < 16; i++) {
    const p = box(0.46, 0.075, 0.32, i % 2 ? 0xf7b8c0 : 0xfde6e6, 0, 0, -0.42);
    king.rig.add(p);
    meatStack.push(p);
  }

  // --- soldiers ---------------------------------------------------------------
  const soldiers = [0, 1].map(() => {
    const f = makeFigure({ body: COLORS.blue, helmet: COLORS.steel, legs: 0x2a3a6a, scale: 0.9 });
    scene.add(f.root);
    return f;
  });

  // --- tracks -----------------------------------------------------------------
  const plankItem = () => box(0.3, 0.1, 0.8, 0xd9a86f);
  const goldItem = (i) => {
    const m = rock(0.2, COLORS.gold, 0, 0, 0, 50 + i);
    m.material = mat(COLORS.gold, { emissive: 0x4a3200 });
    return m;
  };
  const millTrack = makeTrack([MILL[0] + 1.3, MILL[1] - 0.6], [HALL[0] - 1.4, HALL[1] + 0.7], plankItem, 5);
  const goldTrack = makeTrack([GOLD.c[0] - 0.1, GOLD.c[1] + 1.6], [HALL[0] + 0.3, HALL[1] - 1.5], goldItem, 7);
  scene.add(millTrack.group, goldTrack.group);

  // --- city (pull-out) ---------------------------------------------------------
  const city = new THREE.Group();
  const cityParts = [];
  {
    const rand = rng(2024);
    let k = 0;
    for (const [ringR, count] of [[2.7, 6], [4.9, 10], [7.0, 14], [9.0, 19]]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ringR;
        const r = ringR + (rand() - 0.5) * 0.7;
        if (ringR > 8 && i % 5 === 2) {
          // farm plot
          const plot = new THREE.Group();
          plot.add(box(1.5, 0.05, 1.1, 0x8a6a3a, 0, 0.03, 0));
          for (let j = 0; j < 4; j++) plot.add(box(1.3, 0.1, 0.12, COLORS.green, 0, 0.09, -0.36 + j * 0.24));
          plot.userData.s = 1.2;
          plot.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          plot.rotation.y = -a;
          city.add(plot);
          cityParts.push({ obj: plot, t: T.city + 0.15 + rand() * 0.3 });
          continue;
        }
        const h = makeHouse(300 + k++);
        h.userData.s = 1.12;
        h.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        city.add(h);
        cityParts.push({ obj: h, t: T.city + (ringR < 4 ? rand() * 0.15 : 0.1 + rand() * 0.35) });
      }
    }
    // wall ring with towers
    const R = 10.9;
    const N = 12;
    const yard = new THREE.Mesh(new THREE.CircleGeometry(R, N), new THREE.MeshLambertMaterial({ color: 0xcf7a4c }));
    yard.rotation.x = -Math.PI / 2;
    yard.position.y = 0.016;
    yard.receiveShadow = true;
    glow.push({ material: yard.material, base: yard.material.color.clone(), strength: 0.5 });
    const yardHolder = new THREE.Group();
    yardHolder.add(yard);
    city.add(yardHolder);
    cityParts.push({ obj: yardHolder, t: T.cityWall + 0.25 });
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      const x0 = Math.cos(a0) * R;
      const z0 = Math.sin(a0) * R;
      const x1 = Math.cos(a1) * R;
      const z1 = Math.sin(a1) * R;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const seg = new THREE.Group();
      seg.add(box(len, 1.25, 0.5, 0xaab0c0, 0, 0.62, 0));
      for (let j = 0; j < 5; j++) seg.add(box(len / 9, 0.24, 0.52, 0xd4d8e2, -len / 2 + (j * 2 + 1) * (len / 10), 1.37, 0));
      seg.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      city.add(seg);
      cityParts.push({ obj: seg, t: T.cityWall + (i / N) * 0.2 });
      const tower = new THREE.Group();
      tower.add(cyl(0.55, 0.64, 2.1, 0x8f96aa, 0, 1.05, 0, 8));
      tower.add(cyl(0.72, 0.72, 0.3, 0x5a6074, 0, 2.2, 0, 8));
      tower.position.set(x0, 0, z0);
      city.add(tower);
      cityParts.push({ obj: tower, t: T.cityWall + (i / N) * 0.2 });
    }
  }
  city.position.set(HALL[0], 0, HALL[1]);
  scene.add(city);

  // roads leading out of the city
  const roads = new THREE.Group();
  {
    const mk = (pts, w) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const m = ribbon(curve, w, 0.016, 0xb07a52, 60, { transparent: true, opacity: 0.75 });
      roads.add(m);
    };
    mk([[0, 10.5], [-0.5, 15], [-3, 20], [-9, 24], [-22, 26]], 1.0);
    mk([[-0.5, 15], [1, 21], [5, 27], [8, 38]], 0.9);
    mk([[8, 8], [13, 11], [20, 11.5], [29, 15], [44, 16]], 0.9);
    mk([[10, -4], [15, -7], [23, -8], [38, -13]], 0.8);
    const tree = makeDeadTree(2.2, 12);
    tree.position.set(-1.6, 0, 22);
    roads.add(tree);
    const tree2 = makeDeadTree(1.8, 13);
    tree2.position.set(7.5, 0, 31);
    roads.add(tree2);
  }
  scene.add(roads);

  // -------------------------------------------------------------------------
  const anchors = {
    king: new THREE.Vector3(),
    rival: new THREE.Vector3(RIVAL[0], 0, RIVAL[1]),
    hall: new THREE.Vector3(HALL[0], 0, HALL[1]),
    shed: new THREE.Vector3(SHEEP.c[0], 0, SHEEP.c[1]),
    villagers: VILLAGERS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    soldiers: [new THREE.Vector3(), new THREE.Vector3()],
    gold: new THREE.Vector3(GOLD.c[0] + 0.3, 0, GOLD.c[1]),
    mill: new THREE.Vector3(MILL[0], 0, MILL[1]),
    millTrack,
    goldTrack,
  };

  const soldierPath = [
    (t) => {
      const u = sstep(T.soldiers, 27.45, t);
      const v = sstep(29.3, 29.8, t);
      return [lerp(lerp(-0.6, -0.5, u), -0.9, v), lerp(lerp(-3.2, -8.3, u), -8.6, v)];
    },
    (t) => {
      const u = sstep(T.soldiers + 0.05, 27.5, t);
      const v = sstep(29.3, 29.9, t);
      return [lerp(lerp(0.8, 2.2, u), 3.2, v), lerp(lerp(-3.0, -7.7, u), -8.4, v)];
    },
  ];

  const baseHemi = new THREE.Color(0xffffff);
  const baseGround = new THREE.Color(0xf0c090);
  const baseSun = new THREE.Color(0xfff2dc);
  const duskHemi = new THREE.Color(0xd1b8ff);
  const duskGround = new THREE.Color(0xa890c4);
  const duskSun = new THREE.Color(0xe0b4e0);

  function update(t) {
    // ---- camera -----------------------------------------------------------
    const [cx, cz, ppu] = cameraAt(t);
    const dist = FOCAL / ppu;
    const pitch = CAMERA_PITCH * DEG;
    camera.position.set(cx, Math.sin(pitch) * dist, cz + Math.cos(pitch) * dist);
    camera.lookAt(cx, 0, cz);
    camera.near = Math.max(1, dist * 0.3);
    camera.far = dist * 4 + 200;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // ---- light ------------------------------------------------------------
    const half = Math.max(16, (1280 / ppu) * 0.85);
    sun.position.set(cx + 14, 30, cz - 9);
    sun.target.position.set(cx, 0, cz - 2);
    sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera;
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.near = 1;
    sc.far = 90;
    sc.updateProjectionMatrix();
    const dk = Math.pow(dusk(t), 0.6);
    hemi.color.copy(baseHemi).lerp(duskHemi, dk);
    hemi.groundColor.copy(baseGround).lerp(duskGround, dk);
    sun.color.copy(baseSun).lerp(duskSun, dk);
    sun.intensity = lerp(2.0, 1.0, dk);
    hemi.intensity = lerp(1.55, 0.9, dk);
    for (const gl of glow) gl.material.emissive.copy(gl.base).multiplyScalar(gl.strength * (gl.floor ? Math.max(dk, 1 / gl.strength) : dk));

    // ---- fences -----------------------------------------------------------
    fence.update(t);

    // ---- hall -------------------------------------------------------------
    const hutScale = popOut(t, T.hall2 - 0.1, 0.1);
    hut.group.visible = hutScale > 0.01;
    const squash = 1 + 0.18 * Math.sin(Math.PI * lin(T.hallBlue - 0.05, T.hallBlue + 0.3, t));
    const pre = 1 + 0.12 * Math.sin(Math.PI * 3 * lin(30.7, T.hall2 - 0.1, t)) * lin(30.7, T.hall2 - 0.1, t);
    hut.group.scale.set(hutScale * (2 - squash) * (2 - pre), hutScale * squash * pre, hutScale * (2 - squash) * (2 - pre));
    hut.roofA.visible = t < T.hallBlue;
    hut.roofB.visible = t >= T.hallBlue;
    hut.pennant.rotation.y = Math.sin(t * 6) * 0.3;
    const bh = popIn(t, T.hall2, 0.28);
    bigHall.group.visible = bh > 0;
    const flameK = lin(T.flames[0], T.flames[0] + 0.15, t) * (1 - lin(T.flames[1] - 0.15, T.flames[1], t));
    bigHall.group.scale.setScalar(Math.max(0.001, bh) * (1 + 0.06 * flameK) * lerp(1, 0.85, sstep(T.city - 0.1, T.cityWall + 0.2, t)));
    const roofK = lin(T.hall3, T.hall3 + 0.16, t);
    bigHall.roof.visible = t >= T.hall3;
    bigHall.roof.position.y = (1 - roofK) * 5;
    const roofSq = 1 + 0.15 * Math.sin(Math.PI * lin(T.hall3 + 0.16, T.hall3 + 0.4, t));
    bigHall.roof.scale.set(roofSq, 2 - roofSq, roofSq);

    // ---- gold / mine / rival -----------------------------------------------
    const oldK = popOut(t, T.cityWall, 0.12);
    goldRock.visible = oldK > 0.01;
    goldRock.scale.setScalar(Math.max(0.001, oldK));
    mineHut.group.visible = oldK > 0.01;
    mineHut.group.scale.setScalar(Math.max(0.001, oldK));
    mineHut.roofs[0].visible = t < 20;
    mineHut.roofs[1].visible = t >= 20 && t < T.rivalGone + 0.1;
    mineHut.roofs[2].visible = t >= T.rivalGone + 0.1;

    const rk = popOut(t, T.rivalGone, 0.12);
    rival.root.visible = rk > 0.01;
    rival.root.scale.setScalar(Math.max(0.001, rk));
    const shooting = Math.max(0, ...[5.85, 6.2, 6.53].map((st) => 1 - Math.abs(t - st) / 0.16));
    const fighting = t > T.fight[0] && t < T.rivalGone;
    rival.root.rotation.y = fighting ? Math.PI + 0.3 : -0.9;
    rival.pose(t * 14, fighting ? 0.5 : 0, { armR: -2.2 * shooting, lean: shooting * 0.2 });
    let rf = 0;
    for (const ht of [27.55, 28.05, 28.5]) rf = Math.max(rf, 1 - Math.abs(t - ht) / 0.1);
    rival.flash(clamp(rf) * 0.9);

    // ---- sheep ------------------------------------------------------------
    const shedK = popIn(t, T.shed, 0.3) * oldK;
    shed.group.visible = shedK > 0;
    shed.group.scale.setScalar(Math.max(0.001, shedK));
    grassPatch.visible = t < T.cityWall;
    looseSheep.forEach((s, i) => {
      s.visible = t < T.shed + 0.05;
      const startle = sstep(6.5, 6.9, t);
      s.position.y = Math.abs(Math.sin((t - 6.4) * 14 + i)) * 0.25 * startle * (1 - sstep(7.3, 7.7, t));
      s.rotation.y = [0.6, 2.4, 4.0][i] + Math.sin(t * 1.3 + i) * 0.15;
    });
    const meatBurst = lin(T.meatFly[0] - 0.1, T.meatFly[0] + 0.1, t) * (1 - lin(T.meatFly[1], T.meatFly[1] + 0.2, t));
    shed.sheep.forEach((s, i) => {
      s.position.y = 0.05 + Math.abs(Math.sin(t * 16 + i * 2)) * 0.12 * meatBurst;
    });

    // ---- sawmill + villagers ------------------------------------------------
    mill.group.visible = oldK > 0.01;
    mill.group.scale.setScalar(Math.max(0.001, oldK));
    const roofPop = popIn(t, T.millRoof, 0.25);
    mill.roof.visible = roofPop > 0;
    mill.roof.scale.setScalar(Math.max(0.001, roofPop));
    const sawing = t >= T.sawing[0] && t < T.sawing[1];
    mill.blade.rotation.z = sawing ? -(t - T.sawing[0]) * 16 : 0;

    const stand = t >= T.transform[0] + 0.35;
    villagers.forEach((f, i) => {
      f.root.visible = !stand && t < T.cityWall;
      f.root.position.y = 0.22 + Math.sin(t * 2 + i) * 0.015;
      const flashK = lin(T.transform[0], T.transform[0] + 0.35, t);
      f.flash(flashK * 0.9);
    });
    workers.forEach((f, i) => {
      const k = stand ? popIn(t, T.transform[0] + 0.35, 0.25) * oldK : 0;
      f.root.visible = k > 0.01;
      f.root.scale.setScalar(Math.max(0.001, k));
      const work = t >= T.sawing[0] && !(t > T.sigh[0] && t < T.sigh[1]);
      const swing = work ? Math.sin(t * 13 + i * 2) : 0;
      f.pose(t * 13 + i, 0, { armL: -1.1 + swing * 0.8, armR: -1.1 - swing * 0.8, lean: work ? 0.15 : 0.3 });
      f.flash((1 - lin(T.transform[0] + 0.35, T.transform[1] + 0.1, t)) * 0.9);
    });
    plankPiles.forEach((g, i) => {
      const grow = lin(T.sawing[0] + i * 0.5, 21.6, t);
      g.visible = grow > 0 && oldK > 0.01;
      g.scale.set(1, Math.max(0.05, grow * (1.7 + i * 0.25)) * oldK, 1);
    });

    trees.forEach((tr, i) => {
      const k = popOut(t, T.fencesGone + i * 0.03, 0.15);
      tr.visible = k > 0.01;
      tr.scale.setScalar(Math.max(0.001, k));
    });

    // ---- king -------------------------------------------------------------
    const [kx, kz] = kingPos(t);
    const speed = kingSpeed(t);
    const run = clamp(speed / 3);
    const kingVisible = t < T.city + 0.1;
    king.root.visible = kingVisible;
    king.root.position.set(kx, 0, kz);
    let heading = kingHeading(t);
    if (t > 1.9 && t < 5.2) heading = lerp(heading, -2.3, sstep(1.9, 2.4, t));
    if (t > 8.1 && t < 10.5) heading = -2.4;
    if (t > 12.4 && t < 15.5) heading = -1.2;
    if (t > 16.5 && t < 22.9) heading = -1.7;
    if (t > 23.8 && t < 26.75) heading = Math.PI;
    if (t > 27.45) heading = Math.PI - 0.5;
    king.root.rotation.y = heading;
    const kingFight = t > T.fight[0] + 0.3 && t < T.rivalGone;
    const mining = t > 29.75;
    const swing = kingFight ? Math.sin(t * 18) : mining ? Math.sin(t * 10) : 0;
    king.pose(t * 17, run, { armR: (kingFight || mining) ? -1.3 + swing * 0.9 : 0 });
    let kf = 0;
    for (const ht of [6.0, 6.34, 6.68]) kf = Math.max(kf, 1 - Math.abs(t - ht) / 0.12);
    king.flash(clamp(kf));
    anchors.king.set(kx, 0, kz);

    const planks = carriedPlanks(t);
    const steaks = carriedMeat(t);
    meatStack.forEach((p, i) => {
      p.visible = i < steaks;
      p.position.y = 0.42 + i * 0.082;
    });
    plankStack.forEach((p, i) => {
      p.visible = i < planks;
      p.position.y = 0.46 + steaks * 0.082 + i * 0.16;
      p.rotation.y = ((i * 37) % 7) * 0.03 - 0.09;
    });

    // ---- soldiers ---------------------------------------------------------
    soldiers.forEach((f, i) => {
      const k = popIn(t, T.soldiers + i * 0.05, 0.2) * popOut(t, T.city, 0.1);
      f.root.visible = k > 0.01;
      f.root.scale.setScalar(Math.max(0.001, k) * 0.9);
      const [sx, sz] = soldierPath[i](t);
      const [sx2, sz2] = soldierPath[i](t + 0.05);
      const moving = Math.hypot(sx2 - sx, sz2 - sz) > 0.01;
      f.root.position.set(sx, 0, sz);
      f.root.rotation.y = moving ? Math.atan2(sx2 - sx, sz2 - sz) : Math.atan2(GOLD.c[0] - sx, GOLD.c[1] - sz);
      const fightS = t > T.fight[0] + 0.3 && t < T.rivalGone;
      const mine = t > 29.8;
      const sw = fightS ? Math.sin(t * 18 + i * 2) : mine ? Math.sin(t * 10 + i * 2) : 0;
      f.pose(t * 17 + i, moving ? 1 : 0, { armR: fightS || mine ? -1.3 + sw * 0.9 : 0 });
      anchors.soldiers[i].set(sx, 0, sz);
    });

    // ---- tracks -----------------------------------------------------------
    const cityHide = t < T.cityWall;
    millTrack.update(cityHide ? lin(T.millTrack[0], T.millTrack[1], t) : 0, t - T.sawing[0] - 0.3, 0.3);
    goldTrack.update(cityHide ? lin(T.goldTrack[0], T.goldTrack[1], t) : 0, t - T.goldTrack[1] + 3.2, 0.32);

    // ---- city -------------------------------------------------------------
    city.visible = t >= T.city;
    if (city.visible) {
      for (const p of cityParts) {
        const k = popIn(t, p.t, 0.25);
        p.obj.visible = k > 0;
        p.obj.scale.setScalar(Math.max(0.001, k) * (p.obj.userData.s ?? 1));
      }
    }
    roads.visible = t >= T.city;
  }

  return { scene, camera, update, anchors, fence };
}
