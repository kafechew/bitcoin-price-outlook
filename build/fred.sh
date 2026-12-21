#!/usr/bin/env bash
# Downloads the US series the app compares bitcoin with, from FRED (Federal Reserve Bank of St. Louis), into data/us/.
# Run weekly by .github/workflows/fred.yml. FRED turns away quick repeat requests (and combined downloads), so each series
# is fetched on its own, 45 seconds apart, with longer waits before a retry. A series that fails keeps last week's file.
# Sources: Board of Governors of the Federal Reserve System (M2SL, FEDFUNDS, DTWEXBGS), US Bureau of Labor Statistics
# (CPIAUCSL, UNRATE), Federal Reserve Bank of Philadelphia # and Federal Reserve Bank of New York (GACDISA066MSFRBNY, Empire State Manufacturing Survey), all via FRED. The Philadelphia
# Fed's Manufacturing Business Outlook Survey (current general activity, seasonally adjusted) comes from the Philadelphia
# Fed's own data file, saved as data/us/GACDFSA066MSFRBPHI.csv, because FRED refuses that series to scripts.
set -u
cd "$(dirname "$0")/.."
mkdir -p data/us
get() {   # $1 = comma-separated ids, $2 = output file
  for try in 1 2 3; do
    if curl -fsSL --http1.1 --max-time 90 "https://fred.stlouisfed.org/graph/fredgraph.csv?id=$1" -o "$2" && head -1 "$2" | grep -qi "date"; then return 0; fi
    sleep $((try * 90))
  done
  return 1
}
split() {   # writes one data/us/<id>.csv per column of a combined download, skipping short or empty columns
  python3 - "$1" <<'PY'
import csv, sys
rows = list(csv.reader(open(sys.argv[1])))
head = rows[0]
for j, sid in enumerate(head[1:], start=1):
    keep = [(r[0], r[j]) for r in rows[1:] if len(r) > j and r[j] not in ('', '.')]
    if len(keep) < 100:
        print(f'fred: {sid} too short ({len(keep)} rows), kept the old file'); continue
    with open(f'data/us/{sid}.csv', 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['observation_date', sid]); w.writerows(keep)
    print(f'fred: {sid} {keep[-1][0]} {keep[-1][1]}')
PY
}
tmp="$(mktemp)"
# FRED tends to answer only the first few requests of a run, so series with no file yet go first, then the oldest files.
order="$(for id in M2SL FEDFUNDS CPIAUCSL UNRATE DTWEXBGS GACDISA066MSFRBNY; do
  f="data/us/${id}.csv"; if [ -f "$f" ]; then echo "$(git log -1 --format=%ct -- "$f" 2>/dev/null || echo 0) $id"; else echo "0 $id"; fi
done | sort -n | cut -d' ' -f2)"
for id in $order; do
  if get "$id" "$tmp"; then split "$tmp"; else echo "fred: ${id} not updated, kept the old file"; fi
  sleep 45
done
rm -f "$tmp"

# The Philadelphia Fed survey, from the Philadelphia Fed's own file (DATE like May-68, column GAC)
if curl -fsSL --retry 3 --max-time 60 "https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/MBOS/Historical-Data/Diffusion-Indexes/bos_dif.csv" -o "$tmp"; then
  python3 - "$tmp" <<'PY'
import csv, sys
M = {m: i + 1 for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}
rows = list(csv.reader(open(sys.argv[1], encoding='utf-8-sig')))
h = [x.strip() for x in rows[0]]; j = h.index('GAC'); out = []
for r in rows[1:]:
    try:
        mon, yy = r[0].strip().split('-'); y = int(yy); y = y + (1900 if y >= 60 else 2000) if y < 100 else y
        out.append((f'{y}-{M[mon[:3].title()]:02d}-01', float(r[j])))
    except Exception:
        continue
if len(out) > 100:
    with open('data/us/GACDFSA066MSFRBPHI.csv', 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['observation_date', 'GACDFSA066MSFRBPHI']); w.writerows(out)
    print('philly:', out[-1])
else:
    print('philly: file looked wrong, kept the old one')
PY
else
  echo "philly: not updated, kept the old file"
fi
rm -f "$tmp"
