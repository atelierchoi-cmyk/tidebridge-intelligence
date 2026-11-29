#!/usr/bin/env python3
"""Generate concise, factual project handoff files from the current repository."""
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import os

ROOT=Path(__file__).resolve().parents[1]
def read_json(name, required=True):
    path=ROOT/name
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        if required:
            raise
        return {}
def write(name, text):
    (ROOT/name).write_text(text, encoding="utf-8")
def block(name, body):
    path=ROOT/name
    text=path.read_text(encoding="utf-8")
    start="<!-- AUTO STATUS START -->"
    end="<!-- AUTO STATUS END -->"
    if text.count(start)!=1 or text.count(end)!=1:
        raise ValueError(f"Expected exactly one auto status section in {name}")
    before, tail=text.split(start,1)
    _, after=tail.split(end,1)
    write(name,before+start+"\n"+body.strip()+"\n"+end+after)
def count_by(rows,key):
    return dict(sorted(Counter(str(r.get(key) or "UNKNOWN") for r in rows).items()))
def valid_tiers(event):
    tiers=event.get("published_ticket_tiers") or []
    return bool(event.get("source_url") and event.get("ticket_currency") and any(isinstance(t.get("price"),(int,float)) and t["price"]>0 for t in tiers))
def verified_capacity(event,key):
    value=event.get(key)
    return isinstance(value,(int,float)) and value>0 and bool(event.get("capacity_source_url") or event.get("venue_capacity_source_url") or event.get("sellable_capacity_source_url"))
def main():
    catalog=read_json("data/ip-catalog.json")
    qualification=read_json("data/ip-qualification.json")
    history=read_json("data/ip-events.json")
    agencies=read_json("data/agency-groups.json")
    activity=read_json("data/ip-activity.json",False)
    prior=read_json("PROGRESS.json",False)
    records=catalog["records"]
    events=history["events"]
    q=qualification["records"]
    event_window=[e for e in events if str(e.get("year")) in ("2024","2025","2026")]
    linked=[e for e in event_window if e.get("source_url")]
    benchmark=[e for e in linked if valid_tiers(e)]
    agency_names={r.get("agency") for r in records if r.get("agency")}
    grades={k:0 for k in "SABCD"}
    grades.update(count_by(q,"tier"))
    roster_names={r.get("name") for r in records}
    q_names={r.get("name") for r in q}
    snapshots={
        "ip_count":len(records),"agency_count":len(agency_names),
        "company_group_count":len(agencies.get("groups",[])),
        "source_linked_events_2024_2026":len(linked),
        "event_records_2024_2026":len(event_window),
        "artists_with_source_linked_events":len({e.get("artist") for e in linked if e.get("artist")}),
        "events_with_priced_ticket_tiers":len(benchmark),
        "events_with_sourced_facility_capacity":sum(verified_capacity(e,"venue_max_capacity") for e in linked),
        "events_with_sourced_sellable_capacity":sum(verified_capacity(e,"show_sellable_capacity") for e in linked)
    }
    previous=prior.get("counts",{})
    changes={k:v-previous[k] for k,v in snapshots.items() if isinstance(previous.get(k),int) and v!=previous[k]}
    now=datetime.now(timezone.utc).isoformat()
    run_id=os.getenv("GITHUB_RUN_ID")
    repo=os.getenv("GITHUB_REPOSITORY","atelierchoi-cmyk/tidebridge-intelligence")
    result={
        "schema_version":1,"generated_at":now,
        "coverage_status":"PARTIAL_NOT_A_COMPLETE_CENSUS",
        "counts":snapshots,"changes_since_previous_snapshot":changes,
        "events_by_year":count_by(event_window,"year"),
        "research_tiers_stored":grades,
        "qualification_missing_for_ip_count":len(roster_names-q_names),
        "agency_verification_labels":count_by(records,"agency_verification"),
        "event_verification_labels":count_by(event_window,"verification_status"),
        "activity_db":{"available":bool(activity),"updated_at":activity.get("updated_at"),
            "ip_count":activity.get("ip_count"),"success_count":activity.get("success_count"),
            "failed_count":activity.get("failed_count"),
            "selection_policy":activity.get("selection_policy"),
            "note":"Stored collector output only. Missing or stale data is not a successful run."},
        "automation":{"schedule_kst":"17:17 daily (08:17 UTC; GitHub may delay scheduled runs)",
            "status_generation_run":f"https://github.com/{repo}/actions/runs/{run_id}" if run_id else None,
            "deployment_status":"CHECK_LATEST_PAGES_RUN_SEPARATELY",
            "paid_api":"NOT_REQUIRED_BY_STATUS_SCRIPT"},
        "limitations":["Source-linked events are not independently verified or necessarily held.",
            "Existing qualification labels have not been fully migrated to approved S/A/B/C/D policy.",
            "Agency census, three-year history completeness, capacity and ticket coverage, roster monitoring and automatic promotion are unfinished.",
            "Counts are inventory counts, not percent completion; no reliable total population denominator."],
        "resume":["PROJECT_RULES.md","RESEARCH_RULES.md","NEXT_TASKS.md"]
    }
    write("PROGRESS.json",json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    log=prior.get("recent_snapshots",[])
    entry={"at":now,"counts":snapshots,"delta":changes,"activity_updated_at":activity.get("updated_at"),"run":result["automation"]["status_generation_run"]}
    log=([entry]+log)[:14]
    result["recent_snapshots"]=log
    write("PROGRESS.json",json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    lines=["## Recent automated snapshots (last 14)","| UTC | IP | Agencies | 3y source-linked shows | Ticket-price shows | Delta shows |","|---|---:|---:|---:|---:|---:|"]
    for row in log:
        c=row["counts"]
        delta=row.get("delta",{}).get("source_linked_events_2024_2026",0)
        lines.append(f"| {row['at'][:16]} | {c['ip_count']} | {c['agency_count']} | {c['source_linked_events_2024_2026']} | {c['events_with_priced_ticket_tiers']} | {delta:+d} |")
    block("CHANGELOG.md","\n".join(lines))
    block("NEXT_TASKS.md",f"""## Latest automatic inventory
- Updated UTC: {now}
- Catalog: {snapshots['ip_count']} IPs, {snapshots['agency_count']} distinct stored agency names, {snapshots['company_group_count']} company groups.
- 2024–2026 source-linked shows: {len(linked)}; priced ticket tiers: {len(benchmark)}; sourced facility capacity: {snapshots['events_with_sourced_facility_capacity']}; sourced sellable capacity: {snapshots['events_with_sourced_sellable_capacity']}.
- Stored grades: {', '.join(f'{k}={v}' for k,v in grades.items())}. Legacy definitions still require migration.
- Missing qualification rows by artist name: {len(roster_names-q_names)}.
- Last stored activity refresh: {activity.get('updated_at') or 'UNKNOWN'}; successful/failed IP fetches: {activity.get('success_count')}/{activity.get('failed_count')}.
- Next action: verify official roster and source-linked events, then enrich missing ticket/capacity evidence. Do not interpret absence as zero.
- Check GitHub Actions and Pages separately for execution and deployment status.""")
    print(json.dumps({"counts":snapshots,"grades":grades,"delta":changes},ensure_ascii=False))
if __name__=="__main__":
    main()
