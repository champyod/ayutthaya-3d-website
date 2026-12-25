// Static-geometry merging per material inside a group
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

function isProtectedObject(obj: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = obj
  while (current) {
    if (current.userData.dynamic || current.userData.detailHideOn !== undefined) return true
    current = current.parent
  }
  return false
}

function isMergeable(mesh: THREE.Mesh, protectedSet: Set<THREE.Object3D> | null): boolean {
  const geo = mesh.geometry as THREE.BufferGeometry | undefined
  if (!geo || !geo.attributes || !geo.attributes.position) return false
  if (!geo.index) return false
  if (Array.isArray(mesh.material)) return false
  if ((mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return false
  if ((mesh.material as THREE.Material).type !== "MeshStandardMaterial") return false
  if (isProtectedObject(mesh)) return false
  if (protectedSet && protectedSet.has(mesh)) return false
  return true
}

export function mergeStaticChildren(root: THREE.Object3D, excluded: Set<THREE.Object3D> = new Set()): number {
  root.updateMatrixWorld(true)
  const buckets = new Map<THREE.Material, { mesh: THREE.Mesh; matrix: THREE.Matrix4 }[]>()
  for (const child of [...root.children]) {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh || !isMergeable(mesh, excluded)) continue
    let list = buckets.get(mesh.material as THREE.Material)
    if (!list) { list = []; buckets.set(mesh.material as THREE.Material, list) }
    list.push({ mesh, matrix: mesh.matrix.clone() })
  }
  let mergedCount = 0
  for (const list of buckets.values()) {
    if (list.length < 2) continue
    const geos: THREE.BufferGeometry[] = []
    for (const entry of list) {
      const src = entry.mesh.geometry.clone()
      src.applyMatrix4(entry.matrix)
      geos.push(src)
    }
    const merged = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    if (!merged) continue
    merged.computeBoundingSphere()
    merged.computeBoundingBox()
    const first = list[0].mesh
    const mesh = new THREE.Mesh(merged, first.material)
    mesh.name = first.name || root.name || "merged"
    mesh.castShadow = list.some((e) => e.mesh.castShadow)
    mesh.receiveShadow = list.some((e) => e.mesh.receiveShadow)
    mesh.frustumCulled = true
    for (const entry of list) {
      entry.mesh.removeFromParent()
      entry.mesh.geometry.dispose()
    }
    root.add(mesh)
    mergedCount++
  }
  return mergedCount
}

export function mergeSubtreeByMaterial(root: THREE.Object3D, protectedSet: Set<THREE.Object3D> | null = null): number {
  root.updateMatrixWorld(true)
  const buckets = new Map<THREE.Material, { mesh: THREE.Mesh; matrix: THREE.Matrix4 }[]>()
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    if (!isMergeable(mesh, protectedSet)) return
    let list = buckets.get(mesh.material as THREE.Material)
    if (!list) { list = []; buckets.set(mesh.material as THREE.Material, list) }
    list.push({ mesh, matrix: mesh.matrixWorld.clone() })
  })
  let mergedCount = 0
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  for (const list of buckets.values()) {
    if (list.length < 2) continue
    const geos: THREE.BufferGeometry[] = []
    for (const entry of list) {
      const src = entry.mesh.geometry.clone()
      src.applyMatrix4(entry.matrix)
      src.applyMatrix4(inv)
      geos.push(src)
    }
    const merged = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    if (!merged) continue
    merged.computeBoundingSphere()
    merged.computeBoundingBox()
    const first = list[0].mesh
    const mesh = new THREE.Mesh(merged, first.material)
    mesh.name = first.name || root.name || "merged"
    mesh.castShadow = list.some((e) => e.mesh.castShadow)
    mesh.receiveShadow = list.some((e) => e.mesh.receiveShadow)
    mesh.frustumCulled = true
    for (const entry of list) {
      entry.mesh.removeFromParent()
      entry.mesh.geometry.dispose()
    }
    root.add(mesh)
    mergedCount++
  }
  return mergedCount
}

export function mergeLandmarkRoot(root: THREE.Object3D, protectedParts: Set<string>): void {
  const protectedObjs = new Set<THREE.Object3D>()
  const parts = root.userData.parts as Record<string, THREE.Object3D[]> | undefined
  if (parts) {
    for (const id of Object.keys(parts)) {
      if (!protectedParts.has(id)) continue
      for (const obj of parts[id]) obj.traverse((c) => { if ((c as THREE.Mesh).isMesh) protectedObjs.add(c) })
    }
  }
  const groups: THREE.Object3D[] = []
  root.traverse((o) => { if ((o as THREE.Group).isGroup && !o.userData.dynamic) groups.push(o) })
  for (const g of groups) mergeStaticChildren(g, protectedObjs)
  mergeStaticChildren(root, protectedObjs)
}
