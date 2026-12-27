import unittest,tempfile,sqlite3,threading,contextlib,io
from pathlib import Path
from unittest.mock import patch
from native_search import *
N="9788494029868"
class NativeTests(unittest.TestCase):
    def test_plan(self):
        p={r["source"]:r for r in plan(N)}
        self.assertEqual(len(p),15)
        self.assertEqual(p["amazon-mx"]["state"],"manual_only")
        self.assertEqual(p["sanborns"]["native"],"https://www.sanborns.com.mx/resultados?query="+N)
    def test_pendulo(self):
        html='<a href="/libros-de/novela/">cat</a><a href="/libro/por-mal-camino_290894">book</a><a href="https://evil.org/libro/x_1">bad</a>'
        self.assertEqual(candidates(html,"pendulo",N,ROUTES["pendulo"].format(isbn=N)),["https://pendulo.com/libro/por-mal-camino_290894"])
    def test_buscalibre(self):
        html='<link rel="canonical" href="https://www.buscalibre.com.mx/libro-por-mal-camino/'+N+'/p/36798888"><a href="/libro-otro/9789680862832/p/42">different</a>'
        self.assertEqual(candidates(html,"buscalibre",N,ROUTES["buscalibre"].format(isbn=N)),["https://www.buscalibre.com.mx/libro-por-mal-camino/"+N+"/p/36798888"])
    def test_porrua(self):
        n="9789680862832"
        html='<a href="/tiempo-y-memoria-en-la-obra-de-proust-'+n+'.html">book</a><a href="/catalogsearch/result/?q='+n+'">search</a>'
        self.assertEqual(candidates(html,"porrua",n,ROUTES["porrua"].format(isbn=n)),["https://porrua.mx/tiempo-y-memoria-en-la-obra-de-proust-"+n+".html"])
    def test_permission_and_cooldown(self):
        with tempfile.TemporaryDirectory() as t,patch("native_search.download") as dl:
            db=str(Path(t)/"q.db"); run(db,N,{},["pendulo"]); run(db,N,{},["pendulo"])
            dl.assert_not_called()
            self.assertEqual(sqlite3.connect(db).execute("select count(*) from native_lookup_receipts").fetchone()[0],1)
    def test_discovery_only_not_enqueue(self):
        html=b'<a href="/libro/por-mal-camino_290894">book</a>'
        with tempfile.TemporaryDirectory() as t,patch("native_search.download",return_value=(html,"text/html")):
            db=str(Path(t)/"q.db"); run(db,N,{"pendulo":{"allow_discovery":True,"access_evidence":"fixture"}},["pendulo"])
            self.assertEqual(sqlite3.connect(db).execute("select count(*) from jobs").fetchone()[0],0)
    def test_all_sources_parallel_and_isolated(self):
        barrier=threading.Barrier(len(ROUTES))
        def fake_lookup(src,isbn,policy):
            if src in ROUTES: barrier.wait(timeout=3)
            if src=="porrua": raise RuntimeError("fixture failure")
            return {"source":src,"isbn":isbn,"candidates":[],"state":"needs_external_fallback"}
        with tempfile.TemporaryDirectory() as t,patch("native_search.lookup",side_effect=fake_lookup),contextlib.redirect_stdout(io.StringIO()):
            db=str(Path(t)/"q.db"); run(db,N,{},list(SOURCES))
            c=sqlite3.connect(db)
            self.assertEqual(c.execute("select count(*) from native_lookup_receipts").fetchone()[0],15)
            self.assertEqual(c.execute("select count(*) from native_lookup_receipts where receipt like '%RuntimeError%'").fetchone()[0],1)
    def test_fallback_budget(self):
        def fake(r,token): r["state"]="indexed_no_match"; return r
        cfg={s:{"allow_index_lookup":True} for s in ["educal","liverpool","mercadolibre","amazon-mx"]}
        with tempfile.TemporaryDirectory() as t,patch("native_search.index_lookup",side_effect=fake) as f,contextlib.redirect_stdout(io.StringIO()):
            run(str(Path(t)/"q.db"),N,cfg,list(cfg),2,"test-token")
            self.assertEqual(f.call_count,2)
    def test_skip_existing(self):
        with tempfile.TemporaryDirectory() as t,patch("native_search.lookup") as f,contextlib.redirect_stdout(io.StringIO()):
            db=str(Path(t)/"q.db"); c=db_open(db); enqueue(c,N,"pendulo","https://pendulo.com/libro/example_1")
            c.execute("update jobs set state='staged'"); c.commit(); c.close()
            run(db,N,{},list(SOURCES))
            f.assert_not_called()
if __name__=="__main__": unittest.main()
