import type { Point3, SceneItem } from '../types/scene';

function buildHelixArcPoints(): Point3[] {
  const pts: Point3[] = [];
  const count = 42;
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.PI * 1.65;
    const radius = 2.6 - 0.55 * (i / count);
    pts.push({
      x: Math.cos(t) * radius,
      y: 1.5 + Math.sin(t * 2) * 0.45 + (i / count) * 0.9,
      z: Math.sin(t) * radius,
    });
  }
  return pts;
}

export function createStarterScene(): SceneItem[] {
  return [
    {
      id: 'demo-plot-ripple',
      kind: 'plot',
      name: 'Harmonic Ripple',
      visible: true,
      plotMode: 'explicit',
      exprZ: '1.35 * cos(2.1 * r) * exp(-0.08 * r^2)',
      exprX: '',
      exprY: '',
      exprParamZ: '',
      uMin: -4.2,
      uMax: 4.2,
      vMin: -4.2,
      vMax: 4.2,
      segments: 72,
      colorMap: 'viridis',
      wireframe: false,
      material: 'glossy',
      symmetry: 'none',
    },
    {
      id: 'demo-stroke-ribbon',
      kind: 'stroke',
      name: 'Symmetry Ribbon',
      visible: true,
      points: buildHelixArcPoints(),
      radius: 0.085,
      color: '#38bdf8',
      material: 'metallic',
      symmetry: 'xz',
    },
    {
      id: 'demo-shape-core',
      kind: 'shape',
      name: 'Orbital Core',
      visible: true,
      shape: 'icosahedron',
      position: { x: 0, y: 2.35, z: 0 },
      size: 0.95,
      color: '#f472b6',
      material: 'glossy',
      symmetry: 'none',
    },
  ];
}
