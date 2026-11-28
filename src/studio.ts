import { CinematicCameraRig, type CameraView } from './camera/CinematicCameraRig';
import { FocusPlaneDrag } from './camera/FocusPlaneDrag';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { EdgeOutlinePass } from './edgePass';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Timeline } from './timeline';
import { DEFAULT_SETTINGS, type ObjectType, type ProjectData, type ProjectSettings, type SceneObjectData } from './project';
import { AIM_CHILD, HANDLE_BONES, POSES, type PoseName, type PoseSpec } from './poses';
import { twoBoneIK, type V3 } from './ik';
import { MultiShotManager } from './passes/multiShot'; //member C

export interface Entry {
  id: string;
  type: ObjectType;
  name: string;
  root: THREE.Object3D;
  mixer?: THREE.AnimationMixer;
  clips?: THREE.AnimationClip[];
  clip?: string | null;
  clipSpeed: number;
  bones?: Map<string, THREE.Bone>;
  rest?: Map<string, THREE.Quaternion>;
  restHips?: THREE.Vector3;
}

export type Selection = { entry: Entry; bone?: string } | null;

const CLAY = new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.88, metalness: 0 });
const CLAY_FIG = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.8, metalness: 0 });
const CLAY_JOINT = new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.75, metalness: 0 });

export const shortBone = (name: string) => name.replace(/^mixamorig[:_]?/, '');

let idCounter = 0;
const newId = (type: string) => `${type}${Date.now().toString(36).slice(-4)}${(idCounter++).toString(36)}`;

function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
}

function boxAt(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), CLAY);
  m.position.set(x, y + h / 2, z);
  return m;
}

export function buildPrimitive(type: ObjectType): THREE.Object3D {
  const g = new THREE.Group();
  switch (type) {
    case 'box':
      g.add(boxAt(1, 1, 1));
      break;
    case 'cylinder': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 40), CLAY);
      m.position.y = 0.5;
      g.add(m);
      break;
    }
    case 'sphere': {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 24), CLAY);
      m.position.y = 0.5;
      g.add(m);
      break;
    }
    case 'cone': {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 40), CLAY);
      m.position.y = 0.5;
      g.add(m);
      break;
    }
    case 'capsule': {
      // Background extra / stand-in: 1.76 m tall, feet on the ground.
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.2, 8, 24), CLAY);
      m.position.y = 0.88;
      g.add(m);
      break;
    }
    case 'plane':
      g.add(boxAt(4, 0.02, 4));
      break;
    case 'wall':
      g.add(boxAt(4, 2.6, 0.15));
      break;
    case 'stairs':
      for (let i = 0; i < 6; i++) g.add(boxAt(1.4, 0.18 * (i + 1), 0.3, 0, 0, -i * 0.3));
      break;
    case 'table':
      g.add(boxAt(1.4, 0.05, 0.8, 0, 0.72, 0));
      for (const [x, z] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]]) g.add(boxAt(0.06, 0.72, 0.06, x, 0, z));
      break;
    case 'chair':
      g.add(boxAt(0.48, 0.05, 0.48, 0, 0.44, 0));
      g.add(boxAt(0.48, 0.5, 0.05, 0, 0.49, -0.215));
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(boxAt(0.04, 0.44, 0.04, x, 0, z));
      break;
    default:
      g.add(boxAt(1, 1, 1));
  }
  return shadowed(g);
}

