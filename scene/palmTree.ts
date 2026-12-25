import * as THREE from "three"

// Ported from the user-supplied 3d_tropical_palm_tree.html (static look only: trunk, crownshaft, golden-angle pinnate
// fronds, coconuts). Textures and per-variant geometry are built once and shared by every palm.

export type PalmVariant = 0 | 1 | 2

export type PalmTemplateParts = {
  trunk: THREE.BufferGeometry
  crown: THREE.BufferGeometry
  rachis: THREE.BufferGeometry
  coconuts: THREE.BufferGeometry
}

export type PalmTemplateMaterials = {
  bark: THREE.MeshStandardMaterial
  crownShaft: THREE.MeshStandardMaterial
  rachis: THREE.MeshStandardMaterial
  leaflets: THREE.MeshStandardMaterial
  coconuts: THREE.MeshStandardMaterial
}

export type PalmTemplate = { parts: PalmTemplateParts; mats: PalmTemplateMaterials }

function createRng(seed: number): () => number {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createBarkTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512, h = 512
  const colorCanvas = document.createElement("canvas")
  colorCanvas.width = w
  colorCanvas.height = h
  const cCtx = colorCanvas.getContext("2d")!
  const bumpCanvas = document.createElement("canvas")
  bumpCanvas.width = w
  bumpCanvas.height = h
  const bCtx = bumpCanvas.getContext("2d")!
  const rng = createRng(101)
  cCtx.fillStyle = "#756251"
  cCtx.fillRect(0, 0, w, h)
  bCtx.fillStyle = "#787878"
  bCtx.fillRect(0, 0, w, h)
  for (let x = 0; x < w; x += 2) {
    const shade = (rng() - 0.5) * 28
    cCtx.fillStyle = "rgba(" + (105 + shade) + ", " + (88 + shade * 0.8) + ", " + (72 + shade * 0.6) + ", 0.25)"
    cCtx.fillRect(x, 0, 1.5, h)
    const bv = Math.floor(128 + (rng() - 0.5) * 50)
    bCtx.fillStyle = "rgba(" + bv + "," + bv + "," + bv + ",0.25)"
    bCtx.fillRect(x, 0, 1.5, h)
  }
  const ringCount = 26
  const step = h / ringCount
  for (let i = 0; i < ringCount; i++) {
    const y = i * step + step * 0.5
    const thickness = step * (0.28 + rng() * 0.16)
    const darkGrad = cCtx.createLinearGradient(0, y - thickness, 0, y + thickness)
    darkGrad.addColorStop(0, "rgba(62, 48, 36, 0)")
    darkGrad.addColorStop(0.35, "rgba(48, 38, 29, 0.72)")
    darkGrad.addColorStop(0.65, "rgba(138, 120, 102, 0.45)")
    darkGrad.addColorStop(1, "rgba(110, 94, 78, 0)")
    cCtx.fillStyle = darkGrad
    cCtx.fillRect(0, y - thickness, w, thickness * 2)
    const bumpGrad = bCtx.createLinearGradient(0, y - thickness, 0, y + thickness)
    bumpGrad.addColorStop(0, "rgba(128,128,128,0)")
    bumpGrad.addColorStop(0.35, "rgba(40,40,40,0.9)")
    bumpGrad.addColorStop(0.7, "rgba(225,225,225,0.85)")
    bumpGrad.addColorStop(1, "rgba(128,128,128,0)")
    bCtx.fillStyle = bumpGrad
    bCtx.fillRect(0, y - thickness, w, thickness * 2)
  }
  const map = new THREE.CanvasTexture(colorCanvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(1, 2.2)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(1, 2.2)
  return { map, bumpMap }
}

function mergeParts(list: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }>): THREE.BufferGeometry {
  let vCount = 0
  let iCount = 0
  const geos: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = []
  let hasColor = false
  for (const item of list) {
    const g = item.geo.clone()
    g.applyMatrix4(item.matrix)
    geos.push({ geo: g, matrix: item.matrix })
    vCount += g.attributes.position.count
    iCount += g.index ? g.index.count : 0
    if (g.attributes.color) hasColor = true
  }
  const pos = new Float32Array(vCount * 3)
  const nrm = new Float32Array(vCount * 3)
  const uv = new Float32Array(vCount * 2)
  const col = hasColor ? new Float32Array(vCount * 3) : null
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount)
  let vo = 0
  let io = 0
  for (const g of geos) {
    const p = g.geo.attributes.position
    const n = g.geo.attributes.normal
    const u = g.geo.attributes.uv
    const c = g.geo.attributes.color
    pos.set(p.array as ArrayLike<number>, vo * 3)
    nrm.set(n.array as ArrayLike<number>, vo * 3)
    if (u) uv.set(u.array as ArrayLike<number>, vo * 2)
    if (col && c) col.set(c.array as ArrayLike<number>, vo * 3)
    const gi = g.geo.index
    if (gi) {
      for (let j = 0; j < gi.count; j++) idx[io + j] = (gi.getX(j) as number) + vo
      io += gi.count
    }
    vo += p.count
    g.geo.dispose()
  }
  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  if (col) merged.setAttribute("color", new THREE.BufferAttribute(col, 3))
  merged.setIndex(new THREE.BufferAttribute(idx, 1))
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

