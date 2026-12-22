# Keeps data/btc_daily.csv current: appends each new full UTC day's Bitstamp close from the ff137 daily-updates file.
# Usage (unchanged from before, the first file is no longer read): python3 build/daily.py IGNORED.csv BITSTAMP_LATEST.csv data/btc_daily.csv
# Sources and licences: 2010-07-18 to 2011-12-31 Coin Metrics (CC BY-NC 4.0); from 2012-01-01 Bitstamp via
# ff137/bitstamp-btcusd-minute-data (to 2025-01-06 from Zielak's Kaggle data, CC BY-SA 4.0; after that CC BY 4.0).
# The file as a whole is shared under CC BY-SA 4.0 for its Bitstamp rows; see data/LICENSE-prices.md.
import csv, sys, datetime as dt
_, bs, out = sys.argv[1:4]
base = [r for r in csv.DictReader(open(out))]
last_day = base[-1]['date']
bsd = {}
for r in csv.DictReader(open(bs)):
    t = int(r['timestamp']); d = dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime('%Y-%m-%d')
    e = bsd.get(d)
    if e is None or t >= e[0]: bsd[d] = (t, float(r['close']))
added = 0
for d in sorted(bsd):
    if d > last_day:
        if bsd[d][0] % 86400 >= 86340:
            nxt = (dt.date.fromisoformat(base[-1]['date']) + dt.timedelta(1)).isoformat()
            if d != nxt: print('gap before', d); break
            v = bsd[d][1]; base.append({'date': d, 'close_usd': ('%.6g' % v) if v < 1 else ('%.2f' % v), 'source': 'bitstamp'}); added += 1
        else: print('partial day skipped', d)
w = csv.writer(open(out, 'w', newline='')); w.writerow(['date', 'close_usd', 'source'])
for r in base: w.writerow([r['date'], r['close_usd'], r['source']])
print('btc_daily.csv: %d days added, %s to %s' % (added, base[0]['date'], base[-1]['date']))
