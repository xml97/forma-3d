import type { Point3, SymmetryMode } from '../types/scene';

export type MirrorSign = readonly [sx: 1 | -1, sz: 1 | -1];

const MIRROR_SIGNS: Record<SymmetryMode, ReadonlyArray<MirrorSign>> = {
  none: [[1, 1]],
  x: [
    [1, 1],
    [-1, 1],
  ],
  z: [
    [1, 1],
    [1, -1],
  ],
  xz: [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ],
};

export function getMirrorSigns(mode: SymmetryMode): ReadonlyArray<MirrorSign> {
  return MIRROR_SIGNS[mode];
}

export function mirrorPoint(point: Point3, sx: 1 | -1, sz: 1 | -1): Point3 {
  return {
    x: point.x * sx,
    y: point.y,
    z: point.z * sz,
  };
}

export function mirrorPointVariants(point: Point3, mode: SymmetryMode): Point3[] {
  const seen = new Set<string>();
  const out: Point3[] = [];
  for (const [sx, sz] of getMirrorSigns(mode)) {
    const p = mirrorPoint(point, sx, sz);
    const key = `${p.x.toFixed(6)},${p.y.toFixed(6)},${p.z.toFixed(6)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

export function mirrorGridCellVariants(
  gx: number,
  gy: number,
  gz: number,
  mode: SymmetryMode,
): Array<{ gx: number; gy: number; gz: number }> {
  const seen = new Set<string>();
  const out: Array<{ gx: number; gy: number; gz: number }> = [];
  for (const [sx, sz] of getMirrorSigns(mode)) {
    const nx = sx === -1 ? -gx : gx;
    const nz = sz === -1 ? -gz : gz;
    const key = `${nx},${gy},${nz}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ gx: nx, gy, gz: nz });
    }
  }
  return out;
}
