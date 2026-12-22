# Daily bitcoin mining power (hash rate, TH/s) worked out from the blockchain itself: at each difficulty change we know
# the difficulty and the height and time of the block, so the average mining power over each ~2016-block period is
# difficulty x 2^32 x blocks / seconds. These are public facts of the chain, with no third-party data licence.
# Input: the JSON from mempool.space /api/v1/mining/hashrate/all (only its "difficulty" list is used: time, height,
# difficulty at each adjustment). Usage: python3 -I build/hashfacts.py /tmp/hr.json   (writes data/hashrate.csv)
import json, sys, csv, datetime as dt
d = json.load(open(sys.argv[1]))
adj = sorted(((int(x['time']), int(x['height']), float(x['difficulty'])) for x in d.get('difficulty', []) if x.get('height') is not None), key=lambda x: x[1])
if len(adj) < 300:
    print('hashfacts: only %d difficulty changes, kept the old file' % len(adj)); sys.exit(0)
rows = {}
for (t0, h0, diff), (t1, h1, _) in zip(adj, adj[1:]):
    if t1 <= t0 or h1 <= h0: continue
    ths = diff * 2 ** 32 * (h1 - h0) / (t1 - t0) / 1e12
    for day in range(t0 // 86400, t1 // 86400):
        rows[day] = ths
days = sorted(rows)
with open('data/hashrate.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['date', 'hashrate_ths'])
    for day in days:
        v = rows[day]; w.writerow([(dt.date(1970, 1, 1) + dt.timedelta(day)).isoformat(), round(v, 4 if v < 1 else 1)])
print('hashrate from %d difficulty changes: %s to %s' % (len(adj), dt.date(1970, 1, 1) + dt.timedelta(days[0]), dt.date(1970, 1, 1) + dt.timedelta(days[-1])))
