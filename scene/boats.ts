// Ported from the reference build section 9 (first-person Siamese boat prow) and section 9B
// (wake ribbon, Siamese canopy sampan). Shared materials are injected via mats.
import * as THREE from "three"
import type { SceneMaterials } from "./materials"
import type { ArchitectureMaterials } from "./architecture"

export type BoatMaterials = ArchitectureMaterials & Pick<SceneMaterials, "teakMat" | "darkTimberMat" | "goldLeafMat" | "ropeMat" | "bronzeCannonMat">

export function createFirstPersonSiameseBoat(mats: BoatMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  const boat = new THREE.Group()

  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.38, 0.52, 2.8),
      new THREE.Vector3(side * 1.24, 0.56, 0.2),
      new THREE.Vector3(side * 0.82, 0.68, -2.5),
      new THREE.Vector3(side * 0.24, 0.92, -4.6),
      new THREE.Vector3(0, 1.32, -5.55),
    ])
    const gunwale = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.085, 8, false), mats.teakMat)
    boat.add(gunwale)

    const lowerPlankCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.26, 0.26, 2.8),
      new THREE.Vector3(side * 1.12, 0.3, 0.2),
      new THREE.Vector3(side * 0.7, 0.42, -2.5),
      new THREE.Vector3(side * 0.18, 0.68, -4.5),
      new THREE.Vector3(0, 1.08, -5.45),
    ])
    const plank = new THREE.Mesh(new THREE.TubeGeometry(lowerPlankCurve, 24, 0.14, 8, false), mats.darkTimberMat)
    boat.add(plank)
  }

  const foreDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.22, 4.6, 12, 1, false, 0, Math.PI), mats.teakMat)
  foreDeck.rotation.z = Math.PI / 2
  foreDeck.rotation.y = Math.PI / 2
  foreDeck.scale.set(1.0, 1.0, 0.22)
  foreDeck.position.set(0, 0.32, -2.6)
  boat.add(foreDeck)

  for (const rz of [-0.6, -1.6, -2.6, -3.5]) {
    const wSpan = 2.2 * (1 - Math.abs(rz + 0.3) / 5.4)
    const rib = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 0.09, 0.11), mats.darkTimberMat)
    rib.position.set(0, 0.44, rz)
    boat.add(rib)
  }

  const stemPost = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.45, 8), mats.darkTimberMat)
  stemPost.position.set(0, 1.62, -5.68)
  stemPost.rotation.x = -0.52
  boat.add(stemPost)

  const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 16), mats.goldLeafMat)
  goldCollar.position.set(0, 1.38, -5.54)
  goldCollar.rotation.x = 1.1
  boat.add(goldCollar)

  const redSash = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.04, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0xb52b24, roughness: 0.7 }),
  )
  redSash.position.set(0, 1.26, -5.48)
  redSash.rotation.x = 1.1
  boat.add(redSash)

  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 18), mats.ropeMat)
  ropeCoil.rotation.x = Math.PI / 2
  ropeCoil.position.set(-0.34, 0.48, -2.9)
  boat.add(ropeCoil)

  const lanternHook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), mats.bronzeCannonMat)
  lanternHook.position.set(0.26, 1.05, -4.25)
  lanternHook.rotation.z = -0.35
  boat.add(lanternHook)

  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xff9d3b, emissiveIntensity: 1.4, roughness: 0.25 }),
  )
  lanternGlass.position.set(0.34, 0.88, -4.25)
  boat.add(lanternGlass)

  const bowLight = new THREE.PointLight(0xffa447, 0, 14)
  bowLight.position.set(0.34, 0.95, -4.25)
  boat.add(bowLight)
  lanterns.push(bowLight)

  return boat
}

export function createWakeMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xf4e8d1,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
}

export function createWakeRibbon(wakeMat: THREE.Material, len = 7.5, spread = 2.6): THREE.Group {
  const grp = new THREE.Group()
  for (const sgn of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.24), wakeMat)
    arm.rotation.x = -Math.PI / 2
    arm.position.set(-len * 0.46, 0.04, sgn * spread * 0.28)
    arm.rotation.z = sgn * 0.24
    grp.add(arm)
  }
  return grp
}

export function createSiameseCanopySampan(mats: BoatMaterials, wakeMat: THREE.Material, seed = 1): THREE.Group {
  const sampan = new THREE.Group()

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.48, 6.6, 10, 1, false, 0, Math.PI), mats.darkTimberMat)
  hull.rotation.z = Math.PI / 2
  hull.rotation.x = Math.PI
  hull.scale.set(1.0, 0.62, 1.12)
  hull.position.y = 0.28
  hull.castShadow = true
  sampan.add(hull)

  for (const endSgn of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.15, 6), mats.teakMat)
    tip.position.set(endSgn * 3.45, 0.58, 0)
    tip.rotation.z = -endSgn * 0.95
    sampan.add(tip)
  }

  const canopyMat = new THREE.MeshStandardMaterial({
    map: mats.sailMapTan,
    color: seed % 2 === 0 ? 0xc7a875 : 0xb59362,
    roughness: 0.88,
    side: THREE.DoubleSide,
  })
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 2.55, 10, 1, true, 0, Math.PI),
    canopyMat,
  )
  canopy.rotation.z = Math.PI / 2
  canopy.position.set(-0.15, 0.42, 0)
  canopy.castShadow = true
  sampan.add(canopy)

  const jarMat = new THREE.MeshStandardMaterial({ color: 0x5e3221, roughness: 0.45, metalness: 0.1 })
  for (const [jx, jz] of [[1.45, -0.18], [1.55, 0.2], [1.95, 0.0]]) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), jarMat)
    jar.scale.y = 1.25
    jar.position.set(jx, 0.38, jz)
    sampan.add(jar)
  }

  const tunicMat = new THREE.MeshStandardMaterial({
    color: seed % 2 === 0 ? 0x38495c : 0x7a3b2c,
    roughness: 0.85,
  })
  const rowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 7), tunicMat)
  rowerTorso.position.set(-2.15, 0.72, 0)
  const rowerHead = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), canopyMat)
  rowerHead.position.set(-2.15, 1.2, 0)
  sampan.add(rowerTorso, rowerHead)

  const oarPivot = new THREE.Group()
  oarPivot.position.set(-2.35, 0.62, 0.28)
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.35, 6), mats.teakMat)
  oarShaft.position.set(-0.65, -0.32, 0.35)
  oarShaft.rotation.z = -0.88
  oarShaft.rotation.x = 0.36
  oarPivot.add(oarShaft)
  sampan.add(oarPivot)

  const wake = createWakeRibbon(wakeMat, 5.4, 1.6)
  wake.position.set(-2.8, -0.02, 0)
  sampan.add(wake)

  sampan.userData.oarPivot = oarPivot
  return sampan
}
