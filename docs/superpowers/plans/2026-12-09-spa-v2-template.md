# Foam spa v2 product template (Garda UK first) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build PDP V2 as a new product template, `product.product-flow-v2.json`, driven by product data, with two new sections (Spa tour, App + Ready by), shown for UK Garda on a preview theme.

**Architecture:** The new template copies `product-flow-new` and reuses its existing sections unchanged. Two new FY27-style sections read new `hotspots.*` metafields, a new `product_hotspot` metaobject and the existing `specs.*` metafields. Data is created through the Admin API (Shopify connector). Theme files are pushed only to a duplicate of the live theme and previewed with `?view=product-flow-v2`.

**Tech Stack:** Shopify Liquid sections + JSON templates, vanilla JS custom elements (pattern of `assets/wave-fy27.js`), CSS (tokens of `assets/wave-fy27.css`), Admin GraphQL via the Shopify connector, Shopify CLI 3.90 for preview pushes, `shopify theme check`, local Playwright for render checks.

**Spec:** `docs/superpowers/specs/2026-12-09-spa-fy27-template-design.md`

## Global Constraints

- **Add only.** Create new files, definitions and entries, and fill fields that are empty today. Never edit an existing section, snippet, asset, template, theme setting, or a metafield that already has a value. (Tom, 9 Dec: "I dont wanna change anything! Just add".) The spec's "existing data issues" (EU £ snippet, US Flint Gray hex, ugc_1, hero 2 title) are out of scope.
- **Never touch the live theme** "WaveSpas/main" (`gid://shopify/OnlineStoreTheme/195551625603`) and never push to `main`. Work on a duplicate named `WaveSpas/main + spa v2 (9 Dec 2026)`. Push with `shopify theme push --store wavespas.myshopify.com --theme <PREVIEW_ID> --nodelete --only <files>`.
- **Don't reassign Garda's template.** `garda-hot-tub` keeps `templateSuffix: product-flow`. Preview with `/products/garda-hot-tub?view=product-flow-v2&preview_theme_id=<PREVIEW_ID>`.
- Round 1 data: **UK Garda only** (`garda-hot-tub`).
- New names: metaobject type `product_hotspot`; product metafields `hotspots.list`, `hotspots.image`, `hotspots.crop_top_percent`, `hotspots.crop_bottom_percent`; sections `wave-fy27-spa-tour`, `wave-fy27-app`; assets `wave-fy27-spa-tour.{css,js}`, `wave-fy27-app.{css,js}`.
- Schema limits: setting `info` ≤ 500 chars, option `label` ≤ 50 chars. No filters inside `render` arguments (assign first).
- Section style: `<wf-section class="wf">` + `wf__inner`, `wf-head` / `wf-h2` / `wf-lede` classes from `wave-fy27.css`; `enabled_on: { templates: ["product"] }`; a `nav_label` setting for scroll spy.
- Live water: render the existing `{% render 'wave-water-fx', product: product, media: media, water_fx: 'on' %}` overlay over the tour photo. Don't modify the snippet or `assets/wave-water-fx.js`.
- `shopify theme check` must report 0 offences on new files before each push.

## Review Focus

1. **Product with no `hotspots.list`** (e.g. Como on this template): the Spa tour section outputs nothing, with no empty heading. Test in Task 4.
2. **EnergySave variant selected in the buy box:** the tour still shows the Standard packshot for that colour (water stays on), and the EnergySave card shows the bundle in that colour. Test in Task 4.
3. **Buy-box colour change while the tour is off-screen** (`variant:change`): the tour photo and swatch state are already correct when scrolled to. Test in Task 4.
4. **Phone width (< 990px):** the cards become a swipeable row numbered 1–8 with no lines drawn, and the dots show numbers. Test in Task 4.
5. **Variant with no `specs.water_litres`:** the Ready by maths falls back to parsing the litres from `custom.tech_specs` (as running cost does) and never shows "NaN" or £0.00. If neither exists, the savings block hides. Test in Task 5.

---

### Task 1: Metafield + metaobject definitions

**Files:** none in the repo (Admin API only). Record the created IDs in `docs/superpowers/plans/2026-12-09-spa-v2-ids.md` (new).

