# Turns the European Central Bank's euro reference rates (eurofxref-hist.csv, daily since 1999) into monthly averages
# of each Southeast Asian currency per US dollar: data/fx_monthly.json. Run weekly by .github/workflows/fred.yml.
# Source: European Central Bank, euro foreign exchange reference rates. Usage: python3 -I build/ecb.py eurofxref-hist.csv
import csv, json, sys, os, datetime
CUR = ['MYR', 'SGD', 'IDR', 'THB', 'PHP']
rows = list(csv.reader(open(sys.argv[1])))
head = [h.strip() for h in rows[0]]
ix = {c: head.index(c) for c in CUR + ['USD'] if c in head}
acc = {c: {} for c in CUR}
for r in rows[1:]:
    if len(r) <= ix['USD']: continue
    try: usd = float(r[ix['USD']])
    except ValueError: continue
    m = r[0][:7]
    for c in CUR:
        if c not in ix: continue
        try: v = float(r[ix[c]]) / usd
        except (ValueError, IndexError): continue
        s, n = acc[c].get(m, (0.0, 0)); acc[c][m] = (s + v, n + 1)
out = {'built': datetime.date.today().isoformat(), 'source': 'European Central Bank euro reference rates, crossed through the US dollar', 'perUsd': {}}
for c in CUR:
    if acc[c]: out['perUsd'][c] = {m: round(s / n, 4 if s / n < 100 else 1) for m, (s, n) in sorted(acc[c].items())}
os.makedirs('data', exist_ok=True)
json.dump(out, open('data/fx_monthly.json', 'w'), separators=(',', ':'))
print('ecb:', ', '.join(f"{c} {min(v)}..{max(v)}" for c, v in out['perUsd'].items()))
