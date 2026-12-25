// Ported verbatim from the reference build section 6 (geometry math unchanged; shared materials injected via `mats`).
import * as THREE from 'three'
import { hash2 } from './noise'
import type { SceneMaterials } from './materials'

export type ArchitectureMaterials = Pick<
  SceneMaterials,
  | 'sharedBrickMat'
  | 'sharedBrickWideMat'
  | 'sharedBrickTowerMat'
  | 'sharedLateriteMat'
  | 'stuccoWarmWhite'
  | 'stuccoReliefMat'
  | 'stuccoAgedMat'
  | 'teakMat'
  | 'darkTimberMat'
  | 'goldLeafMat'
  | 'bronzeCannonMat'
  | 'roofTileRedMat'
  | 'roofTileGreenMat'
  | 'ropeMat'
  | 'sailMapTan'
  | 'sailMapRust'
>

export type ThaiPlinthOptions = { hasSinghaLegs?: boolean; useStuccoFrieze?: boolean; bossDetail?: boolean }
export type TradingShipOptions = {
  length?: number
  sailMat?: THREE.Texture
  isDutch?: boolean
  gunPorts?: number
  flag?: 'auto' | 'redSeal' | 'tricolor' | 'none'
  pennant?: boolean
}
export type RedentedPrangOptions = {
  plinthRatio?: number
  shaftRatio?: number
  spireRatio?: number
  stair?: boolean
  finialScale?: number
}
export type ThaiRoofOptions = { ridgeCaps?: boolean; tileRibs?: boolean }
export type ChineseRoofOptions = { tiers?: number; ridgeOrnament?: boolean; tileRibs?: boolean }
export type ThatchedRoofOptions = { tiers?: number; lashings?: boolean }
export type EmbankmentOptions = { edgeDetail?: boolean; mooringPosts?: boolean }

export function addInstancedBrickCourseRelief(parent: THREE.Object3D, w: number, h: number, d: number, yCenter: number, mats: ArchitectureMaterials, count = 48): void {
  const bGeo = new THREE.BoxGeometry(0.46, 0.12, 0.24);
  const inst = new THREE.InstancedMesh(bGeo, mats.sharedBrickMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const face = i % 4;
    const u = (hash2(i, 3.7) - 0.5) * 0.88;
    const v = (hash2(i, 9.1) - 0.5) * 0.76;
    const jut = 0.03 + hash2(i, 5.3) * 0.06;
    if (face === 0 || face === 1) {
      const sgn = face === 0 ? 1 : -1;
      dummy.position.set(u * w, yCenter + v * h, sgn * (d * 0.5 + jut));
      dummy.rotation.set(0, 0, (hash2(i, 2.2) - 0.5) * 0.04);
    } else {
      const sgn = face === 2 ? 1 : -1;
      dummy.position.set(sgn * (w * 0.5 + jut), yCenter + v * h, u * d);
      dummy.rotation.set(0, Math.PI / 2, (hash2(i, 2.2) - 0.5) * 0.04);
    }
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  parent.add(inst);
}

export function createThaiPlinth(w: number, d: number, h: number, mats: ArchitectureMaterials, mat: THREE.Material = mats.sharedBrickWideMat, opts: ThaiPlinthOptions = {}): THREE.Group {
  const { hasSinghaLegs = true, useStuccoFrieze = false, bossDetail = true } = opts;
  const grp = new THREE.Group();
  const waistMat = useStuccoFrieze ? mats.stuccoReliefMat : mats.stuccoAgedMat;
  const tiers = [
    { sx: 1.0,  sz: 1.0,  yh: 0.24, m: mat },      // ฐานเขียงล่าง
    { sx: 0.93, sz: 0.93, yh: 0.18, m: mat },      // ฐานเขียงบน
    { sx: 0.87, sz: 0.87, yh: 0.16, m: mat },      // บัวคว่ำ
    { sx: 0.79, sz: 0.79, yh: 0.22, m: waistMat }, // ท้องไม้ลูกแก้วอกไก่ประดับปูนปั้นประจำยาม
    { sx: 0.88, sz: 0.88, yh: 0.20, m: mat }       // บัวหงายรับองค์เรือนธาตุ
  ];
  let curY = 0;
  let waistMidY = 0;
  for (let idx = 0; idx < tiers.length; idx++) {
    const t = tiers[idx];
    const th = h * t.yh;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * t.sx, th, d * t.sz), t.m);
    m.position.y = curY + th * 0.5;
    m.castShadow = idx === 0;
    m.receiveShadow = true;
    grp.add(m);
    if (idx === 3) waistMidY = curY + th * 0.5;
    curY += th;
  }

  // ลูกแก้วอกไก่ (central horizontal fillet molding along the waist)
  const fillet = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.825, h * 0.055, d * 0.825),
    useStuccoFrieze ? mats.stuccoWarmWhite : mats.stuccoAgedMat
  );
  fillet.position.y = waistMidY;
  grp.add(fillet);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.905, h * 0.04, d * 0.905),
    useStuccoFrieze ? mats.stuccoWarmWhite : mat
  );
  cap.position.y = h - h * 0.02;
  cap.receiveShadow = true;
  grp.add(cap);

  if (bossDetail && w > 0.6 && d > 0.6) {
    const bossMat = useStuccoFrieze ? mats.stuccoWarmWhite : mats.stuccoAgedMat;
    const bossInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), bossMat, 12);
    const dummy = new THREE.Object3D();
    const bossSize = Math.min(0.16, Math.max(0.04, Math.min(w, d) * 0.022));
    const hx = w * 0.395;
    const hz = d * 0.395;
    let bi = 0;
    for (const faceAxis of [0, 1]) {
      for (const sgn of [-1, 1]) {
        for (let k = -1; k <= 1; k++) {
          if (faceAxis === 0) {
            dummy.position.set(k * hx * 0.58, waistMidY, sgn * hz * 1.01);
            dummy.rotation.set(0, 0, 0);
          } else {
            dummy.position.set(sgn * hx * 1.01, waistMidY, k * hz * 0.58);
            dummy.rotation.set(0, Math.PI / 2, 0);
          }
          dummy.scale.set(bossSize, bossSize * 1.15, bossSize * 0.45);
          dummy.updateMatrix();
          bossInst.setMatrixAt(bi++, dummy.matrix);
        }
      }
    }
    bossInst.castShadow = false;
    grp.add(bossInst);
  }

  // ขาสิงห์ (Singha lion-paw corner brackets) & ประจำยาม (diamond bosses)
  if (hasSinghaLegs && h >= 1.0) {
    const legH = h * 0.42;
    const legY = h * 0.42 + legH * 0.42;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const paw = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(0.55, w * 0.08), legH, Math.min(0.55, d * 0.08)),
          useStuccoFrieze ? mats.stuccoWarmWhite : mats.stuccoAgedMat
        );
        paw.position.set(sx * w * 0.42, legY, sz * d * 0.42);
        grp.add(paw);
      }
    }
  }

  return grp;
}

