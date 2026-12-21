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
  if curl -fsSL --retry 3 --max-time 60 "https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}" -o "$tmp" \
     && head -1 "$tmp" | grep -qi "date" && [ "$(wc -l < "$tmp")" -gt 100 ]; then
    mv "$tmp" "data/us/${id}.csv"; echo "fred: ${id} $(tail -1 "data/us/${id}.csv")"
  else
    rm -f "$tmp"; echo "fred: ${id} not updated, kept the old file"
  fi
done
