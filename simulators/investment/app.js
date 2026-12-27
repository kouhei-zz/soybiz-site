"use strict";
const $=id=>document.getElementById(id),F=Finance;
const base={invest:1000,rate:8,years:5,cf:250,salvage:0,taxmode:false,tax:30,custom:false};
const presets={base,profit:{...base,cf:330},loss:{...base,rate:15,cf:200},tax:{...base,cf:350,salvage:100,taxmode:true}};
const fields=["invest","rate","years","cf","salvage","tax"];let values=[],activePreset="base";
const fmt=(n,d=1)=>new Intl.NumberFormat("ja-JP",{minimumFractionDigits:d,maximumFractionDigits:d}).format(Math.abs(n)<1e-8?0:n);
function read(){const s=Object.fromEntries(fields.map(k=>[k,Number($(k).value)]));s.taxmode=$("taxmode").checked;s.custom=$("custom").checked;s.values=values.slice(0,s.years);return s}
function choose(k){const s=presets[k];activePreset=k;fields.forEach(f=>$(f).value=s[f]);$("taxmode").checked=s.taxmode;$("custom").checked=false;values=Array(s.years).fill(s.cf);customInputs();render()}
function customInputs(){const years=Number($("years").value),cf=Number($("cf").value);while(values.length<years)values.push(cf);values.length=years;$("customBox").innerHTML=values.map((v,i)=>'<label class="customrow" for="v'+i+'">'+(i+1)+'年目 <input id="v'+i+'" type="number" min="0" max="10000" step="1" inputmode="decimal" value="'+v+'"></label>').join("");values.forEach((v,i)=>$("v"+i).addEventListener("input",e=>{const raw=e.target.valueAsNumber;if(Number.isFinite(raw)&&raw>=0&&raw<=10000){values[i]=raw;activePreset="";render()}}));values.forEach((v,i)=>$("v"+i).addEventListener("change",e=>{e.target.value=values[i]}))}
function render(){
 const s=read(),m=F.model(s),NPV=m.npv,IRR=m.irr;fields.forEach(f=>$(f+"Out").textContent=fmt(s[f],f==="rate"&&s[f]%1!==0?1:0));$("taxBox").hidden=!s.taxmode;$("customBox").hidden=!s.custom;$("cfLabel").firstChild.textContent=s.taxmode?"年間現金収支（税引前） ":"年間CF（税引後） ";
 document.querySelectorAll("[data-preset]").forEach(b=>b.classList.toggle("selected",b.dataset.preset===activePreset));
 $("npvOut").textContent=(NPV>0.05?"+":"")+fmt(NPV);$("irrOut").textContent=IRR===null?"算定なし":fmt(IRR*100,2);$("irrUnit").textContent=IRR===null?"正の将来CFが必要":"%";$("pvOut").textContent=fmt(m.pvs.reduce((a,b)=>a+b,0));
 const status=Math.abs(NPV)<.00001?"neutral":NPV>0?"good":"bad";
 $("mobileNPV").textContent=(NPV>0.05?"+":"")+fmt(NPV);$("mobileIRR").textContent=IRR===null?"なし":fmt(IRR*100,2)+"%";$("mobileDecision").textContent=status==="good"?"採択候補":status==="bad"?"棄却候補":"分岐点";$("decision").className="decision "+status;$("decisionTag").textContent=status==="good"?"採択候補":status==="bad"?"棄却候補":"損益分岐点";$("decisionTitle").textContent=status==="good"?"投資する価値あり":status==="bad"?"要求収益率を満たさない":"NPVはちょうど0";
 $("decisionText").textContent="現在価値合計 "+fmt(m.pvs.reduce((a,b)=>a+b,0))+"万円 − 初期投資 "+fmt(s.invest,0)+"万円。NPVの符号で判断します。";
 $("taxFormula").textContent="年間減価償却費 "+fmt(m.dep)+" 万円。税引後CF = 税引前現金収支 × (1 − "+s.tax+"%) ＋ 減価償却費 × "+s.tax+"%。売却時CFは "+fmt(m.salvage)+" 万円（売却益課税）。";
 let sum=0;$("rows").innerHTML='<tr><td>0年</td><td>'+fmt(-s.invest)+'</td><td>1.0000</td><td>'+fmt(-s.invest)+'</td><td>'+fmt(-s.invest)+'</td></tr>'+m.pvs.map((v,i)=>{sum+=v;return'<tr><td>'+(i+1)+'年</td><td>'+fmt(m.flows[i])+'</td><td>'+F.pv(1,s.rate/100,i+1).toFixed(4)+'</td><td>'+fmt(v)+'</td><td>'+fmt(sum-s.invest)+'</td></tr>'}).join("");
 $("foot").innerHTML='<tr><td colspan="4">正味現在価値（NPV）</td><td>'+fmt(NPV)+'</td></tr>';
 $("equation").textContent=fmt(sum)+" − "+fmt(s.invest,0)+" = "+fmt(NPV)+" 万円";
 drawCash(s,m);drawRate(s,m)
}
function drawCash(s,m){
 let max=Math.max(1,...m.flows,...m.pvs), w=640/s.years, y=v=>240-190*v/max;
 let html='<line x1="60" y1="240" x2="705" y2="240" stroke="#97a9b8"/><text x="12" y="22">万円</text>';
 for(let i=0;i<=4;i++){const val=max*i/4;html+='<line x1="60" y1="'+y(val)+'" x2="705" y2="'+y(val)+'" stroke="#d6e0e7"/><text x="54" y="'+(y(val)+5)+'" text-anchor="end">'+fmt(val,0)+'</text>'}
 const bw=Math.min(27,w*.30);
 m.flows.forEach((v,i)=>{const x=60+(i+.5)*w;html+='<rect x="'+(x-bw-1)+'" y="'+y(v)+'" width="'+bw+'" height="'+(240-y(v))+'" rx="3" fill="#80add0" stroke="#3e688b"/><rect x="'+(x+1)+'" y="'+y(m.pvs[i])+'" width="'+bw+'" height="'+(240-y(m.pvs[i]))+'" rx="3" fill="#09685f"/><text x="'+x+'" y="263" text-anchor="middle">'+(i+1)+'年</text>';if(s.years<=5)html+='<text x="'+(x+bw/2)+'" y="'+(y(m.pvs[i])-7)+'" text-anchor="middle" style="font-size:14px;font-weight:700">'+fmt(m.pvs[i],0)+'</text>'});
 $("cashChart").innerHTML=html;$("chartNote").textContent=s.rate===0?"割引率0%なら受取CFと現在価値は同額。":s.years+"年目の "+fmt(m.flows.at(-1))+"万円は、現在価値で "+fmt(m.pvs.at(-1))+"万円。"
}
function drawRate(s,m){
 const maxr=Math.max(30,s.rate,m.irr!==null&&m.irr>=0?Math.min(100,Math.ceil(m.irr*100/10)*10+5):0);const samples=Array.from({length:61},(_,i)=>[maxr*i/60,F.npv(s.invest,m.flows,maxr*i/6000)]);const lo=Math.min(0,...samples.map(v=>v[1])),hi=Math.max(0,...samples.map(v=>v[1]));const pad=Math.max(1,(hi-lo)*.08);const ymin=lo-pad,ymax=hi+pad;const x=r=>74+r/maxr*620,y=v=>242-(v-ymin)/(ymax-ymin)*197;
 let h='<text x="12" y="24">NPV (万円)</text><line x1="74" x2="694" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#526578" stroke-dasharray="6 5"/><text x="66" y="'+(y(0)+5)+'" text-anchor="end">0</text>';
 for(let i=0;i<=4;i++){const v=maxr*i/4;h+='<line x1="'+x(v)+'" x2="'+x(v)+'" y1="45" y2="242" stroke="#e0e8ed"/><text x="'+x(v)+'" y="270" text-anchor="middle">'+fmt(v,v%1?1:0)+'%</text>'}
 h+='<polyline fill="none" stroke="#09685f" stroke-width="4" points="'+samples.map(v=>x(v[0])+","+y(v[1])).join(" ")+'"/>';
 const ax=x(s.rate),ay=y(m.npv);h+='<line x1="'+ax+'" x2="'+ax+'" y1="'+ay+'" y2="242" stroke="#b36818" stroke-dasharray="5 4"/><circle cx="'+ax+'" cy="'+ay+'" r="7" fill="#b36818" stroke="white" stroke-width="2"/>';
 if(m.irr!==null&&m.irr>=0&&m.irr*100<=maxr){const ix=x(m.irr*100);h+='<circle cx="'+ix+'" cy="'+y(0)+'" r="7" fill="#fff" stroke="#09685f" stroke-width="3"/><text x="'+Math.max(105,Math.min(652,ix))+'" y="'+Math.max(32,y(0)-13)+'" text-anchor="middle" style="font-weight:700">IRR '+fmt(m.irr*100,1)+'%</text>'}
 $("rateChart").innerHTML=h;$("rateNote").textContent="● 現在の割引率 "+fmt(s.rate,1)+"%：NPV "+fmt(m.npv)+"万円。"+(m.irr===null?"正の将来CFがないためIRRなし。":m.irr<0?"IRRは負なのでグラフの左側（0%未満）にあります。":m.irr*100>maxr?"IRRは表示範囲外です。":"○ NPV=0の点がIRR。")
}
fields.forEach(k=>$(k).addEventListener("input",()=>{activePreset="";if(k==="years")customInputs();if(k==="cf"&&!$("custom").checked){values.fill(Number($("cf").value));customInputs()}render()}));["taxmode","custom"].forEach(k=>$(k).addEventListener("change",()=>{activePreset="";if(k==="custom"&&$("custom").checked){values=Array(Number($("years").value)).fill(Number($("cf").value));customInputs()}render()}));document.querySelectorAll("[data-preset]").forEach(b=>b.addEventListener("click",()=>choose(b.dataset.preset)));$("reset").onclick=()=>choose("base");
const qs=[
 {q:"1年後に110万円を受け取る。割引率10%のとき現在価値はいくら？",a:["99万円","100万円","110万円","121万円"],k:1,e:"110 ÷ 1.10 = 100万円。未来の金額を今の価値へ割り引きます。"},
 {q:"初期投資100万円、1年後60万円、2年後60万円、割引率10%のNPVはおよそいくら？",a:["−4.1万円","0万円","4.1万円","20万円"],k:2,e:"60 ÷ 1.1 + 60 ÷ 1.1² − 100 = 約4.1万円。単純合計ではなく現在価値を使います。"},
 {q:"税引前の年間現金収支200万円、年間減価償却費100万円、税率30%。税引後CFは？ 他の利益と通算可能とする。",a:["70万円","140万円","170万円","270万円"],k:2,e:"200 × 0.7 ＋ 100 × 0.3 = 170万円。減価償却費は現金支出ではなく、税負担を減らす効果があります。"},
 {q:"初期投資が1回、以後のCFが正の独立投資案。IRRが12%、要求収益率が8%なら？",a:["NPVは正となり採択候補","NPVは0","NPVは負となり棄却候補","IRRは必ず8%になる"],k:0,e:"IRRはNPVを0にする割引率。要求収益率8%は12%より低く、通常のキャッシュフローではNPVが正になります。"}];
