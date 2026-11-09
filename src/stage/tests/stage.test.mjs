import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import { createStageObject, groundObject } from '../objects.js';
import { createStageInteraction } from '../index.js';

// A small event surface, not a WebGL/browser emulator. Three.js math and controls are real.
class Surface {
  listeners = new Map();
  captured = new Set();
  attributes = new Map();
  style = { touchAction: 'pan-y' };
  tabIndex = -1;
  addEventListener(type, fn, capture = false) {
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, capture });
    this.listeners.set(type, list);
  }
  removeEventListener(type, fn, capture = false) {
    this.listeners.set(type, (this.listeners.get(type) ?? [])
      .filter((entry) => entry.fn !== fn || entry.capture !== capture));
  }
  emit(type, values = {}) {
    const event = {
      type, button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse',
      clientX: 500, clientY: 350, defaultPrevented: false, stopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
      ...values,
    };
    const entries = [...(this.listeners.get(type) ?? [])]
      .sort((a, b) => Number(b.capture) - Number(a.capture));
    for (const { fn } of entries) {
      fn(event);
      if (event.stopped) break;
    }
    return event;
  }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) {
    this.captured.delete(id);
    this.emit('lostpointercapture', { pointerId: id });
  }
  getBoundingClientRect() { return { left: 100, top: 50, width: 800, height: 600 }; }
  focus() { this.ownerDocument.activeElement = this; }
  getAttribute(key) { return this.attributes.get(key) ?? null; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  removeAttribute(key) { this.attributes.delete(key); if (key === 'tabindex') this.tabIndex = -1; }
  listenerCount() { return [...this.listeners.values()].reduce((n, list) => n + list.length, 0); }
}

function fixture(t, options = {}) {
  const canvas = new Surface();
  const view = new Surface();
  canvas.ownerDocument = { defaultView: view };
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 4 / 3, 0.1, 100);
  camera.position.set(4, 5, 7);
  camera.lookAt(0, 0.5, 0);
  camera.updateMatrixWorld(true);
  const orbit = { enabled: true };
  const stage = createStageInteraction({
    scene, camera, renderer: { domElement: canvas }, orbitControls: orbit, ...options,
  });
  t.after(() => stage.dispose());
  return { canvas, view, scene, camera, orbit, stage };
}

function screen(camera, x, y, z) {
  camera.updateMatrixWorld(true);
  const p = new Vector3(x, y, z).project(camera);
  return { clientX: 100 + (p.x + 1) * 400, clientY: 50 + (1 - p.y) * 300 };
}

