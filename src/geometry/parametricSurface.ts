import * as THREE from 'three';
import { sampleColorMap } from '../math/colormaps';
import { compileExpression } from '../math/expressionParser';
import type { ColorMapName, MaterialFinish, PlotMode, SymmetryMode } from '../types/scene';
import { createSurfaceMaterial } from './materials';
import { getMirrorSigns } from './symmetry';

export interface PlotConfig {
  plotMode: PlotMode;
  exprZ: string;
  exprX: string;
  exprY: string;
  exprParamZ: string;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  segments: number;
  colorMap: ColorMapName;
  wireframe: boolean;
  material: MaterialFinish;
  symmetry: SymmetryMode;
}

export interface PlotPreset {
  id: string;
  label: string;
  description: string;
  config: Partial<PlotConfig> & { plotMode: PlotMode };
}

export const PLOT_PRESETS: PlotPreset[] = [
  {
    id: 'harmonic-ripple',
    label: 'Harmonic Ripple',
    description: 'Damped radial interference wave: z = 1.6 * cos(2*r) * exp(-0.08*r^2)',
    config: {
      plotMode: 'explicit',
      exprZ: '1.6 * cos(2.2 * r) * exp(-0.08 * r^2)',
      uMin: -4.5,
      uMax: 4.5,
      vMin: -4.5,
      vMax: 4.5,
      segments: 72,
      colorMap: 'viridis',
    },
  },
  {
    id: 'hyperbolic-saddle',
    label: 'Hyperbolic Saddle',
    description: 'Classic hyperbolic paraboloid: z = 0.14 * (x^2 - y^2)',
    config: {
      plotMode: 'explicit',
      exprZ: '0.14 * (x^2 - y^2)',
      uMin: -4,
      uMax: 4,
      vMin: -4,
      vMax: 4,
      segments: 56,
      colorMap: 'plasma',
    },
  },
  {
    id: 'egg-crate',
    label: 'Wave Lattice',
    description: 'Periodic interference lattice: z = 0.85 * sin(x) * cos(y)',
    config: {
      plotMode: 'explicit',
      exprZ: '0.85 * sin(x) * cos(y) + 0.4',
      uMin: -4.5,
      uMax: 4.5,
      vMin: -4.5,
      vMax: 4.5,
      segments: 64,
      colorMap: 'ocean',
    },
  },
  {
    id: 'torus',
    label: 'Parametric Torus',
    description: 'Smooth donut manifold in (u, v)',
    config: {
      plotMode: 'parametric',
      exprX: '(2.4 + 0.85 * cos(v)) * cos(u)',
      exprY: '0.85 * sin(v) + 1.2',
      exprParamZ: '(2.4 + 0.85 * cos(v)) * sin(u)',
      uMin: 0,
      uMax: 6.2832,
      vMin: 0,
      vMax: 6.2832,
      segments: 64,
      colorMap: 'plasma',
    },
  },
  {
    id: 'mobius',
    label: 'Möbius Strip',
    description: 'Non-orientable single-sided twisted band',
    config: {
      plotMode: 'parametric',
      exprX: '(2.4 + v * cos(u / 2)) * cos(u)',
      exprY: 'v * sin(u / 2) + 1.4',
      exprParamZ: '(2.4 + v * cos(u / 2)) * sin(u)',
      uMin: 0,
      uMax: 6.2832,
      vMin: -0.9,
      vMax: 0.9,
      segments: 72,
      colorMap: 'sunset',
    },
  },
  {
    id: 'seashell',
    label: 'Spiral Conch',
    description: 'Logarithmic helicospiral shell surface',
    config: {
      plotMode: 'parametric',
      exprX: '0.16 * u * (1 + cos(v)) * cos(2 * u)',
      exprY: '0.16 * u * sin(v) + 0.25 * u',
      exprParamZ: '0.16 * u * (1 + cos(v)) * sin(2 * u)',
      uMin: 0.2,
      uMax: 9.42,
      vMin: 0,
      vMax: 6.2832,
      segments: 72,
      colorMap: 'ocean',
    },
  },
];

const MAX_ABS_COORD = 250;

