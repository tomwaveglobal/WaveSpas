# Live water effects on product photos

The product page hero photos can show the same live water as the Wave Spas app: bubbles and foam, a moving surface and rising steam, drawn on a transparent `<canvas>` over the existing photo. The photo itself (SEO, alt text, loading, zoom, gallery) is untouched. Spas only: inflatable, foam, drop-stitch, frame and modular. Saunas, spares and accessories never get it.

## Testing on one product

Leave the template's "Live water on product photos" setting on *Per product*, then switch on the product's "Live water effects" metafield for just that one product. Nothing else changes. Or try anything on an unpublished copy of the theme: shoppers never see it.

## Product cards and the mega menu

Each section that shows product cards has its own **Live water on product cards** setting (Live water, at the bottom of the section's settings): collection page, search, featured collection, featured collections, product recommendations, recently viewed, shop the look, bought together, compatible accessories. The header has **Live water on mega menu product cards**. Each offers *Use theme setting* (default), *On for every spa*, *Per product* (the same metafield) or *Off*.

*Use theme setting* follows Theme settings → **Live water effects**: *Product cards* and *Mega menu product cards*, each Off (default), Per product or On for every spa, plus a bubble style and a steam amount for cards.

On a card with swipeable photos the water is drawn inside each photo's slide, so it swipes away with its photo and the next spa photo brings its own (photos that are not mapped, like lifestyle shots, stay plain). Only one card has water at a time: with a mouse, the card under the pointer (no card otherwise); on phones and tablets, the card nearest the middle of the screen, picked again each time scrolling stops. The water holds still while the page scrolls, fades out when its card loses the focus, and a card only holds canvas memory while it has the water.

## Loading

`layout/theme.liquid` holds a small inline loader that downloads `wave-water-fx.js` once, and only when a `<wave-water-fx>` overlay is on the page, including overlays the theme inserts later (the mega menu, recommendations). With everything off there are no overlays and nothing is downloaded.

## Switching it on (product pages)

Two switches, checked in this order:

1. **Per template** (Online Store → Themes → Customize → a product page template → the Product section → "Live water on product photos"):
   - *Per product: follow the product's metafield* (default)
   - *On for every spa on this template*
   - *Off on this template*
2. **Per product** (used when the template says "Per product"): the Boolean product metafield `wave_fx.enabled` ("Live water effects"), switched on under the product in the admin. Default off.

The metafield definition has to exist once: Settings → Custom data → Products → Add definition, name "Live water effects", namespace and key `wave_fx.enabled`, type True or false. Until it exists, only the template switch works.

With both off, the page is byte-for-byte what it was: no script, no markup.

### Dials (same place in the Product section)

| Setting | What it does | Default |
| --- | --- | --- |
| Live water: bubble style | Foam and shimmer (the app's approved look), Real bubbles (clear domes welling up and popping), Fine fizz (many small bubbles), Rolling boil (big, bold bubbles) | Foam and shimmer |
| Live water: bubble amount | 0–300 %: how much foam and boiling. 0 % is a still surface with steam only | 100 % |
| Live water: bubble speed | 50–200 %: how fast the water churns and the steam rises | 100 % |
| Live water: steam amount | 0–300 %: how much steam. 0 % switches steam off | 100 % |

They are per template, like the on/off switch. The snippet passes them to the overlay as `data-wave-style`, `data-wave-bubbles`, `data-wave-speed` and `data-wave-steam`; the engine options behind them (`bubbleRate`, `steamRate`, `boilRate`, `frothRate`, `boilSize`, `foamSize`) default to the app's look, so the app is unchanged.

## What decides whether a photo animates

The script carries one water outline per photo, keyed by the photo's **Shopify file name**. An outline is the traced inner water line of the shell (a polygon in fractions of the square photo) plus a four-corner quad that gives the water's perspective; the effect is clipped to the traced line and fades out over the last 2 % before it, so no edge shows, e.g. `Garda_Lush_2027_Charcoal.jpg`. A photo whose file name is not in that list shows no effect, so lifestyle shots stay plain. Shopify's size suffixes (`_800x`, `?width=800`) are ignored when matching.

Photos mapped today: 56 website photos, covering the hero photo of every colour of every inflatable, foam, drop-stitch and frame spa on the site, including the Adriatic, Adriatic Lush and Adriatic Luxe. EnergySave bundle shots and lifestyle photos are deliberately left plain.

## When a spa photo is added or re-shot

The match is on the file name, so:

- **A new photo** (new file name) shows no effect until it is mapped. Nothing breaks.
- **A photo replaced with the same file name** keeps its old outline. If the tub moved in the new shot, the water will be in the wrong place: re-map it.
- **A photo re-uploaded under a new name** (Shopify adds a suffix to duplicates) is treated as a new photo.

What counts as the water: everything where the water meets the shell or rim (the visible water surface), not the inner walls above it. Every bubble and foam fleck fades out over the last stretch before that line, so a slightly-off outline never shows as an edge. A raised lid can be marked (`steamOccluders`) so steam rises behind it.

To map a photo (a few minutes, in the app repo):

0. **A new colour of an existing spa** (same render, different finish) needs no tracing: put its CDN key (`1/0058/2284/0889/files/Name.jpg`) in a JSON list and run `python3 -E -P dev/tools/photo-water-match.py --keys KEYS.json --out DIR`. It compares the tub's silhouette with every mapped photo and copies the outline when they match (IoU ≥ 0.95), and draws a review sheet (`match-sheet.png`) to check by eye. Then skip to step 3.

1. Add the photo's CDN key to `app/src/features/spa/photoFrames.json` if it is not there, then run `python3 -E -P dev/tools/photo-water.py --photos DIR --out DIR` (needs Pillow). It fetches the photo at 800 px, finds the water automatically, traces its outline and writes an overlay image per photo to check by eye (traced line in blue, quad in red).
2. If the automatic outline is off, add a manual override in that tool: a traced `poly` or an `inscribe` polygon for octagons, the four-corner `quad` (back-left, back-right, front-right, front-left), `ellipse` for round tubs, occluders for headrests. Photos that share a render share an entry. Re-run.
3. Rebuild and copy the script into this theme: `web/build.sh ../WaveSpas/assets/wave-water-fx.js` (type-checks, bundles, prints the gzipped size), then push the theme.

Tip: with `window.__wfxDebug = true` in the browser console before the page loads, the script logs any error it would otherwise swallow, and `window.__wfxStats` holds per-frame timings.

## Files

| File | Role |
| --- | --- |
| `assets/wave-water-fx.js` | Built bundle: engine + outlines + canvas renderer (about 9 KB gzipped). Built in the app repo by `web/build.sh`; never edited here. |
| `snippets/wave-water-fx.liquid` | Decides on/off (spa type, template setting, metafield); outputs the deferred script once per gallery and a `<wave-water-fx data-wave-water="file.jpg">` overlay per image. |
| `snippets/product-media.liquid`, `snippets/product-media-gallery.liquid` | Render the overlay next to each gallery image and the sticky preview; pass the template setting through. |
| `sections/main-product.liquid` | The "Live water on product photos" setting. |

Source of truth for the look: `app/src/lib/spa/effectsEngine.ts` (particles, maths, alpha curves) and `app/src/features/spa/photoWater.json` (outlines) in the app repo. The website renderer is `web/wave-water-fx.ts` there. A look change is made once in the engine and rebuilt for both.

## Behaviour

- Starts only after the image has loaded and is at least 30 % on screen; never blocks first paint or LCP. Builds up over about a second.
- Pauses when the image leaves the screen or the tab is hidden; hidden while the hover zoom or lightbox is open; resumes where it left off.
- `prefers-reduced-motion: reduce`: nothing is drawn.
- 30 fps on phones (fewer foam specks there too), display rate on desktop; the canvas is sized to the displayed photo × devicePixelRatio (max 2) and re-measured on resize.
- Any error stops the effect silently and leaves the photo.
