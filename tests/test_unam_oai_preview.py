import unittest
import tempfile
from scripts.unam_oai_preview import HarvestError, harvest, isbn13, parse_page, preview_saved_page


def record(key="a", isbn="9789684322172", deleted=False):
    if deleted:
        return f'<record><header status="deleted"><identifier>{key}</identifier><datestamp>2026-12-01</datestamp></header></record>'
    return f'''<record><header><identifier>{key}</identifier><datestamp>2026-12-01</datestamp></header>
    <metadata><oai_dc:dc><dc:title>Libro de prueba</dc:title><dc:creator>Autora de prueba</dc:creator>
    <dc:identifier>{isbn}</dc:identifier><dc:rights>Revisar</dc:rights>
    <dc:description>No se debe exportar</dc:description></oai_dc:dc></metadata></record>'''


def page(rows, token=None):
    continuation = "" if token is None else f"<resumptionToken>{token}</resumptionToken>"
    return f'''<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"
    xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"
    xmlns:dc="http://purl.org/dc/elements/1.1/">
    <ListRecords>{rows}{continuation}</ListRecords></OAI-PMH>'''.encode()


class PreviewTests(unittest.TestCase):
    def test_isbn(self):
        self.assertEqual(isbn13("ISBN 0-306-40615-2"), "9780306406157")
        self.assertEqual(isbn13("urn:isbn:9789684322172"), "9789684322172")
        self.assertIsNone(isbn13("9789684322173"))
        self.assertIsNone(isbn13("https://example.org/9789684322172"))
        self.assertIsNone(isbn13("1234567890128"))

    def test_preview_rights(self):
        rows, token = parse_page(page(record()))
        self.assertIsNone(token)
        row = rows[0]
        self.assertFalse(row["publication_allowed"])
        self.assertEqual(row["rights_status"], "review_required")
        self.assertEqual(row["isbn13_candidates"], ["9789684322172"])
        self.assertNotIn("description", row)
        self.assertIn("mexican_scope_review", row["review_flags"])

    def test_deleted_not_applied(self):
        row = parse_page(page(record(deleted=True)))[0][0]
        self.assertEqual(row["disposition"], "deleted_notice")
        self.assertFalse(row["publication_allowed"])

    def test_pages_and_collision(self):
        calls = []
        def fetch(token, since):
            calls.append((token, since))
            return page(record("a"), "next") if token is None else page(record("a") + record("b"))
        result = harvest(2, fetch=fetch, delay=lambda _: None)
        self.assertEqual(calls, [(None, None), ("next", None)])
        self.assertEqual(result["unique_records"], 2)
        self.assertEqual(result["duplicate_identifiers"], 1)
        self.assertEqual(result["isbn_collisions"], {"9789684322172": ["a", "b"]})
        self.assertTrue(result["complete"])

    def test_bounded_resume(self):
        result = harvest(fetch=lambda *_: page(record(), "next"))
        self.assertFalse(result["complete"])
        self.assertEqual(result["next_resumption_token"], "next")

    def test_conflicting_duplicates(self):
        result = harvest(fetch=lambda *_: page(record("a") + record("a", "9780306406157")))
        self.assertIn("conflicting_duplicate", result["records"][0]["review_flags"])

    def test_repeated_token(self):
        with self.assertRaises(HarvestError):
            harvest(2, fetch=lambda *_: page(record(), "loop"), delay=lambda _: None)

    def test_error(self):
        with self.assertRaises(HarvestError):
            parse_page(b'<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><error code="badResumptionToken"/></OAI-PMH>')

    def test_no_records(self):
        self.assertEqual(parse_page(b'<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><error code="noRecordsMatch"/></OAI-PMH>'), ([], None))

    def test_reject_dtd(self):
        with self.assertRaises(HarvestError):
            parse_page(b'<!DOCTYPE x [<!ENTITY a "bad">]><x/>')

    def test_saved_page_offline(self):
        with tempfile.NamedTemporaryFile() as f:
            f.write(page(record(), "next"))
            f.flush()
            result = preview_saved_page(f.name)
        self.assertEqual(result["mode"], "saved_xml_preview_only")
        self.assertIsNone(result["retrieved_at"])
        self.assertEqual(result["unique_records"], 1)
        self.assertEqual(result["next_resumption_token"], "next")
        self.assertFalse(result["records"][0]["publication_allowed"])

    def test_limits(self):
        with self.assertRaises(HarvestError):
            harvest(6)
        with self.assertRaises(HarvestError):
            harvest(token="x", since="2026-12-01")


if __name__ == "__main__":
    unittest.main()
