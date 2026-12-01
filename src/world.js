import * as THREE from 'three';
import { DEG, clamp, lerp, lin, sstep, popIn, popOut, rng, polar } from './util.js';
import {
  HALL, PEN, GOLD, GOLD_RING_R, SHEEP, MILLPEN, MILL, VILLAGERS, RIVAL, NOOK_DEG, NECK_DEG, T, CAMERA_FOV,
  kingPos, kingSpeed, kingHeading, kingAngle, millAngle, sheepAngle, westAngle, eastAngle, westArm, eastArm, wallHead, WEST_ARM, EAST_ARM, GOLD_GAP, rivalAngle, redWallAngle, rivalPos, wood, cameraAt, carriedPlanks, carriedMeat, dusk,
} from './timeline.js';
import {
  COLORS, mat, toy, box, rbox, cyl, cone, ball, rock, makeFigure, makeSheep, makeDeadTree, makeHut, makeBigHall,
  makeHouse, makeGoldRock, makeMineHut, makeShed, makeSawmill, makeBridge, makeCactus, makeStall, makeSilo, makeCrops,
  makeWallTower, makeWallSegment,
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
  [1.2, -31.8], [0.2, -28.5], [-1.2, -25], [-3.1, -21.8], [-5.8, -19.2], [-8.2, -17.3], [-11.2, -15.6], [-14.3, -12.8],
  [-16.8, -8.5], [-17.8, -2], [-17.6, 5], [-17.0, 11], [-17.8, 17], [-21, 25], [-23, 46],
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
const POST_SPACING = 0.37;

export function buildPosts() {
  const posts = [];
  const rand = rng(42);
  const add = (x, z, t, off, band) => {
    const big = posts.length % 5 === 0;
    posts.push({
      x, z, t, off, band,
      r: big ? 1.42 : 1.0 + rand() * 0.14,
      h: big ? 1.36 : 0.98 + rand() * 0.18,
      rot: rand() * Math.PI,
    });
  };
  const gone = () => T.fencesGone + rand() * 0.08;

  const arc = (c, r, a0, a1, fn) => {
    const n = Math.max(1, Math.round((r * Math.abs(a1 - a0) * DEG) / POST_SPACING));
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
    const n = Math.max(1, Math.round(len / POST_SPACING));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const info = fn(u);
      add(lerp(a[0], b[0], u), lerp(a[1], b[1], u), info.t, info.off ?? gone(), info.band ?? 'blue');
    }
  };

  // Main pen: 15..150 deg is thrown up as the king runs past, the rest is already standing.
  // Time at which an angle track first reaches a value (tracks here are monotonic).
  const whenAngle = (fn, t0, t1, a, dir = 1) => {
    let lo = t0;
    let hi = t1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if ((fn(m) - a) * dir < 0) lo = m;
      else hi = m;
    }
    return lo;
  };
  const PEN_LEAD = 5; // degrees of fence standing ahead of the king
  arc(PEN.c, PEN.r, 15, 375, (a) => {
    const t = a <= 150 ? (a - PEN_LEAD <= 7.5 ? -10 : whenAngle(kingAngle, 0, 2.2, a - PEN_LEAD) + (a - PEN_LEAD > 126 ? (a - PEN_LEAD - 126) / 60 : 0)) : -10;
    let off;
    if (a > NOOK_DEG - 8.5 && a < NOOK_DEG + 8.5) off = 5.22 + rand() * 0.08;
    else if (a >= NOOK_DEG + 8.5 && a < NECK_DEG + 9) off = 7.4 + rand() * 0.08;
    else if (a > 175.8 && a < 224.2) off = 15.25 + ((224.2 - a) / 48) * 0.25;
    else if (a > GOLD_GAP[0] && a < GOLD_GAP[1]) off = T.goldCorridor[0] - 0.1 + rand() * 0.1;
    return { t, off };
  });
  // The wall closes again beside the neck once the sheep ring is finished.
  arc(PEN.c, PEN.r, NOOK_DEG - 8.5, NECK_DEG - 9, () => ({ t: 7.38 + rand() * 0.1 }));

  // Rival's red pen around the gold rock.
  const redOff = (a) => T.redGone + (((a + 100) % 360) / 360) * 0.08;
  arc(GOLD.c, GOLD.r, 6, 203, (a) => ({ t: -10, band: 'red', off: redOff(a) }));
  arc(GOLD.c, GOLD.r, 366, 203, (a) => ({ t: a >= 296 ? -10 : whenAngle(redWallAngle, 0, 2.05, a, -1), band: 'red', off: redOff(a) }));

  // Nook pushed out of the main pen toward the sheep.
  const apex = polar(PEN.c[0], PEN.c[1], 6.6, NOOK_DEG);
  const nookT = () => lerp(T.nookBuild[0], T.nookBuild[1], rand());
  line(polar(PEN.c[0], PEN.c[1], 5, NOOK_DEG - 10.5), apex, () => ({ t: nookT(), off: 6.5 + rand() * 0.08 }));
  line(apex, polar(PEN.c[0], PEN.c[1], 5, NOOK_DEG + 10.5), () => ({ t: nookT(), off: 6.5 + rand() * 0.08 }));

  // Sheep ring, thrown up while the king runs round the flock.
  arc(SHEEP.c, SHEEP.r, -18.5, 307.5, (a) => ({ t: whenAngle(sheepAngle, 6.36, 7.52, a) }));

  // Sawmill pen merging into the main pen.
  arc(MILLPEN.c, MILLPEN.r, 348.3, 51.7, (a) => ({ t: a > 338 ? T.millPen[0] : a < 94 ? 17.0 - 0.1 + ((94 - a) / 42) * 0.1 : whenAngle(millAngle, 15.3, 17.0, a + 16, -1) }));

  // Outer wall that swallows the rival's pen. The gap in the main pen is fenced again while the wall goes up
  // and opens for good when the red pen falls.
  arc(PEN.c, PEN.r, GOLD_GAP[1], GOLD_GAP[0], (a, u) => ({ t: 25.15 + u * 0.22, off: T.redGone + rand() * 0.06 }));
  line(...westArm(), (u) => ({ t: lerp(WEST_ARM[0], WEST_ARM[1], u) }));
  line(...eastArm(), (u) => ({ t: lerp(EAST_ARM[0], EAST_ARM[1], u) }));
  arc(GOLD.c, GOLD_RING_R, 205, 54, (a) => ({ t: whenAngle(westAngle, 25.5, 26.2, a - 3, -1) }));
  arc(GOLD.c, GOLD_RING_R, 295, 414, (a) => ({ t: whenAngle(eastAngle, 25.3, 26.2, Math.min(408, a + 3)) }));
  return posts;
}

