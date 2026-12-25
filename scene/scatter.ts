// Ported from ayutthaya_natural_dirt_ground_3d.html (buildAyutthayaGround) for the app's riverbank terrain:
// seeded instanced scatter (laterite/field rocks, brick shards, pebbles, grass tufts, tall grass,
// broadleaf weeds, twigs, dry leaves) placed by height above water and region (land, no paving/pads).
import * as THREE from "three"
import {
  createBroadleafWeedGeometry,
  createDryLeafGeometry,
  createGrassTuftGeometry,
  createRng,
  createRockGeometry,
  createTwigGeometry,
  type SeededNoise2D,
} from "./dirtGround"

export type DirtGroundTextures = {
  laterite: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture }
  field: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture }
}

export type DirtGroundAnchor = { x: number; z: number; scale: number; kind: "laterite" | "field" }

export type DirtGroundScatter = {
  group: THREE.Group
  dispose: () => void
  /** Major rock anchors (demo's majorRocks) for shared ground mounding and contact AO. */
  anchors: DirtGroundAnchor[]
}

export type DirtGroundSurface = {
  /** Height above water at world (x, z), negative in the river. */
  heightAboveWater: (x: number, z: number) => number
  /** True where props must not be placed (paving, pad centres, dirt approach paths). */
  blocked: (x: number, z: number) => boolean
  /** Scatter anchor: map a direction/radius pick to a world position on a landmark's land band. */
  pick: (ang: number, dist: number, k: number) => { x: number; z: number }
}

export type DirtGroundScatterOptions = {
  surface: DirtGroundSurface
  textures: DirtGroundTextures
  seed?: number
  season?: "dry" | "transitional" | "monsoon"
  noise?: SeededNoise2D
  pathMask?: (x: number, z: number) => number
  moistureAt?: (x: number, z: number) => number
}

