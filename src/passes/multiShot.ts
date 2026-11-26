/**
 * Multi-shot sequence manager (Member C).
 * Expands the single export camera into a named shots[] sequence.
 * Compatible with existing Studio / ProjectData.
 */
import type { Studio } from '../studio';
import type { ShotData, CameraData } from '../project';
import { t } from '../i18n';

export class MultiShotManager {
  private shots: ShotData[] = [];
  private activeShotId: string | null = null;
  private idCounter = 0;

  constructor(private studio: Studio) {}

  private newId(): string {
    return `shot${Date.now().toString(36).slice(-4)}${(this.idCounter++).toString(36)}`;
  }

  private captureCurrentCamera(): CameraData {
    // Export camera is always studio.camera + shotOrbit.target
    return {
      position: this.studio.camera.position.toArray(),
      target: this.studio.getShotTarget().toArray(),
      fov: this.studio.camera.fov,
    };
  }

  private applyCamera(cam: CameraData): void {
    this.studio.camera.position.fromArray(cam.position);
    this.studio.setShotTarget(cam.target);
    this.studio.camera.fov = cam.fov;
    this.studio.camera.updateProjectionMatrix();
    this.studio.camera.lookAt(this.studio.getShotTarget());
    this.studio.cameraRig.updateHelpers();
  }

  /** Create a new shot from the current export camera and make it active. */
  add(name?: string): ShotData {
    const id = this.newId();
    const shot: ShotData = {
      id,
      name: name ?? `${t('shots')} ${this.shots.length + 1}`,
      camera: this.captureCurrentCamera(),
    };
    this.shots.push(shot);
    this.activeShotId = id;
    this.studio.onChange();
    return shot;
  }

  /** Overwrite the active shot with the current camera. */
  updateActive(): void {
    if (!this.activeShotId) return;
    const shot = this.shots.find((s) => s.id === this.activeShotId);
    if (!shot) return;
    shot.camera = this.captureCurrentCamera();
    this.studio.onChange();
  }

  remove(id: string): void {
    const idx = this.shots.findIndex((s) => s.id === id);
    if (idx < 0) return;
    this.shots.splice(idx, 1);
    if (this.activeShotId === id) {
      this.activeShotId = this.shots[idx]?.id ?? this.shots[idx - 1]?.id ?? null;
      if (this.activeShotId) this.switchTo(this.activeShotId, false);
    }
    this.studio.onChange();
  }

  rename(id: string, name: string): void {
    const shot = this.shots.find((s) => s.id === id);
    if (shot) {
      shot.name = name;
      this.studio.onChange();
    }
  }

  /**
   * Switch the export camera to the given shot.
   * @param updatePrevious If true, first save current camera into the previously active shot.
   */
  switchTo(id: string, updatePrevious = true): void {
    if (updatePrevious) this.updateActive();
    const shot = this.shots.find((s) => s.id === id);
    if (!shot) return;
    this.activeShotId = id;
    this.applyCamera(shot.camera);
    this.studio.onChange();
  }

  getAll(): readonly ShotData[] {
    return this.shots;
  }

  getActiveId(): string | null {
    return this.activeShotId;
  }

  /** Used by project save/load. */
  toJSON(): { shots: ShotData[]; activeShotId: string | null } {
    this.updateActive();
    return {
      shots: this.shots.map((s) => ({ ...s, camera: { ...s.camera } })),
      activeShotId: this.activeShotId,
    };
  }

  fromJSON(shots?: ShotData[], activeShotId?: string): void {
    this.shots = shots ? shots.map((s) => ({ ...s, camera: { ...s.camera } })) : [];
    this.activeShotId =
      activeShotId && this.shots.some((s) => s.id === activeShotId)
        ? activeShotId
        : (this.shots[0]?.id ?? null);
    if (this.activeShotId) this.switchTo(this.activeShotId, false);
  }
}
