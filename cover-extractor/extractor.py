"""Independent, bounded cover acquisition prototype. No production writes."""
import argparse, hashlib, io, json, os, re, sqlite3, time, fcntl
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from urllib.robotparser import RobotFileParser

SOURCES = {
    "porrua": ["porrua.mx", "www.porrua.mx"],
    "gandhi": ["gandhi.com.mx", "www.gandhi.com.mx"],
    "sotano": ["elsotano.com", "www.elsotano.com"],
    "pendulo": ["pendulo.com", "www.pendulo.com"],
    "sanborns": ["sanborns.com.mx", "www.sanborns.com.mx"],
    "amazon-mx": ["amazon.com.mx", "www.amazon.com.mx"],
    "buscalibre": ["buscalibre.com.mx", "www.buscalibre.com.mx"],
    "planeta": ["planetadelibros.com.mx", "www.planetadelibros.com.mx"],
    "fce": ["fondodeculturaeconomica.com", "www.fondodeculturaeconomica.com"],
    "educal": ["educal.com.mx", "www.educal.com.mx"],
    "carlos-fuentes": ["libreriacarlosfuentes.mx", "www.libreriacarlosfuentes.mx"],
    "liverpool": ["liverpool.com.mx", "www.liverpool.com.mx"],
    "mercadolibre": ["mercadolibre.com.mx", "www.mercadolibre.com.mx"],
    "palacio": ["elpalaciodehierro.com", "www.elpalaciodehierro.com"],
    "trillas": ["etrillas.mx", "www.etrillas.mx"],
}
UA = "CMB-CoverExtractor/1.0"
class Hold(Exception): pass
class Retry(Exception): pass

def isbn13(value):
    s = re.sub(r"[-\s]", "", str(value))
    if not re.fullmatch(r"97[89]\d{10}", s) or sum(int(n)*(1 if i%2==0 else 3) for i,n in enumerate(s))%10:
        raise ValueError("ISBN-13 inválido")
    return s

def safe_url(url, hosts):
    p = urlsplit(url)
    if p.scheme != "https" or p.hostname not in hosts or p.username or p.password or p.port not in (443,None):
        raise Hold("dominio no autorizado")
    return url

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None

def download(url, hosts, max_bytes, robot=True):
    url = safe_url(url, hosts)
    opener = build_opener(NoRedirect())
    if robot:
        root = f"https://{urlsplit(url).hostname}/robots.txt"
        try:
            raw, _ = download(root, hosts, 256000, robot=False)
        except Hold:
            raise Hold("robots inaccesible; revisión requerida")
        rp = RobotFileParser()
        rp.parse(raw.decode("utf-8", "replace").splitlines())
        if not rp.can_fetch(UA, url): raise Hold("robots excluye URL")
    try:
        with opener.open(Request(url,headers={"User-Agent":UA}),timeout=10) as r:
            data = r.read(max_bytes+1)
            if len(data)>max_bytes: raise Hold("límite de tamaño")
            return data, r.headers.get_content_type()
    except HTTPError as e:
        if e.code in (403,401,404) or 300<=e.code<400: raise Hold(f"HTTP {e.code}; revisión o acceso autorizado")
        if e.code==429 or e.code>=500: raise Retry(f"HTTP {e.code}")
        raise Hold(f"HTTP {e.code}")
    except OSError as e: raise Retry(type(e).__name__)

class LD(HTMLParser):
    def __init__(self): super().__init__(); self.capture=False; self.parts=[]; self.data=[]
    def handle_starttag(self, tag, attrs):
        if tag=="script" and dict(attrs).get("type","").lower()=="application/ld+json": self.capture=True; self.parts=[]
    def handle_data(self, data):
        if self.capture: self.parts.append(data)
    def handle_endtag(self, tag):
        if tag=="script" and self.capture:
            self.capture=False
            try: self.data.append(json.loads("".join(self.parts)))
            except ValueError: pass

def objects(obj):
    if isinstance(obj, dict):
        yield obj
        for key in ("@graph","mainEntity","mainEntityOfPage"):
            if key in obj: yield from objects(obj[key])
    elif isinstance(obj,list):
        for item in obj: yield from objects(item)

def cover_urls(html, wanted, base):
    p=LD(); p.feed(html)
    result=[]
    for root in p.data:
        for obj in objects(root):
            kinds=obj.get("@type",[]); kinds=[kinds] if isinstance(kinds,str) else kinds
            if not any(k in ("Book","Product","https://schema.org/Book","https://schema.org/Product") for k in kinds): continue
            values=[obj.get(key,"") for key in ("isbn","gtin13","gtin","gtin14")]
            if wanted not in [re.sub(r"[-\s]", "", str(v)) for v in values]: continue
            imgs=obj.get("image",[]); imgs=imgs if isinstance(imgs,list) else [imgs]
            # Multiple product images may show back covers/interiors. Do not select automatically.
            if len(imgs)!=1: continue
            image=imgs[0]
            if isinstance(image,dict): image=image.get("contentUrl") or image.get("url")
            if isinstance(image,str) and image: result.append(urljoin(base,image))
    return list(dict.fromkeys(result))

