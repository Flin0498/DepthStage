<div align="center">

# DepthStage

**Export pixel-aligned depth, normal, and key-light shadow passes from a locked camera to constrain multi-shot image generation.**

A browser-based 3D white-cyc staging studio built with Three.js (developed under the working name PrevisPass): block layouts with grounded constraints, decouple director and shot cameras, light a three-point rig, export aligned passes from one locked camera, and evaluate 1:1 depth and normal maps in an external ControlNet workflow.

[简体中文](README.md) · **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Stack-Three.js%20%2B%20Vite-000000)
![Lang](https://img.shields.io/badge/Lang-TypeScript-3178C6)
![Downstream](https://img.shields.io/badge/Downstream-ControlNet%20SD1.5-8B5E3C)

[Quick start](#quick-start) · [Workflow](#workflow) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Comparison](#comparison) · [Testing](#testing)

</div>

## About

Text-only diffusion models often drift in left-right placement, foreground-background occlusion, and camera perspective across shots. DepthStage provides an installation-free browser studio: grounded object manipulation with five-point downward surface snapping, independent director and shot cameras, three-point lighting with key-only shadow isolation, multi-shot sequence management, and **pixel-aligned pass export from a locked shot camera**. Linear depth and camera-space normals feed an external ControlNet pipeline; beauty and isolated shadow remain inspection passes only.

Built incrementally on the MIT-licensed [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio), DepthStage introduces no new shading equations, trains no diffusion models, and keeps ComfyUI and model weights outside the repository. Added modules cover NormalBAE R-channel calibration with MSAA disabled on export, grounded interaction and 25-slot undo/redo history, dual-camera 35/50/85 mm framing with view-invariant export, multi-shot batch export, key-light shadow isolation with a four-pass preview, and locked-parameter cross-shot evaluation.

## Features

| Capability | Implementation |
| --- | --- |
| Grounded staging | Boxes, spheres, cylinders, capsules, and mannequins; pure XZ translation, five-point downward raycast snapping on Y, yaw-only rotation, orbit lock during drags, 25-slot history (24 undo steps) |
| Dual-camera optics | Independent director and shot cameras; 35 / 50 / 85 mm presets (\(h_{\text{sensor}} = 20.25\,\text{mm}\)); Alt-draggable focus reference plane; byte-for-byte view-invariant export |
| Multi-shot export | Named `shots[]` manager (add, switch, rename, delete) changing only camera pose; selective or batch export to PNG stills, ZIP archives, or WebM/MP4 video |
| Three-point lighting & shadow isolation | Key, Fill, and Rim spotlights with panel and in-scene gizmo controls for position, intensity, and colour temperature; white Lambert key-only shadow pass |
| Four-pass preview | Synchronised 640×360 bottom strip showing beauty, linear depth, camera-space normal, and key-light shadow; 1024×1024 exports use the export panel |
| Cross-shot evaluation | Locked prompt and seed 12345 across baseline, second, and third (high-corner) cameras: prompt only, depth only, and chained depth + normal with logged failures |

> The four-pass preview download buttons write 640×360 inspection frames; do not send them to ControlNet. Multi-shot batch export writes `beauty / depth / normal / edge` (omitting `shadow`). Downstream comparisons use 1:1 (1024×1024) depth and normal exports from the export panel.

## Tech stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| UI and scene | TypeScript, Three.js 0.186, Vite | White-cyc studio, grounded interaction, lights, dual cameras, multi-shot |
| Pass export | Offscreen WebGL (MSAA off), custom depth/normal/shadow materials | Beauty, linear depth, NormalBAE normals, white-Lambert shadow, edge |
| Preview | HTML / CSS four-up strip | Side-by-side same-camera inspection |
| Build and tests | Vite, Vitest, Playwright, ESLint | Dev server, 80 unit tests, browser regression checks |
| Downstream (out of repo) | ComfyUI, SD 1.5, ControlNet Depth / NormalBAE | Locked cross-shot comparisons; binaries and weights stay out of Git |

## Quick start

### 1. Prerequisites

**Node.js 20.19+** (verified on v22). No C compiler required. Keep ComfyUI outside this repository.

### 2. Clone and install

```bash
git clone https://github.com/Flin0498/DepthStage.git
cd DepthStage
npm install
```

### 3. Start the studio

```bash
npm run dev
```

Open **http://localhost:5173/** . Switch between Director View and Shot View at the top. In the **Export** panel, choose **1:1** to export 1024×1024 depth and normal PNGs.

Build, lint, and test:

```bash
npm run build    # tsc --noEmit + vite build
npm run lint
npm test         # 80 Vitest unit tests
```

Do not commit `node_modules/`, `dist/`, or generated images under `experiments/out/`.

## Workflow

| Step | Action | Result |
| --- | --- | --- |
| 1. Stage blocking | Add mannequins, capsules, or primitives; Move (W) / Rotate (E) | XZ stays level, Y clamps via 5-point probe, orbit pauses while dragging |
| 2. Set cameras | Toggle Director / Shot View, choose 35 / 50 / 85 mm, save to `shots[]` | Export always renders from the locked shot camera regardless of editor view |
| 3. Light the key | Adjust Key / Fill / Rim via panel or in-scene light markers | Only Key casts shadows; Fill and Rim never appear in the shadow pass |
| 4. Inspect passes | Click “Refresh four-pass preview” at the bottom | Four 640×360 aligned passes (beauty, depth, normal, shadow) |
| 5. Export maps | Export → 1:1 → Depth / Normal | 1024×1024 `depth.png` and `normal.png` |
| 6. Evaluate | External ComfyUI with locked prompt and seed 12345 | Compare layout, occlusion, and perspective across shots |

Downstream steps: [`experiments/README.md`](experiments/README.md).

## Architecture

```mermaid
flowchart LR
    UI[Browser studio] --> Studio[Studio controller]
    Studio --> Cam[Dual cameras / shots[]]
    Studio --> Lights[Key Fill Rim]
    Cam --> Export[Same-camera offscreen export]
    Export --> Preview[Four-pass preview 640×360]
    Export --> PNG["depth.png / normal.png 1024×1024"]
    PNG --> ComfyUI[ComfyUI out of repo]
    ComfyUI --> G1[Prompt only]
    ComfyUI --> G2[Depth only]
    ComfyUI --> G3[Depth + NormalBAE]
```

- **Interaction and history:** raycast picking, XZ-level gliding, Y-axis five-point downward stop, yaw-only rotation; 25-slot undo/redo preserving seated `Hips` offsets and active cameras.
- **Cameras and multi-shot:** director lookaround decoupled from locked shot export; focus plane marks distance without bokeh; switching saved shots updates only the export camera.
- **Passes:** view-space linear depth (near white, far black), camera-space normals calibrated to NormalBAE (flipped R channel, neutral blue background), white-Lambert key-only shadow.
- **Downstream:** ControlNet consumes depth and normal only; beauty, shadow, and batch edge remain inspection/auxiliary outputs.

Version history: [`docs/改动记录/CHANGELOG.md`](docs/改动记录/CHANGELOG.md). Export contract: [`docs/规范/导出约定.md`](docs/规范/导出约定.md).

## Comparison

Three shots were evaluated outside the repository in ComfyUI (SD 1.5, ControlNet Depth + NormalBAE, seed `12345`, identical locked prompt). Generated images stay in local `experiments/out/` and are ignored by Git:

| Shot | Depth only | Depth + Normal | Logged failures |
| --- | --- | --- | --- |
| Baseline | Coarse layout kept; extra wall faces; rear capsule turns to cloth | Counter, stairs, capsules, and occlusion order preserved | Mannequin-like central face; small lower-left artefact; three figures retained |
| Shot 2 | Cylindrical capsules flatten into panels; extra wall figure | Table, counter, column, stairs, capsules, and seated posture recovered | Mannequin-like faces; three figures retained |
| Shot 3 (high corner) | Right staircase vanishes; rear capsule becomes dark mirror; seated figure stands | Stairs, both capsules, and seated posture restored | Right figure stands on tabletop; three figures kept despite prompt specifying two |

Failures are logged verbatim without retuning prompts; see [`experiments/F5-lock.md`](experiments/F5-lock.md). Keep ComfyUI, SD 1.5 checkpoints, and ControlNet weights outside the repository.

## Testing

```bash
npm test                 # 80 Vitest unit tests
npm run verify:member-b  # requires npm run dev; dual-camera & focal browser checks
npm run verify:history   # undo/redo & seated-pose fidelity regression
```

Full script index: [`scripts/README.md`](scripts/README.md).

## Repository layout

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.ts`, `src/studio.ts` | Page entry, studio scene, grounded interaction, pass rendering |
| `src/camera/` | Dual cameras, 35/50/85 mm presets, draggable focus plane |
| `src/exporters.ts`, `src/passes/` | Still/ZIP/video export and multi-shot manager `shots[]` |
| `src/preview/` | Three-point lighting panel and 640×360 four-pass preview |
| `docs/` | Specs, architecture figures, changelog, acceptance logs, and upstream MIT docs ([`docs/README.md`](docs/README.md)) |
| `experiments/` | Locked evaluation protocol and three-shot records (`out/` ignored) |
| `tests/`, `scripts/` | Vitest unit tests and browser verification scripts ([`scripts/README.md`](scripts/README.md)) |

## License

Distributed under the [MIT License](LICENSE). The upstream `greybox-previs-studio` license and documentation are preserved under [`docs/上游/`](docs/上游/). The repository `LICENSE` file is authoritative for copyright and license terms.
