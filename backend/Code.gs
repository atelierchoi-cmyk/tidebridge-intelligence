/** Tide Bridge Intelligence V7.1 – Google Sheets backend.
 * Create as a BOUND script via master sheet > Extensions > Apps Script.
 * Execute as the sheet owner. Do not deploy this as an anonymous write API.
 * This code does not claim official sources are verified automatically.
 */
const TBI = Object.freeze({
  SHEET_ID:'1PxQ3Scs2W5ZJFhACXss1tGoCeXvjv08zDp7Ov5vy4zU',
  SHEETS:['ARTISTS','EVENTS','VENUES','TICKET_TIERS','BOXOFFICE','EVIDENCE','OPPORTUNITIES','FX_DAILY','BRIEFINGS','AUDIT_LOG'],
  SOURCES:[
    {name:'Google News – global tours',url:'https://news.google.com/rss/search?q=K-pop%20world%20tour%202027&hl=en-US&gl=US&ceid=US:en'},
    {name:'Google News – fan meetings',url:'https://news.google.com/rss/search?q=K-pop%20fan%20meeting%20tour&hl=en-US&gl=US&ceid=US:en'}
  ]
});
function tbiSheet_(name){
  if(TBI.SHEETS.indexOf(name)<0)throw Error('Unknown table: '+name);
  const s=SpreadsheetApp.openById(TBI.SHEET_ID).getSheetByName(name);
  if(!s)throw Error('Missing DB tab: '+name);
  return s;
}
function tbiHeaders_(s){return s.getRange(1,1,1,s.getLastColumn()).getValues()[0].map(String)}
function tbiRead(name,limit){
  const s=tbiSheet_(name),count=Math.max(0,Math.min(s.getLastRow()-1,Number(limit)||100));
  if(!count)return [];
  const h=tbiHeaders_(s),rows=s.getRange(2,1,count,h.length).getValues();
  return rows.map(row=>Object.fromEntries(h.map((k,i)=>[k,row[i]])));
}
function tbiAppend_(name,record){
  const s=tbiSheet_(name),keys=tbiHeaders_(s);
  const row=keys.map(k=>record[k]===undefined||record[k]===null?'':record[k]);
  s.appendRow(row);
}
function tbiLog_(action,id,detail){
  tbiAppend_('AUDIT_LOG',{log_id:Utilities.getUuid(),timestamp:new Date(),actor:Session.getEffectiveUser().getEmail(),action:action,target_id:id,before:'',after:String(detail||'').slice(0,500)});
}
function tbiEvidenceCheck_(v){
  if(!v||!v.source_url||!/^https:\/\/[^ ]+/.test(v.source_url))throw Error('Original HTTPS source URL required');
  if(!v.entity_id||!v.field_name)throw Error('entity_id and field_name required');
  if(v.status==='APPROVED'&&!v.reviewer)throw Error('Reviewer required to approve evidence');
  const vals=['PENDING','APPROVED','REJECTED'];
  if(vals.indexOf(v.status)<0)throw Error('Invalid status');
  if(v.field_name==='sellable_capacity'&&v.status==='APPROVED'&&!(Number(v.field_value)>0))throw Error('Sellable capacity must be a positive sourced number');
  if(v.status==='APPROVED'&&v.grade==='D_COMMUNITY')throw Error('Community report cannot be approved as verified primary evidence');
}
function tbiAddEvidence(record){
  const lock=LockService.getDocumentLock()||LockService.getScriptLock();lock.waitLock(20000);
  try{
    const r=Object.assign({},record);
    r.evidence_id=r.evidence_id||Utilities.getUuid();
    r.retrieved_at=r.retrieved_at||new Date().toISOString();
    r.status=r.status||'PENDING';
    tbiEvidenceCheck_(r);
    const existing=tbiRead('EVIDENCE',1000).some(x=>x.entity_id===r.entity_id&&x.field_name===r.field_name&&String(x.field_value)===String(r.field_value)&&x.source_url===r.source_url);
    if(existing)return {saved:false,reason:'duplicate'};
    tbiAppend_('EVIDENCE',r);tbiLog_('ADD_EVIDENCE',r.evidence_id,r.field_name);
    return {saved:true,id:r.evidence_id};
  }finally{lock.releaseLock()}
}
function tbiRefreshFx(){
  const pairs=['USD','JPY','TWD','THB','HKD','EUR','PHP'];
  const now=new Date(),results=[];
  for(const c of pairs){
    try{
      const url='https://api.frankfurter.dev/v2/rate/'+c+'/KRW';
      const response=UrlFetchApp.fetch(url,{muteHttpExceptions:true,followRedirects:true});
      if(response.getResponseCode()!==200)throw Error('HTTP '+response.getResponseCode());
      const r=JSON.parse(response.getContentText());
      if(!r.date||!(Number(r.rate)>0))throw Error('Invalid response');
      const present=tbiRead('FX_DAILY',500).some(x=>String(x.date)===r.date&&x.base_currency===c&&x.quote_currency==='KRW'&&Number(x.rate)===r.rate);
      if(!present)tbiAppend_('FX_DAILY',{date:r.date,base_currency:c,quote_currency:'KRW',rate:r.rate,provider:'Frankfurter reference',source_url:url,retrieved_at:now.toISOString()});
      results.push({currency:c,date:r.date,rate:r.rate,added:!present});
    }catch(e){results.push({currency:c,error:String(e)})}
  }
  tbiLog_('FX_UPDATE','FX_DAILY',JSON.stringify(results));
  return results;
}
function tbiCollectSignals(){
  const results=[],existing=new Set(tbiRead('EVIDENCE',1000).map(x=>String(x.source_url||'')+'|'+String(x.field_value||'')));
  for(const feed of TBI.SOURCES){
    try{
      const response=UrlFetchApp.fetch(feed.url,{muteHttpExceptions:true,followRedirects:true});
      if(response.getResponseCode()!==200)throw Error('HTTP '+response.getResponseCode());
      const xml=XmlService.parse(response.getContentText()).getRootElement();
      const channel=xml.getChild('channel');if(!channel)throw Error('Missing RSS channel');
      const items=channel.getChildren('item').slice(0,15);
      for(const item of items){
        const title=(item.getChildText('title')||'').trim(),url=(item.getChildText('link')||'').trim();
        const published=item.getChildText('pubDate')||'',key=url+'|'+title;
        if(!title||!/^https:\/\//.test(url)||existing.has(key))continue;
        // RSS is discovery only. Google News articles are NOT official proof of rights, sellable capacity or paid attendance.
        tbiAppend_('EVIDENCE',{evidence_id:Utilities.getUuid(),entity_type:'NEWS_SIGNAL',entity_id:'UNRESOLVED',field_name:'article_title',field_value:title,unit:'text',source_url:url,published_at:published,retrieved_at:new Date().toISOString(),grade:'C_PRESS',status:'PENDING',reviewer:'',notes:'Automated discovery from '+feed.name+'; original promoter/agency source verification required'});
        existing.add(key);results.push({title:title,url:url});
      }
    }catch(e){results.push({feed:feed.name,error:String(e)})}
  }
  tbiLog_('RSS_DISCOVERY','EVIDENCE',results.length+' observations');
  return results;
}
function tbiDailyJob(){tbiRefreshFx();tbiCollectSignals()}
function tbiInstallDailyTrigger(){
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='tbiDailyJob').forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tbiDailyJob').timeBased().everyDays(1).atHour(9).create();
  return 'Daily trigger installed. Check execution log and quotas.';
}
function tbiSummary(){
  const out={refreshed_at:new Date().toISOString(),records:{}};
  for(const n of TBI.SHEETS){const s=tbiSheet_(n);out.records[n]=Math.max(0,s.getLastRow()-1)}
  return out;
}