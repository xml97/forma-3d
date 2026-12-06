import * as THREE from 'three';
import type { MaterialFinish, Point3, ShapeKind, SymmetryMode } from '../types/scene';
import { createSurfaceMaterial } from './materials';
import { mirrorPointVariants } from './symmetry';

export function createShapeGeometry(shape: ShapeKind, size: number): THREE.BufferGeometry {
  const s = Math.max(0.1, size);
  switch (shape) {
    case 'box':
      return new THREE.BoxGeometry(s, s, s);
    case 'sphere':
      return new THREE.SphereGeometry(s * 0.55, 28, 20);
    case 'cylinder':
      return new THREE.CylinderGeometry(s * 0.45, s * 0.45, s * 1.1, 28);
    case 'cone':
      return new THREE.ConeGeometry(s * 0.52, s * 1.15, 28);
    case 'torus':
      return new THREE.TorusGeometry(s * 0.45, s * 0.17, 18, 36);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(s * 0.58, 0);
  }
}

export function buildShapeObject(
  shape: ShapeKind,
  position: Point3,
  size: number,
  color: string,
  finish: MaterialFinish,
  symmetry: SymmetryMode,
  itemId: string,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.itemId = itemId;
  const geo = createShapeGeometry(shape, size);
  const material = createSurfaceMaterial({ color, finish });
  const positions = mirrorPointVariants(position, symmetry);

  for (const pos of positions) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(pos.x, pos.y, pos.z);
    if (shape === 'torus') {
      mesh.rotation.x = Math.PI / 2;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.itemId = itemId;
    group.add(mesh);
  }

  return group;
}
