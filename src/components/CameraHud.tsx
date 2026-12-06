import { Axis3d, Grid, Orbit, RotateCw } from 'lucide-react';
import type { ToolMode, ViewportSettings } from '../types/scene';
import type { CameraPreset } from './Viewport3D';

export interface CameraHudProps {
  toolMode: ToolMode;
  orbitLock: boolean;
  viewportSettings: ViewportSettings;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleSetting: (key: keyof ViewportSettings) => void;
}

export function CameraHud({
  toolMode,
  orbitLock,
  viewportSettings,
  onCameraPreset,
  onToggleSetting,
}: CameraHudProps) {
  const hintText =
    orbitLock || toolMode === 'plot'
      ? 'Left-drag: Orbit · Middle-drag: Pan · Scroll: Zoom'
      : toolMode === 'voxel'
        ? 'Click/Drag: Paint Voxel · Alt+Click: Erase · Right-drag or Space: Orbit'
        : 'Left-drag: Draw in 3D · Right-drag or Space: Orbit · Scroll: Zoom';

  return (
    <div className="bottom-hud">
      <div className="hud-group glass-panel">
        {(['iso', 'top', 'front', 'side'] as CameraPreset[]).map((preset) => (
          <button
            key={preset}
            type="button"
            className="action-btn"
            style={{ height: 26, padding: '0 8px', fontSize: 11, textTransform: 'uppercase' }}
            onClick={() => onCameraPreset(preset)}
          >
            {preset}
          </button>
        ))}

        <button
          type="button"
          className={`icon-btn ${viewportSettings.showGrid ? 'active' : ''}`}
          style={{ width: 26, height: 26 }}
          onClick={() => onToggleSetting('showGrid')}
          title="Toggle Grid"
        >
          <Grid size={13} />
        </button>

        <button
          type="button"
          className={`icon-btn ${viewportSettings.showAxes ? 'active' : ''}`}
          style={{ width: 26, height: 26 }}
          onClick={() => onToggleSetting('showAxes')}
          title="Toggle Axes"
        >
          <Axis3d size={13} />
        </button>

        <button
          type="button"
          className={`icon-btn ${viewportSettings.wireframeOverlay ? 'active' : ''}`}
          style={{ width: 26, height: 26 }}
          onClick={() => onToggleSetting('wireframeOverlay')}
          title="Wireframe Mode"
        >
          <Orbit size={13} />
        </button>

        <button
          type="button"
          className={`icon-btn ${viewportSettings.autoRotate ? 'active' : ''}`}
          style={{ width: 26, height: 26 }}
          onClick={() => onToggleSetting('autoRotate')}
          title="Auto-Rotate Camera"
        >
          <RotateCw size={13} />
        </button>
      </div>

      <div className="hint-pill glass-panel">{hintText}</div>

      <div style={{ width: 120 }} />
    </div>
  );
}
