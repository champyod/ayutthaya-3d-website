// Fleet update with E2 focus culling: vessels projecting into the viewport are hidden while a place is in focus.
import * as THREE from "three"
import { boatSpline, paSakSpline } from "./riverSDF"
import { createDetailedTradingShip } from "./architecture"
import { createSiameseCanopySampan, createWakeMaterial, createWakeRibbon, type BoatMaterials } from "./boats"

function setShipCasting(root: THREE.Object3D, cast: boolean): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = cast
  })
}

export type FleetVessel = {
  mesh: THREE.Group
  spline: THREE.Curve<THREE.Vector3>
  u: number
  speed: number
  laneOffset: number
  baseY: number
  bobPhase: number
  isPaSak: boolean
  edgeVisible: boolean
  corners: THREE.Vector3[]
}

export type FleetOcclusion = {
  camera: THREE.Camera
  focus: number
}

export type FleetBuild = {
  group: THREE.Group
  vessels: FleetVessel[]
  wakeMat: THREE.MeshBasicMaterial
  setStatic: (frozen: boolean) => void
  update: (elapsed: number, dt: number, occlusion?: FleetOcclusion) => void
}

type VesselSpec = {
  spline: THREE.Curve<THREE.Vector3>
  uStart: number
  speed: number
  laneOffset: number
  baseY: number
  bobPhase: number
  isPaSak?: boolean
}

const SAMPAN_CONFIGS = [
  { uStart: 0.14, speed: 0.0075, laneOffset: 7.4, phase: 0.0 },
  { uStart: 0.42, speed: -0.0068, laneOffset: -6.8, phase: 1.7 },
  { uStart: 0.53, speed: 0.0064, laneOffset: 7.2, phase: 3.1 },
  { uStart: 0.69, speed: -0.0072, laneOffset: -7.5, phase: 4.4 },
  { uStart: 0.9, speed: 0.0058, laneOffset: 7.8, phase: 5.2 },
]

const FOCUS_NDC_MARGIN = 1.15
const FOCUS_THRESHOLD = 0.5
// Low river-level cameras (arrivals, boarding, finale) sit near the fleet lanes; keep vessels from crossing
// the central hero view while leaving general river traffic visible off-centre. High cameras keep all traffic.
const HERO_CAMERA_MAX_Y = 4.5
const HERO_OFF_CHANNEL_MIN = 6
const HERO_NDC_X = 1.08
const HERO_NDC_Y = 1.08

