#!/usr/bin/env python3
"""Daily per-IP activity discovery. News is a signal, not verified agency facts."""
import concurrent.futures
import datetime as dt
import email.utils
import hashlib
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MASTER = ROOT / "data/ip-catalog.json"
QUALIFICATION = ROOT / "data/ip-qualification.json"
DEST = ROOT / "data/ip-activity.json"
HISTORY = ROOT / "data/ip-activity-changes.json"
NOW = dt.datetime.now(dt.timezone.utc).isoformat()
HEADERS = {"User-Agent": "TideBridgeIntelligence/1.0 (public RSS metadata research)"}
ACTOR_WORDS = r"fan\s*meet|fanmeeting|팬미팅|출연|캐스팅|주연|촬영|방영|공개|드라마|영화|ott|netflix|series|casting|premiere|release"
MUSIC_WORDS = r"album|ep|comeback|single|release|new\s*music|world\s*tour|tour|concert|chart|billboard|컴백|신곡|정규|미니앨범|앨범|발매|투어|공연|콘서트"
TOUR_WORDS = r"fan\s*meet|concert|tour|fancon|fan-con|팬미팅|투어|콘서트|팬콘"
def norm(v):
    return re.sub(r"[\W_]+", "", str(v or "").lower(), flags=re.UNICODE)
def topic(title, is_actor):
    txt = title.lower()
    if re.search(TOUR_WORDS, txt, re.I): return "FAN_MEETING_TOUR" if is_actor else "CONCERT_TOUR"
    if is_actor:
        if re.search(r"ott|netflix|방영|공개|premiere|release|stream", txt, re.I): return "DRAMA_FILM_RELEASE_SIGNAL"
        if re.search(r"cast|출연|주연|캐스팅|촬영", txt, re.I): return "CASTING_PROJECT_SIGNAL"
        return "ACTOR_ACTIVITY_SIGNAL"
    if re.search(r"album|ep|single|comeback|new\s*music|컴백|앨범|신곡|발매", txt, re.I): return "ALBUM_COMEBACK_SIGNAL"
    if re.search(r"chart|billboard|차트|음원", txt, re.I): return "CHART_SIGNAL"
    return "MUSIC_ACTIVITY_SIGNAL"
def pull(row):
    actor = row["category"] == "ACTOR"
    name = row["name"]
    terms = '("fan meeting" OR drama OR casting OR film OR premiere OR 팬미팅 OR 출연)' if actor else '(album OR comeback OR concert OR tour OR single OR 앨범 OR 컴백)'
    # An exact named subject reduces generic articles but does not guarantee entity disambiguation.
    query = f'"{name}" {terms}'
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q":query, "hl":"ko", "gl":"KR", "ceid":"KR:ko", "when":"30d"})
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=14) as response:
        root = ET.fromstring(response.read())
    items=[]
    for entry in root.findall("./channel/item")[:25]:
        title=(entry.findtext("title") or "").strip()
        href=(entry.findtext("link") or "").strip()
        source=(entry.findtext("source") or "").strip()
        date=(entry.findtext("pubDate") or "").strip()
        # RSS search may include off-topic articles: name must actually appear in headline.
        matched=any(norm(alias) in norm(title) for alias in [name]+row.get("aliases",[]) if len(norm(alias))>=2)
        if not title or not href.startswith("https://") or not matched: continue
        if not re.search(ACTOR_WORDS if actor else MUSIC_WORDS, title, re.I): continue
        uid=hashlib.sha256((name+"|"+title+"|"+href).encode()).hexdigest()[:22]
        items.append({"id":uid,"title":title,"source_url":href,"publisher":source,"published_at":date,
          "topic":topic(title,actor),"verification_status":"UNVERIFIED_NEWS_SIGNAL",
          "confirmed_release_date":None,"confirmed_venue":None,"confirmed_ticket_price":None,
          "review_required":True})
    return name, items
def main():
    catalogue=json.loads(MASTER.read_text(encoding="utf-8"))
    qualifying=json.loads(QUALIFICATION.read_text(encoding="utf-8"))
    tiers={x["name"]:x["tier"] for x in qualifying["records"]}
    rows=[r for r in catalogue["records"] if tiers.get(r["name"]) in ("S","A","B") or (tiers.get(r["name"])=="C" and dt.datetime.now(dt.timezone.utc).weekday()==0)]
    excluded=len(catalogue["records"])-len(rows)
    print(json.dumps({"selected_daily":len(rows),"excluded_pending":excluded,"tier_A":sum(tiers.get(r["name"])=="A" for r in rows),"tier_B":sum(tiers.get(r["name"])=="B" for r in rows)}))
    prior={}
    if DEST.exists():
        try: prior=json.loads(DEST.read_text(encoding="utf-8")).get("artists",{})
        except (OSError,ValueError): pass
    updates=dict(prior);changed=[];checked=0;failed=0
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futures={pool.submit(pull,row):row for row in rows}
        for future in concurrent.futures.as_completed(futures):
            row=futures[future];name=row["name"];old=prior.get(name,{})
            try:
                _,found=future.result();checked+=1
                known={x["id"]:x for x in old.get("signals",[]) if x.get("id")}
                for x in found:
                    if x["id"] not in known:
                        changed.append({"artist":name,"topic":x["topic"],"title":x["title"],"source_url":x["source_url"],"discovered_at":NOW,"verification_status":x["verification_status"]})
                    known[x["id"]]=x
                items=list(known.values())
                # Prefer newly fetched signals followed by prior signals; keep bounded history.
                recent_ids=[x["id"] for x in found]
                combined=[known[k] for k in recent_ids]+[x for x in items if x["id"] not in recent_ids]
                updates[name]={"category":row["category"],"agency":row["agency"],
                  "last_checked_at":NOW,"last_success_at":NOW,"fetch_status":"SUCCESS",
                  "new_signals_this_run":sum(1 for x in found if x["id"] not in {z["id"] for z in old.get("signals",[])}),
                  "signals":combined[:30],"coverage":"GOOGLE_NEWS_RSS_30_DAY_QUERY",
                  "release_status":"UNVERIFIED","rights_status":"UNKNOWN"}
            except Exception as exc:
                failed+=1
                updates[name]={**old,"category":row["category"],"agency":row["agency"],
                  "last_checked_at":NOW,"fetch_status":"FAILED","last_error":str(exc)[:200],
                  "signals":old.get("signals",[]),"rights_status":"UNKNOWN"}
    payload={"schema_version":1,"updated_at":NOW,"source":"Google News RSS public discovery only",
      "scope":"S/A/B daily; C Monday UTC; D roster monitoring separately. Headlines are discovery only.",
      "verification_policy":"Headlines are unverified. No release dates, capacities, ticket prices, or rights are invented.",
      "ip_count":len(rows),"catalog_ip_count":len(catalogue["records"]),"excluded_low_evidence_count":excluded,"selection_policy":"SAB_DAILY_C_WEEKLY_D_ROSTER_ONLY","success_count":checked,"failed_count":failed,
      "artists":updates}
    DEST.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    oldlog=[]
    if HISTORY.exists():
        try:oldlog=json.loads(HISTORY.read_text(encoding="utf-8")).get("changes",[])
        except (ValueError,OSError):pass
    log={"schema_version":1,"updated_at":NOW,"changes":(changed+oldlog)[:1000]}
    HISTORY.write_text(json.dumps(log,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"checked":checked,"failed":failed,"total":len(rows),"new_discovered":len(changed)},ensure_ascii=False))
    # One failing source should never delete the previous successfully collected dossier.
    return 1 if checked==0 else 0
if __name__=="__main__":
    raise SystemExit(main())
