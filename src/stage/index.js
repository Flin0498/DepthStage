import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { createStageObject, disposeStageObject, groundObject } from './objects.js';

/**
 * No renderer/camera/light is created here. The host owns rendering and camera switching.
 * Assumes a full-canvas viewport and an identity-transformed scene (world Y is up).
 */
export function createStageInteraction({
  scene, camera, renderer, orbitControls, groundY = 0, onChange = () => {},
}) {
  const canvas = renderer?.domElement;
  if (!scene?.isScene || !camera?.isCamera || !canvas?.ownerDocument
      || !orbitControls || typeof orbitControls.enabled !== 'boolean') {
    throw new TypeError('Expected scene, camera, renderer.domElement and orbitControls.');
  }
  if (!Number.isFinite(groundY)) throw new TypeError('groundY must be finite.');
  const view = canvas.ownerDocument.defaultView;
  const previousTouchAction = canvas.style.touchAction;
  const previousTabIndex = canvas.getAttribute('tabindex');
  const controls = new TransformControls(camera, canvas);
  // Route pointer input ourselves so rotation and ground dragging share one owner.
  // These public pointer methods are verified against Three.js 0.187.0 source.
  controls.disconnect();
  controls.setMode('rotate');
  controls.setSpace('world');
  controls.showX = false;
  controls.showY = true;
  controls.showZ = false;
  controls.showE = false;
  controls.showXYZE = false;
  const helper = controls.getHelper();
  helper.name = 'stage-rotation-helper';
  scene.add(helper);
  canvas.style.touchAction = 'none';
  if (canvas.tabIndex < 0) canvas.tabIndex = 0;

  const objects = new Set();
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const plane = new Plane(new Vector3(0, 1, 0), -groundY);
  const point = new Vector3();
  const offset = new Vector3();
  let selected = null;
  let gesture = null;
  let disposed = false;

  function assertAlive() {
    if (disposed) throw new Error('Stage interaction has been disposed.');
  }

  function changed() { onChange({ selected, objects: [...objects] }); }

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    scene.updateMatrixWorld(true);
    camera.updateWorldMatrix(true, false);
    // Also refresh helper transforms before a hover/pick, including just after setCamera().
    helper.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    return true;
  }

  function controlPointer(button) { return { x: pointer.x, y: pointer.y, button }; }

  function beginGesture(kind, event) {
    gesture = { kind, pointerId: event.pointerId, orbitEnabled: orbitControls.enabled };
    orbitControls.enabled = false;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
  }

  function finishGesture() {
    if (!gesture) return;
    const finished = gesture;
    gesture = null; // releasePointerCapture can synchronously trigger lostpointercapture.
    controls.pointerUp({ button: 0 });
    if (selected) groundObject(selected, groundY);
    orbitControls.enabled = finished.orbitEnabled;
    if (canvas.hasPointerCapture(finished.pointerId)) {
      canvas.releasePointerCapture(finished.pointerId);
    }
    changed();
  }

  function select(object) {
    selected = object;
    if (object) controls.attach(object);
    else controls.detach();
    changed();
  }

  function onPointerDown(event) {
    if (gesture) {
      // Ignore additional pointers and keep OrbitControls out of an owned gesture.
      event.stopImmediatePropagation();
      return;
    }
    if (event.button !== 0 || event.isPrimary === false || !updatePointer(event)) return;
    if (selected) {
      controls.pointerHover(controlPointer(0));
      if (controls.axis === 'Y') {
        beginGesture('rotate', event);
        controls.pointerDown(controlPointer(0));
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    // Pick only meshes owned by stage: never lights, floor or another member's helpers.
    const hit = raycaster.intersectObjects([...objects], false)
      .find(({ object }) => object.visible);
    if (!hit) {
      select(null);
      return; // Empty-space gestures remain available to OrbitControls.
    }
    select(hit.object);
    if (raycaster.ray.intersectPlane(plane, point)) {
      offset.copy(selected.position).sub(point);
      beginGesture('translate', event);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function onPointerMove(event) {
    if (gesture && event.pointerId !== gesture.pointerId) return;
    if (!updatePointer(event)) return;
    if (!gesture) {
      controls.pointerHover(controlPointer(-1));
      return;
    }
    if (gesture.kind === 'translate') {
      // Offset is measured on the ground, not on the object's front face: no initial jump.
      if (raycaster.ray.intersectPlane(plane, point)) {
        selected.position.x = point.x + offset.x;
        selected.position.z = point.z + offset.z;
        groundObject(selected, groundY);
        changed();
      }
    } else {
      controls.pointerMove(controlPointer(-1));
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function onPointerEnd(event) {
    if (event.pointerId !== gesture?.pointerId) return;
    // Apply the final coordinates too (a pointerup can arrive without a final move).
    if (event.type === 'pointerup' && event.button === 0) onPointerMove(event);
    else if (event.type === 'pointerup') return;
    finishGesture();
  }

  function onObjectChange() {
    if (!selected) return;
    // Extract heading from the quaternion's rotated +Z direction. XYZ Euler.y
    // folds past +/-90 degrees, so clearing its X/Z components changes the pose.
    const q = selected.quaternion;
    const yaw = Math.atan2(
      2 * (q.x * q.z + q.w * q.y),
      1 - 2 * (q.x * q.x + q.y * q.y),
    );
    selected.rotation.set(0, yaw, 0);
    groundObject(selected, groundY);
    changed();
  }

  function onKeyDown(event) {
    if (event.key !== 'Delete' || event.isComposing || !selected) return;
    event.preventDefault();
    removeSelected();
  }

  function clearSelection() {
    assertAlive();
    finishGesture();
    select(null);
  }

  function removeSelected() {
    assertAlive();
    if (!selected) return false;
    const object = selected;
    clearSelection();
    objects.delete(object);
    disposeStageObject(object);
    changed();
    return true;
  }

  // Capture phase runs before existing OrbitControls canvas listeners.
  canvas.addEventListener('pointerdown', onPointerDown, true);
  canvas.addEventListener('pointermove', onPointerMove, true);
  canvas.addEventListener('lostpointercapture', onPointerEnd);
  canvas.addEventListener('keydown', onKeyDown);
  view.addEventListener('pointerup', onPointerEnd, true);
  view.addEventListener('pointercancel', onPointerEnd, true);
  view.addEventListener('blur', finishGesture);
  controls.addEventListener('objectChange', onObjectChange);
  controls.addEventListener('change', changed);

  return {
    get selected() { return selected; },
    get objects() { return [...objects]; },
    // Host may hide the helper during export; do not dispose or reparent it.
    helper,
    addObject(type, { x = 0, z = 0 } = {}) {
      assertAlive();
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        throw new TypeError('Object x and z must be finite.');
      }
      const object = createStageObject(type);
      finishGesture();
      object.position.set(x, 0, z);
      scene.add(object);
      groundObject(object, groundY);
      objects.add(object);
      select(object);
      return object;
    },
    removeSelected,
    clearSelection,
    setCamera(nextCamera) {
      assertAlive();
      if (!nextCamera?.isCamera) throw new TypeError('Expected a Three.js camera.');
      finishGesture();
      camera = nextCamera;
      controls.camera = nextCamera;
      controls.axis = null;
      changed();
    },
    setOrbitControls(nextControls) {
      assertAlive();
      if (!nextControls || typeof nextControls.enabled !== 'boolean') {
        throw new TypeError('Expected orbitControls.enabled.');
      }
      finishGesture();
      orbitControls = nextControls;
    },
    dispose() {
      if (disposed) return;
      finishGesture();
      controls.removeEventListener('objectChange', onObjectChange);
      controls.removeEventListener('change', changed);
      controls.detach();
      controls.dispose();
      helper.removeFromParent();
      canvas.removeEventListener('pointerdown', onPointerDown, true);
      canvas.removeEventListener('pointermove', onPointerMove, true);
      canvas.removeEventListener('lostpointercapture', onPointerEnd);
      canvas.removeEventListener('keydown', onKeyDown);
      view.removeEventListener('pointerup', onPointerEnd, true);
      view.removeEventListener('pointercancel', onPointerEnd, true);
      view.removeEventListener('blur', finishGesture);
      canvas.style.touchAction = previousTouchAction;
      if (previousTabIndex === null) canvas.removeAttribute('tabindex');
      else canvas.setAttribute('tabindex', previousTabIndex);
      for (const object of objects) disposeStageObject(object);
      objects.clear();
      selected = null;
      disposed = true;
      changed();
    },
  };
}
