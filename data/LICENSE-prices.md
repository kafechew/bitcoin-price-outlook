# Licence of data/btc_daily.csv

The daily closes start on 2012-01-01 and all come from Bitstamp (the `source` column says `bitstamp`).

- The close of the last minute of each UTC day on Bitstamp, from github.com/ff137/bitstamp-btcusd-minute-data. Rows to 2025-01-06 derive from "Zielak (mczielinski), Bitcoin Historical Data, Kaggle", licensed CC BY-SA 4.0; later rows are "Bitstamp BTC/USD minute data, github.com/ff137/bitstamp-btcusd-minute-data", licensed CC BY 4.0. Because the file joins the two, it is shared here under CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/

Changes made: daily closes taken from minute bars; partial days left out. Not affiliated with or endorsed by Bitstamp Ltd or Kaggle.

Earlier closes (July 2010 to December 2011) were removed on 22 Dec 2026, because no source with a licence that allows commercial use covers them.

`data/hashrate.csv` is worked out from the blockchain's own difficulty changes (public facts of the chain), by `build/hashfacts.py`.
