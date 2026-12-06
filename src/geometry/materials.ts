import * as THREE from 'three';
import type { MaterialFinish } from '../types/scene';

export interface MaterialOptions {
  color?: string;
  finish: MaterialFinish;
  vertexColors?: boolean;
  doubleSided?: boolean;
  wireframe?: boolean;
}

export function createSurfaceMaterial(options: MaterialOptions): THREE.MeshStandardMaterial {
  const { color = '#ffffff', finish, vertexColors = false, doubleSided = false, wireframe = false } = options;
  const side = doubleSided ? THREE.DoubleSide : THREE.FrontSide;
  const baseColor = vertexColors ? '#ffffff' : color;

  switch (finish) {
    case 'clay':
      return new THREE.MeshStandardMaterial({
        color: baseColor,
        vertexColors,
        roughness: 0.78,
        metalness: 0.04,
        side,
        wireframe,
      });
    case 'glossy':
      return new THREE.MeshStandardMaterial({
        color: baseColor,
        vertexColors,
        roughness: 0.18,
        metalness: 0.12,
        side,
        wireframe,
      });
    case 'metallic':
      return new THREE.MeshStandardMaterial({
        color: baseColor,
        vertexColors,
        roughness: 0.25,
        metalness: 0.85,
        side,
        wireframe,
      });
    case 'emissive':
      return new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: vertexColors ? new THREE.Color('#1d4ed8') : new THREE.Color(color),
        emissiveIntensity: 0.45,
        vertexColors,
        roughness: 0.35,
        metalness: 0.15,
        side,
        wireframe,
      });
  }
}
