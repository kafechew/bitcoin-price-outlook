#!/usr/bin/env bash
# Downloads the US series the app compares bitcoin with, from FRED (Federal Reserve Bank of St. Louis), into data/us/.
# Run weekly by .github/workflows/fred.yml. FRED turns away many quick requests, so the six monthly series come in one
# combined download and the daily dollar index in a second, a minute apart. A series that fails keeps last week's file.
# Sources: Board of Governors of the Federal Reserve System (M2SL, FEDFUNDS, DTWEXBGS), US Bureau of Labor Statistics
# (CPIAUCSL, UNRATE), Federal Reserve Bank of Philadelphia (GACDFSA066MSFRBPHI, Manufacturing Business Outlook Survey)
# and Federal Reserve Bank of New York (GACDINA066MSFRBNY, Empire State Manufacturing Survey), all via FRED.
set -u
cd "$(dirname "$0")/.."
mkdir -p data/us
get() {   # $1 = comma-separated ids, $2 = output file
  for try in 1 2 3; do
    if curl -fsSL --http1.1 --max-time 90 "https://fred.stlouisfed.org/graph/fredgraph.csv?id=$1" -o "$2" && head -1 "$2" | grep -qi "date"; then return 0; fi
    sleep $((try * 60))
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
if get "M2SL,FEDFUNDS,CPIAUCSL,UNRATE,GACDFSA066MSFRBPHI,GACDINA066MSFRBNY" "$tmp"; then split "$tmp"; else echo "fred: monthly series not updated, kept the old files"; fi
sleep 60
if get "DTWEXBGS" "$tmp"; then split "$tmp"; else echo "fred: DTWEXBGS not updated, kept the old file"; fi
rm -f "$tmp"
