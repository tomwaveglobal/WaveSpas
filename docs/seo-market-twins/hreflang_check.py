#!/usr/bin/env python3
"""Hreflang parity + integrity check against a preview theme.

For every URL in both markets' sitemaps (products, collections, pages, blogs,
plus a sample of articles):
  - parity: theme-built tags (between <!-- market-hreflang --> markers) vs the
    automatic Shopify tags on the same page. Non-product pages must match, apart
    from the en-GB tag the theme adds on purpose.
  - integrity: every theme alternate URL returns 200 with no redirect, and
    lists the page back (reciprocity).

usage: hreflang_check.py <theme_id> [--limit-articles N]
Writes report.json and prints a summary. Polite: ~1 request/second, retries 429.
"""
import json, re, sys, time, urllib.request, urllib.error, http.cookiejar, collections

THEME = sys.argv[1]
ART_LIMIT = int(sys.argv[sys.argv.index('--limit-articles') + 1]) if '--limit-articles' in sys.argv else 15
BASE = 'https://wavespas.com'
UA = 'Mozilla/5.0 (Macintosh) hreflang-check'

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


plain = urllib.request.build_opener(NoRedirect)


def get(url, preview=True, tries=6):
    if preview:
        url += ('&' if '?' in url else '?') + 'preview_theme_id=' + THEME
    for i in range(tries):
        try:
            r = opener.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30)
            return r.status, r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(60 * (i + 1)); continue
            return e.code, ''
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(60 * (i + 1)); continue
        finally:
            time.sleep(4)
    return 429, ''


def status_no_redirect(url, tries=6):
    for i in range(tries):
        try:
            r = plain.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30)
            return r.status, ''
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(60 * (i + 1)); continue
            return e.code, e.headers.get('Location', '')
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(60 * (i + 1)); continue
        finally:
            time.sleep(4)
    return 429, ''


TAG = re.compile(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"')


def split_tags(html):
    m = re.search(r'<!-- market-hreflang -->(.*?)<!-- /market-hreflang -->', html, re.S)
    theme = dict(TAG.findall(m.group(1))) if m else {}
    rest = html.replace(m.group(0), '') if m else html
    auto = dict(TAG.findall(rest))
    can = re.search(r'<link rel="canonical" href="([^"]+)"', html)
    return theme, auto, can.group(1) if can else None


def sitemap_urls():
    _, idx = get(BASE + '/sitemap.xml', preview=False)
    urls = []
    for sm in re.findall(r'<loc>([^<]+)</loc>', idx):
        sm = sm.replace('&amp;', '&')
        kind = re.search(r'sitemap_([a-z]+)_', sm)
        if not kind or kind.group(1) not in ('products', 'collections', 'pages', 'blogs', 'articles'):
            continue
        _, body = get(sm, preview=False)
        locs = [u for u in re.findall(r'<loc>([^<]+)</loc>', body) if '/products/' in u or '/collections/' in u or '/pages/' in u or '/blogs/' in u]
        if kind.group(1) != 'products':
            locs = locs[:ART_LIMIT]
        urls += [(kind.group(1), u.replace('&amp;', '&')) for u in locs]
    return list(dict.fromkeys(urls))


def main():
    urls = sitemap_urls()
    print(f'{len(urls)} sitemap URLs', flush=True)
    import os
    pages = json.load(open('pages_cache.json')) if os.path.exists('pages_cache.json') else {}
    for n, (kind, u) in enumerate(urls):
        if u in pages and pages[u]['status'] == 200:
            continue
        st, html = get(u)
        theme, auto, can = split_tags(html)
        pages[u] = dict(kind=kind, status=st, theme=theme, auto=auto, canonical=can)
        if n % 20 == 0:
            json.dump(pages, open('pages_cache.json', 'w')); print(f'{n}/{len(urls)}', flush=True)
    json.dump(pages, open('pages_cache.json', 'w'))
    problems = collections.defaultdict(list)
    alt_status = {}
    for u, p in pages.items():
        if p['status'] != 200:
            problems['page not 200'].append((u, p['status'])); continue
        if p['kind'] != 'products':
            expected = dict(p['auto'])
            if 'en' in expected:
                expected['en-GB'] = expected['en']
            if p['canonical'] != u and p['theme']:
                problems['tags on a page that canonicalises elsewhere'].append(u)
            elif p['canonical'] == u and p['theme'] != expected:
                problems['non-product parity differs'].append((u, p['auto'], p['theme']))
        for lang, alt in p['theme'].items():
            if alt not in alt_status:
                alt_status[alt] = status_no_redirect(alt)
            if alt_status[alt][0] != 200:
                problems['alternate not 200 / redirects'].append((u, lang, alt, alt_status[alt]))
            if alt != u and alt in pages and pages[alt]['theme'] and u not in pages[alt]['theme'].values():
                problems['not reciprocal'].append((u, alt))
    summary = dict(
        urls=len(pages),
        products_with_theme_tags=sum(1 for p in pages.values() if p['kind'] == 'products' and p['theme']),
        non_product_with_theme_tags=sum(1 for p in pages.values() if p['kind'] != 'products' and p['theme']),
        problems={k: len(v) for k, v in problems.items()},
    )
    json.dump(dict(summary=summary, problems=problems, pages=pages), open('report.json', 'w'), indent=1)
    print(json.dumps(summary, indent=1))
    for k, v in problems.items():
        print('--', k)
        for row in v[:8]:
            print('   ', row)


main()
