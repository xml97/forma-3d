import * as THREE from 'three';
import type { SceneItem, VoxelsItem } from '../types/scene';
import { createSurfaceMaterial } from './materials';
import { buildPlotObject } from './parametricSurface';
import { buildShapeObject } from './primitives';
import { buildStrokeObject } from './strokeBuilder';

export function buildVoxelsObject(item: VoxelsItem): THREE.Group {
  const group = new THREE.Group();
  group.userData.itemId = item.id;

  const s = item.voxelSize;
  const geo = new THREE.BoxGeometry(s * 0.98, s * 0.98, s * 0.98);
  const materialCache = new Map<string, THREE.MeshStandardMaterial>();

  for (const cell of item.cells) {
    const matKey = `${cell.color}|${cell.material}`;
    let material = materialCache.get(matKey);
    if (!material) {
      material = createSurfaceMaterial({ color: cell.color, finish: cell.material });
      materialCache.set(matKey, material);
    }

    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(cell.gx * s, (cell.gy + 0.5) * s, cell.gz * s);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.itemId = item.id;
    mesh.userData.voxelKey = cell.key;
    mesh.userData.voxelGrid = { gx: cell.gx, gy: cell.gy, gz: cell.gz };
    group.add(mesh);
  }

  return group;
}

export function buildSceneItemObject(item: SceneItem): THREE.Object3D {
  let obj: THREE.Object3D;
  switch (item.kind) {
    case 'stroke':
      obj = buildStrokeObject(item.points, item.radius, item.color, item.material, item.symmetry, item.id);
      break;
    case 'voxels':
      obj = buildVoxelsObject(item);
      break;
    case 'shape':
      obj = buildShapeObject(item.shape, item.position, item.size, item.color, item.material, item.symmetry, item.id);
      break;
    case 'plot':
      obj = buildPlotObject(item, item.id);
      break;
  }
  obj.visible = item.visible;
  return obj;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      if (node.geometry) geometries.add(node.geometry);
      if (Array.isArray(node.material)) {
        for (const m of node.material) materials.add(m);
      } else if (node.material) {
        materials.add(node.material);
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
}