export function buildMovingFleet(mats: BoatMaterials): FleetBuild {
  const group = new THREE.Group()
  group.name = "movingFleet"
  const vessels: FleetVessel[] = []
  const wakeMat = createWakeMaterial()

  const registerFleetVessel = (spec: VesselSpec, mesh: THREE.Group): void => {
    mesh.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(mesh)
    const corners: THREE.Vector3[] = []
    for (let i = 0; i < 8; i++) {
      corners.push(new THREE.Vector3(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      ))
    }
    group.add(mesh)
    vessels.push({
      mesh,
      spline: spec.spline,
      u: spec.uStart,
      speed: spec.speed,
      laneOffset: spec.laneOffset,
      baseY: spec.baseY,
      bobPhase: spec.bobPhase,
      isPaSak: spec.isPaSak ?? false,
      edgeVisible: true,
      corners,
    })
  }

  const junkA = createDetailedTradingShip(mats, { length: 12.2, sailMat: mats.sailMapTan, isDutch: false })
  setShipCasting(junkA, false)
  junkA.add(createWakeRibbon(wakeMat, 9.5, 3.2))
  registerFleetVessel(
    { spline: boatSpline, uStart: 0.31, speed: 0.0048, laneOffset: -8.6, baseY: -0.18, bobPhase: 0.4 },
    junkA,
  )

  const junkB = createDetailedTradingShip(mats, { length: 11.4, sailMat: mats.sailMapRust, isDutch: false })
  setShipCasting(junkB, false)
  junkB.add(createWakeRibbon(wakeMat, 9.0, 3.0))
  registerFleetVessel(
    { spline: boatSpline, uStart: 0.78, speed: -0.0042, laneOffset: 8.4, baseY: -0.18, bobPhase: 2.1 },
    junkB,
  )

  const paSakJunk = createDetailedTradingShip(mats, { length: 11.0, sailMat: mats.sailMapTan, isDutch: false })
  setShipCasting(paSakJunk, false)
  paSakJunk.add(createWakeRibbon(wakeMat, 8.5, 2.8))
  registerFleetVessel(
    { spline: paSakSpline, uStart: 0.58, speed: 0.011, laneOffset: -2.5, baseY: -0.18, bobPhase: 1.3, isPaSak: true },
    paSakJunk,
  )

  SAMPAN_CONFIGS.forEach((cfg, idx) => {
    const sampan = createSiameseCanopySampan(mats, wakeMat, idx)
    setShipCasting(sampan, false)
    registerFleetVessel(
      { spline: boatSpline, uStart: cfg.uStart, speed: cfg.speed, laneOffset: cfg.laneOffset, baseY: 0.02, bobPhase: cfg.phase },
      sampan,
    )
  })

  const fleetPt = new THREE.Vector3()
  const fleetTan = new THREE.Vector3()
  const projected = new THREE.Vector3()
  const cornerPoint = new THREE.Vector3()
  let frozen = false

  const channelSamples: Array<[number, number]> = []
  for (let i = 0; i <= 120; i++) {
    const p = boatSpline.getPointAt(i / 120)
    channelSamples.push([p.x, p.z])
  }
  const distanceToChannel = (x: number, z: number): number => {
    let best = Infinity
    for (let i = 0; i < channelSamples.length - 1; i++) {
      const a = channelSamples[i]
      const b = channelSamples[i + 1]
      const vx = b[0] - a[0]
      const vz = b[1] - a[1]
      const l2 = vx * vx + vz * vz || 1e-6
      let t = ((x - a[0]) * vx + (z - a[1]) * vz) / l2
      t = Math.max(0, Math.min(1, t))
      const d = Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t))
      if (d < best) best = d
    }
    return best
  }

  const update = (elapsed: number, dt: number, occlusion?: FleetOcclusion): void => {
    const cull = Boolean(occlusion && occlusion.focus > FOCUS_THRESHOLD)
    const heroOffChannel = Boolean(
      occlusion &&
      occlusion.camera.position.y < HERO_CAMERA_MAX_Y &&
      distanceToChannel(occlusion.camera.position.x, occlusion.camera.position.z) > HERO_OFF_CHANNEL_MIN,
    )
    const t = frozen ? 0 : elapsed
    for (const v of vessels) {
      if (!frozen) v.u += v.speed * dt
      if (v.u > 0.97) v.u = 0.04
      if (v.u < 0.04) v.u = 0.97

      v.spline.getPointAt(v.u, fleetPt)
      v.spline.getTangentAt(v.u, fleetTan)

      const perpX = -fleetTan.z
      const perpZ = fleetTan.x

      const wx = fleetPt.x + perpX * v.laneOffset
      const wz = fleetPt.z + perpZ * v.laneOffset
      const heave = Math.sin(t * 2.1 + v.bobPhase) * 0.05
      const roll = Math.cos(t * 1.6 + v.bobPhase) * 0.028

      const dirSign = v.speed >= 0 ? 1 : -1
      const fwdX = fleetTan.x * dirSign
      const fwdZ = fleetTan.z * dirSign

      v.mesh.position.set(wx, v.baseY + heave, wz)
      v.mesh.rotation.set(roll * 0.5, Math.atan2(-fwdZ, fwdX), roll)

      const oarPivot = v.mesh.userData.oarPivot as THREE.Object3D | undefined
      if (oarPivot) oarPivot.rotation.y = Math.sin(t * 3.4 + v.bobPhase) * 0.28

      const edgeFade = Math.min(1, Math.min((v.u - 0.04) / 0.05, (0.97 - v.u) / 0.05))
      v.edgeVisible = edgeFade > 0.02

      let hide = false
      if (occlusion && (cull || heroOffChannel)) {
        v.mesh.updateMatrixWorld()
        if (cull) {
          projected.set(wx, v.baseY + heave + 2.4, wz).project(occlusion.camera)
          const inFront = projected.z > -1 && projected.z < 1
          if (inFront && Math.abs(projected.x) < FOCUS_NDC_MARGIN && Math.abs(projected.y) < FOCUS_NDC_MARGIN) hide = true
        }
        if (!hide && heroOffChannel) {
          let minX = Infinity
          let maxX = -Infinity
          let minY = Infinity
          let maxY = -Infinity
          let any = false
          for (const corner of v.corners) {
            cornerPoint.copy(corner).applyMatrix4(v.mesh.matrixWorld)
            cornerPoint.project(occlusion.camera)
            if (cornerPoint.z < -1 || cornerPoint.z > 1) continue
            any = true
            if (cornerPoint.x < minX) minX = cornerPoint.x
            if (cornerPoint.x > maxX) maxX = cornerPoint.x
            if (cornerPoint.y < minY) minY = cornerPoint.y
            if (cornerPoint.y > maxY) maxY = cornerPoint.y
          }
          if (
            any &&
            maxX > -HERO_NDC_X && minX < HERO_NDC_X &&
            maxY > -HERO_NDC_Y && minY < HERO_NDC_Y
          ) {
            hide = true
          }
        }
      }
      v.mesh.visible = v.edgeVisible && !hide
    }
  }

  return {
    group,
    vessels,
    wakeMat,
    setStatic: (value: boolean) => {
      frozen = value
    },
    update,
  }
}