export function createRedentedPrang(baseWidth: number, totalHeight: number, mats: ArchitectureMaterials, isMain = false, opts: RedentedPrangOptions = {}): THREE.Group {
  const {
    plinthRatio = 0.22,
    shaftRatio = 0.30,
    spireRatio = 0.40,
    stair = isMain,
    finialScale = 1,
  } = opts;
  const grp = new THREE.Group();
  const plinthH = totalHeight * plinthRatio;
  grp.add(createThaiPlinth(baseWidth, baseWidth, plinthH, mats, mats.sharedBrickWideMat, { hasSinghaLegs: true, useStuccoFrieze: false }));

  const shaftH = totalHeight * shaftRatio;
  const coreW = baseWidth * 0.62;
  const ratios = [
    [1.0, 0.56],
    [0.56, 1.0],
    [0.82, 0.82],
    [0.92, 0.68],
    [0.68, 0.92]
  ];
  for (const [rx, rz] of ratios) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(coreW * rx, shaftH, coreW * rz),
      mats.sharedBrickTowerMat
    );
    box.position.y = plinthH + shaftH * 0.5;
    box.castShadow = true;
    box.receiveShadow = true;
    grp.add(box);
  }

  // Weathered stucco cornice frieze around top of redented sanctuary shaft
  const shaftBaseMold = new THREE.Mesh(
    new THREE.BoxGeometry(coreW * 0.99, shaftH * 0.06, coreW * 0.99),
    mats.stuccoAgedMat
  );
  shaftBaseMold.position.y = plinthH + shaftH * 0.03;
  grp.add(shaftBaseMold);

  const lowerCornice = new THREE.Mesh(
    new THREE.BoxGeometry(coreW * 0.96, shaftH * 0.055, coreW * 0.96),
    mats.stuccoAgedMat
  );
  lowerCornice.position.y = plinthH + shaftH * 0.86;
  grp.add(lowerCornice);

  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(coreW * 0.88, shaftH * 0.11, coreW * 0.88),
    mats.stuccoAgedMat
  );
  cornice.position.y = plinthH + shaftH * 0.94;
  grp.add(cornice);

  if (isMain) {
    addInstancedBrickCourseRelief(grp, coreW * 0.84, shaftH * 0.82, coreW * 0.84, plinthH + shaftH * 0.48, mats, 64);
  }

  // Pass B: Deep 4-Directional Sanctuary Niches (ซุ้มจระนำ 4 ทิศ พร้อมซุ้มบันแถลงปูนปั้นและพระพุทธรูปในซุ้ม)
  const nicheDarkMat = new THREE.MeshStandardMaterial({ color: 0x21120c, roughness: 0.94 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const nicheGrp = new THREE.Group();
    nicheGrp.position.set(
      Math.sin(ang) * (coreW * 0.50),
      plinthH,
      Math.cos(ang) * (coreW * 0.50)
    );
    nicheGrp.rotation.y = ang;

    const nw = coreW * 0.36;
    const nh = shaftH * 0.72;
    const nd = coreW * 0.22;

    // Projecting brick porch body
    const porch = new THREE.Mesh(new THREE.BoxGeometry(nw, nh, nd), mats.sharedBrickMat);
    porch.position.set(0, nh * 0.5, nd * 0.25);
    porch.castShadow = true;
    nicheGrp.add(porch);

    // Recessed sanctuary cavity
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(nw * 0.54, nh * 0.68, nd * 0.55), nicheDarkMat);
    cavity.position.set(0, nh * 0.42, nd * 0.52);
    nicheGrp.add(cavity);

    // Twin stucco pilasters flanking niche
    for (const sgn of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(nw * 0.12, nh * 0.72, nd * 0.22), mats.stuccoAgedMat);
      pil.position.set(sgn * nw * 0.36, nh * 0.40, nd * 0.68);
      const capital = new THREE.Mesh(new THREE.BoxGeometry(nw * 0.18, nh * 0.045, nd * 0.26), mats.stuccoWarmWhite);
      capital.position.set(sgn * nw * 0.36, nh * 0.77, nd * 0.68);
      nicheGrp.add(pil, capital);
    }

    // Tiered stucco Banthalaeng pediment arch (หน้าบันซุ้มจระนำปูนปั้นซ้อนชั้น)
    const ped1 = new THREE.Mesh(new THREE.ConeGeometry(nw * 0.48, nh * 0.34, 4), mats.stuccoAgedMat);
    ped1.rotation.y = Math.PI / 4;
    ped1.scale.set(1.0, 1.0, 0.42);
    ped1.position.set(0, nh * 0.92, nd * 0.56);
    nicheGrp.add(ped1);

    const ped2 = new THREE.Mesh(new THREE.ConeGeometry(nw * 0.32, nh * 0.26, 4), mats.stuccoWarmWhite);
    ped2.rotation.y = Math.PI / 4;
    ped2.scale.set(1.0, 1.0, 0.46);
    ped2.position.set(0, nh * 1.06, nd * 0.64);
    nicheGrp.add(ped2);

    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(nw * 0.30, Math.max(0.05, nw * 0.035), 5, 10, Math.PI),
      mats.stuccoWarmWhite
    );
    archRing.position.set(0, nh * 0.70, nd * 0.74);
    nicheGrp.add(archRing);

    const porchStep = new THREE.Mesh(new THREE.BoxGeometry(nw * 1.08, nh * 0.07, nd * 1.1), mats.stuccoAgedMat);
    porchStep.position.set(0, nh * 0.035, nd * 0.28);
    nicheGrp.add(porchStep);

    // Standing Gilded/Bronze Buddha Statue inside the directional niche!
    const statuePed = new THREE.Mesh(new THREE.CylinderGeometry(nw * 0.13, nw * 0.16, nh * 0.12, 8), mats.stuccoAgedMat);
    statuePed.position.set(0, nh * 0.15, nd * 0.62);
    const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(nw * 0.18, nw * 0.15, nh * 0.05, 8), mats.stuccoWarmWhite);
    lotusBase.position.set(0, nh * 0.095, nd * 0.63);
    const statueBody = new THREE.Mesh(new THREE.CylinderGeometry(nw * 0.08, nw * 0.11, nh * 0.36, 8), mats.goldLeafMat);
    statueBody.position.set(0, nh * 0.38, nd * 0.63);
    const statueHead = new THREE.Mesh(new THREE.SphereGeometry(nw * 0.075, 8, 8), mats.goldLeafMat);
    statueHead.position.set(0, nh * 0.60, nd * 0.63);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(nw * 0.11, nw * 0.018, 5, 12), mats.goldLeafMat);
    halo.position.set(0, nh * 0.60, nd * 0.655);
    const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(nw * 0.032, 6, 6), mats.goldLeafMat);
    ushnisha.position.set(0, nh * 0.665, nd * 0.63);
    nicheGrp.add(statuePed, lotusBase, statueBody, statueHead, halo, ushnisha);

    grp.add(nicheGrp);
  }

  let curY = plinthH + shaftH;
  const spireH = totalHeight * spireRatio;
  const tiers = 7;
  const stuccoAntefixPos: Array<[number, number, number, number, number, number, number, number]> = [];
  const brickAntefixPos: Array<[number, number, number, number, number, number, number, number]> = [];
  for (let t = 0; t < tiers; t++) {
    const frac = t / tiers;
    const scale = Math.pow(1 - frac * 0.72, 1.15);
    const th = (spireH / tiers) * (1.06 - frac * 0.12);
    const tw = coreW * 0.84 * scale;

    const mainTier = new THREE.Mesh(new THREE.BoxGeometry(tw, th * 0.74, tw), mats.sharedBrickMat);
    mainTier.position.y = curY + th * 0.37;
    mainTier.castShadow = true;
    grp.add(mainTier);

    // Stucco lotus waist band between spire tiers
    const band = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.92, th * 0.18, tw * 0.92), mats.stuccoAgedMat);
    band.position.y = curY + th * 0.82;
    grp.add(band);

    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(tw * 1.14, th * 0.55, tw * 0.54), mats.sharedBrickMat);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.54, th * 0.55, tw * 1.14), mats.sharedBrickMat);
    cross1.position.y = cross2.position.y = curY + th * 0.32;
    grp.add(cross1, cross2);

    // Pass B: Sculpted Klip Khanun (กลีบขนุนปรางค์) corner petal antefixes on spire tiers
    if (t < 5) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const jitter = hash2(t * 13.7 + sx * 3.1, sz * 5.3);
          const tuple: [number, number, number, number, number, number, number, number] = [
            sx * tw * 0.46, curY + th * 0.46, sz * tw * 0.46,
            tw * 0.11 * (0.85 + jitter * 0.3), th * 0.72 * (0.82 + jitter * 0.36), tw * 0.085,
            sx * 0.10, sz * 0.10,
          ];
          if (t % 2 === 0) stuccoAntefixPos.push(tuple);
          else brickAntefixPos.push(tuple);
        }
      }
    }

    curY += th;
  }

  const antefixGeo = new THREE.ConeGeometry(1, 1, 4);
  const addAntefixes = (list: Array<[number, number, number, number, number, number, number, number]>, mat: THREE.Material): void => {
    if (list.length === 0) return;
    const inst = new THREE.InstancedMesh(antefixGeo, mat, list.length);
    const d = new THREE.Object3D();
    list.forEach(([x, y, z, sx, sy, sz, rx, rz], idx) => {
      d.position.set(x, y, z);
      d.rotation.set(rx, Math.PI / 4, rz);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      inst.setMatrixAt(idx, d.matrix);
    });
    inst.castShadow = false;
    grp.add(inst);
  };
  addAntefixes(stuccoAntefixPos, mats.stuccoAgedMat);
  addAntefixes(brickAntefixPos, mats.sharedBrickMat);

  const bud = new THREE.Mesh(
    new THREE.SphereGeometry(coreW * 0.16, 12, 10),
    mats.stuccoAgedMat
  );
  bud.scale.set(1, 1.75, 1);
  bud.position.y = curY + coreW * 0.18;
  grp.add(bud);

  const petalGeo = new THREE.ConeGeometry(1, 1, 4);
  const petals = new THREE.InstancedMesh(petalGeo, mats.stuccoAgedMat, 8);
  const petalDummy = new THREE.Object3D();
  const petalRadius = coreW * 0.18;
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    petalDummy.position.set(Math.cos(ang) * petalRadius, curY + coreW * 0.045, Math.sin(ang) * petalRadius);
    petalDummy.quaternion.setFromAxisAngle(new THREE.Vector3(Math.sin(ang), 0, -Math.cos(ang)), 0.62);
    petalDummy.scale.set(coreW * 0.07, coreW * 0.22, coreW * 0.045);
    petalDummy.updateMatrix();
    petals.setMatrixAt(p, petalDummy.matrix);
  }
  petals.castShadow = false;
  grp.add(petals);

  // Multi-tiered Noppasul (นภศูลโลหะปิดทองพร้อมฉัตรซ้อน)
  const finialH = (isMain ? 3.4 : 1.9) * finialScale;
  const spireRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.085, finialH, 8),
    mats.goldLeafMat
  );
  spireRod.position.y = curY + coreW * 0.32 + finialH * 0.5;
  spireRod.castShadow = true;
  grp.add(spireRod);

  for (const ringFrac of [0.28, 0.52, 0.74]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry((1 - ringFrac * 0.55) * (isMain ? 0.34 : 0.20) * finialScale, 0.025, 6, 12),
      mats.goldLeafMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = curY + coreW * 0.32 + finialH * ringFrac;
    grp.add(ring);
  }

  const finialY = curY + coreW * 0.32 + finialH;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry((isMain ? 0.16 : 0.10) * finialScale, 8, 8), mats.goldLeafMat);
  finialOrb.position.y = finialY + 0.08 * finialScale;
  const finialTip = new THREE.Mesh(new THREE.ConeGeometry((isMain ? 0.09 : 0.06) * finialScale, 0.55 * finialScale, 6), mats.goldLeafMat);
  finialTip.position.y = finialY + 0.38 * finialScale;
  grp.add(finialOrb, finialTip);

  if (stair) {
    const stepCount = 10;
    const climbH = plinthH;
    const runLen = plinthH * 0.9;
    const innerR = baseWidth * 0.5;
    const outerR = innerR + runLen;
    const stepInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats.sharedBrickMat, stepCount * 4);
    const stepDummy = new THREE.Object3D();
    let si = 0;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      for (let k = 0; k < stepCount; k++) {
        const radial = outerR - ((k + 0.5) / stepCount) * runLen;
        const hStep = ((k + 1) / stepCount) * climbH;
        stepDummy.position.set(Math.sin(ang) * radial, hStep * 0.5, Math.cos(ang) * radial);
        stepDummy.rotation.set(0, ang, 0);
        stepDummy.scale.set(baseWidth * 0.20, hStep, runLen / stepCount * 1.08);
        stepDummy.updateMatrix();
        stepInst.setMatrixAt(si++, stepDummy.matrix);
      }
    }
    stepInst.castShadow = true;
    stepInst.receiveShadow = true;
    grp.add(stepInst);
  }

  return grp;
}