export function buildDirtGroundScatter(options: DirtGroundScatterOptions): DirtGroundScatter {
  const seed = options.seed ?? 25694
  const season = options.season ?? "transitional"
  const surface = options.surface
  const rng = createRng(seed)
  const group = new THREE.Group()
  group.name = "dirtGround"

  const textures: THREE.CanvasTexture[] = []
  const lateriteTex = options.textures.laterite
  const fieldTex = options.textures.field
  textures.push(lateriteTex.map, lateriteTex.normalMap, fieldTex.map, fieldTex.normalMap)

  const latMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lateriteTex.map,
    normalMap: lateriteTex.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: season === "monsoon" ? 0.72 : 0.91,
    metalness: 0.03,
  })
  const fldMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fieldTex.map,
    normalMap: fieldTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: season === "monsoon" ? 0.68 : 0.87,
    metalness: 0.02,
  })
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02 })
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: season === "monsoon" ? 0.65 : 0.9, metalness: 0.02 })
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.88 })
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.95 })
  const windUniforms = { uTime: { value: 0 }, uBreeze: { value: 0.42 } }
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.03,
  })
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime
    shader.uniforms.uBreeze = windUniforms.uBreeze
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", ["#include <common>", "uniform float uTime;", "uniform float uBreeze;"].join("\n"))
      .replace(
        "#include <begin_vertex>",
        [
          "#include <begin_vertex>",
          "vec4 gWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);",
          "float tipWeight = smoothstep(0.02, 0.55, transformed.y);",
          "float wave1 = sin(uTime * 1.9 + gWp.x * 0.65 + gWp.z * 0.45);",
          "float wave2 = cos(uTime * 3.1 - gWp.z * 0.9 + gWp.x * 0.35) * 0.45;",
          "float sway = (wave1 + wave2) * 0.095 * uBreeze * tipWeight;",
          "transformed.x += sway;",
          "transformed.z += sway * 0.55;",
        ].join("\n"),
      )
  }
  grassMat.customProgramCacheKey = () => "dirtGroundGrassWind"

  const latGeo = createRockGeometry("laterite", seed + 5)
  const fldGeo = createRockGeometry("field", seed + 9)
  const brickGeo = createRockGeometry("brick", seed + 19)
  const pebbleGeo = new THREE.IcosahedronGeometry(0.036, 0)
  pebbleGeo.scale(1.25, 0.58, 0.95)
  const tuftGeo = createGrassTuftGeometry(11, 0.22, 0.48, 0.022, seed + 31, false)
  const tallGeo = createGrassTuftGeometry(6, 0.42, 0.76, 0.017, seed + 53, true)
  const weedGeo = createBroadleafWeedGeometry(seed + 71)
  const twigGeo = createTwigGeometry(seed + 83)
  const leafGeo = createDryLeafGeometry()
  const geometries = [latGeo, fldGeo, brickGeo, pebbleGeo, tuftGeo, tallGeo, weedGeo, twigGeo, leafGeo]
  const materials = [latMat, fldMat, brickMat, pebbleMat, grassMat, twigMat, leafMat]

  // --- 1. Rocks & laterite stones, clustered anchors with satellite rocks (as demo) ---
  const scatterRadius = 13.5
  const targetAnchors = 11
  const majorRocks: { x: number; z: number; scale: number; kind: "laterite" | "field" }[] = []
  const allRocks: { x: number; z: number; scale: number; kind: "laterite" | "field" }[] = []

  const placeable = (x: number, z: number, minDepth: number, maxDepth: number): number => {
    if (surface.blocked(x, z)) return -1
    const d = surface.heightAboveWater(x, z)
    if (!Number.isFinite(d) || d < minDepth || d > maxDepth) return -1
    return d
  }

  for (let attempt = 0; attempt < targetAnchors * 14 && majorRocks.length < targetAnchors; attempt++) {
    const ang = rng() * Math.PI * 2
    const dist = Math.sqrt(rng()) * 24
    const picked = surface.pick(ang, dist, attempt)
    const x = picked.x
    const z = picked.z
    const depth = placeable(x, z, 0.7, 2.4)
    if (depth < 0) continue
    if (options.pathMask && options.pathMask(x, z) > 0.55) continue
    let tooClose = false
    for (const r of majorRocks) {
      if (Math.hypot(x - r.x, z - r.z) < 2.2) { tooClose = true; break }
    }
    if (tooClose) continue
    const scale = 0.48 + rng() * 0.58
    const kind: "laterite" | "field" = rng() < 0.62 ? "laterite" : "field"
    const item = { x, z, scale, kind }
    majorRocks.push(item)
    allRocks.push(item)
    const satCount = 2 + Math.floor(rng() * 4)
    for (let sat = 0; sat < satCount; sat++) {
      const sa = rng() * Math.PI * 2
      const sd = scale * (0.65 + rng() * 1.15)
      const sx = x + Math.cos(sa) * sd
      const sz = z + Math.sin(sa) * sd
      if (placeable(sx, sz, 0.35, 3.0) < 0) continue
      allRocks.push({
        x: sx,
        z: sz,
        scale: scale * (0.28 + rng() * 0.42),
        kind: (rng() < 0.55 ? "laterite" : "field") as "laterite" | "field",
      })
    }
  }

  const latRocks: InstanceItem[] = []
  const fieldRocks: InstanceItem[] = []
  const latPalette = [0x9e5b3f, 0x8a4c34, 0xb06c4b, 0x7a3f2a]
  const fldPalette = [0xa89f92, 0x8f8578, 0xb8ae9c, 0x7d7367]
  for (const r of allRocks) {
    const depth = placeable(r.x, r.z, 0.1, 3.5)
    if (depth < 0) continue
    const rotX = (rng() - 0.5) * 0.35
    const rotY = rng() * Math.PI * 2
    const rotZ = (rng() - 0.5) * 0.35
    const sx = r.scale * (0.85 + rng() * 0.35)
    const sy = r.scale * (r.kind === "laterite" ? 0.72 + rng() * 0.36 : 0.68 + rng() * 0.32)
    const sz = r.scale * (0.85 + rng() * 0.35)
    const palette = r.kind === "laterite" ? latPalette : fldPalette
    const c = new THREE.Color(palette[Math.floor(rng() * palette.length)])
    const m = compose(
      new THREE.Vector3(r.x, depth - r.scale * (r.kind === "laterite" ? 0.08 : 0.09), r.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)),
      new THREE.Vector3(sx, sy, sz),
    )
    if (r.kind === "laterite") latRocks.push({ m, c })
    else fieldRocks.push({ m, c })
  }

  const brickItems: InstanceItem[] = []
  const brickCount = 22
  const bColors = [0x9c4d32, 0x8a422a, 0x7d3b24, 0xa8583c]
  for (let i = 0; i < brickCount; i++) {
    const ang = rng() * Math.PI * 2
    const dist = Math.sqrt(rng()) * 24
    const picked = surface.pick(ang, dist, i)
    const x = picked.x
    const z = picked.z
    const depth = placeable(x, z, 0.6, 2.6)
    const scale = 0.6 + rng() * 0.65
    const rotX = (rng() - 0.5) * 0.18
    const rotY = rng() * Math.PI * 2
    if (depth < 0) continue
    const c = new THREE.Color(bColors[Math.floor(rng() * bColors.length)])
    brickItems.push({
      m: compose(new THREE.Vector3(x, depth + 0.015, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotX)), new THREE.Vector3(scale, scale, scale)),
      c,
    })
  }

  // --- Gravel pebbles concentrated around rocks ---
  const pebbles: InstanceItem[] = []
  const pebbleTarget = 1450
  const pPalette = [0x6f503c, 0x8a7965, 0x524236, 0xa88462, 0x7c4830]
  for (let i = 0; i < pebbleTarget; i++) {
    let px: number
    let pz: number
    if (allRocks.length > 0 && rng() < 0.58) {
      const anchor = allRocks[Math.floor(rng() * allRocks.length)]
      const a = rng() * Math.PI * 2
      const d = anchor.scale * (0.45 + rng() * 1.45)
      px = anchor.x + Math.cos(a) * d
      pz = anchor.z + Math.sin(a) * d
    } else {
      const a = rng() * Math.PI * 2
      const d = Math.sqrt(rng()) * 24
      const picked = surface.pick(a, d, i)
      px = picked.x
      pz = picked.z
    }
    const depth = placeable(px, pz, 0.05, 3.2)
    const s = 0.55 + rng() * 1.55
    const rx = rng() * 0.6
    const ry = rng() * Math.PI * 2
    const c = new THREE.Color(pPalette[Math.floor(rng() * pPalette.length)])
    if (depth < 0) continue
    pebbles.push({
      m: compose(new THREE.Vector3(px, depth + 0.006, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rx)), new THREE.Vector3(s * (0.8 + rng() * 0.4), s * 0.72, s * (0.8 + rng() * 0.4))),
      c,
    })
  }

  // --- 2. Clumped tropical field grass near rocks and moist spots (demo probability) ---
  const nearRockBoost = (x: number, z: number): number => {
    let best = 0
    for (let i = 0; i < majorRocks.length; i++) {
      const r = majorRocks[i]
      const d = Math.hypot(x - r.x, z - r.z)
      if (d < r.scale * 2.2 && d > r.scale * 0.45) best = Math.max(best, 1 - d / (r.scale * 2.2))
    }
    return best
  }
  const tuftPts: { x: number; z: number; scale: number; moist: number }[] = []
  const tuftTarget = 880
  for (let attempt = 0; attempt < tuftTarget * 6 && tuftPts.length < tuftTarget; attempt++) {
    const ang = rng() * Math.PI * 2
    const dist = Math.sqrt(rng()) * 24
    const picked = surface.pick(ang, dist, attempt)
    const x = picked.x
    const z = picked.z
    const d = placeable(x, z, 0.85, 3.4)
    if (d < 0) continue
    const p = options.pathMask ? options.pathMask(x, z) : 0
    if (p > 0.35 && rng() > 0.12) continue
    const moist = options.moistureAt ? options.moistureAt(x, z) : 0.5
    const rockEdge = nearRockBoost(x, z)
    const prob = 0.24 + moist * 0.55 + rockEdge * 0.62 - p * 0.5
    if (rng() > prob) continue
    tuftPts.push({ x, z, scale: 0.72 + rng() * 0.85, moist })
  }
  const tuftItems: InstanceItem[] = []
  const lushPal = [0x526a29, 0x657a31, 0x7b8538, 0x9a944a, 0x3a4e1e]
  for (const pt of tuftPts) {
    const depth = placeable(pt.x, pt.z, 0.85, 3.4)
    if (depth < 0) continue
    const c = new THREE.Color(lushPal[Math.floor(rng() * lushPal.length)])
    tuftItems.push({
      m: compose(
        new THREE.Vector3(pt.x, depth - 0.02, pt.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12)),
        new THREE.Vector3(pt.scale, pt.scale * (0.75 + pt.moist * 0.45), pt.scale),
      ),
      c,
    })
  }

  // --- 3. Tall wild meadow blades near tufts ---
  const tallItems: InstanceItem[] = []
  const tallPal = [0x9a944a, 0xa99852, 0x657a31, 0x7e8740]
  const tallTarget = 220
  for (let i = 0; i < tallTarget && tuftPts.length > 0; i++) {
    const base = tuftPts[Math.floor(rng() * tuftPts.length)]
    const x = base.x + (rng() - 0.5) * 0.35
    const z = base.z + (rng() - 0.5) * 0.35
    const depth = placeable(x, z, 0.85, 3.4)
    const scale = 0.8 + rng() * 0.65
    const c = new THREE.Color(tallPal[Math.floor(rng() * tallPal.length)])
    if (depth < 0) continue
    tallItems.push({
      m: compose(new THREE.Vector3(x, depth - 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)), new THREE.Vector3(scale, scale, scale)),
      c,
    })
  }

  // --- 4. Low creeping broadleaf ground weeds ---
  const weedItems: InstanceItem[] = []
  const weedTarget = 140
  for (let i = 0; i < weedTarget; i++) {
    const ang = rng() * Math.PI * 2
    const dist = Math.sqrt(rng()) * 24
    const picked = surface.pick(ang, dist, i)
    const x = picked.x
    const z = picked.z
    const depth = placeable(x, z, 0.6, 3.2)
    const scale = 0.75 + rng() * 0.9
    if (depth < 0) continue
    weedItems.push({
      m: compose(new THREE.Vector3(x, depth + 0.005, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0)), new THREE.Vector3(scale, scale, scale)),
      c: new THREE.Color(0x3f5920),
    })
  }

  // --- 5. Fallen dry twigs and curled dry leaves ---
  const twigItems: InstanceItem[] = []
  const twigTarget = 68
  for (let i = 0; i < twigTarget; i++) {
    const a = rng() * Math.PI * 2
    const d = Math.sqrt(rng()) * 24
    const picked = surface.pick(a, d, i)
    const x = picked.x
    const z = picked.z
    const depth = placeable(x, z, 0.7, 3.0)
    const s = 0.7 + rng() * 0.85
    const ry = rng() * Math.PI * 2
    if (depth < 0) continue
    twigItems.push({
      m: compose(new THREE.Vector3(x, depth + 0.008, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)),
      c: new THREE.Color(0x5c422c),
    })
  }
  const leafItems: InstanceItem[] = []
  const leafCount = 115
  const leafCols = [0x8b673c, 0x735230, 0x9c7b4a, 0x614326]
  for (let i = 0; i < leafCount; i++) {
    const a = rng() * Math.PI * 2
    const d = Math.sqrt(rng()) * 24
    const picked = surface.pick(a, d, i)
    const x = picked.x
    const z = picked.z
    const depth = placeable(x, z, 0.9, 3.0)
    const s = 0.7 + rng() * 0.8
    const ry = rng() * Math.PI * 2
    const c = new THREE.Color(leafCols[Math.floor(rng() * leafCols.length)])
    if (depth < 0) continue
    leafItems.push({
      m: compose(new THREE.Vector3(x, depth + 0.008, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)),
      c,
    })
  }

  const meshes: THREE.InstancedMesh[] = []
  const addInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, items: InstanceItem[], name: string, cast: boolean, receive: boolean) => {
    if (items.length === 0) return
    const m = new THREE.InstancedMesh(geo, mat, items.length)
    m.name = name
    for (let i = 0; i < items.length; i++) {
      m.setMatrixAt(i, items[i].m)
      m.setColorAt(i, items[i].c)
    }
    m.count = items.length
    m.castShadow = cast
    m.receiveShadow = receive
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingBox()
    m.computeBoundingSphere()
    meshes.push(m)
    group.add(m)
  }
  addInstanced(latGeo, latMat, latRocks, "dirtLateriteRocks", true, true)
  addInstanced(fldGeo, fldMat, fieldRocks, "dirtFieldRocks", true, true)
  addInstanced(brickGeo, brickMat, brickItems, "dirtBrickShards", true, true)
  addInstanced(pebbleGeo, pebbleMat, pebbles, "dirtPebbles", false, true)
  addInstanced(tuftGeo, grassMat, tuftItems, "dirtGrassTufts", true, true)
  addInstanced(tallGeo, grassMat, tallItems, "dirtTallGrass", true, true)
  addInstanced(weedGeo, grassMat, weedItems, "dirtWeeds", false, true)
  addInstanced(twigGeo, twigMat, twigItems, "dirtTwigs", false, true)
  addInstanced(leafGeo, leafMat, leafItems, "dirtDryLeaves", false, true)

  const dispose = (): void => {
    for (const m of meshes) m.dispose()
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }
  return { group, dispose, anchors: majorRocks.map((r) => ({ x: r.x, z: r.z, scale: r.scale, kind: r.kind })) }
}

type InstanceItem = { m: THREE.Matrix4; c: THREE.Color }

function compose(pos: THREE.Vector3, quat: THREE.Quaternion, scale: THREE.Vector3): THREE.Matrix4 {
  return new THREE.Matrix4().compose(pos, quat, scale)
}
