import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildSceneItemObject, disposeObject3D } from '../geometry/sceneReconciler';
import { buildStrokeObject, filterStrokePoints } from '../geometry/strokeBuilder';
import { mirrorGridCellVariants } from '../geometry/symmetry';
import { computeSceneStats, exportSceneToBinarySTL, exportSceneToOBJ, type SceneStats } from '../export/exporters';
import type {
  DrawingPlane,
  MaterialFinish,
  Point3,
  SceneItem,
  ShapeKind,
  SymmetryMode,
  ToolMode,
  ViewportSettings,
  VoxelCell,
} from '../types/scene';

export type CameraPreset = 'iso' | 'top' | 'front' | 'side';

export interface ViewportHandle {
  exportOBJ: () => string;
  exportSTL: () => ArrayBuffer;
  capturePNG: () => string | null;
  setCameraPreset: (preset: CameraPreset) => void;
}

export interface Viewport3DProps {
  items: SceneItem[];
  toolMode: ToolMode;
  orbitLock: boolean;
  drawingPlane: DrawingPlane;
  planeOffset: number;
  symmetry: SymmetryMode;
  activeColor: string;
  activeMaterial: MaterialFinish;
  brushRadius: number;
  voxelSize: number;
  voxelErase: boolean;
  shapeKind: ShapeKind;
  shapeSize: number;
  viewportSettings: ViewportSettings;
  onAddItem: (item: SceneItem) => void;
  onUpsertVoxelCells: (cells: VoxelCell[], voxelSize: number) => void;
  onRemoveVoxelKeys: (keys: string[]) => void;
  onStatsChange: (stats: SceneStats) => void;
}

function getPlaneNormalAndConstant(
  plane: DrawingPlane,
  offset: number,
  camera: THREE.Camera,
): THREE.Plane {
  if (plane === 'xz') {
    return new THREE.Plane(new THREE.Vector3(0, 1, 0), -offset);
  }
  if (plane === 'xy') {
    return new THREE.Plane(new THREE.Vector3(0, 0, 1), -offset);
  }
  if (plane === 'yz') {
    return new THREE.Plane(new THREE.Vector3(1, 0, 0), -offset);
  }
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const normal = dir.negate().normalize();
  return new THREE.Plane(normal, -offset);
}

function makeVoxelKey(gx: number, gy: number, gz: number): string {
  return `${gx},${gy},${gz}`;
}

