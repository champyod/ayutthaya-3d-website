# Ayutthaya 3D — เลื่อนจอท่องกรุงศรีฯ

A scroll-driven 3D museum experience of Ayutthaya, Thailand: a river journey past six historic places, built with Next.js, three.js and React Three Fiber.

> **Unofficial educational project.** This repository is a student/educational project. It is **not** affiliated with, sponsored by, or endorsed by any temple, government department, university, or official body. Historical content is simplified and some 3D reconstructions are interpretive — check official sources before citing.
>
> Images and other third-party assets keep their own credits and rights. See **Image credits and rights** below.

## The journey

A continuous scroll follows a boat down the Chao Phraya and Pa Sak rivers, from a drone overview and river landing, through boarding and the river journey, to the closing view at Wat Chaiwatthanaram. The site has 156 stops across six places:

1. **หมู่บ้านญี่ปุ่น** — Japanese Village (Ban Yipun / red-seal ship quarter)
2. **บ้านฮอลันดา** — Baan Hollanda (VOC 1634)
3. **วัดพนัญเชิงวรวิหาร** — Wat Phanan Choeng (1324 CE)
4. **ป้อมเพชร** — Pom Phet (Bang Kaja Bastion)
5. **หมู่บ้านโปรตุเกส** — Portuguese Settlement (San Pedro / St. Joseph)
6. **วัดไชยวัฒนาราม** — Wat Chaiwatthanaram (1630 CE)

Each place has sail, arrival, zoom-fit, detail focus, story card and photo stops; detail cards include photo plates and a full-screen photo viewer; parts of the 3D scene can be hovered and clicked; an optional music track plays through the page.

## Quick start

Requires [Bun](https://bun.sh/).

```sh
bun install
bun run dev      # local development server
bun run build    # static export into out/
```

The build output is plain static files in `out/`; serve it with any static file server. There is no backend, database or environment file.

For deterministic checking, append `?deterministic=1` to the URL: ambient motion is frozen while scrolling and UI still work. `prefers-reduced-motion` uses the same freeze path.

## Project structure

```text
app/          Next.js App Router entry, layout and global styles
components/   Canvas hosts, HUD/overlays, story band, photo viewer, music player
data/         Stops, journey layout, landmarks, details, detail photos, copy, story strings
lib/          Scroll state, scene-ready probe, scene hooks and types
scene/        Procedural 3D world: terrain, river, landmarks, boats, lighting, occlusion
public/       Photos and audio used by the site
docs/         Architecture, research notes and image sources/rights
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the scene, scroll timeline and data modules fit together.

## Licences and reuse

### Code — MIT
The source code (Next.js app, React components, `lib/`, scene logic and configuration) is licensed under the **MIT License**; see [LICENSE](LICENSE).

### Original content — CC BY-NC-SA 4.0
Original creative content — Thai narrative text, poems and captions, UI copy, the original procedural 3D scene content (models, geometry, materials, compositions and cameras), original 3D renders, and the research/design documentation — is licensed under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International**; see [LICENSE-CONTENT](LICENSE-CONTENT).

You may share and adapt the original content for non-commercial purposes with attribution and under the same licence. The copyright holders retain all rights not expressly granted and can grant separate commercial permission: open a GitHub issue to ask.

### Third-party images and assets — excluded
The repository contains third-party photographs, audio, fonts and libraries that are **not** covered by the project's MIT or CC BY-NC-SA licences:

- **41 Wikimedia Commons / public-domain photographs** remain under the licence stated in their credit (CC BY-SA 2.0/3.0/4.0 or public domain); attribution is required and CC BY-SA files stay CC BY-SA.
- **1 NASA Earth Observatory image** is public domain (credit NASA / Jesse Allen, EO-1 ALI).
- **1 render** was made by this project.
- **43 photographs credited to official or third-party organizations** (Baan Hollanda Foundation, Fine Arts Department / Ayutthaya Historical Park, Tourism Authority of Thailand, Thailand Tourism Directory, Thai-Japanese Association, Ayutthaya provincial office, Silpa Mag, SAC anthropology database, UNESCO) had **no open licence recorded at fetch time**. They remain the copyright of their credited owners and are included only for non-commercial education, commentary and historical interpretation. **No reuse licence is granted for those files.**

See [CREDITS.md](CREDITS.md) and the per-file table in [docs/IMAGE_SOURCES.md](docs/IMAGE_SOURCES.md).

## Image credits, sources and takedown

Every image shipped in `public/photos/` is listed in [docs/IMAGE_SOURCES.md](docs/IMAGE_SOURCES.md) with where it is used, its caption, credit, source and rights status. All image files were stripped of EXIF/IPTC metadata (including GPS) for this public release; earlier resizing/compression for web use is noted there.

If you own rights to an image and want it credited differently, corrected, or removed, please open a GitHub issue on this repository. We will respond promptly.

## Research and sources

Historical research notes for the six places are in [docs/research/](docs/research/README.md). They record sources, facts, inference and unknown items, and the 3D reconstruction briefs. They are a student research aid, not an official history; verify against primary and official sources before citing.

## Accessibility and performance

- Keyboard scroll/navigation, visible focus rings, dialog photo viewer, and reduced-motion freeze.
- Scene detail and heavy 3D modules load after the initial UI; static export has no server runtime.
- Interactive 3D part labels and story content are in Thai and English as appropriate for the source.

## Credits

- **Project:** Ayutthaya 3D Project contributors.
- **Images and music:** see [CREDITS.md](CREDITS.md) and [docs/IMAGE_SOURCES.md](docs/IMAGE_SOURCES.md).
- **Libraries:** Next.js (MIT), React and React DOM (MIT), three.js (MIT), @react-three/fiber (MIT), Tailwind CSS (MIT), TypeScript (Apache-2.0).
- **Fonts:** Noto Serif Thai and IBM Plex Sans Thai Looped (SIL Open Font License 1.1), loaded through `next/font`.
