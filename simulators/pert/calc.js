(function(g){"use strict";
const edges=[["A",1,2],["B",1,3],["C",2,3],["D",2,4],["E",3,4],["F",3,5],["G",4,5]];
const base={A:4,B:3,C:2,D:5,E:2,F:5,G:3};
function compute(durations){const e=edges.map(([name,from,to])=>({name,from,to,d:Number(durations[name])}));if(e.some(x=>!Number.isInteger(x.d)||x.d<1||x.d>12))throw new Error("日数は1〜12の整数");const E={1:0},L={};for(let n=2;n<=5;n++)E[n]=Math.max(...e.filter(x=>x.to===n).map(x=>E[x.from]+x.d));L[5]=E[5];for(let n=4;n>=1;n--)L[n]=Math.min(...e.filter(x=>x.from===n).map(x=>L[x.to]-x.d));
const tasks=e.map(x=>({...x,es:E[x.from],ef:E[x.from]+x.d,ls:L[x.to]-x.d,lf:L[x.to],slack:L[x.to]-E[x.from]-x.d}));const paths=[];function dfs(n,arr,d){if(n===5){paths.push({names:arr,days:d,critical:d===E[5]});return}for(const x of tasks.filter(x=>x.from===n))dfs(x.to,[...arr,x.name],d+x.d)}dfs(1,[],0);paths.sort((a,b)=>b.days-a.days||a.names.join("").localeCompare(b.names.join("")));return{E,L,days:E[5],tasks,paths,critical:tasks.filter(x=>x.slack===0).map(x=>x.name)}}
const api={edges,base,compute};if(typeof module!=="undefined")module.exports=api;else g.Pert=api;
})(globalThis);
