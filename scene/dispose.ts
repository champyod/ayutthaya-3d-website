import * as THREE from 'three'
import type { SceneMaterials } from './materials'

// Disposes per-build geometry and non-shared materials, leaving shared SceneMaterials and their textures intact.
export function disposeObjectGroup(root: THREE.Object3D, sharedMaterials?: Iterable<THREE.Material>): void {
  const shared = new Set<THREE.Material>(sharedMaterials ? Array.from(sharedMaterials) : [])
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      geometries.add(obj.geometry)
      const mat = obj.material
      if (Array.isArray(mat)) mat.forEach((m) => materials.add(m))
      else materials.add(mat)
    }
  })
  for (const geo of geometries) geo.dispose()
  for (const mat of materials) {
    if (shared.has(mat)) continue
    mat.dispose()
  }
}

export function sharedMaterialList(mats: SceneMaterials): THREE.Material[] {
  const list: THREE.Material[] = [
    mats.sharedBrickMat,
    mats.sharedBrickWideMat,
    mats.sharedBrickTowerMat,
    mats.sharedLateriteMat,
    mats.stuccoWarmWhite,
    mats.stuccoReliefMat,
    mats.stuccoAgedMat,
    mats.hollandaTerracotta,
    mats.stJosephYellow,
    mats.teakMat,
    mats.darkTimberMat,
    mats.goldLeafMat,
    mats.bronzeCannonMat,
    mats.roofTileRedMat,
    mats.roofTileGreenMat,
    mats.ropeMat,
  ]
  if (mats.graniteOysterMat) list.push(mats.graniteOysterMat)
  if (mats.blackLacquerGoldMat) list.push(mats.blackLacquerGoldMat)
  return list
}
