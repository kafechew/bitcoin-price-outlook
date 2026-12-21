# Daily bitcoin mining power (hash rate) from the Coin Metrics free data archive (csv/btc.csv, column HashRate, in TH/s;
# licensed CC BY-NC 4.0, like the early prices), saved as one row a day in data/hashrate.csv for the app's mining picture.
# The archive stopped updating in May 2026, so the file only needs rebuilding if it starts again.
# Usage: python3 -I build/hash.py /tmp/cm.csv
import csv, sys
rows = csv.DictReader(open(sys.argv[1]))
out = []
for r in rows:
    v = r.get('HashRate', '')
    if v not in ('', None):
        try: out.append((r['time'][:10], round(float(v), 4 if float(v) < 1 else 1)))
        except ValueError: pass
if len(out) > 1000:
    with open('data/hashrate.csv', 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['date', 'hashrate_ths']); w.writerows(out)
    print('hashrate:', out[0], '..', out[-1], len(out), 'days')
else:
    print('hashrate: too few rows, kept the old file')