function roofCurvePoint(w: number, h: number, side: number, t: number): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: side * (u * u * w * 0.56 + 2 * u * t * w * 0.24),
    y: 2 * u * t * h * 0.38 + t * t * h,
  };
}

function addRoofRidgeCaps(
  grp: THREE.Group,
  w: number,
  l: number,
  h: number,
  yOff: number,
  tileMat: THREE.Material,
  endMat: THREE.Material = tileMat
): void {
  const ridgeR = Math.min(0.22, Math.max(0.075, Math.min(w, l) * 0.018));
  const ridgeLen = l * 0.98;
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(ridgeR, ridgeR, ridgeLen, 6), tileMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, yOff + h + ridgeR * 0.15, 0);
  ridge.castShadow = false;
  grp.add(ridge);
  for (const zSign of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.ConeGeometry(ridgeR * 1.25, ridgeR * 3.2, 5), endMat);
    endCap.position.set(0, yOff + h + ridgeR * 0.55, zSign * ridgeLen * 0.5);
    endCap.rotation.x = zSign * 0.55;
    grp.add(endCap);
  }
}

function addRoofTileRibs(grp: THREE.Group, w: number, l: number, h: number, yOff: number, tileMat: THREE.Material): void {
  const ribCount = Math.max(4, Math.min(18, Math.round(l / 1.1)));
  const ribGeo = new THREE.BoxGeometry(1, 0.07, 0.11);
  const ribs = new THREE.InstancedMesh(ribGeo, tileMat, ribCount * 4);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < ribCount; i++) {
    const z = ((i + 0.5) / ribCount - 0.5) * l * 0.9;
    for (const side of [-1, 1]) {
      for (let seg = 0; seg < 2; seg++) {
        const t0 = seg === 0 ? 0.04 : 0.5;
        const t1 = seg === 0 ? 0.5 : 0.97;
        const p0 = roofCurvePoint(w, h, side, t0);
        const p1 = roofCurvePoint(w, h, side, t1);
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        let nx = -dy / len;
        let ny = dx / len;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        dummy.position.set((p0.x + p1.x) * 0.5 + nx * 0.035, yOff + (p0.y + p1.y) * 0.5 + ny * 0.035, z);
        dummy.rotation.set(0, 0, ang);
        dummy.scale.set(len * 1.02, 1, 1);
        dummy.updateMatrix();
        ribs.setMatrixAt(idx++, dummy.matrix);
      }
    }
  }
  ribs.castShadow = false;
  grp.add(ribs);
}

