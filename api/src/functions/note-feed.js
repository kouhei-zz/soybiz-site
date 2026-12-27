const { app }=require('@azure/functions');
const {createFeedCache}=require('../lib/note-rss');
const getFeed=createFeedCache();
app.http('note-feed', {methods:['GET'],authLevel:'anonymous',route:'note-feed',handler:async()=>{
  try{const v=await getFeed();return {status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':v.status==='stale'?'no-store':'public, max-age='+v.maxAge,'X-Note-Feed-Status':v.status,'X-Note-Feed-Fetched-At':v.fetchedAt,'X-Content-Type-Options':'nosniff'},jsonBody:v.rows};}
  catch{return {status:503,headers:{'Cache-Control':'no-store','X-Note-Feed-Status':'unavailable','Retry-After':'30'},jsonBody:{error:'note RSS unavailable'}};}
}});
