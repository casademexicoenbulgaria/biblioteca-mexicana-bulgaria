"""Native ISBN lookup first, isolated and explicitly authorized. No paid API or publication."""
import argparse, concurrent.futures, json, os, re, time
from urllib.request import Request, build_opener
from urllib.error import HTTPError
from urllib.parse import urlencode
from extractor import NoRedirect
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
 "sotano":"https://elsotano.com/buscar?SotK={isbn}",
 "planeta":"https://www.planetadelibros.com.mx/buscar?textoBuscador={isbn}",
 "fce":"https://www.fondodeculturaeconomica.com/Busqueda/basica?txtbuscar={isbn}",
 "carlos-fuentes":"https://www.libreriacarlosfuentes.mx/es/catalogo?keywords={isbn}",
 "palacio":"https://www.elpalaciodehierro.com/buscar?q={isbn}&searchbox=google",
 "trillas":"https://etrillas.mx/busqueda/listaLibros.php?tipoBus=full&palabrasBusqueda={isbn}",
}
MANUAL={"amazon-mx":"https://www.amazon.com.mx/s?k={isbn}"}
PATTERNS={
 "porrua":r"/[^/]+-\d{13}\.html$",
 "pendulo":r"/libro/[^/]+_\d+/?$",
 "buscalibre":r"/libro-[^/]+/\d{13}/p/\d+/?$",
 "gandhi":r"/[^/]+/p/?$",
 "sanborns":r"/producto/[^/]+(?:/[^/]+)*/?$",
 "sotano":r"/libro/[^/]+_\d+/?$",
 "planeta":r"/libro-[^/]+/\d+/?$",
 "fce":r"/(?:Ficha|Detalle|Libro)/[^/]+(?:/[^/]+)*/?$",
 "carlos-fuentes":r"/es/(?:libro|producto)/[^/]+(?:/[^/]+)*/?$",
 "palacio":r"/[^/]+-\d+\.html$",
 "trillas":r"/libro/[^/]+_\d+/?$",
 "educal":r"/(?:libro|producto)/[^/]+(?:/[^/]+)*/?$",
 "liverpool":r"/tienda/pdp/[^/]+(?:/[^/]+)*/?$",
 "mercadolibre":r"/(?:p|MLM-\d+)[^?#]*",
 "amazon-mx":r"/(?:[^/]+/)?(?:dp|gp/product)/[A-Z0-9]{10}/?",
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
             "state":"native_first" if s in ROUTES else ("manual_only" if s in MANUAL else "indexed_fallback"),
             "fallback":f'site:{hosts[0]} "{n}"',"indexed_lookup_available":True} for s,hosts in SOURCES.items()]

def candidates(html,source,isbn,base):
    parser=Links(); parser.feed(html)
    exact=[]; other=[]
    for href in parser.urls:
        try:
            u=safe_url(urljoin(base,href),SOURCES[source]); p=urlsplit(u)
            if not re.fullmatch(PATTERNS[source],p.path,re.I): continue
            path_isbns=re.findall(r"(?<!\d)(97[89]\d{10})(?!\d)",p.path)
            if path_isbns and isbn not in path_isbns: continue
            clean=urlunsplit((p.scheme,p.netloc,p.path,"",""))
            target=exact if isbn in path_isbns else other
            if clean not in target: target.append(clean)
        except (Hold,ValueError): continue
    return (exact or other)[:3]

def lookup(source,isbn,policy):
    url=ROUTES.get(source,"").format(isbn=isbn)
    result={"source":source,"isbn":isbn,"search_url":url,"candidates":[],"state":"pending"}
    if source not in ROUTES:
        result["state"]="needs_external_fallback"; return result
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

def index_lookup(record,token):
    """Only indexed URLs, not a bypass of a retailer access block or an image source."""
    src,n=record["source"],record["isbn"]
    q=f'site:{SOURCES[src][0]} "{n}"'
    record["indexed_query"]=q
    try:
        url="https://api.search.brave.com/res/v1/web/search?"+urlencode({"q":q,"count":5,"country":"MX","search_lang":"es"})
        req=Request(url,headers={"X-Subscription-Token":token,"Accept":"application/json"})
        with build_opener(NoRedirect()).open(req,timeout=10) as r:
            body=r.read(1_000_001)
            if len(body)>1_000_000: raise ValueError("response too large")
            data=json.loads(body)
        urls=[]
        for item in data.get("web",{}).get("results",[]):
            try:
                raw=safe_url(item.get("url",""),SOURCES[src]); p=urlsplit(raw)
                if not re.fullmatch(PATTERNS[src],p.path,re.I): continue
                ids=re.findall(r"(?<!\d)(97[89]\d{10})(?!\d)",p.path)
                if ids and n not in ids: continue
                clean=urlunsplit((p.scheme,p.netloc,p.path,"",""))
                if clean not in urls: urls.append(clean)
            except (Hold,ValueError): continue
        record["indexed_candidates"]=urls[:3]
        record["state"]="indexed_candidates_unverified" if urls else "indexed_no_match"
    except (OSError,ValueError) as e:
        record["state"]="index_retry"; record["error"]=type(e).__name__
        if isinstance(e,HTTPError): record["index_http_status"]=e.code
    return record

