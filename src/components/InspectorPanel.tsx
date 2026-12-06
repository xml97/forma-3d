import { useMemo } from 'react';
import { Eraser, Plus, RefreshCw } from 'lucide-react';
import { buildParametricGeometry, PLOT_PRESETS, type PlotConfig } from '../geometry/parametricSurface';
import type {
  ColorMapName,
  DrawingPlane,
  MaterialFinish,
  PlotMode,
  ShapeKind,
  ToolMode,
} from '../types/scene';

export interface InspectorPanelProps {
  toolMode: ToolMode;
  drawingPlane: DrawingPlane;
  planeOffset: number;
  activeColor: string;
  activeMaterial: MaterialFinish;
  brushRadius: number;
  voxelSize: number;
  voxelErase: boolean;
  shapeKind: ShapeKind;
  shapeSize: number;
  plotDraft: PlotConfig;
  editingPlotId: string | null;
  onDrawingPlaneChange: (plane: DrawingPlane) => void;
  onPlaneOffsetChange: (offset: number) => void;
  onColorChange: (color: string) => void;
  onMaterialChange: (material: MaterialFinish) => void;
  onBrushRadiusChange: (radius: number) => void;
  onVoxelSizeChange: (size: number) => void;
  onVoxelEraseChange: (erase: boolean) => void;
  onShapeKindChange: (shape: ShapeKind) => void;
  onShapeSizeChange: (size: number) => void;
  onPlotDraftChange: (next: PlotConfig) => void;
  onCommitPlot: (updateSelected: boolean) => void;
}

const SWATCH_COLORS = [
  '#38bdf8',
  '#818cf8',
  '#f472b6',
  '#fb7185',
  '#f59e0b',
  '#34d399',
  '#e2e8f0',
  '#64748b',
];

const MATERIALS: Array<{ id: MaterialFinish; label: string }> = [
  { id: 'clay', label: 'Clay' },
  { id: 'glossy', label: 'Glossy' },
  { id: 'metallic', label: 'Metal' },
  { id: 'emissive', label: 'Glow' },
];

const PLANES: Array<{ id: DrawingPlane; label: string }> = [
  { id: 'xz', label: 'XZ' },
  { id: 'xy', label: 'XY' },
  { id: 'yz', label: 'YZ' },
  { id: 'view', label: 'View' },
];

const SHAPES: Array<{ id: ShapeKind; label: string }> = [
  { id: 'box', label: 'Cube' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'cylinder', label: 'Cyl' },
  { id: 'cone', label: 'Cone' },
  { id: 'torus', label: 'Torus' },
  { id: 'icosahedron', label: 'Ico' },
];

const COLORMAPS: Array<{ id: ColorMapName; label: string }> = [
  { id: 'viridis', label: 'Viridis' },
  { id: 'plasma', label: 'Plasma' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'monochrome', label: 'Monochrome' },
];

