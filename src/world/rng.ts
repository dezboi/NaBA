// Deterministic seeded RNG and 2D value noise for infinite 64x64 world squares

export function hashCoords(seed: number, x: number, z: number, salt = 0): number {
  let h = (seed ^ (x * 374761393) ^ (z * 668265263) ^ (salt * 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class SeededRng {
  private state: number;
  constructor(seed: number) {
    this.state = (seed >>> 0) || 123456789;
  }
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, maxInclusive: number): number {
    return min + Math.floor(this.next() * (maxInclusive - min + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(seed: number, x: number, z: number, scale: number): number {
  const sx = x / scale;
  const sz = z / scale;
  const ix = Math.floor(sx);
  const iz = Math.floor(sz);
  const fx = smooth(sx - ix);
  const fz = smooth(sz - iz);
  const v00 = hashCoords(seed, ix, iz, 11);
  const v10 = hashCoords(seed, ix + 1, iz, 11);
  const v01 = hashCoords(seed, ix, iz + 1, 11);
  const v11 = hashCoords(seed, ix + 1, iz + 1, 11);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fz);
}

export function fbm2D(seed: number, x: number, z: number, baseScale: number, octaves = 3): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let scale = baseScale;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(seed + i * 997, x, z, scale) * amp;
    norm += amp;
    amp *= 0.5;
    scale *= 0.5;
  }
  return sum / norm;
}
