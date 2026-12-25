// Brightness-only highlight pulse for an active detail's tagged part objects: the emissive colour is
// each material's own base colour, so the part brightens without changing hue. Per-mesh material clones
// (shared scene materials are never mutated); restored and disposed on clear/unmount.
import * as THREE from "three"
import { boxOfParts } from "./cameraRig"

export type HighlightPulse = {
  group: THREE.Group
  light: THREE.PointLight
  update: (objects: THREE.Object3D[], elapsed: number) => void
  clear: () => void
  dispose: () => void
}

// Emissive = material base colour x pulse factor (0.04..0.12 of the base colour, no hue change).
const PULSE_MIN = 0.04
const PULSE_MAX = 0.12
const LARGE_WASH_MAX = 0.1
const SAIL_WASH_MAX = 0.03
const PULSE_HZ = 0.7
const LIGHT_COLOR = 0xffffff

type ClonedMaterial = {
  mesh: THREE.Mesh
  originals: THREE.Material[]
  clones: THREE.MeshStandardMaterial[]
}

export function createHighlightPulse(): HighlightPulse {
  const group = new THREE.Group()
  group.name = "highlightPulse"
  const light = new THREE.PointLight(LIGHT_COLOR, 0, 0, 1.6)
  light.name = "highlightPulseLight"
  light.visible = false
  group.add(light)
  const clones = new Map<THREE.Mesh, ClonedMaterial>()
  const tmpSize = new THREE.Vector3()
  const tmpCentre = new THREE.Vector3()

  const restoreMesh = (entry: ClonedMaterial): void => {
    const { mesh, originals, clones: matClones } = entry
    mesh.material = originals.length === 1 ? originals[0] : originals
    for (const mat of matClones) mat.dispose()
  }

  const clear = (): void => {
    for (const entry of clones.values()) restoreMesh(entry)
    clones.clear()
    light.intensity = 0
    light.visible = false
  }

  const cloneFor = (mesh: THREE.Mesh): ClonedMaterial | null => {
    const existing = clones.get(mesh)
    if (existing) return existing
    const src = mesh.material
    const srcList = Array.isArray(src) ? src : [src]
    const originals: THREE.Material[] = []
    const matClones: THREE.MeshStandardMaterial[] = []
    for (const mat of srcList) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return null
      originals.push(mat)
      const clone = mat.clone()
      clone.emissive.copy(mat.color)
      clone.emissiveIntensity = 1
      matClones.push(clone)
    }
    mesh.material = matClones.length === 1 ? matClones[0] : matClones
    const entry: ClonedMaterial = { mesh, originals, clones: matClones }
    clones.set(mesh, entry)
    return entry
  }

  const update = (objects: THREE.Object3D[], elapsed: number): void => {
    const wanted = new Set<THREE.Mesh>()
    for (const obj of objects) {
      obj.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return
        wanted.add(child)
        cloneFor(child)
      })
    }
    for (const [mesh, entry] of clones) {
      if (wanted.has(mesh)) continue
      restoreMesh(entry)
      clones.delete(mesh)
    }
    const box = boxOfParts(objects)
    if (box.isEmpty() || wanted.size === 0) {
      clear()
      return
    }
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * Math.PI * 2 * PULSE_HZ)
    const intensity = THREE.MathUtils.lerp(PULSE_MIN, PULSE_MAX, pulse)
    for (const [mesh, entry] of clones) {
      const meshIntensity = mesh.userData.largeWash
        ? Math.min(intensity, mesh.userData.sailWash ? SAIL_WASH_MAX : LARGE_WASH_MAX)
        : intensity
      for (const mat of entry.clones) mat.emissiveIntensity = meshIntensity
    }
    const size = box.getSize(tmpSize)
    const centre = box.getCenter(tmpCentre)
    const radius = Math.max(size.x, size.y, size.z) * 0.5
    // Neutral light floats just above the part centre and sits outside the shared solar-cycle lights array.
    light.position.set(centre.x, centre.y + Math.max(radius * 0.55, 1.5), centre.z)
    light.distance = Math.max(radius * 6, 18)
    light.intensity = THREE.MathUtils.lerp(2, 6, pulse)
    light.visible = true
  }

  const dispose = (): void => {
    clear()
    light.dispose()
    group.removeFromParent()
  }

  return { group, light, update, clear, dispose }
}
