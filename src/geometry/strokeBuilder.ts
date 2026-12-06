import * as THREE from 'three';
import type { MaterialFinish, Point3, SymmetryMode } from '../types/scene';
import { createSurfaceMaterial } from './materials';
import { getMirrorSigns, mirrorPoint } from './symmetry';

export function filterStrokePoints(points: Point3[], minDistance = 0.04): Point3[] {
  if (points.length <= 1) return points.slice();
  const filtered: Point3[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = filtered[filtered.length - 1];
    const curr = points[i];
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);
    if (dist >= minDistance || i === points.length - 1) {
      filtered.push(curr);
    }
  }
  return filtered;
}

export function buildStrokeSegmentGeometry(points: Point3[], radius: number): THREE.BufferGeometry {
  const cleaned = filterStrokePoints(points, 0.015);
  if (cleaned.length < 2) {
    return new THREE.SphereGeometry(Math.max(0.02, radius), 16, 12);
  }
  const vectors = cleaned.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'centripetal', 0.5);
  const tubularSegments = Math.min(240, Math.max(12, cleaned.length * 4));
  const radialSegments = 12;
  return new THREE.TubeGeometry(curve, tubularSegments, Math.max(0.02, radius), radialSegments, false);
}

export function buildStrokeObject(
  points: Point3[],
  radius: number,
  color: string,
  finish: MaterialFinish,
  symmetry: SymmetryMode,
  itemId: string,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.itemId = itemId;

  const material = createSurfaceMaterial({ color, finish });
  const cleaned = filterStrokePoints(points, 0.015);
  const signs = getMirrorSigns(symmetry);

  for (const [sx, sz] of signs) {
    const mirrored = cleaned.map((p) => mirrorPoint(p, sx, sz));
    if (mirrored.length < 2) {
      const capGeo = new THREE.SphereGeometry(Math.max(0.02, radius), 16, 12);
      const dot = new THREE.Mesh(capGeo, material);
      dot.position.set(mirrored[0].x, mirrored[0].y, mirrored[0].z);
      dot.castShadow = true;
      dot.receiveShadow = true;
      dot.userData.itemId = itemId;
      group.add(dot);
      continue;
    }

    const tubeGeo = buildStrokeSegmentGeometry(mirrored, radius);
    const tubeMesh = new THREE.Mesh(tubeGeo, material);
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = true;
    tubeMesh.userData.itemId = itemId;
    group.add(tubeMesh);

    const capGeo = new THREE.SphereGeometry(Math.max(0.02, radius), 14, 10);
    const first = mirrored[0];
    const last = mirrored[mirrored.length - 1];
    for (const end of [first, last]) {
      const cap = new THREE.Mesh(capGeo, material);
      cap.position.set(end.x, end.y, end.z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      cap.userData.itemId = itemId;
      group.add(cap);
    }
  }

  return group;
}