export function createThaiTieredRoof(width: number, length: number, height: number, mats: ArchitectureMaterials, tileMat: THREE.Material = mats.roofTileRedMat, opts: ThaiRoofOptions = {}): THREE.Group {
  const { ridgeCaps = true, tileRibs = true } = opts;
  const grp = new THREE.Group();
  for (let tier = 0; tier < 2; tier++) {
    const s = tier === 0 ? 1.0 : 0.78;
    const yOff = tier * (height * 0.45);
    const w = width * s;
    const l = length * s;
    const h = height * 0.62;

    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.56, 0);
    shape.quadraticCurveTo(-w * 0.24, h * 0.38, 0, h);
    shape.quadraticCurveTo(w * 0.24, h * 0.38, w * 0.56, 0);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: l, bevelEnabled: false });
    extrude.translate(0, 0, -l * 0.5);
    const roofMesh = new THREE.Mesh(extrude, tileMat);
    roofMesh.position.y = yOff;
    roofMesh.castShadow = true;
    grp.add(roofMesh);
    if (ridgeCaps) addRoofRidgeCaps(grp, w, l, h, yOff, tileMat, tileMat);
    if (tileRibs) addRoofTileRibs(grp, w, l, h, yOff, tileMat);

    // Pass B: Carved Stucco & Gilded Pediment Tympanum (หน้าบันลายปูนปั้นปิดทอง) + Bargeboards & Hang Hong finials
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-w * 0.46, 0.05);
    pedShape.lineTo(0, h * 0.88);
    pedShape.lineTo(w * 0.46, 0.05);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.18, bevelEnabled: false });
    pedGeo.translate(0, 0, -0.09);

    for (const zSign of [-1, 1]) {
      const tympanum = new THREE.Mesh(pedGeo, tier === 1 ? mats.goldLeafMat : mats.stuccoReliefMat);
      tympanum.position.set(0, yOff, zSign * (l * 0.49));
      grp.add(tympanum);

      const chofa = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.45, 6),
        mats.goldLeafMat
      );
      chofa.position.set(0, yOff + h + 0.55, zSign * (l * 0.5 + 0.12));
      chofa.rotation.x = zSign * 0.36;
      grp.add(chofa);

      // Hang Hong (หางหงส์) upturned naga-tail eaves finials at both lower corners
      for (const xSign of [-1, 1]) {
        const hangHong = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.68, 5), mats.goldLeafMat);
        hangHong.position.set(xSign * w * 0.55, yOff + 0.26, zSign * (l * 0.5 + 0.05));
        hangHong.rotation.z = -xSign * 0.42;
        grp.add(hangHong);
      }
    }
  }
  return grp;
}

