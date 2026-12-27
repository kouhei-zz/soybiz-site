'use strict';
window.Study=(()=>{
const $=id=>document.getElementById(id),fmt=(v,n=1)=>Number.isFinite(v)?v.toLocaleString('ja-JP',{maximumFractionDigits:n}):'—';
const html=(id,text)=>$(id).innerHTML=text;
const metric=(label,value,warn=false)=>'<div class="metric"><span>'+label+'</span><strong'+(warn?' class="warn"':'')+'>'+value+'</strong></div>';
function metrics(pairs){html('metrics',pairs.map(p=>metric(...p)).join(''));html('live',pairs.slice(0,2).map(([l,v])=>'<div><span>'+l+'</span><strong>'+v+'</strong></div>').join(''))}
function slider(id,label,min,max,step,value,unit=''){return '<div class="slider"><label for="'+id+'">'+label+' <output id="'+id+'Out">'+fmt(value,2)+unit+'</output></label><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><div class="ends"><span>'+fmt(min,2)+unit+'</span><span>'+fmt(max,2)+unit+'</span></div></div>'}
function bind(id,unit,onchange){const el=$(id);function apply(){const n=Number(el.value);$(id+'Out').textContent=fmt(n,2)+unit;onchange(n)}el.addEventListener('input',apply)}
function presets(cases,apply){html('presets',cases.map((c,i)=>'<button data-case="'+i+'" type="button" aria-pressed="'+(i===0)+'">'+c[0]+'</button>').join(''));$('presets').addEventListener('click',e=>{const b=e.target.closest('[data-case]');if(!b)return;for(const x of $('presets').querySelectorAll('button'))x.setAttribute('aria-pressed',x===b);apply(Number(b.dataset.case))})}
function clearPreset(){for(const x of $('presets').querySelectorAll('button'))x.setAttribute('aria-pressed','false')}
function tabQuiz(questions){let i=0,score=0,answered=false;
function render(){if(i===questions.length){$('progress').textContent='結果';html('quizBody','<h4>'+score+' / '+questions.length+' 問正解</h4><p>間違えた論点をシミュレーションで再確認しましょう。</p>');html('quizActions','<button id="restartQuiz" class="primary">もう一度挑戦</button>');$('restartQuiz').onclick=()=>{i=0;score=0;render()};return}answered=false;const [q,options,answer,why]=questions[i];$('progress').textContent=(i+1)+' / '+questions.length+' 問';html('quizBody','<h4>'+q+'</h4>'+options.map((s,n)=>'<button type="button" class="option" data-answer="'+n+'">'+s+'</button>').join('')+'<p id="feedback" aria-live="polite"></p>');html('quizActions','<button class="primary" id="nextQuiz" disabled>'+(i===questions.length-1?'結果を見る':'次の問題')+'</button>');$('quizBody').querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{if(answered)return;answered=true;const correct=Number(b.dataset.answer)===answer;score+=Number(correct);$('quizBody').querySelectorAll('[data-answer]').forEach(x=>{x.disabled=true;if(Number(x.dataset.answer)===answer)x.classList.add('correct')});if(!correct)b.classList.add('wrong');$('feedback').className='feedback';$('feedback').textContent=(correct?'正解！ ':'不正解。 ')+why;$('nextQuiz').disabled=false});$('nextQuiz').onclick=()=>{i++;render()}}
function tab(quiz){$('quizPanel').hidden=!quiz;$('simPanel').hidden=quiz;$('quizTab').setAttribute('aria-pressed',quiz);$('simTab').setAttribute('aria-pressed',!quiz)}
$('simTab').onclick=()=>tab(false);$('quizTab').onclick=()=>tab(true);render()}
function line(x1,y1,x2,y2,color='#a6b4c3',extra=''){return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" '+extra+'/>'}
function txt(x,y,t,extra=''){return '<text x="'+x+'" y="'+y+'" font-size="14" '+extra+'>'+t+'</text>'}
function svg(content,w=560,h=300){return '<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="計算結果のグラフ">'+content+'</svg>'}
function rect(x,y,w,h,color,extra=''){return '<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" fill="'+color+'" '+extra+'/>'}
function chart(title,content,note){$('chartTitle').textContent=title;html('chart',content);$('chartNote').textContent=note}
return {$,fmt,html,metrics,slider,bind,presets,clearPreset,tabQuiz,line,txt,svg,rect,chart};
})();