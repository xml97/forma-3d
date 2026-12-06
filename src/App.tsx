import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraHud } from './components/CameraHud';
import { InspectorPanel } from './components/InspectorPanel';
import { OutlinerPanel } from './components/OutlinerPanel';
import { TopBar } from './components/TopBar';
import { Viewport3D, type CameraPreset, type ViewportHandle } from './components/Viewport3D';
import { createStarterScene } from './core/demoScene';
import { createHistory, pushHistory, redoHistory, resetHistory, undoHistory } from './core/history';
import { parseSceneDocument, serializeSceneDocument, type SceneStats } from './export/exporters';
import { PLOT_PRESETS, type PlotConfig } from './geometry/parametricSurface';
import type {
  DrawingPlane,
  MaterialFinish,
  PlotItem,
  SceneItem,
  ShapeKind,
  SymmetryMode,
  ToolMode,
  ViewportSettings,
  VoxelCell,
  VoxelsItem,
} from './types/scene';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const DEFAULT_PLOT: PlotConfig = {
  plotMode: 'explicit',
  exprZ: PLOT_PRESETS[0].config.exprZ ?? '1.5 * cos(2*r) * exp(-0.08*r^2)',
  exprX: PLOT_PRESETS[3].config.exprX ?? '(2.4 + 0.85 * cos(v)) * cos(u)',
  exprY: PLOT_PRESETS[3].config.exprY ?? '0.85 * sin(v) + 1.2',
  exprParamZ: PLOT_PRESETS[3].config.exprParamZ ?? '(2.4 + 0.85 * cos(v)) * sin(u)',
  uMin: -4.2,
  uMax: 4.2,
  vMin: -4.2,
  vMax: 4.2,
  segments: 64,
  colorMap: 'viridis',
  wireframe: false,
  material: 'glossy',
  symmetry: 'none',
};

