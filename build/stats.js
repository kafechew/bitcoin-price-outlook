const fs=require('fs');const M=require(process.argv[2]);
const rows=fs.readFileSync(process.argv[3],'utf8').trim().split('\n').slice(1).map(l=>{const[d,p]=l.split(',');return[d,+p]});
const S=M.makeSeries(rows);const last=S.day0+S.n-1;const P=d=>10**S.at(d);
const out={asOf:M.isoOf(last),price:P(last),cycles:[]};
for(let k=1;k<=4;k++){const h=M.HALVINGS[k],nx=M.HALVINGS[k+1];const end=Math.min(nx.day-1,last);
 let pk=h.day;for(let d=h.day;d<=Math.min(end,h.day+800);d++)if(S.at(d)>S.at(pk))pk=d;
 let tr=pk;for(let d=pk;d<=end;d++)if(S.at(d)<S.at(tr))tr=d;
 // prior bottom: min in 2 years before halving
 let pb=h.day-700;for(let d=h.day-700;d<h.day;d++)if(S.at(d)<S.at(pb))pb=d;
 out.cycles.push({halving:h.date,priceAtHalving:P(h.day),peak:M.isoOf(pk),peakPrice:P(pk),daysToPeak:pk-h.day,peakX:P(pk)/P(h.day),
  low:M.isoOf(tr),lowPrice:P(tr),peakToLowDays:tr-pk,drawdown:1-P(tr)/P(pk),lowDaysAfterHalving:tr-h.day,lowComplete:k<4?true:'so far',
  bottomBefore:M.isoOf(pb),bottomBeforePrice:P(pb),bottomToPeakX:P(pk)/P(pb),day972:k<4?{date:M.isoOf(h.day+972),price:P(h.day+972)}:null});}
out.daysSinceHalving=last-M.HALVINGS[4].day;out.daysToNext=M.HALVINGS[5].day-last;
out.fc={};for(const h of [90,180,365,out.daysToNext,730]){const f=M.forecast(S,last,h);const r=x=>Math.round(10**x);
 out.fc[h]={pl:[r(f.pl.at.lo),r(f.pl.at.mid),r(f.pl.at.hi)],ca:f.ca.at?[r(f.ca.at.lo),r(f.ca.at.mid),r(f.ca.at.hi)]:null,rh:[r(f.rh.at.lo),r(f.rh.at.mid),r(f.rh.at.hi)],bl:[r(f.bl.at.lo),r(f.bl.at.mid),r(f.bl.at.hi)],pUp:f.rh.pUp,analogs:f.ca.analogs.map(a=>[a.label,a.from,a.to,(10**a.raw-1)*100,(10**a.r-1)*100])};
 if(h===365){out.pl={a:f.pl.a,b:f.pl.b,phi:f.pl.phi,trendNow:10**f.pl.trend(last),resPct:f.pl.resPct}}}
console.log(JSON.stringify(out,null,1));