// Loose bundles of posts that travel just ahead of whoever is fencing (they shrink as the wood runs out).
const CLUMP_SIZE = 19;
const CLUMP_SPOTS = [[0, 0]];
for (let i = 0; i < 6; i++) CLUMP_SPOTS.push([Math.cos(i * 60 * DEG) * 0.38, Math.sin(i * 60 * DEG) * 0.38]);
for (let i = 0; i < 12; i++) CLUMP_SPOTS.push([Math.cos((i * 30 + 15) * DEG) * (i % 2 ? 0.74 : 0.68), Math.sin((i * 30 + 15) * DEG) * (i % 2 ? 0.74 : 0.68)]);
function buildClumps() {
  const gp = (r, deg) => polar(GOLD.c[0], GOLD.c[1], r, deg);
  return [
    { band: 'blue', t0: -1, t1: 1.74, pos: (t) => polar(PEN.c[0], PEN.c[1], PEN.r, kingAngle(t) + 11), frac: (t) => 0.25 + 0.75 * clamp(wood(t) / 50) },
    { band: 'red', t0: -1, t1: 2.0, pos: (t) => gp(GOLD.r - 0.1, redWallAngle(t) - 7), frac: (t) => 1 - 0.75 * clamp(t / 2) },
    { band: 'blue', t0: 4.5, t1: 5.22, pos: () => polar(PEN.c[0], PEN.c[1], PEN.r + 0.9, NOOK_DEG), frac: (t) => clamp(wood(t) / 400) },
    { band: 'blue', t0: 6.2, t1: 7.5, pos: (t) => polar(SHEEP.c[0], SHEEP.c[1], SHEEP.r - 0.2, sheepAngle(Math.max(6.36, t)) + 16), frac: (t) => 0.75 - 0.6 * lin(6.36, 7.5, t) },
    { band: 'blue', t0: 14.95, t1: 16.9, pos: (t) => polar(MILLPEN.c[0], MILLPEN.c[1], MILLPEN.r, millAngle(Math.max(15.3, t)) - 22), frac: (t) => 1 - 0.8 * lin(15.2, 16.9, t) },
    ...[0, 1].map((side) => ({
      band: 'blue', t0: 24.45, t1: 26.2,
      pos: (t) => {
        const start = polar(PEN.c[0], PEN.c[1], PEN.r + 1.05, side === 0 ? 105 : 67);
        if (t < 25.08) return start;
        const h = wallHead(side, t + 0.07);
        const k = lin(25.08, 25.25, t);
        return [lerp(start[0], h[0], k), lerp(start[1], h[1], k)];
      },
      frac: (t) => 1 - 0.75 * lin(25.0, 26.2, t),
    })),
  ];
}

function barkTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, 128, 64);
  const rand = rng(21);
  for (let i = 0; i < 46; i++) {
    const x = rand() * 128;
    g.fillStyle = rand() < 0.5 ? 'rgba(90,50,25,0.28)' : 'rgba(255,255,255,0.5)';
    g.fillRect(x, rand() * 40 - 10, 1.5 + rand() * 2.5, 20 + rand() * 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ecd2b0';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(190,140,95,0.9)';
  for (const [r, w] of [[26, 3], [17, 2.4], [8.5, 2.2]]) {
    g.lineWidth = w;
    g.beginPath();
    g.ellipse(33, 31, r, r * 0.96, 0.3, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(190,140,95,0.9)';
  g.beginPath();
  g.arc(33, 31, 2.5, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFence() {
  const posts = buildPosts();
  const clumps = buildClumps();
  const nStatic = posts.length;
  const n = nStatic + clumps.length * CLUMP_SIZE;
  const sideGeo = new THREE.CylinderGeometry(0.182, 0.192, 0.93, 12, 1, true);
  sideGeo.translate(0, 0.465, 0);
  const bevelGeo = new THREE.CylinderGeometry(0.15, 0.182, 0.07, 12, 1, true);
  bevelGeo.translate(0, 0.965, 0);
  const capGeo = new THREE.CircleGeometry(0.15, 12);
  capGeo.rotateX(-Math.PI / 2);
  capGeo.translate(0, 1, 0);
  const bandGeo = new THREE.CylinderGeometry(0.2, 0.203, 0.22, 12, 1, true);
  bandGeo.translate(0, 0.63, 0);

  const lam = (opts) => toy(new THREE.MeshLambertMaterial({ color: 0xffffff, ...opts }));
  const side = new THREE.InstancedMesh(sideGeo, lam({ map: barkTexture() }), n);
  const bevel = new THREE.InstancedMesh(bevelGeo, lam(), n);
  const cap = new THREE.InstancedMesh(capGeo, lam({ map: ringTexture() }), n);
  const band = new THREE.InstancedMesh(bandGeo, lam(), n);
  const layers = [side, bevel, cap, band];
  for (const m of layers) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
  }
  const group = new THREE.Group();
  group.add(...layers);

  const cSide = new THREE.Color(COLORS.logSide);
  const cBevel = new THREE.Color(0xdcb48c);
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
    clumps.forEach((c, ci) => {
      const live = t >= c.t0 && t < c.t1;
      const [cx, cz] = live ? c.pos(t) : [0, 0];
      const count = live ? Math.ceil(c.frac(t) * CLUMP_SIZE) : 0;
      const k0 = popIn(t, c.t0, 0.18) * popOut(t, c.t1 - 0.1, 0.1);
      for (let j = 0; j < CLUMP_SIZE; j++) {
        const i = nStatic + ci * CLUMP_SIZE + j;
        const k = j < count ? Math.max(0.0001, k0) : 0.0001;
        const [ox, oz] = CLUMP_SPOTS[j];
        const big = j % 4 === 0;
        const bob = Math.abs(Math.sin(t * 15 + j * 1.7)) * 0.07;
        q.setFromAxisAngle(up, j);
        v.set(cx + ox, live && j < count ? bob : -5, cz + oz);
        s.set((big ? 1.3 : 1.0) * k, (big ? 1.3 : 1.05) * k, (big ? 1.3 : 1.0) * k);
        m4.compose(v, q, s);
        for (const m of layers) m.setMatrixAt(i, m4);
        side.setColorAt(i, tmp.copy(cSide).lerp(cWhite, 0.18));
        bevel.setColorAt(i, tmp.copy(cBevel).lerp(cWhite, 0.18));
        cap.setColorAt(i, cWhite);
        band.setColorAt(i, c.band === 'red' ? cRed : cBlue);
      }
    });
    for (let i = 0; i < nStatic; i++) {
      const p = posts[i];
      // A new post drops in from a little above and lands with a squash.
      const born = p.t > -1;
      const k = (born ? popIn(t, p.t, 0.2) : 1) * popOut(t, p.off, 0.16);
      const drop = born ? 1 - lin(p.t, p.t + 0.12, t) : 0;
      const land = born ? Math.sin(Math.PI * lin(p.t + 0.12, p.t + 0.3, t)) * 0.12 : 0;
      const flash = born ? 1 - lin(p.t + 0.02, p.t + 0.16, t) : 0;
      q.setFromAxisAngle(up, p.rot);
      v.set(p.x, drop * drop * 0.9, p.z);
      const kk = Math.max(k, 0.0001);
      s.set(p.r * kk * (1 + land), p.h * kk * (1 - land), p.r * kk * (1 + land));
      m4.compose(v, q, s);
      for (const m of layers) m.setMatrixAt(i, m4);
      side.setColorAt(i, tmp.copy(cSide).lerp(cWhite, flash * 0.6));
      bevel.setColorAt(i, tmp.copy(cBevel).lerp(cWhite, flash * 0.6));
      cap.setColorAt(i, cWhite);
      band.setColorAt(i, tmp.copy(p.band === 'red' ? cRed : cBlue).lerp(cWhite, flash * 0.35));
    }
    for (const m of layers) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
  return { group, update, posts, clumps };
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

  const hemi = new THREE.HemisphereLight(0xfff4e6, 0xd49a68, 1.5);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  // warm lamp light that takes over inside the walls at dusk
  const cityLight = new THREE.PointLight(0xffc8c0, 0, 19, 1.1);
  cityLight.position.set(HALL[0], 7, HALL[1] + 0.5);
  scene.add(hemi, sun, sun.target, cityLight);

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
  scene.add(ribbon(riverCurve, 5.0, 0.012, 0xd9a066));
  // Water and lamp-lit ground keep their own glow when the light turns to dusk.
  const glow = [];
  const DEEP = new THREE.Color(0x1f62ee);
  const glowing = (mesh, strength) => {
    glow.push({ material: mesh.material, base: mesh.material.color.clone(), strength, deep: DEEP });
    return mesh;
  };
  scene.add(glowing(ribbon(riverCurve, 4.3, 0.02, 0x8fd4f4), 0.1));
  scene.add(glowing(ribbon(riverCurve, 3.8, 0.03, COLORS.water), 0.3));
  scene.add(glowing(ribbon(riverCurve, 1.8, 0.035, 0x2f95dc), 0.45));
  {
    // thin white flow streaks
    const rand = rng(77);
    const pos = [];
    for (let i = 0; i < 110; i++) {
      const u0 = rand() * 0.96;
      const len = 0.006 + rand() * 0.012;
      const off = (rand() - 0.5) * 3.0;
      const p0 = riverCurve.getPoint(u0);
      const p1 = riverCurve.getPoint(u0 + len);
      const tan = riverCurve.getTangent(u0);
      const nx = -tan.z;
      const nz = tan.x;
      const w = 0.035;
      pos.push(
        p0.x + nx * (off - w), 0.04, p0.z + nz * (off - w), p0.x + nx * (off + w), 0.04, p0.z + nz * (off + w), p1.x + nx * (off + w), 0.04, p1.z + nz * (off + w),
        p0.x + nx * (off - w), 0.04, p0.z + nz * (off - w), p1.x + nx * (off + w), 0.04, p1.z + nz * (off + w), p1.x + nx * (off - w), 0.04, p1.z + nz * (off - w),
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const streaks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    scene.add(streaks);
  }
  for (const [bx, bz] of [[-4.4, -20.5], [-17.6, 5.5]]) {
    const bridge = makeBridge(4.3, 2.1);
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
    const FACE = [0xa9563f, 0x9c4c3a, 0xb46045];
    const TOP = [0xd08a62, 0xc67f5a];
    // A mesa is two or three stacked slabs, each a little smaller and set back, with a paler cap.
    const mesa = (x, z, w, d, h, rot = 0, tiers = 2) => {
      const g = new THREE.Group();
      let y = 0;
      let ww = w;
      let dd = d;
      let zz = 0;
      let xx = 0;
      for (let i = 0; i < tiers; i++) {
        const hh = (h / tiers) * (i === 0 ? 1.15 : 0.9);
        g.add(rbox(ww, hh, dd, FACE[Math.floor(rand() * 3)], xx, y + hh / 2, zz, 0.18));
        g.add(rbox(ww * 0.97, 0.22, dd * 0.97, TOP[i % 2], xx, y + hh + 0.02, zz, 0.1));
        y += hh;
        xx += (rand() - 0.5) * ww * 0.18;
        zz -= dd * 0.12;
        ww *= 0.72 + rand() * 0.1;
        dd *= 0.7 + rand() * 0.1;
      }
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      cliffs.add(g);
    };
    // right of the waterfall: a tall wall that steps forward in blocks toward the east
    mesa(8, -36, 10, 10, 10, 0.05, 3);
    mesa(16, -33.5, 10, 11, 9.5, -0.1, 3);
    mesa(24, -29, 10, 12, 10, 0.12, 3);
    mesa(32, -23, 11, 14, 9, -0.08, 3);
    mesa(41, -16, 12, 16, 10, 0.1, 3);
    mesa(5.6, -30.8, 4.2, 4, 5.5, 0.2, 2);
    mesa(9.6, -28.4, 5, 4.6, 6, -0.2, 3);
    mesa(14.4, -26.2, 5.2, 5, 6.5, 0.25, 3);
    mesa(19.2, -22.8, 5.4, 5.4, 6, -0.15, 3);
    mesa(23.6, -18.4, 5, 5, 5, 0.3, 2);
    mesa(7.4, -26.6, 2.4, 2.2, 2.0, 0.5, 2);
    mesa(11.8, -23.8, 2.8, 2.4, 2.4, -0.4, 2);
    mesa(16.6, -20.6, 2.2, 2.0, 1.6, 0.2, 1);
    mesa(15.2, -12.6, 4.2, 4.6, 3.6, 0.35, 2);
    mesa(18.6, -9.4, 2.4, 2.4, 1.8, -0.3, 1);
    mesa(22, 2, 3, 3, 2.2, 0.4, 2);
    // left of the waterfall: lower and further back
    mesa(-6.5, -38, 9, 8, 7.5, -0.06, 3);
    mesa(-15.5, -37.5, 9.5, 9, 8, 0.08, 3);
    mesa(-25, -36, 10, 10, 8.5, -0.1, 3);
    mesa(-35, -32, 11, 12, 9, 0.1, 3);
    mesa(-3.4, -32.4, 3.0, 2.8, 3.0, 0.4, 2);
    mesa(-15.2, -22.6, 2.8, 2.4, 1.7, 0.3, 1);
    mesa(-26, -24, 3.4, 3, 2.4, -0.2, 2);
    // the notch the water falls through
    mesa(1.4, -37.5, 7, 8, 7, 0, 2);
    cliffs.add(box(160, 2.0, 60, 0x9c4c3a, 0, 1.0, -70));
    // waterfall and plunge pool
    const fallMat = new THREE.MeshLambertMaterial({ color: 0x58b8f2, emissive: 0x1a4a7a });
    const fall = new THREE.Mesh(new THREE.BoxGeometry(3.9, 9.4, 0.5), fallMat);
    fall.position.set(1.7, 4.4, -33.3);
    fall.rotation.z = -0.16; // the water slants down toward the west, like the reference fall
    cliffs.add(fall);
    for (const [fx, fy, fw] of [[2.5, 8.9, 4.4], [1.6, 4.6, 4.0]]) cliffs.add(rbox(fw, 0.5, 0.9, 0xf4fbff, fx, fy, -33.0, 0.2, { emissive: 0x8a98a8 }));
    glow.push({ material: fallMat, base: new THREE.Color(0x1a4a7a), strength: 2.2, floor: 1 });
    for (let i = 0; i < 9; i++) {
      fall.add(box(0.14, 6.5 + rand() * 2.4, 0.06, 0xdff3ff, -1.6 + i * 0.4 + rand() * 0.1, (rand() - 0.5) * 1.2, 0.27, { emissive: 0x6a8aa0 }));
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.5, 20), new THREE.MeshLambertMaterial({ color: COLORS.water }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.4, 0.032, -29.6);
    pool.scale.set(1, 1.15, 1);
    cliffs.add(glowing(pool, 0.6));
    const rim = new THREE.Mesh(new THREE.CircleGeometry(3.9, 20), new THREE.MeshLambertMaterial({ color: 0x8fd4f4 }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(0.4, 0.022, -29.6);
    rim.scale.set(1, 1.15, 1);
    cliffs.add(glowing(rim, 0.4));
    for (let i = 0; i < 9; i++) {
      cliffs.add(ball(0.5 + rand() * 0.4, 0xf2fbff, 0.1 + (i - 4) * 0.42 + rand() * 0.2, 0.25, -32.6 + rand() * 0.7, 0, { emissive: 0x8090a0 }));
    }
    for (let i = 0; i < 16; i++) {
      const x = -40 + rand() * 80;
      const z = -26 + rand() * 46;
      if (Math.hypot(x, z) < 15 || (x < -11 && x > -21)) continue;
      cliffs.add(rock(0.35 + rand() * 0.7, 0xb86f4c, x, 0.25, z, 100 + i));
    }
  }
  scene.add(cliffs);

  // --- fences ---------------------------------------------------------------
  const fence = makeFence();
  scene.add(fence.group);

  // --- hall -----------------------------------------------------------------
  const HUT_SCALE = 0.95;
  const hut = makeHut();
  hut.group.position.set(HALL[0], 0, HALL[1]);
  hut.group.rotation.y = 0.15;
  scene.add(hut.group);
  const bigHall = makeBigHall();
  bigHall.group.position.set(HALL[0], 0, HALL[1]);
  bigHall.group.rotation.y = -0.6;
  scene.add(bigHall.group);

  // --- gold rock, mine hut, rival -------------------------------------------
  const goldRock = makeGoldRock();
  const GOLD_SCALE = 0.84;
  goldRock.position.set(GOLD.c[0] - 0.15, 0, GOLD.c[1] - 0.5);
  scene.add(goldRock);
  const mineHut = makeMineHut();
  mineHut.group.position.set(GOLD.c[0] + 1.1, 0, GOLD.c[1] + 0.1);
  mineHut.group.rotation.y = -0.3;
  scene.add(mineHut.group);

  const rival = makeFigure({ body: 0xc4302a, sleeves: 0x8a2622, cape: COLORS.red, crown: true, legs: 0x4a2c2c, boots: 0x33201c, moustache: 0x6a4028 });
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
    grassPatch.position.set(SHEEP.c[0] + 0.45, 0, SHEEP.c[1] - 0.4);
  }
  scene.add(grassPatch);
  const looseSheep = [[-0.7, -0.3, 0.6], [0.7, 0.0, 2.4], [0.2, 1.0, 4.0]].map(([dx, dz, rot], i) => {
    const s = makeSheep(i + 1);
    s.position.set(SHEEP.c[0] + 0.45 + dx, 0, SHEEP.c[1] - 0.4 + dz);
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
    const f = makeFigure({ body: 0xe9dfcc, hair: i === 0 ? 0xf0d48a : 0x7a4a2e, legs: 0xcfc2a8, boots: 0x6a3c28, belt: 0xb04a3a });
    f.root.position.set(x + 0.45, 0.22, z);
    f.root.rotation.set(-Math.PI / 2, 0, i === 0 ? 1.1 : 0.5);
    scene.add(f.root);
    return f;
  });
  const workers = VILLAGERS.map(([x, z], i) => {
    const f = makeFigure({ body: COLORS.blue, sleeves: 0xe9dfcc, hair: i === 0 ? 0xf0d48a : 0x7a4a2e, legs: 0x2c4a9c, boots: 0x6a3c28 });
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
  // [x, z, height, seed, time it is felled]
  const TREES = [[-2.2, -2.3, 2.5, 3, 4.45], [-2.9, 1.5, 2.9, 4, 14.1], [-1.8, 1.95, 2.6, 5, 14.85], [-0.5, 3.3, 2.2, 8, 99], [4.4, 6.9, 2.6, 6, 99], [-8.9, 3.7, 2.4, 7, 99]];
  const trees = TREES.map(([x, z, h, s]) => {
    const tr = makeDeadTree(h, s);
    tr.position.set(x, 0, z);
    scene.add(tr);
    return tr;
  });

  // --- king -----------------------------------------------------------------
  const king = makeFigure({ body: 0x3560c8, sleeves: 0xaeb8c8, shoulders: COLORS.steel, emblem: COLORS.gold, cape: 0x2b78f2, crown: true, legs: 0xf4f1ea, boots: 0xf2c230, belt: COLORS.gold });
  scene.add(king.root);
  const plankStack = [];
  const meatStack = [];
  for (let i = 0; i < 30; i++) {
    const p = box(0.62, 0.1, 0.36, i % 2 ? 0xc79a68 : 0xb98656, 0, 0, -0.44);
    king.rig.add(p);
    plankStack.push(p);
  }
  for (let i = 0; i < 16; i++) {
    const p = box(0.5, 0.12, 0.38, i % 2 ? 0xf48a9a : 0xfde6e6, 0, 0, -0.44);
    king.rig.add(p);
    meatStack.push(p);
  }

  // --- soldiers ---------------------------------------------------------------
  const soldiers = [0, 1].map((i) => {
    const f = makeFigure({ body: COLORS.blue, sleeves: 0xe9dfcc, hair: i === 0 ? 0xf0d48a : 0x7a4a2e, legs: 0x2c4a9c, boots: 0x6a3c28, scale: 0.9 });
    const sword = new THREE.Group();
    sword.add(box(0.06, 0.5, 0.03, COLORS.steel, 0, -0.5, 0.12), box(0.2, 0.05, 0.06, COLORS.gold, 0, -0.28, 0.12));
    sword.rotation.x = 1.2;
    f.armR.add(sword);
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
  const lamps = [];
  const housePops = [];
  {
    const rand = rng(2024);
    const place = (obj, x, z, t, s = 1, rot = null) => {
      obj.userData.s = s;
      obj.position.set(x, 0, z);
      if (rot !== null) obj.rotation.y = rot;
      city.add(obj);
      cityParts.push({ obj, t });
      return obj;
    };
    // Three loose rings of small houses round the hall; the inner ring pops up first.
    const RESERVED = [[8.8, -0.9, 2.3], [3.8, -8.6, 1.7], [2.4, -7.0, 1.5], [-7.3, -0.8, 1.6]];
    [[3.5, 7, 12], [6.4, 11, 0], [9.2, 14, 9]].forEach(([r, n, phase], ring) => {
      for (let i = 0; i < n; i++) {
        const a = (phase + (i * 360) / n + (rand() - 0.5) * 10) * DEG;
        const rr = r + (rand() - 0.5) * 0.7;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const rot = (rand() - 0.5) * 1.3;
        const sc = (ring === 0 ? 1.2 : 0.95) + rand() * 0.2;
        if (RESERVED.some(([qx, qz, qr]) => Math.hypot(x - qx, z - qz) < qr)) continue;
        const when = T.city + 0.08 + ring * 0.13 + rand() * 0.1;
        place(makeHouse(300 + housePops.length), x, z, when, sc, rot);
        housePops.push({ x: HALL[0] + x, z: HALL[1] + z, t: when });
        lamps.push(new THREE.Vector3(HALL[0] + x + Math.sin(rot) * 0.9, 0.7, HALL[1] + z + Math.cos(rot) * 0.9));
      }
    });
    place(makeStall(), -7.3, -0.8, T.city + 0.3, 1.25, 0.3);
    place(makeSilo(), 3.8, -8.6, T.city + 0.22, 1.35, 0);
    const pile = new THREE.Group();
    for (let i = 0; i < 7; i++) pile.add(rock(0.3 + rand() * 0.25, COLORS.gold, (rand() - 0.5) * 1.3, 0.25 + rand() * 0.3, (rand() - 0.5) * 1.0, 60 + i, { emissive: 0x6a3400 }));
    place(pile, 2.4, -7.0, T.city + 0.26, 1, 0);
    place(makeCrops(3), 8.8, -0.9, T.city + 0.34, 1.05, 0.06);
    for (const [x, z, sd] of [[-1.4, -10.9, 1], [-8.8, -6.1, 2], [-9.6, -5.0, 3], [5.9, -9.0, 4], [8.9, -7.0, 5], [-10.2, 1.2, 6]]) {
      place(makeCactus(sd), x, z, T.city + 0.3 + rand() * 0.1, 1.5, rand() * 3);
    }
    for (const [x, z] of [[-1.2, -1.6], [1.5, 1.6], [-3.6, 1.2], [2.2, -5.2], [-6.2, 3.4], [6.2, 2.6], [0.4, 6.6]]) {
      const lamp = new THREE.Group();
      lamp.add(cyl(0.05, 0.06, 0.9, COLORS.woodDark, 0, 0.45, 0, 5));
      lamp.add(box(0.2, 0.22, 0.2, 0xffd070, 0, 0.98, 0, { emissive: 0xc88a20 }));
      place(lamp, x, z, T.city + 0.35, 1, 0);
      lamps.push(new THREE.Vector3(HALL[0] + x, 1.0, HALL[1] + z));
    }

    // wall: an uneven ring of towers (the short side is the gate)
    const R = 12;
    const C = [-0.2, 0.3];
    const ANG = [90, 59, 29, -3, -35, -69, -102, -119, -152, -184, -216, -245];
    const V = ANG.map((a) => polar(C[0], C[1], R, a));
    const shape = new THREE.Shape();
    V.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    const yard = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: 0xd9806a }));
    yard.rotation.x = -Math.PI / 2;
    yard.position.y = 0.016;
    yard.receiveShadow = true;
    glow.push({ material: yard.material, base: yard.material.color.clone(), strength: 0.2 });
    const yardHolder = new THREE.Group();
    yardHolder.add(yard);
    // darker trodden paths between the houses
    const pathMat = new THREE.MeshLambertMaterial({ color: 0xa85a3a, transparent: true, opacity: 0.55 });
    for (const pts of [[[-3.2, 11.2], [-2, 6], [0, 2.2], [0.3, -3], [0.2, -9.5]], [[-10, 0.8], [-4, 1.6], [0, 2.2], [5, 0.2], [10.5, 0.6]], [[-6.5, -6.5], [-3, -2.5], [0, 2.2], [3.5, 5.5], [6.5, 8.6]]]) {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const m = ribbon(curve, 0.9, 0.02, 0xa85a3a, 40);
      m.material = pathMat;
      yardHolder.add(m);
    }
    city.add(yardHolder);
    cityParts.push({ obj: yardHolder, t: T.cityWall + 0.25 });
    const N = V.length;
    for (let i = 0; i < N; i++) {
      const [x0, z0] = V[i];
      const [x1, z1] = V[(i + 1) % N];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const gate = i === 6;
      const seg = gate ? new THREE.Group() : makeWallSegment(len);
      if (gate) {
        seg.add(box(len, 1.5, 0.6, 0xd2d4dc, 0, 0.75, 0));
        seg.add(box(len * 0.5, 1.1, 0.64, 0x4a3a34, 0, 0.55, 0));
        seg.add(box(len, 0.3, 0.7, 0xe4e6ee, 0, 1.6, 0));
      }
      seg.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      // banners face outward
      if (Math.cos(seg.rotation.y) * ((z0 + z1) / 2 - C[1]) - Math.sin(seg.rotation.y) * ((x0 + x1) / 2 - C[0]) < 0) seg.rotation.y += Math.PI;
      seg.userData.s = 1;
      city.add(seg);
      cityParts.push({ obj: seg, t: T.cityWall + (i / N) * 0.2 });
      const tower = makeWallTower();
      tower.position.set(x0, 0, z0);
      tower.rotation.y = Math.atan2(x0 - C[0], z0 - C[1]);
      tower.userData.s = 1.3;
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
      const m = ribbon(curve, w, 0.016, 0xa8704e, 60, { transparent: true, opacity: 0.7 });
      roads.add(m);
    };
    mk([[-3.2, 11.8], [-4.5, 15], [-8, 20], [-14.5, 26.5], [-26, 36]], 1.0);
    mk([[-4.5, 15], [0, 15.6], [5, 16.6], [12.5, 21.7], [24, 32]], 0.9);
    mk([[-6, 17.6], [-6.4, 26], [-5, 42]], 0.8);
    mk([[11.6, 2], [16, 3], [23, 1], [38, 4]], 0.8);
    const tree = makeDeadTree(2.2, 12);
    tree.position.set(-6.2, 0, 23.4);
    roads.add(tree);
    const tree2 = makeDeadTree(1.8, 13);
    tree2.position.set(9.5, 0, 24);
    roads.add(tree2);
    for (const [x, z, sd] of [[-12.5, 14, 7], [13.5, -13, 8], [15, 9, 9], [-11, -19, 10]]) {
      const c = makeCactus(sd);
      c.position.set(x, 0, z);
      c.scale.setScalar(1.4);
      roads.add(c);
    }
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
    housePops,
    lamps,
    gold: new THREE.Vector3(GOLD.c[0] + 0.3, 0, GOLD.c[1]),
    mill: new THREE.Vector3(MILL[0], 0, MILL[1]),
    millTrack,
    goldTrack,
  };

  // The two helpers carry the outer wall round the gold, then close in on the rival from both sides.
  const helperKeys = [
    [[26.2, null], [26.6, [4.5, -15.4]], [26.9, [1.4, -14.6]], [27.2, [-0.5, -11.7]], [28.0, [-0.3, -11.4]], [29.3, [-0.3, -11.4]], [29.8, [0.45, -11.1]]],
    [[26.2, null], [26.6, [5.0, -15.3]], [26.9, [5.8, -12.9]], [27.2, [5.1, -11.2]], [28.0, [4.0, -10.7]], [29.3, [4.0, -10.7]], [29.9, [3.75, -10.5]]],
  ];
  const soldierPath = [0, 1].map((i) => (t) => {
    const start = polar(PEN.c[0], PEN.c[1], PEN.r + 0.45, i === 0 ? 110 : 74);
    if (t < 25.08) return start;
    if (t <= 26.2) {
      const h = wallHead(i, t - 0.06);
      const [gx, gz] = GOLD.c;
      const d = Math.hypot(h[0] - gx, h[1] - gz);
      const inward = t < (i === 0 ? WEST_ARM[1] : EAST_ARM[1]) ? 0 : 0.55;
      const q = [gx + ((h[0] - gx) / d) * (d - inward), gz + ((h[1] - gz) / d) * (d - inward)];
      const k = lin(25.08, 25.25, t);
      return [lerp(start[0], q[0], k), lerp(start[1], q[1], k)];
    }
    const keys = helperKeys[i];
    keys[0][1] = keys[0][1] || soldierPath[i](26.2);
    for (let j = 0; j < keys.length - 1; j++) {
      if (t <= keys[j + 1][0]) {
        const u = sstep(keys[j][0], keys[j + 1][0], t);
        return [lerp(keys[j][1][0], keys[j + 1][1][0], u), lerp(keys[j][1][1], keys[j + 1][1][1], u)];
      }
    }
    return keys[keys.length - 1][1];
  });

  const baseHemi = new THREE.Color(0xfff4e6);
  const baseGround = new THREE.Color(0xd49a68);
  const baseSun = new THREE.Color(0xfff0d8);
  const duskHemi = new THREE.Color(0xc4a4ff);
  const duskGround = new THREE.Color(0xa884d8);
  const duskSun = new THREE.Color(0xe0b8e8);

  function update(t) {
    // ---- camera -----------------------------------------------------------
    const [cx, cz, ppu, yawDeg, pitchDeg] = cameraAt(t);
    const dist = FOCAL / ppu;
    const pitch = pitchDeg * DEG;
    const yaw = yawDeg * DEG;
    const back = Math.cos(pitch) * dist;
    camera.position.set(cx - Math.sin(yaw) * back, Math.sin(pitch) * dist, cz + Math.cos(yaw) * back);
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
    const dk = sstep(0, 1, dusk(t));
    hemi.color.copy(baseHemi).lerp(duskHemi, dk);
    hemi.groundColor.copy(baseGround).lerp(duskGround, dk);
    sun.color.copy(baseSun).lerp(duskSun, dk);
    sun.intensity = lerp(2.2, 0.36, dk);
    hemi.intensity = lerp(1.5, 0.48, dk);
    cityLight.intensity = dk * 22;
    for (const gl of glow) {
      gl.material.emissive.copy(gl.base).multiplyScalar(gl.strength * (gl.floor ? Math.max(dk, 1 / gl.strength) : dk));
      if (gl.deep) {
        gl.material.color.copy(gl.base).lerp(gl.deep, dk * 0.7);
        gl.material.emissive.copy(gl.material.color).multiplyScalar(gl.strength * dk);
      }
    }

    // ---- fences -----------------------------------------------------------
    fence.update(t);

    // ---- hall -------------------------------------------------------------
    const hutScale = popOut(t, T.hall2 - 0.06, 0.06);
    hut.group.visible = hutScale > 0.01;
    const squash = 1 + 0.18 * Math.sin(Math.PI * lin(T.hallBlue - 0.05, T.hallBlue + 0.3, t));
    // the hut stretches tall and thin just before it is replaced
    const pre = 1 + 0.5 * sstep(30.93, T.hall2 - 0.06, t);
    const thin = 1 - 0.22 * sstep(30.93, T.hall2 - 0.06, t);
    hut.group.scale.set(hutScale * (2 - squash) * thin, hutScale * squash * pre, hutScale * (2 - squash) * thin).multiplyScalar(HUT_SCALE);
    hut.roofA.visible = t < T.hallBlue;
    hut.roofB.visible = t >= T.hallBlue;
    hut.pennant.rotation.y = Math.sin(t * 6) * 0.3;
    const bh = popIn(t, T.hall2, 0.2);
    bigHall.group.visible = bh > 0;
    const flameK = lin(T.flames[0], T.flames[0] + 0.15, t) * (1 - lin(T.flames[1] - 0.15, T.flames[1], t));
    const hallK = Math.max(0.001, bh) * (1 + 0.06 * flameK);
    bigHall.group.scale.set(hallK * 0.9, hallK * 1.1, hallK * 0.9);
    // the storeys arrive one after another, each with a small bounce
    for (const [part, at] of [[bigHall.frame, T.hallFrame], [bigHall.upper, T.hallUpper], [bigHall.roof, T.hall3]]) {
      const k = popIn(t, at, 0.16);
      part.visible = k > 0;
      part.scale.set(1, Math.max(0.001, k), 1);
    }
    bigHall.roof.position.y = (1 - lin(T.hall3, T.hall3 + 0.1, t)) * 1.2;
    bigHall.badgeGold.visible = t >= T.flames[0] - 0.14;
    bigHall.badge.visible = !bigHall.badgeGold.visible;

    // ---- gold / mine / rival -----------------------------------------------
    const oldK = popOut(t, T.cityWall, 0.12);
    goldRock.visible = oldK > 0.01;
    goldRock.scale.setScalar(Math.max(0.001, oldK) * GOLD_SCALE);
    mineHut.group.visible = oldK > 0.01;
    mineHut.group.scale.setScalar(Math.max(0.001, oldK));
    mineHut.roofs[0].visible = t < 20;
    mineHut.roofs[1].visible = t >= 20 && t < T.redGone + 0.05;
    mineHut.roofs[2].visible = t >= T.redGone + 0.05;

    const rk = popOut(t, T.rivalGone, 0.12);
    rival.root.visible = rk > 0.01;
    rival.root.scale.setScalar(Math.max(0.001, rk));
    const shooting = Math.max(0, ...[5.85, 6.2, 6.53].map((st) => 1 - Math.abs(t - st) / 0.16));
    const fighting = t > T.fight[0] && t < T.rivalGone;
    const [rvx, rvz] = rivalPos(t);
    const [rvx2, rvz2] = rivalPos(t + 0.05);
    const rivalRun = Math.hypot(rvx2 - rvx, rvz2 - rvz) > 0.01;
    const fightK = sstep(26.7, 27.2, t);
    rival.root.position.set(lerp(rvx, 1.5, fightK), 0, lerp(rvz, -10.2, fightK));
    anchors.rival.copy(rival.root.position);
    rival.root.rotation.y = rivalRun ? Math.atan2(rvx2 - rvx, rvz2 - rvz) : fighting ? Math.PI + 0.3 : 0.5;
    rival.pose(t * 16, rivalRun ? 1 : fighting ? 0.5 : 0, { armR: -2.2 * shooting, lean: shooting * 0.2 });
    let rf = 0;
    for (const ht of [27.55, 28.05, 28.5]) rf = Math.max(rf, 1 - Math.abs(t - ht) / 0.1);
    rival.flash(clamp(rf) * 0.9);

    // ---- sheep ------------------------------------------------------------
    const shedK = popIn(t, T.shed, 0.3);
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
    mill.group.visible = true;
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
      const felled = TREES[i][4];
      const k = popOut(t, Math.min(felled, T.fencesGone + i * 0.03), 0.15);
      tr.visible = k > 0.01;
      tr.scale.setScalar(Math.max(0.001, k));
      // Trees shake while the king is chopping them.
      const chop = felled < 90 && t > felled - 1.0 && t < felled;
      tr.rotation.z = chop ? Math.sin(t * 40) * 0.05 : 0;
    });

    // ---- king -------------------------------------------------------------
    const [kx, kz] = kingPos(t);
    const speed = kingSpeed(t);
    const run = clamp(speed / 3);
    const kingVisible = t < T.city + 0.1;
    king.root.visible = kingVisible;
    king.root.position.set(kx, 0, kz);
    king.root.scale.setScalar(1.12);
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
      p.position.y = 0.45 + i * 0.14;
      p.rotation.y = ((i * 29) % 5) * 0.05 - 0.1;
    });
    plankStack.forEach((p, i) => {
      p.visible = i < planks;
      p.position.y = 0.46 + steaks * 0.14 + i * 0.11;
      p.rotation.y = ((i * 37) % 7) * 0.03 - 0.09;
    });

    // ---- soldiers ---------------------------------------------------------
    soldiers.forEach((f, i) => {
      const k = popIn(t, 24.9 + i * 0.05, 0.2) * popOut(t, T.city, 0.1);
      f.root.visible = k > 0.01;
      f.root.scale.setScalar(Math.max(0.001, k) * 0.8);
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
    const cityHide = t < T.city + 0.25;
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
