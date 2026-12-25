# L4 — หมู่บ้านโปรตุเกส / Portuguese settlement (San Pedro), Wat St Joseph, Ayutthaya
Research truth + 3D realism facts for detail cards L4-0 … L4-3.
Method: terminal `curl` only (no browser, no `web_search`). **[fact]** = read in a fetched page, **[inference]** = reasoned from fetched text, **[unknown]** = not verified.

## Sources actually fetched
| ID | URL | What it gave |
|----|-----|--------------|
| S1 | https://th.wikipedia.org/wiki/หมู่บ้านโปรตุเกส | 2054 contact, San Pedro = ex-"โบสถ์เซนต์ดอมินิก", first church in Siam 2083, ~2,400 m², E–W facing river, internal 3-part layout, finds list |
| S2 | https://th.wikipedia.org/wiki/ไทยเชื้อสายโปรตุเกส | Community from 1515, ~500 rai, 700–800 households under Narai, 7 Mar 1767 attack on St Joseph, two-week defence |
| S3 | https://archaeology.sac.or.th/archaeology/507 | SAC database entry (22 fields): 1984 excavation details, **~200 skeletons**, granite base 60–80 cm / 5–7 courses, 3 aisles, 3 altars, 3 doors, 2081 grant, 2239 smallpox, 2011 stratigraphy, 1938 registration |
| S4 | https://www.ayutthaya-history.com/Settlements_Portuguese.html | English narrative: 1511–1767, 1538 grant, 120 soldiers, 3 churches, 3,000 / 4,000 people, 21 Mar 1767 surrender, Kudi Chin resettlement, surnames |
| S5 | https://th.wikipedia.org/wiki/วัดนักบุญยอแซฟ_อยุธยา | Pallu 2205 vs chronicle 2209, wooden-church description, Choisy Oct 1685, 1883 church + Grassi, 42.74 × 23.11 × 29.25 m, consecration 21 Nov 1883 |
| S6 | https://fr.wikipedia.org/wiki/Église_Saint-Joseph_d%27Ayutthaya | Church founded 1662 by François Pallu |
| S7 | https://th.wikipedia.org/wiki/ลำดับเหตุการณ์สำคัญในอาณาจักรอยุธยา | 2054 Portuguese envoys; 2081 Chiang Kran war, first use of firearms; c. 2083 village origin, 120 Portuguese given land |
| S8 | Downloaded candidate photos + inspected | Photo contents (see per-detail image briefs) |

**Fetch failures (skipped, not retried):** all search engines (Brave 429, Bing garbled Thai query, DDG captcha, Mojeek 403), Google Books API (429), finearts.go.th article 7494 (body empty), jsyutya.com (dead), silpa-mag site search (irrelevant hits). Consequences: the FAD excavation report and the parish's own history page were **not** readable — those numbers are flagged below. `qrcode.finearts.go.th` host unreachable; `go.ayutthaya.go.th/.../ay-u100f-1.jpg` → **404**; `files.thailandtourismdirectory.go.th` valid but TLS cert fails from CLI (needs `-k`).

---

## Global corrections / risk list (read first)

