#!/usr/bin/env python3
"""CMB-INT-003: bounded, read-only OAI-PMH metadata preview for UNAM Libros OA."""
import argparse
import datetime as dt
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ENDPOINT = "https://librosoa.unam.mx/oai/request"
NS = {"o": "http://www.openarchives.org/OAI/2.0/",
      "dc": "http://purl.org/dc/elements/1.1/",
      "odc": "http://www.openarchives.org/OAI/2.0/oai_dc/"}
MAX_BYTES = 12 * 1024 * 1024


class HarvestError(Exception):
    pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise HarvestError("Unexpected HTTP redirect; inspect endpoint before retrying")


def request_page(token=None, since=None):
    params = {"verb": "ListRecords"}
    if token is not None:
        params["resumptionToken"] = token
    else:
        params["metadataPrefix"] = "oai_dc"
        if since:
            params["from"] = since
    req = urllib.request.Request(
        ENDPOINT + "?" + urllib.parse.urlencode(params),
        headers={"User-Agent": "CasaDeMexicoBulgaria-UNAM-OAI-preview/1.0",
                 "Accept": "application/xml, text/xml"})
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=30) as resp:
        body = resp.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise HarvestError("Response exceeds size limit")
    return body


def isbn13(value):
    """Only accept complete ISBN identifiers, not arbitrary 10/13-digit substrings."""
    v = re.sub(r"^(?:urn:isbn:|isbn(?:-1[03])?\s*:?\s*)", "",
               value.strip(), flags=re.IGNORECASE)
    v = re.sub(r"[\s-]", "", v).upper()
    if re.fullmatch(r"\d{9}[\dX]", v):
        digits = [int(c) for c in v[:9]] + [10 if v[-1] == "X" else int(v[-1])]
        if sum((10 - i) * c for i, c in enumerate(digits)) % 11:
            return None
        v = "978" + v[:9]
        v += str((-sum(int(c) * (1 if i % 2 == 0 else 3)
                       for i, c in enumerate(v))) % 10)
    if not re.fullmatch(r"97[89]\d{10}", v):
        return None
    if sum(int(c) * (1 if i % 2 == 0 else 3) for i, c in enumerate(v)) % 10:
        return None
    return v


def parse_page(body):
    if len(body) > MAX_BYTES:
        raise HarvestError("Response exceeds size limit")
    try:
        # Restrict to UTF-8 before parsing and reject DTD/entity declarations.
        src = body.decode("utf-8-sig")
        if re.search(r"<!\s*(?:DOCTYPE|ENTITY)\b", src, re.I):
            raise HarvestError("DTD/entity declarations are not allowed")
        root = ET.fromstring(src)
    except (UnicodeError, ET.ParseError) as exc:
        raise HarvestError("Invalid UTF-8 XML") from exc
    if root.tag != "{" + NS["o"] + "}OAI-PMH":
        raise HarvestError("Unexpected OAI-PMH root")
    errors = root.findall("o:error", NS)
    if errors:
        if len(errors) == 1 and errors[0].get("code") == "noRecordsMatch":
            return [], None
        raise HarvestError("OAI-PMH error: " + ", ".join(e.get("code", "unknown") for e in errors))
    listing = root.find("o:ListRecords", NS)
    if listing is None:
        raise HarvestError("Missing ListRecords")
    rows = []
    for record in listing.findall("o:record", NS):
        header = record.find("o:header", NS)
        if header is None:
            raise HarvestError("Record missing header")
        external_id = (header.findtext("o:identifier", "", NS) or "").strip()
        datestamp = (header.findtext("o:datestamp", "", NS) or "").strip()
        if not external_id or not datestamp:
            raise HarvestError("Record missing identifier or datestamp")
        base = {"source": "unam_libros_oa", "source_endpoint": ENDPOINT,
                "external_id": external_id, "datestamp": datestamp,
                "source_record_url": ENDPOINT + "?" + urllib.parse.urlencode(
                    {"verb": "GetRecord", "metadataPrefix": "oai_dc", "identifier": external_id}),
                "publication_allowed": False, "editorial_status": "draft",
                "rights_status": "review_required"}
        if header.get("status") == "deleted":
            rows.append({**base, "disposition": "deleted_notice", "review_flags": ["review_deletion_notice"]})
            continue
        dc = record.find("o:metadata/odc:dc", NS)
        if dc is None:
            rows.append({**base, "disposition": "review", "review_flags": ["missing_metadata"]})
            continue

        def values(name):
            result = []
            for element in dc.findall("dc:" + name, NS):
                value = " ".join("".join(element.itertext()).split())
                if value and value not in result:
                    result.append(value)
            return result

        titles, creators, identifiers = values("title"), values("creator"), values("identifier")
        isbns = sorted({n for v in identifiers if (n := isbn13(v))})
        flags = ["rights_review", "mexican_scope_review", "edition_identity_review"]
        if not titles:
            flags.append("missing_title")
        if not creators:
            flags.append("missing_creator")
        if not isbns:
            flags.append("no_valid_isbn")
        if len(isbns) > 1:
            flags.append("multiple_isbn_candidates")
        rows.append({**base, "disposition": "review", "title_candidates": titles,
                     "creator_candidates": creators, "contributor_candidates": values("contributor"),
                     "publisher_candidates": values("publisher"), "date_candidates": values("date"),
                     "language_candidates": values("language"), "type_candidates": values("type"),
                     "subject_candidates": values("subject"), "identifier_candidates": identifiers,
                     "isbn13_candidates": isbns, "declared_rights": values("rights"),
                     "review_flags": flags})
    next_token = listing.findtext("o:resumptionToken", None, NS)
    return rows, next_token if next_token and next_token.strip() else None


