# L1 — บ้านฮอลันดา / Dutch VOC settlement, Ayutthaya
Research truth + 3D realism facts for detail cards L1-0 … L1-3.
Method: terminal `curl` only (no browser, no `web_search`). Every claim tagged **[fact]** = read in a fetched page, **[inference]** = reasoned from fetched text, **[unknown]** = not verified.

## Sources actually fetched
| ID | URL | What it gave |
|----|-----|--------------|
| S1 | https://th.wikipedia.org/wiki/หมู่บ้านฮอลันดา (via `th.wikipedia.org/w/api.php?prop=extracts`) | Dates 1604 / 1608 / 1634, first post inside island, Prasat Thong land grant, Beatrix 2004 visit, FAD excavation, reading list |
| S2 | https://baanhollanda.com/our-story/ | Architecture ("de logie", red building, 2 storeys, stockade, 8 rai, brick, river front), destruction 1767, excavation 2004–2008, artefacts, Heeck's description, VOC 1602–1795 |
| S3 | https://baanhollanda.com/plan-your-visit/ | GPS 14.340687, 100.577280; 300 m south of Wat Phanan Choeng; ~100 m from main road; 2.5 km from railway station |
| S4 | https://baanhollanda.com/permanent-exhibition/ | Permanent exhibition is on the **2nd floor**; covers VOC trade + excavation story |
| S5 | https://baanhollanda.com/the-wait-is-over/ (21 Jun 2023) | Centre closed for a long **structural renovation**, re-opened 2023 |
| S6 | https://baanhollanda.com/th/ | Thai-language self-description: site = "โรงงาน" (factory/factory-post) of VOC + mixed community |

**Fetch failures (skipped, not retried):** finearts.go.th search endpoint (returns JS shell, query not executed), silpa-mag.com search (empty shell), Brave (captcha after 2 queries), DuckDuckGo HTML (JS wall), Mojeek (tiny blocked page), Wayback Machine (timeout), en.wikipedia API (empty). Consequence: the Fine Arts Department excavation report itself was **not** readable — all FAD numbers below are flagged accordingly.

---

## Global corrections / risk list (read first)