def validate_image(data, mime):
    from PIL import Image
    if mime not in ("image/jpeg","image/png","image/webp"): raise Hold("MIME no admitido")
    Image.MAX_IMAGE_PIXELS=20_000_000
    try:
        with Image.open(io.BytesIO(data)) as im:
            w,h=im.size
            if im.format not in {"JPEG","PNG","WEBP"} or w*h>20_000_000 or w<240 or h<320 or not .42<=w/h<=.90: raise Hold("dimensiones/formato no compatibles")
            ext={"JPEG":"jpg","PNG":"png","WEBP":"webp"}[im.format]; im.verify()
        return w,h,ext
    except Hold: raise
    except Exception: raise Hold("imagen ilegible")

def db_open(path):
    c=sqlite3.connect(path); c.row_factory=sqlite3.Row
    c.execute("""create table if not exists jobs(isbn text,source text,page text,state text default 'pending', attempts int default 0,next_at real default 0,receipt text, primary key(isbn,source,page))""")
    c.execute("create table if not exists source_pause(source text primary key,until_at real)"); c.commit()
    return c

def enqueue(c, isbn, source, page):
    if source not in SOURCES: raise ValueError("fuente desconocida")
    safe_url(page,SOURCES[source])
    c.execute("insert or ignore into jobs(isbn,source,page) values(?,?,?)",(isbn13(isbn),source,page)); c.commit()

def process(row, approval, out):
    src=row["source"]
    if src=="amazon-mx": raise Hold("Amazon: no archivar; integración contractual independiente")
    cfg=approval.get(src,{})
    if not cfg.get("allow_download") or not cfg.get("rights_evidence"): raise Hold("autorización de descarga pendiente")
    pagehosts=SOURCES[src]
    imagehosts=cfg.get("image_hosts",[])
    if not imagehosts: raise Hold("CDN no autorizado")
    page,_=download(row["page"],pagehosts,2_000_000)
    images=cover_urls(page.decode("utf-8","replace"),row["isbn"],row["page"])
    if len(images)!=1: raise Hold("ISBN estructurado exacto e imagen única no demostrados")
    img,_mime=download(images[0],imagehosts,5_000_000)
    w,h,ext=validate_image(img,_mime)
    digest=hashlib.sha256(img).hexdigest()
    out.mkdir(parents=True,exist_ok=True)
    path=out/f"{digest}.{ext}"
    if not path.exists():
        tmp=out/f"{digest}.{ext}.tmp"; tmp.write_bytes(img); os.replace(tmp,path)
    # This is staging, never publication. Visual/editorial approval is still required.
    return {"isbn":row["isbn"],"source":src,"page":row["page"],"image":images[0],"sha256":digest,"bytes":len(img),"width":w,"height":h,"path":str(path),"rights_evidence":cfg["rights_evidence"],"publication":"pending_review"}

def run(c, approval, out, budget):
    # Explicit bounded per-run work, round-robin across sources, retry backoff.
    rows=c.execute("""select j.* from jobs j where state in ('pending','retry') and next_at<=? and attempts<3 and not exists(select 1 from source_pause p where p.source=j.source and p.until_at>?) order by attempts,source,isbn,page""",(time.time(),time.time())).fetchall()
    seen=set()
    for row in rows:
        src=row["source"]
        if src in seen: continue
        if budget<=0: break
        seen.add(src); budget-=1; state="staged"; next_at=0
        try: receipt=process(row,approval,out)
        except Hold as e:
            state="hold"; receipt={"error":str(e)}
            if "HTTP 403" in str(e) or "robots" in str(e):
                c.execute("insert into source_pause values(?,?) on conflict(source) do update set until_at=excluded.until_at",(src,time.time()+86400))
        except Retry as e:
            state="retry" if row["attempts"]<2 else "hold"; next_at=time.time()+900*2**row["attempts"]; receipt={"error":str(e)}
            c.execute("insert into source_pause values(?,?) on conflict(source) do update set until_at=excluded.until_at",(src,next_at))
        receipt.update({"timestamp_utc":time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),"state":state})
        c.execute("update jobs set state=?,attempts=attempts+1,next_at=?,receipt=? where isbn=? and source=? and page=?",(state,next_at,json.dumps(receipt,ensure_ascii=False),row["isbn"],src,row["page"])); c.commit()
        print(json.dumps(receipt,ensure_ascii=False))

def main():
    p=argparse.ArgumentParser(); p.add_argument("--db",default="covers.sqlite"); sub=p.add_subparsers(dest="cmd",required=True)
    add=sub.add_parser("enqueue"); add.add_argument("isbn"); add.add_argument("source"); add.add_argument("url")
    plan=sub.add_parser("plan"); plan.add_argument("isbn")
    r=sub.add_parser("run"); r.add_argument("--approval",required=True); r.add_argument("--out",default="staging"); r.add_argument("--budget",type=int,default=5)
    sub.add_parser("status")
    args=p.parse_args()
    if args.cmd=="plan":
        print(json.dumps([{"source":s,"query":f"site:{hosts[0]} {isbn13(args.isbn)}"} for s,hosts in SOURCES.items()],indent=2)); return
    c=db_open(args.db)
    if args.cmd=="enqueue": enqueue(c,args.isbn,args.source,args.url)
    elif args.cmd=="run":
        if not 1<=args.budget<=15: p.error("budget must be 1..15")
        with open(args.db+".lock","a") as lock:
            try: fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError: p.error("another run is active")
            run(c,json.loads(Path(args.approval).read_text()),Path(args.out),args.budget)
    else:
        for r in c.execute("select source,state,count(*) n from jobs group by source,state"): print(dict(r))
if __name__=="__main__": main()