type PalmCacheEntry = { mats: PalmTemplateMaterials; variants: Map<number, PalmTemplateParts> }

const PALM_TEMPLATE_CACHE = new WeakMap<THREE.Material, PalmCacheEntry>()

function palmCache(owner: THREE.Material): PalmCacheEntry {
  const cached = PALM_TEMPLATE_CACHE.get(owner)
  if (cached) return cached
  const barkTex = createBarkTextures()
  const bark = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.02,
    userData: { palmOwner: owner },
  })
  const crownShaft = new THREE.MeshStandardMaterial({ color: 0x5c6d3b, roughness: 0.82, metalness: 0.02, userData: { palmOwner: owner } })
  const rachis = new THREE.MeshStandardMaterial({ color: 0x6f8b38, roughness: 0.65, metalness: 0.04, userData: { palmOwner: owner } })
  const leaflets = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.52, metalness: 0.05, userData: { palmOwner: owner } })
  const coconuts = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.03, userData: { palmOwner: owner } })
  const entry: PalmCacheEntry = {
    mats: { bark, crownShaft, rachis, leaflets, coconuts },
    variants: new Map(),
  }
  PALM_TEMPLATE_CACHE.set(owner, entry)
  return entry
}

function buildPalmTrunk(height: number, curveStrength: number, rng: () => number): THREE.BufferGeometry {
  const leanAngle = (rng() - 0.5) * 0.65
  const dirX = Math.cos(leanAngle)
  const dirZ = Math.sin(leanAngle)
  const p0 = new THREE.Vector3(0, -0.05, 0)
  const p1 = new THREE.Vector3(dirX * curveStrength * 1.1, height * 0.34, dirZ * curveStrength * 1.1)
  const p2 = new THREE.Vector3(dirX * curveStrength * 2.35, height * 0.72, dirZ * curveStrength * 2.35)
  const p3 = new THREE.Vector3(dirX * curveStrength * 1.95, height, dirZ * curveStrength * 1.95)
  const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3)
  const tubularSegs = 18
  const radialSegs = 7
  const frames = curve.computeFrenetFrames(tubularSegs, false)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const ringFreq = Math.floor(height * 3.4)
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs
    const pt = curve.getPointAt(t)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    const flare = Math.pow(1 - t, 5.2) * 0.34
    const baseRadius = THREE.MathUtils.lerp(0.3, 0.145, Math.pow(t, 0.8)) + flare
    const ringWave = Math.sin(t * ringFreq * Math.PI * 2)
    const ringOffset = ringWave * 0.018 * (0.65 + 0.35 * (1 - t))
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs
      const theta = v * Math.PI * 2
      const r = baseRadius + ringOffset + Math.sin(theta * 3 + t * 14) * 0.008
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      positions.push(
        pt.x + (N.x * cosT + B.x * sinT) * r,
        pt.y + (N.y * cosT + B.y * sinT) * r,
        pt.z + (N.z * cosT + B.z * sinT) * r
      )
      uvs.push(v, t)
    }
  }
  const stride = radialSegs + 1
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      indices.push(a, b, d, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const pieces: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [{ geo, matrix: new THREE.Matrix4() }]
  const identity = new THREE.Quaternion()
  const one = new THREE.Vector3(1, 1, 1)
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + rng() * 0.4
    const rootGeo = new THREE.SphereGeometry(0.22 + rng() * 0.1, 5, 3)
    rootGeo.scale(1.4, 0.45, 0.85)
    pieces.push({
      geo: rootGeo,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(ang) * 0.34, 0.04, Math.sin(ang) * 0.34),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ang, 0)),
        one
      ),
    })
  }
  const topPos = curve.getPointAt(1)
  const topTan = curve.getTangentAt(1)
  const topQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), topTan)
  const crownQuat = topQuat.clone().slerp(identity, 0.65)
  const csGeo = new THREE.CylinderGeometry(0.18, 0.155, 0.65, 8)
  pieces.push({
    geo: csGeo,
    matrix: new THREE.Matrix4().compose(new THREE.Vector3(topPos.x, topPos.y + 0.16, topPos.z), crownQuat, one),
  })
  const merged = mergeParts(pieces)
  merged.userData.crownPos = topPos
  merged.userData.crownQuat = crownQuat
  return merged
}

