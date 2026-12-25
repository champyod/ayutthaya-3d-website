// Shared scene materials, created once per client session from the procedural canvas textures.
import * as THREE from 'three'
import {
  createAyutthayaBrickMaps,
  createBlackLacquerGoldMaps,
  createBronzePatinaTexture,
  createGoldLeafMaps,
  createGraniteOysterMaps,
  createLateriteMaps,
  createRoofTileTexture,
  createRopeTexture,
  createSailTexture,
  createStJosephPlasterTexture,
  createStuccoAgedMaps,
  createStuccoReliefMaps,
  createTeakTexture,
  makeBrickMaterial,
} from './textures'

export type SceneMaterials = {
  brickTex: ReturnType<typeof createAyutthayaBrickMaps>
  lateriteTex: ReturnType<typeof createLateriteMaps>
  teakMap: THREE.CanvasTexture
  sailMapTan: THREE.CanvasTexture
  sailMapRust: THREE.CanvasTexture
  stuccoReliefTex: ReturnType<typeof createStuccoReliefMaps>
  stuccoAgedTex: ReturnType<typeof createStuccoAgedMaps>
  stJosephPlasterMap: THREE.CanvasTexture
  roofTileMap: THREE.CanvasTexture
  goldLeafMaps: ReturnType<typeof createGoldLeafMaps>
  bronzePatinaMap: THREE.CanvasTexture
  ropeMap: THREE.CanvasTexture
  graniteOysterTex: ReturnType<typeof createGraniteOysterMaps>
  blackLacquerGoldMaps: ReturnType<typeof createBlackLacquerGoldMaps>
  sharedBrickMat: THREE.MeshStandardMaterial
  sharedBrickWideMat: THREE.MeshStandardMaterial
  sharedBrickTowerMat: THREE.MeshStandardMaterial
  sharedLateriteMat: THREE.MeshStandardMaterial
  stuccoWarmWhite: THREE.MeshStandardMaterial
  stuccoReliefMat: THREE.MeshStandardMaterial
  stuccoAgedMat: THREE.MeshStandardMaterial
  hollandaTerracotta: THREE.MeshStandardMaterial
  stJosephYellow: THREE.MeshStandardMaterial
  teakMat: THREE.MeshStandardMaterial
  darkTimberMat: THREE.MeshStandardMaterial
  goldLeafMat: THREE.MeshStandardMaterial
  bronzeCannonMat: THREE.MeshStandardMaterial
  roofTileRedMat: THREE.MeshStandardMaterial
  roofTileGreenMat: THREE.MeshStandardMaterial
  ropeMat: THREE.MeshStandardMaterial
  graniteOysterMat?: THREE.MeshStandardMaterial
  blackLacquerGoldMat?: THREE.MeshStandardMaterial
}

let cached: SceneMaterials | null = null

