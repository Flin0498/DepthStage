/**
 * Member C multi-shot sequence tests.
 * Run with: npm test tests/multi-shot.test.ts
 */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { MultiShotManager } from '../src/passes/multiShot';
import type { Studio } from '../src/studio';

// 测试文件顶部
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
};
vi.stubGlobal('localStorage', localStorageMock);

/** Minimal mock of the Studio surface used by MultiShotManager. */
function createMockStudio() {
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 300);
  camera.position.set(4, 2.2, 7);
  const target = new THREE.Vector3(0, 1, 0);
  camera.lookAt(target);

  const onChange = vi.fn();
  const updateHelpers = vi.fn();

  const studio = {
    camera,
    cameraRig: { updateHelpers },
    onChange,
    getShotTarget: () => target,
    setShotTarget: (t: THREE.Vector3 | number[]) => {
      if (Array.isArray(t)) target.fromArray(t);
      else target.copy(t);
    },
  } as unknown as Studio;

  return { studio, camera, target, onChange, updateHelpers };
}

describe('Member C multi-shot sequence', () => {
  it('adds a shot from the current camera and makes it active', () => {
    const { studio, camera, target, onChange } = createMockStudio();
    const ms = new MultiShotManager(studio);

    camera.position.set(1, 2, 3);
    target.set(4, 5, 6);
    camera.fov = 35;

    const shot = ms.add('测试镜头');
    expect(shot.name).toBe('测试镜头');
    expect(shot.camera.position).toEqual([1, 2, 3]);
    expect(shot.camera.target).toEqual([4, 5, 6]);
    expect(shot.camera.fov).toBe(35);
    expect(ms.getActiveId()).toBe(shot.id);
    expect(ms.getAll()).toHaveLength(1);
    expect(onChange).toHaveBeenCalled();
  });

  it('auto-names shots when no name is given', () => {
    const { studio } = createMockStudio();
    const ms = new MultiShotManager(studio);
    expect(ms.add().name).toBe('镜头 1');
    expect(ms.add().name).toBe('镜头 2');
  });

  it('switches between shots and restores camera pose', () => {
    const { studio, camera, target } = createMockStudio();
    const ms = new MultiShotManager(studio);

    camera.position.set(1, 1, 1);
    target.set(0, 0, 0);
    camera.fov = 40;
    const a = ms.add('A');

    camera.position.set(10, 5, 2);
    target.set(3, 1, -1);
    camera.fov = 85;
    const b = ms.add('B');

    ms.switchTo(a.id);
    expect(camera.position.toArray()).toEqual([1, 1, 1]);
    expect(target.toArray()).toEqual([0, 0, 0]);
    expect(camera.fov).toBe(40);
    expect(ms.getActiveId()).toBe(a.id);

    ms.switchTo(b.id);
    expect(camera.position.toArray()).toEqual([10, 5, 2]);
    expect(target.toArray()).toEqual([3, 1, -1]);
    expect(camera.fov).toBe(85);
    expect(ms.getActiveId()).toBe(b.id);
  });

  it('updates the active shot when the camera moves', () => {
    const { studio, camera, target } = createMockStudio();
    const ms = new MultiShotManager(studio);
    const shot = ms.add('可更新');

    camera.position.set(8, 3, 4);
    target.set(1, 2, 3);
    camera.fov = 50;
    ms.updateActive();

    const updated = ms.getAll().find((s) => s.id === shot.id)!;
    expect(updated.camera.position).toEqual([8, 3, 4]);
    expect(updated.camera.target).toEqual([1, 2, 3]);
    expect(updated.camera.fov).toBe(50);
  });

  it('saves previous shot when switching with updatePrevious=true', () => {
    const { studio, camera } = createMockStudio();
    const ms = new MultiShotManager(studio);

    camera.position.set(1, 0, 0);
    const a = ms.add('A');
    camera.position.set(2, 0, 0);
    const b = ms.add('B');

    camera.position.set(9, 9, 9);
    ms.switchTo(a.id);

    const savedB = ms.getAll().find((s) => s.id === b.id)!;
    expect(savedB.camera.position).toEqual([9, 9, 9]);
  });

  it('removes a shot and selects a neighbour when the active one is deleted', () => {
    const { studio } = createMockStudio();
    const ms = new MultiShotManager(studio);
    const a = ms.add('A');
    const b = ms.add('B');
    const c = ms.add('C');

    ms.switchTo(b.id);
    ms.remove(b.id);

    expect(ms.getAll().map((s) => s.id)).toEqual([a.id, c.id]);
    expect([a.id, c.id]).toContain(ms.getActiveId());
  });

  it('renames a shot', () => {
    const { studio } = createMockStudio();
    const ms = new MultiShotManager(studio);
    const shot = ms.add('旧名字');
    ms.rename(shot.id, '新名字');
    expect(ms.getAll()[0].name).toBe('新名字');
  });

  it('serializes and restores the shot list and active id', () => {
    const { studio, camera } = createMockStudio();
    const ms = new MultiShotManager(studio);

    camera.position.set(1, 2, 3);
    const a = ms.add('第一');
    camera.position.set(4, 5, 6);
    ms.add('第二');
    ms.switchTo(a.id);

    const json = ms.toJSON();
    expect(json.shots).toHaveLength(2);
    expect(json.activeShotId).toBe(a.id);

    const { studio: studio2, camera: cam2 } = createMockStudio();
    const ms2 = new MultiShotManager(studio2);
    ms2.fromJSON(json.shots, json.activeShotId ?? undefined);

    expect(ms2.getAll()).toHaveLength(2);
    expect(ms2.getActiveId()).toBe(a.id);
    expect(cam2.position.toArray()).toEqual(a.camera.position);
  });

  it('fromJSON with no shots leaves the manager empty', () => {
    const { studio } = createMockStudio();
    const ms = new MultiShotManager(studio);
    ms.fromJSON(undefined, undefined);
    expect(ms.getAll()).toHaveLength(0);
    expect(ms.getActiveId()).toBeNull();
  });

  it('ignores unknown shot id on switch', () => {
    const { studio, camera } = createMockStudio();
    const ms = new MultiShotManager(studio);
    const shot = ms.add('only');
    const before = camera.position.clone();
    ms.switchTo('does-not-exist');
    expect(camera.position.equals(before)).toBe(true);
    expect(ms.getActiveId()).toBe(shot.id);
  });

  it('updateActive does nothing when no active shot', () => {
    const { studio, onChange } = createMockStudio();
    const ms = new MultiShotManager(studio);
    ms.updateActive();
    expect(onChange).not.toHaveBeenCalled();
  });
});
