# Foam spa FY27 product template: design + Garda data audit

Date: 9 Dec 2026 · Branch: `feat/spa-fy27-template` · Design source: "Garda spa highlights mockup" artifact, tab **Full PDP · V2** (`pdp2.html`, highlights from `alt/f.html`).

## 0. Round 1 scope (agreed 9 Dec)

- **UK Garda only** (`garda-hot-tub`), built on a preview theme. US/EU Garda, Como and Tahoe get their data later; the template must not block them.
- Template: a v2 copy of `product-flow-new` (the template the mockup was built from), named **`product.product-flow-v2.json`**.
- Create the metafield/metaobject definitions through the Admin API, then fill UK Garda's data.
- Market questions (US off-peak price, EU wording) are parked until US/EU are in scope.

## 1. Intent

Build the V2 product page as **one shared template for the foam spas (Garda, Como, Tahoe)** in every market (UK, US, EU), so a new foam spa only needs data, not template work. Inflatables come later on the same template, which is why the data model avoids anything Garda-shaped.

What makes the page special is the **Spa tour**: the spa photo with numbered dots, lines out to feature cards, and colour swatches. The photo starts on a main image and swaps to whichever colour the shopper picks, with live water on top.

### Goals
- One template, `product.product-flow-v2.json`, that renders V2 correctly for Garda, Como and Tahoe from product data alone.
- Every per-spa value lives in a product or variant metafield (or a metaobject entry those point to). Nothing spa-specific is typed into the template.
- Names that scale: they follow the store's newer `specs.*` style and work for the inflatables later.
- The tour's colour swap uses the existing variant photos. No extra image uploads are needed when the packshots match.

### Non-goals (this round)
- Inflatables (Atlantic, Aegean, Pacific, Ontario). Known differences are noted in §8 so the model doesn't block them.
- Changing the live templates `product-flow` / `product-flow-new` or the live Garda page. Moving products to the new template is a separate, later step that Tom decides.
- Rewriting existing sections. Where an existing section needs a change, it gets a new copy, and the original stays as it is.

### Anti-goals (a failure even if it works)
- Dots that drift off what they point at when a colour changes.
- A page that's slower than the current Garda page on a phone. Live water has to keep the "one active at a time, not until seen" behaviour.
- Data that has to be typed three times for UK/US/EU when it doesn't differ.
- Spa-specific copy hiding in template settings, where the next spa silently inherits Garda's words.

## 2. Constraints

- **Starting point:** copy `templates/product.product-flow-new.json`. It's the FY27 copy of Garda's live `product-flow` template, and the only template with the running-cost, tiers, questions and image-overlay sections V2 uses.
- **Markets are separate products:** `garda-hot-tub` (UK), `garda-hot-tub-etl` (US), `garda-hot-tub-ce` (EU). Same for Como and Tahoe. Per-product fields are set on each, but they can point at the same metaobject entries.
- **Market overrides:** the live `product-flow` has `context.gb` and `context.usa` files (gb hides two buy-box blocks; both repoint the comparison table). `product-flow-new` has none. The new template needs its own market files for anything market-worded.
- **Live water** only draws on photos mapped in the app repo (`photoWater.json`). Built into `assets/wave-water-fx.js`, it maps all four Garda Standard colour packshots. EnergySave bundle shots are deliberately unmapped.
- **Dots are placed by percentage of the photo.** Any photo the tour shows must be the same shot and framing as the one the dots were placed on. Tom confirmed the main image will be the same angle as the colour packshots.
- **Theme deploy:** `main` is GitHub-connected and live. Test on a preview theme copy ("WaveSpas/main + feature (date)").

## 3. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Sections read product/variant metafields; dots are metaobject entries** | One template serves every spa; content edited in admin per product; entries shareable across UK/US/EU | **Chosen** |
| B. Dots and copy as blocks in the template's theme-editor settings | Easiest to edit visually, but ties the template to one spa, so Como and Tahoe would each need their own template | Rejected: breaks "one template" |
| C. One JSON metafield per product holding everything | Few fields, but painful to edit in admin and easy to break | Rejected |
| Two-level dots (shared "feature library" entries + per-product position entries) | Less copy repetition across Como/Garda/Tahoe, but twice the records to manage | Deferred: single-level now, can be layered on later |

## 4. Page structure (V2 order)

