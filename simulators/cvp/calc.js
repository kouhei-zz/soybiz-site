(function(g){"use strict";
const base={price:2000,variable:1200,fixed:80,qty:1500,target:40};
function compute(s){const p=s.price,v=s.variable,F=s.fixed*10000,q=s.qty,T=s.target*10000,c=p-v;const sales=p*q,vc=v*q,cm=c*q,profit=cm-F,cmRatio=c/p,be=c>0?F/c:null,beQty=be===null?null:Math.ceil(be-1e-10),beSales=be===null?null:be*p,safety=beSales!==null&&sales>0?(sales-beSales)/sales:null;const ideal=c>0?(F+T)/c:null,targetQty=ideal===null?null:Math.ceil(ideal-1e-10),targetSales=targetQty===null?null:targetQty*p;return {p,v,F,q,T,c,sales,vc,cm,profit,cmRatio,be,beQty,beSales,safety,ideal,targetQty,targetSales,cost:vc+F}}
const api={base,compute};if(typeof module!=="undefined")module.exports=api;else g.CVP=api;
})(globalThis)
