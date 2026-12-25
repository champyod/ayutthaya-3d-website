// Ported verbatim from the reference build section 7 (geometry math unchanged; placement coordinates unchanged).
// Each landmark exposes named part groups (highlight ids from the approved map) in LandmarkBuildResult.parts.
import * as THREE from "three"
import { mergeLandmarkRoot, mergeStaticChildren, mergeSubtreeByMaterial } from "./merge"
import { hash2 } from "./noise"
import { palmTemplateFor } from "./palmTree"
import { shadeTreeGroup, type ShadeSpecies } from "./leafyTree"
import { getRiverSDF, getTerrainHeight } from "./riverSDF"
import {
  createDetailedTradingShip,
  createRedentedPrang,
  createThaiPlinth,
  createWaterfrontEmbankmentAndRail,
  type ArchitectureMaterials,
} from "./architecture"
import {
  L5_MAIN_PRANG,
  buildCloisterDetail,
  buildCompoundDetail,
  buildMainPrangDetail,
  buildMerusDetail,
  buildRiversideDetail,
  buildSubPrangsDetail,
} from "./detailL5"
import { buildModel3WatPhananChoeng } from "./model3L2"
import { buildPortugueseAndStJosephL4 } from "./detailL4"
import { buildModel2BaanHollanda } from "./model2L1"
import { buildPomPhetDetail, L3_ROOT } from "./detailL3"
import { buildModel1JapaneseVillage } from "./model1L0"

export type LandmarkMaterials = ArchitectureMaterials & {
  hollandaTerracotta: THREE.MeshStandardMaterial
  stJosephYellow: THREE.MeshStandardMaterial
}

export type PartMap = Record<string, THREE.Object3D[]>

function addPart(parts: PartMap, id: string, ...objects: THREE.Object3D[]): void {
  const list = parts[id] ?? []
  for (const obj of objects) list.push(obj)
  parts[id] = list
}

function linkParts(parts: PartMap, id: string, sources: string[]): void {
  const list: THREE.Object3D[] = []
  for (const src of sources) for (const obj of parts[src] ?? []) list.push(obj)
  parts[id] = list
}

export type PalmSpecies = "sugar" | "coconut"

export function addPalmTree(parent: THREE.Object3D, x: number, y: number, z: number, mats: LandmarkMaterials, h = 9.5, _species?: PalmSpecies): void {
  const seed = x * 0.37 + z * 0.61;
  const variant = Math.floor(hash2(seed, 5.7) * 3) as 0 | 1 | 2;
  const tmpl = palmTemplateFor(mats.darkTimberMat, variant);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const yaw = hash2(seed + 7.1, z - 3.3) * Math.PI * 2;
  const lean = ((hash2(seed, 1.3) - 0.5) * 2 * 9 * Math.PI) / 180;
  g.rotation.set(0, yaw, lean);
  g.scale.set(1, h / 9.2, 1);
  const cast = [tmpl.parts.trunk, tmpl.parts.rachis, tmpl.parts.crown, tmpl.parts.coconuts];
  const mats4 = [tmpl.mats.bark, tmpl.mats.rachis, tmpl.mats.leaflets, tmpl.mats.coconuts];
  for (let i = 0; i < cast.length; i++) {
    const mesh = new THREE.Mesh(cast[i], mats4[i]);
    mesh.castShadow = true;
    mesh.receiveShadow = i < 2;
    g.add(mesh);
  }
  parent.add(g);
}

