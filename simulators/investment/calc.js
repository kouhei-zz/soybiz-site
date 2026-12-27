(function(g){"use strict";
function pv(cf,r,t){return cf/Math.pow(1+r,t)}
function npv(invest,flows,r){return flows.reduce((total,cf,i)=>total+pv(cf,r,i+1),-invest)}
function irr(invest,flows){
 if(!(invest>0)||flows.some(x=>x<0)||!flows.some(x=>x>0))return null;
 let lo=-.999999,hi=1;while(npv(invest,flows,hi)>0&&hi<100000)hi=hi*2+1;
 if(npv(invest,flows,lo)<0||npv(invest,flows,hi)>0)return null;
 for(let i=0;i<100;i++){const mid=(lo+hi)/2;if(npv(invest,flows,mid)>0)lo=mid;else hi=mid}
 return(lo+hi)/2
}
function model(s){const dep=s.invest/s.years;const t=s.tax/100;const base=Array.from({length:s.years},(_,i)=>s.custom?s.values[i]:s.cf);const operating=base.map(v=>s.taxmode?v*(1-t)+dep*t:v);const salvage=s.taxmode?s.salvage*(1-t):s.salvage;const flows=operating.map((v,i)=>v+(i===s.years-1?salvage:0));return {dep,operating,salvage,flows,npv:npv(s.invest,flows,s.rate/100),irr:irr(s.invest,flows),pvs:flows.map((v,i)=>pv(v,s.rate/100,i+1))}}
const api={pv,npv,irr,model};if(typeof module!=="undefined")module.exports=api;else g.Finance=api;
})(globalThis);
