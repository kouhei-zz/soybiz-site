import {DEMO,localRead,getPosts,el,renderPost,sorted} from "./common.js?v=20261226-breaks";
import {getNotePosts,renderNoteCard} from "./note-feed.js?v=20261228-swr1";
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search),demo=params.get("demo")==="1",detail=params.get("post");
async function showEditorForAdmin(){try{const response=await fetch("/.auth/me",{cache:"no-store",credentials:"same-origin"});if(!response.ok)return;const {clientPrincipal:p}=await response.json();if(p?.identityProvider==="github"&&String(p.userDetails||"").toLowerCase()==="kouhei-zz"&&Array.isArray(p.userRoles)&&p.userRoles.includes("blog_admin"))$("editorLink").hidden=false}catch{/* Keep link hidden when authentication is unknown. */}}
void showEditorForAdmin();
window.addEventListener("pageshow",event=>{if(event.persisted){$("editorLink").hidden=true;void showEditorForAdmin()}});
let native=[],notes=[],nativeReady=false,noteReady=false;
if(demo)$("demo").hidden=false;
function allPosts(){let posts=[...native,...notes];if(demo){const local=localRead(DEMO,[]);posts=[...posts.filter(x=>!local.some(y=>y.id===x.id)),...local.map(p=>({...p,publishedAt:posts.find(x=>x.id===p.id)?.publishedAt||p.publishedAt,links:p.links?.length?p.links:posts.find(x=>x.id===p.id)?.links||[]}))]}return posts}
function render(){
 const posts=allPosts();
 if(detail){
  const post=posts.find(p=>p.id===detail);
  if(post){$("error").textContent="";$("catalog").hidden=true;$("detail").hidden=false;$("back").href=demo?"/blog/?demo=1":"/blog/";if(post.source==="note")renderNoteCard($("article"),post);else renderPost($("article"),post);document.title=post.title+" | SOY Biz"}
  else if(nativeReady&&(!detail.startsWith("note-")||noteReady)){$("detail").hidden=true;$("error").textContent="記事が見つかりません"}
  return;
 }
 const picked=$("category").value,cats=[...new Set(posts.map(p=>p.category))].sort();
 if(picked&&!cats.includes(picked))cats.push(picked);
 const choices=[...$("category").options].slice(1).map(o=>o.value);
 if(choices.join("\0")!==cats.join("\0")){$("category").replaceChildren(el("option","すべて"));$("category").options[0].value="";for(const c of cats){const o=el("option",c);o.value=c;$("category").append(o)}$("category").value=picked}
 const q=$("search").value.toLocaleLowerCase(),c=$("category").value;
 const rows=sorted(posts).filter(p=>(!c||p.category===c)&&[p.title,p.body,p.category,...p.tags].join(" ").toLocaleLowerCase().includes(q));
 $("count").textContent=rows.length+" 件";$("posts").replaceChildren();
 for(const p of rows){const card=el("article",undefined,"card");if(p.source==="note")renderNoteCard(card,p);else{renderPost(card,p,false);const a=el("a","記事を読む →");a.href="?"+new URLSearchParams({...demo?{demo:"1"}:{},post:p.id});card.append(a)}$("posts").append(card)}
 if(!rows.length)$("posts").append(el("p",nativeReady&&noteReady?"該当する記事はありません。":"記事を読み込み中…"));
}
function onNotes(v){
 document.documentElement.dataset.noteFeed=v.state;
 const status=$("noteStatus"),date=v.fetchedAt?new Date(v.fetchedAt).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}):"取得日時不明";
 status.textContent=v.refreshing?(v.rows.length?"noteの保存済み記事を表示中 · 最新記事を確認しています":"noteの最新記事を確認しています"):(["stale","snapshot"].includes(v.state)?"noteは保存済み記事を表示中（"+date+"）":v.state==="unavailable"?"note記事を取得できませんでした":"");
 status.hidden=!status.textContent;const changed=JSON.stringify(notes)!==JSON.stringify(v.rows),wasReady=noteReady;notes=v.rows;noteReady=!v.refreshing;if(changed||(wasReady!==noteReady&&(detail||!$("posts").querySelector(".card"))))render();
}
if(!detail){$("search").addEventListener("input",render);$("category").addEventListener("change",render)}
render();
// Native articles do not depend on a slow or unavailable external feed.
void getPosts().then(p=>{native=p;nativeReady=true;render()}).catch(()=>{nativeReady=true;$("error").textContent="通常記事を読み込めません";render()});
if(!detail||detail.startsWith("note-"))void getNotePosts(onNotes);else noteReady=true;