export function addBanyanCanopy(parent: THREE.Object3D, x: number, y: number, z: number, mats: LandmarkMaterials, scale = 1.0, species?: ShadeSpecies): void {
  const seed = x * 0.37 + z * 0.61;
  const kind: ShadeSpecies = species ?? (["chamchuri", "tamarind", "banyan"] as ShadeSpecies[])[Math.floor(hash2(seed, 8.3) * 3) % 3];
  const variant = (Math.floor(hash2(seed + 1.7, 3.9) * 3) % 3) as 0 | 1 | 2;
  const g = shadeTreeGroup(mats.darkTimberMat, kind, variant);
  g.position.set(x, y, z);
  const yaw = hash2(seed + 5.1, z - 2.7) * Math.PI * 2;
  const lean = ((hash2(seed, 1.3) - 0.5) * 2 * 5 * Math.PI) / 180;
  const heightScale = (0.42 + hash2(seed + 2.2, 3.1) * 0.2) * scale;
  const aspect = 0.88 + hash2(seed - 1.7, 4.3) * 0.24;
  g.rotation.set(0, yaw, lean);
  g.scale.set(heightScale * aspect, heightScale, heightScale * aspect);
  parent.add(g);
}

export function createExcavatedBrickGrid(width: number, depth: number, wallHeight: number, mats: LandmarkMaterials): THREE.Group {
  const grp = new THREE.Group();
  const walls = [
    [0, -depth * 0.5, width, 0.62],
    [0,  depth * 0.5, width, 0.62],
    [-width * 0.5, 0, 0.62, depth],
    [ width * 0.5, 0, 0.62, depth],
    [-width * 0.16, 0, 0.48, depth],
    [ width * 0.18, 0, 0.48, depth],
    [0, 0, width, 0.48]
  ];
  for (const [wx, wz, sx, sz] of walls) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, wallHeight, sz), mats.sharedBrickMat);
    wMesh.position.set(wx, wallHeight * 0.5, wz);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    grp.add(wMesh);
  }

  const brickGeo = new THREE.BoxGeometry(0.42, 0.11, 0.22);
  const inst = new THREE.InstancedMesh(brickGeo, mats.sharedBrickMat, 110);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const [wx, wz, sx, sz] of walls) {
    const alongX = sx > sz;
    const steps = Math.min(18, Math.floor((alongX ? sx : sz) / 0.85));
    for (let s = 0; s < steps && idx < 110; s++) {
      const t = (s / Math.max(1, steps - 1) - 0.5) * 0.9;
      dummy.position.set(
        wx + (alongX ? t * sx : (hash2(idx, 1) - 0.5) * 0.08),
        wallHeight + 0.04 + hash2(idx, 2) * 0.05,
        wz + (alongX ? (hash2(idx, 3) - 0.5) * 0.08 : t * sz)
      );
      dummy.rotation.set(0, alongX ? 0 : Math.PI / 2, (hash2(idx, 4) - 0.5) * 0.05);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  inst.count = idx;
  grp.add(inst);
  return grp;
}
export function buildJapaneseVillage(_mats: LandmarkMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartMap = {};
  const root = new THREE.Group();
  root.name = "japaneseVillage";
  root.userData.parts = parts;
  root.position.set(148, getTerrainHeight(152, 152), 152);
  root.rotation.y = 0.12;

  buildModel1JapaneseVillage(root, parts);

  const lantern = new THREE.PointLight(0xff9c4a, 0, 26);
  lantern.position.set(-2, 3.5, 0);
  root.add(lantern);
  lanterns.push(lantern);

  return root;
}
export function buildBaanHollanda(_mats: LandmarkMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartMap = {};
  const root = new THREE.Group();
  root.name = "baanHollanda";
  root.userData.parts = parts;
  root.position.set(132, getTerrainHeight(136, 86), 86);
  root.rotation.y = 0.22;

  buildModel2BaanHollanda(root, parts);

  const lantern = new THREE.PointLight(0xffa458, 0, 26);
  lantern.position.set(-2, 4.0, 2);
  root.add(lantern);
  lanterns.push(lantern);

  return root;
}
export function buildWatPhananChoeng(_mats: LandmarkMaterials, _lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartMap = {};
  const root = new THREE.Group();
  root.name = "watPhananChoeng";
  root.userData.parts = parts;
  root.position.set(106, 2.35, 24);
  root.rotation.y = 0.46;

  buildModel3WatPhananChoeng(root, parts);

  const buddhaGlow = new THREE.PointLight(0xffba42, 1.8, 44);
  buddhaGlow.position.set(23.4, 8.8, 2.2);
  root.add(buddhaGlow);

  return root;
}
export function buildPomPhet(mats: LandmarkMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartMap = {};
  const root = new THREE.Group();
  root.name = "pomPhet";
  root.userData.parts = parts;
  root.position.set(L3_ROOT.x, L3_ROOT.y, L3_ROOT.z);
  root.rotation.y = L3_ROOT.rotY;

  buildPomPhetDetail(root, parts, mats);
  linkParts(parts, "fort", ["rampart", "embrasures"]);

  addBanyanCanopy(root, 22, -0.32, -12, mats, 1.15, "banyan");
  addPalmTree(root, -10, -0.07, -26, mats, 10.5, "coconut");

  const fortTorch = new THREE.PointLight(0xff9442, 0, 28);
  fortTorch.position.set(0, 7.2, 6);
  root.add(fortTorch);
  lanterns.push(fortTorch);

  return root;
}
export function buildPortugueseAndStJoseph(mats: LandmarkMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  return buildPortugueseAndStJosephL4(mats, lanterns);
}
export function buildWatChaiwatthanaram(mats: LandmarkMaterials, lanterns: THREE.PointLight[]): THREE.Group {
  const parts: PartMap = {};
  const root = new THREE.Group();
  root.name = "watChaiwatthanaram";
  root.userData.parts = parts;
  root.position.set(-195, getTerrainHeight(-195, -74), -74);

  const waterfront = createWaterfrontEmbankmentAndRail(mats, 42, false);
  waterfront.rotation.y = Math.PI;
  waterfront.position.set(17.5, 0, 0);
  root.add(waterfront);
  addPart(parts, "riverside", waterfront);

  const cloisterR = 13.8;
  const cloisterWallThickness = 1.45;
  const cloisterSegs = [
    [0, -cloisterR, cloisterR * 2, cloisterWallThickness],
    [0,  cloisterR, cloisterR * 2, cloisterWallThickness],
    [-cloisterR, 0, cloisterWallThickness, cloisterR * 2],
    [ cloisterR, 0, cloisterWallThickness, cloisterR * 2]
  ];
  for (const [cx, cz, sx, sz] of cloisterSegs) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(sx, 2.15, sz), mats.sharedBrickWideMat);
    cw.position.set(-4.5 + cx, 1.07, cz);
    cw.castShadow = true;
    cw.receiveShadow = true;
    root.add(cw);
    addPart(parts, "cloister", cw);
    addPart(parts, "compound", cw);
  }

  buildCloisterDetail(root, parts, mats, { centerX: -4.5, radius: cloisterR, wallThickness: cloisterWallThickness });
  buildMerusDetail(root, parts, mats, -4.5, cloisterR);

  const upperTerrace = createThaiPlinth(17.6, 17.6, 3.1, mats, mats.sharedBrickWideMat);
  upperTerrace.position.set(-4.5, 0, 0);
  root.add(upperTerrace);
  addPart(parts, "compound", upperTerrace);

  buildSubPrangsDetail(root, parts, mats, -4.5, 3.05, [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]]);

  const mainPrang = createRedentedPrang(L5_MAIN_PRANG.baseWidth, L5_MAIN_PRANG.height, mats, true, {
    plinthRatio: L5_MAIN_PRANG.plinthRatio,
    shaftRatio: L5_MAIN_PRANG.shaftRatio,
    spireRatio: L5_MAIN_PRANG.spireRatio,
    finialScale: L5_MAIN_PRANG.finialScale,
  });
  mainPrang.position.set(-4.5, 3.05, 0);
  root.add(mainPrang);
  addPart(parts, "mainPrang", mainPrang);
  addPart(parts, "compound", mainPrang);
  buildMainPrangDetail(mainPrang, mats);

  buildCompoundDetail(root, parts, mats);
  buildRiversideDetail(root, parts, mats);

  addPalmTree(root, -22, 0, -20, mats, 12.0, "coconut");
  addPalmTree(root, -20, 0, 21, mats, 11.2, "sugar");
  addBanyanCanopy(root, -24, 0, 4, mats, 1.3, "tamarind");

  const prangDuskLight = new THREE.PointLight(0xff8c3b, 0, 46);
  prangDuskLight.position.set(8, 9, 0);
  root.add(prangDuskLight);
  lanterns.push(prangDuskLight);

  return root;
}

