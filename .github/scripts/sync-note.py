"""Only ingest note's official public RSS, not article pages or private APIs."""
import argparse
import datetime as dt
import email.utils
import json
import re
import sys
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

OWNER = "kouhei_sakai"
PROFILE = f"https://note.com/{OWNER}"
FEED = PROFILE + "/rss"
LIMIT = 2_000_000
TARGET = Path("blog/note-posts.json")
ARTICLE = re.compile(rf"/{OWNER}/n/(n[0-9a-f]{{6,32}})\Z")
MEDIA = "{http://search.yahoo.com/mrss/}thumbnail"
AGENT = "SOYBiz-Journal-RSS/1.0 (+https://www.soy-biz.net/)"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def fetch(url,limit=LIMIT):
    req=urllib.request.Request(url,headers={"User-Agent":AGENT,"Accept":"application/rss+xml, application/xml, text/xml, application/json","Cache-Control":"no-cache"})
    opener=urllib.request.build_opener(NoRedirect)
    with opener.open(req,timeout=20) as response:
        if response.status!=200 or response.url!=url:
            raise ValueError("Unexpected response")
        data=response.read(limit+1)
    if len(data)>limit: raise ValueError("Response too large")
    return data

def article_url(raw):
    try:
        u=urllib.parse.urlsplit(raw or "")
        m=ARTICLE.fullmatch(u.path)
        if u.scheme=="https" and u.netloc=="note.com" and m:
            return f"{PROFILE}/n/{m.group(1)}",m.group(1)
    except ValueError: pass
    raise ValueError("Article URL does not belong to the authorized account")

def image_url(raw):
    try:
        u=urllib.parse.urlsplit(raw or "")
        if u.scheme=="https" and u.netloc=="assets.st-note.com" and u.path and len(raw)<=2048:
            return urllib.parse.urlunsplit((u.scheme,u.netloc,u.path,u.query,""))
    except ValueError: pass
    return ""

# The Journal links only to the authorized note article, not any external URLs
# or contact information that may have been pasted into the note excerpt.
EXTERNAL_URL=re.compile(r"""(?i)(?:https?://|www\.)[^\s<>"'「」『』]+|\b(?:[a-z0-9-]+\.)+(?:com|net|jp|org|ms|io|co|me|app|ly|cloud)/[^\s<>"'「」『』]*""")
EMAIL=re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
SECRET=re.compile(r"(?i)(?:\b(?:access_token|refresh_token|client_secret|api[_-]?key|password|sig|signature)\s*[=:]\s*[^\s,;，。]+|\b(?:github_pat_|ghp_|gho_|sk-)[A-Za-z0-9_-]{12,}|\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]+)")
def safe_text(raw):
    raw=EXTERNAL_URL.sub("［リンクはnoteで確認］",raw)
    raw=EMAIL.sub("［連絡先はnoteで確認］",raw)
    return SECRET.sub("［非掲載］",raw)

class TextExcerpt(HTMLParser):
    def __init__(self,url):
        super().__init__(convert_charrefs=True)
        self.url=url;self.parts=[];self.blocked=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        blocked=tag in {"figure","script","style","iframe","noscript","svg","object","video","audio"} or (tag=="a" and a.get("href","").split("?")[0]==self.url) or (tag=="div" and any(x in a.get("class","") for x in ("fude-iframe-container","external-article-widget")))
        if blocked:self.blocked.append(tag);return
        if self.blocked:return
        if tag in {"br","p","li","h1","h2","h3","h4","blockquote"}:self.parts.append("\n")
        if tag=="li":self.parts.append("• ")
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in {"br","img","hr","input","meta","link","source","wbr"}:self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if self.blocked:
            if self.blocked[-1]==tag:self.blocked.pop()
            return
        if tag in {"p","li","h1","h2","h3","h4","blockquote"}:self.parts.append("\n")
    def handle_data(self,data):
        if not self.blocked:self.parts.append(data)
    def text(self):
        raw="".join(self.parts).replace("\r","")
        out=[]
        for line in raw.split("\n"):
            line=re.sub(r"[ \t\u00a0]+"," ",line).strip()
            if line not in {"続きをみる","続きを読む","続きを見る"}:out.append(line)
        value=safe_text(re.sub(r"\n{3,}","\n\n","\n".join(out)).strip())
        return value[:1000]+("…" if len(value)>1000 else "")

def parse(data):
    if len(data)>LIMIT or re.search(br"<!\s*(?:DOCTYPE|ENTITY)",data,re.I):
        raise ValueError("Unsupported XML")
    root=ET.fromstring(data);channel=root.find("channel")
    if root.tag!="rss" or channel is None or channel.findtext("link","").rstrip("/")!=PROFILE:
        raise ValueError("RSS account mismatch")
    results=[];seen=set()
    for row in channel.findall("item"):
        url,article_id=article_url(row.findtext("link"));guid=row.findtext("guid") or url
        if article_url(guid)[1]!=article_id:raise ValueError("RSS GUID mismatch")
        if article_id in seen:continue
        seen.add(article_id)
        title=safe_text((row.findtext("title") or "").strip())
        if not title:raise ValueError("Missing title")
        published=email.utils.parsedate_to_datetime(row.findtext("pubDate") or "")
        if published.tzinfo is None:raise ValueError("Missing timezone")
        pub=published.astimezone(dt.timezone.utc).isoformat().replace("+00:00","Z")
        day=published.astimezone(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
        parser=TextExcerpt(url);parser.feed(row.findtext("description") or "");parser.close()
        thumb=row.find(MEDIA);image=image_url((thumb.text or thumb.attrib.get("url","")) if thumb is not None else "")
        results.append({"id":"note-"+article_id,"title":title[:200],"category":"note","tags":["note"],"date":day,"publishedAt":pub,"body":parser.text(),"source":"note","sourceUrl":url,"thumbnail":image})
    return sorted(results,key=lambda p:p["publishedAt"],reverse=True)[:25]

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--file",type=Path,help="Parse a local RSS fixture instead of the network");parser.add_argument("--output",type=Path,default=TARGET)
    args=parser.parse_args();data=args.file.read_bytes() if args.file else fetch(FEED);rows=parse(data)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    encoded=json.dumps(rows,ensure_ascii=False,indent=2)+"\n"
    if not args.output.exists() or args.output.read_text(encoding="utf-8")!=encoded:
        temp=args.output.with_suffix(".tmp");temp.write_text(encoded,encoding="utf-8");temp.replace(args.output)
    print(f"Validated {len(rows)} official RSS entries.")

if __name__=="__main__":
    main()
