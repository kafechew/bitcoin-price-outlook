#!/usr/bin/env bash
# Downloads the US series the app compares bitcoin with, from FRED (Federal Reserve Bank of St. Louis), into data/us/.
# Run weekly by .github/workflows/fred.yml. A series that fails to download, or comes back short, keeps last week's file.
# Sources: Board of Governors of the Federal Reserve System (M2SL, FEDFUNDS, DTWEXBGS), US Bureau of Labor Statistics
# (CPIAUCSL, UNRATE), Federal Reserve Bank of Philadelphia (GACDFSA066MSFRBPHI, Manufacturing Business Outlook Survey)
# and Federal Reserve Bank of New York (GACDINA066MSFRBNY, Empire State Manufacturing Survey), all via FRED.
set -u
cd "$(dirname "$0")/.."
mkdir -p data/us
for id in M2SL FEDFUNDS CPIAUCSL UNRATE DTWEXBGS GACDFSA066MSFRBPHI GACDINA066MSFRBNY; do
  tmp="$(mktemp)"
  ok=""
  for try in 1 2 3 4; do
    if curl -fsSL --max-time 60 -A "Mozilla/5.0 (compatible; bitcoin-outlook-data/1.0)" "https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}" -o "$tmp"; then ok=1; break; fi
    sleep $((try * 15))
  done
  if [ -n "$ok" ] \
     && head -1 "$tmp" | grep -qi "date" && [ "$(wc -l < "$tmp")" -gt 100 ]; then
    mv "$tmp" "data/us/${id}.csv"; echo "fred: ${id} $(tail -1 "data/us/${id}.csv")"
  else
    rm -f "$tmp"; echo "fred: ${id} not updated, kept the old file"
  fi
  sleep 8
done