// Highlight ids from the approved detail map: those part meshes keep their object identity for highlight cloning.
const HIGHLIGHT_PART_IDS = new Set([
  "settlement", "stele", "ship", "museum", "warehouse", "vocship", "vihara", "buddha", "shrine",
  "waterfront", "rampart", "embrasures", "ruins", "church", "tower", "riverside", "compound",
  "cloister", "merus", "subPrangs", "mainPrang",
])
// Part ids whose meshes must stay separate objects for highlight cloning. Links (compound, fort,
// cloister, tower, etc.) reuse the same objects, so protecting the root ids is enough.
const HIGHLIGHT_ROOT_IDS = new Set([
  "settlement", "stele", "ship", "museum", "warehouse", "vocship", "vihara", "buddha", "shrine",
  "waterfront", "rampart", "embrasures", "ruins", "church", "tower", "riverside", "cloister",
  "merus", "subPrangs", "mainPrang",
])

const AMBIENT_TREE_SPOTS: Array<[number, number]> = [
  [18, -28], [-12, -24], [-48, -18], [-98, -22], [-132, -45], [-136, -92],
  [62, -55], [64, -95], [108, -48], [112, -92], [156, 118], [142, 52],
  [-28, 48], [-128, 44], [-188, -28], [-192, -122],
  [-110, -135], [-70, -145], [-30, -125], [60, 110],
  [170, -55], [180, -95], [20, 60], [-40, 70]
]

