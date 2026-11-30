export const DEG = Math.PI / 180;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const sstep = (a, b, x) => {
  const t = lin(a, b, x);
  return t * t * (3 - 2 * t);
};

/** Piecewise-linear track over [[t, v], ...]. */
export function track(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1];
        const [t1, v1] = keys[i];
        return t1 === t0 ? v1 : lerp(v0, v1, (t - t0) / (t1 - t0));
      }
    }
    return keys[keys.length - 1][1];
  };
}

/**
 * Smooth (Catmull-Rom style Hermite) track over [[t, [v0, v1, ...]], ...].
 * Keys that share the same value on both sides hold still without overshoot.
 */
export function smoothTrack(keys) {
  const n = keys.length;
  const dim = keys[0][1].length;
  const tangents = keys.map((k, i) => {
    const prev = keys[Math.max(0, i - 1)];
    const next = keys[Math.min(n - 1, i + 1)];
    const dt = next[0] - prev[0] || 1;
    const out = new Array(dim);
    for (let d = 0; d < dim; d++) {
      const a = k[1][d] - prev[1][d];
      const b = next[1][d] - k[1][d];
      out[d] = a * b <= 0 ? 0 : (next[1][d] - prev[1][d]) / dt;
    }
    return out;
  });
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1].slice();
    if (t >= keys[n - 1][0]) return keys[n - 1][1].slice();
    let i = 1;
    while (keys[i][0] < t) i++;
    const [t0, v0] = keys[i - 1];
    const [t1, v1] = keys[i];
    const h = t1 - t0;
    const u = (t - t0) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const out = new Array(dim);
    for (let d = 0; d < dim; d++) {
      out[d] = h00 * v0[d] + h10 * h * tangents[i - 1][d] + h01 * v1[d] + h11 * h * tangents[i][d];
    }
    return out;
  };
}

/** 0 before t0, overshooting pop to 1 over `d` seconds. */
export function popIn(t, t0, d = 0.22) {
  const u = (t - t0) / d;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const k = u - 1;
  return 1 + c3 * k * k * k + c1 * k * k;
}

/** 1 before t0, shrinking to 0 over `d` seconds. */
export function popOut(t, t0, d = 0.15) {
  return 1 - sstep(t0, t0 + d, t);
}

/** Visible window with pop-in and quick fade-out. */
export function windowPop(t, t0, t1, din = 0.18, dout = 0.12) {
  if (t < t0 || t > t1 + dout) return 0;
  return popIn(t, t0, din) * popOut(t, t1, dout);
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Polar helper: angle in degrees, 0 = east (+x), counter-clockwise seen from above with north (-z) up. */
export function polar(cx, cz, r, deg) {
  return [cx + r * Math.cos(deg * DEG), cz - r * Math.sin(deg * DEG)];
}
