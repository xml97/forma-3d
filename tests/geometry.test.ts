import { describe, expect, it } from 'vitest';
import { buildParametricGeometry, PLOT_PRESETS, type PlotConfig } from '../src/geometry/parametricSurface';
import { buildStrokeObject, filterStrokePoints } from '../src/geometry/strokeBuilder';
import { mirrorGridCellVariants, mirrorPointVariants } from '../src/geometry/symmetry';

describe('parametricSurface', () => {
  const baseConfig: PlotConfig = {
    plotMode: 'explicit',
    exprZ: 'x^2 + y^2',
    exprX: '',
    exprY: '',
    exprParamZ: '',
    uMin: -2,
    uMax: 2,
    vMin: -2,
    vMax: 2,
    segments: 16,
    colorMap: 'viridis',
    wireframe: false,
    material: 'glossy',
    symmetry: 'none',
  };

  it('builds indexed BufferGeometry with vertex colors and normals', () => {
    const geo = buildParametricGeometry(baseConfig);
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    const norm = geo.getAttribute('normal');
    expect(pos.count).toBe(17 * 17);
    expect(col.count).toBe(17 * 17);
    expect(norm.count).toBe(17 * 17);
    expect(geo.index?.count).toBe(16 * 16 * 6);
    geo.dispose();
  });

  it('handles singular points gracefully without failing valid cells', () => {
    const geo = buildParametricGeometry({
      ...baseConfig,
      exprZ: '1 / (x^2 + y^2)',
      uMin: -2,
      uMax: 2,
      vMin: -2,
      vMax: 2,
      segments: 16,
    });
    expect(geo.index && geo.index.count > 0).toBe(true);
    geo.dispose();
  });

  it('compiles and generates valid geometry for every built-in preset', () => {
    for (const preset of PLOT_PRESETS) {
      const cfg: PlotConfig = {
        ...baseConfig,
        ...preset.config,
        segments: 20,
      };
      const geo = buildParametricGeometry(cfg);
      expect(geo.index && geo.index.count > 0).toBe(true);
      geo.dispose();
    }
  });
});

describe('symmetry and strokeBuilder', () => {
  it('deduplicates mirrored positions lying on symmetry planes', () => {
    expect(mirrorPointVariants({ x: 0, y: 1, z: 0 }, 'xz')).toHaveLength(1);
    expect(mirrorPointVariants({ x: 2, y: 1, z: 0 }, 'xz')).toHaveLength(2);
    expect(mirrorPointVariants({ x: 2, y: 1, z: 3 }, 'xz')).toHaveLength(4);
    expect(mirrorGridCellVariants(0, 0, 0, 'xz')).toHaveLength(1);
  });

  it('filters dense stroke points while preserving endpoints', () => {
    const pts = [
      { x: 0, y: 0, z: 0 },
      { x: 0.005, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 1.01, y: 0, z: 0 },
    ];
    const filtered = filterStrokePoints(pts, 0.05);
    expect(filtered).toHaveLength(3);
    expect(filtered[filtered.length - 1]).toEqual(pts[pts.length - 1]);
  });

  it('builds mirrored tube + endcap meshes for strokes', () => {
    const group = buildStrokeObject(
      [
        { x: 1, y: 0, z: 1 },
        { x: 2, y: 1, z: 2 },
        { x: 3, y: 0.5, z: 1 },
      ],
      0.1,
      '#38bdf8',
      'clay',
      'x',
      'stroke-test',
    );
    // 2 mirrored branches * (1 tube + 2 caps) = 6 meshes
    expect(group.children).toHaveLength(6);
  });
});
