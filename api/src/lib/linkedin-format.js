function linkedinText(p){
 const url="https://www.soy-biz.net/blog/?post="+encodeURIComponent(p.id),title=String(p.title||"").trim(),body=String(p.body||"").replace(/\r\n?/g,"\n").trim(),head=title+"\n\n",tail="\n\n"+url;
 const budget=Math.max(0,3000-head.length-tail.length);let text=body;if(body.length>budget){let cut="";for(const ch of body){if(cut.length+ch.length>budget-1)break;cut+=ch}text=cut.trimEnd()+"…"}
 return head+text+tail;
}
module.exports={linkedinText};