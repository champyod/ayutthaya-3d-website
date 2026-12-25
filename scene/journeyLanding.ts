// Grounded timber landings for the journey opening (river-start east bank pier + gangplank) and the
// Wat Chai finale (apron ramp, long grounded pier, gangplank and viewing end). All piles extend into the
// terrain/riverbed via getTerrainHeight so nothing floats.
import * as THREE from "three"
import { getTerrainHeight } from "./riverSDF"
import { OPENING_PIER, WAT_CHAI_PIER } from "../data/journeyLayout"
import type { SceneMaterials } from "./materials"

export type JourneyLandings = {
  group: THREE.Group
  dispose: () => void
}

type GeoList = THREE.BufferGeometry[]

function addBox(
  parent: THREE.Object3D,
  geos: GeoList,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d)
  geos.push(geo)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = cast
  mesh.receiveShadow = receive
  parent.add(mesh)
  return mesh
}

function addPile(
  parent: THREE.Object3D,
  geos: GeoList,
  x: number,
  z: number,
  bottom: number,
  top: number,
  mat: THREE.Material,
  radius = 0.14,
): void {
  const h = Math.max(0.4, top - bottom)
  const geo = new THREE.CylinderGeometry(radius, radius * 1.25, h, 8)
  geos.push(geo)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(x, (top + bottom) * 0.5, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
}

function buildOpeningPier(mats: SceneMaterials, geos: GeoList): THREE.Group {
  const P = OPENING_PIER
  const group = new THREE.Group()
  group.name = "journeyOpeningPier"
  group.position.set(P.x, 0, P.z)
  group.rotation.y = Math.atan2(P.nx, P.nz)
  const yaw = group.rotation.y
  const localToWorld = (lx: number, lz: number): [number, number] => [
    P.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    P.z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
  ]
  const deckMid = (P.headZ + P.bankZ) * 0.5
  const deckLen = P.bankZ - P.headZ
  addBox(group, geos, P.width, 0.16, deckLen, mats.teakMat, 0, P.deckY - 0.08, deckMid)
  addBox(group, geos, 0.16, 0.2, deckLen, mats.darkTimberMat, -P.width * 0.5 + 0.12, P.deckY - 0.24, deckMid)
  addBox(group, geos, 0.16, 0.2, deckLen, mats.darkTimberMat, P.width * 0.5 - 0.12, P.deckY - 0.24, deckMid)
  for (let z = P.headZ + 1.2; z < P.bankZ; z += 2.4) {
    addBox(group, geos, P.width - 0.24, 0.12, 0.14, mats.darkTimberMat, 0, P.deckY - 0.26, z, false, true)
  }

  // Bank steps rising from the pier deck to the east-bank ground.
  for (let k = 0; k < 4; k++) {
    const topY = P.deckY + (k + 1) * 0.345
    const z = P.bankZ + 0.5 + k * 0.9
    addBox(group, geos, P.width, 0.22, 0.95, mats.teakMat, 0, topY - 0.11, z)
  }
  addBox(group, geos, P.width + 0.4, 0.2, 1.6, mats.sharedLateriteMat, 0, P.deckY + 1.4, P.rampEndZ + 0.2)

  // Grounded piles: top above deck, bottom into riverbed / bank.
  for (let z = P.headZ + 0.9; z <= P.bankZ + 0.2; z += 2.6) {
    for (const side of [-1, 1]) {
      const lx = side * (P.width * 0.5 - 0.14)
      const [wx, wz] = localToWorld(lx, z)
      const ground = getTerrainHeight(wx, wz)
      const top = P.deckY + 0.14
      const bottom = Math.min(ground - 0.35, top - 0.5)
      addPile(group, geos, lx, z, bottom, top, mats.darkTimberMat, 0.14)
    }
  }

  // Mooring posts at the pier head beside the moored boat.
  for (const [lx, lz] of [[-0.86, 3.1], [0.86, 3.1], [-0.86, 6.2], [0.86, 6.2]] as Array<[number, number]>) {
    addPile(group, geos, lx, lz, P.deckY - 0.1, P.deckY + 1.05, mats.darkTimberMat, 0.12)
  }

  // Gangplank from the pier head across to the boat deck side (mooring at boatU ~0.010, boat heading = tangent).
  const gangStart = P.boatSideZ
  const gangEnd = P.headZ + 0.02
  const rise = P.deckY + 0.02 - 0.25
  const run = gangEnd - gangStart
  const gangLen = Math.hypot(run, rise)
  const gang = addBox(group, geos, 0.9, 0.06, gangLen, mats.teakMat, 0, (P.deckY + 0.27) * 0.5, (gangStart + gangEnd) * 0.5)
  gang.rotation.x = -Math.atan2(rise, run)
  addBox(group, geos, 0.07, 0.07, gangLen, mats.darkTimberMat, -0.45, (P.deckY + 0.27) * 0.5 + 0.06, (gangStart + gangEnd) * 0.5).rotation.x = gang.rotation.x
  addBox(group, geos, 0.07, 0.07, gangLen, mats.darkTimberMat, 0.45, (P.deckY + 0.27) * 0.5 + 0.06, (gangStart + gangEnd) * 0.5).rotation.x = gang.rotation.x
  return group
}

function buildWatChaiLanding(mats: SceneMaterials, geos: GeoList): THREE.Group {
  const P = WAT_CHAI_PIER
  const group = new THREE.Group()
  group.name = "journeyWatChaiLanding"
  const pierLen = P.rampEndX - P.endX
  const pierMid = (P.rampEndX + P.endX) * 0.5
  addBox(group, geos, pierLen, 0.16, P.width, mats.teakMat, pierMid, P.deckY - 0.08, P.z)
  addBox(group, geos, pierLen, 0.2, 0.16, mats.darkTimberMat, pierMid, P.deckY - 0.24, P.z - P.width * 0.5 + 0.12)
  addBox(group, geos, pierLen, 0.2, 0.16, mats.darkTimberMat, pierMid, P.deckY - 0.24, P.z + P.width * 0.5 - 0.12)
  for (let x = P.endX + 1.2; x < P.rampEndX; x += 2.4) {
    addBox(group, geos, 0.14, 0.12, P.width - 0.24, mats.darkTimberMat, x, P.deckY - 0.26, P.z, false, true)
  }

  // Connector landing from the existing apron south edge to the head of the ramp.
  const platformX = P.apronEdgeX - 1.05
  const platformZ = P.z + 0.55
  addBox(group, geos, 2.0, 0.2, 2.7, mats.darkTimberMat, platformX, P.apronTopY - 0.1, platformZ)
  for (const [px, pz] of [[platformX - 0.75, platformZ - 1.05], [platformX + 0.75, platformZ - 1.05], [platformX - 0.75, platformZ + 1.05], [platformX + 0.75, platformZ + 1.05]] as Array<[number, number]>) {
    const ground = getTerrainHeight(px, pz)
    addPile(group, geos, px, pz, ground - 0.35, P.apronTopY - 0.12, mats.darkTimberMat, 0.15)
  }

  // Ramp steps from the connector landing down to the timber pier.
  const stepCount = 6
  for (let k = 0; k < stepCount; k++) {
    const topY = P.apronTopY - (k + 1) * ((P.apronTopY - P.deckY) / stepCount)
    const x = P.apronEdgeX + 0.25 + k * ((P.rampEndX - P.apronEdgeX) / stepCount)
    addBox(group, geos, 0.5, 0.24, P.width - 0.1, mats.teakMat, x, topY - 0.12, P.z)
  }

  // Piles under the new pier, grounded into the riverbed.
  for (let x = P.endX + 0.6; x <= P.rampEndX - 0.2; x += 2.5) {
    for (const side of [-1, 1]) {
      const z = P.z + side * (P.width * 0.5 - 0.14)
      const ground = getTerrainHeight(x, z)
      const top = P.deckY + 0.14
      const bottom = Math.min(ground - 0.35, top - 0.5)
      addPile(group, geos, x, z, bottom, top, mats.darkTimberMat, 0.15)
    }
  }

  // Piles under the ramp and under the existing L5 apron so the whole landing is grounded.
  for (const x of [P.apronEdgeX + 0.9, P.apronEdgeX + 2.1]) {
    const rampY = P.apronTopY - ((x - P.apronEdgeX) / (P.rampEndX - P.apronEdgeX)) * (P.apronTopY - P.deckY)
    for (const side of [-1, 1]) {
      const z = P.z + side * (P.width * 0.5 - 0.18)
      const ground = getTerrainHeight(x, z)
      addPile(group, geos, x, z, Math.min(ground - 0.35, rampY - 0.3), rampY - 0.14, mats.darkTimberMat, 0.16)
    }
  }
  for (const x of [-177.3, -175.5]) {
    for (const z of [-76.4, -71.6]) {
      const ground = getTerrainHeight(x, z)
      addPile(group, geos, x, z, ground - 0.35, P.apronTopY - 0.06, mats.darkTimberMat, 0.17)
    }
  }

  // Mooring posts along the pier beside the docked boat.
  for (const [mx, mz] of [[-167.4, P.z - 0.72], [-161.6, P.z - 0.72], [-159.2, P.z - 0.72], [-154.0, P.z - 0.72]] as Array<[number, number]>) {
    addPile(group, geos, mx, mz, P.deckY - 0.1, P.deckY + 1.05, mats.darkTimberMat, 0.13)
  }

  // Gangplank from the pier edge across to the moored boat deck at the finale dock berth (x ~ -163).
  const gx = P.gangX
  const gz0 = P.z + P.width * 0.5 - 0.15
  const gz1 = P.z + 4.6
  const rise = P.deckY + 0.02 - 0.25
  const run = gz1 - gz0
  const glen = Math.hypot(run, rise)
  const gang = addBox(group, geos, 0.9, 0.06, glen, mats.teakMat, gx, (P.deckY + 0.27) * 0.5, (gz0 + gz1) * 0.5)
  gang.rotation.x = Math.atan2(rise, run)
  addBox(group, geos, 0.07, 0.07, glen, mats.darkTimberMat, gx - 0.45, (P.deckY + 0.27) * 0.5 + 0.06, (gz0 + gz1) * 0.5).rotation.x = gang.rotation.x
  addBox(group, geos, 0.07, 0.07, glen, mats.darkTimberMat, gx + 0.45, (P.deckY + 0.27) * 0.5 + 0.06, (gz0 + gz1) * 0.5).rotation.x = gang.rotation.x
  return group
}

export function buildJourneyLandings(mats: SceneMaterials): JourneyLandings {
  const group = new THREE.Group()
  group.name = "journeyLandings"
  const geos: GeoList = []
  group.add(buildOpeningPier(mats, geos))
  group.add(buildWatChaiLanding(mats, geos))
  return {
    group,
    dispose() {
      for (const geo of geos) geo.dispose()
    },
  }
}
