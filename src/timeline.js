import { track, smoothTrack, polar, lin, lerp, clamp } from './util.js';
import { CAMERA_PATH, CAMERA_PATH_FPS } from './camera-path.js';

export const DURATION = 40.77;
export const CUT = 35.4667; // hard cut to the end card
export const FPS = 30;

// ---------------------------------------------------------------------------
// World layout (x = east, z = south, units roughly "fence post = 0.5 wide")
// ---------------------------------------------------------------------------
export const HALL = [0, 0];
export const PEN = { c: [0, 0.1], r: 4.9 }; // main blue pen
export const GOLD = { c: [3.0, -11.3], r: 3.95 }; // red pen around the gold rock
export const GOLD_RING_R = 5.5;
export const SHEEP = { c: [-5.6, -5.4], r: 3.3 };
export const MILLPEN = { c: [-6.15, 3.4], r: 4.75 };
export const MILL = [-7.5, 4.4];
export const VILLAGERS = [
  [-6.4, 0.95],
  [-5.65, 1.6],
];
export const RIVAL = [0.9, -10.3];
export const NOOK_DEG = 128;
export const NECK_DEG = 141;
export const NOOK = polar(PEN.c[0], PEN.c[1], 5.5, NOOK_DEG);
// The king is out of sight between these two times (end of the gold ring, back at the pen).

// ---------------------------------------------------------------------------
// HUD counters (values read off the reference HUD)
// ---------------------------------------------------------------------------
const woodTrack = track([
  [0.0, 50], [0.4, 38], [0.8, 27], [1.2, 15], [1.6, 3], [1.7, 0], [3.47, 0], [3.6, 96], [3.8, 236],
  [4.0, 386], [4.2, 525], [4.4, 540], [4.6, 410], [4.8, 280], [5.0, 140], [5.2, 10], [5.22, 0],
  [13.3, 0], [13.4, 100], [13.5, 250], [13.6, 300], [13.8, 327], [14.0, 600], [14.2, 600], [14.4, 900],
  [14.6, 1035], [14.8, 1200], [15.0, 713], [15.2, 188], [15.28, 0], [19.75, 0], [19.8, 40],
  [20.0, 200], [20.2, 286], [20.4, 400], [20.6, 600], [20.8, 700], [21.0, 800], [21.2, 1000],
  [21.4, 1040], [21.5, 1180], [21.6, 1203], [21.8, 1211], [22.5, 1237], [23.5, 1282], [24.0, 1307], [24.2, 1318],
  [24.31, 1322], [24.4, 1135], [24.6, 732], [24.8, 330], [24.96, 20], [25.0, 22], [25.2, 30],
  [26.0, 68], [27.0, 114], [28.0, 155], [29.0, 197], [29.8, 226], [30.0, 233], [30.5, 251],
  [31.0, 269], [31.5, 292], [32.0, 313], [32.5, 335], [32.73, 342], [33.0, 372], [33.27, 506],
  [33.5, 617], [34.0, 861], [34.5, 1106], [35.0, 1350], [35.4, 1550], [35.47, 1585],
]);

const meatTrack = track([
  [9.31, 0], [9.4, 15], [9.6, 49], [9.8, 79], [10.0, 110], [10.2, 143], [10.25, 150], [17.36, 150],
  [17.4, 145], [17.6, 121], [17.8, 96], [18.0, 73], [18.2, 50], [18.4, 27], [18.6, 4], [18.63, 0],
  [32.92, 0], [33.0, 5], [33.27, 21], [33.5, 35], [34.0, 64], [34.5, 94], [35.0, 124], [35.4, 149],
  [35.47, 153],
]);

const goldTrack = track([
  [29.88, 0], [30.0, 7], [30.27, 23], [30.5, 37], [30.73, 52], [31.0, 68], [31.5, 108], [32.0, 145],
  [32.27, 166], [32.5, 183], [32.73, 195], [33.0, 211], [33.27, 228], [33.5, 242], [34.0, 273],
  [34.5, 303], [35.0, 334], [35.4, 359], [35.47, 363],
]);

// Values are read from the reference HUD on exact frames, so no time offset is applied.
export const wood = (t) => woodTrack(t);
export const meat = (t) => meatTrack(t);
export const gold = (t) => goldTrack(t);
export const MEAT_ROW_T = 9.3;
export const GOLD_ROW_T = 29.88;

// Planks / steaks carried on the king's back.
export const carriedPlanks = (t) => (t < 16 ? Math.min(26, Math.round(wood(t) / 45)) : 0);
export const carriedMeat = (t) => (t > 9 && t < 18.7 ? Math.round(meat(t) / 10) : 0);

// ---------------------------------------------------------------------------
// King path
// ---------------------------------------------------------------------------
const pp = (r, deg) => polar(PEN.c[0], PEN.c[1], r, deg);
const gp = (r, deg) => polar(GOLD.c[0], GOLD.c[1], r, deg);
const mp = (r, deg) => polar(MILLPEN.c[0], MILLPEN.c[1], r, deg);

