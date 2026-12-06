import * as THREE from 'three';
import type { SceneDocument, SceneItem } from '../types/scene';

export interface SceneStats {
  meshCount: number;
  triangleCount: number;
  vertexCount: number;
}

interface ExtractedTriangle {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  normal: THREE.Vector3;
}

function collectVisibleMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (!curr.visible) return;
      curr = curr.parent;
    }
    meshes.push(obj);
  });
  return meshes;
}

export function computeSceneStats(root: THREE.Object3D): SceneStats {
  const meshes = collectVisibleMeshes(root);
  let triangleCount = 0;
  let vertexCount = 0;

  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    if (!pos) continue;
    vertexCount += pos.count;
    if (geo.index) {
      triangleCount += Math.floor(geo.index.count / 3);
    } else {
      triangleCount += Math.floor(pos.count / 3);
    }
  }

  return {
    meshCount: meshes.length,
    triangleCount,
    vertexCount,
  };
}

function extractTrianglesFromMesh(mesh: THREE.Mesh): ExtractedTriangle[] {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  if (!pos) return [];

  const index = geo.index;
  const count = index ? index.count : pos.count;
  const flipWinding = mesh.matrixWorld.determinant() < 0;
  const triangles: ExtractedTriangle[] = [];
  const edge1 = new THREE.Vector3();
  const edge2 = new THREE.Vector3();

  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;

    const va = new THREE.Vector3().fromBufferAttribute(pos, ia).applyMatrix4(mesh.matrixWorld);
    const vb = new THREE.Vector3().fromBufferAttribute(pos, ib).applyMatrix4(mesh.matrixWorld);
    const vc = new THREE.Vector3().fromBufferAttribute(pos, ic).applyMatrix4(mesh.matrixWorld);

    const pB = flipWinding ? vc : vb;
    const pC = flipWinding ? vb : vc;

    edge1.subVectors(pB, va);
    edge2.subVectors(pC, va);
    const normal = new THREE.Vector3().crossVectors(edge1, edge2);
    const len = normal.length();
    if (len > 1e-8) {
      normal.divideScalar(len);
    } else {
      normal.set(0, 1, 0);
    }

    triangles.push({ a: va, b: pB, c: pC, normal });
  }

  return triangles;
}

export function exportSceneToOBJ(root: THREE.Object3D): string {
  const meshes = collectVisibleMeshes(root);
  const lines: string[] = [
    '# Exported from Forma3D (https://github.com/xml97/forma-3d)',
    `# Meshes: ${meshes.length}`,
  ];

  let vertexOffset = 1;
  let normalOffset = 1;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  meshes.forEach((mesh, meshIdx) => {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    if (!pos) return;

    const norm = geo.getAttribute('normal');
    const flipWinding = mesh.matrixWorld.determinant() < 0;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);

    lines.push(`o mesh_${meshIdx + 1}`);

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      lines.push(`v ${v.x.toFixed(6)} ${v.y.toFixed(6)} ${v.z.toFixed(6)}`);
    }

    const hasNormals = Boolean(norm && norm.count === pos.count);
    if (hasNormals && norm) {
      for (let i = 0; i < norm.count; i++) {
        n.fromBufferAttribute(norm, i).applyMatrix3(normalMatrix).normalize();
        lines.push(`vn ${n.x.toFixed(6)} ${n.y.toFixed(6)} ${n.z.toFixed(6)}`);
      }
    }

    const index = geo.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a0 = (index ? index.getX(i) : i) + 0;
      const b0 = (index ? index.getX(i + 1) : i + 1) + 0;
      const c0 = (index ? index.getX(i + 2) : i + 2) + 0;

      const i1 = a0 + vertexOffset;
      const i2 = (flipWinding ? c0 : b0) + vertexOffset;
      const i3 = (flipWinding ? b0 : c0) + vertexOffset;

      if (hasNormals) {
        const n1 = a0 + normalOffset;
        const n2 = (flipWinding ? c0 : b0) + normalOffset;
        const n3 = (flipWinding ? b0 : c0) + normalOffset;
        lines.push(`f ${i1}//${n1} ${i2}//${n2} ${i3}//${n3}`);
      } else {
        lines.push(`f ${i1} ${i2} ${i3}`);
      }
    }

    vertexOffset += pos.count;
    if (hasNormals && norm) {
      normalOffset += norm.count;
    }
  });

  return lines.join('\n') + '\n';
}

export function exportSceneToBinarySTL(root: THREE.Object3D): ArrayBuffer {
  const meshes = collectVisibleMeshes(root);
  const allTriangles: ExtractedTriangle[] = [];
  for (const mesh of meshes) {
    allTriangles.push(...extractTrianglesFromMesh(mesh));
  }

  const bufferLength = 84 + allTriangles.length * 50;
  const buffer = new ArrayBuffer(bufferLength);
  const view = new DataView(buffer);

  const headerText = 'Forma3D Binary STL Export';
  for (let i = 0; i < headerText.length && i < 80; i++) {
    view.setUint8(i, headerText.charCodeAt(i));
  }
  view.setUint32(80, allTriangles.length, true);

  let offset = 84;
  for (const tri of allTriangles) {
    view.setFloat32(offset, tri.normal.x, true);
    view.setFloat32(offset + 4, tri.normal.y, true);
    view.setFloat32(offset + 8, tri.normal.z, true);

    view.setFloat32(offset + 12, tri.a.x, true);
    view.setFloat32(offset + 16, tri.a.y, true);
    view.setFloat32(offset + 20, tri.a.z, true);

    view.setFloat32(offset + 24, tri.b.x, true);
    view.setFloat32(offset + 28, tri.b.y, true);
    view.setFloat32(offset + 32, tri.b.z, true);

    view.setFloat32(offset + 36, tri.c.x, true);
    view.setFloat32(offset + 40, tri.c.y, true);
    view.setFloat32(offset + 44, tri.c.z, true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return buffer;
}

export function serializeSceneDocument(items: SceneItem[]): string {
  const doc: SceneDocument = {
    schema: 'forma3d/v1',
    createdAt: new Date().toISOString(),
    items,
  };
  return JSON.stringify(doc, null, 2);
}

const VALID_KINDS = new Set(['stroke', 'voxels', 'shape', 'plot']);

export function parseSceneDocument(raw: string): SceneItem[] {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid scene file: expected JSON object.');
  }
  const candidate = parsed as Partial<SceneDocument>;
  if (candidate.schema !== 'forma3d/v1' || !Array.isArray(candidate.items)) {
    throw new Error('Unsupported scene format: expected schema "forma3d/v1" with items array.');
  }
  for (const item of candidate.items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !VALID_KINDS.has(item.kind)) {
      throw new Error('Invalid item entry inside scene file.');
    }
  }
  return candidate.items;
}
