# Architecture

A short map of how the static 3D museum is assembled. It is written for contributors who need to change the scene, data or UI without breaking the journey.

## Runtime shape

- **Next.js App Router static export** (`output: 'export'`). `app/page.tsx` is a thin server component that renders the client providers and overlays.
- **`StoryScrollProvider`** (`lib/storyScroll.tsx`) owns scroll progress, stop index, keyboard navigation and `jumpToStop`. `ScrollTrack` gives the page its height (`STOPS.length * 80vh`).
- **`SceneSlot`** loads `SceneCanvas` client-only (dynamic import, `ssr: false`), keeping three.js and the scene out of the first bundle. `SceneErrorBoundary` + WebGL context-loss handling show the fallback panel if rendering fails.
- **`SceneCanvas`** mounts the React Three Fiber `<Canvas>` (ACES tone mapping, DPR `[1, 1.25]` at the time of writing, shadows enabled).
- **`SceneRoot`** is a thin composition; the heavy work lives in `lib/sceneHooks/`:
  - `useSceneBuild` — builds terrain, ground, landmarks, journey landings, boats, atmosphere, lighting and the precomputed occlusion table, and disposes resources on unmount;
  - `useSceneFrame` — per-frame camera rig, boat, fleet, lighting/solar cycle, highlight, detail visibility, occlusion fader and shadow cadence;
  - `useDetailRuntime` — caches active-detail parts and occluders per stop;
  - `useSceneHover` / `useScenePointer` — raycast part hover, click-to-card navigation, drag/orbit and zoom controls.
- **`scene/cameraRig.ts`** turns scroll progress into camera poses, boat transforms, floating titles and view controls. `scene/detailOcclusion.ts` precomputes which objects can block a detail view and fades them at runtime.

## Journey data

- `data/stops.ts` builds the 156-stop sequence: opening overview → boarding landing/gangplank/aboard → each landmark's sail/arrival/zoom-fit/detail focus/card/image stops → dock/disembark/ending/elevated finale.
- `data/journeyLayout.ts` holds the authored opening, arrival and finale cameras, boat berth/yaw values and landing coordinates.
- `data/landmarks.ts` and `data/details.ts` hold the six landmarks, their story cards, part lists and cameras; `data/detailPhotos.ts` maps detail IDs to photos and credits; `data/journeyCopy.ts` holds boarding/finale captions.
- `data/story.ts` holds shared story strings (Thai UI copy, fallback strings).

## Scene modules

- `scene/riverSDF.ts` defines the river spline, terrain height and water SDF used by the boat and ground placement.
- `scene/model1L0.ts`, `scene/model2L1.ts`, `scene/model3L2.ts` and `scene/detailL0.ts`–`detailL5.ts` build the six landmarks from procedural geometry and canvas textures.
- `scene/groundDetail.ts`, `scene/dirtGround.ts`, `scene/floodplain.ts`, `scene/scatter.ts` and `scene/worldLife.ts` build terrain detail, planting and ambient life.
- `scene/fleet.ts`, `scene/userBoat.ts`, `scene/journeyLanding.ts` handle river traffic, the player's Open Boat and the start/end landings.
- `scene/atmosphere.ts`, `scene/lightingStates.ts`, `scene/solarCycle.ts` and `scene/shaders.ts` drive sky, water, fog, solar cycle, lanterns and atmosphere.
- `scene/architecture.ts`, `scene/materials.ts`, `scene/textures.ts`, `scene/merge.ts` and `scene/dispose.ts` supply shared architecture helpers, textures, material caches, static merging and disposal.

## UI overlays

`IntroOverlay`, `PlaceHeader`, `MuseumBand` + `PhotoViewer`, `SailingWhisper`, `FloatingTitles`, `PartHoverLayer`, `ViewZoomControls`, `MusicPlayer` and `LoadingVeil` sit above the canvas. `LoadingVeil` waits for the scene-ready handshake from `lib/sceneProbe.ts`. The `?deterministic=1` query freezes motion for reproducible checks; `prefers-reduced-motion` uses the same freeze path.

## Assets

- `public/photos/` — landmark and detail photographs; credits and rights are in `CREDITS.md` and `docs/IMAGE_SOURCES.md`. EXIF/IPTC metadata is stripped from all image files.
- `public/audio/pra-narai.ogg` — optional background music, credited in `CREDITS.md`.
- No downloaded 3D models: all 3D geometry is procedural in `scene/`.

## Build and checks

```sh
bun install
bun run dev
bun run build
```

The build exports static files to `out/`. There is no backend or database. Fonts are loaded through `next/font` (Noto Serif Thai and IBM Plex Sans Thai Looped).
