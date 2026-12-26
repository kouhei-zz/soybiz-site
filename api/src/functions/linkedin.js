const {app}=require("@azure/functions");
const crypto=require("node:crypto");
const {linkedinText}=require("../lib/linkedin-format");
const ORIGIN="https://www.soy-biz.net",CALLBACK=ORIGIN+"/api/linkedin/callback",BACK="/blog/admin/",STATE="__Host-soybiz-li-state",SESSION="__Host-soybiz-li-session",LEDGER="https://api.github.com/repos/kouhei-zz/soybiz-site/contents/.github/soybiz-linkedin-deliveries.json";
const json=(status,data,headers={})=>({status,jsonBody:data,headers:{"Cache-Control":"no-store",...headers}});
const redirect=(location,headers={})=>({status:302,headers:{"Cache-Control":"no-store",Location:location,...headers}});
const ready=()=>Boolean(process.env.LINKEDIN_CLIENT_ID&&process.env.LINKEDIN_CLIENT_SECRET&&process.env.BLOG_WRITE_TOKEN);
function admin(req){try{const p=JSON.parse(Buffer.from(req.headers.get("x-ms-client-principal")||"","base64").toString("utf8"));return p.identityProvider==="github"&&String(p.userDetails||"").toLowerCase()==="kouhei-zz"&&p.userRoles?.includes("blog_admin")}catch{return false}}
function key(){return crypto.createHmac("sha256",process.env.LINKEDIN_CLIENT_SECRET).update("SOY Biz LinkedIn browser sessions v1").digest()}
function seal(value,kind){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key(),iv);cipher.setAAD(Buffer.from(kind));const data=Buffer.concat([cipher.update(JSON.stringify(value),"utf8"),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString("base64url")}
function open(value,kind){try{const b=Buffer.from(value||"","base64url"),d=crypto.createDecipheriv("aes-256-gcm",key(),b.subarray(0,12));d.setAAD(Buffer.from(kind));d.setAuthTag(b.subarray(12,28));const p=JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString("utf8"));return p.exp>Date.now()?p:null}catch{return null}}
function cookieValue(req,name){return (req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)||""}
function cookie(name,value,maxAge){return name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+Math.max(0,Math.floor(maxAge))}
function session(req){if(!ready())return null;return open(cookieValue(req,SESSION),"session")}
function accountKey(s){return crypto.createHmac("sha256",key()).update("account:"+s.sub).digest("hex")}
const safeId=id=>typeof id==="string"&&/^[a-z0-9-]{1,64}$/.test(id);
const safeSub=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
function scopes(){return "openid profile w_member_social"}
async function timed(url,options={},ms=5000){return fetch(url,{...options,signal:AbortSignal.timeout(ms)})}
function ghHeaders(){return {Authorization:"Bearer "+process.env.BLOG_WRITE_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"SOY-Biz-CMS","Content-Type":"application/json"}}
async function getLedger(){const r=await timed(LEDGER+"?ref=main",{headers:ghHeaders()});if(!r.ok)throw Error("ledger read");const f=await r.json();const records=JSON.parse(Buffer.from(f.content,"base64").toString("utf8"));if(!records||typeof records!=="object"||Array.isArray(records))throw Error("ledger malformed");return {sha:f.sha,records}}
async function putLedger(f,message){const raw=JSON.stringify(f.records,null,2);if(Buffer.byteLength(raw)>750000)throw Error("ledger capacity");const r=await timed(LEDGER,{method:"PUT",headers:ghHeaders(),body:JSON.stringify({message,branch:"main",sha:f.sha,content:Buffer.from(raw).toString("base64")})});return r.ok}
async function claim(id,updatedAt){const f=await getLedger(),prior=Object.hasOwn(f.records,id)?f.records[id]:null;if(prior?.state==="sent")return {already:true,postId:prior.postId};if(prior&&prior.state!=="failed")return {uncertain:true};const attempt=crypto.randomUUID();f.records[id]={state:"pending",attempt,updatedAt};if(!await putLedger(f,"Reserve LinkedIn delivery"))return {conflict:true};return {attempt}}
async function complete(id,attempt,state,postId){try{const f=await getLedger(),prior=Object.hasOwn(f.records,id)?f.records[id]:null;if(prior?.attempt!==attempt)return false;f.records[id]={state,attempt,updatedAt:prior.updatedAt,at:new Date().toISOString(),...(postId?{postId}:{})};return await putLedger(f,"Record LinkedIn delivery")}catch{return false}}
async function connect(req){
 if(!ready())return json(503,{message:"LinkedInアプリの設定が必要です。"});
 const nonce=crypto.randomBytes(32).toString("base64url"),state=seal({nonce,exp:Date.now()+600000},"state");
 const u=new URL("https://www.linkedin.com/oauth/v2/authorization");u.search=new URLSearchParams({response_type:"code",client_id:process.env.LINKEDIN_CLIENT_ID,redirect_uri:CALLBACK,state:nonce,scope:scopes()}).toString();
 return redirect(u.href,{"Set-Cookie":cookie(STATE,state,600)});
}
async function callback(req){
 if(!ready())return redirect(BACK+"?linkedin=not-configured");
 const saved=open(cookieValue(req,STATE),"state"),received=req.query.get("state"),code=req.query.get("code");
 if(!saved||!received||saved.nonce!==received||!code||code.length>4096)return redirect(BACK+"?linkedin=auth-failed");
 try{const r=await timed("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:CALLBACK,client_id:process.env.LINKEDIN_CLIENT_ID,client_secret:process.env.LINKEDIN_CLIENT_SECRET})},10000);
 if(!r.ok)return redirect(BACK+"?linkedin=auth-failed");const token=await r.json(),ttl=Number(token.expires_in);if(!token.access_token||!Number.isFinite(ttl)||ttl<1)return redirect(BACK+"?linkedin=auth-failed");
 const info=await timed("https://api.linkedin.com/v2/userinfo",{headers:{Authorization:"Bearer "+token.access_token}});if(!info.ok)return redirect(BACK+"?linkedin=auth-failed");const p=await info.json();if(!safeSub(p.sub)||typeof p.name!=="string"||!p.name.trim())return redirect(BACK+"?linkedin=auth-failed");
 const t=Math.min(ttl,60*86400),value=seal({token:token.access_token,sub:p.sub,name:p.name.slice(0,120),exp:Date.now()+t*1000},"session");if(value.length>3500)return redirect(BACK+"?linkedin=auth-failed");
 return redirect(BACK+"?linkedin=connected",{"Set-Cookie":cookie(SESSION,value,t)});
 }catch{return redirect(BACK+"?linkedin=auth-failed")}
}
async function share(req,s){
 if(!s)return json(422,{message:"LinkedInに再接続してください。"});
 let p;try{const raw=await req.text();if(Buffer.byteLength(raw)>16000)return json(413,{message:"投稿内容が大きすぎます。"});p=JSON.parse(raw)}catch{return json(400,{message:"投稿内容が不正です。"})}
 if(!safeId(p?.id)||typeof p.updatedAt!=="string"||!Number.isFinite(Date.parse(p.updatedAt))||p.accountKey!==accountKey(s)||typeof p.approvedText!=="string"||p.approvedText.length>3000)return json(400,{message:"投稿先または承認済みの内容が一致しません。"});
 let article;try{const response=await timed(ORIGIN+"/blog/posts.json?check="+Date.now(),{headers:{"Cache-Control":"no-cache"}});if(!response.ok)throw Error();const list=await response.json();article=list.find(x=>x.id===p.id&&x.updatedAt===p.updatedAt)}catch{return json(503,{message:"Journalの公開状況を確認できません。"})}
 if(!article)return json(409,{message:"Journalへの反映待ちです。公開後に再開してください。"});
 const text=linkedinText(article);if(text!==p.approvedText)return json(409,{message:"公開記事と承認した投稿内容が一致しません。LinkedInへの投稿は中止しました。"});
 let claimed;try{claimed=await claim(p.id,p.updatedAt)}catch{return json(503,{message:"投稿管理情報を確認できません。LinkedInには送信していません。"})}
 if(claimed.already)return json(200,{already:true,postId:claimed.postId||null});
 if(claimed.uncertain)return json(409,{uncertain:true,message:"この記事のLinkedIn投稿は実行済みか処理中の可能性があります。重複防止のため再送信せず、LinkedInの投稿一覧を確認してください。"});
 if(claimed.conflict)return json(409,{message:"別の更新処理中です。LinkedInへは送信していません。再開してください。"});
 const {attempt}=claimed,url=ORIGIN+"/blog/?post="+encodeURIComponent(p.id);
 const payload={author:"urn:li:person:"+s.sub,lifecycleState:"PUBLISHED",specificContent:{"com.linkedin.ugc.ShareContent":{shareCommentary:{text},shareMediaCategory:"ARTICLE",media:[{status:"READY",originalUrl:url,title:{text:String(article.title).slice(0,140)},description:{text:String(article.body).slice(0,180)}}]}},visibility:{"com.linkedin.ugc.MemberNetworkVisibility":"PUBLIC"}};
 let response;try{response=await timed("https://api.linkedin.com/v2/ugcPosts",{method:"POST",headers:{Authorization:"Bearer "+s.token,"Content-Type":"application/json","X-Restli-Protocol-Version":"2.0.0"},body:JSON.stringify(payload)},12000)}catch{await complete(p.id,attempt,"unknown");return json(502,{uncertain:true,message:"LinkedInからの応答を確認できません。重複防止のため再送せず、投稿一覧を確認してください。"})}
 if(response.status===201){const raw=response.headers.get("x-restli-id")||"",postId=/^urn:li:(?:share|ugcPost):\d+$/.test(raw)?raw:null;const recorded=await complete(p.id,attempt,"sent",postId);return json(200,{posted:true,postId,recorded})}
 const definite=response.status>=400&&response.status<500&&![408,409].includes(response.status);await complete(p.id,attempt,definite?"failed":"unknown");return json(definite?422:502,{uncertain:!definite,message:definite?(response.status===401||response.status===403?"LinkedInの投稿権限を確認し、再接続してください。Journalには公開済みです。":"LinkedInが投稿を受け付けませんでした。Journalは公開済みです。"):"LinkedInの投稿結果が不明です。重複防止のため投稿一覧を確認してください。"});
}
app.http("linkedin",{methods:["GET","POST"],authLevel:"anonymous",route:"linkedin/{action}",handler:async req=>{
 if(!admin(req))return json(403,{message:"管理者権限が必要です。"});
 const action=req.params.action;if(req.method==="GET"){if(action==="status"){const s=session(req);return json(200,{configured:ready(),connected:!!s,...(s?{name:s.name,expiresAt:new Date(s.exp).toISOString(),accountKey:accountKey(s)}:{})})}if(action==="connect")return connect(req);if(action==="callback")return callback(req);return json(404,{message:"不明な操作です。"})}
 if(req.headers.get("origin")!==ORIGIN||!String(req.headers.get("content-type")||"").startsWith("application/json"))return json(403,{message:"許可されていないリクエストです。"});
 if(action==="disconnect")return json(200,{connected:false},{"Set-Cookie":cookie(SESSION,"",0)});
 if(action==="share")return share(req,session(req));return json(404,{message:"不明な操作です。"})
}});
