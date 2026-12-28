import {el} from "./common.js?v=20261226-breaks";
const PREFIX="/kouhei_sakai/n/",HOST="note.com";
export function noteUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname===HOST&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith(PREFIX)&&/^n[0-9a-f]{6,32}$/.test(u.pathname.slice(PREFIX.length))?u.origin+u.pathname:null}catch{return null}}
function thumbUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="assets.st-note.com"&&!u.username&&!u.password&&!u.port?u.href:null}catch{return null}}
// Public note data only. The authoritative freshness clock is the API's fetchedAt,
// not the time that a cached response happens to be received by this browser.
export const NOTE_TTL=15*60*1000;
export const NOTE_CACHE_KEY="soybiz-note-feed-v2";
function validated(data){
 if(!Array.isArray(data)||data.length>25||!data.every(p=>p?.source==="note"&&p.category==="note"&&noteUrl(p.sourceUrl)&&typeof p.id==="string"&&typeof p.title==="string"&&typeof p.body==="string"&&Array.isArray(p.tags)&&p.tags.every(t=>typeof t==="string")&&Number.isFinite(Date.parse(p.publishedAt))))throw Error("Invalid note feed");
 return data;
}
async function fetchWithin(url,ms,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{const r=await fetch(url,{...options,signal:controller.signal});if(!r.ok)throw Error("Unavailable");const data=await r.json();return {r,data}}finally{clearTimeout(timer)}}
function timestamp(value,now){const t=Date.parse(value);return Number.isFinite(t)&&t<=now+5000?t:null}
function browserStorage(){try{return globalThis.localStorage}catch{return null}}
function readSaved(storage,now){try{const v=JSON.parse(storage?.getItem(NOTE_CACHE_KEY)||"null");if(v?.version!==2||timestamp(v.fetchedAt,now)===null)return null;return {rows:validated(v.rows),fetchedAt:v.fetchedAt}}catch{return null}}
function writeSaved(storage,v){try{storage?.setItem(NOTE_CACHE_KEY,JSON.stringify({version:2,rows:v.rows,fetchedAt:v.fetchedAt}))}catch{/* Storage blocked or full: keep the current in-memory results. */}}
export async function getNotePosts(onUpdate,{storage=browserStorage(),now=Date.now,request=fetchWithin}={}){
 let best=readSaved(storage,now()),finished=false,refreshFailed=false;
 const emit=(state,refreshing=false)=>onUpdate({rows:best?.rows||[],fetchedAt:best?.fetchedAt||null,state,refreshing});
 if(best&&now()-Date.parse(best.fetchedAt)<NOTE_TTL){emit("local");return}
 // For a cold visit the static snapshot and live request are independent.
 // A late static response must never replace a more recent successful feed.
 if(best)emit("local",true);else emit("loading",true);
 const snapshot=best?Promise.resolve():request("/blog/note-posts.json",3500).then(({data})=>{
  if(!best&&!finished){best={rows:validated(data),fetchedAt:null};emit("snapshot",true)}
  else if(!best&&refreshFailed){best={rows:validated(data),fetchedAt:null};emit("snapshot")}
 }).catch(()=>{});
 try{
  const {r,data}=await request("/api/note-feed",7500);
  const rows=validated(data),fetchedAt=r.headers.get("X-Note-Feed-Fetched-At"),status=r.headers.get("X-Note-Feed-Status"),t=timestamp(fetchedAt,now());
  if(t===null||!["live","cache","stale"].includes(status))throw Error("Invalid response timestamp");
  if(status==="stale"||now()-t>=NOTE_TTL){
   if(!best||!best.fetchedAt||t>Date.parse(best.fetchedAt))best={rows,fetchedAt};
   throw Error("Refresh unavailable");
  }
  if(best?.fetchedAt&&t<Date.parse(best.fetchedAt))throw Error("Older response");
  best={rows,fetchedAt};writeSaved(storage,best);finished=true;emit(status);
 }catch{
  refreshFailed=true;finished=true;
  await snapshot;
  emit(best?(best.fetchedAt?"stale":"snapshot"):"unavailable");
 }
}
export function renderNoteCard(root,p){
 const url=noteUrl(p.sourceUrl);if(!url)return;const dt=new Date(p.publishedAt);
 root.replaceChildren();root.append(el("p","note · "+dt.toLocaleString("ja-JP",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}),"meta"));
 root.append(el("h2",p.title));
 const a=el("a"),src=thumbUrl(p.thumbnail);a.href=url;a.setAttribute("aria-label",p.title+"（noteで読む）");a.className="note-image-link";
 if(src){const img=el("img");img.src=src;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.className="note-thumb";img.addEventListener("error",()=>a.remove());a.append(img);root.append(a)}
 if(p.body)root.append(el("p",p.body,"post-summary note-excerpt"));
 const more=el("a","noteで続きを読む →","note-read-link");more.href=url;root.append(more);
}