export function createSceneMaterials(): SceneMaterials {
  const brickTex = createAyutthayaBrickMaps()
  const lateriteTex = createLateriteMaps()
  const teakMap = createTeakTexture()
  const sailMapTan = createSailTexture('#ddd0b3')
  const sailMapRust = createSailTexture('#c46845')
  const stuccoReliefTex = createStuccoReliefMaps()
  const stuccoAgedTex = createStuccoAgedMaps()
  const stJosephPlasterMap = createStJosephPlasterTexture()
  const roofTileMap = createRoofTileTexture()
  const goldLeafMaps = createGoldLeafMaps()
  const bronzePatinaMap = createBronzePatinaTexture()
  const ropeMap = createRopeTexture()
  const graniteOysterTex = createGraniteOysterMaps()
  const blackLacquerGoldMaps = createBlackLacquerGoldMaps()

  const sharedBrickMat = makeBrickMaterial(brickTex, 4, 4, 0xd88668)
  const sharedBrickWideMat = makeBrickMaterial(brickTex, 8, 3, 0xd48163)
  const sharedBrickTowerMat = makeBrickMaterial(brickTex, 3, 7, 0xd98a6d)

  lateriteTex.map.repeat.set(6, 2.5)
  lateriteTex.bumpMap.repeat.set(6, 2.5)
  lateriteTex.roughnessMap.repeat.set(6, 2.5)
  const sharedLateriteMat = new THREE.MeshStandardMaterial({
    color: 0xb96c52,
    map: lateriteTex.map,
    bumpMap: lateriteTex.bumpMap,
    bumpScale: 0.22,
    roughnessMap: lateriteTex.roughnessMap,
    roughness: 0.95,
    metalness: 0.02,
  })

  const stuccoWarmWhite = new THREE.MeshStandardMaterial({
    color: 0xf0e6d6,
    roughness: 0.82,
    bumpMap: stuccoAgedTex.bumpMap,
    bumpScale: 0.05,
  })

  stuccoReliefTex.map.repeat.set(3, 1)
  stuccoReliefTex.bumpMap.repeat.set(3, 1)
  const stuccoReliefMat = new THREE.MeshStandardMaterial({
    color: 0xece0cd,
    map: stuccoReliefTex.map,
    bumpMap: stuccoReliefTex.bumpMap,
    bumpScale: 0.22,
    roughness: 0.78,
    metalness: 0.04,
  })
  stuccoAgedTex.map.repeat.set(2, 2)
  stuccoAgedTex.bumpMap.repeat.set(2, 2)
  const stuccoAgedMat = new THREE.MeshStandardMaterial({
    color: 0xd4be9e,
    map: stuccoAgedTex.map,
    bumpMap: stuccoAgedTex.bumpMap,
    bumpScale: 0.2,
    roughness: 0.85,
    metalness: 0.03,
  })
  const hollandaTerracotta = new THREE.MeshStandardMaterial({
    color: 0xd46a47,
    roughness: 0.78,
    bumpMap: brickTex.bumpMap,
    bumpScale: 0.04,
  })
  const stJosephYellow = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stJosephPlasterMap,
    bumpMap: stuccoAgedTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.76,
  })
  const teakMat = new THREE.MeshStandardMaterial({
    map: teakMap,
    color: 0x9e714c,
    roughness: 0.82,
    bumpMap: teakMap,
    bumpScale: 0.05,
  })
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: teakMap,
    color: 0x5c3c24,
    roughness: 0.86,
    bumpMap: teakMap,
    bumpScale: 0.04,
  })
  const goldLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: goldLeafMaps.map,
    roughnessMap: goldLeafMaps.roughnessMap,
    roughness: 1,
    metalness: 0.84,
  })
  const bronzeCannonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bronzePatinaMap,
    roughness: 0.46,
    metalness: 0.78,
  })
  const roofTileRedMat = new THREE.MeshStandardMaterial({
    color: 0xa63c26,
    map: roofTileMap,
    bumpMap: roofTileMap,
    bumpScale: 0.1,
    roughness: 0.68,
    metalness: 0.08,
  })
  const roofTileGreenMat = new THREE.MeshStandardMaterial({
    color: 0x336a52,
    map: roofTileMap,
    bumpMap: roofTileMap,
    bumpScale: 0.09,
    roughness: 0.55,
    metalness: 0.12,
  })
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ropeMap,
    bumpMap: ropeMap,
    bumpScale: 0.06,
    roughness: 0.92,
  })
  const graniteOysterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: graniteOysterTex.map,
    bumpMap: graniteOysterTex.bumpMap,
    bumpScale: 0.1,
    roughness: 0.92,
    metalness: 0.02,
  })
  const blackLacquerGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: blackLacquerGoldMaps.map,
    roughnessMap: blackLacquerGoldMaps.roughnessMap,
    roughness: 1,
    metalness: 0.55,
  })

  return {
    brickTex,
    lateriteTex,
    teakMap,
    sailMapTan,
    sailMapRust,
    stuccoReliefTex,
    stuccoAgedTex,
    stJosephPlasterMap,
    roofTileMap,
    goldLeafMaps,
    bronzePatinaMap,
    ropeMap,
    graniteOysterTex,
    blackLacquerGoldMaps,
    sharedBrickMat,
    sharedBrickWideMat,
    sharedBrickTowerMat,
    sharedLateriteMat,
    stuccoWarmWhite,
    stuccoReliefMat,
    stuccoAgedMat,
    hollandaTerracotta,
    stJosephYellow,
    teakMat,
    darkTimberMat,
    goldLeafMat,
    bronzeCannonMat,
    roofTileRedMat,
    roofTileGreenMat,
    ropeMat,
    graniteOysterMat,
    blackLacquerGoldMat,
  }
}

export function getSceneMaterials(): SceneMaterials {
  if (!cached) cached = createSceneMaterials()
  return cached
}

export function useSceneMaterials(): SceneMaterials {
  if (!cached) cached = createSceneMaterials()
  return cached
}
