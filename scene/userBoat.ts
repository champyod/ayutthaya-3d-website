// Ported from M6/Ayutthaya/design/ayutthaya_river_boat_3d.html buildAyutthayaBoat(options) and its
// procedural canvas textures (createRng, heightsToNormalMap, createTeakDeckTextures, createHullTextures,
// createSailTexture). Textures are built once and shared between instances.
import * as THREE from "three"

function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function heightsToNormalMap(heights: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D
  const img = ctx.createImageData(size, size)
  const at = (x: number, y: number) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) -
        (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) -
        (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))
      const nx = -dx * strength
      const ny = -dy * strength
      const nz = 1.0
      const inv = 1 / (Math.hypot(nx, ny, nz) || 1)
      const idx = (y * size + x) * 4
      img.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      img.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      img.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

type TeakDeckTextures = { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture }

function buildTeakDeckTextures(): TeakDeckTextures {
  const s = 512
  const rng = createRng(104)
  const cC = document.createElement("canvas")
  cC.width = s
  cC.height = s
  const ctx = cC.getContext("2d") as CanvasRenderingContext2D
  const rC = document.createElement("canvas")
  rC.width = s
  rC.height = s
  const rCtx = rC.getContext("2d") as CanvasRenderingContext2D
  const heights = new Float32Array(s * s)

  const planks = 8
  const pw = s / planks
  for (let p = 0; p < planks; p++) {
    const x0 = p * pw
    const tone = (rng() - 0.5) * 24
    ctx.fillStyle = `rgb(${128 + tone}, ${88 + tone * 0.72}, ${58 + tone * 0.45})`
    ctx.fillRect(x0, 0, pw, s)
    rCtx.fillStyle = `rgb(${180 + (rng() - 0.5) * 30}, ${180 + (rng() - 0.5) * 30}, ${180 + (rng() - 0.5) * 30})`
    rCtx.fillRect(x0, 0, pw, s)

    for (let g = 0; g < 26; g++) {
      const gx = x0 + 2 + rng() * (pw - 4)
      ctx.strokeStyle = `rgba(${70 + rng() * 35}, ${45 + rng() * 20}, ${28 + rng() * 14}, ${0.18 + rng() * 0.2})`
      ctx.lineWidth = 0.8 + rng() * 1.4
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.bezierCurveTo(gx + (rng() - 0.5) * 4, s * 0.33, gx + (rng() - 0.5) * 4, s * 0.66, gx, s)
      ctx.stroke()
    }
    ctx.fillStyle = "#241810"
    ctx.fillRect(x0, 0, 2.5, s)
    for (let ny = 48; ny < s; ny += 128) {
      ctx.fillStyle = "#332216"
      ctx.beginPath()
      ctx.arc(x0 + pw * 0.22, ny, 2.2, 0, Math.PI * 2)
      ctx.arc(x0 + pw * 0.78, ny, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const inSeam = (x % pw) < 3.0
      heights[y * s + x] = inSeam ? 0.12 : 0.65 + Math.sin(x * 0.6 + y * 0.04) * 0.12 + (rng() - 0.5) * 0.08
    }
  }
  const map = new THREE.CanvasTexture(cC)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  const roughnessMap = new THREE.CanvasTexture(rC)
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping
  const normalMap = heightsToNormalMap(heights, s, 2.4)
  return { map, roughnessMap, normalMap }
}

function buildHullTexture(): THREE.CanvasTexture {
  const s = 512
  const rng = createRng(212)
  const cC = document.createElement("canvas")
  cC.width = s
  cC.height = s
  const ctx = cC.getContext("2d") as CanvasRenderingContext2D
  const grad = ctx.createLinearGradient(0, 0, 0, s)
  grad.addColorStop(0.0, "#7c3c27")
  grad.addColorStop(0.32, "#693221")
  grad.addColorStop(0.55, "#3b2418")
  grad.addColorStop(1.0, "#1f1510")
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, s, s)

  for (let y = 0; y < s; y += 32) {
    ctx.fillStyle = "rgba(20, 12, 8, 0.55)"
    ctx.fillRect(0, y, s, 2)
    ctx.fillStyle = "rgba(180, 130, 95, 0.09)"
    ctx.fillRect(0, y + 2, s, 2)
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * s
    const y = rng() * s
    ctx.fillStyle = `rgba(${130 + rng() * 40}, ${85 + rng() * 35}, ${55 + rng() * 25}, ${rng() * 0.14})`
    ctx.fillRect(x, y, 8 + rng() * 28, 1.5 + rng() * 2)
  }
  ctx.fillStyle = "rgba(42, 108, 102, 0.75)"
  ctx.fillRect(0, 26, s, 14)
  ctx.fillStyle = "rgba(218, 178, 92, 0.65)"
  ctx.fillRect(0, 42, s, 4)

  const map = new THREE.CanvasTexture(cC)
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function buildSailTexture(): THREE.CanvasTexture {
  const s = 512
  const rng = createRng(309)
  const cC = document.createElement("canvas")
  cC.width = s
  cC.height = s
  const ctx = cC.getContext("2d") as CanvasRenderingContext2D
  ctx.fillStyle = "#efe2c6"
  ctx.fillRect(0, 0, s, s)

  ctx.fillStyle = "rgba(165, 136, 98, 0.10)"
  for (let i = 0; i < s; i += 4) {
    ctx.fillRect(i, 0, 1, s)
    ctx.fillRect(0, i, s, 1)
  }
  for (let y = 85; y < s; y += 85) {
    ctx.fillStyle = "rgba(128, 98, 66, 0.35)"
    ctx.fillRect(0, y, s, 4)
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = "rgba(92, 68, 44, 0.45)"
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(0, y + 2)
    ctx.lineTo(s, y + 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.fillStyle = "rgba(195, 168, 126, 0.65)"
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(64, 0); ctx.lineTo(0, 64); ctx.fill()
  ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(s - 64, 0); ctx.lineTo(s, 64); ctx.fill()
  ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(64, s); ctx.lineTo(0, s - 64); ctx.fill()
  ctx.beginPath(); ctx.moveTo(s, s); ctx.lineTo(s - 64, s); ctx.lineTo(s, s - 64); ctx.fill()

  for (let i = 0; i < 40; i++) {
    const x = rng() * s
    const y = rng() * s
    const r = 20 + rng() * 65
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    g.addColorStop(0, `rgba(170, 134, 88, ${rng() * 0.1})`)
    g.addColorStop(1, "rgba(170, 134, 88, 0)")
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  const map = new THREE.CanvasTexture(cC)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

type SharedBoatTextures = {
  deck: TeakDeckTextures
  hullMap: THREE.CanvasTexture
  sailMap: THREE.CanvasTexture
}

let sharedTextures: SharedBoatTextures | null = null

function boatTextures(): SharedBoatTextures {
  if (!sharedTextures) {
    sharedTextures = {
      deck: buildTeakDeckTextures(),
      hullMap: buildHullTexture(),
      sailMap: buildSailTexture(),
    }
  }
  return sharedTextures
}

export const BOAT_EYE_HEIGHT = 0.22 + 0.68 + 1.55

export type AyutthayaBoat = {
  group: THREE.Group
  lanterns: THREE.PointLight[]
  update: (t: number, windStrength: number, rudderAngle: number) => void
  dispose: () => void
}

function hullPoint(u: number, v: number): { x: number; y: number; z: number } {
  const len = 7.8
  const halfL = len / 2
  const z = halfL - u * len
  const beamProfile = Math.sin(Math.PI * Math.pow(u, 0.98))
  const halfBeam = 0.94 * Math.pow(Math.max(0.001, beamProfile), 0.72)
  const sheer = 0.56 + Math.pow(Math.abs(u - 0.5) * 2.0, 2.15) * 0.48 + (u > 0.5 ? (u - 0.5) * 0.22 : 0)
  const depth = -0.34 * beamProfile - 0.04
  const side = Math.abs(v)
  const x = Math.sign(v) * halfBeam * Math.pow(side, 0.62)
  const y = THREE.MathUtils.lerp(depth, sheer, Math.pow(side, 1.45))
  return { x, y, z }
}

export function buildAyutthayaBoat(): AyutthayaBoat {
  const group = new THREE.Group()
  const disposables: Array<{ dispose(): void }> = []
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { disposables.push(g); return g }
  const trackMat = <T extends THREE.Material>(m: T): T => { disposables.push(m); return m }

  const tex = boatTextures()
  const deckTex = tex.deck
  const hullMap = tex.hullMap
  const sailMap = tex.sailMap

  const deckMat = trackMat(new THREE.MeshStandardMaterial({
    map: deckTex.map,
    normalMap: deckTex.normalMap,
    roughnessMap: deckTex.roughnessMap,
    roughness: 0.85,
    metalness: 0.04,
  }))
  const hullMat = trackMat(new THREE.MeshStandardMaterial({
    map: hullMap,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  }))
  const teakDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b2a19, roughness: 0.76, metalness: 0.04 }))
  const teakTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f3922, roughness: 0.68, metalness: 0.05 }))
  const ropeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b7e52, roughness: 0.94, metalness: 0.0 }))
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc29243, roughness: 0.36, metalness: 0.82 }))

  const uSegs = 28
  const vSegs = 12
  const hPos: number[] = []
  const hUvs: number[] = []
  const hIdx: number[] = []
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs
    for (let j = 0; j <= vSegs; j++) {
      const v = (j / vSegs) * 2 - 1
      const p = hullPoint(u, v)
      hPos.push(p.x, p.y, p.z)
      hUvs.push(u, 1 - Math.abs(v))
    }
  }
  const stride = vSegs + 1
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      hIdx.push(a, d, b, b, d, c)
    }
  }
  const hullGeo = trackGeo(new THREE.BufferGeometry())
  hullGeo.setAttribute("position", new THREE.Float32BufferAttribute(hPos, 3))
  hullGeo.setAttribute("uv", new THREE.Float32BufferAttribute(hUvs, 2))
  hullGeo.setIndex(hIdx)
  hullGeo.computeVertexNormals()
  const hullMesh = new THREE.Mesh(hullGeo, hullMat)
  hullMesh.castShadow = true
  hullMesh.receiveShadow = true
  group.add(hullMesh)

  const deckShape = new THREE.Shape()
  for (let i = 0; i <= 24; i++) {
    const u = 0.08 + (i / 24) * 0.84
    const p = hullPoint(u, 0.82)
    if (i === 0) deckShape.moveTo(p.x, -p.z)
    else deckShape.lineTo(p.x, -p.z)
  }
  for (let i = 24; i >= 0; i--) {
    const u = 0.08 + (i / 24) * 0.84
    const p = hullPoint(u, -0.82)
    deckShape.lineTo(p.x, -p.z)
  }
  deckShape.closePath()
  const deckGeo = trackGeo(new THREE.ShapeGeometry(deckShape, 12))
  deckGeo.rotateX(-Math.PI / 2)
  const deckMesh = new THREE.Mesh(deckGeo, deckMat)
  deckMesh.position.y = 0.22
  deckMesh.receiveShadow = true
  group.add(deckMesh)

  for (const side of [-1, 1]) {
    const railPts: THREE.Vector3[] = []
    for (let i = 0; i <= 24; i++) {
      const p = hullPoint(i / 24, side)
      railPts.push(new THREE.Vector3(p.x, p.y + 0.03, p.z))
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts)
    const railGeo = trackGeo(new THREE.TubeGeometry(railCurve, 28, 0.055, 8, false))
    const rail = new THREE.Mesh(railGeo, teakTrimMat)
    rail.castShadow = true
    rail.receiveShadow = true
    group.add(rail)
  }

  for (let u = 0.14; u <= 0.86; u += 0.10) {
    const ribPts: THREE.Vector3[] = []
    for (let j = -5; j <= 5; j++) {
      const p = hullPoint(u, j / 5)
      ribPts.push(new THREE.Vector3(p.x * 0.96, p.y + 0.02, p.z))
    }
    const ribGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 14, 0.028, 6, false))
    const rib = new THREE.Mesh(ribGeo, teakDarkMat)
    rib.receiveShadow = true
    group.add(rib)
  }

  for (const u of [0.24, 0.50, 0.74]) {
    const pL = hullPoint(u, -0.92)
    const pR = hullPoint(u, 0.92)
    const width = Math.max(0.5, (pR.x - pL.x) - 0.06)
    const benchGeo = trackGeo(new THREE.BoxGeometry(width, 0.055, 0.34))
    const bench = new THREE.Mesh(benchGeo, deckMat)
    bench.position.set(0, Math.min(pL.y, 0.56), pL.z)
    bench.castShadow = true
    bench.receiveShadow = true
    group.add(bench)
  }

  const foreGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.85))
  const foreDeck = new THREE.Mesh(foreGeo, teakTrimMat)
  foreDeck.position.set(0, 0.68, -2.95)
  foreDeck.receiveShadow = true
  group.add(foreDeck)

  const bowPts = [
    new THREE.Vector3(0, 0.25, -3.55),
    new THREE.Vector3(0, 0.85, -3.88),
    new THREE.Vector3(0, 1.48, -4.08),
    new THREE.Vector3(0, 1.98, -4.22),
  ]
  const bowGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bowPts), 16, 0.082, 8, false))
  const bowPost = new THREE.Mesh(bowGeo, teakDarkMat)
  bowPost.castShadow = true
  group.add(bowPost)
  const finialGeo = trackGeo(new THREE.ConeGeometry(0.078, 0.28, 8))
  const finial = new THREE.Mesh(finialGeo, brassMat)
  finial.position.set(0, 2.08, -4.24)
  finial.rotation.x = -0.22
  finial.castShadow = true
  group.add(finial)

  const sternPts = [
    new THREE.Vector3(0, 0.22, 3.55),
    new THREE.Vector3(0, 0.85, 3.85),
    new THREE.Vector3(0, 1.42, 4.02),
  ]
  const sternPost = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sternPts), 12, 0.072, 8, false)), teakDarkMat)
  sternPost.castShadow = true
  group.add(sternPost)

  const garlandGroup = new THREE.Group()
  garlandGroup.position.set(0, 1.56, -4.08)
  const marigoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffa619, roughness: 0.78 }))
  const marigoldBright = trackMat(new THREE.MeshStandardMaterial({ color: 0xffcf2e, roughness: 0.75 }))
  const jasmineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.7 }))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const bead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.044, 7, 6)), i % 2 === 0 ? marigoldMat : marigoldBright)
    bead.position.set(Math.sin(a) * 0.135, Math.cos(a) * 0.11 - 0.04, 0.07 + Math.sin(a) * 0.03)
    garlandGroup.add(bead)
  }
  for (const s of [-0.04, 0.04]) {
    const tail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.032, 0.24, 6)), jasmineMat)
    tail.position.set(s, -0.22, 0.09)
    garlandGroup.add(tail)
  }
  group.add(garlandGroup)

  const ribbonUniforms = { uTime: { value: 0 }, uWind: { value: 0.58 } }
  const ribbonColors = [0xd62828, 0xf7b801, 0x2a9d4f, 0xd81b60, 0xf26419]
  const ribbonGroup = new THREE.Group()
  ribbonGroup.position.set(0, 1.52, -4.05)
  ribbonColors.forEach((hex, idx) => {
    const rGeo = trackGeo(new THREE.PlaneGeometry(0.075, 0.78 + (idx % 2) * 0.16, 2, 12))
    rGeo.translate(0, -0.40, 0)
    const rMat = trackMat(new THREE.MeshStandardMaterial({
      color: hex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      roughness: 0.45,
    }))
    rMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = ribbonUniforms.uTime
      shader.uniforms.uWind = ribbonUniforms.uWind
      shader.uniforms.uPhase = { value: idx * 1.37 }
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uWind; uniform float uPhase;")
        .replace("#include <begin_vertex>", `
          #include <begin_vertex>
          float drop = clamp(-transformed.y / 0.85, 0.0, 1.0);
          float wave = sin(uTime * 5.2 + transformed.y * 9.0 + uPhase) * 0.14 * (0.4 + uWind);
          transformed.z += drop * (0.34 + 0.35 * uWind) + wave * drop;
          transformed.x += cos(uTime * 3.8 + transformed.y * 6.0 + uPhase) * 0.06 * drop;
        `)
    }
    const strip = new THREE.Mesh(rGeo, rMat)
    strip.position.set((idx - 2) * 0.048, -Math.abs(idx - 2) * 0.02, 0.02)
    strip.rotation.y = (idx - 2) * 0.25
    ribbonGroup.add(strip)
  })
  group.add(ribbonGroup)

  const bracketGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6))
  const bracket = new THREE.Mesh(bracketGeo, teakDarkMat)
  bracket.position.set(0.46, 0.96, -2.92)
  group.add(bracket)
  const lanternGroup = new THREE.Group()
  lanternGroup.position.set(0.46, 1.08, -2.92)
  lanternGroup.add(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.04, 8)), brassMat))
  const glassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xff9f38,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
  }))
  const lGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.14, 8)), glassMat)
  lGlass.position.y = -0.09
  lanternGroup.add(lGlass)
  const lCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.078, 0.06, 8)), brassMat)
  lCap.position.y = 0.04
  lanternGroup.add(lCap)
  const lanternLight = new THREE.PointLight(0xffaa4d, 1.6, 8.5, 1.6)
  lanternLight.position.y = -0.08
  lanternGroup.add(lanternLight)
  group.add(lanternGroup)

  const coilGroup = new THREE.Group()
  coilGroup.position.set(-0.22, 0.72, -2.85)
  for (let r = 0.09; r <= 0.20; r += 0.036) {
    const torus = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, 0.017, 6, 18)), ropeMat)
    torus.rotation.x = Math.PI / 2
    torus.position.y = (0.20 - r) * 0.12
    coilGroup.add(torus)
  }
  group.add(coilGroup)

  const cleat = new THREE.Group()
  cleat.position.set(0.24, 0.73, -2.76)
  const cStem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.08, 0.05)), teakDarkMat)
  const cTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.04, 0.055)), teakDarkMat)
  cTop.position.y = 0.045
  cleat.add(cStem, cTop)
  group.add(cleat)

  const oarGroup = new THREE.Group()
  oarGroup.position.set(-0.70, 0.48, -0.5)
  oarGroup.rotation.set(0.06, 0.04, 0.12)
  const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 6)), teakTrimMat)
  shaft.rotation.x = Math.PI / 2
  const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.018, 0.56)), teakTrimMat)
  blade.position.z = -1.25
  oarGroup.add(shaft, blade)
  group.add(oarGroup)

  const jarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa45232, roughness: 0.78 }))
  const jar = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 12, 10)), jarMat)
  jar.scale.set(1, 1.15, 1)
  jar.position.set(0.50, 0.40, -1.55)
  jar.castShadow = true
  group.add(jar)

  const basketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa5834e, roughness: 0.92 }))
  const basket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.13, 0.22, 10)), basketMat)
  basket.position.set(-0.46, 0.34, -1.45)
  basket.castShadow = true
  group.add(basket)

  const rudderPivot = new THREE.Group()
  rudderPivot.position.set(0, 0.45, 3.65)
  const rudBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.95, 0.36)), teakDarkMat)
  rudBlade.position.set(0, -0.46, 0.18)
  const tiller = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.055, 1.15)), teakTrimMat)
  tiller.position.set(0, 0.44, -0.52)
  tiller.rotation.x = 0.12
  rudderPivot.add(rudBlade, tiller)
  group.add(rudderPivot)

  const sailRig = new THREE.Group()
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.072, 4.9, 10)), teakDarkMat)
  mast.position.set(0.32, 2.55, -0.95)
  mast.rotation.z = -0.08
  mast.rotation.x = -0.04
  mast.castShadow = true
  sailRig.add(mast)

  const sailPivot = new THREE.Group()
  sailPivot.position.set(0.45, 2.65, -0.95)
  sailPivot.rotation.y = 0.56

  const sailUniforms = { uTime: { value: 0 }, uWind: { value: 0.58 } }
  const sailGeo = trackGeo(new THREE.PlaneGeometry(2.85, 2.35, 18, 16))
  sailGeo.translate(1.42, 1.05, 0)
  const sailMat = trackMat(new THREE.MeshStandardMaterial({
    map: sailMap,
    side: THREE.DoubleSide,
    roughness: 0.78,
    emissive: 0xffe0aa,
    emissiveIntensity: 0.14,
  }))
  sailMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sailUniforms.uTime
    shader.uniforms.uWind = sailUniforms.uWind
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uWind;")
      .replace("#include <begin_vertex>", `
        #include <begin_vertex>
        float u = clamp(transformed.x / 2.85, 0.0, 1.0);
        float v = clamp((transformed.y + 0.12) / 2.35, 0.0, 1.0);
        float belly = sin(u * 3.14159) * sin(v * 3.14159) * (0.34 + 0.42 * uWind);
        float ripple = sin(uTime * 3.0 + u * 5.0 + v * 3.5) * 0.055 * uWind * u;
        transformed.z -= (belly + ripple);
      `)
  }
  const sailMesh = new THREE.Mesh(sailGeo, sailMat)
  sailMesh.castShadow = true
  sailMesh.receiveShadow = true
  sailPivot.add(sailMesh)

  const boom = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 3.0, 7)), teakTrimMat)
  boom.rotation.z = Math.PI / 2
  boom.position.set(1.46, -0.10, 0)
  const yard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 3.05, 7)), teakTrimMat)
  yard.rotation.z = Math.PI / 2 - 0.14
  yard.position.set(1.46, 2.28, 0)
  sailPivot.add(boom, yard)
  sailRig.add(sailPivot)

  const lineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x7c6240 }))
  const addLine = (p1: THREE.Vector3, p2: THREE.Vector3) => {
    const lGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([p1, p2]))
    sailRig.add(new THREE.Line(lGeo, lineMat))
  }
  addLine(new THREE.Vector3(0.51, 4.90, -1.04), new THREE.Vector3(0, 1.65, -4.06))
  addLine(new THREE.Vector3(0.51, 4.85, -1.04), new THREE.Vector3(-0.88, 0.62, -0.60))
  addLine(new THREE.Vector3(0.51, 4.85, -1.04), new THREE.Vector3(0.88, 0.62, -0.60))
  addLine(new THREE.Vector3(2.45, 2.55, 0.28), new THREE.Vector3(0.84, 0.64, 1.85))
  sailRig.visible = false // Open Boat mode: no sail/mast rig
  group.add(sailRig)

  const canopyRig = new THREE.Group()
  const awningMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x26422c,
    side: THREE.DoubleSide,
    roughness: 0.88,
  }))
  const aGeo = trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 3.1, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72))
  aGeo.rotateX(Math.PI / 2)
  const awning = new THREE.Mesh(aGeo, awningMat)
  awning.position.set(0, 1.68, 0.35)
  awning.scale.set(0.95, 0.78, 1)
  awning.castShadow = true
  canopyRig.add(awning)
  for (const sx of [-0.76, 0.76]) {
    for (const sz of [-1.05, 1.75]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 1.75, 6)), teakDarkMat)
      post.position.set(sx, 1.38, sz)
      canopyRig.add(post)
    }
  }
  canopyRig.visible = false
  group.add(canopyRig)

  return {
    group,
    lanterns: [lanternLight],
    update(t: number, windStrength: number, rudderAngle: number) {
      ribbonUniforms.uTime.value = t
      ribbonUniforms.uWind.value = windStrength
      sailUniforms.uTime.value = t
      sailUniforms.uWind.value = windStrength
      rudderPivot.rotation.y = -rudderAngle * 0.55
      sailPivot.rotation.y = 0.56 + rudderAngle * 0.14
    },
    dispose() {
      for (const d of disposables) d.dispose()
    },
  }
}
