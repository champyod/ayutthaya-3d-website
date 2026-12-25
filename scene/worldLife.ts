// Pass C waterfront life: period figures, cargo clusters, VOC dock crane, temple brazier, shrine lanterns,
// fortress sentries/cannonballs, St. Joseph forecourt and Wat Chaiwatthanaram dusk oil-lamp pedestals.
// Geometry and local coordinates ported from the reference build section 7 (populateWaterfrontLife);
// each actor group is parented to its E2 landmark root so it inherits the root transform.
import * as THREE from "three"
import { mergeStaticChildren } from "./merge"
import type { LandmarkMaterials } from "./landmarks"
import type { R3Materials } from "./r3materials"

export type SwayEntry = { grp: THREE.Object3D; phase: number }

export type WorldLifeBuild = {
  group: THREE.Group
  attachments: THREE.Object3D[]
  actors: SwayEntry[]
  lanterns: SwayEntry[]
  slungCrate: THREE.Object3D | null
  dispose: () => void
}

type FigureSpec = {
  garbMat?: THREE.MeshStandardMaterial
  hasHat?: boolean
  hasSpear?: boolean
  isMonk?: boolean
}

type CargoSpec = { hasDeerskins?: boolean; hasBarrels?: boolean }

export function buildWorldLife(mats: LandmarkMaterials, roots: THREE.Object3D[], r3: R3Materials): WorldLifeBuild {
  const group = new THREE.Group()
  group.name = "worldLife"
  const actors: SwayEntry[] = []
  const lanterns: SwayEntry[] = []
  const owned: THREE.BufferGeometry[] = []
  const tempMaterials: THREE.Material[] = []
  const attached: THREE.Object3D[] = []

  const temp = <T extends THREE.Material>(mat: T): T => {
    tempMaterials.push(mat)
    return mat
  }
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    owned.push(g)
    return g
  }

  const skinMat = temp(new THREE.MeshStandardMaterial({ color: 0xa67452, roughness: 0.8 }))
  const saffronRobeMat = temp(new THREE.MeshStandardMaterial({ color: 0xd4781e, roughness: 0.82 }))
  const indigoGarbMat = temp(new THREE.MeshStandardMaterial({ color: 0x2f3e52, roughness: 0.85 }))
  const crimsonGarbMat = temp(new THREE.MeshStandardMaterial({ color: 0x7d2922, roughness: 0.82 }))
  const cassockMat = temp(new THREE.MeshStandardMaterial({ color: 0x242220, roughness: 0.86 }))
  const deerskinBaleMat = temp(
    new THREE.MeshStandardMaterial({ color: 0xb68f5e, roughness: 0.9, bumpMap: r3.sailMapTan, bumpScale: 0.05 }),
  )
  const sappanWoodMat = temp(new THREE.MeshStandardMaterial({ color: 0x7a281d, roughness: 0.84 }))
  const redLanternMat = temp(
    new THREE.MeshStandardMaterial({ color: 0xd93426, emissive: 0xb82418, emissiveIntensity: 0.45, roughness: 0.5 }),
  )
  const flameMat = temp(
    new THREE.MeshStandardMaterial({ color: 0xffdf8e, emissive: 0xff9a2e, emissiveIntensity: 1.8, roughness: 0.3 }),
  )

    // World-figure geometry shared across all figures; per-actor motion lives on the parent group.
  const figureGeo = {
    lower: geo(new THREE.CylinderGeometry(0.15, 0.19, 0.78, 7)),
    torso: geo(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 7)),
    head: geo(new THREE.SphereGeometry(0.125, 8, 8)),
    hat: geo(new THREE.ConeGeometry(0.26, 0.15, 8)),
    shaft: geo(new THREE.CylinderGeometry(0.018, 0.02, 2.25, 5)),
    tip: geo(new THREE.ConeGeometry(0.04, 0.24, 5)),
  }
  const cargoGeo = {
    bale: geo(new THREE.BoxGeometry(0.68, 0.40, 0.48)),
    log: geo(new THREE.CylinderGeometry(0.07, 0.07, 1.15, 6)),
    cask: geo(new THREE.CylinderGeometry(0.22, 0.20, 0.64, 9)),
  }

  const createPeriodFigure = ({ garbMat = indigoGarbMat, hasHat = false, hasSpear = false, isMonk = false }: FigureSpec = {}) => {
    const fig = new THREE.Group()
    const lower = new THREE.Mesh(figureGeo.lower, garbMat)
    lower.position.y = 0.39
    fig.add(lower)

    const torso = new THREE.Mesh(figureGeo.torso, isMonk ? saffronRobeMat : garbMat)
    torso.position.y = 1.04
    fig.add(torso)

    const head = new THREE.Mesh(figureGeo.head, skinMat)
    head.position.y = 1.44
    fig.add(head)

    if (hasHat) {
      const hat = new THREE.Mesh(figureGeo.hat, deerskinBaleMat)
      hat.position.y = 1.56
      fig.add(hat)
    }

    if (hasSpear) {
      const shaft = new THREE.Mesh(figureGeo.shaft, mats.darkTimberMat)
      shaft.position.set(0.22, 1.12, 0.08)
      const tip = new THREE.Mesh(figureGeo.tip, mats.bronzeCannonMat)
      tip.position.set(0.22, 2.32, 0.08)
      fig.add(shaft, tip)
    }

    fig.userData.dynamic = true
    actors.push({ grp: fig, phase: actors.length * 1.37 })
    return fig
  }

  const createCargoCluster = ({ hasDeerskins = true, hasBarrels = true }: CargoSpec = {}) => {
    const g = new THREE.Group()
    if (hasDeerskins) {
      for (const [bx, by, bz] of [[0, 0.22, 0], [0.05, 0.62, 0.04], [0.75, 0.22, 0.15]]) {
        const bale = new THREE.Mesh(cargoGeo.bale, deerskinBaleMat)
        bale.position.set(bx, by, bz)
        g.add(bale)
      }
      for (let k = 0; k < 3; k++) {
        const log = new THREE.Mesh(cargoGeo.log, sappanWoodMat)
        log.rotation.z = Math.PI / 2
        log.position.set(0.35, 0.08 + k * 0.11, -0.45)
        g.add(log)
      }
    }
    if (hasBarrels) {
      for (const [cx, cz] of [[-0.55, 0.35], [-0.95, 0.12]]) {
        const cask = new THREE.Mesh(cargoGeo.cask, mats.teakMat)
        cask.position.set(cx, 0.32, cz)
        g.add(cask)
      }
    }
    return g
  }

  // Actor groups are parented to the landmark root (inherits root transform); group keeps the build result for SceneRoot.
  const place = (root: THREE.Object3D, obj: THREE.Object3D): void => {
    obj.userData.r3Life = true
    attached.push(obj)
    root.add(obj)
  }

  // 1. Japanese Village: Deerskin & Sappanwood cargo on pier + Samurai/Merchant figures
  {
    const jpLife = new THREE.Group()
    const jpCargo1 = createCargoCluster({ hasDeerskins: true, hasBarrels: true })
    jpCargo1.position.set(-0.545, -0.66, -0.7425)
    const jpCargo2 = createCargoCluster({ hasDeerskins: true, hasBarrels: false })
    jpCargo2.position.set(-0.435, -0.66, 0.055)
    jpCargo2.rotation.y = Math.PI / 2
    jpLife.add(jpCargo1, jpCargo2)
    const jpTrader = createPeriodFigure({ garbMat: indigoGarbMat, hasHat: false })
    jpTrader.position.set(-0.435, -0.66, 0.6325)
    jpTrader.rotation.y = -1.2
    const jpPorter = createPeriodFigure({ garbMat: crimsonGarbMat, hasHat: true })
    jpPorter.position.set(-0.5725, -0.66, 1.2375)
    jpPorter.rotation.y = 0.9
    jpLife.add(jpTrader, jpPorter)
    place(roots[0], jpLife)
  }

  // 2. Baan Hollanda: VOC factors and trade cargo on the model-2 T-head jetty (the model-2 pier has its own crane)
  const slungCrate: THREE.Object3D | null = null
  {
    const holLife = new THREE.Group()
    const holCargo1 = createCargoCluster({ hasDeerskins: false, hasBarrels: true })
    holCargo1.position.set(-2.35, 0.314, 0.75)
    const holCargo2 = createCargoCluster({ hasDeerskins: false, hasBarrels: true })
    holCargo2.position.set(0.35, 0.314, -0.85)
    holCargo2.rotation.y = Math.PI / 2
    holLife.add(holCargo1, holCargo2)
    const vocMerchant = createPeriodFigure({ garbMat: cassockMat, hasHat: true })
    vocMerchant.position.set(1.15, 0.314, -0.45)
    vocMerchant.rotation.y = -1.4
    const vocClerk = createPeriodFigure({ garbMat: indigoGarbMat, hasHat: false })
    vocClerk.position.set(-2.65, 0.314, -0.75)
    vocClerk.rotation.y = 1.2
    holLife.add(vocMerchant, vocClerk)
    place(roots[1], holLife)
  }

  // 3. Wat Phanan Choeng: Saffron-robed Monks, Incense Brazier & Swaying Red Shrine Lanterns
  {
    const wpcLife = new THREE.Group()
    const monks: Array<[number, number, number]> = [[13.0, 2.2, 1.4], [11.6, 4.6, 1.1], [10.4, -3.2, 0.5]]
    for (const [mx, mz, rot] of monks) {
      const monk = createPeriodFigure({ isMonk: true })
      monk.position.set(mx, 0.18, mz)
      monk.rotation.y = rot
      wpcLife.add(monk)
    }
    const brazier = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.45, 0.34, 0.72, 10)), mats.bronzeCannonMat)
    brazier.position.set(11.0, 0.54, 6.9)
    wpcLife.add(brazier)

    for (const lz of [-13.6, -12.2]) {
      const lPivot = new THREE.Group()
      lPivot.position.set(9.45, 2.35, lz)
      const cord = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 4)), mats.ropeMat)
      cord.position.y = -0.22
      const globe = new THREE.Mesh(geo(new THREE.SphereGeometry(0.26, 10, 8)), redLanternMat)
      globe.scale.y = 1.25
      globe.position.y = -0.52
      lPivot.userData.dynamic = true
      lPivot.add(cord, globe)
      wpcLife.add(lPivot)
      lanterns.push({ grp: lPivot, phase: lz })
    }
    place(roots[2], wpcLife)
  }

  // 4. Pom Phet: Parapet Fortress Sentries with Spears + Cannonball Pyramids & Powder Casks
  {
    const fortLife = new THREE.Group()
    const guards: Array<[number, number, number]> = [[4.2, 8.2, 0.3], [-5.4, 7.6, -0.4]]
    for (const [gx, gz, rot] of guards) {
      const guard = createPeriodFigure({ garbMat: crimsonGarbMat, hasSpear: true })
      guard.position.set(gx, 5.6, gz)
      guard.rotation.y = rot
      fortLife.add(guard)
    }
    const balls: Array<[number, number, number]> = [[1.8, 5.74, 8.8], [2.12, 5.74, 8.8], [1.96, 5.74, 9.08], [1.96, 6.0, 8.9]]
    for (const [bx, by, bz] of balls) {
      const ball = new THREE.Mesh(geo(new THREE.SphereGeometry(0.16, 8, 8)), mats.bronzeCannonMat)
      ball.position.set(bx, by, bz)
      fortLife.add(ball)
    }
    const casks: Array<[number, number]> = [[-1.4, 9.4], [-2.05, 9.1], [-1.75, 8.7]]
    for (const [px, pz] of casks) {
      const cask = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.22, 0.70, 9)), mats.teakMat)
      cask.position.set(px, 5.75, pz)
      fortLife.add(cask)
    }
    place(roots[3], fortLife)
  }

  // 5. Portuguese Quarter & St. Joseph's Church: Missionary Priest & Parishioners on the church terrace
  {
    const stjLife = new THREE.Group()
    const priest = createPeriodFigure({ garbMat: cassockMat })
    priest.position.set(1.85, 0.06, 5.45)
    priest.rotation.y = -1.4
    const parishioner = createPeriodFigure({ garbMat: indigoGarbMat, hasHat: true })
    parishioner.position.set(1.45, 0.06, 12.1)
    parishioner.rotation.y = 1.2
    stjLife.add(priest, parishioner)
    place(roots[4], stjLife)
  }

  // 6. Wat Chaiwatthanaram: Cloister Monks & Riverside Dusk Oil-Lamp Pedestals
  {
    const wcLife = new THREE.Group()
    const monks: Array<[number, number, number]> = [[10.4, -3.2, 1.6], [10.4, 3.2, -1.8]]
    for (const [mx, mz, rot] of monks) {
      const monk = createPeriodFigure({ isMonk: true })
      monk.position.set(mx, 0.18, mz)
      monk.rotation.y = rot
      wcLife.add(monk)
    }
    for (const lz of [-7.5, -2.8, 2.8, 7.5]) {
      const post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.10, 0.14, 1.15, 6)), mats.sharedBrickMat)
      post.position.set(16.2, 0.58, lz)
      const flame = new THREE.Mesh(geo(new THREE.ConeGeometry(0.09, 0.24, 6)), flameMat)
      flame.position.set(16.2, 1.26, lz)
      wcLife.add(post, flame)
    }
    place(roots[5], wcLife)
  }

  // Merge static sibling props (cargo clusters, pedestals, sentries' gear) per material inside each attached group.
  for (const obj of attached) {
    const groups: THREE.Object3D[] = []
    obj.traverse((o) => {
      if (o instanceof THREE.Group && !o.userData.dynamic) groups.push(o)
    })
    for (const g of groups) mergeStaticChildren(g)
    mergeStaticChildren(obj)
  }

  const dispose = (): void => {
    for (const obj of attached) {
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry?.dispose()
      })
      obj.parent?.remove(obj)
    }
    for (const g of owned) g.dispose()
    for (const m of tempMaterials) m.dispose()
  }

  // The landmark roots themselves are the scene containers; group is a list-only holder of the actor groups;
  // group.children must not steal them from the roots, so group is never added to the scene.
  return { group, attachments: attached, actors, lanterns, slungCrate, dispose }
}