def harvest(pages=1, token=None, since=None, fetch=request_page, delay=time.sleep):
    if not 1 <= pages <= 5:
        raise HarvestError("Page limit must be between 1 and 5")
    if since and token:
        raise HarvestError("--from and --resume-token are mutually exclusive")
    by_id, touched_tokens = {}, set()
    duplicates, count_pages = 0, 0
    for _ in range(pages):
        if token is not None:
            if token in touched_tokens:
                raise HarvestError("Repeated resumption token")
            touched_tokens.add(token)
        rows, next_token = parse_page(fetch(token, since))
        count_pages += 1
        for row in rows:
            key = row["external_id"]
            if key in by_id:
                duplicates += 1
                if row != by_id[key]:
                    if "conflicting_duplicate" not in by_id[key]["review_flags"]:
                        by_id[key]["review_flags"].append("conflicting_duplicate")
                continue
            by_id[key] = row
        token = next_token
        if not token:
            break
        if token in touched_tokens:
            raise HarvestError("Repeated resumption token")
        if count_pages < pages:
            delay(1)
    isbn_ids = {}
    for key, row in by_id.items():
        for number in row.get("isbn13_candidates", []):
            isbn_ids.setdefault(number, set()).add(key)
    collisions = {k: sorted(ids) for k, ids in isbn_ids.items() if len(ids) > 1}
    for ids in collisions.values():
        for key in ids:
            if "isbn_collision_in_batch" not in by_id[key]["review_flags"]:
                by_id[key]["review_flags"].append("isbn_collision_in_batch")
    return {"schema_version": 1, "project": "CMB-INT-003",
            "source_endpoint": ENDPOINT, "mode": "metadata_preview_only",
            "retrieved_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "pages": count_pages, "unique_records": len(by_id),
            "duplicate_identifiers": duplicates, "isbn_collisions": collisions,
            "next_resumption_token": token, "complete": token is None,
            "from": since, "records": list(by_id.values())}


def preview_saved_page(path):
    """Preview an authorized saved XML page without contacting the source."""
    with open(path, "rb") as handle:
        body = handle.read(MAX_BYTES + 1)
    result = harvest(pages=1, fetch=lambda *_: body)
    result["preview_created_at"] = result["retrieved_at"]
    result["retrieved_at"] = None  # The original retrieval time belongs to the archive.
    result["mode"] = "saved_xml_preview_only"
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages", type=int, default=1, choices=range(1, 6))
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--resume-token")
    group.add_argument("--xml-file", help="Preview one existing authorized local XML page without network access")
    group.add_argument("--from", dest="since", help="OAI-PMH datestamp (YYYY-MM-DD or UTC timestamp)")
    args = parser.parse_args()
    try:
        if args.since:
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.since):
                dt.date.fromisoformat(args.since)
            elif re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", args.since):
                dt.datetime.fromisoformat(args.since.replace("Z", "+00:00"))
            else:
                raise HarvestError("Invalid OAI-PMH datestamp")
        if args.xml_file:
            if args.pages != 1:
                raise HarvestError("--xml-file accepts only one page")
            result = preview_saved_page(args.xml_file)
        else:
            result = harvest(args.pages, args.resume_token, args.since)
        print(json.dumps(result, ensure_ascii=False))
    except (HarvestError, OSError, ValueError) as exc:
        print("Harvest failed; no preview output: " + str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