**Interfaces:**
- Produces: metaobject type `product_hotspot` with fields `title` (single_line_text_field, required), `description` (multi_line_text_field, required), `icon` (file_reference, image, required), `image` (file_reference, image: large card picture), `thumbnail` (file_reference, image: small square picture in the card row; if blank, the theme crops `image` square), `x_percent` (number_decimal, min 0 max 100, required), `y_percent` (number_decimal, min 0 max 100, required), `side` (single_line_text_field, choices `left`,`right`, required), `image_from_option` (single_line_text_field). Display name field `title`. `access.storefront: PUBLIC_READ`.
- Produces: product metafield definitions `hotspots.list` (list.metaobject_reference → product_hotspot), `hotspots.image` (file_reference, image), `hotspots.crop_top_percent` (number_decimal), `hotspots.crop_bottom_percent` (number_decimal), each with storefront `PUBLIC_READ`.

- [ ] **Step 1: Confirm none exist.** Query `metaobjectDefinitionByType(type:"product_hotspot")` and `metafieldDefinitions(ownerType:PRODUCT, namespace:"hotspots")`. Expected: null / empty. If anything exists, stop and report.
- [ ] **Step 2: Create** with `metaobjectDefinitionCreate`, then four `metafieldDefinitionCreate` calls (the list one with validation `metaobject_definition_id` = the new definition id). Load the Shopify admin-graphql skill and check the schema before the mutations.
- [ ] **Step 3: Verify.** Re-run the Step 1 queries. Expected: 9 fields on the type, 4 product definitions, storefront access PUBLIC_READ on all.
- [ ] **Step 4: Commit** the ids file: `git commit -m "Spa v2: metafield + metaobject definitions created (ids)"`.

### Task 2: Preview theme + template copy

**Files:**
- Create: `templates/product.product-flow-v2.json`

**Interfaces:**
- Produces: `PREVIEW_ID` (recorded in the ids file); template sections in V2 order: `main-product`, `17840224521f0f53e5`, `help-drawer`, `scroll_spy_aPhVjp`, `image_with_text_overlay_CLQmcN`, `collage`, `spa_tour` (added in Task 4), `product-details`, `wave_fy27_running_cost_AG9ek3`, `app` (added in Task 5), `compatible_accessories` (disabled), `wave_fy27_tiers_GqR9DN`, `wave_fy27_questions_zCr8mk`, `rich_text_XazzCf`, `custom_liquid_YwqJMM`, `174653922467a5c413`, `product-recommendations`, `custom_liquid_39pV3N`. Sections that are disabled in `product-flow-new` are left out.

- [ ] **Step 1: Duplicate the live theme** with `themeDuplicate` → name `WaveSpas/main + spa v2 (9 Dec 2026)`. Verify the new theme role is `UNPUBLISHED`.
- [ ] **Step 2: Create the template** by copying `templates/product.product-flow-new.json` (drop the auto-generated comment header, drop disabled sections, apply the order above, set `compatible_accessories` `"disabled": true`). `product-flow-new.json` itself must be byte-identical afterwards (`git diff --stat` shows only the new file).
- [ ] **Step 3: Theme check.** Run `shopify theme check --path . 2>&1 | grep -A3 product-flow-v2`. Expected: no offences.
- [ ] **Step 4: Push and render.** Push `--only templates/product.product-flow-v2.json`. Open the preview URL (Global Constraints) with local Playwright. Expected: HTTP 200; buy box, overlay, collage, product details, tiers and questions present. Running cost will still be absent (no `specs.kwh_per_day`: Task 3).
- [ ] **Step 5: Commit** `git commit -m "Spa v2: product-flow-v2 template (copy of product-flow-new, V2 order)"`.

### Task 3: Media upload + Garda UK data

**Files:** Modify `docs/superpowers/plans/2026-12-09-spa-v2-ids.md` (file GIDs and entry handles).

**Interfaces:**
- Consumes: Task 1 definitions.
- Produces: 8 `product_hotspot` entries with handles `garda-vertaair`, `garda-waveflow`, `garda-foam-walls`, `garda-aquabubble`, `garda-smartspa-wifi`, `garda-powercore`, `garda-seat-pads`, `garda-energysave`; `hotspots.list` on `garda-hot-tub` in that order; Files GIDs for the app media used in Task 5.