function close(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`); }

test('four primitives have grounded bottoms and shadow-compatible owned materials', () => {
  for (const type of ['Box', 'Sphere', 'Cylinder', 'Capsule']) {
    const mesh = createStageObject(type);
    mesh.position.set(2, 100, -3);
    mesh.rotation.y = 0.7;
    groundObject(mesh, 2.5);
    close(new Box3().setFromObject(mesh).min.y, 2.5);
    assert.equal(mesh.material.type, 'MeshStandardMaterial');
    assert.equal(mesh.castShadow && mesh.receiveShadow, true);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  assert.throws(() => createStageObject('torus'), RangeError);
});

test('selection, empty-space clearing, ownership and Delete cleanup', (t) => {
  const { stage, scene, canvas } = fixture(t);
  const external = createStageObject('box');
  scene.add(external);
  t.after(() => { external.geometry.dispose(); external.material.dispose(); });
  const mesh = stage.addObject('Box');
  let geometryDisposed = false;
  let materialDisposed = false;
  mesh.geometry.addEventListener('dispose', () => { geometryDisposed = true; });
  mesh.material.addEventListener('dispose', () => { materialDisposed = true; });
  assert.equal(stage.selected, mesh);
  assert.equal(stage.helper.visible, true);
  stage.clearSelection();
  assert.equal(stage.helper.visible, false);
  // External objects must not be selected, even when hit by the ray.
  mesh.visible = false;
  canvas.emit('pointerdown');
  assert.equal(stage.selected, null);
  mesh.visible = true;
  stage.addObject('sphere', { x: 3 });
  canvas.emit('keydown', { key: 'Delete' });
  assert.equal(stage.objects.length, 1);
  // Select the remaining owned object by raycast.
  canvas.emit('pointerdown');
  assert.equal(stage.selected, mesh);
  canvas.emit('keydown', { key: 'Delete' });
  assert.equal(stage.selected, null);
  assert.equal(stage.objects.length, 0);
  assert.equal(geometryDisposed && materialDisposed, true);
  assert.equal(scene.children.includes(external), true);
});

test('XZ drag retains grab offset, handles final up and restores OrbitControls', (t) => {
  const { stage, canvas, camera, view, orbit } = fixture(t, { groundY: 0.25 });
  const mesh = stage.addObject('box');
  stage.clearSelection(); // No gizmo on the initial grab.
  const start = screen(camera, 0.2, 0.8, 0.2);
  const moved = { clientX: start.clientX + 80, clientY: start.clientY + 20 };
  canvas.emit('pointerdown', start);
  assert.equal(stage.selected, mesh);
  assert.equal(orbit.enabled, false);
  canvas.emit('pointermove', start);
  close(mesh.position.x, 0);
  close(mesh.position.z, 0);
  canvas.emit('pointermove', { ...moved, pointerId: 2 });
  close(mesh.position.x, 0);
  canvas.emit('pointermove', moved);
  assert.ok(Math.abs(mesh.position.x) + Math.abs(mesh.position.z) > 0.1);
  close(new Box3().setFromObject(mesh).min.y, 0.25);
  const beforeUp = mesh.position.clone();
  view.emit('pointerup', { clientX: moved.clientX + 30, clientY: moved.clientY });
  assert.ok(mesh.position.distanceTo(beforeUp) > 0.01);
  assert.equal(orbit.enabled, true);
  assert.equal(canvas.captured.size, 0);
});

for (const ending of ['pointercancel', 'lostpointercapture', 'blur', 'clear', 'remove', 'camera', 'dispose']) {
  test(`active drag safely ends on ${ending}, preserving an initially disabled orbit`, (t) => {
    const { stage, canvas, camera, view, orbit } = fixture(t);
    const mesh = stage.addObject('capsule');
    stage.clearSelection();
    orbit.enabled = false;
    canvas.emit('pointerdown', screen(camera, 0, 0.8, 0));
    assert.equal(stage.selected, mesh);
    assert.equal(canvas.captured.size, 1);
    if (ending === 'pointercancel') view.emit('pointercancel');
    if (ending === 'lostpointercapture') canvas.releasePointerCapture(1);
    if (ending === 'blur') view.emit('blur');
    if (ending === 'clear') stage.clearSelection();
    if (ending === 'remove') stage.removeSelected();
    if (ending === 'camera') stage.setCamera(camera.clone());
    if (ending === 'dispose') stage.dispose();
    assert.equal(orbit.enabled, false);
    assert.equal(canvas.captured.size, 0);
    if (ending !== 'remove' && ending !== 'dispose') close(new Box3().setFromObject(mesh).min.y, 0);
  });
}

test('camera switching updates ray picking rather than keeping the old camera', (t) => {
  const { stage, canvas, camera, view } = fixture(t);
  const mesh = stage.addObject('cylinder', { x: 2 });
  stage.clearSelection();
  const next = camera.clone();
  next.position.set(-5, 3, 4);
  next.lookAt(2, 0.5, 0);
  next.updateMatrixWorld(true);
  stage.setCamera(next);
  canvas.emit('pointerdown', screen(next, 2, 0.5, 0));
  assert.equal(stage.selected, mesh);
  view.emit('pointercancel');
  assert.throws(() => stage.setCamera(null), TypeError);
});

test('real TransformControls exposes only Y handles and rotates around Y with current camera', (t) => {
  const { stage, canvas, camera, orbit, view } = fixture(t);
  const mesh = stage.addObject('box');
  const next = camera.clone();
  next.position.set(-4, 5, 7);
  next.lookAt(0, 0.5, 0);
  next.updateMatrixWorld(true);
  stage.setCamera(next);
  // Find a visible Y picker with the actual helper geometry, outside the object's silhouette.
  stage.helper.updateMatrixWorld(true);
  const handles = [];
  stage.helper.traverse((child) => {
    let visible = true;
    for (let node = child; node; node = node.parent) visible &&= node.visible;
    if (child.isMesh && visible && ['X', 'Y', 'Z', 'E', 'XYZE'].includes(child.name)) {
      handles.push(child.name);
    }
  });
  assert.ok(handles.includes('Y'));
  assert.ok(!handles.some((name) => ['X', 'Z', 'E', 'XYZE'].includes(name)));
  let rotated = false;
  // Exercise hit arbitration and actual TransformControls pointer math, no fake rotation events.
  for (let y = 190; y <= 510 && !rotated; y += 10) {
    for (let x = 300; x <= 700 && !rotated; x += 10) {
      canvas.emit('pointerdown', { clientX: x, clientY: y });
      if (orbit.enabled === false) {
        canvas.emit('pointermove', { clientX: x + 30, clientY: y + 10 });
        rotated = Math.abs(mesh.rotation.y) > 1e-6;
        close(mesh.rotation.x, 0);
        close(mesh.rotation.z, 0);
        close(new Box3().setFromObject(mesh).min.y, 0);
        view.emit('pointercancel');
        if (!rotated) { mesh.position.set(0, 0.5, 0); }
      }
      // Blank-space clicks clear selection; restore the helper for the next candidate.
      if (!stage.selected) {
        canvas.emit('pointerdown', screen(next, 0, 0.5, 0));
        view.emit('pointercancel');
      }
    }
  }
  assert.equal(rotated, true, 'Expected to pick and rotate the real Y ring');
  assert.equal(orbit.enabled, true);
});

function assertYawPose(mesh, expected, position, groundY) {
  // Compare orientation, not raw Euler values: 270 degrees and -90 are equivalent.
  close(mesh.quaternion.angleTo(expected), 0);
  close(mesh.rotation.x, 0);
  close(mesh.rotation.z, 0);
  assert.equal(mesh.position.equals(position), true, 'Rotation must preserve position');
  close(new Box3().setFromObject(mesh).min.y, groundY);
}

for (const degrees of [89, 91, 120, 180, 270, -170, -91, -120, -180]) {
  test(`objectChange preserves actual Y heading at ${degrees} degrees`, (t) => {
    const groundY = 1.25;
    const { stage } = fixture(t, { groundY });
    const mesh = stage.addObject('capsule', { x: 2, z: -3 });
    const position = mesh.position.clone();
    const expected = new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0), degrees * Math.PI / 180,
    );
    // TransformControls writes a quaternion before dispatching objectChange.
    mesh.quaternion.copy(expected);
    stage.helper.controls.dispatchEvent({ type: 'objectChange' });
    assertYawPose(mesh, expected, position, groundY);
  });
}

for (const direction of [1, -1]) {
  test(`successive Y rotations retain direction across multiple turns (${direction})`, (t) => {
    const groundY = 0.75;
    const { stage } = fixture(t, { groundY });
    const mesh = stage.addObject('box', { x: -2, z: 3 });
    const position = mesh.position.clone();
    const step = direction * 23 * Math.PI / 180;
    const delta = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), step);
    let previousHeading = 0;
    for (let i = 1; i <= 40; i++) {
      // Each update starts from the previous corrected pose, as successive gestures do.
      mesh.quaternion.premultiply(delta).normalize();
      const expected = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), step * i);
      stage.helper.controls.dispatchEvent({ type: 'objectChange' });
      assertYawPose(mesh, expected, position, groundY);
      const forward = new Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
      const heading = Math.atan2(forward.x, forward.z);
      const actualStep = Math.atan2(
        Math.sin(heading - previousHeading), Math.cos(heading - previousHeading),
      );
      close(actualStep, step);
      previousHeading = heading;
    }
  });
}

test('dispose is idempotent and releases only stage resources and all listeners', (t) => {
  const { stage, canvas, scene, view } = fixture(t);
  stage.addObject('sphere');
  stage.dispose();
  stage.dispose();
  assert.equal(canvas.listenerCount(), 0);
  assert.equal(view.listenerCount(), 0);
  assert.equal(scene.children.length, 0);
  assert.equal(canvas.style.touchAction, 'pan-y');
  assert.equal(canvas.getAttribute('tabindex'), null);
  assert.throws(() => stage.addObject('box'), /disposed/);
});

test('capture arbitration blocks object gestures but leaves empty-space orbit gestures available', (t) => {
  const { stage, canvas, view, camera, orbit } = fixture(t);
  const mesh = stage.addObject('box');
  stage.clearSelection();
  let orbitStarts = 0;
  canvas.addEventListener('pointerdown', () => { if (orbit.enabled) orbitStarts++; });
  canvas.emit('pointerdown', screen(camera, 0, 0.5, 0));
  assert.equal(orbitStarts, 0);
  const start = mesh.position.clone();
  canvas.emit('pointerdown', { pointerId: 2, isPrimary: false });
  view.emit('pointerup', { pointerId: 2 });
  assert.equal(orbit.enabled, false);
  assert.equal(mesh.position.equals(start), true);
  view.emit('pointercancel');
  canvas.emit('pointerdown', { clientX: 105, clientY: 55 });
  assert.equal(orbitStarts, 1);
  assert.equal(stage.selected, null);
});

test('invalid inputs preserve existing objects and selection; keyboard delete is canvas-scoped', (t) => {
  const { stage, canvas, view } = fixture(t);
  const mesh = stage.addObject('box');
  assert.throws(() => stage.addObject('torus'), RangeError);
  assert.throws(() => stage.addObject('sphere', { x: NaN }), TypeError);
  assert.equal(stage.selected, mesh);
  assert.equal(stage.objects.length, 1);
  view.emit('keydown', { key: 'Delete' });
  canvas.emit('keydown', { key: 'Delete', isComposing: true });
  assert.equal(stage.selected, mesh);
  stage.clearSelection();
  assert.equal(stage.removeSelected(), false);
});
