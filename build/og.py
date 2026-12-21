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


ZH = ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/System/Library/Fonts/PingFang.ttc', 'C:/Windows/Fonts/msyh.ttc']
LANG = 'en'


def font(bold, size):
    if LANG == 'zh':
        for p in ZH:
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    for name in (['DejaVuSans-Bold.ttf', 'Arial Bold.ttf', 'arialbd.ttf'] if bold else ['DejaVuSans.ttf', 'Arial.ttf', 'arial.ttf']):
        for base in ('/usr/share/fonts/truetype/dejavu', '/Library/Fonts', '/System/Library/Fonts/Supplemental', 'C:/Windows/Fonts', ''):
            p = os.path.join(base, name) if base else name
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    return ImageFont.load_default()


def fit(bold, size, text, maxw=570):
    while size > 18:
        f = font(bold, size)
        if ImageDraw.Draw(Image.new('RGB', (1, 1))).textlength(text, font=f) <= maxw:
            return f
        size -= 2
    return font(bold, size)


def usd(v):
    return '$' + format(int(round(v)), ',')


MS_MON = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis']
EN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
TEXTS = {
    'en': {'title': 'Bitcoin price outlook', 'close': 'Close on %s', 'below': '%d%% below the %s record', 'likely': 'Most likely in a year', 'range': '%s to %s', 'mid': 'middle %s', 'day': 'Day %d after the April 2024 halving', 'next': 'About %d days to the next one'},
    'ms': {'title': 'Unjuran harga bitcoin', 'close': 'Harga tutup %s', 'below': '%d%% di bawah rekod %s', 'likely': 'Paling mungkin dalam setahun', 'range': '%s hingga %s', 'mid': 'tengah %s', 'day': 'Hari ke-%d selepas halving April 2024', 'next': 'Kira-kira %d hari ke halving seterusnya'},
    'zh': {'title': '比特币价格展望', 'close': '%s收盘价', 'below': '比 %s 的纪录低 %d%%', 'likely': '一年后最可能的区间', 'range': '%s 至 %s', 'mid': '中间值 %s', 'day': '2024年4月减半后第 %d 天', 'next': '距下次减半约 %d 天'},
}


def fdate(iso):
    y, m, dd = int(iso[:4]), int(iso[5:7]), int(iso[8:10])
    if LANG == 'zh':
        return '%d年%d月%d日' % (y, m, dd)
    return '%d %s %d' % (dd, (MS_MON if LANG == 'ms' else EN_MON)[m - 1], y)


for LANG in ('en', 'ms', 'zh'):
    T = TEXTS[LANG]
    if LANG == 'zh' and not any(os.path.exists(f) for f in ZH):
        print('og.py: no Chinese font found, so og-zh.png was left as it was')
        continue
    W, H = 1200, 630
    ORANGE, INK, MUTE, BG = (247, 147, 26), (244, 244, 244), (170, 170, 170), (17, 17, 17)
    im = Image.new('RGB', (W, H), BG)
    g = ImageDraw.Draw(im, 'RGBA')
    g.rectangle([0, 0, W, 10], fill=ORANGE)
    g.text((56, 44), T['title'], font=fit(True, 46, T['title']), fill=INK)
    g.text((56, 104), T['close'] % fdate(d['asof']), font=font(False, 26), fill=MUTE)
    g.text((56, 150), usd(d['price']), font=font(True, 84), fill=ORANGE)
    g.text((56, 252), (T['below'] % (usd(d['ath']), d['fall']) if LANG == 'zh' else T['below'] % (d['fall'], usd(d['ath']))), font=font(False, 28), fill=INK)
    g.text((56, 318), T['likely'], font=font(True, 30), fill=INK)
    g.text((56, 360), T['range'] % (usd(d['lo']), usd(d['hi'])), font=fit(True, 44, T['range'] % (usd(d['lo']), usd(d['hi']))), fill=ORANGE)
    g.text((56, 418), T['mid'] % usd(d['mid']), font=font(False, 28), fill=INK)
    g.text((56, 482), T['day'] % d['day'], font=font(False, 26), fill=MUTE)
    g.text((56, 520), T['next'] % d['toNext'], font=font(False, 26), fill=MUTE)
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

    im.save(os.path.join(ROOT, 'og.png' if LANG == 'en' else 'og-%s.png' % LANG), optimize=True)
print('og.png, og-ms.png, og-zh.png: %s, 1-year range %s to %s' % (d['asofText'], usd(d['lo']), usd(d['hi'])))

