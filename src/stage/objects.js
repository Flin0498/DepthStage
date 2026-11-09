import {
  BoxGeometry, SphereGeometry, CylinderGeometry, CapsuleGeometry,
  Mesh, MeshStandardMaterial,
} from 'three';

/** Each mesh owns its geometry/material; only these four centered primitives are supported. */
export function createStageObject(type) {
  const normalized = String(type).toLowerCase();
  let geometry;
  switch (normalized) {
    case 'box': geometry = new BoxGeometry(1, 1, 1); break;
    case 'sphere': geometry = new SphereGeometry(0.5, 32, 24); break;
    case 'cylinder': geometry = new CylinderGeometry(0.5, 0.5, 1, 32); break;
    case 'capsule': geometry = new CapsuleGeometry(0.35, 1, 8, 24); break;
    default: throw new RangeError(`Unsupported stage object: ${type}`);
  }
  const mesh = new Mesh(geometry, new MeshStandardMaterial({
    color: 0xffffff, roughness: 0.8, metalness: 0,
  }));
  mesh.name = `stage-${normalized}`;
  mesh.userData.stageType = normalized;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Stage meshes are direct children of an identity-transformed scene, with only Y rotation. */
export function groundObject(mesh, groundY) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  mesh.position.y = groundY - mesh.geometry.boundingBox.min.y * mesh.scale.y;
  mesh.updateMatrixWorld(true);
}

export function disposeStageObject(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}
