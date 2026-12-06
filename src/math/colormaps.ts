import type { ColorMapName } from '../types/scene';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const STOPS: Record<ColorMapName, ReadonlyArray<[number, number, number]>> = {
  viridis: [
    [0.267, 0.005, 0.329],
    [0.282, 0.141, 0.458],
    [0.23, 0.322, 0.545],
    [0.128, 0.567, 0.551],
    [0.369, 0.789, 0.383],
    [0.993, 0.906, 0.144],
  ],
  plasma: [
    [0.05, 0.03, 0.528],
    [0.418, 0.001, 0.658],
    [0.693, 0.165, 0.564],
    [0.881, 0.393, 0.383],
    [0.988, 0.652, 0.211],
    [0.94, 0.975, 0.131],
  ],
  ocean: [
    [0.04, 0.11, 0.29],
    [0.05, 0.29, 0.54],
    [0.06, 0.55, 0.73],
    [0.24, 0.8, 0.82],
    [0.75, 0.96, 0.95],
  ],
  sunset: [
    [0.14, 0.07, 0.25],
    [0.52, 0.12, 0.36],
    [0.84, 0.25, 0.28],
    [0.97, 0.54, 0.22],
    [0.99, 0.86, 0.48],
  ],
  monochrome: [
    [0.18, 0.21, 0.26],
    [0.45, 0.52, 0.62],
    [0.78, 0.84, 0.92],
    [0.96, 0.98, 1.0],
  ],
};

export function sampleColorMap(name: ColorMapName, t: number): RgbColor {
  const stops = STOPS[name];
  const clamped = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0.5;
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  return {
    r: c0[0] + (c1[0] - c0[0]) * frac,
    g: c0[1] + (c1[1] - c0[1]) * frac,
    b: c0[2] + (c1[2] - c0[2]) * frac,
  };
}
