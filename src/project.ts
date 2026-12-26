import type { Track } from './timeline';

export type ObjectType =
  | 'mannequin' | 'box' | 'cylinder' | 'sphere' | 'cone' | 'capsule' | 'plane' | 'stairs' | 'wall' | 'table' | 'chair';

export const PRIMITIVE_TYPES: ObjectType[] = ['box', 'cylinder', 'sphere', 'cone', 'capsule', 'plane', 'stairs', 'wall', 'table', 'chair'];

export interface SceneObjectData {
  id: string;
  type: ObjectType;
  name: string;
  position: number[];
  quaternion: number[];
  scale: number[];
  /** mannequin only: animation clip playing (driven by timeline time) */
  clip?: string | null;
  clipSpeed?: number;
  /** mannequin only: local bone quaternions keyed by short bone name, e.g. "LeftArm" */
  pose?: Record<string, number[]>;
  /** mannequin only: local Hips bone offset, i.e. the crouch/seated drop that pose presets apply */
  hips?: number[];
}

export interface CameraData {
  position: number[];
  target: number[];
  fov: number;
}

/** A named camera shot in the multi-shot sequence (Member C). */
export interface ShotData {
  id: string;
  name: string;
  camera: CameraData;
}

export interface ProjectSettings {
  outline: boolean;
  ao: boolean;
  shadows: boolean;
  grid: boolean;
  background: string;
}

export interface LightingData {
  temperature?: number;
  position: number[];
  intensity: number;
  color: number[];
}

export interface ProjectData {
  lighting?: LightingData[];
  format: 'depthstage';
  version: 1;
  name: string;
  objects: SceneObjectData[];
  camera: CameraData;

  /** Multi-shot sequence. Optional for backward compatibility(Member C). */
  shots?: ShotData[];
  /** ID of the currently active shot(Member C). */
  activeShotId?: string;

  timeline: { duration: number; fps: number; tracks: Track[] };
  settings: ProjectSettings;
}

export const DEFAULT_SETTINGS: ProjectSettings = {
  outline: true,
  ao: false,
  shadows: true,
  grid: true,
  background: '#bfc3c8',
};

function isNumArray(x: unknown, len?: number): x is number[] {
  return Array.isArray(x) && x.every((n) => typeof n === 'number' && Number.isFinite(n)) && (len === undefined || x.length === len);
}

export class ProjectError extends Error {}

/** Parse + validate a project JSON string (throws ProjectError with a readable message). */
export function parseProject(text: string): ProjectData {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProjectError('Not valid JSON');
  }
  if (raw?.format !== 'depthstage' && raw?.format !== 'greybox-previs-studio') throw new ProjectError('Unknown file format');
  if (raw.version !== 1) throw new ProjectError(`Unsupported version ${raw.version}`);
  if (!Array.isArray(raw.objects)) throw new ProjectError('objects must be an array');
  const ids = new Set<string>();
  for (const o of raw.objects) {
    if (typeof o.id !== 'string' || !o.id) throw new ProjectError('object without id');
    if (ids.has(o.id)) throw new ProjectError(`duplicate object id ${o.id}`);
    ids.add(o.id);
    if (!isNumArray(o.position, 3) || !isNumArray(o.quaternion, 4) || !isNumArray(o.scale, 3)) {
      throw new ProjectError(`bad transform on ${o.id}`);
    }
    if (o.hips !== undefined && !isNumArray(o.hips, 3)) {
      throw new ProjectError(`bad hips offset on ${o.id}`);
    }
  }
  const cam = raw.camera;
  if (!cam || !isNumArray(cam.position, 3) || !isNumArray(cam.target, 3) || typeof cam.fov !== 'number') {
    throw new ProjectError('bad camera');
  }

  // Optional multi-shot sequence (Member C)
  let shots: ShotData[] | undefined;
  if (Array.isArray(raw.shots)) {
    shots = [];
    const shotIds = new Set<string>();
    for (const s of raw.shots) {
      if (typeof s.id !== 'string' || !s.id) throw new ProjectError('shot without id');
      if (shotIds.has(s.id)) throw new ProjectError(`duplicate shot id ${s.id}`);
      shotIds.add(s.id);
      if (typeof s.name !== 'string') throw new ProjectError(`shot ${s.id} missing name`);
      const sc = s.camera;
      if (!sc || !isNumArray(sc.position, 3) || !isNumArray(sc.target, 3) || typeof sc.fov !== 'number') {
        throw new ProjectError(`bad camera on shot ${s.id}`);
      }
      shots.push({ id: s.id, name: s.name, camera: sc });
    }
  }

  if (raw.lighting !== undefined && (!Array.isArray(raw.lighting) || raw.lighting.length !== 3 || raw.lighting.some((l: any) => !l || !isNumArray(l.position, 3) || !isNumArray(l.color, 3) || l.color.some((v: number) => v < 0 || v > 1) || (l.temperature !== undefined && (!Number.isFinite(l.temperature) || l.temperature < 2000 || l.temperature > 10000)) || !Number.isFinite(l.intensity) || l.intensity < 0))) {
    throw new ProjectError('bad lighting');
  }
  const tl = raw.timeline;
  if (!tl || typeof tl.duration !== 'number' || typeof tl.fps !== 'number' || !Array.isArray(tl.tracks)) {
    throw new ProjectError('bad timeline');
  }
  for (const tr of tl.tracks) {
    if (typeof tr.id !== 'string' || (tr.kind !== 'vec' && tr.kind !== 'quat') || !Array.isArray(tr.keys)) {
      throw new ProjectError('bad track');
    }
    for (const k of tr.keys) if (typeof k.t !== 'number' || !isNumArray(k.v)) throw new ProjectError(`bad key in ${tr.id}`);
  }
  return {
    format: 'depthstage',
    version: 1,
    name: typeof raw.name === 'string' ? raw.name : 'untitled',
    objects: raw.objects,
    lighting: raw.lighting,
    camera: cam,
    shots,                                           // member C 新增
    activeShotId: typeof raw.activeShotId === 'string' ? raw.activeShotId : undefined,  // member C 新增
    timeline: tl,
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
  };
}

export function serializeProject(p: ProjectData): string {
  return JSON.stringify(p, null, 2);
}