type FrondColors = { tint: THREE.Color; tip: THREE.Color }

function buildPalmFrond(
  length: number,
  droop: number,
  arch: number,
  colors: FrondColors,
  rng: () => number
): { rachis: THREE.BufferGeometry; leaf: THREE.BufferGeometry } {
  const segs = 11
  const rachisPoints: THREE.Vector3[] = []
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const z = t * length
    const y = Math.sin(t * Math.PI * 0.82) * arch - Math.pow(t, 2.05) * droop
    rachisPoints.push(new THREE.Vector3(0, y, z))
  }
  const rachisCurve = new THREE.CatmullRomCurve3(rachisPoints)
  const rachisGeo = new THREE.TubeGeometry(rachisCurve, 5, 0.028, 3, false)
  const rPos = rachisGeo.attributes.position
  for (let i = 0; i < rPos.count; i++) {
    const vz = rPos.getZ(i)
    const t = THREE.MathUtils.clamp(vz / length, 0, 1)
    const center = rachisCurve.getPointAt(t)
    const scale = THREE.MathUtils.lerp(1.25, 0.18, t)
    rPos.setX(i, center.x + (rPos.getX(i) - center.x) * scale)
    rPos.setY(i, center.y + (rPos.getY(i) - center.y) * scale)
  }
  rachisGeo.computeVertexNormals()

  const positions: number[] = []
  const colorData: number[] = []
  const indices: number[] = []
  let vOffset = 0
  const pairCount = 7
  const tmpColor = new THREE.Color()
  for (let i = 0; i < pairCount; i++) {
    const t = 0.12 + (i / (pairCount - 1)) * 0.86
    const basePt = rachisCurve.getPointAt(t)
    const tan = rachisCurve.getTangentAt(t)
    const env = Math.sin(Math.pow(t, 0.85) * Math.PI)
    const leafletLen = (0.42 + env * 1.15) * (length / 4.2) * (0.9 + rng() * 0.18)
    const leafletWidth = 0.045 + env * 0.048
    const leafletDroop = 0.25 + t * 0.55 + (1 - env) * 0.1
    tmpColor.copy(colors.tint).lerp(colors.tip, t * 0.65 + (rng() - 0.5) * 0.08)
    for (let side = -1; side <= 1; side += 2) {
      const forwardAngle = THREE.MathUtils.lerp(0.68, 0.22, t)
      const dir = new THREE.Vector3(side * Math.sin(forwardAngle), 0.14 - t * 0.08, Math.cos(forwardAngle)).normalize()
      dir.y += tan.y * 0.35
      dir.normalize()
      const s0 = basePt.clone()
      const s1 = s0.clone().addScaledVector(dir, leafletLen * 0.42)
      s1.y += 0.06 - leafletDroop * 0.12
      const s2 = s0.clone().addScaledVector(dir, leafletLen * 0.78)
      s2.y -= leafletDroop * 0.38
      const s3 = s0.clone().addScaledVector(dir, leafletLen)
      s3.y -= leafletDroop * 0.78
      const sidePerp = new THREE.Vector3(-dir.z, 0, dir.x).normalize()
      const w1 = leafletWidth
      const w2 = leafletWidth * 0.62
      const pts = [
        s0,
        s1.clone().addScaledVector(sidePerp, w1).add(new THREE.Vector3(0, -0.025, 0)),
        s1.clone().add(new THREE.Vector3(0, 0.02, 0)),
        s1.clone().addScaledVector(sidePerp, -w1).add(new THREE.Vector3(0, -0.025, 0)),
        s2.clone().addScaledVector(sidePerp, w2).add(new THREE.Vector3(0, -0.02, 0)),
        s2.clone().add(new THREE.Vector3(0, 0.014, 0)),
        s2.clone().addScaledVector(sidePerp, -w2).add(new THREE.Vector3(0, -0.02, 0)),
        s3,
      ]
      for (const p of pts) {
        positions.push(p.x, p.y, p.z)
        colorData.push(tmpColor.r, tmpColor.g, tmpColor.b)
      }
      const b = vOffset
      indices.push(
        b + 0, b + 1, b + 2,
        b + 0, b + 2, b + 3,
        b + 1, b + 4, b + 5,
        b + 1, b + 5, b + 2,
        b + 2, b + 5, b + 6,
        b + 2, b + 6, b + 3,
        b + 4, b + 7, b + 5,
        b + 5, b + 7, b + 6
      )
      vOffset += 8
    }
  }
  const leafGeo = new THREE.BufferGeometry()
  leafGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  leafGeo.setAttribute("color", new THREE.Float32BufferAttribute(colorData, 3))
  leafGeo.setIndex(indices)
  leafGeo.computeVertexNormals()
  return { rachis: rachisGeo, leaf: leafGeo }
}

