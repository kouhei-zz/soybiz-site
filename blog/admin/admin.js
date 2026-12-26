import {DRAFT,DEMO,localRead,localWrite,getPosts,el,renderPost,safeImage,sorted,linksIn} from "../common.js?v=20261226-breaks";
import {hasDraftContent,sameArticleContent,hasPendingLinkUpgrade} from "./draft-state.js?v=20261226-breaks";
import {initLinkedIn,updateLinkedIn,linkedApproval,setLinkedInBusy,afterJournal} from "./linkedin.js?v=20261226-1";
const $=id=>document.getElementById(id),status=t=>$("status").textContent=t;let image="",id="",date="",publishedAt="",linkCards=[],posts=[],enabled=false,previewTimer,previewKey="",editorVersion=0,lookup=null,publishing=false;
const linkStatus=t=>$("linkStatus").textContent=t;const canonical=raw=>String(raw||"").split("#")[0];const currentUrls=()=>linksIn($("body").value).map(canonical);const currentCards=()=>linkCards.filter(x=>currentUrls().includes(canonical(x.url)));const missingImages=()=>currentUrls().filter(url=>!currentCards().some(x=>canonical(x.url)===url&&x.image));
function article(){return {id:id||crypto.randomUUID(),title:$("title").value.trim(),category:$("cat").value.trim(),tags:$("tags").value.split(/[,、]/).map(s=>s.trim()).filter(Boolean).slice(0,12),date:date||new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Tokyo"}),body:$("body").value,image,publishedAt,links:currentCards()}}
function paint(){const p=article();renderPost($("previewContent"),p);$("imagePreview").replaceChildren();if(safeImage(image)){const n=el("img");n.src=image;n.alt="選択画像";$("imagePreview").append(n)}updateLinkedIn()}
function fill(p={}){editorVersion++;clearTimeout(previewTimer);id=p.id||"";date=p.date||"";publishedAt=p.publishedAt||"";linkCards=p.links||[];previewKey="";lookup=null;linkStatus("");image=safeImage(p.image)?p.image:"";$("title").value=p.title||"";$("cat").value=p.category||"";$("tags").value=(p.tags||[]).join("、");$("body").value=p.body||"";$("image").value="";paint()}
function resetEditor(expected){try{const current=localRead(DRAFT,null);if(!expected||sameArticleContent(current,expected))localStorage.removeItem(DRAFT)}catch{}fill();$("existing").value=""}
function save(){try{const p=article();if(!hasDraftContent(p)){const old=localRead(DRAFT,null);if(!old||old.id===id)localStorage.removeItem(DRAFT);status("");return}id=p.id;date=p.date;localWrite(DRAFT,p);status("下書きをこの端末に保存しました。")}catch{status("端末内の保存領域が不足しています。")}}
function validate(){if(!$("form").reportValidity())return null;const p=article();if(!p.title||!p.category||!p.body.trim()){status("タイトル・カテゴリー・本文を入力してください。");return null}id=p.id;date=p.date;return p}
function list(){const local=localRead(DEMO,[]);$("localList").replaceChildren();$("existing").replaceChildren(el("option","選択してください"));$("existing").firstChild.value="";for(const p of sorted([...posts.filter(p=>!local.some(x=>x.id===p.id)),...local])){const o=el("option",p.title+(local.some(x=>x.id===p.id)?"（端末内）":""));o.value=p.id;$("existing").append(o)}for(const p of local){const row=el("div",undefined,"localrow"),a=el("a",p.title);a.href="/blog/?"+new URLSearchParams({demo:"1",post:p.id});const b=el("button","削除","secondary");b.type="button";b.onclick=()=>{if(confirm("この端末内のテスト記事を削除しますか？")){localWrite(DEMO,localRead(DEMO,[]).filter(x=>x.id!==p.id));list()}};row.append(a,b);$("localList").append(row)}if(!local.length)$("localList").append(el("p","まだテスト公開した記事はありません。"))}
async function refreshLinks(force=false){
 if(!enabled)return false;
 const version=editorVersion,body=$("body").value,key=currentUrls().join("|");
 if(!key){linkCards=[];previewKey="";linkStatus("");return true}
 if(lookup?.version===version&&lookup.key===key)return lookup.promise;
 if(!force&&key===previewKey&&!missingImages().length)return true;
 const still=()=>version===editorVersion&&currentUrls().join("|")===key;
 const job={version,key,promise:null};lookup=job;
 linkStatus("リンクのサムネイルを取得中…");
 job.promise=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const r=await fetch("/api/blog-link-preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body}),signal:controller.signal});
   if(!r.ok)throw Error("リンク取得エラー");const d=await r.json();
   if(!still()||!Array.isArray(d.links))return false;
   const previous=currentCards();
   linkCards=[...new Set(currentUrls())].map(url=>{const old=previous.find(x=>canonical(x.url)===url),next=d.links.find(x=>canonical(x.url)===url);return next?.image?next:old?.image?old:next||old}).filter(Boolean);
   previewKey=key;paint();save();
   linkStatus(missingImages().length?"一部のサムネイルは未取得です。公開時に再確認します。":"サムネイル情報の取得が完了しました。");return true;
  }catch{if(still())linkStatus("サムネイルを取得できませんでした。公開時に再試行します。");return false}
  finally{clearTimeout(timer);if(lookup===job)lookup=null}
 })();return job.promise;
}
function imageLoads(url){return new Promise(resolve=>{const img=new Image();let done=false;const timer=setTimeout(()=>finish(false),6000);function finish(ok){if(done)return;done=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(ok)}img.referrerPolicy="no-referrer";img.onload=()=>finish(img.naturalWidth>0);img.onerror=()=>finish(false);img.src=url})}
async function preparePublication(original){
 clearTimeout(previewTimer);const version=editorVersion,key=currentUrls().join("|"),unchanged=()=>version===editorVersion&&sameArticleContent(article(),original);
 if(!key)return unchanged()?{...article(),allowMissingThumbnails:false}:null;
 status("サムネイル取得を待っています。公開はまだ行っていません…");
 await refreshLinks(false);
 if(!unchanged())return null;
 if(missingImages().length){status("未取得のサムネイルを再取得しています…");await refreshLinks(true)}
 if(!unchanged())return null;
 status("サムネイル画像の読み込みを確認しています…");
 const cards=currentCards(),checks=await Promise.all(cards.filter(x=>x.image).map(async x=>[canonical(x.url),await imageLoads(x.image)]));
 if(!unchanged())return null;
 const missing=currentUrls().some(url=>!checks.some(([u,ok])=>u===url&&ok));
 return {...article(),allowMissingThumbnails:missing};
}
$("refreshLinks").onclick=()=>{if(!publishing)refreshLinks(true)};
$("form").addEventListener("submit",e=>e.preventDefault());$("form").addEventListener("input",()=>{paint();save();clearTimeout(previewTimer);previewTimer=setTimeout(()=>refreshLinks(),900)});$("new").onclick=()=>{if(!hasDraftContent(article())||confirm("新しい記事を作成しますか？現在の下書きは破棄されます。")){resetEditor();status("新規記事の入力を開始できます。")}};$("existing").onchange=()=>{const p=[...localRead(DEMO,[]),...posts].find(x=>x.id===$("existing").value);if(p){fill(p);save()}};
$("save").onclick=save;$("preview").onclick=()=>{paint();$("previewPanel").scrollIntoView({behavior:"smooth"})};$("removeImage").onclick=()=>{image="";$("image").value="";paint();save()};
$("image").onchange=async()=>{const version=editorVersion;try{const f=$("image").files[0];if(!f)return;if(f.size>20*1024*1024)throw Error("20MB以下の画像を選択してください。");const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();const c=document.createElement("canvas");const s=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));c.getContext("2d").drawImage(img,0,0,c.width,c.height);let out=c.toDataURL("image/jpeg",.8);for(let q=.65;out.length>240000&&q>=.15;q-=.15)out=c.toDataURL("image/jpeg",q);if(!safeImage(out))throw Error("画像が大きすぎます。小さい画像を選択してください。");if(version===editorVersion){image=out;paint();save()}}finally{URL.revokeObjectURL(url)}}catch(e){status(e.message||"画像を読み込めませんでした。JPEGまたはPNGをお試しください。")}};
$("testPublish").onclick=()=>{if(publishing)return;const p=validate();if(!p)return;try{const local=localRead(DEMO,[]);p.publishedAt=local.find(x=>x.id===p.id)?.publishedAt||p.publishedAt||new Date().toISOString();publishedAt=p.publishedAt;localWrite(DEMO,[p,...local.filter(x=>x.id!==p.id)]);resetEditor(p);list();status("端末内でテスト公開しました。ページ上部の「端末内テスト一覧」で確認できます。他の端末・サーバーには公開されません。")}catch{status("端末の保存領域が不足しています。")}};
$("publish").onclick=async()=>{const original=validate();if(!original||!enabled||publishing)return;publishing=true;$("publish").disabled=true;$("testPublish").disabled=true;$("refreshLinks").disabled=true;try{save();const p=await preparePublication(original);if(!p){status("公開前に記事が変更されたため中止しました。下書きを保持しました。");return}const approval=await linkedApproval(p);setLinkedInBusy(true);const prompt=p.allowMissingThumbnails?"一部のサムネイルを読み込めませんでした。取得済みの情報で公開しますか？キャンセルすると下書きのまま再取得できます。":"記事を共有サーバーへ公開しますか？記事は一般公開され、GitHubにも保存されます。";if(!confirm(prompt+(approval?"\n\nLinkedIn投稿先："+approval.name+"（個人プロフィール、一般公開）。表示した本文とJournalリンクも公開します。Journalの本番反映後に送信します。":""))){status("公開を中止しました。下書きは保持されています。");return}if(!sameArticleContent(article(),p)){status("記事が変更されたため公開を中止しました。");return}status("サーバーに記事を保存しています…");const r=await fetch("/api/blog-publish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p)});const data=await r.json();if(!r.ok)throw Error(data.message||"公開できません");const unchanged=sameArticleContent(article(),p);posts=[{...p,links:Array.isArray(data.links)?data.links:p.links,publishedAt:posts.find(x=>x.id===p.id)?.publishedAt||p.publishedAt||new Date().toISOString()},...posts.filter(x=>x.id!==p.id)];const pendingLinks=hasPendingLinkUpgrade(p,{links:data.links});if(unchanged&&!pendingLinks)resetEditor(p);list();status("GitHubに保存しました。Azureへの反映には時間がかかります。"+(pendingLinks?"一部リンク情報が未反映のため下書きを保持しました。":unchanged?"編集室を新規入力状態に戻しました。":"公開中に編集された内容は下書きとして保持しました。")+" コミット："+data.commit.slice(0,8));if(approval)await afterJournal(approval,data.updatedAt);}catch(e){status(e.message)}finally{setLinkedInBusy(false);publishing=false;$("publish").disabled=!enabled;$("testPublish").disabled=false;$("refreshLinks").disabled=false}};
const initialDraft=localRead(DRAFT,{});fill(initialDraft);try{posts=await getPosts();const already=posts.find(x=>sameArticleContent(x,initialDraft));if(already&&sameArticleContent(article(),initialDraft)){if(hasPendingLinkUpgrade(initialDraft,already)){status("取得したリンク情報がまだ公開されていません。サーバーへ公開すると反映されます。")}else{resetEditor(initialDraft);status("公開済みの記事を編集欄からクリアしました。既存記事の一覧から再編集できます。")}}}catch(e){status(e.message)}list();
try{const r=await fetch("/api/blog-publish",{cache:"no-store"});if(r.ok){const d=await r.json();enabled=d.ready===true} }catch{}$("publish").disabled=!enabled;$("access").textContent=enabled?"管理者として認証済み。サーバー公開が可能です。":"管理者認証・GitHub書込設定が未完了です。下書き保存と端末内テスト公開は利用できます。";if(enabled)refreshLinks();initLinkedIn(article,status);
