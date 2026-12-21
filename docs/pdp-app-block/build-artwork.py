"""Website PDP app artwork: iPad + iPhone + Apple Watch in Apple's official bezels, real app screenshots.

Usage: python3 build.py <bezels dir> <out dir>
Bezels (developer.apple.com/design/resources): ipad-black-port.png (iPad Pro M5 13" Space Black portrait),
iphone-silver.png (iPhone 17 Pro Max Silver portrait), watch-black.png (Watch S11 46mm Jet Black + Sport Band).
"""
import sys, os
from PIL import Image, ImageDraw, ImageFilter

APP = '/Users/tomjeffrey/Developer/GitHub/Wave Spas APP/store/wave-spas/raw/'
WATCH = '/Users/tomjeffrey/Desktop/Apple Watch store screenshots/Wave Spas/'
bez_dir, out_dir = sys.argv[1], sys.argv[2]
os.makedirs(out_dir, exist_ok=True)


def screen_hole(bezel):
    """Mask of the transparent screen opening: flood-fill the bezel's alpha from the centre."""
    a = bezel.split()[3].point(lambda v: 0 if v < 128 else 255)
    w, h = a.size
    ImageDraw.floodfill(a, (w // 2, h // 2), 128)
    hole = a.point(lambda v: 255 if v == 128 else 0)
    return hole, hole.getbbox()


def device(bezel_file, shot, clean=None):
    bez = Image.open(os.path.join(bez_dir, bezel_file)).convert('RGBA')
    hole, (x0, y0, x1, y1) = screen_hole(bez)
    shot = shot.convert('RGB')
    if clean:
        shot = clean(shot)
    # Fill the opening (cover), centred; screenshots are made for these screens so the crop is ~0.
    bw, bh = x1 - x0, y1 - y0
    s = max(bw / shot.width, bh / shot.height)
    shot = shot.resize((round(shot.width * s), round(shot.height * s)), Image.LANCZOS)
    sx, sy = (shot.width - bw) // 2, (shot.height - bh) // 2
    shot = shot.crop((sx, sy, sx + bw, sy + bh))
    out = Image.new('RGBA', bez.size, (0, 0, 0, 0))
    # Grow the hole mask by 2px under the bezel so no gap shows at the rim.
    m = hole.filter(ImageFilter.MaxFilter(5)).crop((x0, y0, x1, y1))
    out.paste(shot, (x0, y0), m)
    out.alpha_composite(bez)
    return out


def clean_ipad(im):
    """Paint out iPadOS's window-resize handle (bottom-right) with the tab bar's colour (as compose.py does)."""
    w, h = im.size
    ImageDraw.Draw(im).rectangle([w - 110, h - 110, w, h], fill=im.getpixel((w - 130, h - 40)))
    return im


def scaled(im, height):
    return im.resize((round(im.width * height / im.height), height), Image.LANCZOS)


def shadow(canvas, im, pos, blur, offset, alpha):
    sil = im.split()[3].point(lambda v: round(v * alpha))
    pad = blur * 3
    layer = Image.new('L', (im.width + 2 * pad, im.height + 2 * pad), 0)
    layer.paste(sil, (pad, pad))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    black = Image.new('RGBA', layer.size, (20, 22, 26, 255))
    black.putalpha(layer)
    canvas.alpha_composite(black, (pos[0] - pad + offset[0], pos[1] - pad + offset[1]))


def background(w, h):
    """Soft light-grey vertical gradient (#f1f2f4 to #e4e7ea), as the Dec 2026 app-kit mockups."""
    top, bot = (241, 242, 244), (228, 231, 234)
    bg = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(bg)
    for y in range(h):
        t = y / (h - 1)
        d.line([(0, y), (w, y)], fill=tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
    return bg


ipad = device('ipad-black-port.png', Image.open(APP + 'ipad-01-home.png'), clean_ipad)
phone = device('iphone-silver.png', Image.open(APP + 'max-02-control.png'))
watch = device('watch-black.png', Image.open(WATCH + '1-dial.png'))


BADGES = os.environ.get('BADGES')  # transparent PNG of the App Store + Google Play badges (badges/render.mjs)


def render(w, h, name, k=1.0, cx=None, badges=None, lift=0):
    """Cluster: iPad behind, iPhone front-right, Watch front-left. k scales the cluster; cx is its centre."""
    c = background(w, h)
    cx = w // 2 if cx is None else cx
    ip = scaled(ipad, round(1180 * k))
    ph = scaled(phone, round(1000 * k))
    wa = scaled(watch, round(560 * k))
    base = (h + ip.height) // 2 + round(20 * k) - lift   # iPad bottom
    if badges:
        base -= round(80 * k)                              # lift the devices to make room for the badges
    # Lay out from x=0, then centre the whole group (watch left edge to phone right edge) on cx.
    ip_x = round(130 * k)
    ph_x = ip_x + ip.width - round(250 * k)
    left, right = 0, ph_x + ph.width
    dx = cx - (left + right) // 2
    ip_pos = (ip_x + dx, base - ip.height)
    ph_pos = (ph_x + dx, base - ph.height + round(40 * k))
    wa_pos = (dx, base - wa.height + round(60 * k))
    for im, pos, b in ((ip, ip_pos, 34), (ph, ph_pos, 30), (wa, wa_pos, 24)):
        shadow(c, im, pos, round(b * k), (0, round(b * 0.8 * k)), 0.30)
        c.alpha_composite(im, pos)
    if badges:
        bd = Image.open(badges).convert('RGBA')
        bd = bd.resize((round(bd.width * 104 / bd.height), 104), Image.LANCZOS)
        by = base + round(60 * k) + round(70 * k)          # below the watch band and phone
        c.alpha_composite(bd, (cx - bd.width // 2, by))
        print('badges x', cx - bd.width // 2, '..', cx + bd.width // 2, 'y', by, '..', by + bd.height)
    f = os.path.join(out_dir, name)
    if name.endswith('.png'):
        c.convert('RGB').save(f, 'PNG', optimize=True)
    else:
        c.convert('RGB').save(f, 'JPEG', quality=88, optimize=True, progressive=True)
    print(name, c.size, f'{os.path.getsize(f) / 1e3:.0f} KB',
          'group x', wa_pos[0], '..', ph_pos[0] + ph.width, 'y', ip_pos[1], '..', base)


render(2400, 1500, 'wave-spas-app-pdp.jpg', 0.80, badges=BADGES)
# Square gallery image for the Handheld Wi-Fi Controller products (1500x1500, as their other images).
render(1500, 1500, 'wave-spas-app-square.png', 0.9, badges=BADGES, lift=56)
