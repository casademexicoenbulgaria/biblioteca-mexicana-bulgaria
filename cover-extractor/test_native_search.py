import unittest,tempfile,sqlite3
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
if __name__=="__main__": unittest.main()