def run(db,isbn,policy,sources,fallback_budget=0,token=None):
    n=isbn13(isbn)
    c=db_open(db)
    c.execute("""create table if not exists native_lookup_receipts(isbn text, source text, checked_at real,
              cooldown_until real, receipt text, primary key(isbn,source))""")
    c.execute("""create table if not exists native_source_pause(source text primary key,until_at real)""")
    c.commit()
    if c.execute("select 1 from jobs where isbn=? and state='staged' limit 1",(n,)).fetchone():
        print(json.dumps({"isbn":n,"state":"already_staged_no_redundant_search"})); c.close(); return
    eligible=[]
    for s in dict.fromkeys(sources):
        if s not in SOURCES: continue
        old=c.execute("select cooldown_until from native_lookup_receipts where isbn=? and source=?",(n,s)).fetchone()
        pause=c.execute("select until_at from native_source_pause where source=?",(s,)).fetchone()
        if (old and old[0]>time.time()) or (pause and pause[0]>time.time()): continue
        eligible.append(s)
    if not eligible: c.close(); return
    # Dispatch every eligible native source in the same wave (one request per domain).
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(eligible)) as pool:
        futures={pool.submit(lookup,s,n,policy):s for s in eligible}
        records=[]
        for f in concurrent.futures.as_completed(futures):
            try: records.append(f.result())
            except Exception as e:
                src=futures[f]
                records.append({"source":src,"isbn":n,"search_url":ROUTES.get(src,"").format(isbn=n),
                                "candidates":[],"state":"retry","error":type(e).__name__})
    # Indexed-only sources first; fallback after a native no-match, never after a block.
    # A quota response aborts further provider calls, without affecting native discovery.
    fallback=[r for r in records if r["state"]=="needs_external_fallback" and
              policy.get(r["source"],{}).get("allow_index_lookup")]
    fallback.sort(key=lambda r:r["source"] in ROUTES)
    if token and fallback_budget:
        for record in fallback[:fallback_budget]:
            index_lookup(record,token)
            if record.get("index_http_status") in (401,403,429): break
    for record in records:
        now=time.time(); src=record["source"]
        state=record["state"]; cooldown=3600 if state=="retry" else 86400
        if state in ("source_hold","retry"):
            c.execute("insert into native_source_pause values(?,?) on conflict(source) do update set until_at=excluded.until_at",(src,now+cooldown))
        # Never enqueue candidates for image download unless prior authorization exists.
        cfg=policy.get(src,{})
        if src!="amazon-mx" and cfg.get("allow_download") and cfg.get("rights_evidence"):
            for candidate in record["candidates"]: enqueue(c,n,src,candidate)
        record["checked_at_utc"]=time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime(now))
        c.execute("insert into native_lookup_receipts values(?,?,?,?,?) on conflict(isbn,source) do update set checked_at=excluded.checked_at,cooldown_until=excluded.cooldown_until,receipt=excluded.receipt",(n,src,now,now+cooldown,json.dumps(record,ensure_ascii=False)))
        c.commit(); print(json.dumps(record,ensure_ascii=False))
    c.close()

def main():
    p=argparse.ArgumentParser()
    p.add_argument("isbn"); p.add_argument("--db",default="covers.sqlite")
    p.add_argument("--policy"); p.add_argument("--sources",nargs="+",choices=list(SOURCES),default=list(SOURCES))
    p.add_argument("--run",action="store_true"); p.add_argument("--fallback-budget",type=int,default=0)
    args=p.parse_args()
    if args.run:
        if not args.policy: p.error("--policy required for network access")
        if not 0<=args.fallback_budget<=15: p.error("--fallback-budget must be 0..15")
        token=os.getenv("BRAVE_SEARCH_API_KEY")
        if args.fallback_budget and not token: p.error("BRAVE_SEARCH_API_KEY not configured")
        import fcntl
        with open(args.db+".lock","a") as lock:
            try: fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError: p.error("another run is active")
            run(args.db,args.isbn,json.loads(Path(args.policy).read_text()),args.sources,args.fallback_budget,token)
    else: print(json.dumps(plan(args.isbn),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