let qi=0,pick=null,score=0,answered=false;
function quiz(){pick=null;answered=false;$("progress").textContent=(qi+1)+" / "+qs.length;$("checkAnswer").hidden=false;$("checkAnswer").disabled=true;$("nextQ").hidden=true;$("restart").hidden=true;let q=qs[qi];$("quizBody").innerHTML='<p class="question">'+q.q+'</p>'+q.a.map((a,i)=>'<button class="option" data-answer="'+i+'">'+String.fromCharCode(65+i)+'. '+a+'</button>').join("")+'<div id="feedback" class="feedback" hidden></div>';document.querySelectorAll("[data-answer]").forEach(b=>b.onclick=()=>{if(answered)return;pick=Number(b.dataset.answer);document.querySelectorAll("[data-answer]").forEach(x=>x.classList.toggle("active",x===b));$("checkAnswer").disabled=false})}
$("checkAnswer").onclick=()=>{if(pick===null||answered)return;answered=true;let q=qs[qi];const good=pick===q.k;if(good)score++;document.querySelectorAll("[data-answer]").forEach(b=>{b.disabled=true;if(Number(b.dataset.answer)===q.k)b.classList.add("correct");else if(Number(b.dataset.answer)===pick)b.classList.add("wrong")});$("feedback").hidden=false;$("feedback").innerHTML='<strong>'+(good?'正解！':'不正解。正解は '+String.fromCharCode(65+q.k))+'</strong><p>'+q.e+'</p>';$("checkAnswer").hidden=true;$("nextQ").textContent=qi===qs.length-1?"結果を見る":"次の問題";$("nextQ").hidden=false};
$("nextQ").onclick=()=>{qi++;if(qi<qs.length)quiz();else{$("progress").textContent="完了";$("quizBody").innerHTML='<p class="question">'+score+' / '+qs.length+' 問正解</p><p>'+(score===4?'投資評価の基本はばっちりです。':'間違えた論点をシミュレーターで動かしてから再挑戦しましょう。')+'</p>';$("nextQ").hidden=true;$("restart").hidden=false}};
$("restart").onclick=()=>{qi=0;score=0;quiz()};
function tab(which){const sim=which==="sim";$("simPanel").hidden=!sim;$("quizPanel").hidden=sim;$("simTab").classList.toggle("selected",sim);$("quizTab").classList.toggle("selected",!sim);$("simTab").setAttribute("aria-selected",sim);$("quizTab").setAttribute("aria-selected",!sim)}
$("simTab").onclick=()=>tab("sim");$("quizTab").onclick=()=>tab("quiz");choose("base");quiz();
