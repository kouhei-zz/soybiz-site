import { market } from './model.js';
const $=id=>document.getElementById(id);
let d=0,s=0,p=20,chosen='',msg='まず「りんごが流行」を試して、どの曲線が動くか見てみましょう。';
const scenarios={
 d:[15,0,25,'人気が出ると、同じ価格でも買いたい量が増えます。需要曲線が右へずれ、均衡価格と均衡数量がともに上がります。'],
 s:[0,-15,25,'収穫コストが上がると、同じ価格でも売りたい量が減ります。供給曲線が左へずれ、均衡価格は上がり、均衡数量は減ります。'],
 b:[15,15,20,'人気で需要が、豊作で供給が増えます。この設定では二つの効果がちょうど打ち消し合って、価格は同じ。数量だけが増えます。'],
 p:[0,0,28,'価格だけが上がると、同じ曲線上で需要量が減り、供給量は増えます。均衡そのものは変わりません。']
};
const qty=n=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1}).format(n);
const yen=n=>Math.round(n*100).toLocaleString('ja-JP')+'円';
const x=q=>53+382*q/115,y=p=>290-252*p/55;
const line=(x1,y1,x2,y2,attrs='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+attrs+'/>';
const t=(xx,yy,label,attrs='')=>'<text x="'+xx+'" y="'+yy+'" '+attrs+'>'+label+'</text>';
const dot=(a,b,r,fill)=>'<circle cx="'+x(a)+'" cy="'+y(b)+'" r="'+r+'" fill="'+fill+'" stroke="#fff" stroke-width="2"/>';
function render(){
 const m=market(d,s,p),pstar=m.price,qstar=m.quantity,qd=m.demand,qs=m.supply;
 let g=t(12,22,'価格（百円）','font-size="16" fill="#24394a"');
 for(let i=0;i<=100;i+=20){g+=line(x(i),y(0),x(i),y(55),'stroke="#dce6eb"')+t(x(i),310,i,'text-anchor="middle" font-size="16" fill="#486075"');}
 for(let i=10;i<=50;i+=10){g+=line(x(0),y(i),x(115),y(i),'stroke="#dce6eb"')+t(45,y(i)+5,i,'text-anchor="end" font-size="16" fill="#486075"');}
 g+=line(x(0),y(55),x(0),y(0),'stroke="#1d3647" stroke-width="2"')+line(x(0),y(0),x(115),y(0),'stroke="#1d3647" stroke-width="2"')+t(435,331,'数量（箱）','text-anchor="end" font-size="16" fill="#24394a"');
 const dl=k=>[x(80+k),y(0),x(0),y((80+k)/2)];
 const sl=k=>[x(20+k),y(0),x(75+k),y(55)];
 const before='stroke="#64798a" stroke-width="2" stroke-dasharray="6 5"';
 if(d)g+=line(...dl(0),before);
 if(s)g+=line(...sl(0),before);
 if(d||s)g+=dot(40,20,5,'#64798a');
 g+=line(...dl(d),'stroke="#174cb0" stroke-width="4"')+line(...sl(s),'stroke="#a83c23" stroke-width="4"');
 g+=t(x(5)+7,y((75+d)/2)-6,'D','font-size="18" font-weight="750" fill="#174cb0"')+t(x(71+s)+7,y(51)+6,'S','font-size="18" font-weight="750" fill="#a83c23"');
 g+=line(x(0),y(pstar),x(qstar),y(pstar),'stroke="#08614e" stroke-dasharray="3 4" stroke-width="1.4"')+line(x(qstar),y(pstar),x(qstar),y(0),'stroke="#08614e" stroke-dasharray="3 4" stroke-width="1.4"');
 if(Math.abs(pstar-p)>1e-4){g+=line(x(0),y(p),x(115),y(p),'stroke="#667388" stroke-dasharray="3 5"')+line(x(qd),y(p),x(qs),y(p),'stroke="#677786" stroke-width="3"')+dot(qd,p,5,'#174cb0')+dot(qs,p,5,'#a83c23');}
 g+=dot(qstar,pstar,6,'#08614e')+t(x(qstar)+9,y(pstar)-9,'E','font-size="17" font-weight="750" fill="#08614e"');
 $('plot').innerHTML=g;
 $('ep').textContent=yen(pstar);$('eq').textContent=qty(qstar)+'箱';
 $('dv').textContent=(d>0?'+':'')+d+'箱';$('sv').textContent=(s>0?'+':'')+s+'箱';$('pv').textContent=yen(p);
 const gap=qd-qs;const balance=Math.abs(gap)<1e-7;
 $('result').textContent=yen(p)+'での需要量は'+qty(qd)+'箱、供給量は'+qty(qs)+'箱。'+(balance?'需要と供給が一致しています。':gap>0?'需要超過 '+qty(gap)+'箱（品不足）。':'供給超過 '+qty(-gap)+'箱（売れ残り）。');
 $('plot').setAttribute('aria-label','需要は右下がり、供給は右上がり。均衡価格 '+yen(pstar)+'、均衡数量 '+qty(qstar)+'箱。'+$('result').textContent);
 $('story').textContent=msg;
 for(const btn of $('scenes').children)btn.setAttribute('aria-pressed',String(btn.dataset.case===chosen));
}
function set(a,b,c){d=a;s=b;p=c;$('d').value=d;$('s').value=s;$('p').value=p;render();}
for(const btn of $('scenes').children)btn.onclick=()=>{chosen=btn.dataset.case;const [a,b,c,n]=scenarios[chosen];msg=n;set(a,b,c);};
for(const id of ['d','s','p'])$(id).oninput=e=>{chosen='';const n=Number(e.target.value);if(id==='d'){d=n;msg='他の条件が同じなら、需要が増えると均衡価格も均衡数量も上がります。';} if(id==='s'){s=n;msg='他の条件が同じなら、供給が増えると均衡価格は下がり、均衡数量は増えます。';}if(id==='p'){p=n;msg='曲線は固定。青と赤の点が、設定した価格での需要量と供給量を示します。';}render();};
$('snap').onclick=()=>{chosen='';msg='緑の点 E が均衡。ここでは買いたい量と売りたい量が一致します。';set(d,s,market(d,s,p).price);};
$('reset').onclick=()=>{chosen='';msg='最初の市場に戻しました。別のケースを試せます。';set(0,0,20);};
const quiz=[
 ['りんご自体の価格が上がりました。需要曲線はどうなる？',['左へシフト','同じ曲線上で需要量が減る','右へシフト'],1,'りんご自体の価格変化は、曲線上の移動です。「需要量が減る」と「需要が減る」を区別しましょう。'],
 ['収穫コストだけが上がると、均衡価格と均衡数量は？',['価格も数量も上がる','価格は下がり、数量は増える','価格は上がり、数量は減る'],2,'供給曲線が左へ。需要曲線に沿って、交点が上・左に動きます。'],
 ['需要と供給がどちらも増えた場合、確実に言えることは？',['均衡価格が上がる','均衡数量が増える','均衡価格が変わらない'],1,'数量は増えます。価格が上がるか下がるかは、二つのシフトの大きさ次第です。'],
 ['りんごと代替関係にある梨の価格が上昇。りんごの需要は？',['需要曲線が右へずれる','需要曲線が左へずれる','需要曲線は変わらない'],0,'割高になった梨の代わりに、同じ価格でもりんごを買う人が増えます。']
];
let q=0;
function showQuiz(){const [question,answers,key,why]=quiz[q];$('question').textContent=(q+1)+' / '+quiz.length+'　'+question;$('answers').replaceChildren();$('feedback').textContent='';$('next').hidden=true;answers.forEach((a,i)=>{const b=document.createElement('button');b.type='button';b.textContent=a;b.setAttribute('aria-pressed','false');b.onclick=()=>{for(const v of $('answers').children)v.setAttribute('aria-pressed',String(v===b));$('feedback').textContent=(i===key?'正解。':'不正解。正解は「'+answers[key]+'」。')+why;$('next').hidden=false;};$('answers').append(b);});}
$('next').onclick=()=>{q=(q+1)%quiz.length;showQuiz();$('answers').firstElementChild.focus();};
render();showQuiz();

