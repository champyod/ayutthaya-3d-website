'use client'

import { useEffect, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { LandmarkBuildResult } from '../scene/landmarks'

export type LandmarkObjectsProps = {
  built: LandmarkBuildResult
  lanternsRef: MutableRefObject<THREE.PointLight[]>
}

export function Landmarks({ built, lanternsRef }: LandmarkObjectsProps) {
  useEffect(() => {
    lanternsRef.current = built.lanterns
    return () => {
      lanternsRef.current = []
    }
  }, [built, lanternsRef])

  return <primitive object={built.group} />
}
