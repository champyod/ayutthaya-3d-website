// Pass C/E procedural textures and shared materials for the R3 realism layer (no module-level canvas access).
// Texture generators ported from the reference build section 7B (createSoftMistTexture) and section 10 (halo sprite).
import * as THREE from "three"

export type R3Materials = {
  mistTex: THREE.CanvasTexture
  mistMat: THREE.MeshBasicMaterial
  haloTex: THREE.CanvasTexture
  birdWingMat: THREE.MeshStandardMaterial
  duskMoteMat: THREE.PointsMaterial
  sailMapTan: THREE.CanvasTexture
}

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D canvas context unavailable")
  return ctx
}

export function createSoftMistTexture(): THREE.CanvasTexture {
  const S = 256
  const c = document.createElement("canvas")
  c.width = c.height = S
  const ctx = require2d(c)
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 6, S * 0.5, S * 0.5, S * 0.49)
  g.addColorStop(0.0, "rgba(255, 246, 232, 0.52)")
  g.addColorStop(0.42, "rgba(248, 234, 214, 0.24)")
  g.addColorStop(0.76, "rgba(240, 222, 198, 0.06)")
  g.addColorStop(1.0, "rgba(240, 222, 198, 0.0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createHaloGlowTexture(): THREE.CanvasTexture {
  const S = 128
  const hc = document.createElement("canvas")
  hc.width = hc.height = S
  const hCtx = require2d(hc)
  const hg = hCtx.createRadialGradient(S * 0.5, S * 0.5, 2, S * 0.5, S * 0.5, S * 0.48)
  hg.addColorStop(0.0, "rgba(255, 236, 178, 0.92)")
  hg.addColorStop(0.28, "rgba(255, 172, 74, 0.44)")
  hg.addColorStop(0.68, "rgba(232, 104, 36, 0.10)")
  hg.addColorStop(1.0, "rgba(232, 104, 36, 0.0)")
  hCtx.fillStyle = hg
  hCtx.fillRect(0, 0, S, S)
  const haloTex = new THREE.CanvasTexture(hc)
  haloTex.colorSpace = THREE.SRGBColorSpace
  return haloTex
}

export function createR3Materials(sailMapTan: THREE.CanvasTexture): R3Materials {
  const mistTex = createSoftMistTexture()
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.NormalBlending,
  })
  const birdWingMat = new THREE.MeshStandardMaterial({
    color: 0x2b211b,
    roughness: 0.75,
    side: THREE.DoubleSide,
  })
  const duskMoteMat = new THREE.PointsMaterial({
    color: 0xffcf70,
    size: 0.32,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  return {
    mistTex,
    mistMat,
    haloTex: createHaloGlowTexture(),
    birdWingMat,
    duskMoteMat,
    sailMapTan,
  }
}

export function disposeR3Materials(r3: R3Materials): void {
  r3.mistTex.dispose()
  r3.mistMat.dispose()
  r3.haloTex.dispose()
  r3.birdWingMat.dispose()
  r3.duskMoteMat.dispose()
}