export function App() {
  const viewportRef = useRef<ViewportHandle | null>(null);
  const [history, setHistory] = useState(() => createHistory<SceneItem[]>(createStarterScene()));
  const items = history.present;

  const [toolMode, setToolMode] = useState<ToolMode>('brush');
  const [orbitLock, setOrbitLock] = useState(false);
  const [drawingPlane, setDrawingPlane] = useState<DrawingPlane>('xz');
  const [planeOffset, setPlaneOffset] = useState(0);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');
  const [activeColor, setActiveColor] = useState('#38bdf8');
  const [activeMaterial, setActiveMaterial] = useState<MaterialFinish>('glossy');
  const [brushRadius, setBrushRadius] = useState(0.08);
  const [voxelSize, setVoxelSize] = useState(0.5);
  const [voxelErase, setVoxelErase] = useState(false);
  const [shapeKind, setShapeKind] = useState<ShapeKind>('icosahedron');
  const [shapeSize, setShapeSize] = useState(0.9);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [plotDraft, setPlotDraft] = useState<PlotConfig>(DEFAULT_PLOT);
  const [viewportSettings, setViewportSettings] = useState<ViewportSettings>({
    showGrid: true,
    showAxes: true,
    wireframeOverlay: false,
    autoRotate: false,
  });
  const [stats, setStats] = useState<SceneStats>({
    meshCount: 0,
    triangleCount: 0,
    vertexCount: 0,
  });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const commitItems = useCallback((updater: (prev: SceneItem[]) => SceneItem[]) => {
    setHistory((h) => pushHistory(h, updater(h.present)));
  }, []);

  const handleAddItem = useCallback(
    (item: SceneItem) => {
      commitItems((prev) => [...prev, item]);
      setSelectedId(item.id);
    },
    [commitItems],
  );

  const handleUpsertVoxelCells = useCallback(
    (cells: VoxelCell[], size: number) => {
      commitItems((prev) => {
        const existing = prev.find(
          (i): i is VoxelsItem => i.kind === 'voxels' && i.voxelSize === size,
        );
        if (!existing) {
          const newLayer: VoxelsItem = {
            id: `voxels-${Date.now()}`,
            kind: 'voxels',
            name: `Voxel Layer (${size}u)`,
            visible: true,
            voxelSize: size,
            cells,
          };
          return [...prev, newLayer];
        }
        const cellMap = new Map(existing.cells.map((c) => [c.key, c]));
        for (const c of cells) {
          cellMap.set(c.key, c);
        }
        const updated: VoxelsItem = { ...existing, cells: Array.from(cellMap.values()) };
        return prev.map((it) => (it.id === existing.id ? updated : it));
      });
    },
    [commitItems],
  );

  const handleRemoveVoxelKeys = useCallback(
    (keys: string[]) => {
      const keySet = new Set(keys);
      commitItems((prev) =>
        prev
          .map((item) => {
            if (item.kind !== 'voxels') return item;
            const remaining = item.cells.filter((c) => !keySet.has(c.key));
            return { ...item, cells: remaining };
          })
          .filter((item) => item.kind !== 'voxels' || item.cells.length > 0),
      );
    },
    [commitItems],
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => undoHistory(h));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((h) => redoHistory(h));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isInput) return;
      if (e.key === '1') setToolMode('brush');
      if (e.key === '2') setToolMode('voxel');
      if (e.key === '3') setToolMode('shape');
      if (e.key === '4') setToolMode('plot');
      if (e.key.toLowerCase() === 'o') setOrbitLock((v) => !v);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;
  const editingPlotId = selectedItem?.kind === 'plot' ? selectedItem.id : null;

  const handleSelectItem = (item: SceneItem) => {
    setSelectedId(item.id);
    if (item.kind === 'plot') {
      setToolMode('plot');
      setPlotDraft({
        plotMode: item.plotMode,
        exprZ: item.exprZ,
        exprX: item.exprX,
        exprY: item.exprY,
        exprParamZ: item.exprParamZ,
        uMin: item.uMin,
        uMax: item.uMax,
        vMin: item.vMin,
        vMax: item.vMax,
        segments: item.segments,
        colorMap: item.colorMap,
        wireframe: item.wireframe,
        material: item.material,
        symmetry: item.symmetry,
      });
    }
  };

  const handleCommitPlot = (updateSelected: boolean) => {
    if (updateSelected && editingPlotId) {
      commitItems((prev) =>
        prev.map((it) =>
          it.id === editingPlotId && it.kind === 'plot'
            ? {
                ...it,
                ...plotDraft,
                material: activeMaterial,
                symmetry,
              }
            : it,
        ),
      );
      showToast('Updated mathematical surface');
      return;
    }

    const newPlot: PlotItem = {
      id: `plot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'plot',
      name:
        plotDraft.plotMode === 'explicit'
          ? `z = ${plotDraft.exprZ.slice(0, 18)}`
          : `Parametric (${plotDraft.segments}×${plotDraft.segments})`,
      visible: true,
      ...plotDraft,
      material: activeMaterial,
      symmetry,
    };
    handleAddItem(newPlot);
    showToast('Plotted surface to scene');
  };

  const handleExportOBJ = () => {
    const obj = viewportRef.current?.exportOBJ();
    if (!obj) return;
    downloadBlob(new Blob([obj], { type: 'text/plain;charset=utf-8' }), 'forma3d-scene.obj');
    showToast('Exported Wavefront .OBJ');
  };

  const handleExportSTL = () => {
    const stl = viewportRef.current?.exportSTL();
    if (!stl) return;
    downloadBlob(new Blob([stl], { type: 'model/stl' }), 'forma3d-scene.stl');
    showToast('Exported binary .STL');
  };

  const handleExportPNG = () => {
    const dataUrl = viewportRef.current?.capturePNG();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'forma3d-render.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Saved viewport PNG');
  };

  const handleExportJSON = () => {
    const json = serializeSceneDocument(items);
    downloadBlob(new Blob([json], { type: 'application/json' }), 'forma3d-project.json');
    showToast('Saved Forma3D project JSON');
  };

  const handleImportJSON = async (file: File) => {
    try {
      const text = await file.text();
      const loaded = parseSceneDocument(text);
      setHistory((h) => pushHistory(h, loaded));
      setSelectedId(null);
      showToast(`Imported ${loaded.length} scene items`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse project JSON');
    }
  };

  return (
    <div className="studio-root">
      <Viewport3D
        ref={viewportRef}
        items={items}
        toolMode={toolMode}
        orbitLock={orbitLock}
        drawingPlane={drawingPlane}
        planeOffset={planeOffset}
        symmetry={symmetry}
        activeColor={activeColor}
        activeMaterial={activeMaterial}
        brushRadius={brushRadius}
        voxelSize={voxelSize}
        voxelErase={voxelErase}
        shapeKind={shapeKind}
        shapeSize={shapeSize}
        viewportSettings={viewportSettings}
        onAddItem={handleAddItem}
        onUpsertVoxelCells={handleUpsertVoxelCells}
        onRemoveVoxelKeys={handleRemoveVoxelKeys}
        onStatsChange={setStats}
      />

      <TopBar
        toolMode={toolMode}
        symmetry={symmetry}
        orbitLock={orbitLock}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onToolModeChange={setToolMode}
        onSymmetryChange={setSymmetry}
        onOrbitLockToggle={() => setOrbitLock((v) => !v)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onLoadDemo={() => {
          setHistory(resetHistory(createStarterScene()));
          setSelectedId(null);
          showToast('Loaded starter demo scene');
        }}
        onClearScene={() => {
          commitItems(() => []);
          setSelectedId(null);
          showToast('Cleared canvas');
        }}
        onExportOBJ={handleExportOBJ}
        onExportSTL={handleExportSTL}
        onExportPNG={handleExportPNG}
        onExportJSON={handleExportJSON}
        onImportJSON={handleImportJSON}
      />

      <InspectorPanel
        toolMode={toolMode}
        drawingPlane={drawingPlane}
        planeOffset={planeOffset}
        activeColor={activeColor}
        activeMaterial={activeMaterial}
        brushRadius={brushRadius}
        voxelSize={voxelSize}
        voxelErase={voxelErase}
        shapeKind={shapeKind}
        shapeSize={shapeSize}
        plotDraft={plotDraft}
        editingPlotId={editingPlotId}
        onDrawingPlaneChange={setDrawingPlane}
        onPlaneOffsetChange={setPlaneOffset}
        onColorChange={setActiveColor}
        onMaterialChange={setActiveMaterial}
        onBrushRadiusChange={setBrushRadius}
        onVoxelSizeChange={setVoxelSize}
        onVoxelEraseChange={setVoxelErase}
        onShapeKindChange={setShapeKind}
        onShapeSizeChange={setShapeSize}
        onPlotDraftChange={setPlotDraft}
        onCommitPlot={handleCommitPlot}
      />

      <OutlinerPanel
        items={items}
        selectedId={selectedId}
        stats={stats}
        onSelect={handleSelectItem}
        onToggleVisible={(id) =>
          commitItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item)),
          )
        }
        onDelete={(id) => {
          commitItems((prev) => prev.filter((item) => item.id !== id));
          if (selectedId === id) setSelectedId(null);
        }}
      />

      <CameraHud
        toolMode={toolMode}
        orbitLock={orbitLock}
        viewportSettings={viewportSettings}
        onCameraPreset={(preset: CameraPreset) => viewportRef.current?.setCameraPreset(preset)}
        onToggleSetting={(key) =>
          setViewportSettings((prev) => ({ ...prev, [key]: !prev[key] }))
        }
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
export default App;