// Keeps a measured point at most `r` away from a pen centre (the king always runs just inside the fence).
const inside = (c, r, p) => {
  const dx = p[0] - c[0];
  const dz = p[1] - c[1];
  const d = Math.hypot(dx, dz);
  return d <= r ? p : [c[0] + (dx / d) * r, c[1] + (dz / d) * r];
};

/** Angle (degrees, about the pen centre) the king has reached on his opening lap. */
export const kingAngle = track([
  [0, 7], [0.5, 45], [1.0, 75], [1.7, 110], [2.2, 126],
]);
/** Angle of the king about the sawmill pen while he fences it in (he runs south, west, then north). */
export const sheepAngle = track([[6.36, -18.5], [6.5, 60], [6.7, 100], [6.9, 130], [7.1, 175], [7.3, 215], [7.5, 307.5]]);
export const millAngle = track([
  [15.3, 338], [15.5, 300], [15.75, 255], [16.0, 215], [16.25, 189], [16.5, 158], [16.75, 131], [17.0, 94],
]);
// The outer wall round the gold is carried out from the top of the main pen by two helpers: one goes up the west
// side and clockwise over the north, the other along the south-east and up the east side. They meet in the north-east.
export const GOLD_GAP = [66, 99]; // degrees of the main pen that open for it
export const WEST_ARM = [25.08, 25.5];
export const EAST_ARM = [25.08, 25.3];
export const westAngle = track([[25.5, 205], [25.6, 185], [25.75, 135], [25.9, 92], [26.05, 68], [26.2, 54]]);
export const eastAngle = track([[25.3, 295], [25.6, 345], [25.75, 360], [25.9, 374], [26.05, 392], [26.2, 408]]);
const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
export const westArm = () => [polar(PEN.c[0], PEN.c[1], PEN.r, 113), polar(GOLD.c[0], GOLD.c[1], GOLD_RING_R, 205)];
export const eastArm = () => [polar(PEN.c[0], PEN.c[1], PEN.r, GOLD_GAP[0] - 2), polar(GOLD.c[0], GOLD.c[1], GOLD_RING_R, 295)];
/** Leading end of each half of the outer wall (where the loose bundle of posts is). */
export function wallHead(side, t) {
  const west = side === 0;
  const [a, b] = west ? westArm() : eastArm();
  const arm = west ? WEST_ARM : EAST_ARM;
  if (t < arm[1]) return mix(a, b, lin(arm[0], arm[1], t));
  return polar(GOLD.c[0], GOLD.c[1], GOLD_RING_R, west ? westAngle(t) : eastAngle(t));
}

// Positions read off the reference on exact frames and unprojected with the measured camera.
const kingKeys = [
  [0.0, [3.95, -0.37]], [0.5, [2.76, -2.64]], [1.0, [1.18, -4.4]], [1.7, [-1.73, -4.62]], [2.2, [-3.07, -4.12]],
].map(([t, p]) => [t, inside(PEN.c, PEN.r - 0.2, p)]);
kingKeys.push(
  [3.5, [-2.87, -2.78]], [5.2, [-2.87, -3.5]], [5.6, [-3.44, -5.16]], [6.0, [-3.6, -5.95]], [6.38, [-3.92, -6.23]],
);
for (const [t, p] of [
  [6.6, [-4.83, -7.81]], [6.8, [-6.23, -8.44]], [7.0, [-7.51, -8.06]], [7.2, [-8.28, -6.51]], [7.4, [-7.93, -4.99]],
  [7.55, [-7.3, -4.33]],
]) kingKeys.push([t, inside(SHEEP.c, SHEEP.r - 0.6, p)]);
kingKeys.push(
  [7.68, [-5.84, -3.88]], [7.92, [-4.75, -2.95]], [8.1, [-4.65, -3.06]], [10.5, [-4.17, -2.97]],
  [10.9, [-3.8, -2.0]], [11.3, [-3.69, -2.09]], [11.8, [-3.52, -2.27]], [12.4, [-3.61, -2.32]],
  [13.0, [-3.88, -0.09]], [13.5, [-3.43, 1.18]], [14.0, [-2.71, 1.66]], [14.5, [-2.71, 1.91]],
  [15.0, [-2.51, 2.25]], [15.2, [-2.9, 2.5]],
);
for (const t of [15.35, 15.5, 15.75, 16.0, 16.25, 16.5, 16.75, 17.0]) kingKeys.push([t, mp(MILLPEN.r - 0.6, millAngle(t))]);
kingKeys.push(
  [17.25, [-4.67, -0.26]], [17.5, [-4.72, 0.13]], [22.7, [-4.72, 0.18]], [22.9, [-5.01, 0.28]],
  [23.1, [-4.37, -0.68]], [23.3, [-3.08, -1.78]], [23.55, [-1.81, -2.55]], [23.8, [-0.29, -3.45]],
  [24.0, [-0.06, -4.3]], [24.5, [0.23, -4.5]], [24.8, [0.92, -4.1]], [25.0, [1.19, -4.38]], [25.15, [1.17, -4.29]],
);
kingKeys.push(
  // He waits at the top of the pen while the helpers carry the wall round, then walks out through the gap.
  [26.4, [1.1, -4.3]], [26.6, [0.3, -4.6]],
  [26.75, [0.45, -5.3]], [26.95, [0.71, -6.03]], [27.15, [0.94, -7.09]], [27.45, [0.85, -7.32]],
  [28.0, [0.94, -6.95]], [28.7, [0.87, -6.79]], [28.9, [0.9, -7.1]], [29.1, [1.04, -8.32]], [29.3, [1.41, -9.72]],
  [29.5, [1.73, -10.75]], [30.0, [1.68, -10.8]], [30.4, [1.85, -11.5]], [36, [1.85, -11.5]],
);
const kingTrack = smoothTrack(kingKeys);

