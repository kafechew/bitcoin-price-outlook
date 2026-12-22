# Daily closes from Bitstamp minute data (ff137/bitstamp-btcusd-minute-data): the close of the last minute of each UTC
# day, for every full day. Usage: python3 -I build/bsdaily.py HISTORICAL.csv.gz LATEST.csv OUT.csv
# Licence of the result: CC BY-SA 4.0 (the historical part is derived from Zielak's Kaggle data; see data/LICENSE-prices.md).
import csv, gzip, sys, datetime as dt
hist, latest, out = sys.argv[1:4]
last = {}   # day -> (timestamp, close)
def feed(f):
    r = csv.reader(f); next(r)
    for row in r:
        t = int(row[0]); c = float(row[4]); d = t // 86400
        e = last.get(d)
        if e is None or t >= e[0]: last[d] = (t, c)
with gzip.open(hist, 'rt') as f: feed(f)
with open(latest) as f: feed(f)
days = sorted(last)
rows = [(d, last[d][1]) for d in days if last[d][0] % 86400 >= 86340]   # only days whose last minute is 23:59
skipped = len(days) - len(rows)
for (a, _), (b, _) in zip(rows, rows[1:]):
    if b - a != 1: print('gap', dt.date(1970, 1, 1) + dt.timedelta(a), dt.date(1970, 1, 1) + dt.timedelta(b))
w = csv.writer(open(out, 'w', newline='')); w.writerow(['date', 'close_usd'])
for d, c in rows: w.writerow([(dt.date(1970, 1, 1) + dt.timedelta(d)).isoformat(), ('%.6g' % c) if c < 1 else ('%.2f' % c)])
print('bitstamp daily closes: %s to %s, %d days, %d partial days left out' % (dt.date(1970, 1, 1) + dt.timedelta(rows[0][0]), dt.date(1970, 1, 1) + dt.timedelta(rows[-1][0]), len(rows), skipped))
