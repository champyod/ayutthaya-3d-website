'use client'

import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { useEffect, useState } from 'react'
import { STOPS } from '../data/stops'
import type { Vec3 } from '../lib/types'
import { SceneRoot } from './SceneRoot'

const FALLBACK_CAM: Vec3 = [142, 4.3, 212]
const FALLBACK_LOOK_AT: Vec3 = [146, 5.2, 162]
const START_CAM: Vec3 = STOPS[0].camPos ?? FALLBACK_CAM
const START_LOOK_AT: Vec3 = STOPS[0].lookAt ?? FALLBACK_LOOK_AT

export function SceneCanvas() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(true)
  }, [])

  if (!ready) return null

  return (
    <Canvas
      shadows
      dpr={[1, 1.25]}
      camera={{ fov: 48, near: 0.25, far: 900, position: START_CAM }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(START_LOOK_AT[0], START_LOOK_AT[1], START_LOOK_AT[2])
        gl.setClearColor(0x12100e)
      }}
      style={{ width: '100%', height: '100%' }}
    >
      <SceneRoot initialLookAt={START_LOOK_AT} />
    </Canvas>
  )
}