- [ ] **Step 1: Pull assets from the mockup artifact** (`a06ee77d-ab3d-4f56-aa3c-6d381f958b78`) into the scratchpad with `read_file paths`: `vertaair.jpg`, `layers-clean.jpg`, `heat.jpg`, `dev/scr-00-control.png`, `th/verta.jpg`, `th/heat.jpg`, `th/wifi.jpg`, `th/foam-sq.jpg`, `icons/ws-vertaair.svg`, `icons/ws-filtration.svg`, `icons/ws-foam-wall.svg`, `icons/ws-bubble-jets.svg`, `icons/ws-wifi.svg`, `icons/ws-heater.svg`, `icons/ws-seats.svg`, `icons/ws-heat-retention.svg`, `dev/v-control.mp4`+`.jpg`, `dev/v-home.mp4`+`.jpg`, `dev/v-ipad.mp4`+`.jpg`, `dev/v-watch.mp4`+`.jpg`, `dev/bz-iphone.png`, `dev/bz-ipad.png`, `dev/bz-watch.png`, `dev/iphone-readyby-chart.png`. Rename on upload with a `spa-v2-` prefix (e.g. `spa-v2-icon-vertaair.svg`) so they never overwrite an existing file.
- [ ] **Step 2: Confirm no name clash.** Query `files(query:"filename:spa-v2-*")`. Expected: empty. Then upload with the connector's `upload_file`, and re-query to verify all are READY.
- [ ] **Step 3: Create the 8 entries** with `metaobjectCreate` using the spec §6.4 table verbatim (title, description, x, y, side). Card pictures: #1 VertaAir photo, #3 foam layers, #5 app control screen, #6 heater photo; thumbnails #1 `th/verta.jpg`, #3 `th/foam-sq.jpg`, #5 `th/wifi.jpg`, #6 `th/heat.jpg`; #2/#4/#7 no pictures (zoom crop of the spa photo); #8 `image_from_option` = `Edition: EnergySave Bundle`. Icons in table order: vertaair, filtration, foam-wall, bubble-jets, wifi, heater, seats, heat-retention.
- [ ] **Step 4: Fill empty fields only.** Before writing, read each target and abort the write for any field that already has a value. Then `metafieldsSet`:
  - `garda-hot-tub`: `hotspots.list` = the 8 GIDs in order; `specs.kwh_per_day` = `8`.
  - Its 16 variants: `specs.water_litres` = `825` where Size starts "4 Person", `1100` where it starts "6 Person"; `specs.heat_rate_c_per_hour` = `1.5`.
  - `hotspots.image`, `hotspots.crop_*`: leave blank (packshot default, section defaults).
- [ ] **Step 5: Verify** with one query: the product's `hotspots.list` resolves to 8 entries with titles in order, `specs.kwh_per_day` = 8.0, and every variant has litres and heat rate. Then load the live Garda page through the Shopify connector's theme tools (or `shopify theme pull` of the live template) to confirm the live template is unchanged and doesn't render any `specs` section.
- [ ] **Step 6: Commit** the ids file update.

### Task 4: Spa tour section

**Files:**
- Create: `sections/wave-fy27-spa-tour.liquid`, `assets/wave-fy27-spa-tour.css`, `assets/wave-fy27-spa-tour.js`
- Modify: `templates/product.product-flow-v2.json` (new file from Task 2: add `spa_tour` section + a scroll-spy `nav_item` targeting it)

**Interfaces:**
- Consumes: `product.metafields.hotspots.list.value`, `hotspots.image`, `hotspots.crop_top_percent`, `hotspots.crop_bottom_percent`; product options/variants; `variant:change` events (detail carries the variant, as fired by `assets/wave-picker-v3.js:434`).
- Produces: custom element `<wf-spa-tour>` with `data-photo-map` JSON: `{ "<colour value>": { "src": url, "alt": text } }` built from photo variants (spec §6.3 rule 2), and per-card `data-option-map` for `image_from_option`.

