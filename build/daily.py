import csv, sys, json, datetime as dt
cm, bs, out = sys.argv[1:4]
cmp = {}
for r in csv.DictReader(open(cm)):
    if r['PriceUSD']:
        cmp[r['time']] = float(r['PriceUSD'])
# bitstamp daily close = close of last minute of UTC day; also high/low
bsd = {}
for r in csv.DictReader(open(bs)):
    t = int(r['timestamp']); d = dt.datetime.utcfromtimestamp(t).strftime('%Y-%m-%d')
    c = float(r['close']); h=float(r['high']); l=float(r['low'])
    e = bsd.get(d)
    if e is None: bsd[d] = [t, c, h, l, t]
    else:
        if t >= e[0]: e[0]=t; e[1]=c
        e[2]=max(e[2],h); e[3]=min(e[3],l)
# compare overlap
diffs=[]
for d,v in cmp.items():
    if d in bsd: diffs.append((abs(bsd[d][1]/v-1), d, v, bsd[d][1]))
diffs.sort()
n=len(diffs); print('overlap',n,'median rel diff',diffs[n//2][0],'p95',diffs[int(n*.95)][0],'max',diffs[-1])
last_cm=max(cmp)
rows=[(d,cmp[d],'coinmetrics') for d in sorted(cmp)]
for d in sorted(bsd):
    if d>last_cm:
        # only full days (last minute >= 23:59)
        if bsd[d][0] % 86400 >= 86340: rows.append((d,bsd[d][1],'bitstamp'))
        else: print('partial day skipped',d)
print(rows[0],rows[-1],len(rows))
# check continuity
prev=None
for d,_,_ in rows:
    x=dt.date.fromisoformat(d)
    if prev and (x-prev).days!=1: print('gap',prev,x)
    prev=x
w=csv.writer(open(out,'w',newline='')); w.writerow(['date','close_usd','source'])
for d,v,s in rows: w.writerow([d, ('%.6g'%v) if v<1 else ('%.2f'%v), s])
