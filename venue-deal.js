/* Venue-specific ticket-tier BEP and deal economics. All occupancy is scenario based. */
(()=>{"use strict";
const SETTINGS="tbi-venue-deal-v1",compact=x=>Number(x).toLocaleString(undefined,{maximumFractionDigits:1});
const escape=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const fromStorage=()=>{try{return JSON.parse(localStorage.getItem(SETTINGS)||"{}")}catch{return{}}};
const persist=(k,v)=>{try{const d=fromStorage();d[k]=v;localStorage.setItem(SETTINGS,JSON.stringify(d))}catch{}};
const toNumber=(x,fallback=0)=>x===""||x===null||x===undefined?fallback:Number(x);
const allowed=(x,min,max,fallback)=>Number.isFinite(x)&&x>=min&&x<=max?x:fallback;
const defaultMix=names=>names.map((name,i)=>/access|障礙|장애/i.test(name)?0:[15,25,35,25][i]??0);
const getSettings=(key,event,feed,defaultProduction)=>{const stored=fromStorage()[key]||{};const tierMix=defaultMix(event.ticket_tiers.map(x=>x.name));
const fx=feed?.fx||{},twdrate=Number(fx.TWD?.rate),usdrate=Number(fx.USD?.rate);
return {seats:allowed(toNumber(stored.seats,event.venue_seated_estimate||2000),1,60000,event.venue_seated_estimate||2000),
 occupancy:allowed(toNumber(stored.occupancy,70),0,100,70),
 mixes:Array.isArray(stored.mixes)&&stored.mixes.length===tierMix.length?stored.mixes:tierMix,
 productionUsd:allowed(toNumber(stored.productionUsd,defaultProduction),0,10000000,defaultProduction),
 guaranteeUsd:allowed(toNumber(stored.guaranteeUsd,0),0,10000000,0),
 withholding:allowed(toNumber(stored.withholding,0),0,50,0),
 feePercent:allowed(toNumber(stored.feePercent,7),0,40,7),
 taxPercent:allowed(toNumber(stored.taxPercent,0),0,30,0),
 riskPercent:allowed(toNumber(stored.riskPercent,2),0,30,2),
 targetMargin:allowed(toNumber(stored.targetMargin,12),0,70,12),
 krwPerTwd:allowed(toNumber(stored.krwPerTwd,twdrate),1,10000,twdrate),
 krwPerUsd:allowed(toNumber(stored.krwPerUsd,usdrate),100,10000,usdrate),
 fxSourceDate:fx.TWD?.date||null,
 currency:event.ticket_currency||"TWD"}};
function calculate(v,tiers){const weights=v.mixes.map(x=>Math.max(0,Number(x)||0)),totalWeight=weights.reduce((a,b)=>a+b,0);const weighted=totalWeight?tiers.reduce((a,item,i)=>a+item.price*weights[i],0)/totalWeight:0;
const sold=v.seats*v.occupancy/100,gbo=sold*weighted,net=gbo/(1+v.taxPercent/100),fees=net*v.feePercent/100,risk=gbo*v.riskPercent/100;
const production=v.productionUsd*v.krwPerUsd/v.krwPerTwd;
const mgGross=v.guaranteeUsd*v.krwPerUsd/v.krwPerTwd/(1-v.withholding/100);
const cost=production+fees+risk+mgGross,profit=net-cost,margin=net?profit/net*100:0;
const netContributionPerTicket=weighted*((1-v.feePercent/100)/(1+v.taxPercent/100)-v.riskPercent/100);
const fixed=production+mgGross;
const bepTickets=netContributionPerTicket>0?Math.ceil(fixed/netContributionPerTicket):Infinity;
const bepPercent=bepTickets/v.seats*100;
const availableForMg=net*(1-v.targetMargin/100)-fees-risk-production;
const maxMgLocal=availableForMg*(1-v.withholding/100);
const maxMgUsd=maxMgLocal*v.krwPerTwd/v.krwPerUsd;
const outcomes=[50,60,70,80,90,100].map(occ=>{const gross=v.seats*occ/100*weighted,afterTax=gross/(1+v.taxPercent/100),expense=afterTax*v.feePercent/100+gross*v.riskPercent/100+fixed;return{occ,sold:v.seats*occ/100,gross,profit:afterTax-expense}});
return{weighted,sold,gbo,net,fees,risk,production,mgGross,cost,profit,margin,bepTickets,bepPercent,maxMgLocal,maxMgUsd,outcomes,totalWeight};}
const formatter=(amount,c)=>new Intl.NumberFormat("en-US",{maximumFractionDigits:0}).format(Math.round(amount))+" "+c;
function component(event,lang,feed,defaultProduction){
const ko=lang!=="en",t=(k,e)=>ko?k:e;const key=(event.date||"date")+":"+event.city+":"+event.venue;
let v=getSettings(key,event,feed,defaultProduction);
const tiers=event.ticket_tiers||[];
const content=document.getElementById("venue-deal-slot");if(!content)return;
const title=escape(event.city+" · "+event.venue),source=escape(event.source||"");
content.innerHTML='<section class="section" id="venue-deal"><h2>03. '+t("실증 티켓 기반 BEP · 개런티 협상","Source-Based Ticket BEP & Guarantee Negotiation")+'</h2>'+
'<p class="desc">'+t("공식 티켓 등급과 확인된 베뉴를 사용합니다. 등급별 판매 비중, 실제 판매 가능 좌석, 제작비, 목표 이익률은 수정 가능한 가정입니다. 실판매 실적은 불필요합니다.","Uses published ticket tiers and event venue. Ticket mix, sellable inventory, costs and target margin are adjustable assumptions. Actual paid sales are not required.")+'</p>'+
'<div class="chips"><span class="chip verified">'+escape(event.source_type)+' · '+t("공식 티켓","Published ticket tiers")+'</span><span class="chip assumed">'+t("시설 참고 케파 약 "+compact(event.venue_seated_estimate)+"석 ≠ 공연별 확정 판매 좌석","Approx. "+compact(event.venue_seated_estimate)+" venue seats ≠ verified show sellable")+'</span></div>'+
'<div class="source"><div><b>'+title+'</b><div class="hint">'+escape(event.date||"")+'</div></div><a href="'+source+'" target="_blank" rel="noopener">'+t("공식 예매처 원출처","Official Ticketing Source")+' ↗</a></div>'+
'<div class="grid3" id="venue-main-fields" style="margin:16px 0">'+
'<div class="field"><label>'+t("판매 가능 객석 가정","Assumed Sellable Seats")+'</label><input id="vdeal-seats" type="number" min="1" max="60000" value="'+v.seats+'"></div>'+
'<div class="field"><label>'+t("제작·운영비 USD (회당)","Production & Operations USD / Show")+'</label><input id="vdeal-productionUsd" type="number" min="0" step="1000" value="'+v.productionUsd+'"></div>'+
'<div class="field"><label>'+t("아티스트 NET MG USD (회당)","Artist NET MG USD / Show")+'</label><input id="vdeal-guaranteeUsd" type="number" min="0" step="1000" value="'+v.guaranteeUsd+'"></div>'+
'</div>'+
'<h3>'+t("공식 티켓 등급 및 수익 가중 평균가(ATP) 설정","Published Tiers & Weighted Average Price (ATP) Model")+'</h3><div class="tablewrap"><table><thead><tr><th>'+t("등급","Tier")+'</th><th>'+t("공식 가격","Published Face Value")+'</th><th>'+t("배정 가중치 (가정)","Tier Mix Weight (Assumption)")+'</th></tr></thead><tbody>'+
tiers.map((tier,i)=>'<tr><td>'+escape(tier.name)+'</td><td>'+formatter(tier.price,v.currency)+'</td><td><input aria-label="'+escape(tier.name)+' allocation weight" type="number" min="0" max="100" step="1" style="max-width:110px" data-vdeal-mix="'+i+'" value="'+v.mixes[i]+'">%</td></tr>').join("")+'</tbody></table></div>'+
'<p class="hint">'+t("가중치 합계는 자동 정규화하여 평균가에 적용합니다. VIP 좌석 비율 등 실제 좌석 배분은 원자료 없으면 확정하지 않습니다.","Weights are normalized automatically when computing average price. Actual seat allotments remain unverified.")+'</p>'+
'<div class="slidergrid" style="margin:16px 0">'+
[['occupancy',t("가정 판매율","Scenario Sell-Through"),0,100,1],['targetMargin',t("목표 영업이익률","Target Operating Margin"),0,40,1],['feePercent',t("실수입 기준 예매 수수료","Ticketing Fee % Net Sales"),0,25,1],['taxPercent',t("티켓가격에 포함된 세율","Tax Included in Ticket Price"),0,20,1],['withholding',t("NET MG 원천세율·그로스업","NET MG Withholding Tax"),0,35,1],['riskPercent',t("매출 기준 리스크 준비금","Reserve % Gross Ticket Sales"),0,20,1]].map(([k,label,min,max,step])=>'<div class="field"><label>'+label+' <strong id="vdeal-'+k+'-value" class="value">'+v[k]+'%</strong></label><input aria-label="'+escape(label)+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="vdeal-'+k+'" value="'+v[k]+'"></div>').join("")+'</div>'+
'<div class="grid2" style="margin-bottom:16px"><div class="field"><label>1 TWD → KRW · '+t("참조 환율","Reference FX")+'</label><input id="vdeal-krwPerTwd" type="number" min="1" step=".01" value="'+(v.krwPerTwd||"")+'"></div><div class="field"><label>1 USD → KRW · '+t("참조 환율","Reference FX")+'</label><input id="vdeal-krwPerUsd" type="number" min="100" step=".01" value="'+(v.krwPerUsd||"")+'"></div></div>'+
'<div id="vdeal-outputs"></div><p class="hint">'+t("환율 기준일: ","FX publication date: ")+escape(v.fxSourceDate||"—")+' · '+t("금액은 가정 기반 모델입니다. 실판매량·계약 MG·원천세 적용 방식은 별도 확인 대상입니다.","Scenario-only forecast. Actual sold tickets, agency guarantees, and tax applicability require independent checks.")+'</p></section>';
const root=content.querySelector("#venue-deal");
const ids=["seats","productionUsd","guaranteeUsd","occupancy","targetMargin","feePercent","taxPercent","withholding","riskPercent","krwPerTwd","krwPerUsd"];
function update(){const m=calculate(v,tiers),out=root.querySelector("#vdeal-outputs");
if(!out)return;
const resultNumber=(n,c="TWD")=>Number.isFinite(n)?formatter(n,c):"—";
const bep=(Number.isFinite(m.bepTickets)?compact(m.bepTickets)+" "+t("장","tickets")+" / "+compact(m.bepPercent)+"%":"—");
out.innerHTML='<div class="kpis" style="margin:18px 0">'+[
[t("가중 평균 티켓가","Weighted Ticket ATP"),resultNumber(m.weighted),t("티켓 등급 비중 가정","Assumed tier mix")],
[t("BEP 판매 장수 · 점유율","BEP Tickets · Sell-Through"),bep,Number.isFinite(m.bepPercent)&&m.bepPercent>100?t("현재 케파에서 손익분기 불가","BEP exceeds capacity"):t("실판매 실적 불필요","No historic sold data needed")],
[t("예상 GBO · 매출총액","Projected Gross Ticket Revenue"),resultNumber(m.gbo),t("판매율 "+compact(v.occupancy)+"% 가정","Sell-through "+compact(v.occupancy)+"% scenario")],
[t("회당 MG 최대 협상 여력","Negotiable Max MG / Show"),resultNumber(Math.max(0,m.maxMgUsd),"USD"),t("목표 이익률 "+compact(v.targetMargin)+"%","Target margin "+compact(v.targetMargin)+"%")]
].map(([a,b,c])=>'<div class="kpi"><div class="label">'+a+'</div><div class="big" style="font-size:20px">'+b+'</div><div class="sub">'+c+'</div></div>').join("")+'</div>'+
'<h3>'+t("예상 매출·비용·순손익 (현지통화 TWD)","Projected P&L (TWD Local Currency)")+'</h3><div class="statement">'+
[[t("티켓 GBO","Gross Box Office"),m.gbo],[t("티켓 세금 차감 후","Sales Net of Included Tax"),m.net],[t("예매 수수료","Ticketing Fees"),-m.fees],[t("제작·운영비","Production Costs"),-m.production],[t("아티스트 MG (WHT 포함)","Artist MG incl. WHT"),-m.mgGross],[t("리스크 충당금","Contingency Reserve"),-m.risk],[t("예상 손익","Projected Operating Profit"),m.profit]].map(([label,num])=>'<p><span>'+label+'</span><strong>'+resultNumber(num)+'</strong></p>').join("")+'</div>'+
'<h3>'+t("가정 판매율별 손익 민감도","Sell-Through Sensitivity")+'</h3><div class="tablewrap"><table><thead><tr><th>'+t("판매율","Sell-Through")+'</th><th>'+t("예상 유료 좌석","Projected Ticket Sales")+'</th><th>GBO (TWD)</th><th>'+t("영업손익 (TWD)","Operating Profit (TWD)")+'</th></tr></thead><tbody>'+m.outcomes.map(o=>'<tr'+(o.occ===Math.round(v.occupancy)?' class="total"':'')+'><td>'+o.occ+'%</td><td>'+compact(o.sold)+'</td><td>'+resultNumber(o.gross)+'</td><td>'+resultNumber(o.profit)+'</td></tr>').join("")+'</tbody></table></div>'+
(m.bepPercent>100?'<div class="warn">'+t("경고: 현재 가정에서는 판매율 100%여도 BEP 불가능합니다. MG·제작비·가격·베뉴 규모 재협상이 필요합니다.","Warning: Even 100% occupancy cannot break even. Renegotiate MG, costs, prices, or venue scale.")+'</div>':'')+
(m.maxMgUsd<0?'<div class="warn">'+t("해당 목표 이익률을 만족하는 개런티 여력이 없습니다. 제시된 $0은 제안 가능한 확정 개런티가 아니라 수익성 부족의 표시입니다.","No budget for positive MG at the requested target margin. A $0 ceiling signals inadequate unit economics, NOT a binding offer.")+'</div>':'');
for(const key of ["occupancy","targetMargin","feePercent","taxPercent","withholding","riskPercent"]){const x=root.querySelector("#vdeal-"+key+"-value");if(x)x.textContent=compact(v[key])+"%"}
}
root.addEventListener("input",ev=>{const el=ev.target;const mix=el.getAttribute("data-vdeal-mix");if(mix!==null){v.mixes[Number(mix)]=allowed(toNumber(el.value),0,100,0)}else{const key=el.id.replace(/^vdeal-/,"");if(ids.includes(key))v[key]=Number(el.value)}persist(key,v);update()});
update();
}
function mount(artist,feed,lang,productionFn){const slot=document.getElementById("venue-deal-slot");if(!slot)return;const event=artist?.events?.find(e=>e.ticket_currency==="TWD"&&e.ticket_tiers?.length&&e.venue);if(!event){slot.innerHTML="";return}
const productionUSD=productionFn?productionFn(event.venue_seated_estimate||2000):0;
component(event,lang,feed,productionUSD)}
window.TBI_Venue={mount,calculate};
})();