1. **L1-0 dates are right but incomplete.** 1604 first arrival, **1608** first trading post (granted by พระเอกาทศรถ, *inside* the island, cramped), **1634** land grant outside the island — all [fact] S1/S2. S1 gives the reason for the 1634 grant: reward for VOC warships sent to help Siam in the **Pattani dispute** [fact] S1. The card's "ราว 2176–2177" is safe but S1/S2 both land on 2177 alone.
2. **Conflict to be aware of:** S2 says "the site is at the exact location where the VOC built its first trading post in **1630**" — contradicts 1634 (S1) and even 1608. Do **not** put 1630 in the card. [fact] S2 vs S1.
3. **L1-1 is the weakest card.** S2 says the 2004–2008 excavation revealed foundations of **three** main buildings + **drain pipes** (2008) and artefacts from 2009–2010; it never says "4 หลัง" and never gives **12.5 × 45 m**. Keep the dimensions only if you can cite the FAD report; otherwise reword. [unknown]
4. **L1-2 building dates unverified.** S2 confirms the *design logic* (modern building, Dutch-colonial river front, based on Gijsbert Heeck's 17th-c. description) but gives **no** 2554 completion / 3 Apr 2556 opening date. [unknown]
5. **L1-3 cause/effect is sound but the 2308 date is unverified.** S2 only says the lodge was destroyed by Burmese armies in **1767**; VOC itself was liquidated in **1795** [fact] S2. "VOC left in 1765" fits the 1767 destruction (empty/abandoned buildings) — label as inference, not fact. [inference]

---

## DETAIL L1-0 — สถานีการค้า VOC ริมเจ้าพระยา  (parts: warehouse, vocship)

**Verdict:** substantially true; add 1604, the Pattani reason, and the physical character of the lodge.

- **1604** — first Dutch VOC merchants reach Ayutthaya. [fact] S2, S1.
- **1608 (พ.ศ. 2151)** — Siam allows the first trading post; S1 places it **inside the island city, southern side**, and notes the space was limited. [fact] S1.
- **1634 (พ.ศ. 2177)** — สมเด็จพระเจ้าปราสาททอง grants a large plot **on the east bank, outside the island**, on the Chao Phraya, beside a large shipyard (S1 says ติดกับอู่ต่อเรือขนาดใหญ่; tambon สวนพลู) — chosen for loading cargo. [fact] S1.
- The grant was repayment for VOC **military help against Pattani** (ships sent to aid the Siamese army). [fact] S1.
- Plot size **8 rai**; the lodge was **enclosed by a stockade** (Heeck: bamboo palisade, strong gates, surrounded by water) and served as residence **and** office at once — "an autonomous domain". [fact] S2.
- Dutch called it **"de logie", the red building**; **two-storey**, **European-style brick**. [fact] S2. → colour cue: red-ochre limewash/plaster, not bare grey brick.
- Trade goods handled here: tin, deerskins, rayskins, sappanwood, rice; VOC held a **hide-trade monopoly** and shipped hides to Japan; imports = Indian printed/painted textiles, Japanese silver. [fact] S2. → cargo props for the 3D warehouse: stacked deer hides, sappanwood bundles, textile bales, coiled rope.
- **VOC = 1602–1795**, chartered to fortify, wage war, appoint governors, hold a standing army. [fact] S2.

**3D realism brief**
- Camera anchor: east bank, river in foreground right; the settlement reads as a **walled water-front compound**, not a single house.
- Silhouette hierarchy: bamboo/wood **palisade** + gate → 2-storey brick lodge with **steep gable** → low brick warehouse range behind → warehouse footing (L1-1 anchor).
- Materials: lime plaster over brick, red-ochre wash (S2 "red building"), weathered timber shutters, terracotta roof pantiles (color inference from 17th-c. Dutch practice — [inference]).
- Waterline detail: timber landing stage / steps into the Chao Phraya, cargo waiting, moored flat-bottom cargo boat plus one larger sea-going VOC retourschip offshore for the `vocship` highlight.
- Scale cue: 8-rai compound; keep lodge ~12 m frontage so it does not swallow the 45 m warehouse footprint.
- Lighting: flat tropical mid-morning, high humidity haze; no Northern-European overcast look.

**Image brief**
- Shot A (hero): bank-level 3/4 view from the river showing palisade + gate + lodge gable + moored boat. Note in caption that the red wash and tiled roof are reconstruction inference, not archaeology.
- Shot B (support): modern view of the garden/lawn with the museum in the middle distance, river at one edge — "the same 8 rai today".
- Existing URLs: `baanhollanda.com/.../VOC_final.jpg` → HTTP 200 ✔; `files.thailandtourismdirectory.go.th/.../20171220b57a9d...jpg` → host unreachable from here ✖ (re-check before build).

---

## DETAIL L1-1 — ฐานรากคลังสินค้า ๑๒.๕ × ๔๕ เมตร  (parts: warehouse)

**Verdict:** the *story* (FAD excavation, brick foundations, drains, Chinese ceramics, coins) is corroborated; the *numbers* (12.5 × 45 m, 4 buildings) are **not**.

- Excavation seasons: **2004–2008** per S2 ("between 2004-2008 the Thai Fine Arts Department excavated"), started in **2004** for the 400th-anniversary commemoration. S1 also says FAD excavated and conserved the remains in 2004. [fact] S2/S1 — the card's 2547–2548 **and** 2551–2552 splits the same window; 2008 = 2551 matches the second season, 2552 (2009) matches the 2009–2010 artefact work. [inference]
- **Three** main building foundations (not four, per the only readable source). [fact] S2.
- 2008 season added **drain pipes** and detail on the building group; 2009–2010 produced **Chinese porcelain, Dutch clay pipes, metal coins, Delftware**. [fact] S2.
- Artefact set = trade cargo of the 17th–18th c., i.e. the site's function. [fact] S2.
- 12.5 m × 45 m footprint, brick 4 buildings, "only partly excavated" — **[unknown]**, no fetched source. If kept, cite the FAD excavation report explicitly; if not, change title to a safer "ฐานรากอาคารอิฐของสถานีการค้า".

**3D realism brief**
- Show the foundation as **cut-down brick plinth in a square excavation trench**: laterite/brick wall stubs 0.4–1.0 m high, one corner left at full height to hint 2 storeys — better than four identical rectangles.
- Brick bond: broad Dutch/European bond, brick ~ 18–20 cm × 9 cm; mortar recessed; walls thick (0.5–0.6 m) for a 2-storey, 45 m range (inference).
- Ground: slowly seeping water, dark silt, root disturbance; trench baulk edges crisp; a metal grid/tag grid overlay and a survey pole for scale.
- Small finds scattered as separate clickable meshes: shard pile (blue-and-white), a stack of clay pipe stems, a coin; drain pipe run of terracotta sections crossing the trench.
- Dimetric cutaway view reads better than a top-down plan for the "12.5 × 45" callout; drop a 12.5 m / 45 m dimension line as a 3D label.

**Image brief**
- Shot A: eye-level down into the trench showing brick courses and the dimension callout.
- Shot B: artefact close-up (Chinese bowl / pipe / coin) on excavated soil with a scale bar.
- Existing URLs: `baanhollanda.com/.../DSC09507_800x557.jpg` → 200 ✔; `finearts.go.th/uploads/.../Knowledge_5/0513/01.jpg` → 200 ✔ (FAD page itself unfetchable; caption as "แหล่งที่มา กรมศิลปากร" and confirm the page before shipping).

---

## DETAIL L1-2 — อาคารพิพิธภัณฑ์บ้านฮอลันดา  (parts: museum)

**Verdict:** design source is documented and much more interesting than the current text; the opening dates are unverified; "รัฐบาลเนเธอร์แลนด์" should be replaced by the Queen Beatrix royal-gift wording.

- 2004 (พ.ศ. 2547): Queen Beatrix, Prince Willem-Alexander and Princess Maha Chakri Sirindhorn visit the site for the 400th anniversary of Thai–Dutch relations. [fact] S1.
- Queen Beatrix gave **money from her personal funds** for an information centre / exhibition; in S2's phrasing, the centre was announced as a **Royal Gift** to King Bhumibol. [fact] S1/S2 — two framings of the same act, both acceptable if you say "พระราชทาน".
- Building: modern, **Dutch-colonial styled front facing the river**, set in a garden near Wat Phanan Choeng. [fact] S2.
- Design basis: **Gijsbert Heeck's** 17th-c. journal — lodge as a settlement surrounded by water, enclosed by bamboo palisade, strong gates, residence + office. [fact] S2.
- Exhibition is on the **2nd floor**; the show includes how the excavation was done. [fact] S4.
- Re-opened **21 June 2023** after a long structural renovation; Wed–Sun 09.00–16.00 (TH notice says Thu–Sun in the Thai version — S6/S5 conflict, do not put days in the card). [fact] S5 vs S6.
- 2554 completion / 3 April 2556 opening — **[unknown]**, no fetched source.

**3D realism brief**
- Two-storey volume, long axis parallel to the river, white/cream plaster with dark timber louvres; steep gable with a **decorative (non-functional) gable hook** — that is the Dutch-colonial marker that must be visible at LOD2.
- Front must read "river façade": a raised terrace, a few steps, a low garden hedge, flagpole; greyer green lawn, coconut/palm + frangipani to the side (garden planting is generic — [inference]).
- Do **not** age the building: it is a 2011–2013 construction with 2023 renovation; clean paint, crisp edges, modern window glazing. This contrast with the excavated brick is the point of the site (old/new layering).
- Separate the three layers visually so the card works: (a) brick footing at ground, (b) modern building, (c) palisade/gate reconstruction as a ghosted outline — use low-opacity timber palisade for the disappeared 1634 enclosure.

**Image brief**
- Shot A: symmetrical river-side elevation, 3/4, building height in frame, lawn foreground.
- Shot B: detail of the gable/entrance showing the Dutch-curved gable and timber shutters.
- Existing URLs: `baanhollanda.com/.../DSC_3700_800x530.jpg` → 200 ✔; `files.thailandtourismdirectory.go.th/.../547/20171023c9ff...jpg` → host unreachable ✖.

---

## DETAIL L1-3 — VOC ออกจากอยุธยา พ.ศ. ๒๓๐๘  (parts: vocship)

**Verdict:** plausible and consistent with the 1767 destruction, but the withdrawal year is the one unverified date in the set; keep the "two years before the fall" framing only if the 2308 source is citable.

- The VOC lodge was **destroyed by invading Burmese armies in 1767**. [fact] S2.
- VOC existed **1602–1795**; it was liquidated 80 years after the Ayutthaya factory ended. [fact] S2.
- The Dutch-Burmese/1765 withdrawal is not in any fetched text; the Dutch archive (VOC archief, Nationaal Archief, repos/NL) is the place to check. [unknown]
- S2 framing that the Dutch "participated in Siamese society and politics" for commercial ends supports the card's tone: the exit was a commercial/military risk decision, not a rupture in relations. [fact] S2.

**3D realism brief**
- Scene should be **evacuation/abandonment**, not battle: empty warehouse shelves, cargo half-loaded, palisade gate open, a few Tamarind/rain trees reclaiming the compound, one retourschip standing off the bank at dusk.
- Ship anchor for the `vocship` highlight: single-deck retourschip silhouette, high stern castle, lateen-then-square rig; timber hull with red-ochre band and VOC monogram on the stern (inference from VOC house style — flag as reconstruction).
- Atmosphere: warm hazy late-afternoon light, no dramatic fire; the fire belongs to 1767, not to 1765.
- Continuity cue: the brick foundation (L1-1) must be the **same mesh** here, already weathered, so the visitor sees time passing on the same object.

**Image brief**
- Shot A: wide river shot with a departing ship's stern and the empty compound on the bank.
- Shot B: the abandoned gateway/palisade from inside, looking out to the river.
- Existing URLs: `qrcode.finearts.go.th/.../...XL.jpg` → host unreachable ✖. Second photo still needed; best replacement is a Baan Hollanda interior/garden shot already on site (all `baanhollanda.com/wp-content/uploads/2021/10/*` tested 200), or an archive image of a VOC retourschip from a public-domain museum collection — confirm licence before shipping.

---

## Cross-checks the parent should run
1. FAD excavation report for the 12.5 × 45 m and "4 หลัง" figures (card L1-1 title depends on them).
2. Museum opening date (3 เม.ย. 2556) and 2554 completion — Thai news archive or the Baan Hollanda Foundation.
3. 2308 VOC withdrawal — Nationaal Archief / Bhawan Ruangsilp (2007), *Dutch East India Company Merchants at the Court of Ayutthaya* (cited in S1's reading list; also on the real-world source list).
4. Replace the two unreachable photo hosts (thailandtourismdirectory.go.th, qrcode.finearts.go.th) before build.

*Written from fetched text only; no source, quote or number above was invented. Unreadable sources are listed as failures rather than silently dropped.*
