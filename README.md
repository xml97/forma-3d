# Forma3D — Interactive 3D Drawing & Parametric Surface Studio

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=github-actions&logoColor=white)](./.github/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)

**Forma3D** is a browser-native 3D creative and scientific plotting studio built with **TypeScript**, **React**, and **Three.js**. Draw smooth 3D tube strokes across arbitrary spatial planes, sculpt stacked 3D voxels, stamp geometric primitives, plot explicit or parametric mathematical surfaces with a zero-`eval` expression engine, and export production-ready `.obj` / binary `.stl` meshes.

> **Live demo: [https://xml97.github.io/forma-3d/](https://xml97.github.io/forma-3d/)**

---

## 中文介绍

**Forma3D** 是一个在浏览器中运行的 3D 创意与科学绘图工作室，基于 **TypeScript**、**React** 与 **Three.js** 构建。你可以在任意空间平面上绘制平滑的 3D 管状笔画、堆叠雕刻体素、放置几何基本体，用零 `eval` 的表达式引擎绘制显函数与参数曲面，并导出可直接用于生产的 `.obj` / 二进制 `.stl` 网格。

主要功能：

- **3D 空间画笔**：在 `XZ`、`XY`、`YZ` 或与相机对齐的平面上绘制带半球端帽的平滑笔画
- **体素雕刻**：网格吸附的体素放置与堆叠，支持拖拽连续绘制
- **3D 基本体**：立方体、球体、圆柱、圆锥、圆环、二十面体，可调比例与 PBR 表面
- **数学与参数曲面绘图**：安全的表达式解析器，支持隐式乘法与科学函数；显函数曲面与参数曲面，内置多种预设与配色
- **镜像对称**：X、Z 及四向径向/平面镜像，实时作用于画笔、体素、基本体与曲面
- **导出**：Wavefront `.OBJ`、二进制 `.STL`、高清 `.PNG` 截图与场景 `.JSON` 存档

> **在线演示：[https://xml97.github.io/forma-3d/](https://xml97.github.io/forma-3d/)**

---


## Key Capabilities

- **3D Spatial Brush**: Draw smooth Catmull-Rom 3D tube strokes with hemispherical endcaps on `XZ`, `XY`, `YZ`, or camera-aligned `View` planes with adjustable depth offset (`-4` to `+4`).
- **Voxel Sculpting**: Grid-snapped voxel placement (`0.25u`, `0.5u`, `1.0u`) with face-normal stacking, continuous drag painting, and `Alt+Click` / Erase mode.
- **3D Primitives**: Stamp `Cube`, `Sphere`, `Cylinder`, `Cone`, `Torus`, and `Icosahedron` primitives with customizable scale and PBR surface finishes (`Clay`, `Glossy`, `Metallic`, `Emissive`).
- **Safe Math & Parametric Surface Plotter**:
  - Custom recursive-descent expression parser (`src/math/expressionParser.ts`) with **zero `eval()`**, supporting implicit multiplication (`2x`, `2sin(pi/2)`), scientific functions (`sin`, `cos`, `atan2`, `hypot`, `clamp`, `exp`, `ln`), and polar variables (`r`, `theta`).
  - Explicit heightfields $z = f(x, y)$ and full 3D parametric surfaces $(X(u,v), Y(u,v), Z(u,v))$ with curated presets (*Harmonic Ripple*, *Hyperbolic Saddle*, *Parametric Torus*, *Möbius Strip*, *Spiral Conch*) and scientific colormaps (`Viridis`, `Plasma`, `Ocean`, `Sunset`, `Monochrome`).
- **Mirror Symmetry**: Real-time `X`, `Z`, and `XZ` 4-way radial/planar mirroring shared uniformly across brushes, voxels, primitives, and surface plots.
- **Real 3D & Project Export**:
  - **Wavefront `.OBJ`** with world-transformed vertices, normals, and negative-determinant winding correction for mirrored meshes.
  - **Binary `.STL`** ready for Blender and 3D printing slicers.
  - **High-resolution `.PNG`** viewport capture and versioned **`forma3d/v1` `.JSON`** scene save/import.
- **Full Undo / Redo & Outliner**: Snapshot command history (`Ctrl+Z` / `Ctrl+Y`), object visibility toggles, live mesh/triangle/vertex stats, and camera presets (`Iso`, `Top`, `Front`, `Side`).

---

## Controls & Shortcuts

| Input / Shortcut | Action |
|---|---|
| `Left Drag` | Draw stroke / Paint voxel / Place shape |
| `Right Drag` or `Space + Drag` | Orbit 3D camera |
| `Middle Drag` | Pan camera |
| `Scroll Wheel` | Zoom in / out |
| `Alt + Click` (Voxel mode) | Erase voxel cell (with active symmetry) |
| `1` / `2` / `3` / `4` | Switch between Brush / Voxel / Shapes / Math Plot |
| `O` | Toggle Orbit camera lock |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |

---

## Architecture

```text
src/
├── core/
│   ├── demoScene.ts          # Initial 3D composition (surface + symmetry ribbon + orbital core)
│   └── history.ts            # Immutable bounded undo/redo stack
├── export/
│   └── exporters.ts          # World-space Wavefront OBJ, Binary STL, JSON schema & mesh stats
├── geometry/
│   ├── materials.ts          # PBR material finish factory
│   ├── parametricSurface.ts  # Heightfield & parametric mesh builder + presets
│   ├── primitives.ts         # Geometric primitive builders
│   ├── sceneReconciler.ts    # Declarative SceneItem -> Three.js Object3D builder & disposer
│   ├── strokeBuilder.ts      # Centripetal Catmull-Rom tube & endcap builder
│   └── symmetry.ts           # Shared planar/quad mirror deduplication
├── math/
│   ├── colormaps.ts          # Viridis, Plasma, Ocean, Sunset, Monochrome LUTs
│   └── expressionParser.ts   # Recursive-descent tokenizer, AST & safe evaluator
└── components/
    ├── Viewport3D.tsx        # WebGLRenderer, 3-point lighting, raycasting & live preview
    ├── TopBar.tsx            # Tool tabs, symmetry, undo/redo, import/export
    ├── InspectorPanel.tsx    # Brush, voxel, shape & math formula controls
    ├── OutlinerPanel.tsx     # Scene object list & triangle telemetry
    └── CameraHud.tsx         # Camera presets & viewport helpers
```

---

## Local Development

```bash
npm install
npm run dev
```

### Run Tests & Build Verification

```bash
npm run typecheck
npm test
npm run build
```

---

## License

Released under the [MIT License](./LICENSE).

## 历史版本 | Version History

每次更新的旧版本都保留在提交记录里，任何人都可以查看：[查看全部历史版本](https://github.com/xml97/forma-3d/commits/main/)

Every previous version is preserved in the commit history and visible to everyone: [Browse version history](https://github.com/xml97/forma-3d/commits/main/)
