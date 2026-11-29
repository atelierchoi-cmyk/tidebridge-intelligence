#!/usr/bin/env python3
"""Public discovery feed; never treats headlines as confirmed ticket sales or rights."""
import json, hashlib, os, re, sys, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
DEST = HERE / "data" / "public-intelligence.json"
CATALOG = HERE / "data" / "ip-catalog.json"
QUALIFICATION = HERE / "data" / "ip-qualification.json"
def catalog_artists():
 try:
  data=json.loads(QUALIFICATION.read_text(encoding="utf-8"))
  return list(dict.fromkeys([r["name"] for r in data.get("records",[]) if r.get("tier") in ("A","B")]))
 except (ValueError, OSError, KeyError):
  return ["ATEEZ","JISOO","P1Harmony","LEE DONG WOOK"]
ARTISTS = catalog_artists()
# Rotate agency/IP coverage so all entries are monitored within four runs, without hundreds of concurrent RSS calls.
BATCH_SIZE = 16
DAY_GROUP = (datetime.now(timezone.utc).timetuple().tm_yday - 1) % max(1,(len(ARTISTS)+BATCH_SIZE-1)//BATCH_SIZE)
WATCHED_TODAY = ARTISTS[DAY_GROUP*BATCH_SIZE:(DAY_GROUP+1)*BATCH_SIZE]
QUERIES = [
 ("world-tour","K-pop world tour 2027"),
 ("fan-meeting","Korean actor fan meeting 2027"),
 ("tickets","K-pop concert tickets 2027"),
 ("promoter","K-pop promoter tour announcement 2027"),
 ("rights-signal","K-pop 2027 tour announcement agency"),
 *[("artist-watch",name+" concert fan meeting tour dates 2024 OR 2025 OR 2026 OR 2027") for name in WATCHED_TODAY]
]
FX = ["USD","JPY","TWD","THB","HKD","EUR","PHP","SGD","CNY"]
HEADERS = {"User-Agent":"TideBridgeIntelligence/0.1 (public metadata research; contact repository maintainer)"}
def get(url):
 req=urllib.request.Request(url,headers=HEADERS)
 with urllib.request.urlopen(req, timeout=16) as r:
  return r.read()
def text(node, key):
 child=node.find(key)
 return "" if child is None or child.text is None else child.text.strip()
def fetch_news(query,category):
 url="https://news.google.com/rss/search?"+urllib.parse.urlencode({"q":query,"hl":"en-US","gl":"US","ceid":"US:en"})
 root=ET.fromstring(get(url))
 items=[]
 for item in root.findall("./channel/item")[:30]:
  title=text(item,"title")
  link=text(item,"link")
  if not title or not link.startswith("https://"):continue
  key=hashlib.sha256((title+"|"+link).encode()).hexdigest()[:20]
  items.append({"id":key,"title":title,"url":link,"published_at":text(item,"pubDate"),"category":category,
   "source_name":text(item,"source"),"evidence_grade":"C_PRESS","verification_status":"PENDING",
   "rights_status":"UNKNOWN","paid_tickets":None,"sellable_capacity":None,"gross_boxoffice":None})
 return items
def run():
 prior={}
 if DEST.exists():
  try:prior=json.loads(DEST.read_text(encoding="utf-8"))
  except (ValueError, OSError):pass
 now=datetime.now(timezone.utc).isoformat()
 seen={o.get("id"):o for o in prior.get("observations",[]) if o.get("id")}
 problems=[]
 for category,q in QUERIES:
  try:
   for o in fetch_news(q,category):
    if o["id"] not in seen:seen[o["id"]]=o
  except Exception as ex:problems.append({"feed":category,"error":str(ex)[:200]})
 observations=sorted(seen.values(),key=lambda x:x.get("published_at",""),reverse=True)[:900]
 # Never fabricate rates if provider is down.
 rates={}
 for currency in FX:
  url=f"https://api.frankfurter.dev/v2/rate/{currency}/KRW"
  try:
   d=json.loads(get(url).decode())
   if float(d["rate"])<=0 or not d.get("date"):raise ValueError("Invalid rate")
   rates[currency]={"rate":d["rate"],"date":d["date"],"source_url":url,"retrieved_at":now}
  except Exception as ex:
   if currency in prior.get("fx",{}):
    rates[currency]=prior["fx"][currency]
    rates[currency]["stale"]=True
   problems.append({"feed":"fx-"+currency,"error":str(ex)[:200]})
 # Preserve prior data if all RSS sources failed; no false empty "no news" claim.
 data={"schema":1,"updated_at":now,"source":"Google News RSS discovery + Frankfurter reference FX",
       "disclaimer":"Discovery signals, not official verified events or ticket sales. Never infer rights from news.",
       "tracked_artists":ARTISTS,"watched_today":WATCHED_TODAY,"watch_batch":DAY_GROUP,"observations":observations,"fx":rates,
       "checks":{"rss_feeds_succeeded":len(QUERIES)-sum(p["feed"] in [x[0] for x in QUERIES] for p in problems),
                 "rss_feeds_total":len(QUERIES),"fx_pairs_succeeded":len(FX)-sum(p["feed"].startswith("fx-") for p in problems)},
       "errors":problems[:40]}
 DEST.parent.mkdir(parents=True,exist_ok=True)
 DEST.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"observations":len(observations),"fx":len(rates),"problems":problems},ensure_ascii=False))
 if not observations and not rates:return 1
 return 0
if __name__=="__main__":sys.exit(run())