- [ ] **Step 1: Write the render checks** in `scratchpad/spa-v2-checks.mjs` (Playwright, not committed), against the preview URL at 1440 and 390 widths:
  - `tour renders 8 cards and 8 dots` (desktop): `.wf-tour__card` count 8, `.wf-tour__dot` count 8, the first card has class `is-on`.
  - `lines drawn on desktop only`: `svg.wf-tour__lines path` count 8 at 1440, 0 at 390.
  - `swatch swaps photo`: click swatch "Pebble White" → tour `img` src contains `pebble-white-wave-spas-uk-9080704`; the buy box's selected colour is Pebble White.
  - `buy-box EnergySave keeps Standard photo`: select Edition "EnergySave Bundle" in the buy box → tour img src still matches the Standard packshot for the colour; the EnergySave card image contains the colour's bundle photo id (e.g. `649024` for Charcoal Black).
  - `phone rail numbered`: at 390, `.wf-tour__rail li` count 8, the dots show the text 1–8.
  - `empty list hides section`: `/products/como-hot-tub?view=product-flow-v2&preview_theme_id=…` has no `wf-spa-tour` element.
  - `edit mode`: `&hotspots=edit`, clicking the photo shows an `x%, y%` readout; without the param, no readout exists.
- [ ] **Step 2: Run them.** Expected: FAIL (section doesn't exist).
- [ ] **Step 3: Build the section.** Port the markup, CSS and behaviour from mockup `alt/f.html` (+ `alt/shared.css`, `shared.js` `stage()`), replacing hard-coded data with the metafields. Settings: `nav_label` (default "Features"), `heading` (default "Every detail, designed in."), `lede` (default "Pick a point on the spa to see what is built in."), `fixed_options` (text, default `Edition`, label "Options that don't change the photo"), `crop_top` (range 0–40, default 24), `aspect` (text, default `100/52`), `start_idle` (checkbox, default off), `dot_style` (select `default`/`orange`). If `hotspots.list` is blank, output nothing. Desktop breakpoint 990px. The card zoom fallback uses the mockup's `zoomStyle` maths (scale 3.2). The edit mode is only active with `request.design_mode` or `?hotspots=edit`.
- [ ] **Step 4: Add it to the template** after `collage`, plus a scroll-spy `nav_item` with `target_id: "spa_tour"`. Theme check: 0 offences on the three new files. Push `--only` the four files.
- [ ] **Step 5: Run the checks.** Expected: all 7 PASS. Take desktop and phone screenshots into the scratchpad and compare them by eye with mockup tab V2.
- [ ] **Step 6: Commit** `git commit -m "Spa v2: Spa tour section (hotspots metafields, colour sync, live water)"`.

### Task 5: App + Ready by section

**Files:**
- Create: `sections/wave-fy27-app.liquid`, `assets/wave-fy27-app.css`, `assets/wave-fy27-app.js`
- Modify: `templates/product.product-flow-v2.json` (add `app` after the running cost + a scroll-spy `nav_item`)

**Interfaces:**
- Consumes: Task 3 Files GIDs (set as section setting defaults in the template JSON, not schema defaults); variant `specs.water_litres`, `specs.heat_rate_c_per_hour`; `custom.tech_specs` (litres fallback, same parsing as `wave-fy27-running-cost.liquid:76-106`); `cart.currency.iso_code`.
- Produces: `<wf-app>` element; `data-litres` JSON per variant id, updated on `variant:change`.

- [ ] **Step 1: Write the render checks** (same script):
  - `app panel renders`: heading "Your spa, in an app.", 8 feature rows, App Store + Google Play badges, 1 iPhone video with poster.
  - `ready by UK maths, 4 Person`: at 28p standard, 8p cheap rate, 23:30–04:30 window, 825 L: warm-up kWh = 825×4.186×30/3600 = 28.8; standard cost shown "£8.06"; the percentage shown is an integer between 1 and 99; the 6 day chips run 10° → 40°.
  - `size change updates`: select "6 Person" → litres 1100 → standard cost "£10.74".
  - `missing litres falls back`: with `specs.water_litres` absent on a variant (test on `tahoe-hot-tub?view=…`), the figures come from tech specs, and no text "NaN" or "£0.00" appears anywhere in the section.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Build the section.** Port `.f-app` and `.f-rb` from mockup `alt/f.html` plus the device scene (`app-kit.css/js`, only the parts used). Settings: `nav_label` ("App"), `heading`, `body`, `feature` blocks (title + text, 8 defaults from the mockup), video/image pickers for each device, `rb_heading` ("Tell it when. It heats for less."), `rb_body`, `rb_image`, `rate_gbp` 28, `offpeak_gbp` 8, `offpeak_window` ("23:30–04:30"), `rate_usd` 17, `offpeak_usd` (blank: the savings block hides for USD when blank), `rate_eur` 30, `offpeak_eur` (blank, same rule), `fine_print` with `[rate]`, `[offpeak]`, `[litres]`. Videos load only when on screen (`IntersectionObserver`, `preload="none"`).
- [ ] **Step 4: Add it to the template**, set the media settings to the Task 3 files, theme check (0 offences), and push `--only` the four files.
- [ ] **Step 5: Run the checks.** Expected: all PASS. Re-run the Task 4 checks (no regressions). Take screenshots.
- [ ] **Step 6: Commit** `git commit -m "Spa v2: App + Ready by section (specs-driven warm-up maths)"`.

### Task 5b: Page stylesheet, Product details v2, Running cost v2, Reviews media (spec §12)

**Files:**
- Create: `assets/wave-pdp-v2.css`, `snippets/wave-pdp-v2-styles.liquid` (outputs the stylesheet tag; rendered by a `custom-liquid` section added to the v2 template), `sections/product-details-v2.liquid` (copy of `product-details.liquid` + packing-list card), `sections/wave-fy27-running-cost-v2.liquid` (copy of `wave-fy27-running-cost.liquid` + rc2 layout + EnergySave card), `sections/wave-fy27-reviews-media.liquid`, `assets/wave-fy27-reviews-media.{css,js}`
- Modify: `templates/product.product-flow-v2.json` only (swap in the v2 sections, add reviews media above the Reviews.io app section)

**Interfaces:**
- Consumes: `custom.in_the_box`, `custom.product_image_2`, `custom.ugc_1–5`, `specs.*`; the EnergySave Bundle variant matched on Colour + Size exactly as `sections/main-cart.liquid:1824-1860`; `variant:change`.
- Produces: `<wf-reviews-media data-store="wave-spas" data-skus="…">`; running-cost-v2 settings mirroring the cart's `energysave_*` ids.

- [ ] **Step 1: Render checks** (same script): `in-the-box card` (5 rows with labels from `in_the_box`, photo src = product_image_2's file); `energysave card follows variant` (select Pebble White + 6 Person → card image = that bundle variant's photo, price = bundle − standard); `energysave button` (click → buy box shows Edition "EnergySave Bundle"); `reviews media` (rating + ≥1 photo after scroll; colour filter narrows the grid; a photo click opens the dialog with review text; the Reviews.io widget is still present below); `page rhythm` (computed background of product details = rgb(250,250,250)); `original sections untouched` (`git diff main -- sections/product-details.liquid sections/wave-fy27-running-cost.liquid sections/main-cart.liquid` empty).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Build**, porting the mockup CSS from PDP2's override blocks (`.mk-box`, `.rc2`, `.mk-rv/.mk-ph/.mk-soc/.mk-lb`, section rhythm) into the new files. Reviews API failure or zero photos → section A hides; B is unaffected. For Reviews.io widget CSS, inspect the real widget markup on the preview theme first; selectors only inside `wave-pdp-v2.css`.
- [ ] **Step 4: Theme check** (0 offences) and push `--only` the new files + template.
- [ ] **Step 5: Run checks** → PASS. Screenshots vs the mockup's V2 + Reviews · Hybrid tabs.
- [ ] **Step 6: Commit** `git commit -m "Spa v2: page styles, product details v2, running cost v2, reviews media"`.

### Task 6: Hand-over

**Files:** none new.

- [ ] **Step 1: Full check.** Run `shopify theme check` (0 offences on new files), the whole Playwright script (all PASS), and `git diff main --stat` (only new files, plus the spec, plan and ids docs).
- [ ] **Step 2: Live untouched.** `shopify theme pull --theme 195551625603 --only templates/product.product-flow.json` and diff it against `main`: no changes. `garda-hot-tub` `templateSuffix` is still `product-flow`.
- [ ] **Step 3: Push the branch and open a PR** (don't merge). Give Tom the preview URL and the theme editor link `/themes/<PREVIEW_ID>/editor?previewPath=%2Fproducts%2Fgarda-hot-tub%3Fview%3Dproduct-flow-v2`.