export function partsOf(root: THREE.Object3D): PartMap {
  const parts = root.userData.parts as PartMap | undefined
  return parts ?? {}
}

function resolveParts(root: THREE.Object3D): PartMap {
  root.updateMatrixWorld(true)
  const explicit = root.userData.parts as PartMap | undefined
  const parts: PartMap = {}
  if (explicit) for (const id of Object.keys(explicit)) parts[id] = explicit[id].slice()
  return parts
}

type PartBoxSnapshot = { box: THREE.Box3; objects: Set<THREE.Object3D> }

export type LandmarkBuildResult = {
  group: THREE.Group
  lanterns: THREE.PointLight[]
  parts: PartMap[]
  roots: THREE.Group[]
  rootBoxes: THREE.Box3[]
  partBoxes: Map<THREE.Object3D, THREE.Box3>[]
  partBoxList: THREE.Box3[][]
  partBoxOwners: Set<string>[][]
}

export function buildAllLandmarks(mats: LandmarkMaterials): LandmarkBuildResult {
  const group = new THREE.Group()
  group.name = 'landmarks'
  const lanterns: THREE.PointLight[] = []
  const roots: THREE.Group[] = [
    buildJapaneseVillage(mats, lanterns),
    buildBaanHollanda(mats, lanterns),
    buildWatPhananChoeng(mats, lanterns),
    buildPomPhet(mats, lanterns),
    buildPortugueseAndStJoseph(mats, lanterns),
    buildWatChaiwatthanaram(mats, lanterns),
  ]
  for (const root of roots) {
    root.traverse((obj) => {
      if (obj.name) return
      obj.name = root.name
    })
    group.add(root)
  }
  const treeStart = group.children.length
  for (const [tx, tz] of AMBIENT_TREE_SPOTS) {
    if (getRiverSDF(tx, tz) > 7.5) {
      const ty = getTerrainHeight(tx, tz)
      if (hash2(tx, tz) > 0.45) addPalmTree(group, tx, ty, tz, mats, 9 + hash2(tz, tx) * 3.5)
      else addBanyanCanopy(group, tx, ty, tz, mats, 0.95 + hash2(tx, tz) * 0.35)
    }
  }
  const treeGroups = group.children.slice(treeStart)
  for (const tg of treeGroups) {
    if (!(tg instanceof THREE.Group)) continue
    // tree geometry sits at the group origin (children carry local offsets): merge siblings per material in place
    mergeStaticChildren(tg)
  }
  // Snapshot the camera-relevant bounds before merging so computeStopCameras keeps the exact same stop views.
  group.updateMatrixWorld(true)
  const rootBoxes: THREE.Box3[] = roots.map((r) => new THREE.Box3().setFromObject(r))
  const partBoxes: Map<THREE.Object3D, THREE.Box3>[] = roots.map((root) => {
    const map = new Map<THREE.Object3D, THREE.Box3>()
    const parts = root.userData.parts as PartMap | undefined
    if (parts) {
      for (const id of Object.keys(parts)) {
        for (const obj of parts[id]) {
          if (map.has(obj)) continue
          obj.updateMatrixWorld(true)
          map.set(obj, new THREE.Box3().setFromObject(obj))
        }
      }
    }
    return map
  })
  const partBoxList: THREE.Box3[][] = roots.map((root) => {
    const boxes: THREE.Box3[] = []
    const seen = new Set<THREE.Mesh>()
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || seen.has(mesh)) return
      seen.add(mesh)
      const box = new THREE.Box3().setFromObject(mesh)
      if (!box.isEmpty()) boxes.push(box)
    })
    return boxes
  })
  const partBoxOwners: Set<string>[][] = roots.map((root) => {
    const owners: Set<string>[] = []
    const parts = root.userData.parts as PartMap | undefined
    const meshOwner = new Map<THREE.Mesh, Set<string>>()
    if (parts) {
      for (const id of Object.keys(parts)) {
        for (const obj of parts[id]) {
          obj.traverse((c) => {
            const mesh = c as THREE.Mesh
            if (!mesh.isMesh) return
            let set = meshOwner.get(mesh)
            if (!set) { set = new Set(); meshOwner.set(mesh, set) }
            set.add(id)
          })
        }
      }
    }
    const seen = new Set<THREE.Mesh>()
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || seen.has(mesh)) return
      seen.add(mesh)
      const box = new THREE.Box3().setFromObject(mesh)
      if (box.isEmpty()) return
      const set = new Set<string>(meshOwner.get(mesh) ?? [])
      owners.push(set)
    })
    return owners
  })
  // Merge 1: static sibling meshes per material inside every group of a landmark root.
  for (const root of roots) mergeLandmarkRoot(root, HIGHLIGHT_ROOT_IDS)
  // Merge 2: nested part groups (merus, subPrangs, mainPrang, cloister, compound, settlement, ...) merge their
  // remaining meshes per material across the whole part subtree. Highlight clones by traversal, so identity
  // inside a part is not required.
  const subtreeIds = new Set(["merus", "subPrangs", "mainPrang", "cloister", "compound", "settlement", "vihara", "shrine", "rampart", "embrasures", "ruins", "church", "riverside"])
  for (const root of roots) {
    const parts = root.userData.parts as PartMap | undefined
    if (!parts) continue
    for (const id of Object.keys(parts)) {
      if (!subtreeIds.has(id)) continue
      for (const obj of parts[id]) {
        if ((obj as THREE.Group).isGroup && !obj.userData.dynamic) mergeSubtreeByMaterial(obj, null)
      }
    }
  }
  group.updateMatrixWorld(true)
  const parts = roots.map(resolveParts)
  return { group, lanterns, parts, roots, rootBoxes, partBoxes, partBoxList, partBoxOwners }
}