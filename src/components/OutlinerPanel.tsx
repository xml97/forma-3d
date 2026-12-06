import { Box, Brush, Eye, EyeOff, FunctionSquare, Grid2x2, Trash2 } from 'lucide-react';
import type { SceneStats } from '../export/exporters';
import type { SceneItem } from '../types/scene';

export interface OutlinerPanelProps {
  items: SceneItem[];
  selectedId: string | null;
  stats: SceneStats;
  onSelect: (item: SceneItem) => void;
  onToggleVisible: (id: string) => void;
  onDelete: (id: string) => void;
}

function getItemIcon(kind: SceneItem['kind']) {
  switch (kind) {
    case 'stroke':
      return <Brush size={13} />;
    case 'voxels':
      return <Grid2x2 size={13} />;
    case 'shape':
      return <Box size={13} />;
    case 'plot':
      return <FunctionSquare size={13} />;
  }
}

export function OutlinerPanel({
  items,
  selectedId,
  stats,
  onSelect,
  onToggleVisible,
  onDelete,
}: OutlinerPanelProps) {
  return (
    <aside className="side-panel right glass-panel">
      <div className="panel-title">
        <span>Scene Outliner</span>
        <span>{items.length}</span>
      </div>

      <div className="outliner-list">
        {items.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>
            Canvas is empty. Draw in 3D or plot a mathematical surface.
          </div>
        ) : (
          items
            .slice()
            .reverse()
            .map((item) => (
              <div
                key={item.id}
                className={`outliner-item ${selectedId === item.id ? 'selected' : ''}`}
                onClick={() => onSelect(item)}
              >
                <span style={{ color: 'var(--accent)', display: 'grid', placeItems: 'center' }}>
                  {getItemIcon(item.kind)}
                </span>
                <span className="outliner-name" title={item.name}>
                  {item.name}
                </span>
                <span className="outliner-kind">
                  {item.kind === 'voxels' ? `${item.cells.length}` : item.kind}
                </span>
                <button
                  type="button"
                  className="mini-icon-btn"
                  title={item.visible ? 'Hide' : 'Show'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleVisible(item.id);
                  }}
                >
                  {item.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button
                  type="button"
                  className="mini-icon-btn danger"
                  title="Delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
        )}
      </div>

      <div className="stats-bar">
        <div className="stat-cell">
          <div className="stat-num">{stats.meshCount}</div>
          <div className="stat-lbl">Meshes</div>
        </div>
        <div className="stat-cell">
          <div className="stat-num">{stats.triangleCount.toLocaleString()}</div>
          <div className="stat-lbl">Triangles</div>
        </div>
        <div className="stat-cell">
          <div className="stat-num">{stats.vertexCount.toLocaleString()}</div>
          <div className="stat-lbl">Vertices</div>
        </div>
      </div>
    </aside>
  );
}