| # | Section (type) | Source of content | Status |
|---|---|---|---|
| 1 | Main product (`main-product`) | Existing metafields, see §5.1 | Reuse unchanged |
| 2 | Scroll spy (`scroll-spy`) | Template settings (section anchors) | Reuse; add nav items for the two new sections |
| 3 | Image overlay (`image-with-text-overlay`) | `custom.product_image_5` / `_6` | Reuse unchanged |
| 4 | Collage (`collage`) | `custom.product_image_1–4` + titles | Reuse unchanged |
| 5 | **Spa tour** (new `wave-fy27-spa-tour`) | New metafields, §6 | **New** |
| 6 | Product details (`product-details`) | Existing metafields | Reuse unchanged |
| 7 | Running cost (`wave-fy27-running-cost`) | `specs.*` with tech-specs fallback | Reuse; fill the `specs` data |
| 8 | **App + Ready by** (new `wave-fy27-app`) | Section settings + `specs.*` | **New** |
| 9 | Compatible accessories (`compatible-accessories-v2`) | `custom.compatible_accessories` | Reuse, hidden as in V2 |
| 10 | Tiers (`wave-fy27-tiers`) | Tags `Lite`/`Luxe` (untagged = Lush) | Reuse unchanged |
| 11 | Questions (`wave-fy27-questions`) | Section blocks filtered by tag | Reuse; US wording via market file |
| 12 | Rich text + reviews link + Reviews.io app | Template / app | Reuse unchanged |
| 13 | Recommendations, room visualiser, help drawer | Automatic / template | Reuse unchanged |

## 5. Garda data audit: what exists today

Values checked through the Admin API on 9 Dec 2026. ✅ set on all three markets · ⚠️ set but with an issue · ❌ missing.

### 5.1 Buy box (main-product)

| Field | UK | US | EU | Notes |
|---|---|---|---|---|
| Title, price, variants (Color × Edition × Size = 16) | ✅ | ✅ | ✅ | All 16 variants have a featured photo |
| `custom.description_snippet` | ✅ | ✅ | ⚠️ | **EU text says "£2 a day"**: should be € (pre-existing data issue) |
| `custom.product_icons` → 8 `product_spec` entries (Key Highlights row) | ✅ | ✅ | ✅ | Market-specific entry for the running cost line (£/$/€ 2 a day); US uses °F |
| `shopify.color-pattern` (swatch colour + image) | ✅ | ⚠️ | ✅ | US labels "Graphite Gray"/"Flint Gray" (matches US option values, fine); **US Flint Gray has no hex colour** |
| `custom.popular_upgrades` | ✅ | ✅ | ✅ | |
| Picker V3 EnergySave text / add-on SKU maps | template | | | Already covers GAR/TAH/COM SKUs, so OK for all three foams |
| Reviews (`reviews.rating`, Reviews.io) | ✅ | ✅ | ✅ | |

### 5.2 Image overlay + collage

| Field | UK | US | EU | Notes |
|---|---|---|---|---|
| `custom.product_image_5` (overlay, desktop) | ✅ | ✅ | ✅ | Heading "Tonight could look like this" is template text, generic |
| `custom.product_image_6` (overlay, mobile) | ✅ | ✅ | ✅ | |
| `custom.product_image_1–4` | ✅ | ✅ | ✅ | |
| `custom.product_collage_image_1–4_title/subtitle` | ✅ | ✅ | ✅ | |
| `custom.product_hero_image_1/2_title/description` | ✅ | ✅ | ✅ | **Not used by V2.** UK hero 2 title differs from US/EU ("Complete thermal protection" vs "The perfect way to unwind…") |

### 5.3 Product details

| Field | UK | US | EU |
|---|---|---|---|
| `custom.in_the_box` → 5 `in_the_box` entries | ✅ | ✅ | ✅ |
| `custom.key_features` (rich text) | ✅ | ✅ | ✅ |
| `custom.dimensions` (rich text) | ✅ | ✅ | ✅ |
| `custom.tech_specs` (rich text, incl. capacity + running cost) | ✅ | ✅ | ✅ |
| `custom.setup_video` | ✅ | ✅ | ✅ |

### 5.4 Running cost + App/Ready by numbers

