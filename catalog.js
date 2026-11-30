(()=>{"use strict";
const esc=x=>String(x??"").replace(/[&<>"']/g,z=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[z]));
let db=null,history=null,groups=null,curated=null,archive=null,activity=null,qualification=null,language="ko",selectedIP=null,researchLoading=false,researchError="";
const state={q:"",category:"",agency:"",fit:"",year:"",qualify:"ALL"};
let searchTimer=null;
const normalizeSearch=x=>String(x||"").normalize("NFKC").toLocaleLowerCase().replace(/[\s._-]+/g,"");
const tr=(ko,en)=>language==="ko"?ko:en;
const columns=[["배우","Actor"],["남자 아이돌","Boy Group"],["여자 아이돌","Girl Group"],["여성 솔로","Female Solo"],["남성 솔로","Male Solo"],["밴드","Band"],["보컬 그룹","Vocal Group"]];
const categoryLabel=(id)=>({ACTOR:tr("배우","Actor"),BOY_GROUP:tr("남자 아이돌","Boy Group"),GIRL_GROUP:tr("여자 아이돌","Girl Group"),SOLO_FEMALE:tr("여성 솔로","Female Solo"),SOLO_MALE:tr("남성 솔로","Male Solo"),BAND:tr("밴드","Band"),VOCAL_GROUP:tr("보컬 그룹","Vocal Group"),MIXED_GROUP:tr("혼성 그룹","Mixed Group"),ATHLETE:tr("스포츠 선수","Athlete"),DANCER:tr("댄서·안무가","Dancer / Choreographer")})[id]||id;
async function load(){if(db&&history)return;const [r1,r2,r3,r4]=await Promise.all([fetch("./data/ip-catalog.json?v="+Date.now()),fetch("./data/ip-events.json?v="+Date.now()),fetch("./data/agency-groups.json?v="+Date.now()),fetch("./data/artist-research.json?v="+Date.now())]);if(!r1.ok||!r2.ok||!r3.ok||!r4.ok)throw Error("IP catalog source not available");db=await r1.json();history=await r2.json();groups=await r3.json();curated=await r4.json();const extras=await Promise.allSettled([fetch("./data/actor-archive-research.json?v="+Date.now()).then(x=>x.ok?x.json():null),fetch("./data/ip-activity.json?v="+Date.now()).then(x=>x.ok?x.json():null),fetch("./data/ip-qualification.json?v="+Date.now()).then(x=>x.ok?x.json():null)]);archive=extras[0].status==="fulfilled"?extras[0].value:null;activity=extras[1].status==="fulfilled"?extras[1].value:null;qualification=extras[2].status==="fulfilled"?extras[2].value:null}
function qualificationFor(name){return qualification?.records?.find(x=>x.name===name)||null}
function filtered(){const term=normalizeSearch(state.q);return (db?.records||[]).filter(x=>state.qualify==="ALL"||term||!qualification||["S","A","B"].includes(qualificationFor(x.name)?.tier)).filter(x=>!term||[x.name,x.agency,x.category,...(x.aliases||[])].some(v=>normalizeSearch(v).includes(term))).filter(x=>!state.category||x.category===state.category).filter(x=>!state.agency||x.agency===state.agency).filter(x=>!state.fit||x.overseas_sales_fit===state.fit).filter(x=>!state.year||history.events.some(e=>e.artist===x.name&&String(e.year)===state.year))}
function exportFile(type,filename){const rows=filtered();let contents,mime;if(type==="json"){contents=JSON.stringify({schema_version:db.schema_version,exported_at:new Date().toISOString(),classification:db.categories,ip_records:rows,source_events:history.events.filter(e=>rows.some(x=>x.name===e.artist))},null,2);mime="application/json"}else{const keys=["name","category","agency","overseas_sales_fit","fit_basis","rights_availability","review_status","known_international_activity","tour_evidence_url","agency_source_url","history_2024","history_2025","history_2026"];contents=[keys.join(","),...rows.map(r=>keys.map(k=>'"'+String(r[k]??"").replaceAll('"','""')+'"').join(","))].join("\r\n");mime="text/csv;charset=utf-8"}const u=URL.createObjectURL(new Blob(["\ufeff",contents],{type:mime}));const a=document.createElement("a");a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}

const norm=x=>String(x||"").normalize("NFKC").toLowerCase().replace(/[\s._-]+/g,"");
const sourceLink=(url,label)=>url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>':'—';
function detailIP(){if(!selectedIP)return "";const artist=db.records.find(x=>x.name===selectedIP);if(!artist)return "";
const events=history.events.filter(x=>norm(x.artist)===norm(artist.name));
const dossier=curated.artists?.find(x=>[x.id,x.name,...(x.aliases||[])].some(a=>norm(a)===norm(artist.name)));
const cached=window.TBIResearch?.saved(artist.name)||window.TBIResearch?.saved(dossier?.name||"");
const qstatus=qualificationFor(artist.name);
const sourceNotes=archive?.actors?.find(x=>norm(x.name)===norm(artist.legacy_name_ko||artist.name)||norm(x.name)===norm(artist.name));
const daily=activity?.artists?.[artist.name]||null;
const sources=events.reduce((set,e)=>(e.source_url&&set.add(e.source_url),set),new Set());
const agencyGroup=groups.groups.find(g=>g.entities.some(e=>e.name===artist.agency));
let h='<section class="section" id="ip-detail"><div class="chips"><span class="chip">'+esc(agencyGroup?.name||artist.agency)+'</span><span class="chip">'+esc(artist.agency)+'</span><span class="chip">'+esc(categoryLabel(artist.category))+'</span></div><h2>'+esc(artist.name)+' · '+tr("IP 상세 정보","IP Intelligence Profile")+'</h2><p class="desc">'+tr("이 화면은 소속사·연도별 공연 이력·베뉴·공식 티켓 가격·최근 보도·해외 판권 상태를 연결합니다.","This detail screen connects management, 3-year events, venue, source ticket tiers, news and rights status.")+'</p>';
h+='<div class="kpis"><div class="kpi"><div class="label">'+tr("소속사 / 레이블","Agency / Label")+'</div><div class="big" style="font-size:17px">'+esc(artist.agency)+'</div></div><div class="kpi"><div class="label">'+tr("분류","Category")+'</div><div class="big" style="font-size:19px">'+esc(categoryLabel(artist.category))+'</div></div><div class="kpi"><div class="label">'+tr("공식 원출처 연결 공연","Source-Linked Events")+'</div><div class="big">'+events.length+'</div></div><div class="kpi"><div class="label">'+tr("판권 판매 여부","Rights Availability")+'</div><div class="big" style="font-size:17px">UNKNOWN</div><div class="sub">'+tr("소속사 승인 / 지역 판권 미확인","Territory and rights-holder approval not established")+'</div></div></div>';
h+='<div class="source"><span>'+tr("소속사·레이블 정보","Agency and Label")+'</span>'+sourceLink(artist.agency_source_url||agencyGroup?.source,tr("소속사 출처","Company Source"))+'</div>';
if(qstatus)h+='<div class="source"><span>'+tr("해외 공연·팬미팅 리서치 우선순위","Tour/Fanmeeting Research Tier")+'</span><strong>'+esc(qstatus.tier)+' · '+esc(qstatus.reason)+'</strong></div><p class="desc">'+tr("A: 공개 원출처로 공연 이력 확인 / B: 과거 조사 메모 기반 검증 대기 / C: 적격 공연 근거 부족 / D: 로스터 등록, 공연 조사 대기","A: sourced show history / B: unverified archive lead / C: insufficient evidence / D: roster entry pending event research")+'</p>';
if(cached?.profile?.summary)h+='<h3>'+tr("IP 개요","Artist Overview")+'</h3><p>'+esc(cached.profile.summary)+'</p><div class="source"><span>Wikipedia · '+tr("배경자료(소속사 공식 확인 아님)","Background, not agency confirmation")+'</span>'+sourceLink(cached.profile.source_url,tr("프로필 출처","Profile"))+'</div>';
else if(researchLoading)h+='<p class="hint">'+tr("개요 및 글로벌 최신 뉴스 자동 조회 중…","Researching profile and global news…")+'</p>';
else if(researchError)h+='<p class="warn">'+esc(researchError)+'</p>';
else h+='<p class="hint">'+tr("프로필 자동 리서치를 실행해 개요를 채웁니다. 검증되지 않은 수치는 만들지 않습니다.","Live profile research is available; unknown figures remain unknown.")+'</p>';
if(sourceNotes){h+='<h3>'+tr("기존 배우 조사 메모 · 최신성 미검증","Historical Actor Research · Not Reverified")+'</h3>';
if(sourceNotes.work_2026_in_source)h+='<div class="source"><span>'+tr("2026 출연 예정 작품 (기존 조사)","Planned 2026 works (archived)")+'</span><strong>'+esc(sourceNotes.work_2026_in_source)+'</strong></div>';
if(sourceNotes.previous_tour_note)h+='<div class="source"><span>'+tr("과거 팬미팅·투어 메모","Past fan meetings / tours")+'</span><strong>'+esc(sourceNotes.previous_tour_note)+'</strong></div>';
if(sourceNotes.regions_note)h+='<div class="source"><span>'+tr("투어 도시·국가 참고","Recorded cities / countries")+'</span><span>'+esc(sourceNotes.regions_note)+'</span></div>';
if(sourceNotes.soldout_note)h+='<div class="source"><span>'+tr("매진·추가 회차 참고","Sellout / added shows (archive)")+'</span><span>'+esc(sourceNotes.soldout_note)+'</span></div>';
if(sourceNotes.reported_news_url)h+='<div class="source"><span>'+tr("기존 조사 출처","Archived research source")+'</span>'+sourceLink(sourceNotes.reported_news_url,tr("자료 확인","Open source"))+'</div>';
h+='<p class="hint">'+tr("사용자 기존 조사 PDF의 역사적 메모입니다. 방송 예정·소속사·매진 기록은 공식 최신 자료로 재검증하기 전까지 확정 사실이 아닙니다.","User-provided historical research notes. Castings, agencies and sellout claims require current primary-source rechecking.")+'</p>';}
h+='<h3>'+tr(artist.category==="ACTOR"?"매일 배우 신작·출연·팬미팅 조사":"매일 신보·컴백·투어 조사",artist.category==="ACTOR"?"Daily Casting / Drama / Fanmeeting Watch":"Daily Album / Comeback / Tour Watch")+'</h3>';
if(daily){h+='<p class="hint">'+tr("최근 확인: ","Last checked: ")+esc(daily.last_checked_at||"—")+' · '+esc(daily.fetch_status)+'</p>';
if(daily.signals?.length)for(const signal of daily.signals.slice(0,12))h+='<div class="source"><span>'+esc(signal.title)+'<span class="hint"> · '+esc(signal.topic)+' · '+tr("기사 신호 / 공식 확인 전","Press signal / not verified")+'</span></span>'+sourceLink(signal.source_url,tr("보도","Article"))+'</div>';
else h+='<p class="hint">'+tr("일일 수집에서 일치하는 신규 기사 없음. 이것은 활동이 없다는 뜻이 아닙니다.","No matching headlines in daily discovery. This does not imply inactivity.")+'</p>';
}else h+='<p class="hint">'+tr("일일 IP별 업데이트 최초 수집 전 · 기존 DB 정보만 제공","Awaiting first daily per-IP activity refresh.")+'</p>';
if(dossier?.events?.length&&events.length===0){h+='<h3>'+tr("공연 원자료","Curated Event Sources")+'</h3>';for(const e of dossier.events.slice(0,12)){h+='<div class="source"><span>'+esc(e.date||"—")+' · '+esc(e.city)+' · '+esc(e.venue||"—")+' · '+esc(e.ticket_prices?.length?e.ticket_prices.join(" / ")+" "+(e.ticket_currency||""):"")+'</span>'+sourceLink(e.source,tr("공식 행사 자료","Event Source"))+'</div>'}}
h+='<h3>2024–2026 · '+tr("개별 공연 이력 및 공식 티켓 가격","Venue & Ticket History")+'</h3>';
if(!events.length)h+='<div class="empty">'+tr("등록된 공연 원자료가 없습니다. 이는 해당 IP가 공연을 하지 않았다는 의미가 아니라 조사 미완료입니다.","No verified source event captured yet. This does NOT mean the artist performed no shows.")+'</div>';
else h+='<div class="tablewrap"><table><thead><tr>'+[tr("일자","Date"),tr("도시","City"),tr("공연장","Venue"),tr("티켓 등급","Ticket Tiers"),tr("실판매 케파","Show Sellable"),tr("원출처","Source")].map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+events.sort((a,b)=>b.date.localeCompare(a.date)).map(e=>'<tr><td>'+esc(e.date)+'</td><td>'+esc(e.city)+'</td><td>'+esc(e.venue)+'</td><td>'+esc(e.published_ticket_tiers.length?e.published_ticket_tiers.map(x=>x.tier+" "+Number(x.price).toLocaleString()).join(" / ")+" "+(e.ticket_currency||""):"—")+'</td><td>'+tr("미확인","Unknown")+'</td><td>'+sourceLink(e.source_url,tr("공식 공지","Original"))+'</td></tr>').join("")+'</tbody></table></div>';
if(cached?.news?.length){h+='<h3>'+tr("최근 글로벌 보도 신호","Latest Global Press Signals")+'</h3>';for(const n of cached.news.slice(0,8))h+='<div class="source"><span>'+esc(n.title)+'</span>'+sourceLink(n.url,tr("기사","Article"))+'</div>'}
h+='<div class="warn">'+tr("해외 영업 조사 우선순위: ","International Sourcing Priority: ")+esc(artist.overseas_sales_fit)+' · '+tr("판권 거래 가능 여부: 미확인. MG 제안을 위해서는 해당 지역의 라이선스·기존 독점 계약·실제 판매 가능 베뉴 구성 검증이 필요합니다.","Rights availability: UNKNOWN. Before bidding, confirm territory, exclusivity and configured sellable capacity.")+'</div>';
h+='<div class="chips"><button class="btn accent" id="detail-analyze">'+tr("이 IP의 P&L / MG 분석 열기","Open This IP in P&L / MG")+'</button><button class="btn" id="detail-refresh">'+tr("IP 정보 새로 조사","Refresh Live Research")+'</button><button class="btn" id="detail-close">'+tr("상세 닫기","Close Detail")+'</button></div></section>';
return h}
function companyTree(rows){let h='<div class="section" id="company-tree"><h2>'+tr("모회사 → 자회사·레이블 → 소속 IP","Parent Company → Labels & Divisions → IP")+'</h2><p class="desc">'+tr("HYBE 레이블과 KINGKONG by STARSHIP 등은 모회사 관계의 원출처를 연결했습니다. 다른 소속사는 직접 운영 회사로 묶되 검증되지 않은 지분 관계를 만들어 내지 않습니다.","Official HYBE labels and KINGKONG by STARSHIP division are grouped with sources. Others are shown as direct company rosters without inventing subsidiary ownership.")+'</p>';
for(const group of groups.groups){const labels=group.entities.map(label=>({label,artists:rows.filter(a=>a.agency===label.name)})).filter(x=>x.artists.length);if(!labels.length)continue;
const total=labels.reduce((n,x)=>n+x.artists.length,0);
h+='<details class="agency-group" '+(group.id==="HYBE"||group.name==="Starship Entertainment"?'open':'')+'><summary><strong>'+esc(group.name)+'</strong><span class="chip">'+total+' IP</span></summary><div class="agency-labels">';
for(const {label,artists} of labels){h+='<div class="agency-label"><div class="agency-label-title"><b>'+esc(label.name)+'</b><span class="hint">'+esc(label.kind.replaceAll("_"," "))+'</span>'+sourceLink(label.source||group.source,tr("관계 출처","Group Source"))+'</div><div class="agency-ips">'+artists.map(a=>'<button class="btn agency-ip" data-detail-ip="'+esc(a.name)+'">'+esc(a.name)+' <small>· '+esc(categoryLabel(a.category))+'</small></button>').join("")+'</div></div>'}
h+='</div></details>'}
const listed=new Set(groups.groups.flatMap(g=>g.entities.map(e=>e.name)));
const unmatched=[...new Set(rows.map(a=>a.agency).filter(a=>!listed.has(a)))].sort((a,b)=>a.localeCompare(b,"ko"));
for(const agency of unmatched){const members=rows.filter(a=>a.agency===agency);
h+='<details class="agency-group"><summary><strong>'+esc(agency)+'</strong><span class="chip">'+members.length+' IP</span></summary><div class="agency-labels"><div class="agency-label"><div class="agency-label-title"><b>'+esc(agency)+'</b><span class="hint">'+tr("기존 후보 자료 · 소속 최신성 확인 필요","Archive candidate agency · verification pending")+'</span></div><div class="agency-ips">'+members.map(a=>'<button class="btn agency-ip" data-detail-ip="'+esc(a.name)+'">'+esc(a.name)+' <small>· '+esc(categoryLabel(a.category))+'</small></button>').join("")+'</div></div></div></details>'}
h+='</div>';return h}
async function researchSelected(force=false){const artist=db.records.find(x=>x.name===selectedIP);if(!artist||!window.TBIResearch)return;const cache=window.TBIResearch.saved(artist.name);if(!force&&cache&&Date.now()-Date.parse(cache.researched_at)<86400000)return;researchLoading=true;researchError="";try{await window.TBIResearch.discover(artist.name,null,curated.artists?.find(x=>norm(x.name)===norm(artist.name))||null)}catch(e){researchError=String(e?.message||e)}finally{researchLoading=false;const slot=document.getElementById("ip-catalog-slot");if(slot&&db)render(slot)}}
function render(slot){if(!slot||!db||!history)return;const rows=filtered(),agencies=[...new Set(db.records.map(x=>x.agency))].sort(),counts=Object.entries(db.categories).map(([key])=>[categoryLabel(key),db.records.filter(x=>x.category===key).length]);
slot.innerHTML=companyTree(rows)+detailIP()+'<section class="section" id="ip-master-catalog"><h2>00 · '+tr("IP 마스터 DB · 소속사별 해외 세일 리서치","IP Master DB · Agency & Overseas Sales Research")+'</h2><p class="desc">'+tr("해외 세일 적합도(내부 소싱 우선순위)와 실제 판권 판매 가능 여부(소속사 확인)를 분리합니다. HIGH는 판권 오픈이 아닙니다. 소속사 정보 역시 확정 계약 데이터가 아니라 공식 로스터 확인이 필요한 초기 조사값입니다.","Internal market fit is NOT rights availability. HIGH does not indicate an offer. Agency membership is a research seed pending current roster checks.")+'</p><div class="kpis">'+[
[tr("IP 등록 후보","Catalog IPs"),db.records.length],[tr("매일 집중 리서치 A+B","Daily Qualified Research"),qualification?.records?.filter(x=>x.daily_research===true).length??"—"],[tr("조사 소속사","Agencies"),agencies.length],[tr("등록된 공연 회차","Source-Linked Shows"),history.events.length],[tr("판권 매각 확인","Verified Available Rights"),db.records.filter(x=>x.rights_availability==="OFFER_CONFIRMED").length]
].map(([l,v])=>'<div class="kpi"><div class="label">'+l+'</div><div class="big">'+v+'</div></div>').join("")+'</div>'+
'<div class="chips" style="margin:15px 0">'+counts.map(([name,num])=>'<span class="chip">'+esc(name)+' '+num+'</span>').join("")+'</div>'+
'<div class="grid3">'+
'<div class="field"><label>'+tr("조사 범위","Research Qualification")+'</label><select id="catalog-qualify"><option value="ACTIVE" '+(state.qualify==="ACTIVE"?"selected":"")+'>'+tr("우선 조사 A+B (공연 이력 기반)","Qualified A+B Only")+'</option><option value="ALL" '+(state.qualify==="ALL"?"selected":"")+'>'+tr("전체 후보 보기 (미검증 포함)","All Candidates (Including Unqualified)")+'</option></select></div>'+
'<div class="field"><label>'+tr("IP 검색","IP Search")+'</label><input id="catalog-search" type="search" placeholder="'+tr("아티스트·소속사","Artist / Agency")+'" value="'+esc(state.q)+'"></div>'+
'<div class="field"><label>'+tr("IP 유형","IP Category")+'</label><select id="catalog-category"><option value="">'+tr("전체 유형","All Categories")+'</option>'+Object.keys(db.categories).map(x=>'<option value="'+x+'" '+(x===state.category?"selected":"")+'>'+esc(categoryLabel(x))+'</option>').join("")+'</select></div>'+
'<div class="field"><label>'+tr("소속사","Agency")+'</label><select id="catalog-agency"><option value="">'+tr("전체 소속사","All Agencies")+'</option>'+agencies.map(x=>'<option value="'+esc(x)+'" '+(x===state.agency?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select></div>'+
'<div class="field"><label>'+tr("해외 세일 조사 우선순위","Overseas Sales Research Priority")+'</label><select id="catalog-fit"><option value="">'+tr("전체","All")+'</option>'+["HIGH","MEDIUM","RESEARCH"].map(x=>'<option '+(x===state.fit?"selected":"")+'>'+x+'</option>').join("")+'</select></div>'+
'<div class="field"><label>'+tr("실증 공연 연도","Source-Linked Event Year")+'</label><select id="catalog-year"><option value="">2024–2026</option>'+["2024","2025","2026"].map(x=>'<option '+(x===state.year?"selected":"")+'>'+x+'</option>').join("")+'</select></div></div>'+
'<p class="desc">'+tr("소속사 트리에서 IP를 클릭하면 개요·공연 이력·베뉴·공식 티켓가·판권 상태를 확인합니다. 아래 원자료 표는 상세 조회와 다운로드를 위한 보조 자료이며 직접 입력할 필요가 없습니다.","Click an IP in the agency tree for profile, venues, ticket tiers and deal status. The raw table is optional for verification and downloads; no manual input needed.")+'</p><div class="chips"><button class="btn" id="catalog-csv">'+tr("필터 결과 CSV 다운로드","Download Filtered CSV")+'</button><button class="btn" id="catalog-json">'+tr("DB + 공연이력 JSON 다운로드","Download DB & Events JSON")+'</button><span class="chip">'+tr("결과 ","Results ")+rows.length+'</span></div>'+
'<details id="catalog-raw-table" '+(state.q||state.category||state.agency||state.fit||state.year?'open':'')+'><summary style="cursor:pointer;padding:10px 2px;font-weight:700">'+tr("전체 IP 원자료 명단 펼치기 (검증·다운로드용)","Show Full IP Raw Table (Verification / Export)")+'</summary><div class="tablewrap"><table><thead><tr>'+[tr("IP","IP"),tr("분류","Category"),tr("소속사","Agency"),tr("해외 영업 조사","Sourcing Priority"),tr("판권 판매 상태","Rights Status"),tr("실증 공연","Sourced Shows"),tr("출처","Source")].map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.map(x=>{const count=history.events.filter(e=>e.artist===x.name).length;return '<tr><td><a href="#" data-catalog-artist="'+esc(x.name)+'">'+esc(x.name)+'</a></td><td>'+esc(categoryLabel(x.category))+'</td><td>'+esc(x.agency)+'</td><td><span class="chip '+(x.overseas_sales_fit==="HIGH"?"assumed":"")+'">'+esc(x.overseas_sales_fit)+'</span></td><td><span class="chip">'+tr("미확인","UNKNOWN")+'</span></td><td>'+count+' / '+tr("3개년 미완료","3-year pending")+'</td><td><a href="'+esc(x.agency_source_url)+'" target="_blank" rel="noopener">'+tr("로스터 확인","Roster source")+' ↗</a></td></tr>'}).join("")+'</tbody></table></div></details>'+
'<div class="warn">'+tr("판권 구매 가능 판단: 판권 보유 주체·지역 독점·현지 프로모터 선계약·아티스트 승인·MG 오퍼 확인 전에는 모두 UNKNOWN입니다. 예매·투어 이력이 있다는 이유만으로 해외 리세일 가능으로 분류하지 않습니다.","Rights purchasing status remains UNKNOWN until rights holder, territory exclusivity, promoter restrictions, artist approval and MG terms are verified. Historic touring ≠ available rights.")+'</div></section>';
/* Do not replace an input element while Korean IME is composing. */
const searchInput=slot.querySelector("#catalog-search");
if(searchInput){
 let composing=false;
 const schedule=()=>{
  state.q=searchInput.value;
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{
   if(composing)return;
   const start=searchInput.selectionStart,end=searchInput.selectionEnd;
   render(slot);
   const next=slot.querySelector("#catalog-search");
   if(next){next.focus({preventScroll:true});try{next.setSelectionRange(start,end)}catch(_){}}
  },180);
 };
 searchInput.addEventListener("compositionstart",()=>{composing=true;clearTimeout(searchTimer)});
 searchInput.addEventListener("input",event=>{if(composing||event.isComposing)return;schedule()});
 searchInput.addEventListener("compositionend",()=>{composing=false;schedule()});
}
const bind=(id,k)=>{const e=slot.querySelector("#"+id);if(e)e.addEventListener("change",()=>{state[k]=e.value;render(slot)})};
bind("catalog-category","category");bind("catalog-agency","agency");bind("catalog-fit","fit");bind("catalog-year","year");bind("catalog-qualify","qualify");
slot.querySelector("#catalog-csv").onclick=()=>exportFile("csv","TideBridge_IP_Catalog_2024-2026.csv");
slot.querySelector("#catalog-json").onclick=()=>exportFile("json","TideBridge_IP_History_2024-2026.json");
const choose=name=>{selectedIP=name;render(slot);document.getElementById("ip-detail")?.scrollIntoView({behavior:"smooth",block:"start"});researchSelected()};
slot.querySelectorAll("[data-catalog-artist],[data-detail-ip]").forEach(a=>a.onclick=e=>{e.preventDefault();choose(a.getAttribute("data-detail-ip")||a.getAttribute("data-catalog-artist"))});
const analyze=slot.querySelector("#detail-analyze");if(analyze)analyze.onclick=()=>document.dispatchEvent(new CustomEvent("tbi-select-artist",{detail:{name:selectedIP}}));
const refresh=slot.querySelector("#detail-refresh");if(refresh)refresh.onclick=()=>researchSelected(true);
const close=slot.querySelector("#detail-close");if(close)close.onclick=()=>{selectedIP=null;render(slot)};

}
async function mount(lang){language=lang;const slot=document.getElementById("ip-catalog-slot");if(!slot)return;if(db&&history){render(slot);return}slot.innerHTML='<div class="section">'+tr("IP 카탈로그 불러오는 중…","Loading IP catalog…")+'</div>';try{await load();if(document.getElementById("ip-catalog-slot")===slot)render(slot)}catch(e){slot.innerHTML='<div class="warn">'+esc(e.message)+'</div>'}}
window.TBI_Catalog={mount,load,filtered};
})();