1. **L4-0 "ราว พ.ศ. ๒๑๑๐" is the wrong century date for the church.** S1 says San Pedro "นับเป็นโบสถ์แห่งแรกที่สร้างขึ้นในแผ่นดินไทยเมื่อ **พ.ศ. ๒๐๘๓**"; S7 dates the village's origin to ราว 2083 under ชัยราชาธิราช. **2110 (1567) is the year the first two Dominican friars, Jerónimo da Cruz and Sebastião do Canto, arrived** (S4). Either use 2083, or reword 2110 as "บาทหลวงโดมินิกันชุดแรกเข้ามา พ.ศ. ๒๑๑๐".
2. **L4-1 "๒๕๓ โครง" is not confirmed.** The SAC database entry (S3) says the cemetery east of the church held **ประมาณ 200 โครง**, buried ~1 m deep, in three zones. 253 may be the total over all excavation units but **no fetched source gives it** — treat as [unknown] and either cite the FAD report or write "กว่าสองร้อยโครง".
3. **L4-1 "แนวฐานโบสถ์ก่ออิฐ" is only half right.** The footing is **granite blocks 60–80 cm thick, 5–7 courses at the east/west ends** (brought from the sea — oyster shells still attached, S3); brick walls of equal thickness stand on it, and the excavated brick base rises **1.60 m** (S3).
4. **L4-2 "สร้างโบสถ์อิฐ พ.ศ. ๒๒๒๘–๒๒๓๘" has no source.** Choisy, writing **21 Oct 1685 (2228)**, says the church was **still not brick** (S5). Brick therefore begins **after** 2228; the 2238 end date is [unknown].
5. **L4-2 "พ.ศ. ๒๔๒๖–๒๔๓๔": only 2426 is confirmed** — consecrated **21 Nov 1883** (S5). The 2434 completion date is [unknown].
6. **L4-3 "tower" and the historical story do not belong to the same building.** The bell tower, triple-arch portico and yellow ochre render are features of the **1883** church (S5 + S8). For 1666–1767 the sources describe a **raised timber church**, not a tower (S5). Say so in the caption; do not put a bell tower on a 17th-c. reconstruction.
7. **Photo mismatches (checked by viewing, S8):** L4-0 photo 1 = modern **entrance sign**, no ruins; L4-1 photo 1 = a **modern white church** (renovation site), not an excavation; L4-3 photo 1 = **ruins with a "dreamstime" watermark**, not St Joseph. All three should be replaced.

---

## DETAIL L4-0 — หมู่บ้านโปรตุเกสและโบราณสถานซานเปโตร  (parts: ruins)

**Verdict:** 2054 and 2081 are solid; the church date needs fixing (2083, not 2110); "โดมินิกัน" is correct.

- **1511 (2054)** — after Albuquerque takes Malacca (10 Aug 1511) he sends **Duarte Fernandes** by Chinese junk; received by Ramathibodi II. [fact] S1, S4, S7.
- **1516 (2059)** — treaty via Duarte Coelho: firearms supply, religious freedom, trading/settlement rights; a wooden crucifix allowed in the city. SAC dates the permission for a **community + trading house** to this treaty (2059). [fact] S4, S3.
- **1538 (2081)** — King **Chairachathirat** grants land in the south of the city after the Chiang Kran campaign; **120 Portuguese soldiers** had instructed Siamese in musketry (S7 calls it the first use of firearms by Ayutthaya). [fact] S4, S3, S7.
- **c. 1540 (2083)** — village formally founded by that grant; San Pedro counted the **first Christian church in Ayutthaya**. [fact] S7, S1.
- Site: west bank of the Chao Phraya, **ตรงข้ามหมู่บ้านญี่ปุ่น**, canals on the other three sides, **>0.5 km²**; population ~3,000; 1685: ~4,000 people (Tachard via Phaulkon) and 700–800 households (Gervaise). [fact] S4, S2.
- **Three churches**: San Pedro (Dominican, "บ้านยากوبิน"), San Paolo (Jesuit), and a Franciscan church (from 1584/1602); Jesuit church begun under Valguarnera. [fact] S4, S3.
- Church: **~2,400 m²**, oriented **east–west, front to the river**; front = lay cemetery, middle = liturgy + priest burials, rear & sides = residence. [fact] S1.
- Plan & fabric: **three aisles** joined to each other; **3 altars + 2 lower tables**; **3 doors** (1 main to east forecourt, 2 side); engaged pilasters at intervals; a **stair on the east**; SW = low brick bases dividing rooms; **red terracotta floor tiles** (3 sizes); red unglazed roof tiles + barge tiles 13 cm wide found on site. [fact] S3.
- Late phase: Naresuan gave funds to extend it west/north/south; **1696 (2239) smallpox** brought hurried, overlapping burials and the east wall was partly removed. [fact] S3.
- Registered by FAD **27 Feb 1938** (ราชกิจจานุเบกษา เล่ม 55); site museum, open daily 08:00–16:00, free. [fact] S3.