| Field | Defined? | Garda (all markets) | Used by |
|---|---|---|---|
| `specs.kwh_per_day` (product + variant) | Yes | ❌ empty | Running cost. **The section renders nothing until the product-level value is set** (`{% if kwh_day != blank %}`). Value: **8** for every foam spa and size, per Garda's tech specs ("Wave quotes the same approximate figure for all its foam spas"). Product level only; EnergySave variants get no figure of their own (the section works out the bundle saving itself) |
| `specs.water_litres` (variant) | Yes | ❌ empty | Running cost (falls back to parsing tech specs: 825 / 1100 L) and Ready by warm-up energy |
| `specs.heat_rate_c_per_hour` (variant) | Yes | ❌ empty | Ready by heating plan. Key Highlights says 1.5 °C/hr (US: 2 °F/hr) |
| `specs.kwh_per_day_summer/winter` (variant) | Yes | ❌ empty | Not needed by V2 |

### 5.5 Tiers + questions

| Field | Garda | Notes |
|---|---|---|
| Tier tag | none, so shows as **Lush** (correct) | Como/Tahoe also untagged, so Lush. Confirm that's right per spa |
| Question blocks | template | Contact line "Our UK team…" needs a US market version |
| `custom.faq_question/answer_1–5` | ✅ all markets | Not used by the V2 questions section unless "collection FAQs" mode is on |

### 5.6 Other existing data, not used by V2

`custom.ugc_1–5` (UK and US have no `ugc_1`), `custom.product_video` / `_mobile`, `custom.compatible_accessories` (section hidden), `custom.variation_colour` (block disabled), `custom.long_description`.

### 5.7 Spa tour + App: nothing exists yet

