#!/usr/bin/env python3
import json
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

xlsx = Path(sys.argv[1])
ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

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
                cells.append(val.strip())
            if any(cells):
                rows.append(cells)
        out[name] = rows[1:] if len(rows) > 1 else []

print(json.dumps(out))