**3D realism brief**
- Massing: **three-aisle barn-church**, not a Gothic cathedral — long low walls, no flying buttresses, no spire. Footprint **c. 40 × 20 m** and eaves **7–9 m / ridge 12–14 m** are [inference] (no source gives length; 2,400 m² is the whole monument plot).
- Base: **grey-brown granite blocks, 5–7 courses, 0.6–0.8 m thick, pitted with oyster-shell holes** (S3 "หอยนางรมติดอยู่กับหิน") — this is the strongest, most checkable detail. Brick wall of the **same 0.7–0.8 m thickness** rises on it; pilasters are slightly proud.
- Wall finish: lime plaster/whitewash is [inference] (Portuguese Asian practice); S3 records only brick, mortar and the later brick-and-lime floor fill. Show plastered walls with eroded breaks exposing brick, not clean full-height brick.
- East front: **three arched doorways**, the main one opening onto the **forecourt cemetery** (this is why the graves sit *in front*, not behind — S3 explains the space shortage). Forecourt = flat beaten earth / brick paving.
- Roof: **timber trusses + unglazed red clay tiles** [inference, but consistent with S3 roof-tile finds]; no dome, no vault.
- Setting: low **sand ridge** that once read as a small island mid-river (S3); rickety timber landing stage and cargo boats on the east, canals behind, palms/banana, flood-season water line high on the base.
- Keep modern elements for a separate "today" layer only: white shelter pavilion, red-brown X-braced footbridge, boardwalk (visible in S8), interpretive sign.

**Image brief**
- Shot A (hero): low 3/4 view from the river showing the three-aisle front and the granite base; caption "ภาพสร้างใหม่".
- Shot B (support): the real ruins — brick stubs on the raised base with the white shelter and boardwalk behind (matches S8 `archaeology.sac.or.th/.../large-4.png`, 505×380 — too small for a hero, fine as a thumb).
- Existing URLs: `files.thailandtourismdirectory.go.th/.../20171220ed28...jpg` → 200 with `-k`, **but it is the modern entrance sign** ✖ (2364×1773, replace); `qrcode.finearts.go.th/.../e21353..._XL.jpg` → **unreachable** ✖.

---

## DETAIL L4-1 — การขุดค้นซานเปโตร พ.ศ. ๒๕๒๗  (parts: ruins)

**Verdict:** year and institution correct; skeleton count and "brick base" need correction.

- **1984 (2527)** — หน่วยศิลปากรที่ 1, Fine Arts Department, with **funding from the Calouste Gulbenkian Foundation, Portugal** (S3 "มูลนิธิกุลบงเกียน"); study credited to **ปฏิพัฒน์ พุ่มพงศ์แพทย์**. Excavation began at the **south side** because it was least disturbed. [fact] S3.
- Results: **brick base 1.60 m high**, stair on the east, spaced pilasters, SW low brick room-bases; graves scattered north, south and east of the church. [fact] S3.
- Finds: glazed and unglazed terracotta, local and imported ceramics (China, Vietnam), **white clay tobacco pipes**, coins, roof tiles, iron nails, keys, glass. [fact] S3, S1.
- Cemetery (east front): **~200 skeletons**, ~1 m below surface, in **three zones** — inner: priests, heads to the west toward the altar; middle: brick-framed plots, higher status; outer: along the base, heavily overlapping with bones from earlier graves pushed aside. S3 ties the outer zone to the **1696 smallpox epidemic**. [fact] S3.
- Grave goods: glass, bronze and ivory crosses (some inscribed in **Portuguese or Latin**), rosaries in hands or at the neck, religious medals in the hands; **cowrie shells**; Japanese, Chinese and Spanish coins; Thai coins only from Rama IV (site reused in the 19th c.). [fact] S3.
- Follow-up work: **2011 (2551)** conservation excavation found 2 layers — pre-church habitation (17th–20th Buddhist centuries) and a **rammed-earth foundation 1.2–1.5 m thick** laid on the flood-prone ground; two Silpakorn theses (2008 burials display impact, 2008 glass). [fact] S3.
- **"253"** — not found in any fetched page. [unknown]

**3D realism brief**
- Build it as a **stratigraphic cutaway**, the way the site actually displays it: recent fill → demolition rubble (brick + mortar chunks) → late burial layer → rammed earth → granite. Layer thicknesses above the granite are [inference].
- Skeletons: **supine, extended, heads west** (toward the altar), arms folded or hands on pelvis with a medal; the outer zone must show **cut-through and re-stacked bones** — that overlap is the visual proof of an epidemic, not a tidy modern graveyard.
- Add the middle zone's **brick grave frames** (a rectangle of bricks around the plot) — a distinctive, easily missed detail (S3).
- Scale props: metre grid pegs and string, a dumpy level, a shade tote; individual find tags. Small clickable meshes: white clay pipe, glass bracelet, cowrie shell, ivory cross.
- Modern truth to keep honest: the real display is a **roofed, railed shelter over the pit** with the boardwalk (S8). Offer it as a toggle, and do **not** use it in the 1767 view.