export const Viewport3D = forwardRef<ViewportHandle, Viewport3DProps>(function Viewport3D(
  {
    items,
    toolMode,
    orbitLock,
    drawingPlane,
    planeOffset,
    symmetry,
    activeColor,
    activeMaterial,
    brushRadius,
    voxelSize,
    voxelErase,
    shapeKind,
    shapeSize,
    viewportSettings,
    onAddItem,
    onUpsertVoxelCells,
    onRemoveVoxelKeys,
    onStatsChange,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const previewGroupRef = useRef<THREE.Group | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const axesHelperRef = useRef<THREE.AxesHelper | null>(null);
  const planeGuideRef = useRef<THREE.Mesh | null>(null);
  const hoverMarkerRef = useRef<THREE.Mesh | null>(null);
  const spaceHeldRef = useRef(false);

  // Store latest props in a ref so pointer listeners always see current values
  const propsRef = useRef({
    toolMode,
    orbitLock,
    drawingPlane,
    planeOffset,
    symmetry,
    activeColor,
    activeMaterial,
    brushRadius,
    voxelSize,
    voxelErase,
    shapeKind,
    shapeSize,
    viewportSettings,
    onAddItem,
    onUpsertVoxelCells,
    onRemoveVoxelKeys,
    onStatsChange,
  });
  propsRef.current = {
    toolMode,
    orbitLock,
    drawingPlane,
    planeOffset,
    symmetry,
    activeColor,
    activeMaterial,
    brushRadius,
    voxelSize,
    voxelErase,
    shapeKind,
    shapeSize,
    viewportSettings,
    onAddItem,
    onUpsertVoxelCells,
    onRemoveVoxelKeys,
    onStatsChange,
  };

  useImperativeHandle(ref, () => ({
    exportOBJ: () => {
      if (!contentGroupRef.current) return '';
      return exportSceneToOBJ(contentGroupRef.current);
    },
    exportSTL: () => {
      if (!contentGroupRef.current) return new ArrayBuffer(84);
      return exportSceneToBinarySTL(contentGroupRef.current);
    },
    capturePNG: () => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      const guideVis = planeGuideRef.current?.visible ?? false;
      const hoverVis = hoverMarkerRef.current?.visible ?? false;
      if (planeGuideRef.current) planeGuideRef.current.visible = false;
      if (hoverMarkerRef.current) hoverMarkerRef.current.visible = false;
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      if (planeGuideRef.current) planeGuideRef.current.visible = guideVis;
      if (hoverMarkerRef.current) hoverMarkerRef.current.visible = hoverVis;
      return dataUrl;
    },
    setCameraPreset: (preset: CameraPreset) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      controls.target.set(0, 1.0, 0);
      switch (preset) {
        case 'iso':
          camera.position.set(7.5, 5.8, 7.5);
          break;
        case 'top':
          camera.position.set(0.01, 11.5, 0.01);
          break;
        case 'front':
          camera.position.set(0, 2.2, 10.5);
          break;
        case 'side':
          camera.position.set(10.5, 2.2, 0);
          break;
      }
      controls.update();
    },
  }));

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(7.5, 5.8, 7.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 1.0, 0);
    controls.minDistance = 1.5;
    controls.maxDistance = 45;
    controls.update();
    controlsRef.current = controls;

    // 3-point studio lighting + hemisphere ambient
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#1e293b', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
    keyLight.position.set(7, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 40;
    const d = 9;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 0.65);
    rimLight.position.set(-8, 5, -7);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#f472b6', 0.3);
    fillLight.position.set(5, -3, -6);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(16, 32, '#334155', '#1e293b');
    grid.position.y = -0.002;
    scene.add(grid);
    gridHelperRef.current = grid;

    const axes = new THREE.AxesHelper(2.2);
    axes.position.y = 0.002;
    scene.add(axes);
    axesHelperRef.current = axes;

    const guideGeo = new THREE.PlaneGeometry(12, 12);
    const guideMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeGuide = new THREE.Mesh(guideGeo, guideMat);
    const guideEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(guideGeo),
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35 }),
    );
    planeGuide.add(guideEdges);
    scene.add(planeGuide);
    planeGuideRef.current = planeGuide;

    const hoverGeo = new THREE.SphereGeometry(0.1, 16, 12);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.65,
      wireframe: true,
    });
    const hoverMarker = new THREE.Mesh(hoverGeo, hoverMat);
    hoverMarker.visible = false;
    scene.add(hoverMarker);
    hoverMarkerRef.current = hoverMarker;

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

    const previewGroup = new THREE.Group();
    scene.add(previewGroup);
    previewGroupRef.current = previewGroup;

    // Drawing interaction state
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isDrawingStroke = false;
    let strokePoints: Point3[] = [];
    let isDraggingVoxels = false;
    const touchedVoxelKeys = new Set<string>();

    const updateNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastActivePlane = (ev: PointerEvent): Point3 | null => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const { drawingPlane: dp, planeOffset: offset } = propsRef.current;
      const plane = getPlaneNormalAndConstant(dp, offset, camera);
      const hit = new THREE.Vector3();
      const intersected = raycaster.ray.intersectPlane(plane, hit);
      if (!intersected) return null;
      if (Math.abs(hit.x) > 18 || Math.abs(hit.y) > 18 || Math.abs(hit.z) > 18) {
        return null;
      }
      return { x: hit.x, y: hit.y, z: hit.z };
    };

    const raycastVoxels = (ev: PointerEvent) => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const voxelMeshes: THREE.Object3D[] = [];
      contentGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData.voxelKey) {
          voxelMeshes.push(obj);
        }
      });
      const hits = raycaster.intersectObjects(voxelMeshes, false);
      return hits[0] ?? null;
    };

    const clearPreview = () => {
      while (previewGroup.children.length > 0) {
        const child = previewGroup.children[0];
        previewGroup.remove(child);
        disposeObject3D(child);
      }
    };

    const updateStrokePreview = () => {
      clearPreview();
      if (strokePoints.length === 0) return;
      const p = propsRef.current;
      const obj = buildStrokeObject(
        strokePoints,
        p.brushRadius,
        p.activeColor,
        p.activeMaterial,
        p.symmetry,
        'preview-stroke',
      );
      previewGroup.add(obj);
    };

    const handleVoxelStep = (ev: PointerEvent) => {
      const p = propsRef.current;
      const s = p.voxelSize;
      const eraseMode = p.voxelErase || ev.altKey;
      const voxelHit = raycastVoxels(ev);

      if (eraseMode) {
        if (!voxelHit) return;
        const grid = voxelHit.object.userData.voxelGrid as { gx: number; gy: number; gz: number } | undefined;
        if (!grid) return;
        const variants = mirrorGridCellVariants(grid.gx, grid.gy, grid.gz, p.symmetry);
        const keysToRemove = variants
          .map((v) => makeVoxelKey(v.gx, v.gy, v.gz))
          .filter((k) => !touchedVoxelKeys.has(k));
        if (keysToRemove.length > 0) {
          keysToRemove.forEach((k) => touchedVoxelKeys.add(k));
          p.onRemoveVoxelKeys(keysToRemove);
        }
        return;
      }

      let gx: number;
      let gy: number;
      let gz: number;

      if (voxelHit && voxelHit.face) {
        const worldNormal = voxelHit.face.normal
          .clone()
          .transformDirection(voxelHit.object.matrixWorld);
        const targetPos = voxelHit.point.clone().addScaledVector(worldNormal, s * 0.5);
        gx = Math.round(targetPos.x / s);
        gy = Math.max(0, Math.floor(targetPos.y / s));
        gz = Math.round(targetPos.z / s);
      } else {
        const planeHit = raycastActivePlane(ev);
        if (!planeHit) return;
        gx = Math.round(planeHit.x / s);
        gy = Math.max(0, Math.round(planeHit.y / s));
        gz = Math.round(planeHit.z / s);
      }

      const variants = mirrorGridCellVariants(gx, gy, gz, p.symmetry);
      const newCells: VoxelCell[] = [];
      for (const v of variants) {
        const key = makeVoxelKey(v.gx, v.gy, v.gz);
        if (!touchedVoxelKeys.has(key)) {
          touchedVoxelKeys.add(key);
          newCells.push({
            key,
            gx: v.gx,
            gy: v.gy,
            gz: v.gz,
            color: p.activeColor,
            material: p.activeMaterial,
          });
        }
      }
      if (newCells.length > 0) {
        p.onUpsertVoxelCells(newCells, s);
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const p = propsRef.current;
      if (p.orbitLock || spaceHeldRef.current || p.toolMode === 'plot') return;

      if (p.toolMode === 'brush') {
        const pt = raycastActivePlane(ev);
        if (!pt) return;
        isDrawingStroke = true;
        strokePoints = [pt];
        updateStrokePreview();
        renderer.domElement.setPointerCapture(ev.pointerId);
      } else if (p.toolMode === 'voxel') {
        isDraggingVoxels = true;
        touchedVoxelKeys.clear();
        handleVoxelStep(ev);
        renderer.domElement.setPointerCapture(ev.pointerId);
      } else if (p.toolMode === 'shape') {
        const pt = raycastActivePlane(ev);
        if (!pt) return;
        const yOffset = p.drawingPlane === 'xz' ? p.shapeSize * 0.5 : 0;
        p.onAddItem({
          id: `shape-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'shape',
          name: `${p.shapeKind.charAt(0).toUpperCase()}${p.shapeKind.slice(1)}`,
          visible: true,
          shape: p.shapeKind,
          position: { x: pt.x, y: pt.y + yOffset, z: pt.z },
          size: p.shapeSize,
          color: p.activeColor,
          material: p.activeMaterial,
          symmetry: p.symmetry,
        });
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const p = propsRef.current;

      if (isDrawingStroke) {
        const pt = raycastActivePlane(ev);
        if (pt) {
          strokePoints = filterStrokePoints([...strokePoints, pt], 0.05);
          updateStrokePreview();
        }
        return;
      }

      if (isDraggingVoxels) {
        handleVoxelStep(ev);
        return;
      }

      if (p.orbitLock || spaceHeldRef.current || p.toolMode === 'plot') {
        hoverMarker.visible = false;
        return;
      }

      if (p.toolMode === 'voxel') {
        const hit = raycastVoxels(ev);
        if (hit && hit.face) {
          const s = p.voxelSize;
          if (p.voxelErase || ev.altKey) {
            hoverMarker.position.copy(hit.object.position);
          } else {
            const worldNormal = hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld);
            const targetPos = hit.point.clone().addScaledVector(worldNormal, s * 0.5);
            hoverMarker.position.set(
              Math.round(targetPos.x / s) * s,
              (Math.max(0, Math.floor(targetPos.y / s)) + 0.5) * s,
              Math.round(targetPos.z / s) * s,
            );
          }
          hoverMarker.scale.setScalar(s * 3.5);
          hoverMarker.visible = true;
          return;
        }
      }

      const pt = raycastActivePlane(ev);
      if (pt) {
        if (p.toolMode === 'voxel') {
          const s = p.voxelSize;
          hoverMarker.position.set(
            Math.round(pt.x / s) * s,
            (Math.max(0, Math.round(pt.y / s)) + 0.5) * s,
            Math.round(pt.z / s) * s,
          );
          hoverMarker.scale.setScalar(s * 3.5);
        } else {
          hoverMarker.position.set(pt.x, pt.y, pt.z);
          const scale = p.toolMode === 'brush' ? p.brushRadius * 10 : p.shapeSize * 4;
          hoverMarker.scale.setScalar(Math.max(0.4, scale));
        }
        hoverMarker.visible = true;
      } else {
        hoverMarker.visible = false;
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (isDrawingStroke) {
        isDrawingStroke = false;
        clearPreview();
        const p = propsRef.current;
        if (strokePoints.length >= 1) {
          p.onAddItem({
            id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'stroke',
            name: 'Brush Stroke',
            visible: true,
            points: strokePoints,
            radius: p.brushRadius,
            color: p.activeColor,
            material: p.activeMaterial,
            symmetry: p.symmetry,
          });
        }
        strokePoints = [];
      }
      if (isDraggingVoxels) {
        isDraggingVoxels = false;
        touchedVoxelKeys.clear();
      }
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) {
        renderer.domElement.releasePointerCapture(ev.pointerId);
      }
    };

    let lastLeftOrbit: boolean | null = null;
    const syncOrbitButtonMapping = () => {
      const p = propsRef.current;
      const shouldLeftOrbit = p.orbitLock || spaceHeldRef.current || p.toolMode === 'plot';
      if (shouldLeftOrbit === lastLeftOrbit) return;
      lastLeftOrbit = shouldLeftOrbit;
      controls.mouseButtons = shouldLeftOrbit
        ? {
            LEFT: THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.PAN,
            RIGHT: THREE.MOUSE.ROTATE,
          }
        : {
            LEFT: null as unknown as THREE.MOUSE,
            MIDDLE: THREE.MOUSE.PAN,
            RIGHT: THREE.MOUSE.ROTATE,
          };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        spaceHeldRef.current = true;
        syncOrbitButtonMapping();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
        syncOrbitButtonMapping();
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      syncOrbitButtonMapping();
      const p = propsRef.current;
      controls.autoRotate = p.viewportSettings.autoRotate;
      controls.autoRotateSpeed = 1.1;
      controls.update();

      // Update drawing plane guide transform
      const showGuide = !p.orbitLock && !spaceHeldRef.current && p.toolMode !== 'plot';
      planeGuide.visible = showGuide;
      if (showGuide) {
        if (p.drawingPlane === 'xz') {
          planeGuide.rotation.set(-Math.PI / 2, 0, 0);
          planeGuide.position.set(0, p.planeOffset, 0);
        } else if (p.drawingPlane === 'xy') {
          planeGuide.rotation.set(0, 0, 0);
          planeGuide.position.set(0, 0, p.planeOffset);
        } else if (p.drawingPlane === 'yz') {
          planeGuide.rotation.set(0, Math.PI / 2, 0);
          planeGuide.position.set(p.planeOffset, 0, 0);
        } else {
          const camDir = new THREE.Vector3();
          camera.getWorldDirection(camDir);
          planeGuide.quaternion.copy(camera.quaternion);
          planeGuide.position.copy(camDir.multiplyScalar(-p.planeOffset));
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      clearPreview();
      disposeObject3D(contentGroup);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Reconcile SceneItems into Three.js contentGroup
  useEffect(() => {
    const contentGroup = contentGroupRef.current;
    if (!contentGroup) return;

    while (contentGroup.children.length > 0) {
      const child = contentGroup.children[0];
      contentGroup.remove(child);
      disposeObject3D(child);
    }

    for (const item of items) {
      try {
        const obj = buildSceneItemObject(item);
        if (viewportSettings.wireframeOverlay) {
          obj.traverse((node) => {
            if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
              node.material.wireframe = true;
            }
          });
        }
        contentGroup.add(obj);
      } catch {
        // Invalid plot items should not crash the viewport
      }
    }

    onStatsChange(computeSceneStats(contentGroup));
  }, [items, viewportSettings.wireframeOverlay, onStatsChange]);

  // Toggle grid & axes visibility
  useEffect(() => {
    if (gridHelperRef.current) gridHelperRef.current.visible = viewportSettings.showGrid;
    if (axesHelperRef.current) axesHelperRef.current.visible = viewportSettings.showAxes;
  }, [viewportSettings.showGrid, viewportSettings.showAxes]);

  const cursorStyle =
    orbitLock || toolMode === 'plot' ? 'grab' : toolMode === 'voxel' && voxelErase ? 'not-allowed' : 'crosshair';

  return <div ref={containerRef} className="viewport-container" style={{ cursor: cursorStyle }} />;
});
