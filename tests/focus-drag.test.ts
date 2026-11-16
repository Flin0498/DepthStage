import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CinematicCameraRig } from '../src/camera/CinematicCameraRig';
import { FocusPlaneDrag } from '../src/camera/FocusPlaneDrag';

class Surface {
  events = new Map<string, Set<EventListener>>();
  captured = new Set<number>();
  addEventListener(type: string, listener: EventListener) {
    const listeners = this.events.get(type) ?? new Set();
    listeners.add(listener);
    this.events.set(type, listeners);
  }
  removeEventListener(type: string, listener: EventListener) { this.events.get(type)?.delete(listener); }
  emit(type: string, values = {}) {
    const event = {
      type, pointerId: 1, button: 0, isPrimary: true, altKey: true, clientX: 400, clientY: 300,
      preventDefault() {}, stopImmediatePropagation() {}, ...values,
    };
    for (const fn of this.events.get(type) ?? []) fn(event as unknown as Event);
  }
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
  setPointerCapture(id: number) { this.captured.add(id); }
  hasPointerCapture(id: number) { return this.captured.has(id); }
  releasePointerCapture(id: number) { this.captured.delete(id); this.emit('lostpointercapture', { pointerId: id }); }
  listenerCount() { return [...this.events.values()].reduce((n, set) => n + set.size, 0); }
}

function fixture(enabled = true) {
  const canvas = new Surface();
  const view = new Surface();
  Object.assign(canvas, { ownerDocument: { defaultView: view } });
  const camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.05, 100);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  const rig = new CinematicCameraRig(camera, new THREE.Vector3());
  const orbit = { enabled };
  const drag = new FocusPlaneDrag(canvas as unknown as HTMLCanvasElement, rig, () => orbit, () => {});
  return { canvas, view, rig, orbit, drag };
}

describe('focus-plane dragging lifecycle', () => {
  it('preserves grab distance at start, moves only focus distance and clamps it', () => {
    const { canvas, view, rig, orbit, drag } = fixture();
    const pose = rig.shotCamera.position.clone();
    canvas.emit('pointerdown');
    expect(orbit.enabled).toBe(false);
    canvas.emit('pointermove');
    expect(rig.focusDistance).toBe(5);
    canvas.emit('pointermove', { pointerId: 2, clientY: 500 });
    expect(rig.focusDistance).toBe(5);
    let blocked = false;
    canvas.emit('pointerdown', { pointerId: 2, stopImmediatePropagation() { blocked = true; } });
    expect(blocked).toBe(true);
    expect(canvas.captured.size).toBe(1);
    canvas.emit('pointermove', { clientY: 360 });
    expect(rig.focusDistance).toBeGreaterThan(5);
    view.emit('pointerup', { clientY: -100000 });
    expect(rig.focusDistance).toBeGreaterThan(rig.shotCamera.near);
    expect(rig.shotCamera.position.equals(pose)).toBe(true);
    expect(orbit.enabled).toBe(true);
    drag.dispose(); rig.dispose();
  });

  for (const ending of ['pointercancel', 'blur', 'lostpointercapture', 'dispose', 'switch']) {
    for (const enabled of [true, false]) {
      it(`restores original orbit=${enabled} after ${ending}`, () => {
        const { canvas, view, rig, orbit, drag } = fixture(enabled);
        canvas.emit('pointerdown');
        expect(canvas.captured.size).toBe(1);
        if (ending === 'pointercancel') view.emit('pointercancel');
        if (ending === 'blur') view.emit('blur');
        if (ending === 'lostpointercapture') canvas.releasePointerCapture(1);
        if (ending === 'dispose') drag.dispose();
        if (ending === 'switch') { drag.cancel(); rig.setView('shot'); }
        expect(orbit.enabled).toBe(enabled);
        expect(canvas.captured.size).toBe(0);
        drag.dispose();
        expect(canvas.listenerCount() + view.listenerCount()).toBe(0);
        rig.dispose();
      });
    }
  }

  it('does not steal ordinary object gestures or interact with hidden plane', () => {
    const { canvas, rig, orbit, drag } = fixture();
    canvas.emit('pointerdown', { altKey: false });
    expect(orbit.enabled).toBe(true);
    rig.setView('shot');
    canvas.emit('pointerdown');
    expect(canvas.captured.size).toBe(0);
    drag.dispose(); rig.dispose();
  });
});