# ----- a share picture for each standalone page, from data/og_pages.json (written by build/pages.js) -----
import io
spec_path = os.path.join(ROOT, 'data', 'og_pages.json')
if os.path.exists(spec_path):
    specs = json.load(open(spec_path, encoding='utf-8'))
    # the Chinese font has no minus sign (U+2212), so Chinese pictures use a plain hyphen
    for sp in specs:
        if sp.get('lang') == 'zh':
            for k, v in list(sp.items()):
                if isinstance(v, str): sp[k] = v.replace('\u2212', '-')
    have_zh = any(os.path.exists(f) for f in ZH)
    drawn = same = 0

    def wrap(g, text, bold, size, maxw, lines):
        while size > 26:
            f = font(bold, size)
            words = text.split(' ') if LANG != 'zh' else list(text)
            out, cur = [], ''
            for w in words:
                t = (cur + (' ' if cur and LANG != 'zh' else '') + w)
                if g.textlength(t, font=f) <= maxw:
                    cur = t
                else:
                    out.append(cur); cur = w
            out.append(cur)
            if len(out) <= lines:
                return f, out
            size -= 4
        return font(bold, size), out[:lines]

    for sp in specs:
        LANG = sp['lang']
        if LANG == 'zh' and not have_zh:
            continue
        W, H = 1200, 630
        im = Image.new('RGB', (W, H), BG)
        g = ImageDraw.Draw(im, 'RGBA')
        g.rectangle([0, 0, W, 10], fill=ORANGE)
        g.text((56, 52), sp.get('kicker', ''), font=fit(False, 28, sp.get('kicker', ''), 620), fill=MUTE)
        f, lines = wrap(g, sp.get('title', ''), True, 56, 620, 2)
        y = 100
        for ln in lines:
            g.text((56, y), ln, font=f, fill=INK); y += int(f.size * 1.2)
        y = max(y + 24, 270)
        g.text((56, y), sp.get('big', ''), font=fit(True, 84, sp.get('big', ''), 620), fill=ORANGE)
        g.text((56, y + 112), sp.get('bigLabel', ''), font=fit(False, 30, sp.get('bigLabel', ''), 620), fill=INK)
        g.text((56, y + 160), sp.get('line', ''), font=fit(False, 26, sp.get('line', ''), 620), fill=MUTE)
        g.text((56, 572), 'bitcoin.kheai.com', font=font(True, 26), fill=ORANGE)
        ch = sp.get('chart')
        if ch and ch.get('pts'):
            x0, x1, y0, y1 = 720, 1150, 120, 520
            g.line([(x0 + px * (x1 - x0), y1 - py * (y1 - y0)) for px, py in ch['pts']], fill=INK, width=3, joint='curve')
            if ch.get('mark'):
                mx, my = ch['mark']
                X, Y = x0 + mx * (x1 - x0), y1 - my * (y1 - y0)
                g.line([(X, y0 - 10), (X, y1 + 10)], fill=ORANGE + (160,), width=2)
                g.ellipse([X - 9, Y - 9, X + 9, Y + 9], fill=ORANGE)
        out = os.path.join(ROOT, sp['file'])
        os.makedirs(os.path.dirname(out), exist_ok=True)
        buf = io.BytesIO()
        im.convert('P', palette=Image.ADAPTIVE, colors=48).save(buf, 'PNG', optimize=True)
        data = buf.getvalue()
        if os.path.exists(out) and open(out, 'rb').read() == data:
            same += 1
            continue
        open(out, 'wb').write(data); drawn += 1
    print('page pictures: %d drawn, %d unchanged' % (drawn, same))

# ----- the tip jar's QR code, only when site.json has a Lightning address (snapshot.js writes data/site_on.json) -----
try:
    on = json.load(open(os.path.join(ROOT, 'data', 'site_on.json'), encoding='utf-8'))
except Exception:
    on = {}
if on.get('lightning'):
    try:
        import qrcode, qrcode.image.svg
        img = qrcode.make('lightning:' + on['lightning'], image_factory=qrcode.image.svg.SvgPathImage, border=2, box_size=10)
        buf = io.BytesIO(); img.save(buf)
        out = os.path.join(ROOT, 'tipqr.svg')
        if not os.path.exists(out) or open(out, 'rb').read() != buf.getvalue():
            open(out, 'wb').write(buf.getvalue())
        print('tipqr.svg: lightning:' + on['lightning'])
    except ImportError:
        print('tipqr.svg: kept as it was (pip install qrcode to redraw it)')
