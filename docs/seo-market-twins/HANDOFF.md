# UK/US product twins: hreflang + redirects (handoff, 9 Dec 2026)

Started in a wave-crm session by mistake; continue it from the WaveSpas project.
Everything below was measured on 9 Dec 2026 unless it says otherwise.

## Where things are
- Branch: `seo/market-twin-hreflang` (worktree `~/Developer/GitHub/WaveSpas-hreflang`), based on `main` `c464a2a`.
  - https://github.com/tomwaveglobal/WaveSpas/tree/seo/market-twin-hreflang
- Test theme: **WaveSpas/Development** (#195552018819), GitHub-connected to branch `Development`.
  Tom asked for it to be brought up to date with main: `Development` was reset to `main` + this branch
  (`903f16d`). Kate's previous Development work is kept on `Development-backup-2026-12-09`.
  - Preview: https://wavespas.com/?preview_theme_id=195552018819
- Live theme: **WaveSpas/main** (#195551625603), GitHub-connected to `main`. **Merging to main = live.**
- Nothing on live has been changed: no metafield, no redirect, no Shopify setting.

## The problem (measured)
- UK and US are separate products: `atlantic-hot-tub` (UK) / `atlantic-hot-tub-etl` (US), each live in one market.
- Shopify's automatic hreflang assumes one handle in every market:
  - UK product pages: no alternates.
  - US product pages: x-default/en → `/products/<h>-etl`, which isn't a UK page (301 → collection or `/`).
  - Collections, pages, blogs, the homepage: correct (shared handles).
- `/en-us/products/<uk-handle>` → 301 to `/` (UK root). No URL redirect row exists; a made-up handle 404s, so this is
  Shopify's own handling of a product that isn't in the market.
- `/products/<h>-etl` at the root → admin URL redirect "consolation" rows (collection, `/`, or an absolute
  https://wavespas.com/... URL that drops US visitors onto the UK site).
- URL redirect behaviour: a row only fires where the product is NOT live in that market; a **relative** target keeps the
  `/en-us` prefix, an **absolute** one does not.
- Cookies and user agent change nothing from a UK IP. US IP: homepage 200 (no geo-redirect, check-host.net LA/Dallas/Atlanta);
  product pages not measured (check-host rate-limited). Still open: GSC "Test live URL", or a US VPN in a real browser.
- Canonicals are already self-referencing on both versions. Exception (deliberate): US blog copies → UK article.
- Only UK and USA markets are active; all 28 EU markets are DRAFT, so the 7 `-ce` products are live nowhere.

## How products are linked
Text metafields `custom.uk_override_url` / `us_override_url` / `eu_override_url` (`products/<handle>`), read by the
country selector (`snippets/localization-market-url.liquid`) and now by hreflang. Convention: a product sold in both markets
carries its own handle in both; one market only = blank; a value pointing at a collection = "no twin".

## What the branch does
- `snippets/market-hreflang.liquid`: hreflang built from `localization` at render time; product twins from the override
  fields; non-product pages give the same output Shopify did, plus en-GB; nothing output when only the page itself remains,
  or when the canonical points elsewhere.
- `snippets/localization-market-url.liquid`: optional `path` param (one set of URL rules for the selector and for hreflang).
- `layout/theme.liquid`: renders it after the canonical, behind Theme settings > SEO > **Market hreflang** (default on).

## Check results on the Development preview (258 URLs)
- Non-product pages: 78/78 identical to Shopify's tags, plus en-GB. All 116 alternate URLs return 200 with no redirect, and
  every pair points back.
- 71 product pages have no theme tags until the fields are filled: 38 are shared-product pages (needs the fields, or this
  goes backwards), 31 are US `-etl` pages (Shopify's tags there were wrong), and 2 are US-only (correctly none).
- Rerun: `python3 docs/seo-market-twins/hreflang_check.py 195552018819 --limit-articles 12` (writes report.json).
  wavespas.com 429s this Mac after about 100 fast requests; the script spaces requests 4 s apart.

## Done 9 Dec 2026 (afternoon, WaveSpas session)
- Tom approved items 1 and 2 (confident matches only). 149 override values written with `metafieldsSet`
  (`compareDigest: null`, so create-only): the 73 in `metafields-proposed.csv` + 19 `match` rows of
  `hand-pairs-proposed.csv` x 4. Every target field was empty beforehand; no userErrors; read back per owner.
  NOT written: the `match-after-fix` alkalinity pair, the 6 `tom-to-decide` rows, the `skip` row.
- These fields are also read by the live country selector, so UK<->US switching on those products now lands on
  the twin (live since the write). Hreflang itself is still preview-only.
- Check rerun on the Development preview: 100/180 product pages carry theme tags, 78/78 non-product pages
  identical. 26 UK pages looked tagless because the script reused a stale `pages_cache.json`; refetched with a
  cache-buster, all 26 correct and reciprocal. Delete `pages_cache.json` before any rerun.
- Redirects written (Tom approved): all 47 updates done (`-etl` at the root -> UK twin; old targets are the
  `current target` column of `redirects-proposed.csv`). Of the 26 creates only `/products/aromatherapy-scent-crystals`
  worked: Shopify rejects the other 25 with "Target can't redirect to another redirect", because each target
  (`/products/<h>-etl`) is itself the path of one of the 47 rows, whatever the market. Those 25 `/en-us/products/<uk>`
  URLs keep Shopify's own 301 to the UK homepage; only fixable by giving up the matching `-etl` row.
- Tom switched off Automatic hreflang tags; branch merged to `main` the same minute.
- Only problems left: 2 "not reciprocal", the root copies of `aromatherapy-scent-crystals-etl` and
  `chlorine-granules-1kg-etl` (item 4 below, catalog fix).

## Waiting on Tom
1. ~~Approve `metafields-proposed.csv`~~ done.
2. `hand-pairs-proposed.csv`: ~~19 confident matches~~ done; alkalinity pair after its catalog fix; 6 for Tom to decide; 1 to skip.
3. Approve `redirects-proposed.csv`: 47 updates (`-etl` rows → UK twin) and 26 creates (UK handle → `-etl`), all relative.
4. Admin fixes (Tom): take `chlorine-granules-1kg-etl` and `aromatherapy-scent-crystals-etl` out of the UK catalogs
   (both are live at the root next to the UK version); `alkalinity-increaser-1kg-50-water-test-strips-etl` is in the UK
   catalog and not the US one.
5. Later: the agency's `seo-audit.csv` (not found anywhere yet).

## Go-live order
1. Write the fields (Shopify claude.ai connector, `graphql_mutation`); rerun the check on the preview until the 71 pages are covered.
2. Write the redirects.
3. Merge the branch to `main`, AND in the same minute switch off Online Store > Preferences > **Automatic hreflang tags**.
4. Rerun the check against live; test the URL checklist; request indexing in GSC.
Rollback: untick the theme setting, and turn the automatic tags back on.

## Tools that worked
- The claude.ai Shopify connector reads markets, catalogs, `publishedOnPublication` and `urlRedirects`; the CLI token
  (`shopify store execute`) is refused all four.
- A product is live in a market when `onlineStoreUrl` is set AND it is published on that market's catalog publication
  (UK 82863489097 / 352735625603, US 314348110211 / 352735658371).