/** The rival fences in the gold rock during the opening, running clockwise round it. */
export const rivalAngle = track([
  [0, 335], [0.5, 314], [1.0, 293], [1.5, 272], [2.0, 250],
]);
/** Leading end of the red wall, which runs a little ahead of him (most of the ring is up when the shot opens). */
export const redWallAngle = track([[0, 296], [0.5, 281], [1.0, 266], [1.5, 251], [1.9, 232], [2.05, 203]]);
export function rivalPos(t) {
  if (t >= 2.5) return RIVAL;
  const p = gp(GOLD.r - 0.75, rivalAngle(t));
  const u = clamp((t - 2.0) / 0.5);
  return [p[0] + (RIVAL[0] - p[0]) * u, p[1] + (RIVAL[1] - p[1]) * u];
}
export const kingPos = (t) => kingTrack(t);

// ---------------------------------------------------------------------------
// Camera: [t, [targetX, targetZ, pixelsPerUnit]]
// pixelsPerUnit is measured on a 720-wide frame at the look-at target.
// ---------------------------------------------------------------------------
export const CAMERA_FOV = 20.5;
const CAM_STRIDE = 5;

// Returns [targetX, targetZ, pixelsPerUnit, yawDegrees, pitchDegrees] from the measured path.
export function cameraAt(t) {
  const n = CAMERA_PATH.length / CAM_STRIDE;
  const f = clamp(t * CAMERA_PATH_FPS, 0, n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const u = f - i;
  const o = i * CAM_STRIDE;
  const out = [0, 0, 0, 0, 0];
  for (let k = 0; k < CAM_STRIDE; k++) out[k] = CAMERA_PATH[o + k] * (1 - u) + CAMERA_PATH[o + CAM_STRIDE + k] * u;
  return out;
}

// ---------------------------------------------------------------------------
// Fence build windows (posts pop in between t0 and t1)
// ---------------------------------------------------------------------------
export const T = {
  hallBlue: 1.7,
  nookBuild: [4.95, 5.2],
  sheepRing: [6.45, 7.6],
  shed: 7.85,
  meatFly: [9.1, 10.0],
  helpBubble: [11.05, 12.5],
  hungry: 12.75,
  millPen: [15.2, 16.95],
  millRoof: 16.95,
  millTrack: [16.9, 17.4],
  feed: [17.36, 18.63],
  transform: [18.95, 19.6],
  sawing: [19.75, 32.4],
  sigh: [21.85, 22.8],
  hallBubble: [23.3, 31.1],
  goldCorridor: [24.6, 25.1],
  goldRing: [25.1, 26.35],
  redGone: 26.4,
  soldiers: 26.85,
  fight: [27.15, 28.6],
  rivalGone: 28.55,
  goldTrack: [29.65, 30.2],
  hall2: 31.15,
  hallFrame: 31.32,
  hallUpper: 31.47,
  hall3: 31.74,
  flames: [32.22, 32.85],
  fencesGone: 32.3,
  city: 32.5,
  cityWall: 32.98,
  dusk: [33.3, 35.45],
};

/** Run-cycle amount (0..1) from the king's speed. */
export function kingSpeed(t) {
  const a = kingPos(t - 0.03);
  const b = kingPos(t + 0.03);
  return Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06;
}

export function kingHeading(t) {
  // Search backwards for the last time the king was actually moving so he keeps facing that way.
  for (let k = 0; k < 40; k++) {
    const tt = t - k * 0.05;
    const a = kingPos(tt - 0.04);
    const b = kingPos(tt + 0.04);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    if (Math.hypot(dx, dz) > 0.02) return Math.atan2(dx, dz);
  }
  return 0;
}

export const dusk = (t) => lin(T.dusk[0], T.dusk[1], t);
export const inEndCard = (t) => t >= CUT;
export { clamp };
