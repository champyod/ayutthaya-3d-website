// Procedural ground textures and dirt logic shared by the terrain and scatter builders.
import { useMemo } from "react"
import { generateSoilTextures, generateLateriteTextures, generateFieldRockTextures } from "../../scene/dirtGround"
import { createDirtLogic } from "../../scene/dirtLogic"

export type SceneGroundTextures = {
  soil: ReturnType<typeof generateSoilTextures>
  laterite: ReturnType<typeof generateLateriteTextures>
  field: ReturnType<typeof generateFieldRockTextures>
}

export function useSceneGroundTextures() {
  const dirtTextures = useMemo<SceneGroundTextures>(() => {
    const soil = generateSoilTextures(25694 + 13)
    const laterite = generateLateriteTextures(25694 + 21)
    const field = generateFieldRockTextures(25694 + 37)
    return { soil, laterite, field }
  }, [])
  const dirtLogic = useMemo(() => createDirtLogic(25694, "transitional"), [])
  return { dirtTextures, dirtLogic }
}
