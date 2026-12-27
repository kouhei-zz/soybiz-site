import {el} from "./common.js?v=20261226-breaks";
const PREFIX="/kouhei_sakai/n/",HOST="note.com";
export function noteUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname===HOST&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith(PREFIX)&&/^n[0-9a-f]{6,32}$/.test(u.pathname.slice(PREFIX.length))?u.origin+u.pathname:null}catch{return null}}
function thumbUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="assets.st-note.com"&&!u.username&&!u.password&&!u.port?u.href:null}catch{return null}}
function validated(data){if(!Array.isArray(data))throw Error("Invalid note feed");return data.filter(p=>p?.source==="note"&&noteUrl(p.sourceUrl)&&typeof p.id==="string"&&typeof p.title==="string"&&typeof p.body==="string"&&Array.isArray(p.tags)&&Number.isFinite(Date.parse(p.publishedAt))).slice(0,25)}
async function fetchWithin(url,ms,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{const r=await fetch(url,{...options,signal:controller.signal});if(!r.ok)throw Error("Unavailable");const data=await r.json();return {r,data}}finally{clearTimeout(timer)}}
export async function getNotePosts(){
 try{const {r,data:raw}=await fetchWithin("/api/note-feed",7500);const data=validated(raw);document.documentElement.dataset.noteFeed=r.headers.get("X-Note-Feed-Status")||"live";return data}
 catch{try{const {data:raw}=await fetchWithin("/blog/note-posts.json",3500,{cache:"no-store"});const data=validated(raw);document.documentElement.dataset.noteFeed="snapshot";return data}catch{document.documentElement.dataset.noteFeed="unavailable";return []}}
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