**Image brief**
- Shot A: eye-level into the covered pit, skeletons + brick frames + grid, warm even light — the authentic "การขุดค้น" image the card currently lacks.
- Shot B: artefact close-up (ivory/glass cross or rosary beside a skull) with a 10 cm scale.
- Existing URLs: `archaeology.sac.or.th/.../large-DSCF0851%20(2).JPG` → 200, **but shows a modern white church under renovation** ✖; `.../large-4.png` → 200, shows ruins + shelter, **no skeletons** (505×380) — usable only as a support thumb.

---

## DETAIL L4-2 — โบสถ์นักบุญยอแซฟกับคณะมิสซังฝรั่งเศส  (parts: church)

**Verdict:** 2209 first wooden church and the 1883 present church check out; the brick-church range and 2434 need rework.

- Society: **Missions Étrangères de Paris (MEP)**, "คณะมิสซังต่างประเทศแห่งกรุงปารีส"; the church is **founded 1662 by François Pallu** (S6). Land granted by **King Narai** to Lambert de la Motte and Pallu; became "**ค่ายนักบุญยอแซฟ**". [fact] S5, S6.
- First church: **2205** according to Pallu (three years after his arrival) **or 2209 (1666)** per the later chronicle — **two timber buildings on brick plinths, raised on piles because of flooding, one of them two-storey, tile roof** (clay-tile roof chosen to protect the books); chapel upstairs, school and priests' rooms. [fact] S5.
- **Choisy, 21 Oct 1685 (2228):** students of many nations, Vietnamese and Khmer reading Latin, Thai and Mon pupils; **"ยังไม่ได้ก่อสร้างเป็นอิฐ"**. [fact] S5.
- Present (4th) church: **1883 (2426)**, consecrated **21 Nov 1883**, by **Fr. Perreau** with architect **Joachim Grassi** (Italian); **Romanesque Revival**, **Latin-cross** plan, **42.74 m long × 23.11 m wide × 29.25 m high**, **one bell tower**; restored 2004; conservation award 2005. [fact] S5.
- Read from photos (S8): **warm yellow-ochre plaster with white trim**, triple-arched portico on round columns, **three-stage square bell tower** with louvered arched belfry openings, more open below tiers, corner turrets with small spires, dark wooden double doors, blind circular oculus with sunburst ring. [fact] S8.
- Earlier: burned and looted in **1767**; rebuilt by **Bishop Pallegoix in 1831 (2374)**. [fact] S5.
- Dedication to **St Joseph** and the presence of a **seminary** at the site are the two threads that link this card to L4-3. [fact] S5, S2.

**3D realism brief**
- Decide which building the mesh is. **1883 church** = use S5 dimensions and S8 proportions: long nave, Romanesque round arches, gabled facade, tower at one flank, ochre/white palette, red-grey roof. **1666 church** = two raised timber halls (one 2-storey), brick plinths, tall timber stair, clay tiles; it is a minor building, roughly 20–25 m long [inference], and the surrounding compound has a school, not a plaza.
- Don't fuse the two. If the scene is 1666–1767, the tower must be **absent**; if the scene is "today", the 1883 church is the landmark and the contrast is the point.
- St Joseph sits on the river road **between Wat Chaiwatthanaram and Wat Phutthaisawan**, north of San Pedro on the same west bank (S3 travel route) — placement cue for the map, not a dimension.
- Site detail: low river embankment wall, concrete steps, globe lamps, flagpole; keep these as "today" dressing (S8).

**Image brief**
- Shot A (hero): low-angle facade + tower in golden light, yellow wall against blue sky — S8 `files.thailandtourismdirectory.go.th/.../201711286c86...JPG` is exactly this (6 MB, 300 dpi) ✔, use `-k` when fetching.
- Shot B: river-side view with long nave and the Chao Phraya in the foreground, to show "ริมเจ้าพระยา".
- Rejected: `qrcode.finearts.go.th/.../d4ae67bb...jpg` unavailable; the card's `go.ayutthaya.go.th` URL is 404.