export function createChineseTieredRoof(
  width: number,
  length: number,
  height: number,
  mats: ArchitectureMaterials,
  tileMat: THREE.Material = mats.roofTileGreenMat,
  opts: ChineseRoofOptions = {}
): THREE.Group {
  const { tiers = 2, ridgeOrnament = true, tileRibs = true } = opts;
  const grp = new THREE.Group();
  const tierCount = Math.max(1, Math.min(3, Math.floor(tiers)));
  for (let tier = 0; tier < tierCount; tier++) {
    const s = 1 - tier * 0.22;
    const yOff = tier * (height * 0.42);
    const w = width * s;
    const l = length * s;
    const h = height * 0.58;

    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.56, 0);
    shape.quadraticCurveTo(-w * 0.24, h * 0.38, 0, h);
    shape.quadraticCurveTo(w * 0.24, h * 0.38, w * 0.56, 0);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: l, bevelEnabled: false });
    extrude.translate(0, 0, -l * 0.5);
    const roofMesh = new THREE.Mesh(extrude, tileMat);
    roofMesh.position.y = yOff;
    roofMesh.castShadow = true;
    grp.add(roofMesh);

    addRoofRidgeCaps(grp, w, l, h, yOff, tileMat, ridgeOrnament ? mats.goldLeafMat : tileMat);
    if (tileRibs) addRoofTileRibs(grp, w, l, h, yOff, tileMat);

    for (const zSign of [-1, 1]) {
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-w * 0.46, 0.04);
      gableShape.lineTo(0, h * 0.9);
      gableShape.lineTo(w * 0.46, 0.04);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.14, bevelEnabled: false });
      gableGeo.translate(0, 0, -0.07);
      const gable = new THREE.Mesh(gableGeo, mats.stuccoWarmWhite);
      gable.position.set(0, yOff, zSign * (l * 0.49));
      grp.add(gable);

      for (const xSign of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 5), tileMat);
        horn.position.set(xSign * w * 0.57, yOff + 0.3, zSign * (l * 0.5 + 0.02));
        horn.rotation.z = -xSign * 1.02;
        horn.rotation.x = zSign * 0.18;
        grp.add(horn);
      }
    }
    if (ridgeOrnament) {
      const ridgeJewel = new THREE.Mesh(new THREE.SphereGeometry(0.15 * (1 - tier * 0.18), 7, 6), mats.goldLeafMat);
      ridgeJewel.position.set(0, yOff + h + 0.34, 0);
      grp.add(ridgeJewel);
    }
  }
  return grp;
}

export function createThatchedRoof(
  width: number,
  length: number,
  height: number,
  mats: ArchitectureMaterials,
  thatchMat: THREE.Material,
  opts: ThatchedRoofOptions = {}
): THREE.Group {
  const { tiers = 1, lashings = true } = opts;
  const grp = new THREE.Group();
  const tierCount = Math.max(1, Math.min(2, Math.floor(tiers)));
  for (let tier = 0; tier < tierCount; tier++) {
    const s = 1 - tier * 0.18;
    const yOff = tier * (height * 0.30);
    const w = width * s;
    const l = length * s;
    const h = height * (tierCount > 1 ? 0.74 : 0.95);

    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.58, 0);
    shape.quadraticCurveTo(-w * 0.22, h * 0.36, 0, h);
    shape.quadraticCurveTo(w * 0.22, h * 0.36, w * 0.58, 0);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: l, bevelEnabled: false });
    extrude.translate(0, 0, -l * 0.5);
    const roofMesh = new THREE.Mesh(extrude, thatchMat);
    roofMesh.position.y = yOff;
    roofMesh.castShadow = true;
    grp.add(roofMesh);

    const ridgeR = Math.min(0.24, Math.max(0.09, height * 0.075));
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(ridgeR, ridgeR, l * 0.98, 7), thatchMat);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(0, yOff + h + ridgeR * 0.2, 0);
    roll.castShadow = false;
    grp.add(roll);

    if (lashings) {
      const count = Math.max(3, Math.min(14, Math.round(l / 0.85)));
      const bandGeo = new THREE.TorusGeometry(ridgeR * 1.06, 0.032, 4, 8);
      const bands = new THREE.InstancedMesh(bandGeo, mats.ropeMat, count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const z = ((i + 0.5) / count - 0.5) * l * 0.9;
        dummy.position.set(0, yOff + h + ridgeR * 0.2, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bands.setMatrixAt(i, dummy.matrix);
      }
      bands.castShadow = false;
      grp.add(bands);
    }

    for (const zSign of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, ridgeR * 2.3, 0.16), mats.darkTimberMat);
      cap.position.set(0, yOff + h + ridgeR * 0.2, zSign * l * 0.5);
      grp.add(cap);
    }
  }
  return grp;
}