function buildPalmCoconuts(rng: () => number): THREE.BufferGeometry {
  const count = 4 + Math.floor(rng() * 3)
  const coconutColors = [0x6e7c34, 0x5f6b2c, 0x7c5330, 0x694528, 0x80873c]
  const pieces: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = []
  const one = new THREE.Vector3(1, 1, 1)
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.45
    const cGeo = new THREE.SphereGeometry(0.145 + rng() * 0.025, 6, 4)
    cGeo.scale(0.92, 1.18, 0.92)
    const color = new THREE.Color(coconutColors[Math.floor(rng() * coconutColors.length)])
    const attr = new Float32Array(cGeo.attributes.position.count * 3)
    for (let j = 0; j < cGeo.attributes.position.count; j++) {
      attr[j * 3] = color.r
      attr[j * 3 + 1] = color.g
      attr[j * 3 + 2] = color.b
    }
    cGeo.setAttribute("color", new THREE.BufferAttribute(attr, 3))
    pieces.push({
      geo: cGeo,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(
          Math.cos(ang) * (0.21 + rng() * 0.06),
          -0.08 - rng() * 0.14,
          Math.sin(ang) * (0.21 + rng() * 0.06)
        ),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5)),
        one
      ),
    })
  }
  return mergeParts(pieces)
}

const PALM_VARIANT_SEEDS = [4219, 7331, 9103]

