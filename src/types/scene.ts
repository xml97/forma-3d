export type ToolMode = 'brush' | 'voxel' | 'shape' | 'plot';

export type DrawingPlane = 'xz' | 'xy' | 'yz' | 'view';

export type SymmetryMode = 'none' | 'x' | 'z' | 'xz';

export type MaterialFinish = 'clay' | 'glossy' | 'metallic' | 'emissive';

export type ColorMapName = 'viridis' | 'plasma' | 'ocean' | 'sunset' | 'monochrome';

export type ShapeKind = 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'icosahedron';

export type PlotMode = 'explicit' | 'parametric';

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface BaseSceneItem {
  id: string;
  name: string;
  visible: boolean;
}

export interface StrokeItem extends BaseSceneItem {
  kind: 'stroke';
  points: Point3[];
  radius: number;
  color: string;
  material: MaterialFinish;
  symmetry: SymmetryMode;
}

export interface VoxelCell {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  color: string;
  material: MaterialFinish;
}

export interface VoxelsItem extends BaseSceneItem {
  kind: 'voxels';
  voxelSize: number;
  cells: VoxelCell[];
}

export interface ShapeItem extends BaseSceneItem {
  kind: 'shape';
  shape: ShapeKind;
  position: Point3;
  size: number;
  color: string;
  material: MaterialFinish;
  symmetry: SymmetryMode;
}

export interface PlotItem extends BaseSceneItem {
  kind: 'plot';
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

export type SceneItem = StrokeItem | VoxelsItem | ShapeItem | PlotItem;

export interface SceneDocument {
  schema: 'forma3d/v1';
  createdAt: string;
  items: SceneItem[];
}

export interface ViewportSettings {
  showGrid: boolean;
  showAxes: boolean;
  wireframeOverlay: boolean;
  autoRotate: boolean;
}