export function createWaterfrontEmbankmentAndRail(mats: ArchitectureMaterials, length = 26, hasBalustrade = true, railColor = 0xf2ebe0, opts: EmbankmentOptions = {}): THREE.Group {
  const { edgeDetail = true, mooringPosts = true } = opts;
  const grp = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 3.2, length),
    mats.sharedBrickWideMat
  );
  wall.position.set(0, -1.55, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);

  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.22, length + 0.3),
    mats.stuccoWarmWhite
  );
  coping.position.set(0, 0.1, 0);
  coping.receiveShadow = true;
  grp.add(coping);

  if (hasBalustrade) {
    const postMat = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.65 });
    const ironBarMat = new THREE.MeshStandardMaterial({ color: 0x2a2927, roughness: 0.45, metalness: 0.72 });
    const postCount = Math.floor(length / 1.8);
    for (let i = 0; i <= postCount; i++) {
      const z = -length * 0.48 + (i / postCount) * (length * 0.96);
      if (Math.abs(z) < 1.9) continue;

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), postMat);
      post.position.set(-0.65, 0.72, z);
      grp.add(post);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), postMat);
      cap.position.set(-0.65, 1.30, z);
      grp.add(cap);
    }

    for (const side of [-1, 1]) {
      const segLen = length * 0.48 - 2.0;
      const zCenter = side * (2.0 + segLen * 0.5);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, segLen), postMat);
      topRail.position.set(-0.65, 1.18, zCenter);
      grp.add(topRail);

      const midRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, segLen, 8), ironBarMat);
      midRail.rotation.x = Math.PI / 2;
      midRail.position.set(-0.65, 0.76, zCenter);
      grp.add(midRail);

      const lowRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, segLen, 8), ironBarMat);
      lowRail.rotation.x = Math.PI / 2;
      lowRail.position.set(-0.65, 0.44, zCenter);
      grp.add(lowRail);
    }
  }

  if (edgeDetail) {
    const stoneCount = Math.max(4, Math.round(length / 1.8));
    const lateriteCount = Math.ceil(stoneCount / 2);
    const brickCount = stoneCount - lateriteCount;
    const stoneGeo = new THREE.BoxGeometry(1, 1, 1);
    const addStones = (count: number, mat: THREE.Material, parity: number): void => {
      if (count <= 0) return;
      const inst = new THREE.InstancedMesh(stoneGeo, mat, count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const idx = i * 2 + parity;
        const f = (idx + 0.5) / stoneCount;
        const z = (f - 0.5) * length * 0.94;
        if (Math.abs(z) < 1.9) {
          dummy.position.set(-1.05, -0.45, z);
          dummy.scale.set(0.001, 0.001, 0.001);
        } else {
          const h1 = hash2(idx, 2.3);
          const h2 = hash2(idx, 6.1);
          dummy.position.set(-1.06 - h2 * 0.05, -0.45 + (h1 - 0.5) * 0.12, z);
          dummy.rotation.set(0, (h2 - 0.5) * 0.09, 0);
          dummy.scale.set(0.16 + h2 * 0.1, 0.3 + h1 * 0.18, 0.7 + h2 * 0.5);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.castShadow = false;
      grp.add(inst);
    };
    addStones(lateriteCount, mats.sharedLateriteMat, 0);
    addStones(brickCount, mats.sharedBrickWideMat, 1);

    const stakeCount = Math.max(4, Math.round(length / 2.6));
    const stakes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.105, 1.5, 6), mats.darkTimberMat, stakeCount);
    const stakeDummy = new THREE.Object3D();
    for (let i = 0; i < stakeCount; i++) {
      const z = ((i + 0.5) / stakeCount - 0.5) * length * 0.94;
      const hj = hash2(i, 8.7);
      if (Math.abs(z) < 1.9) {
        stakeDummy.position.set(-1.02, -0.9, z);
        stakeDummy.scale.set(0.001, 0.001, 0.001);
      } else {
        stakeDummy.position.set(-1.02 - hj * 0.06, -0.95, z);
        stakeDummy.rotation.set((hj - 0.5) * 0.06, 0, (hj - 0.5) * 0.08);
        stakeDummy.scale.set(1, 1, 1);
      }
      stakeDummy.updateMatrix();
      stakes.setMatrixAt(i, stakeDummy.matrix);
    }
    stakes.castShadow = false;
    grp.add(stakes);
  }

  if (mooringPosts) {
    const slots: number[] = [];
    const maxZ = length * 0.46;
    const step = Math.max(3.8, length / 6.5);
    for (const side of [-1, 1]) {
      for (let z = 2.8; z <= maxZ; z += step) slots.push(side * z);
    }
    if (slots.length > 0) {
      const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), mats.darkTimberMat, slots.length);
      const ringInst = new THREE.InstancedMesh(new THREE.TorusGeometry(0.14, 0.032, 5, 8), mats.ropeMat, slots.length);
      const hookInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), mats.bronzeCannonMat, slots.length);
      const dummy = new THREE.Object3D();
      slots.forEach((z, i) => {
        const hs = hash2(i, 4.4);
        dummy.position.set(-0.98, 0.61, z);
        dummy.rotation.set(0, 0, (hs - 0.5) * 0.06);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(-0.98, 0.48, z);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        ringInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(-1.12, 0.34, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        hookInst.setMatrixAt(i, dummy.matrix);
      });
      postInst.castShadow = true;
      ringInst.castShadow = false;
      hookInst.castShadow = false;
      grp.add(postInst, ringInst, hookInst);
    }
  }

  const jettyLen = 7.5;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(jettyLen, 0.22, 3.4), mats.teakMat);
  deck.position.set(-jettyLen * 0.5 - 0.8, -0.55, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  grp.add(deck);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 3.1), mats.teakMat);
    step.position.set(-0.9 - s * 0.38, -0.05 - s * 0.15, 0);
    grp.add(step);
  }

  for (const px of [-2.4, -5.2, -7.8]) {
    for (const pz of [-1.45, 1.45]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 4.4, 8), mats.darkTimberMat);
      pile.position.set(px, -1.65, pz);
      pile.castShadow = true;
      grp.add(pile);
    }
  }

  return grp;
}

