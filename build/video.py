# Makes video/week.mp4: a 15-second vertical (720x1280) recap of the week for Reels, TikTok and Shorts, plus a poster
# picture video/week.jpg, from data/snapshot.json and data/telegram.json. Needs Pillow and ffmpeg.
# Run after build/snapshot.js:  python3 -I build/video.py
import json, os, subprocess, sys
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print('video.py: Pillow is not installed, so no video was made'); sys.exit(0)
d = json.load(open(os.path.join(ROOT, 'data', 'snapshot.json')))
tg = json.load(open(os.path.join(ROOT, 'data', 'telegram.json'), encoding='utf-8'))
W, H, FPS, SEC = 720, 1280, 24, 15
BG, INK, MUTE, ORANGE, BAND = (17, 17, 17), (244, 244, 244), (160, 160, 160), (247, 147, 26), (247, 147, 26, 70)


def font(bold, size):
    for name in (['DejaVuSans-Bold.ttf', 'Arial Bold.ttf', 'arialbd.ttf'] if bold else ['DejaVuSans.ttf', 'Arial.ttf', 'arial.ttf']):
        for base in ('/usr/share/fonts/truetype/dejavu', '/Library/Fonts', '/System/Library/Fonts/Supplemental', 'C:/Windows/Fonts', ''):
            try:
                return ImageFont.truetype(os.path.join(base, name) if base else name, size)
            except OSError:
                pass
    return ImageFont.load_default()


def usd(v):
    return '$' + format(int(round(v)), ',')


F = {k: font(b, s) for k, (b, s) in {'kick': (False, 34), 'big': (True, 112), 'mid': (True, 52), 'txt': (False, 36), 'small': (False, 28), 'url': (True, 40)}.items()}
first_line = tg['text'].split('\n')[0]               # "Bitcoin, week to 19 Dec 2026: $47,044, -1% on the week."
week = first_line.split(': ', 1)[1].split(', ')[1].replace(' on the week.', '') if ': ' in first_line else ''
week = week.replace('\u2212', '-')
asof_text = d['asofText']
hist, fan = d['hist'], d['fan']
d0, dN = hist[0][0], fan[-1][0]
lo = min(min(v for _, v in hist), min(f[1] for f in fan)); hi = max(max(v for _, v in hist), max(f[3] for f in fan))
CX0, CX1, CY0, CY1 = 50, 670, 520, 1000
X = lambda day: CX0 + (day - d0) / (dN - d0) * (CX1 - CX0)
Y = lambda v: CY1 - (v - lo) / (hi - lo) * (CY1 - CY0)
ease = lambda t: 0 if t <= 0 else 1 if t >= 1 else 1 - (1 - t) ** 3


def frame(t):
    im = Image.new('RGB', (W, H), BG); g = ImageDraw.Draw(im, 'RGBA')
    g.rectangle([0, 0, W, 10], fill=ORANGE)
    g.text((50, 70), 'Bitcoin this week', font=F['kick'], fill=MUTE)
    g.text((50, 112), asof_text, font=F['kick'], fill=MUTE)
    a = ease(t / 1.2)
    g.text((50, 190), usd(d['price']), font=F['big'], fill=tuple(int(c * a + 17 * (1 - a)) for c in ORANGE))
    g.text((50, 330), (week + ' on the week') if week else '', font=F['mid'], fill=tuple(int(c * a + 17 * (1 - a)) for c in INK))
    g.text((50, 410), '%d%% below the record' % d['fall'], font=F['txt'], fill=MUTE)
    # the price line draws in from 2020
    p = ease((t - 1.5) / 6)
    if p > 0:
        n = max(2, int(len(hist) * p))
        g.line([(X(a_), Y(v)) for a_, v in hist[:n]], fill=INK, width=4, joint='curve')
        for yr in range(2020, 2029, 2):
            day = (date(yr, 1, 1) - date(2009, 1, 3)).days
            if d0 <= day <= dN:
                g.text((X(day) - 30, CY1 + 16), str(yr), font=F['small'], fill=MUTE)
    # then the one-year range opens out
    q = ease((t - 7.8) / 2.5)
    if q > 0:
        last = hist[-1]; k = max(1, int(len(fan) * q))
        band = [(X(last[0]), Y(last[1]))] + [(X(f[0]), Y(f[3])) for f in fan[:k]] + [(X(f[0]), Y(f[1])) for f in reversed(fan[:k])]
        g.polygon(band, fill=BAND)
        g.line([(X(last[0]), Y(last[1]))] + [(X(f[0]), Y(f[2])) for f in fan[:k]], fill=ORANGE, width=5)
        g.text((50, 1070), 'Most likely in a year:', font=F['txt'], fill=tuple(int(c * q + 17 * (1 - q)) for c in INK))
        g.text((50, 1115), '%s to %s' % (usd(d['lo']), usd(d['hi'])), font=F['mid'], fill=tuple(int(c * q + 17 * (1 - q)) for c in ORANGE))
    e = ease((t - 11.5) / 1.2)
    if e > 0:
        g.text((50, 1232), 'Past patterns, not financial advice', font=F['small'], fill=tuple(int(c * e + 17 * (1 - e)) for c in MUTE))
        g.text((50, 1180), 'bitcoin.kheai.com', font=F['url'], fill=tuple(int(c * e + 17 * (1 - e)) for c in ORANGE))
    return im


out = os.path.join(ROOT, 'video'); os.makedirs(out, exist_ok=True)
frame(SEC - 0.01).convert('RGB').save(os.path.join(out, 'week.jpg'), quality=82)
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', os.path.join(out, 'week.mp4')]
try:
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
except FileNotFoundError:
    print('video.py: ffmpeg is not installed, so only the poster picture was made'); sys.exit(0)
for i in range(FPS * SEC):
    pr.stdin.write(frame(i / FPS).tobytes())
pr.stdin.close(); pr.wait()
print('video/week.mp4: %s, %d KB' % (asof_text, os.path.getsize(os.path.join(out, 'week.mp4')) // 1024))

# a plain page to watch and download it, with a caption ready to paste
cap = tg['text'].replace('&', '&amp;').replace('<', '&lt;')
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>This week's bitcoin video | Bitcoin price outlook</title><meta name="robots" content="noindex">
<style>body{{margin:0;background:#111;color:#eee;font:17px/1.5 system-ui,sans-serif}}main{{max-width:420px;margin:0 auto;padding:20px}}video{{width:100%;border-radius:8px}}a{{color:#ffb257}}pre{{white-space:pre-wrap;background:#1c1c1c;padding:12px;border-radius:6px}}</style></head>
<body><main><p><a href="../">&larr; Bitcoin price outlook</a></p><h1>This week's 15-second video</h1>
<video src="week.mp4" poster="week.jpg" controls playsinline muted loop></video>
<p><a href="week.mp4" download="bitcoin-week-{d['asof']}.mp4">Download the video</a> &middot; made {asof_text}, vertical 720 by 1280 for Reels, TikTok and Shorts</p>
<p>A caption to go with it:</p><pre>{cap}</pre></main></body></html>
""")