---

## DETAIL L4-3 — ศูนย์กลางคาทอลิกสยามริมเจ้าพระยา  (parts: tower)

**Verdict:** the 2209–2310 arc is defensible; the siege detail is stronger than the card says; the "tower" must be labelled as 1883.

- St Joseph was the seat of the **MEP Vicariate Apostolic of Siam** and the centre of Catholic life in Ayutthaya; S2 calls it the centre of Siamese Christians, with the **seminary of St Joseph** (สามเณราลัยนักบุญยอแซฟ) on the same site. [fact] S5, S2.
- **7 March 1767** — Burmese troops attacked **Wat St Joseph**; the Portuguese called in two Portuguese groups from outside; they held out for **about two weeks** before being broken. [fact] S2.
- **21 March 1767** — the Jesuit and Dominican parish priests surrendered with their community; churches were protected for two days to coax the French bishop Brigot to surrender, then **plundered**; **7–8 April** the city fell. (S2's "7 March + two weeks" reconciles with S4's 21 March.) [fact] S4, S2.
- Survivors: some taken to Burma; the rest followed **King Taksin** to **Kudi Chin (กุฎีจีน)**, Thonburi, and worked as Thai–Portuguese translators into the Bangkok period — here the Portuguese–Thai surname trail begins: **da Silva → Na Silawan, de Jesus → Yesu, de Reina → Renangkul**. [fact] S4.
- Continuity: rebuilt under **Pallegoix 1831**, present church 1883, restored 2004, active parish. [fact] S5.
- The "today" anchor: **tower** of 1883 above the river steps, yellow ochre against white trim, cross finial, green canopy trees — the image viewers recognize (S8). [fact] S8.
- [unknown] Whether the 1666 church had any bell corporal or tower; whether a MEP printing press stood on this site (not in any fetched source — do not claim).

**3D realism brief**
- Tower spec (today): square, three diminishing stages, louvered arched openings (paired at mid stage), white medallions, cornice + corner pinnacles + cross; total building height **29.25 m** (S5). Render **yellow ochre with white dressings**, not grey stone.
- "Centre" reads best as a **compound**: church + long low seminary range + garden + river gate — not a single church. Add a crowd of mixed Horn–Portuguese descendants at the gate for the 1680s high point (700–800 households, S2/S4).
- For the 1767 beat: smoke behind the city, a damaged roof, figures carrying crates to boats, holding out for two weeks — the drama is the siege, not the building.
- If the timeline is Ayutthaya-era, hide the tower and show the raised timber church (S5) behind the river wall; leave the 1883 tower as the "today" state.

**Image brief**
- Shot A: the **bell tower against sky** from the churchyard, late light — crop of S8 p5 works; the tower is the highlight anchor.
- Shot B: St Joseph seen **across the Chao Phraya** with boats/riverbank, to prove the "ริมเจ้าพระยา" claim.
- Rejected: `news.ayutthaya.go.th/.../2016-03_bb37...jpg` → 200 but **stock photo with visible "dreamstime" watermark, and it shows ruins, not St Joseph** ✖; `go.ayutthaya.go.th/.../ay-u100f-1.jpg` → 404 ✖.

---

## Top 3 realism cues (for the 3D calls)
1. **San Pedro stands on sea-sourced granite**, 5–7 courses, 0.6–0.8 m thick, with oyster shells still in the stone, and 0.7–0.8 m brick walls of the same thickness on top (S3). Grey pitted base + red-brown brick, 1.6 m of base at the excavated end.
2. **The graves are in front (east), between the doors and the river, not behind the apse** — priests nearest the altars with heads west, laity in the brick-framed middle zone, and an outer zone of re-cut, overlapping bones from the 1696 smallpox epidemic (S3). Make the overlap visible.
3. **St Joseph is a yellow-ochre, white-trimmed 1883 Romanesque-Revival church with a three-stage square bell tower (29.25 m), not a Portuguese-era ruin** (S5, S8) — the 17th-century building was raised timber on brick plinths, one hall two-storey, tile-roofed (S5).