export function InspectorPanel({
  toolMode,
  drawingPlane,
  planeOffset,
  activeColor,
  activeMaterial,
  brushRadius,
  voxelSize,
  voxelErase,
  shapeKind,
  shapeSize,
  plotDraft,
  editingPlotId,
  onDrawingPlaneChange,
  onPlaneOffsetChange,
  onColorChange,
  onMaterialChange,
  onBrushRadiusChange,
  onVoxelSizeChange,
  onVoxelEraseChange,
  onShapeKindChange,
  onShapeSizeChange,
  onPlotDraftChange,
  onCommitPlot,
}: InspectorPanelProps) {
  const plotValidationError = useMemo(() => {
    if (toolMode !== 'plot') return null;
    try {
      const testGeo = buildParametricGeometry({
        ...plotDraft,
        segments: Math.min(20, plotDraft.segments),
      });
      testGeo.dispose();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Invalid formula.';
    }
  }, [toolMode, plotDraft]);

  const materialPicker = (
    <div className="control-group">
      <div className="control-label">
        <span>Surface Material</span>
      </div>
      <div className="grid-4">
        {MATERIALS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`chip-btn ${activeMaterial === m.id ? 'active' : ''}`}
            onClick={() => onMaterialChange(m.id)}
          >
            <span>{m.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <aside className="side-panel left glass-panel">
      {toolMode !== 'plot' ? (
        <>
          <div className="panel-title">
            <span>
              {toolMode === 'brush'
                ? '3D Spatial Brush'
                : toolMode === 'voxel'
                  ? 'Voxel Sculpt'
                  : '3D Primitives'}
            </span>
          </div>

          {toolMode === 'brush' && (
            <div className="control-group">
              <div className="control-label">
                <span>Stroke Radius</span>
                <span className="control-value">{brushRadius.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.03}
                max={0.35}
                step={0.01}
                value={brushRadius}
                onChange={(e) => onBrushRadiusChange(Number(e.target.value))}
              />
            </div>
          )}

          {toolMode === 'voxel' && (
            <>
              <div className="control-group">
                <div className="control-label">
                  <span>Action</span>
                  <span className="control-value">Alt+Click Erases</span>
                </div>
                <div className="grid-2">
                  <button
                    type="button"
                    className={`chip-btn ${!voxelErase ? 'active' : ''}`}
                    onClick={() => onVoxelEraseChange(false)}
                  >
                    <Plus size={14} />
                    <span>Paint</span>
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${voxelErase ? 'active' : ''}`}
                    onClick={() => onVoxelEraseChange(true)}
                  >
                    <Eraser size={14} />
                    <span>Erase</span>
                  </button>
                </div>
              </div>
              <div className="control-group">
                <div className="control-label">
                  <span>Voxel Step</span>
                  <span className="control-value">{voxelSize.toFixed(2)}u</span>
                </div>
                <div className="grid-3">
                  {[0.25, 0.5, 1.0].map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`chip-btn ${voxelSize === size ? 'active' : ''}`}
                      onClick={() => onVoxelSizeChange(size)}
                    >
                      <span>{size}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {toolMode === 'shape' && (
            <>
              <div className="control-group">
                <div className="control-label">
                  <span>Primitive</span>
                </div>
                <div className="grid-3">
                  {SHAPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`chip-btn ${shapeKind === s.id ? 'active' : ''}`}
                      onClick={() => onShapeKindChange(s.id)}
                    >
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="control-group">
                <div className="control-label">
                  <span>Scale</span>
                  <span className="control-value">{shapeSize.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={2.4}
                  step={0.05}
                  value={shapeSize}
                  onChange={(e) => onShapeSizeChange(Number(e.target.value))}
                />
              </div>
            </>
          )}

          <div className="control-group">
            <div className="control-label">
              <span>Color</span>
              <span className="control-value">{activeColor}</span>
            </div>
            <div className="swatches">
              {SWATCH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  className={`swatch ${activeColor.toLowerCase() === c.toLowerCase() ? 'active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => onColorChange(c)}
                />
              ))}
            </div>
            <div className="color-row">
              <input
                type="color"
                className="color-picker-input"
                value={activeColor}
                onChange={(e) => onColorChange(e.target.value)}
              />
              <input
                type="text"
                className="text-input"
                value={activeColor}
                onChange={(e) => onColorChange(e.target.value)}
              />
            </div>
          </div>

          {materialPicker}

          <div className="control-group">
            <div className="control-label">
              <span>Drawing Plane</span>
            </div>
            <div className="grid-4">
              {PLANES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip-btn ${drawingPlane === p.id ? 'active' : ''}`}
                  onClick={() => onDrawingPlaneChange(p.id)}
                >
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
            <div className="control-label">
              <span>Plane Depth / Height</span>
              <span className="control-value">{planeOffset.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.2}
              value={planeOffset}
              onChange={(e) => onPlaneOffsetChange(Number(e.target.value))}
            />
          </div>
        </>
      ) : (
        <>
          <div className="panel-title">
            <span>Parametric 3D Plotter</span>
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Preset Equations</span>
            </div>
            <select
              className="select-input"
              value=""
              onChange={(e) => {
                const preset = PLOT_PRESETS.find((p) => p.id === e.target.value);
                if (!preset) return;
                onPlotDraftChange({
                  ...plotDraft,
                  ...preset.config,
                });
              }}
            >
              <option value="" disabled>
                Choose a mathematical surface...
              </option>
              {PLOT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <div className="grid-2">
              {(['explicit', 'parametric'] as PlotMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`chip-btn ${plotDraft.plotMode === mode ? 'active' : ''}`}
                  onClick={() => onPlotDraftChange({ ...plotDraft, plotMode: mode })}
                >
                  <span>{mode === 'explicit' ? 'z = f(x, y)' : 'Parametric (u, v)'}</span>
                </button>
              ))}
            </div>
          </div>

          {plotDraft.plotMode === 'explicit' ? (
            <div className="control-group">
              <div className="control-label">
                <span>Height f(x, y) [uses x, y, r, theta]</span>
              </div>
              <input
                type="text"
                className="text-input"
                value={plotDraft.exprZ}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, exprZ: e.target.value })}
                placeholder="1.5 * cos(2*r) * exp(-0.08*r^2)"
              />
            </div>
          ) : (
            <div className="control-group">
              <div className="control-label">
                <span>X(u, v)</span>
              </div>
              <input
                type="text"
                className="text-input"
                value={plotDraft.exprX}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, exprX: e.target.value })}
              />
              <div className="control-label">
                <span>Y(u, v) [Vertical]</span>
              </div>
              <input
                type="text"
                className="text-input"
                value={plotDraft.exprY}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, exprY: e.target.value })}
              />
              <div className="control-label">
                <span>Z(u, v)</span>
              </div>
              <input
                type="text"
                className="text-input"
                value={plotDraft.exprParamZ}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, exprParamZ: e.target.value })}
              />
            </div>
          )}

          <div className="grid-2">
            <div className="control-group">
              <div className="control-label">
                <span>{plotDraft.plotMode === 'explicit' ? 'x Min' : 'u Min'}</span>
              </div>
              <input
                type="number"
                step={0.5}
                className="text-input"
                value={plotDraft.uMin}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, uMin: Number(e.target.value) })}
              />
            </div>
            <div className="control-group">
              <div className="control-label">
                <span>{plotDraft.plotMode === 'explicit' ? 'x Max' : 'u Max'}</span>
              </div>
              <input
                type="number"
                step={0.5}
                className="text-input"
                value={plotDraft.uMax}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, uMax: Number(e.target.value) })}
              />
            </div>
            <div className="control-group">
              <div className="control-label">
                <span>{plotDraft.plotMode === 'explicit' ? 'y Min' : 'v Min'}</span>
              </div>
              <input
                type="number"
                step={0.5}
                className="text-input"
                value={plotDraft.vMin}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, vMin: Number(e.target.value) })}
              />
            </div>
            <div className="control-group">
              <div className="control-label">
                <span>{plotDraft.plotMode === 'explicit' ? 'y Max' : 'v Max'}</span>
              </div>
              <input
                type="number"
                step={0.5}
                className="text-input"
                value={plotDraft.vMax}
                onChange={(e) => onPlotDraftChange({ ...plotDraft, vMax: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Mesh Resolution</span>
              <span className="control-value">
                {plotDraft.segments}×{plotDraft.segments}
              </span>
            </div>
            <input
              type="range"
              min={16}
              max={104}
              step={4}
              value={plotDraft.segments}
              onChange={(e) => onPlotDraftChange({ ...plotDraft, segments: Number(e.target.value) })}
            />
          </div>

          <div className="control-group">
            <div className="control-label">
              <span>Color Map</span>
            </div>
            <select
              className="select-input"
              value={plotDraft.colorMap}
              onChange={(e) =>
                onPlotDraftChange({ ...plotDraft, colorMap: e.target.value as ColorMapName })
              }
            >
              {COLORMAPS.map((cm) => (
                <option key={cm.id} value={cm.id}>
                  {cm.label}
                </option>
              ))}
            </select>
          </div>

          {materialPicker}

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plotDraft.wireframe}
              onChange={(e) => onPlotDraftChange({ ...plotDraft, wireframe: e.target.checked })}
            />
            <span>Plot wireframe mesh</span>
          </label>

          {plotValidationError && <div className="error-banner">{plotValidationError}</div>}

          <div className="grid-2">
            {editingPlotId && (
              <button
                type="button"
                className="action-btn primary"
                disabled={Boolean(plotValidationError)}
                onClick={() => onCommitPlot(true)}
              >
                <RefreshCw size={13} />
                <span>Update Plot</span>
              </button>
            )}
            <button
              type="button"
              className={`action-btn ${editingPlotId ? '' : 'primary'}`}
              style={!editingPlotId ? { gridColumn: '1 / -1', justifyContent: 'center' } : { justifyContent: 'center' }}
              disabled={Boolean(plotValidationError)}
              onClick={() => onCommitPlot(false)}
            >
              <Plus size={14} />
              <span>{editingPlotId ? 'Add New' : 'Plot Surface'}</span>
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
