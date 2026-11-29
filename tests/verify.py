#!/usr/bin/env python3
"""Static source and JSON invariants, no external network."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
d=json.loads((root/"data/artist-research.json").read_text())
assert d["schema"]==1
for a in d["artists"]:
 assert a["name"] and a["source"].startswith("https://")
 assert a["rights_status"]=="UNKNOWN" or a.get("rights_verified_source")
 for e in a["events"]:
  assert e["source"].startswith("https://")
  assert e.get("sellable_capacity") is None, "Must not substitute venue max as show sellable capacity"
  assert e.get("paid_tickets") is None, "Must not invent paid ticket counts"
  if e.get("venue_capacity") is not None:
   assert e.get("capacity_source","").startswith("https://")
  assert all(isinstance(v,(float,int)) and v>0 for v in e["ticket_prices"])
p=json.loads((root/"data/public-intelligence.json").read_text())
assert p["schema"]==1
for x in p["observations"]:
 assert x["verification_status"]=="PENDING"
 assert x.get("paid_tickets") is None and x.get("sellable_capacity") is None
assert (root/"index.html").read_text().count('src="studio.js"')==1
assert (root/"studio.js").exists()
assert (root/"studio.css").exists()
print("source-data and navigation invariant tests passed")
