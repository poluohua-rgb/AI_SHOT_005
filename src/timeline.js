import { track, smoothTrack, polar, lin, clamp } from './util.js';

export const DURATION = 40.77;
export const CUT = 35.4667; // hard cut to the end card
export const FPS = 30;

// ---------------------------------------------------------------------------
// World layout (x = east, z = south, units roughly "fence post = 0.5 wide")
// ---------------------------------------------------------------------------
export const HALL = [0, 0];
export const PEN = { c: [-0.6, 0.3], r: 5 }; // main blue pen
export const GOLD = { c: [1.8, -10.1], r: 3.6 }; // red pen around the gold rock
export const GOLD_RING_R = 4.6;
export const SHEEP = { c: [-6.9, -4.2], r: 3.3 };
export const MILLPEN = { c: [-8.0, 3.0], r: 3.9 };
export const MILL = [-8.5, 3.9];
export const VILLAGERS = [
  [-7.2, 1.5],
  [-6.4, 2.3],
];
export const RIVAL = [GOLD.c[0] - 1.0, GOLD.c[1] + 0.8];
export const NOOK_DEG = 128;
export const NECK_DEG = 141;
export const NOOK = polar(PEN.c[0], PEN.c[1], 5.5, NOOK_DEG);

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
const sp = (r, deg) => polar(SHEEP.c[0], SHEEP.c[1], r, deg);

export const kingAngle = track([
  [0, 22], [1.7, 128],
]);

const kingKeys = [];
for (let i = 0; i <= 17; i++) {
  const t = i * 0.1;
  kingKeys.push([t, pp(4.3, kingAngle(t))]);
}
kingKeys.push(
  [2.2, pp(3.4, 136)],
  [5.2, pp(3.4, 136)],
  [5.6, pp(5.4, NOOK_DEG)],
  [6.38, pp(5.4, NOOK_DEG)],
  [6.48, sp(2.6, 40)],
  [6.6, sp(2.6, 80)],
  [6.8, sp(2.6, 130)],
  [7.0, sp(2.6, 180)],
  [7.2, sp(2.6, 225)],
  [7.4, sp(2.6, 265)],
  [7.55, sp(2.5, 300)],
  [7.68, sp(1.6, 300)],
  [7.92, pp(5.3, NECK_DEG)],
  [8.1, pp(5.1, NECK_DEG)],
  [10.5, pp(5.1, NECK_DEG)],
  [11.3, pp(3.4, 165)],
  [12.4, pp(3.6, 196)],
  [15.5, pp(3.6, 196)],
  [16.5, [-5.1, 0.7]],
  [22.9, [-5.1, 0.7]],
  [23.3, [-3.0, 0.2]],
  [23.8, pp(4.0, 77)],
  [26.75, pp(4.0, 77)],
  [27.15, [1.2, -6.4]],
  [27.45, [1.0, -7.9]],
  [29.3, [1.0, -7.9]],
  [29.7, [1.5, -8.6]],
  [36, [1.5, -8.6]],
);
const kingTrack = smoothTrack(kingKeys);
export const kingPos = (t) => kingTrack(t);

// ---------------------------------------------------------------------------
// Camera: [t, [targetX, targetZ, pixelsPerUnit]]
// pixelsPerUnit is measured on a 720-wide frame at the look-at target.
// ---------------------------------------------------------------------------
export const CAMERA_FOV = 20;
export const CAMERA_PITCH = 55;
const cameraTrack = smoothTrack([
  [0.0, [3.0, -2.5, 80]],
  [0.5, [1.1, -3.7, 80]],
  [1.0, [-2.0, -4.5, 79]],
  [1.5, [-3.8, -4.4, 75]],
  [2.0, [-3.2, -3.8, 70]],
  [4.6, [-3.2, -4.2, 70]],
  [5.0, [-3.2, -5.1, 70]],
  [5.5, [-3.9, -7.6, 70]],
  [6.0, [-4.1, -8.3, 70]],
  [6.5, [-6.2, -7.2, 70]],
  [7.0, [-7.8, -7.2, 70]],
  [7.5, [-6.4, -3.6, 70]],
  [8.0, [-5.2, -2.6, 72]],
  [9.0, [-5.3, -3.1, 72]],
  [9.6, [-6.0, -3.2, 72]],
  [10.1, [-6.0, -3.2, 72]],
  [10.6, [-4.8, -2.3, 72]],
  [11.0, [-4.4, -1.6, 70]],
  [11.6, [-6.2, 1.2, 63]],
  [12.1, [-6.2, 1.4, 63]],
  [12.6, [-4.8, 0.4, 70]],
  [13.0, [-4.0, 1.1, 71]],
  [15.0, [-4.0, 1.3, 71]],
  [15.4, [-7.0, 3.6, 54]],
  [15.8, [-8.5, 3.4, 48]],
  [16.2, [-10.3, 2.0, 53]],
  [16.7, [-8.4, 1.6, 60]],
  [17.0, [-7.5, 1.3, 62]],
  [17.5, [-6.8, 0.7, 70]],
  [18.0, [-6.6, 0.0, 70]],
  [19.5, [-6.6, 0.0, 70]],
  [20.0, [-7.8, 1.0, 67]],
  [21.0, [-7.8, 1.0, 67]],
  [21.5, [-6.9, 0.0, 68]],
  [22.5, [-6.3, -0.3, 68]],
  [23.05, [-5.1, -1.0, 70]],
  [23.42, [0.3, -5.0, 80]],
  [23.8, [0.2, -5.4, 80]],
  [24.6, [0.2, -5.4, 80]],
  [24.85, [0.9, -5.0, 76]],
  [25.25, [2.4, -5.0, 60]],
  [26.4, [2.4, -4.9, 61]],
  [27.0, [0.7, -7.5, 88]],
  [28.6, [0.4, -7.6, 88]],
  [29.1, [0.5, -9.2, 88]],
  [29.5, [0.5, -10.0, 88]],
  [30.08, [0.5, -8.4, 80]],
  [30.6, [-0.4, -0.4, 61]],
  [31.2, [-0.5, -0.6, 60]],
  [32.1, [-0.3, -1.4, 64]],
  [32.5, [0.0, -1.7, 44]],
  [33.0, [0.0, -1.2, 28]],
  [35.5, [0.0, -1.2, 26.5]],
]);
// The keys ran slightly ahead of the reference when renders were compared with reference frames;
// delaying the whole track by 0.22 s gave the closest match by eye.
const CAMERA_SHIFT = 0.22;
export const cameraAt = (t) => cameraTrack(t - CAMERA_SHIFT);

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
  millPen: [15.1, 16.5],
  millRoof: 16.95,
  millTrack: [16.9, 17.4],
  feed: [17.36, 18.63],
  transform: [18.95, 19.6],
  sawing: [19.75, 32.4],
  sigh: [21.85, 22.8],
  hallBubble: [23.3, 30.5],
  goldCorridor: [24.6, 25.1],
  goldRing: [25.1, 26.35],
  redGone: 26.55,
  soldiers: 26.85,
  fight: [27.15, 28.6],
  rivalGone: 28.55,
  goldTrack: [29.65, 30.2],
  hall2: 31.15,
  hall3: 31.75,
  flames: [32.25, 32.8],
  fencesGone: 32.4,
  city: 32.65,
  cityWall: 32.95,
  dusk: [33.9, 35.45],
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
