import {el} from "./common.js?v=20261226-breaks";
const PREFIX="/kouhei_sakai/n/",HOST="note.com";
export function noteUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname===HOST&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith(PREFIX)&&/^n[0-9a-f]{6,32}$/.test(u.pathname.slice(PREFIX.length))?u.origin+u.pathname:null}catch{return null}}
function thumbUrl(raw){try{const u=new URL(raw);return u.protocol==="https:"&&u.hostname==="assets.st-note.com"&&!u.username&&!u.password&&!u.port?u.href:null}catch{return null}}
export async function getNotePosts(){try{const r=await fetch("/blog/note-posts.json",{cache:"no-store"});if(!r.ok)return [];const data=await r.json();if(!Array.isArray(data))return [];return data.filter(p=>p?.source==="note"&&noteUrl(p.sourceUrl)&&typeof p.id==="string"&&typeof p.title==="string"&&typeof p.body==="string"&&Number.isFinite(Date.parse(p.publishedAt))).slice(0,25)}catch{return []}}
export function renderNoteCard(root,p){
 const url=noteUrl(p.sourceUrl);if(!url)return;const dt=new Date(p.publishedAt);
 root.replaceChildren();root.append(el("p","note · "+dt.toLocaleString("ja-JP",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}),"meta"));
 root.append(el("h2",p.title));
 const a=el("a"),src=thumbUrl(p.thumbnail);a.href=url;a.setAttribute("aria-label",p.title+"（noteで読む）");a.className="note-image-link";
 if(src){const img=el("img");img.src=src;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.className="note-thumb";img.addEventListener("error",()=>a.remove());a.append(img);root.append(a)}
 if(p.body)root.append(el("p",p.body,"post-summary note-excerpt"));
 const more=el("a","元記事(note)を読む →","note-read-link");more.href=url;root.append(more);
}
