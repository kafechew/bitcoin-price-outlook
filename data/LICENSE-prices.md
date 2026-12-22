# Licence of data/btc_daily.csv

The daily closes come from two sources, and the `source` column says which for each row.

- **2010-07-18 to 2011-12-31** (`coinmetrics`): Coin Metrics free data archive, github.com/coinmetrics/data, `csv/btc.csv` PriceUSD, licensed CC BY-NC 4.0 (non-commercial). https://creativecommons.org/licenses/by-nc/4.0/
- **From 2012-01-01** (`bitstamp`): the close of the last minute of each UTC day on Bitstamp, from github.com/ff137/bitstamp-btcusd-minute-data. Rows to 2025-01-06 derive from "Zielak (mczielinski), Bitcoin Historical Data, Kaggle", licensed CC BY-SA 4.0; later rows are "Bitstamp BTC/USD minute data, github.com/ff137/bitstamp-btcusd-minute-data", licensed CC BY 4.0. Because the file joins the two, these rows are shared here under CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/

Changes made: daily closes taken from minute bars; partial days left out. Not affiliated with or endorsed by Bitstamp Ltd, Coin Metrics or Kaggle.

`data/hashrate.csv` is worked out from the blockchain's own difficulty changes (public facts of the chain), by `build/hashfacts.py`.
