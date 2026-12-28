'use strict';
// Only the owner's public, official note RSS. No arbitrary URLs, embeds or HTML go to clients.
const { SaxesParser } = require('saxes');
const { parseDocument } = require('htmlparser2');
const PROFILE = 'https://note.com/kouhei_sakai';
const FEED = PROFILE + '/rss';
const MAX_BYTES = 2_000_000;
const MEDIA = 'http://search.yahoo.com/mrss/';
const TTL = 900_000;
const RETRY = 30_000;
const STALE_MAX = 24 * 60 * 60 * 1000;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"'「」『』]+|\b(?:[a-z0-9-]+\.)+(?:com|net|jp|org|ms|io|co|me|app|ly|cloud)\/[^\s<>"'「」『』]*/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SECRET_RE = /(?:\b(?:access_token|refresh_token|client_secret|api[_-]?key|password|sig|signature)\s*[=:]\s*[^\s,;，。]+|\b(?:github_pat_|ghp_|gho_|sk-)[A-Za-z0-9_-]{12,}|\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]+)/gi;
function safeText(s) { return s.replace(URL_RE,'［リンクはnoteで確認］').replace(EMAIL_RE,'［連絡先はnoteで確認］').replace(SECRET_RE,'［非掲載］'); }
function truncate(s,n,ellipsis='') { const a=Array.from(s); return a.length>n?a.slice(0,n).join('')+ellipsis:s; }
function article(raw) {
  const u=new URL(raw);
  const match=/^\/kouhei_sakai\/n\/(n[0-9a-f]{6,32})$/.exec(u.pathname);
  if(u.protocol!=='https:'||u.hostname!=='note.com'||u.username||u.password||u.port||!match) throw Error('RSS article account mismatch');
  return {url:u.origin+u.pathname,id:match[1]};
}
function image(raw) {
  try { const u=new URL(raw); if(u.protocol==='https:'&&u.hostname==='assets.st-note.com'&&!u.username&&!u.password&&!u.port&&u.pathname&&raw.length<=2048){u.hash='';return u.href;} }catch{}
  return '';
}
const blockedTags=new Set(['figure','script','style','iframe','noscript','svg','object','video','audio']);
const breaks=new Set(['p','li','h1','h2','h3','h4','blockquote']);
function excerpt(html,url) {
  const parts=[]; const root=parseDocument(html,{decodeEntities:true});
  function visit(node,depth) {
    if(depth>64) return;
    if(node.type==='text'){parts.push(node.data);return;}
    const tag=node.name||'';
    const a=node.attribs||{};
    if(blockedTags.has(tag)||(tag==='a'&&(a.href||'').split('?')[0]===url)||(tag==='div'&&/fude-iframe-container|external-article-widget/.test(a.class||'')))return;
    if(tag==='br'||breaks.has(tag))parts.push('\n');
    if(tag==='li')parts.push('• ');
    for(const c of node.children||[])visit(c,depth+1);
    if(breaks.has(tag))parts.push('\n');
  }
  visit(root,0);
  const lines=parts.join('').replace(/\r/g,'').split('\n').map(s=>s.replace(/[ \t\u00a0]+/g,' ').trim()).filter(s=>!['続きをみる','続きを読む','続きを見る'].includes(s));
  return truncate(safeText(lines.join('\n').replace(/\n{3,}/g,'\n\n').trim()),1000,'…');
}
function parseRSS(xml) {
  if(typeof xml!=='string'||Buffer.byteLength(xml)>MAX_BYTES||/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml))throw Error('Unsupported XML');
  const p=new SaxesParser({xmlns:true});
  let stack=[],row=null,field=null,channelLink='',channelSeen=0;
  const items=[];
  const local=(t,name)=>t?.local===name&&!t.uri;
  const start=(name,depth,attr='')=>{field={name,depth,value:'',attr};};
  p.on('error',e=>{throw e;});
  p.on('doctype',()=>{throw Error('Unsupported XML');});
  p.on('opentag',t=>{
    stack.push(t);let d=stack.length;
    if(d>64)throw Error('Excessive XML nesting');
    if(field)throw Error('Unexpected nested RSS field');
    if(d===1&&!local(t,'rss'))throw Error('Not RSS');
    if(d===2&&local(t,'channel')){if(++channelSeen!==1)throw Error('Duplicate channel');}
    if(d===3&&local(stack[1],'channel')){
      if(local(t,'link'))start('channel',d);
      else if(local(t,'item')){row={};if(items.length>=100)throw Error('Too many RSS items');}
    }
    if(d===4&&row&&local(stack[2],'item')){
      const k=['title','link','guid','pubDate','description'].find(x=>local(t,x));
      if(k)start(k,d);
      else if(t.local==='thumbnail'&&t.uri===MEDIA)start('thumbnail',d,t.attributes.url?.value||'');
    }
  });
  function add(s){if(field)field.value+=s;}
  p.on('text',add);p.on('cdata',add);
  p.on('closetag',t=>{
    const d=stack.length;
    if(field&&field.depth===d){
      const v=field.value.trim()||field.attr;
      if(field.name==='channel'){if(channelLink)throw Error('Duplicate account link');channelLink=v;}else{if(Object.hasOwn(row,field.name))throw Error('Duplicate RSS field');row[field.name]=v;}
      field=null;
    }
    if(d===3&&row&&local(t,'item')){items.push(row);row=null;}
    stack.pop();
  });
  p.write(xml).close();
  if(channelSeen!==1||channelLink.replace(/\/$/,'')!==PROFILE)throw Error('RSS account mismatch');
  const rows=[],seen=new Set();
  for(const r of items){
    const a=article(r.link||'');
    if(article(r.guid||a.url).id!==a.id)throw Error('RSS GUID mismatch');
    if(seen.has(a.id))continue;
    seen.add(a.id);
    const title=truncate(safeText((r.title||'').trim()),200);
    if(!title)throw Error('Missing title');
    if(!/(?:[+-]\d{4}|GMT|UTC)$/.test(r.pubDate||''))throw Error('Missing timezone');
    const ms=Date.parse(r.pubDate);
    if(!Number.isFinite(ms))throw Error('Bad publication date');
    const publishedAt=new Date(ms).toISOString();
    const date=new Date(ms+9*3600000).toISOString().slice(0,10);
    rows.push({id:'note-'+a.id,title,category:'note',tags:['note'],date,publishedAt,body:excerpt(r.description||'',a.url),source:'note',sourceUrl:a.url,thumbnail:image(r.thumbnail||'')});
  }
  return rows.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,25);
}
async function fetchRSS(fetchImpl=fetch) {
  const r=await fetchImpl(FEED,{redirect:'error',signal:AbortSignal.timeout(4500),headers:{'User-Agent':'SOYBiz-Journal-RSS/2.0 (+https://www.soy-biz.net/)','Accept':'application/rss+xml, application/xml, text/xml','Cache-Control':'no-cache'}});
  if(r.status!==200||r.url!==FEED||!r.body)throw Error('RSS unavailable');
  if(Number(r.headers.get('content-length'))>MAX_BYTES)throw Error('RSS too large');
  const reader=r.body.getReader();let total=0;const chunks=[];
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES){await reader.cancel();throw Error('RSS too large');}chunks.push(Buffer.from(value));}
  }finally{reader.releaseLock();}
  return parseRSS(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
}
function createFeedCache({load=fetchRSS,now=Date.now,ttl=TTL,retry=RETRY,staleMax=STALE_MAX}={}) {
  let cached=null,pending=null,retryAt=0;
  const response=(status)=>({status,rows:cached.rows,fetchedAt:new Date(cached.time).toISOString(),maxAge:status==='stale'?0:Math.max(0,Math.min(900,Math.floor((cached.time+ttl-now())/1000)))});
  const stale=()=>{if(cached&&now()-cached.time<=staleMax)return response('stale');throw Error('RSS unavailable');};
  return async function get(){
    if(cached&&now()-cached.time<ttl)return response('cache');
    if(pending)return pending;
    if(now()<retryAt)return stale();
    pending=(async()=>{try{const rows=await load();cached={rows,time:now()};retryAt=0;return response('live');}catch{retryAt=now()+retry;return stale();}})();
    try{return await pending;}finally{pending=null;}
  };
}
module.exports={parseRSS,fetchRSS,createFeedCache,FEED,MAX_BYTES};
