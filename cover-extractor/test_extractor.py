import io, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image
from extractor import *

ISBN="9786071608482"
class CoverTests(unittest.TestCase):
    def test_isbn(self):
        self.assertEqual(isbn13("978-607-16-0848-2"),ISBN)
        with self.assertRaises(ValueError): isbn13("9786071608486")
    def test_exact_record(self):
        h='<script type="application/ld+json">'+json.dumps({"@type":"Book","isbn":ISBN,"image":"/cover.jpg"})+'</script>'
        self.assertEqual(cover_urls(h,ISBN,"https://porrua.mx/book"),["https://porrua.mx/cover.jpg"])
        self.assertEqual(cover_urls(h,"9780000000000","https://porrua.mx/book"),[])
    def test_ambiguous(self):
        h='<script type="application/ld+json">'+json.dumps({"@type":"Product","gtin13":ISBN,"image":["a","b"]})+'</script>'
        self.assertEqual(cover_urls(h,ISBN,"https://porrua.mx/book"),[])
    def test_gate(self):
        with tempfile.TemporaryDirectory() as d:
            c=db_open(Path(d)/"q.db")
            enqueue(c,ISBN,"porrua","https://porrua.mx/book")
            enqueue(c,ISBN,"porrua","https://porrua.mx/book")
            enqueue(c,ISBN,"amazon-mx","https://amazon.com.mx/book")
            run(c,{},Path(d),15)
            self.assertEqual(c.execute("select count(*) from jobs where state='hold'").fetchone()[0],2)
    def test_image(self):
        data=io.BytesIO(); Image.new("RGB",(300,450),"red").save(data,format="PNG")
        self.assertEqual(validate_image(data.getvalue(),"image/png"),(300,450,"png"))
        with self.assertRaises(Hold): validate_image(b"not an image","image/png")
    def test_stage_and_dedup(self):
        blob=io.BytesIO(); Image.new("RGB",(300,450),"red").save(blob,format="PNG")
        page=('<script type="application/ld+json">'+json.dumps({"@type":"Book","isbn":ISBN,"image":"https://porrua.mx/cover.png"})+'</script>').encode()
        with tempfile.TemporaryDirectory() as d:
            row={"source":"porrua","isbn":ISBN,"page":"https://porrua.mx/book"}
            cfg={"porrua":{"allow_download":True,"rights_evidence":"fixture permission","image_hosts":["porrua.mx"]}}
            with patch("extractor.download",side_effect=[(page,"text/html"),(blob.getvalue(),"image/png")]*2):
                first=process(row,cfg,Path(d)); second=process(row,cfg,Path(d))
            self.assertEqual(first["sha256"],second["sha256"])
            self.assertEqual(len(list(Path(d).glob("*.png"))),1)
            self.assertEqual(first["publication"],"pending_review")
    def test_domain(self):
        with self.assertRaises(Hold): safe_url("https://porrua.mx.example.org/img",["porrua.mx"])
if __name__=="__main__": unittest.main()
