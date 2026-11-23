import * as THREE from 'three';

export type CameraView = 'director' | 'shot';
export const FOCAL_LENGTHS = [35, 50, 85] as const;
export const SENSOR_HEIGHT_MM = 20.25; // 36mm full-frame width cropped to 16:9.


/** Minimal camera prop: dark translucent body plus a lens barrel pointing down -Z. */
function makeCameraBody(): THREE.Group {
  const group = new THREE.Group();
  group.name = '__shotCameraBody';
  const material = new THREE.MeshBasicMaterial({
    color: 0x3a3f46, transparent: true, opacity: 0.55, depthWrite: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.3), material);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.22, 18), material);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.26;
  group.add(body, lens);
  return group;
}

export function focalLengthToVerticalFov(focalLength: number): number {
  if (!Number.isFinite(focalLength) || focalLength <= 0) throw new RangeError('Invalid focal length');
  return THREE.MathUtils.radToDeg(2 * Math.atan(SENSOR_HEIGHT_MM / (2 * focalLength)));
}

/** The existing project camera remains the shot/export camera; director movement is independent. */
export class CinematicCameraRig {
  readonly directorCamera: THREE.PerspectiveCamera;
  readonly shotViewCamera: THREE.PerspectiveCamera;
  readonly focusPlane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** Frustum wireframe of the export camera, shown only while directing. */
  readonly shotHelper: THREE.CameraHelper;
  /** Proxy camera so the wireframe stops at a readable depth instead of the export far plane (300 m). */
  private readonly helperCamera: THREE.PerspectiveCamera;
  /** Small translucent camera body sitting at the frustum apex. */
  readonly shotBody: THREE.Group;
  readonly helper: THREE.Group;
  view: CameraView = 'director';
  focusVisible = true;
  focusDistance = 5;
  private viewportAspect = 16 / 9;
  private frameAspect = 16 / 9;

  constructor(readonly shotCamera: THREE.PerspectiveCamera, target: THREE.Vector3) {
    this.directorCamera = shotCamera.clone();
    this.shotViewCamera = shotCamera.clone();
    this.helper = new THREE.Group();
    this.helper.name = '__cameraHelpers';
    this.focusPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      color: 0x59cfff, transparent: true, opacity: 0.18,
      side: THREE.DoubleSide, depthWrite: false,
    }));
    this.focusPlane.name = '__focusPlane';
    this.focusPlane.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(this.focusPlane.geometry), new THREE.LineBasicMaterial({ color: 0x59cfff }),
    ));
    this.helper.add(this.focusPlane);
    this.helperCamera = new THREE.PerspectiveCamera(shotCamera.fov, shotCamera.aspect, 0.15, 2.2);
    this.shotHelper = new THREE.CameraHelper(this.helperCamera);
    this.shotHelper.name = '__shotCameraHelper';
    this.shotBody = makeCameraBody();
    this.setFocalLength(50);
    this.setFocusDistance(shotCamera.position.distanceTo(target));
  }

  get activeCamera(): THREE.PerspectiveCamera {
    return this.view === 'director' ? this.directorCamera : this.shotViewCamera;
  }

  setViewport(viewportAspect: number, frameAspect = 16 / 9): void {
    if (![viewportAspect, frameAspect].every((n) => Number.isFinite(n) && n > 0)) {
      throw new RangeError('Invalid viewport/frame aspect');
    }
    this.viewportAspect = viewportAspect;
    this.frameAspect = frameAspect;
    this.directorCamera.aspect = viewportAspect;
    this.directorCamera.updateProjectionMatrix();
    this.updateHelpers();
  }

  get focalLength(): number {
    return SENSOR_HEIGHT_MM / (2 * Math.tan(THREE.MathUtils.degToRad(this.shotCamera.fov) / 2));
  }

  setView(view: CameraView): void {
    if (view !== 'director' && view !== 'shot') throw new RangeError('Invalid camera view');
    this.view = view;
    this.updateHelpers();
  }

  setFocalLength(mm: number): void {
    if (!(FOCAL_LENGTHS as readonly number[]).includes(mm)) throw new RangeError('Use 35, 50 or 85 mm');
    this.shotCamera.fov = focalLengthToVerticalFov(mm);
    this.shotCamera.updateProjectionMatrix();
    this.updateHelpers();
  }

  setFocusDistance(distance: number): void {
    if (!Number.isFinite(distance)) throw new RangeError('Invalid focus distance');
    this.focusDistance = THREE.MathUtils.clamp(distance, this.shotCamera.near * 1.01, this.shotCamera.far * 0.95);
    this.updateHelpers();
  }

  updateHelpers(): void {
    // Keep a separate preview projection so gizmo picking matches a letterboxed film gate.
    // Never change the source shot FOV when resizing or displaying a narrow viewport.
    this.shotViewCamera.copy(this.shotCamera);
    this.shotViewCamera.aspect = this.viewportAspect;
    if (this.viewportAspect < this.frameAspect) {
      this.shotViewCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(
        Math.tan(THREE.MathUtils.degToRad(this.shotCamera.fov) / 2) * this.frameAspect / this.viewportAspect,
      ));
    }
    this.shotViewCamera.updateProjectionMatrix();
    this.shotCamera.updateWorldMatrix(true, false);
    const direction = this.shotCamera.getWorldDirection(new THREE.Vector3());
    this.focusPlane.position.copy(this.shotCamera.getWorldPosition(new THREE.Vector3()))
      .addScaledVector(direction, this.focusDistance);
    this.focusPlane.quaternion.copy(this.shotCamera.getWorldQuaternion(new THREE.Quaternion()));
    const height = 2 * this.focusDistance * Math.tan(THREE.MathUtils.degToRad(this.shotCamera.fov) / 2);
    this.focusPlane.scale.set(height * this.frameAspect, height, 1);
    // In shot view the plane would cover the image; it is an editor helper only.
    this.helper.visible = this.focusVisible && this.view === 'director';
    this.helper.updateMatrixWorld(true);
    // The export camera body is only meaningful while directing. Mirror the shot camera
    // into a short-far proxy so the wireframe stays inside the set.
    this.helperCamera.position.copy(this.shotCamera.position);
    this.helperCamera.quaternion.copy(this.shotCamera.quaternion);
    this.helperCamera.fov = this.shotCamera.fov;
    this.helperCamera.aspect = this.shotCamera.aspect;
    this.helperCamera.updateProjectionMatrix();
    this.helperCamera.updateMatrixWorld(true);
    this.shotHelper.visible = this.view === 'director';
    this.shotHelper.update();
    this.shotBody.position.copy(this.shotCamera.position);
    this.shotBody.quaternion.copy(this.shotCamera.quaternion);
    this.shotBody.visible = this.view === 'director';
  }

  /** Clone only the shot camera, independent of editor view and viewport aspect. */
  exportCamera(aspect: number): THREE.PerspectiveCamera {
    if (!Number.isFinite(aspect) || aspect <= 0) throw new RangeError('Invalid export aspect');
    const camera = this.shotCamera.clone();
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    return camera;
  }

  dispose(): void {
    this.shotBody.removeFromParent();
    this.shotBody.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    this.shotHelper.removeFromParent();
    this.shotHelper.geometry.dispose();
    (this.shotHelper.material as THREE.Material).dispose();
    this.helper.removeFromParent();
    this.helper.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
  }
}
