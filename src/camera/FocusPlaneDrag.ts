import * as THREE from 'three';
import type { CinematicCameraRig } from './CinematicCameraRig';

interface OrbitState { enabled: boolean }

/** Alt + left drag on the visible plane changes distance along the shot camera's axis. */
export class FocusPlaneDrag {
  private gesture?: { id: number; y: number; distance: number; unitsPerPixel: number; orbit: OrbitState; enabled: boolean };
  private ray = new THREE.Raycaster();
  private view: Window;

  constructor(
    private canvas: HTMLCanvasElement,
    private rig: CinematicCameraRig,
    private getOrbit: () => OrbitState,
    private changed: () => void,
  ) {
    this.view = canvas.ownerDocument.defaultView!;
    canvas.addEventListener('pointerdown', this.down, true);
    canvas.addEventListener('pointermove', this.move, true);
    canvas.addEventListener('lostpointercapture', this.end);
    this.view.addEventListener('pointerup', this.end, true);
    this.view.addEventListener('pointercancel', this.end, true);
    this.view.addEventListener('blur', this.cancel);
  }

  private down = (event: PointerEvent): void => {
    if (this.gesture) {
      event.stopImmediatePropagation();
      return;
    }
    if (!event.altKey || event.button !== 0 || event.isPrimary === false
      || this.rig.view !== 'director' || !this.rig.helper.visible) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.rig.updateHelpers();
    this.rig.activeCamera.updateWorldMatrix(true, false);
    this.ray.setFromCamera(new THREE.Vector2(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1,
    ), this.rig.activeCamera);
    if (!this.ray.intersectObject(this.rig.focusPlane, false).length) return;
    const orbit = this.getOrbit();
    this.gesture = {
      id: event.pointerId, y: event.clientY, distance: this.rig.focusDistance,
      unitsPerPixel: 2 * this.rig.focusDistance * Math.tan(THREE.MathUtils.degToRad(this.rig.activeCamera.fov) / 2) / rect.height,
      orbit, enabled: orbit.enabled,
    };
    orbit.enabled = false;
    this.canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private move = (event: PointerEvent): void => {
    const gesture = this.gesture;
    if (!gesture || event.pointerId !== gesture.id) return;
    this.rig.setFocusDistance(gesture.distance + (event.clientY - gesture.y) * gesture.unitsPerPixel);
    this.changed();
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private end = (event: PointerEvent): void => {
    if (event.pointerId !== this.gesture?.id) return;
    if (event.type === 'pointerup') this.move(event);
    this.cancel();
  };

  cancel = (): void => {
    const gesture = this.gesture;
    if (!gesture) return;
    this.gesture = undefined;
    gesture.orbit.enabled = gesture.enabled;
    if (this.canvas.hasPointerCapture(gesture.id)) this.canvas.releasePointerCapture(gesture.id);
  };

  dispose(): void {
    this.cancel();
    this.canvas.removeEventListener('pointerdown', this.down, true);
    this.canvas.removeEventListener('pointermove', this.move, true);
    this.canvas.removeEventListener('lostpointercapture', this.end);
    this.view.removeEventListener('pointerup', this.end, true);
    this.view.removeEventListener('pointercancel', this.end, true);
    this.view.removeEventListener('blur', this.cancel);
  }
}
