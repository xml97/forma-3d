import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createStarterScene } from '../src/core/demoScene';
import { createHistory, pushHistory, redoHistory, undoHistory } from '../src/core/history';
import {
  computeSceneStats,
  exportSceneToBinarySTL,
  exportSceneToOBJ,
  parseSceneDocument,
  serializeSceneDocument,
} from '../src/export/exporters';
import { buildSceneItemObject } from '../src/geometry/sceneReconciler';

describe('exporters', () => {
  it('exports visible meshes to valid OBJ and binary STL', () => {
    const root = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    const hiddenBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    hiddenBox.visible = false;
    root.add(box, hiddenBox);

    const stats = computeSceneStats(root);
    expect(stats.meshCount).toBe(1);
    expect(stats.triangleCount).toBe(12);

    const obj = exportSceneToOBJ(root);
    expect(obj).toContain('o mesh_1');
    expect(obj).not.toContain('o mesh_2');
    expect(obj.match(/^f /gm)?.length).toBe(12);

    const stlBuffer = exportSceneToBinarySTL(root);
    expect(stlBuffer.byteLength).toBe(84 + 12 * 50);
    const view = new DataView(stlBuffer);
    expect(view.getUint32(80, true)).toBe(12);
  });

  it('builds and exports the entire starter demo scene cleanly', () => {
    const items = createStarterScene();
    const root = new THREE.Group();
    for (const item of items) {
      root.add(buildSceneItemObject(item));
    }
    const stats = computeSceneStats(root);
    expect(stats.meshCount).toBeGreaterThan(5);
    expect(stats.triangleCount).toBeGreaterThan(1000);

    const stl = exportSceneToBinarySTL(root);
    expect(stl.byteLength).toBe(84 + stats.triangleCount * 50);
  });

  it('round-trips scene JSON documents and rejects invalid schemas', () => {
    const items = createStarterScene();
    const json = serializeSceneDocument(items);
    const parsed = parseSceneDocument(json);
    expect(parsed).toHaveLength(items.length);
    expect(parsed[0].id).toBe(items[0].id);

    expect(() => parseSceneDocument('{"schema":"other"}')).toThrow();
  });
});

describe('history', () => {
  it('supports push, undo, redo, and resets future on new branch', () => {
    let h = createHistory([1]);
    h = pushHistory(h, [1, 2]);
    h = pushHistory(h, [1, 2, 3]);
    expect(h.present).toEqual([1, 2, 3]);

    h = undoHistory(h);
    expect(h.present).toEqual([1, 2]);
    expect(h.future).toHaveLength(1);

    h = redoHistory(h);
    expect(h.present).toEqual([1, 2, 3]);

    h = undoHistory(h);
    h = pushHistory(h, [1, 2, 99]);
    expect(h.present).toEqual([1, 2, 99]);
    expect(h.future).toHaveLength(0);
  });
});
