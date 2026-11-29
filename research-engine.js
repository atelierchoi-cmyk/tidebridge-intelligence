/* Live IP discovery & browser-side evidence DB. No anonymous cloud writes. */
(()=>{"use strict";
const DBKEY="tbi-research-dossiers-v1";
const norm=s=>String(s||"").normalize("NFKC").toLocaleLowerCase().replace(/[\s._\-]+/g,"").trim();
const html=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=()=>{try{const d=JSON.parse(localStorage.getItem(DBKEY)||"{}");return d&&typeof d==="object"&&!Array.isArray(d)?d:{}}catch{return {}}};
const saved=query=>read()[norm(query)]||null;
const list=()=>Object.values(read()).filter(x=>x&&x.query).sort((a,b)=>String(b.researched_at).localeCompare(String(a.researched_at)));
function put(query,record){const db=read(),key=norm(query);db[key]=record;try{localStorage.setItem(DBKEY,JSON.stringify(db))}catch(e){throw Error("LOCAL_STORAGE_UNAVAILABLE")}return record}
const base="https://";
function urlSearch(q,ctx){return "https://www.google.com/search?q="+encodeURIComponent(q+" "+ctx)}
function timeout(ms=10000){const controller=new AbortController();const id=setTimeout(()=>controller.abort(),ms);return {controller,clear:()=>clearTimeout(id)}}
async function wiki(lang,query){const u="https://"+lang+".wikipedia.org/w/api.php?"+new URLSearchParams({action:"query",generator:"search",gsrsearch:query,gsrlimit:"5",prop:"extracts|info|pageprops",inprop:"url",exintro:"1",explaintext:"1",exchars:"1900",format:"json",origin:"*"});const t=timeout();try{const r=await fetch(u,{mode:"cors",signal:t.controller.signal});if(!r.ok)throw Error("WIKI_HTTP_"+r.status);const d=await r.json();return Object.values(d.query?.pages||{}).filter(x=>!x.missing).sort((a,b)=>(a.index||0)-(b.index||0)).map(p=>({title:p.title,description:p.extract||"",page_id:p.pageid,url:p.fullurl||"https://"+lang+".wikipedia.org/?curid="+p.pageid,wikidata_id:p.pageprops?.wikibase_item||null,source_type:"WIKIPEDIA",language:lang,verification_status:"ENCYCLOPEDIA_CONTEXT"}))}finally{t.clear()}}
async function wikipediaDirect(query){let pages=[],errors=[];for(const lang of (/[가-힣]/.test(query)?["ko","en"]:["en","ko"])){try{const rows=await wiki(lang,query);for(const r of rows)if(!pages.some(x=>x.wikidata_id&&x.wikidata_id===r.wikidata_id))pages.push(r);if(pages.length>=4)break}catch(e){errors.push(lang+":"+String(e.message||e))}}return {pages:pages.slice(0,8),errors}}
function likelyPerson(page,query){const title=norm(page.title),q=norm(query);const artistTerms=/배우|가수|뮤지션|아이돌|솔로|연예인|걸그룹|보이그룹|actor|actress|singer|musician|rapper|k-pop|idol|band|musical group|performer|entertainer/i;
 const noTerms=/footballer|football player|politician|political party|entrepreneur|soccer player|athlete|computer scientist|novelist|historian|political theorist|university|company|기업|축구선수|정치인|대학교/gi;
 const value=(title===q?8:title.includes(q)||q.includes(title)?4:0)+(artistTerms.test(page.description)?5:0)-(noTerms.test(page.description)?4:0);
 return value}
function classify(text){return /배우|actor|actress|드라마|영화|television series/i.test(text)?{type:"ACTOR",confidence:"INFERRED_FROM_WIKIPEDIA"}:/가수|아이돌|그룹|싱어|singer|k.pop|band|rapper|musician/i.test(text)?{type:"MUSIC",confidence:"INFERRED_FROM_WIKIPEDIA"}:{type:"UNKNOWN",confidence:"UNDETERMINED"}}
async function gdelt(query){const u="https://api.gdeltproject.org/api/v2/doc/doc?"+new URLSearchParams({query:'"'+query.replaceAll('"',"")+'" (concert OR tour OR fanmeeting OR ticket)',mode:"artlist",format:"json",maxrecords:"35",timespan:"3months",sort:"DateDesc"});const t=timeout(12000);try{const r=await fetch(u,{mode:"cors",signal:t.controller.signal});if(!r.ok)throw Error("GDELT_HTTP_"+r.status);const d=await r.json();return (d.articles||[]).filter(x=>/^https:\/\//.test(x.url||"")).map(x=>({id:"gdelt:"+String(x.url).slice(-120),title:x.title,url:x.url,published_at:x.seendate||null,source_type:x.domain||"GDELT",status:"UNVERIFIED_SIGNAL",evidence_grade:"C_PRESS",provider:"GDELT DOC",source_url:"https://www.gdeltproject.org/"}))}finally{t.clear()}}
async function discover(query,feed,curated){const started=new Date().toISOString();const articleRows=(feed?.observations||[]).filter(a=>{const line=norm(a.title);return line.includes(norm(query))||(curated?.aliases||[]).some(alias=>line.includes(norm(alias)))}).slice(0,40).map(a=>({id:a.id,title:a.title,url:a.url,published_at:a.published_at||null,source_type:a.source_name||"PRESS",status:"UNVERIFIED_SIGNAL",evidence_grade:"C_PRESS"}));
 let pages=[],errors=[];if(curated){pages=[{title:curated.name,description:curated.bio||"",url:curated.official_url||curated.source,source_type:"CURATED_DOSSIER",verification_status:curated.verification||"REVIEWED"}]}
 const [wikiResult,gdeltResult]=await Promise.all([wikipediaDirect(query),gdelt(query).catch(e=>{errors.push("GDELT:"+String(e?.message||e));return []})]);pages=pages.concat(wikiResult.pages);errors=errors.concat(wikiResult.errors);for(const item of gdeltResult){if(!articleRows.some(x=>x.url===item.url))articleRows.push(item)}
 const ranked=[...wikiResult.pages].sort((a,b)=>likelyPerson(b,query)-likelyPerson(a,query));const primary=ranked[0]||null;
 const description=primary?.description||"";const type=curated?.scenario_kind==="actor_fanmeeting"?{type:"ACTOR",confidence:"CURATED"}:curated?{type:"MUSIC",confidence:"CURATED"}:classify(description);
 const canonical=curated?.name||primary?.title||query;
 const verifiedHistory=(curated?.events||[]).map(e=>({...e,data_quality:"PUBLISHED_EVENT_SOURCE",paid_tickets:null,sellable_capacity:null,boxoffice_gross:null}));
 const research={schema:1,query,canonical_name:canonical,normalized_query:norm(query),researched_at:started,profile:{name:canonical,summary:description,source_url:primary?.url||curated?.official_url||null,source_class:primary?"ENCYCLOPEDIA_CONTEXT":curated?"CURATED":"NO_SOURCE",type:type.type,type_confidence:type.confidence,agency:curated?.agency||null,agency_source:curated?.source||null,agency_status:curated?"CURATED_SOURCE":"NOT_VERIFIED",wikidata_id:primary?.wikidata_id||null},profiles:pages,events:verifiedHistory,news:articleRows,source_links:[
 {name:"Official agency & tour",url:urlSearch(query,'"official" "agency" concert tour announcement'),status:"SEARCH_DISCOVERY_NOT_VERIFIED"},
 {name:"Ticketing & seat map",url:urlSearch(query,"fan meeting concert tickets ticketing venue price"),status:"SEARCH_DISCOVERY_NOT_VERIFIED"},
 {name:"Box office & paid attendance",url:urlSearch(query,"Pollstar Billboard Boxscore gross paid tickets attendance"),status:"SEARCH_DISCOVERY_NOT_VERIFIED"},
 {name:"Rights & local promoter",url:urlSearch(query,"tour local promoter guarantee rights 2027"),status:"SEARCH_DISCOVERY_NOT_VERIFIED"}],
 metrics:{paid_attendance:null,realized_gross:null,show_sellable_capacity:null,tour_rights_available:null},
 quality:{verified_event_count:verifiedHistory.length,news_signals:articleRows.length,errors,level:curated?"CURATED_PLUS_LIVE_DISCOVERY":primary?"WIKIPEDIA_PLUS_LIVE_DISCOVERY":"NEWS_DISCOVERY_ONLY"},
 scenario_basis:"NOT_AN_ARTIST_DEMAND_FORECAST"};
 return put(query,research)}
window.TBIResearch={discover,read,saved,list,norm,html,DBKEY};
})();