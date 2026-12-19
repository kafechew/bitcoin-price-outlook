# Draws og.png, the 1200x630 picture that link previews show, from data/snapshot.json.
# Run after build/snapshot.js:  python3 -I build/og.py
# Needs Pillow (pip install pillow); without it the old og.png stays and the script says so.
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print('og.py: Pillow is not installed, so og.png was left as it was')
    sys.exit(0)

d = json.load(open(os.path.join(ROOT, 'data', 'snapshot.json')))


def font(bold, size):
    for name in (['DejaVuSans-Bold.ttf', 'Arial Bold.ttf', 'arialbd.ttf'] if bold else ['DejaVuSans.ttf', 'Arial.ttf', 'arial.ttf']):
        for base in ('/usr/share/fonts/truetype/dejavu', '/Library/Fonts', '/System/Library/Fonts/Supplemental', 'C:/Windows/Fonts', ''):
            p = os.path.join(base, name) if base else name
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    return ImageFont.load_default()


def usd(v):
    return '$' + format(int(round(v)), ',')


W, H = 1200, 630
ORANGE, INK, MUTE, BG = (247, 147, 26), (244, 244, 244), (170, 170, 170), (17, 17, 17)
im = Image.new('RGB', (W, H), BG)
g = ImageDraw.Draw(im, 'RGBA')
g.rectangle([0, 0, W, 10], fill=ORANGE)
g.text((56, 44), 'Bitcoin price outlook', font=font(True, 46), fill=INK)
g.text((56, 104), 'Close on ' + d['asofText'], font=font(False, 26), fill=MUTE)
g.text((56, 150), usd(d['price']), font=font(True, 84), fill=ORANGE)
g.text((56, 252), '%d%% below the %s record' % (d['fall'], usd(d['ath'])), font=font(False, 28), fill=INK)
g.text((56, 318), 'Most likely in a year', font=font(True, 30), fill=INK)
g.text((56, 360), '%s to %s' % (usd(d['lo']), usd(d['hi'])), font=font(True, 44), fill=ORANGE)
g.text((56, 418), 'middle ' + usd(d['mid']), font=font(False, 28), fill=INK)
g.text((56, 482), 'Day %d after the April 2024 halving' % d['day'], font=font(False, 26), fill=MUTE)
g.text((56, 520), 'About %d days to the next one' % d['toNext'], font=font(False, 26), fill=MUTE)
g.text((56, 572), 'bitcoin.kheai.com', font=font(True, 26), fill=ORANGE)

# chart: closes since 2020 and the one-year range
hist, fan = d['hist'], d['fan']
x0, x1, y0, y1 = 640, 1160, 60, 560
d0, dN = hist[0][0], fan[-1][0]
lo = min(min(v for _, v in hist), min(f[1] for f in fan))
hi = max(max(v for _, v in hist), max(f[3] for f in fan))
X = lambda day: x0 + (day - d0) / (dN - d0) * (x1 - x0)
Y = lambda v: y1 - (v - lo) / (hi - lo) * (y1 - y0)
last = hist[-1]
band = [(X(last[0]), Y(last[1]))] + [(X(f[0]), Y(f[3])) for f in fan] + [(X(f[0]), Y(f[1])) for f in reversed(fan)]
g.polygon(band, fill=ORANGE + (60,))
g.line([(X(a), Y(v)) for a, v in hist], fill=INK, width=3, joint='curve')
g.line([(X(last[0]), Y(last[1]))] + [(X(f[0]), Y(f[2])) for f in fan], fill=ORANGE, width=4)
for yr in range(2020, 2029, 2):
    from datetime import date
    day = (date(yr, 1, 1) - date(2009, 1, 3)).days
    if d0 <= day <= dN:
        g.text((X(day) - 26, y1 + 14), str(yr), font=font(False, 20), fill=MUTE)

im.save(os.path.join(ROOT, 'og.png'), optimize=True)
print('og.png: %s, 1-year range %s to %s' % (d['asofText'], usd(d['lo']), usd(d['hi'])))