export function createDetailedTradingShip(
  mats: ArchitectureMaterials,
  { length = 16, sailMat = mats.sailMapRust, isDutch = false, gunPorts, flag = 'auto', pennant = true }: TradingShipOptions = {}
): THREE.Group {
  const ship = new THREE.Group();

  const hullLen = length;
  const hullW = length * 0.27;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-hullLen * 0.5, 1.5);
  hullShape.quadraticCurveTo(-hullLen * 0.35, -0.8, 0, -0.95);
  hullShape.quadraticCurveTo(hullLen * 0.38, -0.8, hullLen * 0.52, 1.9);
  hullShape.lineTo(hullLen * 0.44, 2.25);
  hullShape.quadraticCurveTo(0, 1.05, -hullLen * 0.46, 2.1);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: hullW,
    bevelEnabled: true,
    bevelThickness: 0.38,
    bevelSize: 0.32,
    bevelSegments: 3
  });
  hullGeo.translate(0, 0, -hullW * 0.5);
  const hullMesh = new THREE.Mesh(hullGeo, mats.darkTimberMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  ship.add(hullMesh);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(hullLen * 0.26, 1.6, hullW * 0.88),
    mats.teakMat
  );
  cabin.position.set(-hullLen * 0.31, 2.1, 0);
  cabin.castShadow = true;
  ship.add(cabin);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.78, 0.14, 0.12), mats.teakMat);
    rail.position.set(0.2, 1.65, side * (hullW * 0.52));
    ship.add(rail);
  }

  const poop = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.3, 0.14, hullW * 0.94), mats.teakMat);
  poop.position.set(-hullLen * 0.37, 2.96, 0);
  poop.castShadow = true;
  poop.receiveShadow = true;
  ship.add(poop);

  const poopCabin = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.13, 0.62, hullW * 0.56), mats.teakMat);
  poopCabin.position.set(-hullLen * 0.405, 3.34, 0);
  poopCabin.castShadow = true;
  ship.add(poopCabin);

  const poopLid = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.145, 0.08, hullW * 0.6), mats.darkTimberMat);
  poopLid.position.set(-hullLen * 0.405, 3.69, 0);
  poopLid.castShadow = true;
  ship.add(poopLid);

  const sternTransom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, hullW * 0.68), mats.teakMat);
  sternTransom.position.set(-hullLen * 0.505, 1.95, 0);
  sternTransom.castShadow = true;
  ship.add(sternTransom);

  if (isDutch) {
    const sternTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, hullW * 0.58), mats.goldLeafMat);
    sternTrim.position.set(-hullLen * 0.505 - 0.07, 2.2, 0);
    ship.add(sternTrim);
  }

  function addRiggedMast(mx: number, mastH: number, sailW: number, sailH: number, rotY = 0.22, mastPennant = false): void {
    const mastGrp = new THREE.Group();
    mastGrp.position.set(mx, 1.1, 0);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, mastH, 10), mats.darkTimberMat);
    mast.position.y = mastH * 0.5;
    mast.castShadow = true;
    mastGrp.add(mast);

    if (mastPennant) {
      const penGrp = new THREE.Group();
      penGrp.position.set(0, mastH + 0.22, 0);
      penGrp.userData.dynamic = true;
      const penGeo = new THREE.BufferGeometry();
      penGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.16, 0, 0, -0.16, 0, 0.95, 0, 0.08], 3));
      penGeo.setIndex([0, 1, 2]);
      penGeo.computeVertexNormals();
      const penMat = new THREE.MeshStandardMaterial({ color: isDutch ? 0xd8892b : 0xc23124, roughness: 0.82, side: THREE.DoubleSide });
      const pen = new THREE.Mesh(penGeo, penMat);
      pen.userData.dynamic = true;
      pen.castShadow = false;
      penGrp.add(pen);
      mastGrp.add(penGrp);
    }

    for (const side of [-1, 1]) {
      for (const zOff of [-0.9, 0.0, 0.9]) {
        const topP = new THREE.Vector3(0, mastH * 0.86, 0);
        const botP = new THREE.Vector3(zOff, 0.45, side * (hullW * 0.56));
        const dir = botP.clone().sub(topP);
        const shroud = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, dir.length(), 5),
          mats.ropeMat
        );
        shroud.position.copy(topP).addScaledVector(dir, 0.5);
        shroud.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        mastGrp.add(shroud);
      }
    }

    const sailAssembly = new THREE.Group();
    sailAssembly.position.set(0.18, mastH * 0.52, 0);
    sailAssembly.rotation.y = rotY;

    const segX = 12, segY = 14;
    const sGeo = new THREE.PlaneGeometry(sailW, sailH, segX, segY);
    const sPos = sGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const u = (sPos.getX(i) / sailW) + 0.5;
      const v = (sPos.getY(i) / sailH) + 0.5;
      const taper = isDutch ? (1.0 - v * 0.18) : (1.0 - Math.max(0, v - 0.65) * 0.55);
      sPos.setX(i, sPos.getX(i) * taper);
      const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.92) * (sailW * 0.21);
      sPos.setZ(i, belly);
    }
    sGeo.computeVertexNormals();

    const clothMat = new THREE.MeshStandardMaterial({
      map: isDutch ? mats.sailMapTan : sailMat,
      side: THREE.DoubleSide,
      roughness: 0.86
    });
    const sailMesh = new THREE.Mesh(sGeo, clothMat);
    sailMesh.castShadow = true;
    sailAssembly.add(sailMesh);

    const battenCount = isDutch ? 2 : 6;
    for (let b = 0; b < battenCount; b++) {
      const v = b / (battenCount - 1);
      const yLocal = (v - 0.5) * sailH;
      const taper = isDutch ? (1.0 - v * 0.18) : (1.0 - Math.max(0, v - 0.65) * 0.55);
      const bw = sailW * taper * 1.04;
      const bellyMid = Math.sin(v * Math.PI * 0.92) * (sailW * 0.14);
      const spar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, bw, 6),
        mats.darkTimberMat
      );
      spar.rotation.z = Math.PI / 2;
      spar.position.set(0, yLocal, bellyMid);
      sailAssembly.add(spar);

      if (!isDutch && b < battenCount - 1) {
        const pStart = new THREE.Vector3(-bw * 0.48, yLocal, bellyMid * 0.35);
        const pEnd = new THREE.Vector3(-sailW * 0.72, -sailH * 0.58, -0.6);
        const dSheet = pEnd.clone().sub(pStart);
        const sheet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, dSheet.length(), 4),
          mats.ropeMat
        );
        sheet.position.copy(pStart).addScaledVector(dSheet, 0.5);
        sheet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dSheet.clone().normalize());
        sailAssembly.add(sheet);
      }
    }

    mastGrp.add(sailAssembly);
    ship.add(mastGrp);
  }

  addRiggedMast(0.4, length * 0.78, length * 0.42, length * 0.52, 0.28, pennant);
  addRiggedMast(length * 0.29, length * 0.56, length * 0.28, length * 0.36, 0.34);

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, length * 0.32, 8), mats.darkTimberMat);
  bowsprit.position.set(hullLen * 0.54, 2.35, 0);
  bowsprit.rotation.z = -1.12;
  ship.add(bowsprit);

  const addBoxInstances = (specs: Array<[number, number, number, number, number, number]>, mat: THREE.Material, castShadow: boolean): void => {
    if (specs.length === 0) return;
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, specs.length);
    const d = new THREE.Object3D();
    specs.forEach(([x, y, z, sx, sy, sz], idx) => {
      d.position.set(x, y, z);
      d.rotation.set(0, 0, 0);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      inst.setMatrixAt(idx, d.matrix);
    });
    inst.castShadow = castShadow;
    ship.add(inst);
  };

  const teakRails: Array<[number, number, number, number, number, number]> = [];
  for (const side of [-1, 1]) {
    teakRails.push([-hullLen * 0.37, 3.38, side * hullW * 0.45, hullLen * 0.28, 0.09, 0.08]);
    teakRails.push([hullLen * 0.12, 2.62, side * hullW * 0.46, hullLen * 0.48, 0.09, 0.09]);
  }
  teakRails.push([-hullLen * 0.51, 3.38, 0, 0.09, 0.09, hullW * 0.9]);
  addBoxInstances(teakRails, mats.teakMat, true);

  const teakFittings: Array<[number, number, number, number, number, number]> = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = -hullLen * 0.49 + (k / 3) * hullLen * 0.26;
      teakFittings.push([x, 3.21, side * hullW * 0.45, 0.07, 0.36, 0.07]);
    }
    for (let k = 0; k < 6; k++) {
      const x = -hullLen * 0.11 + (k / 5) * hullLen * 0.46;
      teakFittings.push([x, 2.37, side * hullW * 0.46, 0.07, 0.5, 0.07]);
    }
    for (let k = 0; k < 6; k++) {
      const x = -hullLen * 0.08 + (k / 5) * hullLen * 0.42;
      teakFittings.push([x, 2.18, side * hullW * 0.36, 0.24, 0.14, 0.16]);
    }
    teakFittings.push([-hullLen * 0.505, 3.21, side * hullW * 0.28, 0.07, 0.36, 0.07]);
  }
  addBoxInstances(teakFittings, mats.teakMat, false);

  const hatch = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.16, 0.12, hullW * 0.44), mats.teakMat);
  hatch.position.set(hullLen * 0.12, 2.14, 0);
  hatch.castShadow = false;
  ship.add(hatch);

  const hatchGrate = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.13, 0.05, hullW * 0.36), mats.darkTimberMat);
  hatchGrate.position.set(hullLen * 0.12, 2.215, 0);
  ship.add(hatchGrate);

  const sternpost = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.9, 0.32), mats.darkTimberMat);
  sternpost.position.set(-hullLen * 0.5 - 0.08, 1.05, 0);
  sternpost.castShadow = true;
  ship.add(sternpost);

  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.14), mats.darkTimberMat);
  rudder.position.set(-hullLen * 0.5 - 0.55, 0.35, 0);
  rudder.castShadow = true;
  ship.add(rudder);

  for (const hy of [0.72, 1.35]) {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.2), mats.bronzeCannonMat);
    hinge.position.set(-hullLen * 0.5 - 0.16, hy, 0);
    ship.add(hinge);
  }

  const tillerTop = new THREE.Vector3(-hullLen * 0.5 - 0.1, 2.15, 0);
  const tillerEnd = new THREE.Vector3(-hullLen * 0.38, 2.85, 0);
  const tillerDir = tillerEnd.clone().sub(tillerTop);
  const tiller = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, tillerDir.length(), 6), mats.darkTimberMat);
  tiller.position.copy(tillerTop).addScaledVector(tillerDir, 0.5);
  tiller.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tillerDir.clone().normalize());
  ship.add(tiller);

  const portTotal = gunPorts ?? (isDutch ? 12 : 8);
  const portPerSide = Math.floor(portTotal / 2);
  if (portPerSide > 0) {
    const recessGeo = new THREE.BoxGeometry(0.62, 0.44, 0.16);
    const recessMat = new THREE.MeshStandardMaterial({ color: 0x1c130d, roughness: 0.92 });
    const recessInst = new THREE.InstancedMesh(recessGeo, recessMat, portPerSide * 2);
    const barrelGeo = new THREE.CylinderGeometry(0.07, 0.095, 0.72, 8);
    barrelGeo.rotateX(Math.PI / 2);
    const barrelInst = new THREE.InstancedMesh(barrelGeo, mats.bronzeCannonMat, portPerSide * 2);
    const portDummy = new THREE.Object3D();
    let pi = 0;
    const portSpan = hullLen * 0.54;
    const portStart = -hullLen * 0.2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < portPerSide; i++) {
        const x = portStart + ((i + 0.5) / portPerSide) * portSpan;
        portDummy.position.set(x, 1.28, side * (hullW * 0.5 + 0.1));
        portDummy.updateMatrix();
        recessInst.setMatrixAt(pi, portDummy.matrix);
        portDummy.position.set(x, 1.28, side * (hullW * 0.5 + 0.34));
        portDummy.updateMatrix();
        barrelInst.setMatrixAt(pi, portDummy.matrix);
        pi++;
      }
    }
    recessInst.castShadow = false;
    barrelInst.castShadow = false;
    ship.add(recessInst, barrelInst);
  }

  const flagKind = flag === 'auto' ? (isDutch ? 'tricolor' : 'redSeal') : flag;
  if (flagKind !== 'none') {
    const staffX = -hullLen * 0.488;
    const staffTop = 3.03 + 2.7;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.7, 6), mats.darkTimberMat);
    staff.position.set(staffX, 3.03 + 1.35, 0);
    staff.castShadow = false;
    ship.add(staff);

    const flagGrp = new THREE.Group();
    flagGrp.position.set(staffX, 0, 0);
    flagGrp.userData.dynamic = true;
    const flagW = Math.max(1.0, length * 0.1);
    const flagH = Math.max(0.55, length * 0.062);
    const flagTopY = staffTop - 0.12;
    if (flagKind === 'redSeal') {
      const clothGeo = new THREE.PlaneGeometry(flagW, flagH, 6, 3);
      const cPos = clothGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const weight = (cPos.getX(i) + flagW * 0.5) / flagW;
        cPos.setZ(i, Math.sin(weight * Math.PI * 1.7) * flagW * 0.075 * weight);
      }
      clothGeo.computeVertexNormals();
      const clothMat = new THREE.MeshStandardMaterial({ color: 0xb42a20, roughness: 0.84, side: THREE.DoubleSide });
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(flagW * 0.5 + 0.04, flagTopY - flagH * 0.5, 0);
      cloth.castShadow = false;
      cloth.userData.dynamic = true;
      flagGrp.add(cloth);
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(flagH * 0.22, flagH * 0.22, 0.04, 12), mats.goldLeafMat);
      seal.rotation.x = Math.PI / 2;
      seal.position.set(flagW * 0.5 + 0.04, flagTopY - flagH * 0.5, 0.02);
      seal.castShadow = false;
      seal.userData.dynamic = true;
      flagGrp.add(seal);
    } else {
      const stripeH = flagH / 3;
      const stripeColors = [0xb33a2b, 0xf0e7d5, 0x27456e];
      for (let s = 0; s < 3; s++) {
        const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColors[s], roughness: 0.84, side: THREE.DoubleSide });
        const stripeGeo = new THREE.PlaneGeometry(flagW, stripeH, 4, 1);
        const sp = stripeGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          const weight = (sp.getX(i) + flagW * 0.5) / flagW;
          sp.setZ(i, Math.sin(weight * Math.PI * 1.7) * flagW * 0.06 * weight);
        }
        stripeGeo.computeVertexNormals();
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.set(flagW * 0.5 + 0.04, flagTopY - stripeH * (s + 0.5), 0);
        stripe.castShadow = false;
        stripe.userData.dynamic = true;
        flagGrp.add(stripe);
      }
    }
    ship.add(flagGrp);
  }

  return ship;
}
