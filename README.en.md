<div align="center">

# PrevisPass

**Export aligned depth and normals from the same camera. Check whether generation keeps blocking.**

A browser photography-studio previz built with Three.js: place blocking, light a three-point setup, export color, linear depth, camera-space normals, and key-light shadow from one camera, then feed only depth and normals to ControlNet.

[简体中文](README.md) · **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Stack-Three.js%20%2B%20Vite-000000)
![Lang](https://img.shields.io/badge/Lang-TypeScript-3178C6)
![Downstream](https://img.shields.io/badge/Downstream-ControlNet%20SD1.5-8B5E3C)

[Quick start](#quick-start) · [Workflow](#workflow) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Comparison](#comparison) · [Testing](#testing)

</div>

## About

A prompt alone often drifts left/right placement and front/back occlusion. PrevisPass puts a white-cyc studio in the browser: drag primitives on the ground, switch director and camera views, light with a three-point rig where only the key casts shadow, then export **four aligned maps from the same camera**. Depth and normals go to existing ControlNet models. Color and shadow stay as inspection passes and are not fed into those two models.

The implementation starts from [greybox-previs-studio](https://github.com/stevenke1981/greybox-previs-studio) (MIT). It does not invent a new shading model, train a diffusion network, or embed ComfyUI in the page. This repository adds ground-snapped dragging, key-only shadows, view-space linear depth, camera-space normals, a four-up preview, and a three-way downstream comparison.

## Features

| Capability | Implementation |
| --- | --- |
| Greybox staging | Box, sphere, cylinder, capsule; pick, drag on the ground, snap on release, yaw-only rotation |
| Dual cameras | Director view for lookaround; camera view for framing and export; 35 / 50 / 85 mm |
| Three-point lighting | Key / Fill / Rim; only the key casts shadow; panel and in-scene bulbs for position, intensity, color temperature |
| Four passes | Same-camera color, linear depth (near white, far black), camera-space normals, white-shader key shadow |
| Four-up preview | Side-by-side 640×360 at the bottom of the page; the agreed 1024×1024 size comes from the export panel |
| Downstream comparison | Three runs, same prompt and seed: prompt only, depth only, depth plus normals; score placement and occlusion only |

> The four-up “Download PNG” buttons are preview resolution. Do not send them to ControlNet. One-click multi-shot export writes beauty / depth / normal / edge and omits shadow. The comparison uses 1024×1024 depth and normal maps from the export panel.

## Tech stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| UI and scene | TypeScript, Three.js 0.186, Vite | Studio, interaction, lights, dual cameras |
| Pass export | Offscreen WebGL, custom depth/normal materials | Linear depth, camera-space normals, white-shader shadow |
| Preview | HTML / CSS four-up | Side-by-side pass display |
| Build and tests | Vite, Vitest, TypeScript | Dev server, unit tests, typecheck |
| Downstream (out of repo) | ComfyUI, SD 1.5, ControlNet Depth / NormalBAE | Three-way generation; binaries and weights stay out of Git |

## Quick start

### 1. Install prerequisites

**Node.js 20.19+** is required (verified on v22). No C compiler. ComfyUI does not belong in this repository.

### 2. Clone and install

```bash
git clone https://github.com/Flin0498/PrevisPass.git
cd PrevisPass
npm install
```

### 3. Start the studio

```bash
npm run dev
```

Open **http://localhost:5173/** . Switch director/camera at the top. In the **Export** panel, choose **1:1**, then export 1024×1024 depth and normal maps.

Build and typecheck:

```bash
npm run build    # tsc --noEmit + vite build
npm test
```

Do not commit `node_modules/`, `dist/`, or generated images under `experiments/out/`.

## Workflow

| Step | Action | Result |
| --- | --- | --- |
| 1. Place blocking | Toolbar “Add” for capsules or primitives; Move (W) and drag on the ground | Snaps to the floor; the orbit camera does not follow |
| 2. Set the camera | Switch director → camera view; pick 35 / 50 / 85 mm | Export always uses the camera view |
| 3. Light the key | Right-hand three-point panel or in-scene bulbs | Only the key casts shadow |
| 4. Align passes | “Refresh four-pass preview” at the bottom | Four 640×360 same-camera images |
| 5. Export comparison maps | Export → 1:1 → Depth / Normal | 1024×1024 `depth.png` / `normal.png` |
| 6. Three generations | Out-of-repo ComfyUI: none / depth / depth+normal | Record left-right and occlusion only |

Downstream steps: [`experiments/README.md`](experiments/README.md).

## Architecture

```mermaid
flowchart LR
    UI[Browser studio] --> Studio[Scene and interaction]
    Studio --> Cam[Director / camera]
    Studio --> Lights[Key Fill Rim]
    Cam --> Export[Same-camera four passes]
    Export --> Preview[Four-up 640×360]
    Export --> PNG["depth.png / normal.png 1024"]
    PNG --> ComfyUI[ComfyUI out of repo]
    ComfyUI --> G1[Prompt only]
    ComfyUI --> G2[Depth only]
    ComfyUI --> G3[Depth plus normals]
```

- **Interaction:** pick, ground drag, snap, Y-axis rotation; orbit controls are disabled while dragging.
- **Cameras:** director lookaround is separate from camera-view export; the focus plane marks distance only, with no bokeh.
- **Passes:** depth is view-space linear; normals are camera-space; shadow is white Lambert with the key light only.
- **Downstream:** ControlNet reads depth and normals only; color and shadow are not conditions.

What changed relative to upstream: [`docs/改动记录/PATCHES.md`](docs/改动记录/PATCHES.md). Export fields: [`docs/导出约定.md`](docs/导出约定.md).

## Comparison

Run three groups outside the repository in ComfyUI (same prompt and seed, SD 1.5). Generated images stay in local `experiments/out/` and are not committed. One recorded comparison:

| Group | Condition | Left-right / occlusion |
| --- | --- | --- |
| 1 | Prompt only | Fail: does not match the set |
| 2 | Linear depth | Mostly kept |
| 3 | Depth + normals | Kept |

Record failures (extra figures on walls, capsules read as drapes, mannequin faces). Do not retune the prompt until the picture “looks right.” Steps and the locked prompt: [`experiments/README.md`](experiments/README.md).

Keep ComfyUI, the SD 1.5 checkpoint, and ControlNet weights outside the repository.

## Testing

```bash
npm test                 # Vitest
npm run verify:member-b  # requires npm run dev; dual-camera and focal-length browser check
npm run verify:history   # undo / redo fidelity
```

Judge results from the output of the current commit.

## Repository layout

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.ts`, `src/studio.ts` | Page entry, studio, interaction |
| `src/camera/` | Dual cameras, focal length, focus plane |
| `src/exporters.ts` | Stills / sequences / video and each pass |
| `src/preview/` | Three-point panel and four-up preview |
| `src/passes/` | Pass roles and multi-shot export |
| `docs/` | Baseline, export contract, patch notes |
| `experiments/` | Downstream steps and written records; `out/` is ignored |
| `tests/`, `scripts/` | Unit tests and browser verification scripts |

## License

Distributed under the [MIT License](LICENSE). The upstream greybox-previs-studio license text is kept in [`docs/上游/`](docs/上游/). The repository `LICENSE` file is authoritative for copyright and license terms.
