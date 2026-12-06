import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Brush,
  ChevronDown,
  Download,
  FlipHorizontal2,
  FunctionSquare,
  Grid2x2,
  Hand,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { SymmetryMode, ToolMode } from '../types/scene';

export interface TopBarProps {
  toolMode: ToolMode;
  symmetry: SymmetryMode;
  orbitLock: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onToolModeChange: (mode: ToolMode) => void;
  onSymmetryChange: (symmetry: SymmetryMode) => void;
  onOrbitLockToggle: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onLoadDemo: () => void;
  onClearScene: () => void;
  onExportOBJ: () => void;
  onExportSTL: () => void;
  onExportPNG: () => void;
  onExportJSON: () => void;
  onImportJSON: (file: File) => void;
}

const TOOL_TABS: Array<{ id: ToolMode; label: string; icon: typeof Brush }> = [
  { id: 'brush', label: '3D Brush', icon: Brush },
  { id: 'voxel', label: 'Voxel', icon: Grid2x2 },
  { id: 'shape', label: 'Shapes', icon: Box },
  { id: 'plot', label: 'Math Plot', icon: FunctionSquare },
];

const SYMMETRY_OPTIONS: Array<{ id: SymmetryMode; label: string }> = [
  { id: 'none', label: 'Sym: Off' },
  { id: 'x', label: 'Sym: X' },
  { id: 'z', label: 'Sym: Z' },
  { id: 'xz', label: 'Sym: XZ' },
];

export function TopBar({
  toolMode,
  symmetry,
  orbitLock,
  canUndo,
  canRedo,
  onToolModeChange,
  onSymmetryChange,
  onOrbitLockToggle,
  onUndo,
  onRedo,
  onLoadDemo,
  onClearScene,
  onExportOBJ,
  onExportSTL,
  onExportPNG,
  onExportJSON,
  onImportJSON,
}: TopBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="topbar glass-panel">
      <div className="brand">
        <div className="brand-badge">F3</div>
        <span>Forma3D</span>
        <span className="brand-sub">Spatial Drawing &amp; Surface Studio</span>
      </div>

      <nav className="segmented" aria-label="Tool modes">
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`seg-btn ${toolMode === tab.id ? 'active' : ''}`}
              onClick={() => onToolModeChange(tab.id)}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="topbar-actions">
        <button
          type="button"
          className={`action-btn ${orbitLock ? 'active' : ''}`}
          onClick={onOrbitLockToggle}
          title="Toggle Orbit Camera Mode (or hold Space)"
        >
          <Hand size={14} />
          <span>Orbit</span>
        </button>

        <button
          type="button"
          className="action-btn"
          onClick={() => {
            const idx = SYMMETRY_OPTIONS.findIndex((o) => o.id === symmetry);
            const next = SYMMETRY_OPTIONS[(idx + 1) % SYMMETRY_OPTIONS.length];
            onSymmetryChange(next.id);
          }}
          title="Cycle Mirror Symmetry"
        >
          <FlipHorizontal2 size={14} />
          <span>{SYMMETRY_OPTIONS.find((o) => o.id === symmetry)?.label}</span>
        </button>

        <button type="button" className="icon-btn" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
          <Undo2 size={14} />
        </button>
        <button type="button" className="icon-btn" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)">
          <Redo2 size={14} />
        </button>

        <button type="button" className="icon-btn" onClick={onLoadDemo} title="Load Starter Demo Scene">
          <Sparkles size={14} />
        </button>
        <button type="button" className="icon-btn" onClick={onClearScene} title="Clear Scene">
          <Trash2 size={14} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportJSON(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          className="icon-btn"
          onClick={() => fileInputRef.current?.click()}
          title="Import Scene JSON"
        >
          <Upload size={14} />
        </button>

        <div className="dropdown-wrap" ref={dropdownRef}>
          <button
            type="button"
            className="action-btn primary"
            onClick={() => setExportOpen((prev) => !prev)}
          >
            <Download size={14} />
            <span>Export</span>
            <ChevronDown size={13} />
          </button>
          {exportOpen && (
            <div className="dropdown-menu glass-panel">
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  onExportOBJ();
                  setExportOpen(false);
                }}
              >
                <span>Wavefront Mesh</span>
                <span className="dropdown-ext">.OBJ</span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  onExportSTL();
                  setExportOpen(false);
                }}
              >
                <span>3D Print Binary</span>
                <span className="dropdown-ext">.STL</span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  onExportPNG();
                  setExportOpen(false);
                }}
              >
                <span>Viewport Snapshot</span>
                <span className="dropdown-ext">.PNG</span>
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  onExportJSON();
                  setExportOpen(false);
                }}
              >
                <span>Project Scene</span>
                <span className="dropdown-ext">.JSON</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
