# Checks data/btc_daily.csv after build/daily.py, before anything is published.
# Usage: python3 -I build/check_daily.py ROWS_BEFORE
# Exit 0 = new full day(s) added and the file looks right; 3 = nothing new yet (not an error); 1 = something is wrong.
import csv, sys, datetime as dt
before = int(sys.argv[1])
rows = list(csv.DictReader(open('data/btc_daily.csv')))
days = [dt.date.fromisoformat(r['date']) for r in rows]
yesterday = dt.datetime.now(dt.timezone.utc).date() - dt.timedelta(days=1)
gaps = [str(b) for a, b in zip(days, days[1:]) if (b - a).days != 1]
if gaps: print('gap or repeat before', gaps[:5]); sys.exit(1)
if days[-1] > yesterday: print('last row is in the future', days[-1]); sys.exit(1)
if len(rows) <= before: print('nothing new: last close', days[-1]); sys.exit(3)
if days[-1] != yesterday: print('new rows, but the last close is', days[-1], 'not', yesterday)
p, wk = float(rows[-1]['close_usd']), float(rows[-8]['close_usd'])
if not 0.7 < p / wk < 1.3: print('newest close moved more than 30% in a week:', wk, '->', p); sys.exit(1)
print('ok:', len(rows) - before, 'new day(s), last close', days[-1], p)