function buildPalmVariant(seed: number): PalmTemplateParts {
  const rng = createRng(seed)
  const height = 9.2
  const curveStrength = 0.55
  const trunk = buildPalmTrunk(height, curveStrength, rng)
  const crownPos = (trunk.userData.crownPos as THREE.Vector3).clone()
  const crownQuat = (trunk.userData.crownQuat as THREE.Quaternion).clone()
  const crownMatrix = new THREE.Matrix4().compose(crownPos, crownQuat, new THREE.Vector3(1, 1, 1))

  const leafPieces: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = []
  const rachisPieces: Array<{ geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = []
  const goldenAngle = 2.3999632297
  const count = 12
  const lowerColor = new THREE.Color(0x6d9932)
  const midColor = new THREE.Color(0x2f8737)
  const upperColor = new THREE.Color(0x52b043)
  const tipWarm = new THREE.Color(0x8fa83b)
  const tipLush = new THREE.Color(0x479e3e)
  const one = new THREE.Vector3(1, 1, 1)
  const tmpE = new THREE.Euler()
  const tmpQ = new THREE.Quaternion()
  const tmpV = new THREE.Vector3()

  for (let i = 0; i < count; i++) {
    const layerT = i / Math.max(1, count - 1)
    const yaw = i * goldenAngle + (rng() - 0.5) * 0.18
    const length = THREE.MathUtils.lerp(4.4, 3.0, Math.pow(layerT, 1.3)) + (rng() - 0.5) * 0.35
    const arch = THREE.MathUtils.lerp(0.85, 1.15, layerT)
    const droop = THREE.MathUtils.lerp(2.45, 0.72, layerT)
    const pitch = THREE.MathUtils.lerp(0.18, -0.78, layerT) + (rng() - 0.5) * 0.08
    const baseCol = new THREE.Color()
    const tipCol = new THREE.Color()
    if (layerT < 0.35) {
      baseCol.copy(lowerColor).lerp(midColor, layerT / 0.35)
      tipCol.copy(tipWarm)
    } else {
      baseCol.copy(midColor).lerp(upperColor, (layerT - 0.35) / 0.65)
      tipCol.copy(tipLush)
    }
    const frond = buildPalmFrond(length, droop, arch, { tint: baseCol, tip: tipCol }, rng)
    tmpE.set(pitch, yaw, 0, "YXZ")
    tmpQ.setFromEuler(tmpE)
    tmpV.set(0, 0.25 + layerT * 0.22, 0)
    const local = new THREE.Matrix4().compose(tmpV.clone(), tmpQ.clone(), one)
    const place = new THREE.Matrix4().multiplyMatrices(crownMatrix, local)
    leafPieces.push({ geo: frond.leaf, matrix: place })
    rachisPieces.push({ geo: frond.rachis, matrix: place })
  }
  const coconutGeo = buildPalmCoconuts(rng)
  const coconutPlace = new THREE.Matrix4().multiplyMatrices(
    crownMatrix,
    new THREE.Matrix4().compose(new THREE.Vector3(0, 0.25, 0), new THREE.Quaternion(), one)
  )
  return {
    trunk: mergeParts([{ geo: trunk, matrix: new THREE.Matrix4() }]),
    crown: mergeParts(leafPieces),
    rachis: mergeParts(rachisPieces),
    coconuts: mergeParts([{ geo: coconutGeo, matrix: coconutPlace }]),
  }
}

export function palmTemplateFor(owner: THREE.Material, variant: PalmVariant): PalmTemplate {
  const entry = palmCache(owner)
  let parts = entry.variants.get(variant)
  if (!parts) {
    parts = buildPalmVariant(PALM_VARIANT_SEEDS[variant] ?? PALM_VARIANT_SEEDS[0])
    entry.variants.set(variant, parts)
  }
  return { parts, mats: entry.mats }
}

export function palmMaterialsFor(owner: THREE.Material): PalmTemplateMaterials {
  return palmCache(owner).mats
}
