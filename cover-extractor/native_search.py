"""Native ISBN lookup first, isolated and explicitly authorized. No paid API or publication."""
import argparse, concurrent.futures, json, re, time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit
from extractor import SOURCES, Hold, Retry, isbn13, safe_url, download, db_open, enqueue

# Observed on public websites 2026-12-27. Amazon URL is manual discovery only.
ROUTES={
 "porrua":"https://porrua.mx/catalogsearch/result/?q={isbn}",
 "pendulo":"https://pendulo.com/busqueda/listaLibros.php?tipoBus=full&palabrasBusqueda={isbn}",
 "buscalibre":"https://www.buscalibre.com.mx/libros/search/?q={isbn}",
 "gandhi":"https://www.gandhi.com.mx/{isbn}?map=ft",
 "sanborns":"https://www.sanborns.com.mx/resultados?query={isbn}",
}
MANUAL={"amazon-mx":"https://www.amazon.com.mx/s?k={isbn}"}
PATTERNS={
 "porrua":r"/[^/]+-\d{13}\.html$",
 "pendulo":r"/libro/[^/]+_\d+/?$",
 "buscalibre":r"/libro-[^/]+/\d{13}/p/\d+/?$",
 "gandhi":r"/[^/]+/p/?$",
 "sanborns":r"/producto/[^/]+(?:/[^/]+)*/?$",
}

class Links(HTMLParser):
    def __init__(self): super().__init__(); self.urls=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="a" and a.get("href"): self.urls.append(a["href"])
        if tag=="link" and "canonical" in a.get("rel","").lower().split() and a.get("href"): self.urls.append(a["href"])

def plan(isbn):
    n=isbn13(isbn)
    return [{"isbn":n,"source":s,"native":(ROUTES.get(s) or MANUAL.get(s) or "").format(isbn=n) or None,
             "state":"native_first" if s in ROUTES else ("manual_only" if s in MANUAL else "route_pending"),
             "fallback":f'site:{hosts[0]} "{n}"'} for s,hosts in SOURCES.items()]

def candidates(html,source,isbn,base):
    parser=Links(); parser.feed(html)
    exact=[]; other=[]
    for href in parser.urls:
        try:
            u=safe_url(urljoin(base,href),SOURCES[source]); p=urlsplit(u)
            if not re.fullmatch(PATTERNS[source],p.path): continue
            path_isbns=re.findall(r"(?<!\d)(97[89]\d{10})(?!\d)",p.path)
            if path_isbns and isbn not in path_isbns: continue
            clean=urlunsplit((p.scheme,p.netloc,p.path,"",""))
            target=exact if isbn in path_isbns else other
            if clean not in target: target.append(clean)
        except (Hold,ValueError): continue
    return (exact or other)[:3]

def lookup(source,isbn,policy):
    url=ROUTES[source].format(isbn=isbn)
    result={"source":source,"isbn":isbn,"search_url":url,"candidates":[],"state":"pending"}
    cfg=policy.get(source,{})
    if not cfg.get("allow_discovery") or not cfg.get("access_evidence"):
        result["state"]="permission_pending"; return result
    try:
        raw,mime=download(url,SOURCES[source],2_000_000)
        if mime not in ("text/html","application/xhtml+xml"): raise Hold("not HTML")
        urls=candidates(raw.decode("utf-8","replace"),source,isbn,url)
        result["candidates"]=urls
        result["state"]="candidates_unverified" if urls else "needs_external_fallback"
    except Hold as e: result["state"]="source_hold"; result["error"]=str(e)
    except Retry as e: result["state"]="retry"; result["error"]=str(e)
    return result

def run(db,isbn,policy,sources):
    n=isbn13(isbn)
    c=db_open(db)
    c.execute("""create table if not exists native_lookup_receipts(isbn text, source text, checked_at real,
              cooldown_until real, receipt text, primary key(isbn,source))""")
    c.execute("""create table if not exists native_source_pause(source text primary key,until_at real)""")
    c.commit()
    eligible=[]
    for s in dict.fromkeys(sources):
        if s not in ROUTES: continue
        old=c.execute("select cooldown_until from native_lookup_receipts where isbn=? and source=?",(n,s)).fetchone()
        pause=c.execute("select until_at from native_source_pause where source=?",(s,)).fetchone()
        if (old and old[0]>time.time()) or (pause and pause[0]>time.time()): continue
        eligible.append(s)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for record in pool.map(lambda s:lookup(s,n,policy),eligible):
            now=time.time(); src=record["source"]
            state=record["state"]; cooldown=3600 if state=="retry" else 86400
            if state in ("source_hold","retry"):
                c.execute("insert into native_source_pause values(?,?) on conflict(source) do update set until_at=excluded.until_at",(src,now+cooldown))
            # Never enqueue candidates for image download unless prior authorization exists.
            cfg=policy.get(src,{})
            if cfg.get("allow_download") and cfg.get("rights_evidence"):
                for candidate in record["candidates"]: enqueue(c,n,src,candidate)
            record["checked_at_utc"]=time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime(now))
            c.execute("insert into native_lookup_receipts values(?,?,?,?,?) on conflict(isbn,source) do update set checked_at=excluded.checked_at,cooldown_until=excluded.cooldown_until,receipt=excluded.receipt",(n,src,now,now+cooldown,json.dumps(record,ensure_ascii=False)))
            c.commit(); print(json.dumps(record,ensure_ascii=False))
    c.close()

def main():
    p=argparse.ArgumentParser()
    p.add_argument("isbn"); p.add_argument("--db",default="covers.sqlite")
    p.add_argument("--policy"); p.add_argument("--sources",nargs="+",choices=list(ROUTES),default=list(ROUTES))
    p.add_argument("--run",action="store_true")
    args=p.parse_args()
    if args.run:
        if not args.policy: p.error("--policy required for network access")
        import fcntl
        with open(args.db+".lock","a") as lock:
            try: fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError: p.error("another run is active")
            run(args.db,args.isbn,json.loads(Path(args.policy).read_text()),args.sources)
    else: print(json.dumps(plan(args.isbn),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
