"""Build data/rm_index.json for the nasi lemak index.
Usage: python3 -I build/rmindex.py <fx_daily.csv> <gold_monthly.csv> <cpi.csv> [<sp500.csv>] data/rm_index.json
Inputs (all from github.com/datasets, public domain / ODC-PDDL):
  fx_daily.csv     https://raw.githubusercontent.com/datasets/exchange-rates/main/data/daily.csv  (US Fed H.10, ringgit per US dollar)
  gold_monthly.csv https://raw.githubusercontent.com/datasets/gold-prices/main/data/monthly.csv  (US dollars per troy ounce)
  cpi.csv          https://raw.githubusercontent.com/datasets/cpi/main/data/cpi.csv              (World Bank consumer prices, 2010 = 100)
  sp500.csv        https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv     (S&P 500 monthly average, price only, ODC-PDDL)
Nasi lemak anchors are DOSM averages as reported by The Star: RM2.81 in 2019 and RM3.70 in 2025. Update ANCHORS by hand
when DOSM publishes a newer yearly average."""
import csv, json, sys, datetime
ANCHORS = [(2019, 2.81), (2025, 3.70)]
args = sys.argv[1:]
fxf, goldf, cpif = args[:3]; spf = args[3] if len(args) == 5 else None; out = args[-1]
fx = {}
with open(fxf) as f:
    for r in csv.DictReader(f):
        if r['Country'] != 'Malaysia' or not r['Exchange rate'] or r['Date'] < '2010-07-01': continue
        try: v = float(r['Exchange rate'])
        except ValueError: continue
        fx.setdefault(r['Date'][:7], []).append(v)
fx = {k: round(sum(v) / len(v), 4) for k, v in sorted(fx.items())}
gold = {}
with open(goldf) as f:
    for r in csv.DictReader(f):
        if r['Date'] >= '2010-07': gold[r['Date'][:7]] = round(float(r['Price']), 2)
cpi = {}
with open(cpif) as f:
    for r in csv.DictReader(f):
        if r['Country Code'] == 'MYS' and int(r['Year']) >= 2010 and r['CPI']: cpi[int(r['Year'])] = round(float(r['CPI']), 3)
last_fx_year = int(max(fx)[:4])
years = list(range(2011, last_fx_year + 1))
(a0, p0), (a1, p1) = ANCHORS
plate = {}
for y in years:
    if a0 <= y <= a1: v = p0 * (p1 / p0) ** ((y - a0) / (a1 - a0))
    elif y < a0: v = p0 * cpi[y] / cpi[a0]
    else: v = p1 * cpi.get(y, cpi[max(cpi)]) / cpi[a1]
    plate[str(y)] = round(v, 2)
sp = {}
if spf:
    with open(spf) as f:
        for r in csv.DictReader(f):
            if r['Date'] >= '2010-07' and r['SP500']: sp[r['Date'][:7]] = round(float(r['SP500']), 2)
gaps = [k for k in fx if k not in gold]
assert len(fx) > 150 and len(gold) > 150 and all(str(y) in plate for y in years), 'missing data'
json.dump({'built': datetime.date.today().isoformat(), 'fx': fx, 'gold': gold, 'cpi': {str(k): v for k, v in sorted(cpi.items())},
           'plate': plate, 'sp': sp, 'spLast': max(sp) if sp else None, 'anchors': [[str(y), p] for y, p in ANCHORS], 'cpiLast': str(max(cpi)), 'goldLast': max(gold), 'fxLast': max(fx)},
          open(out, 'w'), separators=(',', ':'))
print('rm_index:', len(fx), 'fx months to', max(fx), '|', len(gold), 'gold months to', max(gold), '| CPI to', max(cpi), '| plates', plate)
