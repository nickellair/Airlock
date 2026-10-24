#!/usr/bin/env python3
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

xlsx = Path(sys.argv[1])
ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

ESCAPE = re.compile(r"_x([0-9A-Fa-f]{4})_")


def unescape(value):
    """Decode OOXML's _xHHHH_ character escapes.

    Excel writes any character it cannot put in XML this way, and an address
    typed across two lines in the cell arrives as the literal seven characters
    "_x000D_". Left alone they survive into the fixtures, where nothing
    recognises them as whitespace -- and then exporting the catalogue and
    importing it straight back reports a change on every such row, because
    ExcelJS does decode them.

    A real underscore that would otherwise start an escape is itself written
    "_x005F_". Substituting left to right handles that for free: "_x005F_" is
    replaced with "_" and scanning resumes after it, so "_x005F_x000D_" comes
    back as the literal text "_x000D_" rather than a carriage return.
    """
    return ESCAPE.sub(lambda m: chr(int(m.group(1), 16)), value)


with zipfile.ZipFile(xlsx) as z:
    ss = []
    root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    for si in root.findall(".//m:si", ns):
        ss.append("".join((t.text or "") for t in si.findall(".//m:t", ns)))

    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    rid_map = {r.get("Id"): r.get("Target") for r in rels}
    out = {}

    for s in wb.findall(".//m:sheet", ns):
        name = s.get("name")
        sheet_path = "xl/" + rid_map[
            s.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
        ].lstrip("/")
        sheet = ET.fromstring(z.read(sheet_path))
        rows = []
        for row in sheet.findall(".//m:sheetData/m:row", ns):
            cells = []
            for c in row.findall("m:c", ns):
                t = c.get("t")
                v = c.find("m:v", ns)
                val = v.text if v is not None else ""
                if t == "s":
                    val = ss[int(val)]
                cells.append(unescape(val).strip())
            if any(cells):
                rows.append(cells)
        # Every row, header included. The caller finds its own header: Acme's
        # exports are not consistent about it — the product list starts with
        # one, the customer list puts a title row above it — so dropping
        # "the first row" here silently ate a header in one file and a title
        # in the other.
        out[name] = rows

print(json.dumps(out))