export function buildParametricGeometry(config: PlotConfig): THREE.BufferGeometry {
  const segs = Math.min(128, Math.max(8, Math.round(config.segments)));
  const uSpan = config.uMax - config.uMin;
  const vSpan = config.vMax - config.vMin;
  if (Math.abs(uSpan) < 1e-6 || Math.abs(vSpan) < 1e-6) {
    throw new Error('Domain range (max - min) must be non-zero.');
  }

  const cols = segs + 1;
  const rows = segs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const validMask = new Uint8Array(cols * rows);

  let minHeight = Infinity;
  let maxHeight = -Infinity;

  if (config.plotMode === 'explicit') {
    const fnZ = compileExpression(config.exprZ, ['x', 'y', 'r', 'theta']);
    for (let j = 0; j < rows; j++) {
      const vFrac = j / segs;
      const y = config.vMin + vFrac * vSpan;
      for (let i = 0; i < cols; i++) {
        const uFrac = i / segs;
        const x = config.uMin + uFrac * uSpan;
        const r = Math.hypot(x, y);
        const theta = Math.atan2(y, x);
        const height = fnZ.evaluate({ x, y, r, theta });
        const idx = j * cols + i;
        if (Number.isFinite(height) && Math.abs(height) <= MAX_ABS_COORD) {
          positions[idx * 3] = x;
          positions[idx * 3 + 1] = height;
          positions[idx * 3 + 2] = y;
          validMask[idx] = 1;
          if (height < minHeight) minHeight = height;
          if (height > maxHeight) maxHeight = height;
        }
      }
    }
  } else {
    const fnX = compileExpression(config.exprX, ['u', 'v']);
    const fnY = compileExpression(config.exprY, ['u', 'v']);
    const fnZ = compileExpression(config.exprParamZ, ['u', 'v']);
    for (let j = 0; j < rows; j++) {
      const vFrac = j / segs;
      const v = config.vMin + vFrac * vSpan;
      for (let i = 0; i < cols; i++) {
        const uFrac = i / segs;
        const u = config.uMin + uFrac * uSpan;
        const px = fnX.evaluate({ u, v });
        const py = fnY.evaluate({ u, v });
        const pz = fnZ.evaluate({ u, v });
        const idx = j * cols + i;
        if (
          Number.isFinite(px) &&
          Number.isFinite(py) &&
          Number.isFinite(pz) &&
          Math.abs(px) <= MAX_ABS_COORD &&
          Math.abs(py) <= MAX_ABS_COORD &&
          Math.abs(pz) <= MAX_ABS_COORD
        ) {
          positions[idx * 3] = px;
          positions[idx * 3 + 1] = py;
          positions[idx * 3 + 2] = pz;
          validMask[idx] = 1;
          if (py < minHeight) minHeight = py;
          if (py > maxHeight) maxHeight = py;
        }
      }
    }
  }

  const colors = new Float32Array(cols * rows * 3);
  const heightSpan = maxHeight - minHeight;
  for (let idx = 0; idx < cols * rows; idx++) {
    const yVal = positions[idx * 3 + 1];
    const t = heightSpan > 1e-6 ? (yVal - minHeight) / heightSpan : 0.5;
    const rgb = sampleColorMap(config.colorMap, t);
    colors[idx * 3] = rgb.r;
    colors[idx * 3 + 1] = rgb.g;
    colors[idx * 3 + 2] = rgb.b;
  }

  const indices: number[] = [];
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = (j + 1) * cols + i;
      const d = c + 1;
      if (validMask[a] && validMask[b] && validMask[c] && validMask[d]) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  if (indices.length === 0) {
    throw new Error('Formula produced no valid finite surface triangles over the given domain.');
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildPlotObject(config: PlotConfig, itemId: string): THREE.Group {
  const baseGeo = buildParametricGeometry(config);
  const group = new THREE.Group();
  group.userData.itemId = itemId;

  const material = createSurfaceMaterial({
    finish: config.material,
    vertexColors: true,
    doubleSided: true,
    wireframe: config.wireframe,
  });

  const signs = getMirrorSigns(config.symmetry);
  for (const [sx, sz] of signs) {
    const mesh = new THREE.Mesh(baseGeo, material);
    mesh.scale.set(sx, 1, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.itemId = itemId;
    group.add(mesh);

    if (config.wireframe) {
      // Keep clean solid shading underneath subtle wireframe overlay when toggled globally
      mesh.material = material;
    }
  }

  return group;
}
