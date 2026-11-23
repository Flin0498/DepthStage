import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CinematicCameraRig, focalLengthToVerticalFov } from '../src/camera/CinematicCameraRig';

function fixture() {
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 300);
  camera.position.set(4, 2.2, 7);
  camera.lookAt(0, 1, 0);
  return new CinematicCameraRig(camera, new THREE.Vector3(0, 1, 0));
}

describe('Member B dual camera and full-frame lenses', () => {
  for (const focalLength of [35, 50, 85]) {
    it(`${focalLength} mm follows the 20.25mm sensor-height formula`, () => {
      const rig = fixture();
      const position = rig.shotCamera.position.clone();
      const rotation = rig.shotCamera.quaternion.clone();
      const directorFov = rig.directorCamera.fov;
      rig.setFocalLength(focalLength);
      expect(rig.shotCamera.fov).toBeCloseTo(2 * Math.atan(20.25 / (2 * focalLength)) * 180 / Math.PI, 10);
      expect(rig.focalLength).toBeCloseTo(focalLength, 10);
      expect(rig.shotCamera.position.equals(position)).toBe(true);
      expect(rig.shotCamera.quaternion.equals(rotation)).toBe(true);
      expect(rig.directorCamera.fov).toBe(directorFov);
      rig.dispose();
    });
  }

  it('switching views retains both independent poses', () => {
    const rig = fixture();
    const shotPose = rig.shotCamera.matrixWorld.clone();
    rig.directorCamera.position.set(-10, 8, 4);
    rig.directorCamera.lookAt(1, 0, 1);
    const directorPose = rig.directorCamera.quaternion.clone();
    for (let i = 0; i < 5; i++) {
      rig.setView('shot');
      expect(rig.activeCamera).toBe(rig.shotViewCamera);
      rig.setView('director');
      expect(rig.activeCamera).toBe(rig.directorCamera);
    }
    expect(rig.shotCamera.matrixWorld.equals(shotPose)).toBe(true);
    expect(rig.directorCamera.quaternion.equals(directorPose)).toBe(true);
    rig.dispose();
  });

  it('export always clones the shot pose with requested aspect, even in director view', () => {
    const rig = fixture();
    rig.directorCamera.position.set(30, 20, 10);
    rig.setFocalLength(85);
    const exported = rig.exportCamera(1);
    expect(exported).not.toBe(rig.shotCamera);
    expect(exported.position.equals(rig.shotCamera.position)).toBe(true);
    expect(exported.quaternion.equals(rig.shotCamera.quaternion)).toBe(true);
    expect(exported.fov).toBe(rig.shotCamera.fov);
    expect(exported.aspect).toBe(1);
    expect(rig.shotCamera.aspect).toBe(16 / 9);
    rig.dispose();
  });

  it('focus plane sits on the shot axis and faces perpendicular to it', () => {
    const rig = fixture();
    rig.setFocusDistance(8);
    const direction = rig.shotCamera.getWorldDirection(new THREE.Vector3());
    const offset = rig.focusPlane.position.clone().sub(rig.shotCamera.position);
    expect(offset.length()).toBeCloseTo(8, 10);
    expect(offset.normalize().dot(direction)).toBeCloseTo(1, 10);
    expect(rig.focusPlane.quaternion.angleTo(rig.shotCamera.quaternion)).toBeCloseTo(0, 7);
    expect(rig.focusPlane.scale.x / rig.focusPlane.scale.y).toBeCloseTo(16 / 9);
    rig.shotCamera.position.set(1, 2, 3);
    rig.shotCamera.lookAt(4, 2, -1);
    rig.updateHelpers();
    expect(rig.focusPlane.position.distanceTo(rig.shotCamera.position)).toBeCloseTo(8, 10);
    rig.dispose();
  });

  it('focus distance clamps safely and helpers do not appear in shot view', () => {
    const rig = fixture();
    rig.setFocusDistance(-5);
    expect(rig.focusDistance).toBeGreaterThan(rig.shotCamera.near);
    rig.setFocusDistance(9999);
    expect(rig.focusDistance).toBeLessThan(rig.shotCamera.far);
    rig.setView('shot');
    expect(rig.helper.visible).toBe(false);
    rig.setView('director');
    expect(rig.helper.visible).toBe(true);
    rig.focusVisible = false;
    rig.updateHelpers();
    expect(rig.helper.visible).toBe(false);
    rig.dispose();
  });

  it('rejects invalid focal lengths, view and nonfinite focus distance', () => {
    const rig = fixture();
    expect(() => rig.setFocalLength(24)).toThrow();
    expect(() => rig.setFocusDistance(NaN)).toThrow();
    expect(() => rig.setView('unknown' as never)).toThrow();
    for (const value of [0, -1, NaN, Infinity]) expect(() => focalLengthToVerticalFov(value)).toThrow();
    expect(() => rig.exportCamera(0)).toThrow();
    rig.dispose();
  });

  it('narrow preview projection matches the film gate without changing shot/export FOV', () => {
    const rig = fixture();
    rig.setFocalLength(50);
    const fov = rig.shotCamera.fov;
    rig.setView('shot');
    rig.setViewport(0.8, 16 / 9);
    expect(rig.activeCamera.aspect).toBe(0.8);
    expect(Math.tan(rig.activeCamera.fov * Math.PI / 360))
      .toBeCloseTo(Math.tan(fov * Math.PI / 360) * (16 / 9) / 0.8, 10);
    expect(rig.shotCamera.fov).toBe(fov);
    expect(rig.exportCamera(16 / 9).fov).toBe(fov);
    rig.dispose();
  });

  it('dispose releases helper geometry/material without disposing the host camera', () => {
    const rig = fixture();
    const scene = new THREE.Scene();
    scene.add(rig.helper);
    let released = false;
    rig.focusPlane.geometry.addEventListener('dispose', () => { released = true; });
    rig.dispose();
    expect(released).toBe(true);
    expect(scene.children.length).toBe(0);
    expect(rig.shotCamera.isPerspectiveCamera).toBe(true);
  });
});
