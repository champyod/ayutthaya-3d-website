// One-day solar cycle (06:45 dawn -> 18:15 golden dusk), ported from index.html section 5.
import * as THREE from 'three'
import type { SkyUniforms, WaterUniforms } from './shaders'

export type SolarRefs = {
  sunLight: THREE.DirectionalLight | null
  hemiLight: THREE.HemisphereLight | null
  fog: THREE.FogExp2
  skyUniforms: SkyUniforms
  waterUniforms: WaterUniforms
  duskLanternLights: THREE.PointLight[]
}

const cSun = new THREE.Color()
const cTop = new THREE.Color()
const cHor = new THREE.Color()
const cFog = new THREE.Color()
const cWhite = new THREE.Color(0xffffff)
const classWhite = new THREE.Color(0xfff1d8)
const classTopBlue = new THREE.Color(0x2e6db0)
const classHorWhite = new THREE.Color(0xcde2f2)
const classFogWhite = new THREE.Color(0xd2dde4)
const classMidSun = new THREE.Color(0xffbe73)
const classMidTop = new THREE.Color(0x3a4c7a)
const classMidHor = new THREE.Color(0xf2ad6c)
const classMidFog = new THREE.Color(0xdfb080)
const classDuskSun = new THREE.Color(0xff7742)
const classDuskTop = new THREE.Color(0x1f223d)
const classDuskHor = new THREE.Color(0xe66e45)
const classDuskFog = new THREE.Color(0x9f5d4b)
const classGroundDay = new THREE.Color(0x4b4233)
const classGroundDusk = new THREE.Color(0x3b261d)
const cSunDawn = new THREE.Color(0xffa86b)
const cDawnTop = new THREE.Color(0x35507a)
const cDawnHor = new THREE.Color(0xf0a675)
const cDawnFog = new THREE.Color(0xdfb08c)

const tmpSunDir = new THREE.Vector3()

export function updateSolarCycle(progress: number, focusTarget: THREE.Vector3, refs: SolarRefs): void {
  const solarAngle = THREE.MathUtils.lerp(0.14 * Math.PI, 0.91 * Math.PI, progress)
  const sunX = Math.cos(solarAngle)
  const sunY = Math.max(0.06, Math.sin(solarAngle) * 0.86)
  const sunZ = 0.22 - progress * 0.34
  const sunDir = tmpSunDir.set(sunX, sunY, sunZ).normalize()

  if (progress < 0.45) {
    const t = progress / 0.45
    cSun.copy(cSunDawn).lerp(classWhite, t)
    cTop.copy(cDawnTop).lerp(classTopBlue, t)
    cHor.copy(cDawnHor).lerp(classHorWhite, t)
    cFog.copy(cDawnFog).lerp(classFogWhite, t)
  } else if (progress < 0.75) {
    const t = (progress - 0.45) / 0.30
    cSun.copy(classWhite).lerp(classMidSun, t)
    cTop.copy(classTopBlue).lerp(classMidTop, t)
    cHor.copy(classHorWhite).lerp(classMidHor, t)
    cFog.copy(classFogWhite).lerp(classMidFog, t)
  } else {
    const t = (progress - 0.75) / 0.25
    cSun.copy(classMidSun).lerp(classDuskSun, t)
    cTop.copy(classMidTop).lerp(classDuskTop, t)
    cHor.copy(classMidHor).lerp(classDuskHor, t)
    cFog.copy(classMidFog).lerp(classDuskFog, t)
  }

  refs.skyUniforms.uSunDir.value.copy(sunDir)
  refs.skyUniforms.uSunColor.value.copy(cSun)
  refs.skyUniforms.uTopColor.value.copy(cTop)
  refs.skyUniforms.uHorizonColor.value.copy(cHor)

  refs.waterUniforms.uSunDir.value.copy(sunDir)
  refs.waterUniforms.uSunColor.value.copy(cSun)
  refs.waterUniforms.uSkyHorizon.value.copy(cHor)
  refs.waterUniforms.uSkyZenith.value.copy(cTop)

  refs.fog.color.copy(cFog)
  refs.fog.density = THREE.MathUtils.lerp(0.0027, 0.0032, THREE.MathUtils.smoothstep(progress, 0.74, 0.86))

  if (refs.sunLight) {
    refs.sunLight.color.copy(cSun)
    refs.sunLight.intensity = 1.45 + Math.sin(solarAngle) * 1.35
    refs.sunLight.target.position.copy(focusTarget)
    refs.sunLight.position.copy(focusTarget).addScaledVector(sunDir, 155)
  }

  if (refs.hemiLight) {
    refs.hemiLight.color.copy(cHor).lerp(cWhite, 0.35)
    refs.hemiLight.groundColor.copy(classGroundDay).lerp(classGroundDusk, THREE.MathUtils.smoothstep(progress, 0.74, 0.86))
    refs.hemiLight.intensity = 0.55 + Math.sin(solarAngle) * 0.42
  }

  const lanternIntensity =
    THREE.MathUtils.smoothstep(progress, 0.72, 0.96) * 2.2 + (progress < 0.14 ? (1 - progress / 0.14) * 1.1 : 0)
  for (const l of refs.duskLanternLights) l.intensity = lanternIntensity
}