| Need | Today |
|---|---|
| Dot list, positions, card text, icons, card pictures | ❌ Only in the mockup (8 dots, §6.4) |
| Main tour image | ❌. The four Standard packshots exist and are water-mapped, so they work as fallback |
| Per-spa crop of the photo | ❌ |
| Card icons (the mockup's `ws-*.svg` line set) | ⚠️ Partly in Files (e.g. `wave-spa-vertaair-wall-jets.svg`, `VertaAir.svg`, `fy27-icon-*.png`); the rest need uploading |
| Card pictures (VertaAir, foam layers, heater, app screen) | ❌ Only in the mockup artifact. Need uploading to Files |
| App section media (device videos, iPhone/iPad/Watch bezels, store badges, Ready by chart) | ❌ Only in the mockup artifact. Need uploading to Files |
| Off-peak electricity price per market | ❌. UK 8p is the mockup figure; **US 8¢ is a placeholder** (the store publishes no US off-peak rate) |

## 6. Spa tour: data model

### 6.1 New metaobject type `product_hotspot` (one entry per dot)

| Field key | Type | Required | Meaning |
|---|---|---|---|
| `title` | single line text | yes | Card title, e.g. "VertaAir™ Y-jets" |
| `description` | multi-line text | yes | One sentence |
| `icon` | file (image) | yes | Line icon from the store's spa icon set |
| `image` | file (image) | no | Card picture. If blank, the card shows a zoomed crop of the tour photo around the dot |
| `x_percent` | decimal, 0–100 | yes | Dot position across the uncropped photo |
| `y_percent` | decimal, 0–100 | yes | Dot position down the uncropped photo |
| `side` | single line, choices `left` / `right` | yes | Desktop column for the card |
| `image_from_option` | single line, format `Option: Value` | no | Card picture comes from the variant with this option value in the shopper's current colour, e.g. `Edition: EnergySave Bundle` |

Entry handles: `<spa>-<feature>` (e.g. `garda-vertaair`), with a `-us` suffix only where the US wording differs.

### 6.2 New product metafields (namespace `hotspots`)

| Key | Type | Required | Meaning |
|---|---|---|---|
| `hotspots.list` | list.metaobject_reference → `product_hotspot` | yes (section hides if empty) | The dots, in display order (numbers 1–n) |
| `hotspots.image` | file_reference (image) | no | Main image shown before a colour is picked. Must be the same angle/framing as the colour packshots |
| `hotspots.crop_top_percent` | number_decimal | no | % of photo height trimmed from the top (section default 24, from the mockup) |
| `hotspots.crop_bottom_percent` | number_decimal | no | % trimmed from the bottom (section default from mockup aspect 100:52) |

### 6.3 How the tour photo is chosen

1. On load: `hotspots.image` if set, else the featured photo of the selected variant's **photo variant** (below).
2. **Photo variant** = the currently selected variant, with every option listed in the section setting *"Options that don't change the photo"* (default `Edition`) swapped to that option's first value (Standard). For Garda that means colour decides and size doesn't matter (4/6 Person share a photo).
3. Picking a swatch in the tour selects that colour in the buy box, and a colour change in the buy box (`variant:change` event) updates the tour. The two stay in sync.
4. Live water draws when the photo is mapped (all four Garda colours are). The water map matches by file name, so a new `hotspots.image` gets no water until it's added to `photoWater.json` in the app repo (`dev/tools/photo-water-match.py`). That's a separate follow-up step. Until then, leaving `hotspots.image` blank (packshot default) keeps water on from the first screen.
5. Swatches hide when the product has no Color option or only one colour.
6. A card with `image_from_option` swaps its picture to the matching variant's photo when the colour changes (the EnergySave card shows the bundle in the picked colour).

### 6.4 Garda's 8 dots (from mockup tab F)

| # | title | description | x | y | side | card picture |
|---|---|---|---|---|---|---|
| 1 | VertaAir™ Y-jets | Air chambers rise from the seat and send bubbles up your back. | 40 | 35.5 | left | VertaAir photo |
| 2 | WaveFlow™ filtration | Award-winning dual-inlet flow and twin filters keep the water clear. | 27 | 38 | left | zoom crop |
| 3 | WaveEco™ Foam walls | 15cm high-density foam core: 60% more efficient than inflatables. | 30 | 54 | left | foam layers render |
| 4 | AquaBubble™ jets | 70/90 two-speed jets ring every seat. | 62 | 37.5 | right | zoom crop |
| 5 | SmartSpa™ Wi-Fi | Built in as standard. Control it all from your phone or Apple Watch. | 76 | 38 | right | app control screen |
| 6 | PowerCore™ heating | 1800W, 1.5°C an hour to 40°C, in-wall and 15% quieter. | 78 | 50 | right | heater photo |
| 7 | Integrated seat pads | Cushioned seats built into the floor, so every soak is comfy. | 47 | 39.5 | left | zoom crop |
| 8 | EnergySave™ bundle | Optional upgrade: a thermal cover and insulated floor mats, worth up to £200. | 72 | 65.5 | right | `image_from_option: Edition: EnergySave Bundle` |

Positions were measured on the 1600 px Charcoal Black packshot. US copies needed for #3 (15cm → 6"), #6 (40°C → 104°F) and #8 (£200 → $). EU can share the UK entries except #8 (€).

## 7. App + Ready by: data model

All content is **section settings**: it's the same for every Wi-Fi foam spa.

| Content | Source |
|---|---|
| Heading, body, 8 feature rows, store badges, compatibility line | Section settings (text, blocks for the feature rows) |
| Device videos + posters (iPhone, iPad, Watch) and bezels | Section settings (video / image pickers), files uploaded from the mockup |
| Ready by heading, text, phone chart image | Section settings |
| Currency, °C/°F | Visitor's market (`localization.country`): US → $ and °F, else the market currency and °C |
| Standard price per kWh | Same presets as the running-cost section (UK 28p, US 17¢) |
| Off-peak price per kWh | **New section settings**, one per market (UK default 8p; US to be confirmed) |
| Warm-up energy for the 10 → 40 °C example | Calculated: selected size's `specs.water_litres` × 4.186 × 30 / 3600 kWh (825 L gives ≈ 28.8 kWh; the mockup used 29.7) |
| Nights in the heating plan | Calculated from `specs.heat_rate_c_per_hour` and the off-peak window |
| Fine print | Section setting with `[rate]`, `[offpeak]`, `[litres]` placeholders filled per market |

## 8. Known differences for inflatables (later, not built now)

- Atlantic's photo changes with **size** as well as colour. Handled by §6.3 rule 2, provided 4P and 6P shots share framing (to check).
- Ontario has **no Color option**: swatches hide (§6.3 rule 5).
- Some inflatables may lack Wi-Fi: add `specs.has_wifi` (boolean) to gate the App section and Wi-Fi dot.
- EnergySave wording/value differs: add `energysave.includes` and `energysave.worth` then.
- Tier tags: inflatables need `Lite` tags or they show as Lush.

## 9. Market files for the new template

- No gb file needed for the buy box. The live gb override hides `text_nncjDG` and the old `liquid_wave_finance` block. In `product-flow-new`, `text_nncjDG` is already disabled and only the newer `wave_finance` block exists, which is the one the live UK page shows (`wave_finance_ycjt9a`). The copy keeps UK finance as it is today.
- `product.product-flow-v2.context.usa.json`: questions contact line, running-cost `bundle_line` ($ wording), any £ wording in template text.

## 10. Data entry checklist for Garda (once definitions exist)

1. Create the 8 `product_hotspot` entries (UK), plus US/EU copies where the wording differs (§6.4).
2. Set `hotspots.list` on all three Garda products.
3. Upload card pictures and missing icons to Files; link them on the entries.
4. Optionally set `hotspots.image` (same angle as packshots).
5. Fill `specs.water_litres` (825 / 1100) and `specs.heat_rate_c_per_hour` (1.5) on all 16 variants × 3 products, and `specs.kwh_per_day` = 8 on the three products. **Without it the running-cost section doesn't render at all.**
6. Fix the EU snippet "£2 a day" and the US Flint Gray swatch hex (optional, pre-existing).

## 11. Decided vs left to the builder

**Decided with Tom:** one template for the three foam spas, inflatables later; reuse existing metafields wherever they exist; new fields scalable and named consistently; main image same angle, colour swap uses variant photos; new versions of any modified section.

**My calls (open to correction):**
- Section name "Spa tour" and namespace `hotspots` (avoids a clash with the existing "Product Highlights" icon list).
- Template name `product.product-flow-v2.json`.
- Single-level dots (no shared feature library yet).
- Two-way sync between tour swatches and buy-box picker.
- A preview-only `?hotspots=edit` mode that shows x/y on click, for placing dots.
- Dropped for now: variant `hotspots.image`, `specs.has_wifi`, `energysave.*`.

**Left to the builder:** CSS/JS structure (port from mockup F, using store tokens), the mobile swipe row, line drawing, how the App section's videos lazy-load, and the theme-editor schema layout.

## 12. Additions agreed 9 Dec (section-by-section review of PDP2)

PDP2 restyles more than the two new sections. Every change is **add-only**: new section files, plus a new stylesheet loaded only by the v2 template.

| Area | Decision | Data |
|---|---|---|
| Page rhythm (alternating grey/white, rounded tops on grey, 72px padding, Wave black #171717 in FY27 sections, tiers heading left, Key Highlights as 6 equal boxes, whole-spa main photo) | New `assets/wave-pdp-v2.css`, loaded by a small new section/snippet in the v2 template only, scoped by section-type selectors | none |
| Product details → **new version** `product-details-v2` | "Included in the box" packing-list card: kit photo, item count, one row per item with the store's box icons; sub-headings in black | Rows: existing `custom.in_the_box`. Kit photo: existing `custom.product_image_2` (the collage's "20 Minute Setup" picture), set as the section's dynamic source. No new metafield |
| Running cost → **new version** `wave-fy27-running-cost-v2` | Grey calculator card beside a black EnergySave card | Calculator: same `specs.*` logic as the current section. EnergySave card **maps like the cart upgrade** (`sections/main-cart.liquid` 1824–1911): the EnergySave Bundle variant with the selected Colour + Size gives the photo, and price difference = bundle − Standard. The button selects that variant in the buy box. Wording comes from section settings mirroring the cart's (`energysave_benefit`, `energysave_show_saving`, `energysave_saving_gbp/usd/eur`, `energysave_eco_line`) plus item rows (icon + label). No per-item prices, no SKU list |
| Reviews → **hybrid (approved)** | **A.** New section `wave-fy27-reviews-media`: average + count, customer photos filtered by colour, "+N" expand, pop-up viewer with the review, "On social" videos. **B.** Existing Reviews.io app block underneath, restyled with CSS in `wave-pdp-v2.css` | A: Reviews.io public product-review API (photos, rating, colour/size from SKU), fetched client-side when the section nears the viewport; videos from existing `custom.ugc_1–5`. B: the app as today. Mock: "Reviews · Hybrid" tab |

EnergySave "worth up to" (decided 9 Dec): editable, and the same as the cart: one line per currency (defaults £300 / $400 / €400, the cart's), shown in the shopper's currency only while "Show bundle saving" is on; when it's off, the eco line shows (the live cart's current state). The running-cost section's "£200" `bundle_line` isn't used by v2.