/** Depth shader that supports skinned meshes: near = white, far = black (ControlNet convention). */
function makeDepthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uNear: { value: 1 }, uFar: { value: 20 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying float vViewZ;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vViewZ = -mvPosition.z;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNear; uniform float uFar; varying float vViewZ;
      void main() {
        float d = 1.0 - clamp((vViewZ - uNear) / (uFar - uNear), 0.0, 1.0);
        gl_FragColor = vec4(vec3(d), 1.0);
      }`,
  });
}

/**
 * Camera-space normal pass encoded for ControlNet's NormalBAE (ScanNet protocol:
 * blue = front, red = left, green = top). three's MeshNormalMaterial writes
 * red = +x (right), which is mirrored for BAE, so the R channel is flipped here.
 * Everything else (skinning, morph targets, clipping) still comes from the stock
 * material, so skinned mannequins keep working.
 */
function makeNormalMaterial(): THREE.MeshNormalMaterial {
  const m = new THREE.MeshNormalMaterial();
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );',
      'vec3 n = normalize( normal ); gl_FragColor = vec4( 0.5 - 0.5 * n.x, 0.5 + 0.5 * n.y, 0.5 + 0.5 * n.z, 1.0 );',
    );
  };
  m.customProgramCacheKey = () => 'bae-normal';
  return m;
}

export class Studio {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 300);
  readonly cameraRig: CinematicCameraRig;
  private shotOrbit: OrbitControls;
  private directorOrbit: OrbitControls;
  private focusDrag: FocusPlaneDrag;
  get orbit(): OrbitControls { return this.cameraRig.view === 'director' ? this.directorOrbit : this.shotOrbit; }
  get activeCamera(): THREE.PerspectiveCamera { return this.cameraRig.activeCamera; }
  readonly gizmo: TransformControls;
  readonly timeline = new Timeline();
  /** Fired once when a gizmo drag finishes, after the final transform is applied. */
  onGizmoDrop: () => void = () => {};
  readonly entries = new Map<string, Entry>();
  settings: ProjectSettings = { ...DEFAULT_SETTINGS };
  selection: Selection = null;
  poseMode = false;
  time = 0;
  playing = false;
  /** aspect ratio of the "film gate" used for exports and the viewport overlay */
  aspect = 16 / 9;
  onChange: () => void = () => {};
  onSelect: (s: Selection) => void = () => {};
  onTime: (t: number) => void = () => {};

  /** Member C: multi-shot sequence manager */
  readonly multiShot: MultiShotManager;

  private grid: THREE.GridHelper;
  private ground: THREE.Mesh;
  private sun: THREE.SpotLight;
  readonly studioLights: THREE.SpotLight[] = [];
  private shadowMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private composer: EffectComposer;
  private outline: EdgeOutlinePass;
  private gtao: GTAOPass;
  private template?: THREE.Group;
  private templateClips: THREE.AnimationClip[] = [];
  private handles = new THREE.Group();
  private ray = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private exportRenderer?: THREE.WebGLRenderer;
  private exportComposer?: { composer: EffectComposer; outline: EdgeOutlinePass; w: number; h: number };
  private depthMat = makeDepthMaterial();
  private normalMat = makeNormalMaterial();

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(this.settings.background);
    const positions = [[5, 9, 6], [-6, 5, 4], [2, 7, -6]];
    for (let i = 0; i < 3; i++) {
      const light = new THREE.SpotLight(0xffffff, [180, 70, 120][i], 0, Math.PI / 4, 0.5, 2);
      light.userData.temperature = 6500;
      light.name = ['Key', 'Fill', 'Rim'][i];
      light.position.fromArray(positions[i]);
      light.target.position.set(0, 1, 0);
      light.castShadow = i === 0;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.bias = -0.0005;
      this.studioLights.push(light);
      this.scene.add(light, light.target);
    }
    this.sun = this.studioLights[0];

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.ground.name = '__ground';
    this.scene.add(this.ground);
    this.grid = new THREE.GridHelper(40, 40, 0x8c9096, 0xa9adb3);
    (this.grid.material as THREE.Material).transparent = true;
    (this.grid.material as THREE.Material).opacity = 0.55;
    this.grid.position.y = 0.001;
    this.scene.add(this.grid);
    this.handles.name = '__handles';
    this.scene.add(this.handles);

    this.camera.position.set(4, 2.2, 7);
    this.shotOrbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.shotOrbit.target.set(0, 1, 0);
    this.shotOrbit.enableDamping = true;
    this.shotOrbit.update();
    this.cameraRig = new CinematicCameraRig(this.camera, this.shotOrbit.target);
    this.directorOrbit = new OrbitControls(this.cameraRig.directorCamera, this.renderer.domElement);
    // Opening angle: high oblique from the front, framing the whole set with the export
    // camera and its frustum inside the lower part of the picture.
    this.cameraRig.directorCamera.position.set(-1.0, 5.4, 12.2);
    this.directorOrbit.target.set(0.3, 0.5, 1.0);
    this.directorOrbit.enableDamping = true;
    this.directorOrbit.update();
    this.cameraRig.updateHelpers();
    this.shotOrbit.enabled = false;
    this.scene.add(this.cameraRig.helper);
    this.scene.add(this.cameraRig.shotHelper);
    this.scene.add(this.cameraRig.shotBody);
    this.focusDrag = new FocusPlaneDrag(this.renderer.domElement, this.cameraRig, () => this.orbit, () => this.onChange());

    this.gizmo = new TransformControls(this.activeCamera, this.renderer.domElement);
    this.gizmo.setSize(0.8);
    this.gizmo.addEventListener('dragging-changed', (e) => {
      const dragging = (e as unknown as { value: boolean }).value;
      this.orbit.enabled = !dragging;
      if (dragging) this.captureDragBounds();
      else this.dragBounds = null;
      if (!dragging) {
        this.onChange();
        this.onGizmoDrop();
      }
    });
    this.gizmo.addEventListener('objectChange', () => {
      const target = this.gizmo.object;
      if (target && !this.selection?.bone && this.gizmo.mode === 'translate' && this.gizmo.dragging) {
        const axis = this.gizmo.axis ?? '';
        // X/Z (and the XZ plane) are pure horizontal: never touch Y, so edges of stairs
        // and counters cannot make the prop flicker between levels.
        // Any drag that includes Y stops the prop on the surface it runs into.
        if (axis.includes('Y')) this.clampToSupport(target);
      }
      this.onChange();
    });
    this.applyGizmoAxes();
    this.scene.add(this.gizmo.getHelper());

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.activeCamera));
    this.gtao = new GTAOPass(this.scene, this.activeCamera, 16, 16);
    this.gtao.enabled = this.settings.ao;
    this.composer.addPass(this.gtao);
    this.outline = this.makeOutline(this.activeCamera);
    this.outline.thickness = Math.min(2, window.devicePixelRatio);
    this.composer.addPass(this.outline);
    this.composer.addPass(new OutputPass());

    this.bindPicking();
    this.bindFocusPicking();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());

    // Member C
    this.multiShot = new MultiShotManager(this);
  }

  /** Director observation pose is session state: undo must not move it. */
  getDirectorView(): { position: THREE.Vector3; target: THREE.Vector3 } {
    return {
      position: this.cameraRig.directorCamera.position.clone(),
      target: this.directorOrbit.target.clone(),
    };
  }

  /** Live export camera pose; history restore must not move the user's current view. */
  getShotView(): { position: THREE.Vector3; quaternion: THREE.Quaternion; target: THREE.Vector3 } {
    return {
      position: this.camera.position.clone(),
      quaternion: this.camera.quaternion.clone(),
      target: this.shotOrbit.target.clone(),
    };
  }

  setShotView(view: { position: THREE.Vector3; quaternion: THREE.Quaternion; target: THREE.Vector3 }): void {
    this.camera.position.copy(view.position);
    this.camera.quaternion.copy(view.quaternion);
    this.shotOrbit.target.copy(view.target);
    this.shotOrbit.update();
    this.cameraRig.updateHelpers();
  }

  setDirectorView(view: { position: THREE.Vector3; target: THREE.Vector3 }): void {
    this.cameraRig.directorCamera.position.copy(view.position);
    this.directorOrbit.target.copy(view.target);
    this.directorOrbit.update();
    this.cameraRig.updateHelpers();
  }

  setCameraView(view: CameraView): void {
    this.focusDrag.cancel();
    // End a transform before replacing its camera.
    this.gizmo.pointerUp(new PointerEvent('pointerup', { button: 0 }));
    this.cameraRig.setView(view);
    this.shotOrbit.enabled = view === 'shot';
    this.directorOrbit.enabled = view === 'director';
    const camera = this.activeCamera;
    this.gizmo.camera = camera;
    (this.composer.passes[0] as RenderPass).camera = camera;
    this.gtao.camera = camera;
    this.outline.camera = camera;
    this.onChange();
  }

  setFocalLength(mm: number): void {
    // A lens choice supersedes old animated FOV keys, keeping the chosen focal length stable.
    this.timeline.tracks.delete('camera.fov');
    this.cameraRig.setFocalLength(mm);
    this.onChange();
  }

  setFocusDistance(distance: number): void {
    this.cameraRig.setFocusDistance(distance);
    this.onChange();
  }

  // ---------- Member C: multi-shot ----------
  addShot(name?: string) { return this.multiShot.add(name); }
  updateActiveShot() { this.multiShot.updateActive(); }
  removeShot(id: string) { this.multiShot.remove(id); }
  renameShot(id: string, name: string) { this.multiShot.rename(id, name); }
  switchToShot(id: string, updatePrevious = true) { this.multiShot.switchTo(id, updatePrevious); }
  getShots() { return this.multiShot.getAll(); }
  getActiveShotId() { return this.multiShot.getActiveId(); }

  // ---------- Member C: allow external access to shot orbit target ----------
  /** Get the export camera's orbit target. */
  getShotTarget(): THREE.Vector3 {
    return this.shotOrbit.target;
  }

  /** Set the export camera's orbit target. */
  setShotTarget(t: THREE.Vector3 | number[]): void {
    if (Array.isArray(t)) this.shotOrbit.target.fromArray(t);
    else this.shotOrbit.target.copy(t);
  }
  // -----------------------------------------------------------------------

  /** Editor gizmo: translate is locked to the floor plane, rotate to the vertical axis. */
  setGizmoMode(mode: 'translate' | 'rotate' | 'scale'): void {
    this.gizmo.setMode(mode);
    this.applyGizmoAxes();
    this.onChange();
  }

  /**
   * Drop-stop for Y drags: sample the foot (centre + four bottom corners) and find the
   * highest surface under the prop that was already below it before this frame. If the
   * prop has sunk into that surface, push it back up so it rests exactly on top.
   * Pulling up is never limited.
   */
  private clampToSupport(obj: THREE.Object3D): void {
    const box = this.boundsOf(obj);
    if (box.isEmpty()) return;
    const previousBottom = this.dragBottom;
    const roots = [...this.entries.values()].map((e) => e.root).filter((r) => r !== obj && r.visible);
    let support = 0;
    if (roots.length) {
      const from = previousBottom + 0.6;
      const limit = previousBottom + 0.02;
      const samples: Array<[number, number]> = [
        [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2],
        [box.min.x, box.min.z], [box.min.x, box.max.z],
        [box.max.x, box.min.z], [box.max.x, box.max.z],
      ];
      for (const [x, z] of samples) {
        this.ray.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
        this.ray.far = from + 100;
        for (const hit of this.ray.intersectObjects(roots, true)) {
          // Hits arrive top-down; accept the first face that was not above the prop.
          if (hit.point.y > limit) continue;
          if (hit.point.y > support) support = hit.point.y;
          break;
        }
      }
    }
    if (box.min.y < support - 1e-4) {
      obj.position.y += support - box.min.y;
      this.dragBottom = support;
    } else {
      this.dragBottom = box.min.y;
    }
  }

  /** World AABB captured when the drag starts; reused instead of re-walking skinned meshes. */
  private dragBounds: THREE.Box3 | null = null;
  private dragStart = new THREE.Vector3();
  /** Lowest point of the prop at the previous frame; Y-drag stop uses it as the ceiling. */
  private dragBottom = 0;

  private captureDragBounds(): void {
    const target = this.gizmo.object;
    if (!target) { this.dragBounds = null; return; }
    target.updateMatrixWorld(true);
    this.dragBounds = new THREE.Box3().setFromObject(target);
    this.dragStart.copy(target.position);
    this.dragBottom = this.dragBounds.min.y;
  }

  /** Cached during a drag: only the offset changes, so no per-frame mesh traversal. */
  private boundsOf(object: THREE.Object3D): THREE.Box3 {
    object.updateMatrixWorld(true);
    if (this.dragBounds && object === this.gizmo.object) {
      return this.dragBounds.clone().translate(object.position.clone().sub(this.dragStart));
    }
    return new THREE.Box3().setFromObject(object);
  }

  private applyGizmoAxes(): void {
    const bone = this.selection?.bone;
    const rotate = this.gizmo.mode === 'rotate';
    this.gizmo.showX = !!bone || !rotate;
    this.gizmo.showZ = !!bone || !rotate;
    this.gizmo.showY = true;
    const screenHandle = this.gizmo as unknown as { showE?: boolean };
    if (typeof screenHandle.showE === 'boolean') screenHandle.showE = false;
  }

  /**
   * Right-click focus: raycast the scene under the cursor and move the focus plane to
   * that surface, measured along the export camera's axis. Works from either view.
   */
  focusAtScreen(clientX: number, clientY: number): boolean {
    const el = this.renderer.domElement;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    this.cameraRig.updateHelpers();
    const cam = this.activeCamera;
    cam.updateWorldMatrix(true, false);
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
    this.ray.setFromCamera(ndc, cam);
    const roots = [...this.entries.values()].map((e) => e.root).filter((o) => o.visible);
    if (!roots.length) return false;
    const hit = this.ray.intersectObjects(roots, true)[0];
    if (!hit) return false;
    const shot = this.camera;
    const forward = shot.getWorldDirection(new THREE.Vector3());
    const offset = hit.point.clone().sub(shot.getWorldPosition(new THREE.Vector3()));
    const axial = Math.abs(offset.dot(forward));
    const distance = axial > 1e-3 ? axial : offset.length();
    this.cameraRig.setFocusDistance(distance);
    this.onChange();
    return true;
  }

  private bindFocusPicking(): void {
    const el = this.renderer.domElement;
    let down: { x: number; y: number } | null = null;
    let dragged = false;
    let lastDownAt = 0;
    let lastAt = 0;
    const tryFocus = (ev: { clientX: number; clientY: number }): void => {
      const now = performance.now();
      if (now - lastAt < 250) return;
      lastAt = now;
      this.focusAtScreen(ev.clientX, ev.clientY);
    };
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 2) return;
      down = { x: ev.clientX, y: ev.clientY };
      dragged = false;
      lastDownAt = performance.now();
    });
    el.addEventListener('pointermove', (ev) => {
      if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 4) dragged = true;
    });
    el.addEventListener('pointerup', (ev) => {
      if (ev.button !== 2 || !down || dragged) return;
      tryFocus(ev);
    });
    // The browser menu must never appear over the viewport. A contextmenu that arrives
    // while the right button is held (macOS) is skipped here and handled on pointerup;
    // the branch below covers trackpads that only emit contextmenu (two-finger tap).
    el.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (dragged) return;
      if (performance.now() - lastDownAt < 150) return;
      tryFocus(ev);
    });
  }

  private makeOutline(cam: THREE.Camera): EdgeOutlinePass {
    return new EdgeOutlinePass(this.scene, cam, () => [this.grid, this.gizmo.getHelper(), this.handles, this.cameraRig.helper, this.cameraRig.shotHelper, this.cameraRig.shotBody]);
  }

  async loadMannequin(url: string): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(url);
    this.template = gltf.scene;
    this.templateClips = gltf.animations;
  }

  clipNames(): string[] {
    return this.templateClips.map((c) => c.name);
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.cameraRig.setViewport(w / h, this.aspect);
  }

  // ------------------------------------------------------------------ objects
  addObject(type: ObjectType, data?: Partial<SceneObjectData>): Entry {
    let root: THREE.Object3D;
    const entry: Entry = { id: data?.id ?? newId(type), type, name: data?.name ?? type, root: null as unknown as THREE.Object3D, clipSpeed: data?.clipSpeed ?? 1 };
    if (type === 'mannequin') {
      if (!this.template) throw new Error('mannequin model not loaded');
      root = skeletonClone(this.template);
      root.traverse((c) => {
        const m = c as THREE.SkinnedMesh;
        if (m.isMesh) {
          m.material = /joint/i.test(m.name) ? CLAY_JOINT : CLAY_FIG;
          m.castShadow = true;
          m.receiveShadow = true;
          m.frustumCulled = false;
        }
      });
      entry.bones = new Map();
      entry.rest = new Map();
      root.traverse((c) => {
        if ((c as THREE.Bone).isBone) {
          const s = shortBone(c.name);
          entry.bones!.set(s, c as THREE.Bone);
          entry.rest!.set(s, c.quaternion.clone());
        }
      });
      entry.restHips = entry.bones.get('Hips')?.position.clone();
      entry.mixer = new THREE.AnimationMixer(root);
      entry.clips = this.templateClips;
      entry.clip = data?.clip ?? null;
    } else {
      root = buildPrimitive(type);
    }
    entry.root = root;
    root.name = entry.name;
    root.userData.entryId = entry.id;
    if (data?.position) root.position.fromArray(data.position);
    if (data?.quaternion) root.quaternion.fromArray(data.quaternion);
    if (data?.scale) root.scale.fromArray(data.scale);
    this.scene.add(root);
    this.entries.set(entry.id, entry);
    if (entry.bones && data?.pose) {
      for (const [b, q] of Object.entries(data.pose)) entry.bones.get(b)?.quaternion.fromArray(q);
    }
    // The Hips offset carries the crouch/sit drop; without it a seated mannequin stands up
    // every time a snapshot is restored.
    if (entry.bones && data?.hips) entry.bones.get('Hips')?.position.fromArray(data.hips);
    if (entry.clip) this.setClip(entry, entry.clip);
    this.refreshOutline();
    this.onChange();
    return entry;
  }

  removeEntry(id: string): void {
    const e = this.entries.get(id);
    if (!e) return;
    if (this.selection?.entry === e) this.select(null);
    e.mixer?.stopAllAction();
    this.scene.remove(e.root);
    this.entries.delete(id);
    for (const tid of [...this.timeline.tracks.keys()]) if (tid.startsWith(`obj:${id}.`) || tid.startsWith(`bone:${id}:`)) this.timeline.tracks.delete(tid);
    this.refreshOutline();
    this.onChange();
  }

  duplicate(id: string): Entry | undefined {
    const e = this.entries.get(id);
    if (!e) return;
    const d = this.entryData(e);
    return this.addObject(e.type, { ...d, id: undefined, name: `${e.name} copy`, position: [d.position[0] + 1, d.position[1], d.position[2]] });
  }

  clearScene(): void {
    for (const id of [...this.entries.keys()]) this.removeEntry(id);
    this.timeline.clear();
  }

  setClip(e: Entry, clip: string | null): void {
    if (!e.mixer) return;
    e.mixer.stopAllAction();
    e.clip = clip;
    if (clip) {
      const c = e.clips?.find((x) => x.name === clip);
      if (c) {
        const a = e.mixer.clipAction(c);
        a.play();
      }
    } else if (e.rest) {
      for (const [b, q] of e.rest) e.bones!.get(b)!.quaternion.copy(q);
      if (e.restHips) e.bones!.get('Hips')!.position.copy(e.restHips);
    }
    this.applyTime(this.time);
  }

  applyPose(e: Entry, name: PoseName): void {
    this.applyPoseSpec(e, POSES[name]);
  }

  /** Reset every bone (and the hips offset) of a mannequin to its bind pose. */
  resetPose(e: Entry): void {
    if (!e.bones || !e.rest) return;
    if (e.clip) this.setClip(e, null);
    for (const [b, q] of e.rest) e.bones.get(b)!.quaternion.copy(q);
    if (e.restHips) e.bones.get('Hips')!.position.copy(e.restHips);
    e.root.updateMatrixWorld(true);
  }

  applyPoseSpec(e: Entry, spec: PoseSpec): void {
    if (!e.bones || !e.rest) return;
    this.resetPose(e);
    for (const [boneName, dir] of spec.aims) this.aimBone(e, boneName, dir);
    if (spec.hipsDrop) this.dropHips(e, spec.hipsDrop);
    this.onChange();
  }

  /** Rotate `bone` so that the direction bone -> child points along `dir` (figure space, +Z forward, +X = figure's left). */
  aimBone(e: Entry, boneName: string, dir: number[], childName = AIM_CHILD[boneName]): void {
    const bone = e.bones?.get(boneName);
    const child = e.bones?.get(childName);
    if (!bone || !child || !bone.parent) return;
    const rootQ = e.root.getWorldQuaternion(new THREE.Quaternion());
    this.aimBoneWorld(bone, child, new THREE.Vector3(dir[0], dir[1], dir[2]).normalize().applyQuaternion(rootQ));
  }

  private aimBoneWorld(bone: THREE.Bone, child: THREE.Object3D, want: THREE.Vector3): void {
    bone.updateMatrixWorld(true);
    const bw = bone.getWorldPosition(new THREE.Vector3());
    const cur = child.getWorldPosition(new THREE.Vector3()).sub(bw);
    if (cur.lengthSq() < 1e-12) return;
    const delta = new THREE.Quaternion().setFromUnitVectors(cur.normalize(), want.clone().normalize());
    const bwq = bone.getWorldQuaternion(new THREE.Quaternion());
    const pwq = bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    bone.quaternion.copy(pwq.multiply(delta.multiply(bwq)));
    bone.updateMatrixWorld(true);
  }

  /** Lower (or raise, negative) the hips by `m` metres in world space. */
  dropHips(e: Entry, m: number): void {
    const hips = e.bones?.get('Hips');
    if (!hips?.parent) return;
    const w = hips.getWorldPosition(new THREE.Vector3());
    w.y -= m;
    hips.position.copy(hips.parent.worldToLocal(w));
    hips.updateMatrixWorld(true);
  }

  /**
   * Two-bone IK: place the `end` joint (e.g. LeftFoot) at `target` (world) by rotating `upper` and `lower`,
   * bending toward `pole` (world direction, e.g. knee forward). Returns the reached end position.
   */
  solveLimb(e: Entry, upper: string, lower: string, end: string, target: number[], pole: number[]): number[] | undefined {
    const u = e.bones?.get(upper), l = e.bones?.get(lower), en = e.bones?.get(end);
    if (!u || !l || !en) return;
    e.root.updateMatrixWorld(true);
    const pu = u.getWorldPosition(new THREE.Vector3());
    const pl = l.getWorldPosition(new THREE.Vector3());
    const pe = en.getWorldPosition(new THREE.Vector3());
    const r = twoBoneIK(pu.toArray() as V3, target as V3, pu.distanceTo(pl), pl.distanceTo(pe), pole as V3);
    this.aimBoneWorld(u, l, new THREE.Vector3(...r.mid).sub(pu));
    this.aimBoneWorld(l, en, new THREE.Vector3(...r.end).sub(new THREE.Vector3(...r.mid)));
    return en.getWorldPosition(new THREE.Vector3()).toArray();
  }

  /** Set a bone's WORLD orientation relative to the figure root (used to keep feet flat on the floor). */
  setBoneRootRelative(e: Entry, boneName: string, rel: THREE.Quaternion): void {
    const b = e.bones?.get(boneName);
    if (!b?.parent) return;
    const world = e.root.getWorldQuaternion(new THREE.Quaternion()).multiply(rel);
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    b.updateMatrixWorld(true);
  }

  /** A bone's bind-pose world orientation relative to the figure root. */
  restRootRelative(e: Entry, boneName: string): THREE.Quaternion {
    const keep = new Map<string, THREE.Quaternion>();
    const hipsPos = e.bones!.get('Hips')!.position.clone();
    for (const [n, b] of e.bones!) keep.set(n, b.quaternion.clone());
    this.resetPose(e);
    const q = e.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(e.bones!.get(boneName)!.getWorldQuaternion(new THREE.Quaternion()));
    for (const [n, b] of e.bones!) b.quaternion.copy(keep.get(n)!);
    e.bones!.get('Hips')!.position.copy(hipsPos);
    e.root.updateMatrixWorld(true);
    return q;
  }

  // ---------------------------------------------------------------- selection
  select(sel: Selection): void {
    this.selection = sel;
    this.gizmo.detach();
    if (sel) {
      const target = sel.bone ? sel.entry.bones?.get(sel.bone) : sel.entry.root;
      if (target) this.gizmo.attach(target);
      if (sel.bone) this.gizmo.setMode('rotate');
      this.gizmo.setSpace(sel.bone ? 'local' : 'world');
      this.applyGizmoAxes();
    }
    this.rebuildHandles();
    this.onSelect(sel);
  }

  setPoseMode(on: boolean): void {
    this.poseMode = on;
    const sel = this.selection;
    if (sel && !on && sel.bone) this.select({ entry: sel.entry });
    else this.rebuildHandles();
  }

  private rebuildHandles(): void {
    this.handles.clear();
    const e = this.selection?.entry;
    if (!this.poseMode || !e?.bones) return;
    const geo = new THREE.SphereGeometry(0.035, 12, 8);
    for (const b of HANDLE_BONES) {
      if (!e.bones.has(b)) continue;
      const active = this.selection?.bone === b;
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: active ? 0xff5a1f : 0x1f8fff, depthTest: false, transparent: true, opacity: 0.9 }));
      m.renderOrder = 999;
      m.userData.bone = b;
      this.handles.add(m);
    }
  }

  private updateHandles(): void {
    const e = this.selection?.entry;
    if (!e?.bones) return;
    for (const h of this.handles.children) e.bones.get(h.userData.bone)?.getWorldPosition(h.position);
  }

  private bindPicking(): void {
    const el = this.renderer.domElement;
    let down: { x: number; y: number } | null = null;
    el.addEventListener('pointerdown', (ev) => (down = { x: ev.clientX, y: ev.clientY }));
    el.addEventListener('pointerup', (ev) => {
      if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 4 || this.gizmo.dragging) return;
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      this.withDisplayFov(() => this.ray.setFromCamera(ndc, this.activeCamera));
      if (this.handles.children.length) {
        const h = this.ray.intersectObjects(this.handles.children, false)[0];
        if (h && this.selection) return this.select({ entry: this.selection.entry, bone: h.object.userData.bone });
      }
      const roots = [...this.entries.values()].map((e) => e.root);
      const hit = this.ray.intersectObjects(roots, true)[0];
      if (!hit) return this.select(null);
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.entryId) o = o.parent;
      const entry = o ? this.entries.get(o.userData.entryId) : undefined;
      this.select(entry ? { entry } : null);
    });
  }

  // ----------------------------------------------------------------- settings
  applySettings(s: Partial<ProjectSettings>): void {
    this.settings = { ...this.settings, ...s };
    (this.scene.background as THREE.Color).set(this.settings.background);
    this.grid.visible = this.settings.grid;
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.sun.castShadow = this.settings.shadows;
    this.outline.enabled = this.settings.outline;
    this.gtao.enabled = this.settings.ao;
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.needsUpdate = true;
    });
  }

  private refreshOutline(): void {
    /* edge pass works on the whole frame; nothing to track */
  }

  // ----------------------------------------------------------------- timeline
  /** Record keys for an entry (transform, or a single bone when `bone` is given) at the current time. */
  keyEntry(e: Entry, bone?: string, ease: import('./timeline').Easing = 'easeInOut'): void {
    const t = this.time;
    if (bone && e.bones?.get(bone)) {
      this.timeline.key(`bone:${e.id}:${bone}`, 'quat', t, e.bones.get(bone)!.quaternion.toArray(), ease);
    } else {
      this.timeline.key(`obj:${e.id}.position`, 'vec', t, e.root.position.toArray(), ease);
      this.timeline.key(`obj:${e.id}.quaternion`, 'quat', t, e.root.quaternion.toArray(), ease);
      this.timeline.key(`obj:${e.id}.scale`, 'vec', t, e.root.scale.toArray(), ease);
    }
    this.onChange();
  }

  /** Key every posed bone of a mannequin (all bones that differ from rest or already have tracks). */
  keyPose(e: Entry, ease: import('./timeline').Easing = 'easeInOut'): void {
    if (!e.bones || !e.rest) return;
    for (const [b, bone] of e.bones) {
      const rest = e.rest.get(b)!;
      if (bone.quaternion.angleTo(rest) > 1e-3 || this.timeline.tracks.has(`bone:${e.id}:${b}`)) {
        this.timeline.key(`bone:${e.id}:${b}`, 'quat', this.time, bone.quaternion.toArray(), ease);
      }
    }
    const hips = e.bones.get('Hips');
    if (hips) this.timeline.key(`bone:${e.id}:Hips.position`, 'vec', this.time, hips.position.toArray(), ease);
    this.onChange();
  }

  keyCamera(ease: import('./timeline').Easing = 'easeInOut'): void {
    const t = this.time;
    this.timeline.key('camera.position', 'vec', t, this.camera.position.toArray(), ease);
    this.timeline.key('camera.target', 'vec', t, this.shotOrbit.target.toArray(), ease);
    this.timeline.key('camera.fov', 'vec', t, [this.camera.fov], ease);
    this.onChange();
  }

  /** Evaluate the whole scene deterministically at time t (used by playback AND exporters). */
  applyTime(t: number): void {
    this.time = t;
    for (const e of this.entries.values()) {
      if (e.mixer && e.clip) e.mixer.setTime(t * e.clipSpeed);
    }
    const vals = this.timeline.evaluate(t);
    for (const [id, v] of vals) {
      if (id.startsWith('obj:')) {
        const [eid, prop] = id.slice(4).split('.');
        const e = this.entries.get(eid);
        if (!e) continue;
        if (prop === 'position') e.root.position.fromArray(v);
        else if (prop === 'quaternion') e.root.quaternion.fromArray(v);
        else if (prop === 'scale') e.root.scale.fromArray(v);
      } else if (id.startsWith('bone:')) {
        const [, eid, rest] = id.split(':');
        const e = this.entries.get(eid);
        if (!e?.bones || e.clip) continue;
        if (rest.endsWith('.position')) e.bones.get(rest.slice(0, -9))?.position.fromArray(v);
        else e.bones.get(rest)?.quaternion.fromArray(v);
      }
    }
    const cp = vals.get('camera.position');
    const ct = vals.get('camera.target');
    const cf = vals.get('camera.fov');
    if (cp) this.camera.position.fromArray(cp);
    if (ct) this.shotOrbit.target.fromArray(ct);
    if (cf) this.camera.fov = cf[0];
    if (cp || ct || cf) {
      this.camera.lookAt(this.shotOrbit.target);
      this.camera.updateProjectionMatrix();
    }
    this.scene.updateMatrixWorld(true);
    this.onTime(t);
  }

  play(on: boolean): void {
    this.playing = on;
    this.clock.getDelta();
  }

  private tick(): void {
    const dt = this.clock.getDelta();
    if (this.playing) {
      let t = this.time + dt;
      if (t > this.timeline.duration) t = 0;
      this.applyTime(t);
    } else {
      if (this.orbit.enabled) this.orbit.update();
    }
    this.cameraRig.updateHelpers();
    this.updateHandles();
    this.withDisplayFov(() => this.composer.render());
  }

  /** Compatibility wrapper: the rig owns a preview projection matching the film gate. */
  withDisplayFov<T>(fn: () => T): T {
    this.cameraRig.updateHelpers();
    return fn();
  }

  // ------------------------------------------------------------------ export
  private getExportRenderer(w: number, h: number): THREE.WebGLRenderer {
    if (!this.exportRenderer) {
      // No MSAA: depth/normal are data, and antialiasing blends object edges into
// half-value pixels that read as phantom geometry to ControlNet.
      this.exportRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
      this.exportRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    const r = this.exportRenderer;
    r.shadowMap.enabled = this.settings.shadows;
    const cur = r.getSize(new THREE.Vector2());
    if (r.getPixelRatio() !== 1) r.setPixelRatio(1);
    if (cur.x !== w || cur.y !== h) r.setSize(w, h, false);
    return r;
  }

  /**
   * Render one frame at w x h into the export canvas and return it.
   * pass: "beauty" | "depth" | "normal". The canvas is reused, read it before the next call.
   */
  renderExport(w: number, h: number, pass: 'beauty' | 'depth' | 'normal' | 'shadow' = 'beauty', transparent = false): HTMLCanvasElement {
    const r = this.getExportRenderer(w, h);
    const cam = this.cameraRig.exportCamera(w / h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const hidden: THREE.Object3D[] = [this.gizmo.getHelper(), this.handles, this.cameraRig.helper, this.cameraRig.shotHelper, this.cameraRig.shotBody];
    const lightingHelpers = this.scene.getObjectByName('__lightingHelpers');
    if (lightingHelpers) hidden.push(lightingHelpers);
    hidden.push(this.grid);
    if (transparent) hidden.push(this.ground);
    const vis = hidden.map((o) => o.visible);
    hidden.forEach((o) => (o.visible = false));
    const bg = this.scene.background;
    const override = this.scene.overrideMaterial;
    const lightStates: [THREE.Light, boolean][] = [];
    const shadowEnabled = r.shadowMap.enabled;
    const keyShadow = this.sun.castShadow;
    try {
      if (pass === 'shadow') {
        this.scene.traverse((object) => {
          if (object instanceof THREE.Light) {
            lightStates.push([object, object.visible]);
            object.visible = object === this.sun;
          }
        });
        this.scene.background = new THREE.Color(0xffffff);
        this.scene.overrideMaterial = this.shadowMaterial;
        this.sun.castShadow = true;
        r.shadowMap.enabled = true;
        r.shadowMap.needsUpdate = true;
        r.setClearColor(0xffffff, 1);
        r.render(this.scene, cam);
      } else if (pass === 'beauty') {
        this.scene.background = transparent ? null : bg;
        r.setClearColor(0x000000, transparent ? 0 : 1);
        if (this.settings.outline && !transparent) {
          if (!this.exportComposer || this.exportComposer.w !== w || this.exportComposer.h !== h) {
            const composer = new EffectComposer(r);
            composer.setPixelRatio(1);
            composer.setSize(w, h);
            const rp = new RenderPass(this.scene, cam);
            composer.addPass(rp);
            const outline = this.makeOutline(cam);
            composer.addPass(outline);
            composer.setSize(w, h);
            composer.addPass(new OutputPass());
            this.exportComposer = { composer, outline, w, h };
          }
          const { composer, outline } = this.exportComposer;
          (composer.passes[0] as RenderPass).camera = cam;
          outline.camera = cam;
          outline.thickness = Math.max(1, h / 560);
          composer.render();
        } else {
          r.render(this.scene, cam);
        }
      } else {
        // Background: black = "infinitely far" for depth; flat mid-blue for normals,
        // because black decodes to a bogus (-1,-1,-1) normal and injects fake geometry.
        this.scene.background = new THREE.Color(pass === 'depth' ? 0x000000 : 0x8080ff);
        if (pass === 'depth') {
          const { near, far } = this.depthRange(cam);
          this.depthMat.uniforms.uNear.value = near;
          this.depthMat.uniforms.uFar.value = far;
          this.scene.overrideMaterial = this.depthMat;
        } else {
          this.scene.overrideMaterial = this.normalMat;
        }
        r.setClearColor(pass === 'depth' ? 0x000000 : 0x8080ff, 1);
        const shadows = r.shadowMap.enabled;
        r.shadowMap.enabled = false;
        r.render(this.scene, cam);
        r.shadowMap.enabled = shadows;
      }
    } finally {
      this.scene.overrideMaterial = override;
      lightStates.forEach(([light, visible]) => { light.visible = visible; });
      r.shadowMap.enabled = shadowEnabled;
      this.sun.castShadow = keyShadow;
      this.scene.background = bg;
      hidden.forEach((o, i) => (o.visible = vis[i]));
    }
    return r.domElement;
  }

  /** near/far for the depth pass: tight around the scene objects as seen from the camera. */
  private depthRange(cam: THREE.PerspectiveCamera): { near: number; far: number } {
    const box = new THREE.Box3();
    for (const e of this.entries.values()) box.expandByObject(e.root);
    if (box.isEmpty()) return { near: 0.5, far: 20 };
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const d = sphere.center.distanceTo(cam.position);
    return { near: Math.max(0.05, d - sphere.radius * 1.2), far: d + sphere.radius * 1.6 };
  }

  // ---------------------------------------------------------------- project IO
  entryData(e: Entry): SceneObjectData {
    const d: SceneObjectData = {
      id: e.id,
      type: e.type,
      name: e.name,
      position: e.root.position.toArray(),
      quaternion: e.root.quaternion.toArray(),
      scale: e.root.scale.toArray(),
    };
    if (e.bones && e.rest) {
      d.clip = e.clip ?? null;
      d.clipSpeed = e.clipSpeed;
      if (!e.clip) {
        d.pose = {};
        for (const [b, bone] of e.bones) if (bone.quaternion.angleTo(e.rest.get(b)!) > 1e-4) d.pose[b] = bone.quaternion.toArray();
        const hips = e.bones.get('Hips');
        if (hips) d.hips = hips.position.toArray();
      }
    }
    return d;
  }

  toProject(name = 'untitled'): ProjectData {
    const ms = this.multiShot.toJSON();   // member C 新增：先取出多镜头数据
    return {
      lighting: this.studioLights.map(light => ({ temperature: light.userData.temperature, position: light.position.toArray(), intensity: light.intensity, color: light.color.toArray() })),
      format: 'greybox-previs-studio',
      version: 1,
      name,
      objects: [...this.entries.values()].map((e) => this.entryData(e)),
      camera: { position: this.camera.position.toArray(), target: this.shotOrbit.target.toArray(), fov: this.camera.fov },
      shots: ms.shots.length ? ms.shots : undefined,          // member C 新增
      activeShotId: ms.activeShotId ?? undefined,             // member C 新增
      timeline: this.timeline.toJSON(),
      settings: { ...this.settings },
    };
  }

  loadProject(p: ProjectData): void {
    this.select(null);
    this.studioLights.forEach((light, i) => {
      const data = p.lighting?.[i];
      light.position.fromArray(data?.position ?? [[5,9,6],[-6,5,4],[2,7,-6]][i]);
      light.userData.temperature = data?.temperature ?? 6500;
      light.intensity = data?.intensity ?? [180,70,120][i];
      light.color.fromArray(data?.color ?? [1,1,1]);
    });
    this.clearScene();
    for (const o of p.objects) this.addObject(o.type, o);
    this.camera.position.fromArray(p.camera.position);
    this.shotOrbit.target.fromArray(p.camera.target);
    this.camera.fov = p.camera.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.shotOrbit.target);
    this.cameraRig.updateHelpers();

    // Member C: restore multi-shot sequence
    this.multiShot.fromJSON(p.shots, p.activeShotId);

    const tl = Timeline_fromJSON(p.timeline);
    this.timeline.tracks = tl.tracks;
    this.timeline.duration = tl.duration;
    this.timeline.fps = tl.fps;
    this.applySettings(p.settings);
    this.applyTime(0);
    this.onChange();
  }
}

function Timeline_fromJSON(j: ProjectData['timeline']): Timeline {
  return Timeline.fromJSON(j);
}
