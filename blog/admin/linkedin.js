const $=id=>document.getElementById(id),KEY="soybiz-linkedin-pending-v1";
let state={configured:false,connected:false},busy=false,articleFn=()=>({}),onStatus=()=>{};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function linkedinText(p){
 const url="https://www.soy-biz.net/blog/?post="+encodeURIComponent(p.id),title=String(p.title||"").trim(),body=String(p.body||"").replace(/\r\n?/g,"\n").trim(),head=title+"\n\n",tail="\n\n"+url;
 const budget=Math.max(0,3000-head.length-tail.length);let text=body;if(body.length>budget){let cut="";for(const ch of body){if(cut.length+ch.length>budget-1)break;cut+=ch}text=cut.trimEnd()+"…"}
 return head+text+tail;
}
function pending(){try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch{return null}}
function keep(p){try{if(p)localStorage.setItem(KEY,JSON.stringify(p));else localStorage.removeItem(KEY);return true}catch{return false}}
function progress(t){$("linkedinProgress").textContent=t;onStatus(t)}
function paint(){
 const p=pending(),selected=$("linkedinAlso").checked&&state.connected;
 $("linkedinStatus").textContent=state.configured?(state.connected?"接続済み："+state.name+"（個人プロフィール）":"LinkedInに接続してください。"):"LinkedIn APIの初期設定が必要です。通常のJournal公開は利用できます。";
 $("linkedinConnect").hidden=!state.configured||state.connected;$("linkedinDisconnect").hidden=!state.connected;
 $("linkedinOption").hidden=!state.connected;$("linkedinAlso").disabled=busy||!state.connected||!!p;
 $("linkedinPreview").hidden=!selected;$("linkedinText").value=selected?linkedinText(articleFn()):"";
 $("linkedinPending").hidden=!p;if(p)$("linkedinPendingInfo").textContent="Journal公開済み／LinkedIn投稿保留："+p.title+"（"+p.name+"）";
 $("linkedinResume").disabled=busy||!state.connected||!p||p.accountKey!==state.accountKey;
 $("linkedinDismiss").disabled=busy;$("linkedinDisconnect").disabled=busy;
}
async function check(){try{const r=await fetch("/api/linkedin/status",{cache:"no-store"});if(!r.ok)throw Error();state=await r.json()}catch{state={configured:false,connected:false}}paint();return state}
export function updateLinkedIn(){if(!busy)paint()}
export function initLinkedIn(getArticle,status){articleFn=getArticle;onStatus=status;$("linkedinAlso").onchange=()=>{paint();if($("linkedinAlso").checked)$("publish").textContent="Journal・LinkedInに公開";else $("publish").textContent="サーバーへ公開"};$("linkedinResume").onclick=async()=>{const p=pending();if(!p||busy)return;await check();if(!state.connected||p.accountKey!==state.accountKey){progress("投稿先のLinkedInアカウントに再接続してください。");return}if(!confirm("公開済みの記事「"+p.title+"」を "+p.name+" のLinkedIn個人プロフィールへ投稿しますか？"))return;const wasDisabled=$("publish").disabled;$("publish").disabled=true;try{await deliver(p)}finally{$("publish").disabled=wasDisabled}};$("linkedinDismiss").onclick=()=>{if(!busy&&confirm("LinkedInの保留を解除しますか？Journalの記事は残ります。LinkedInですでに投稿済みの場合も削除されません。")){keep(null);progress("保留を解除しました。");paint()}};$("linkedinDisconnect").onclick=async()=>{if(!confirm("この端末のLinkedIn接続を解除しますか？"))return;try{const r=await fetch("/api/linkedin/disconnect",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});if(!r.ok)throw Error();$("linkedinAlso").checked=false;$("publish").textContent="サーバーへ公開";await check();progress("この端末のLinkedIn接続を解除しました。")}catch{progress("接続解除に失敗しました。")}};
 void check().then(()=>{const q=new URLSearchParams(location.search).get("linkedin");if(q==="connected"&&state.connected)progress("LinkedIn接続完了。表示されている投稿先を確認してください。");else if(q==="auth-failed")progress("LinkedInの認可に失敗しました。アプリ設定を確認して再接続してください。");if(q)history.replaceState(null,"",location.pathname)});
}
export async function linkedApproval(article){
 if(!$("linkedinAlso").checked)return null;
 if(pending())throw Error("LinkedInの保留中の記事があります。先に再開または保留を解除してください。");
 const selected=state.accountKey;await check();if(!state.connected||!selected||selected!==state.accountKey)throw Error("LinkedInへの接続または投稿先が変わりました。確認し直してください。");
 const approvedText=linkedinText(article);$("linkedinText").value=approvedText;
 return {id:article.id,title:article.title,accountKey:state.accountKey,name:state.name,approvedText};
}
export function setLinkedInBusy(flag){busy=flag;paint()}
export async function afterJournal(approval,updatedAt){
 if(!approval)return;
 if(!updatedAt){progress("Journalは保存済みですが、公開版を特定できません。LinkedInには送信していません。");return}
 const p={...approval,updatedAt};if(!keep(p)){progress("Journalは保存済みですが、保留情報を保存できません。LinkedInへの投稿は行っていません。");return}
 $("linkedinAlso").checked=false;$("publish").textContent="サーバーへ公開";await deliver(p);
}
async function deliver(p){
 busy=true;paint();$("linkedinResult").hidden=true;try{
 progress("Journalの本番反映を待機中です。ページを開いたままお待ちください…");
 const deadline=Date.now()+240000;let match=false;
 while(Date.now()<deadline){try{const r=await fetch("/blog/posts.json?check="+Date.now(),{cache:"no-store"});if(r.ok){const a=(await r.json()).find(x=>x.id===p.id&&x.updatedAt===p.updatedAt);if(a){if(linkedinText(a)!==p.approvedText){progress("公開された記事内容が承認時と一致しません。LinkedInには投稿していません。");return}match=true;break}}}catch{}await wait(5000)}
 if(!match){progress("Journalの反映がまだ確認できません。後で「LinkedIn投稿を再開」を押してください。");return}
 progress("Journalへの反映を確認しました。LinkedInに投稿中です…");
 const r=await fetch("/api/linkedin/share",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:p.id,updatedAt:p.updatedAt,accountKey:p.accountKey,approvedText:p.approvedText})});let d;try{d=await r.json()}catch{throw Error("LinkedInの投稿結果を確認できません。重複防止のためLinkedInの投稿一覧を確認してください。")}
 if(!r.ok){progress(d.message||"LinkedInへの投稿に失敗しました。Journalは公開済みです。");return}
 if(d.posted||d.already){keep(null);progress(d.already?"このJournal記事はすでにLinkedIn投稿済みです。重複投稿はしていません。":"JournalとLinkedInの両方に投稿しました。");if(d.postId&&/^urn:li:(?:share|ugcPost):\d+$/.test(d.postId)){$("linkedinResult").href="https://www.linkedin.com/feed/update/"+encodeURIComponent(d.postId)+"/";$("linkedinResult").hidden=false;}}
 else progress("LinkedInの投稿結果が不明です。LinkedInの投稿一覧を確認してください。");
 }catch(e){progress(e.message||"LinkedIn投稿の結果を確認できません。Journalは公開済みです。")}finally{busy=false;paint()}
}
