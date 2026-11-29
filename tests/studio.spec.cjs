const {test,expect}=require('@playwright/test');
test('Studio loads JISOO data, production, valuation and language',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await expect(page.locator('#routing-bars .cityrow')).toHaveCount(10);
 await expect(page.locator('#pl-results .kpi')).toHaveCount(4);
 await expect(page.locator('#mg-results .scenario > div')).toHaveCount(3);
 await expect(page.locator('table')).toHaveCount(5);
 await expect(page.getByText('TIDE BRIDGE INTELLIGENCE')).toBeVisible();
 const prev=await page.locator('#pl-results').innerText();
 await page.locator('[data-range="sell"]').fill('70');
 const next=await page.locator('#pl-results').innerText();
 expect(next).not.toBe(prev);
 await page.locator('[data-lang="en"]').click();
 await expect(page.getByText('Integrated P&L Simulator')).toBeVisible();
 await expect(page.getByText('2027 Proposed Tour Capacity')).toBeVisible();
 expect(errors).toEqual([]);
});
test('Research source and scenario data are clearly distinguished',async({page})=>{
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await expect(page.getByText(/168,000/).first()).toBeVisible();
 await expect(page.locator('#evidence')).toContainText('ASSUMPTION');
 await expect(page.locator('#evidence')).toContainText('UNKNOWN');
 await page.locator('#artist').fill('ATEEZ');
 await page.locator('#search button[type=submit], #search button:not([type])').first().click();
 await expect(page.locator('#overview')).toContainText('ATEEZ');
 await expect(page.locator('#history')).toContainText('검증된 아티스트 공연 이력');
});


test('Lee Dong-wook search loads actor fan meeting dossier and never carries over JISOO scenario',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await page.locator('#artist').fill('이동욱');
 await page.locator('#search button').first().click();
 await expect(page.locator('#overview')).toContainText('KINGKONG by STARSHIP');
 await expect(page.locator('#history')).toContainText('Grand Cube Osaka');
 await expect(page.locator('#history')).toContainText('22,000 JPY');
 await expect(page.locator('#routing-bars .cityrow')).toHaveCount(8);
 await expect(page.locator('#routing-bars')).not.toContainText('Kuala Lumpur');
 await expect(page.locator('#history')).not.toContainText('168,000');
 await expect(page.locator('#mg-results')).toBeVisible();
 await expect(page.locator('#v-mg')).toContainText('$0');
 await page.locator('[data-lang="en"]').click();
 await expect(page.locator('#overview')).toContainText('KINGKONG by STARSHIP');
 await expect(page.locator('#history')).toContainText('Grand Cube Osaka');
 expect(errors).toEqual([]);
});


test('Arbitrary IP search builds a dossier and saves it automatically',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
 await page.locator('#artist').fill('SEVENTEEN');
 await page.locator('#search button').first().click();
 await expect(page.locator('#overview')).toContainText('SEVENTEEN');
 await expect(page.locator('#research')).toContainText('리서치');
 await expect(page.locator('#ip-db')).toContainText('SEVENTEEN',{timeout:45000});
 const record=await page.evaluate(()=>window.TBIResearch?.saved('SEVENTEEN'));
 expect(record).toBeTruthy();
 expect(record.source_links.length).toBeGreaterThan(1);
 expect(record.profile.summary?.length||0).toBeGreaterThan(50);
 console.log("research_providers",JSON.stringify({summary_chars:record.profile.summary?.length||0,profile_source:record.profile.source_url,news:record.news?.length,errors:record.quality?.errors}));
 expect(record.metrics.paid_attendance).toBeNull();
 expect(record.metrics.show_sellable_capacity).toBeNull();
 await page.reload();
 await expect(page.locator('#ip-db')).toContainText('SEVENTEEN',{timeout:45000});
 await expect(page.locator('#overview')).toContainText('SEVENTEEN');
 expect(errors).toEqual([]);
});


test('Taipei finalized venue and official ticket tiers displayed, with separate unverified 1400 claim',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await page.locator('#artist').fill('이동욱');
 await page.locator('#search button').first().click();
 await expect(page.locator('#history')).toContainText('NTU Sports Center 1F');
 await expect(page.locator('#history')).toContainText('Taipei Heping Basketball Gymnasium');
 await expect(page.locator('#history')).toContainText('SVIP: 5,880');
 await expect(page.locator('#history')).toContainText('VIP: 4,880');
 await expect(page.locator('#history')).toContainText('1,400');
 await expect(page.locator('#history')).toContainText('사용자 제보/미검증');
 await expect(page.locator('#history')).toContainText('실제 판매 가능 좌석은 미확인');
 const dossier=await page.evaluate(async()=>{const x=await fetch('./data/artist-research.json');const d=await x.json();return d.artists.find(a=>a.id==='LEE_DONG_WOOK').events.find(e=>e.city==='Taipei')});
 expect(dossier.sellable_capacity).toBeNull();
 expect(dossier.paid_tickets).toBeNull();
 expect(dossier.venue_seated_estimate).toBe(2000);
 expect(dossier.ticket_prices).toEqual([5880,4880,3880,2880,1440]);
 expect(errors).toEqual([]);
});

test('Lee Dong-wook Taipei source ticket tiers enable venue-level BEP and guarantee simulation without paid-sales data',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await page.locator('#artist').fill('이동욱');
 await page.locator('#search button').first().click();
 await expect(page.locator('#venue-deal')).toContainText('NTU Sports Center 1F');
 await expect(page.locator('#venue-deal')).toContainText('SVIP');
 await expect(page.locator('#venue-deal')).toContainText('5,880 TWD');
 await expect(page.locator('#venue-deal')).toContainText('BEP 판매 장수');
 await expect(page.locator('#venue-deal')).toContainText('개런티');
 await expect(page.locator('#vdeal-seats')).toHaveValue('2000');
 await expect(page.locator('#history')).toContainText('실제 판매 가능 좌석은 미확인');
 const prev=await page.locator('#vdeal-outputs').innerText();
 await page.locator('#vdeal-guaranteeUsd').fill('25000');
 const changed=await page.locator('#vdeal-outputs').innerText();
 expect(changed).not.toBe(prev);
 const e=await page.evaluate(()=>window.TBI_Venue.calculate({seats:2000,occupancy:70,mixes:[15,25,35,25,0],productionUsd:0,guaranteeUsd:0,withholding:0,feePercent:0,taxPercent:0,riskPercent:0,targetMargin:12,krwPerTwd:45,krwPerUsd:1450},[{name:'SVIP',price:5880},{name:'VIP',price:4880},{name:'A',price:3880},{name:'B',price:2880},{name:'Accessible',price:1440}]));
 expect(e.bepTickets).toBe(0);
 expect(e.weighted).toBe(4180);
 expect(e.sold).toBe(1400);
 expect(errors).toEqual([]);
});
test('IP catalog groups actors, male and female K-pop by agency, filters historical events and exports data',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await expect(page.locator('#ip-master-catalog')).toContainText('124');
 await expect(page.locator('#ip-master-catalog')).toContainText('25');
 await expect(page.locator('#ip-master-catalog')).toContainText('판권');
 await page.locator('#catalog-category').selectOption('GIRL_GROUP');
 await expect(page.locator('#ip-master-catalog tbody').first()).toContainText('BABYMONSTER');
 await expect(page.locator('#ip-master-catalog tbody').first()).not.toContainText('SEVENTEEN');
 await page.locator('#catalog-category').selectOption('');
 await page.locator('#catalog-search').fill('P1Harmony');
 await expect(page.locator('#ip-master-catalog tbody').first()).toContainText('P1Harmony');
 await expect(page.locator('#ip-master-catalog tbody').nth(1)).toContainText('Amsterdam');
 await page.locator('#catalog-json').click();
 const catalog=await page.evaluate(async()=>{const r=await fetch('./data/ip-catalog.json');return r.json()});
 expect(catalog.records.length).toBe(124);
 expect(catalog.records.every(x=>x.rights_availability==='UNKNOWN_NOT_OFFERED')).toBe(true);
 expect(errors).toEqual([]);
});


test('IVE official tour history covers 2025 Seoul and 2026 international venue names',async({page})=>{
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await page.locator('#catalog-search').fill('IVE');
 await expect(page.locator('#ip-master-catalog tbody').nth(1)).toContainText('Scotiabank Arena');
 await expect(page.locator('#ip-master-catalog tbody').nth(1)).toContainText('Taipei Arena');
 await page.locator('#catalog-year').selectOption('2025');
 await expect(page.locator('#ip-master-catalog tbody').nth(1)).toContainText('KSPO DOME');
 await expect(page.locator('#ip-master-catalog tbody').nth(1)).not.toContainText('Taipei Arena');
 const rows=await page.evaluate(async()=>{const d=await(await fetch('./data/ip-events.json')).json();return d.events.filter(x=>x.artist==='IVE')});
 expect(rows.length).toBe(23);
 expect(rows.every(x=>x.paid_attendance===null&&x.show_sellable_capacity===null)).toBe(true);
});


test('Parent label company tree opens artist IP detail with actual venue and ticket tiers',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 expect(await page.locator('#company-tree .agency-group').count()).toBeGreaterThanOrEqual(20);
 await expect(page.locator('#company-tree')).toContainText('HYBE');
 await expect(page.locator('#company-tree')).toContainText('BIGHIT MUSIC');
 await expect(page.locator('#company-tree')).toContainText('PLEDIS Entertainment');
 await expect(page.locator('#company-tree')).toContainText('KINGKONG by STARSHIP');
 await page.locator('[data-detail-ip="SEVENTEEN"]').first().click();
 await expect(page.locator('#ip-detail')).toContainText('SEVENTEEN');
 await expect(page.locator('#ip-detail')).toContainText('Goyang Stadium');
 await expect(page.locator('#ip-detail')).toContainText('198,000');
 await expect(page.locator('#ip-detail')).toContainText('UNKNOWN');
 await page.locator('[data-detail-ip="LEE DONG WOOK"]').first().click();
 await expect(page.locator('#ip-detail')).toContainText('LEE DONG WOOK');
 await expect(page.locator('#ip-detail')).toContainText('NTU Sports Center 1F');
 await expect(page.locator('#ip-detail')).toContainText('SVIP');
 await page.locator('#detail-analyze').click();
 await expect(page.locator('#overview')).toContainText('KINGKONG by STARSHIP');
 expect(errors).toEqual([]);
});


test('Korean IME composition does not replace input and Hangul aliases find artists',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 const before=await page.locator('#catalog-search').evaluate(el=>{window._imeInput=el;return el.isConnected});
 expect(before).toBe(true);
 await page.locator('#catalog-search').evaluate(el=>{
   el.focus();
   el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:''}));
   el.value='이동';
   el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:'이동',isComposing:true}));
 });
 await page.waitForTimeout(280);
 const kept=await page.evaluate(()=>document.querySelector('#catalog-search')===window._imeInput);
 expect(kept).toBe(true);
 await page.locator('#catalog-search').evaluate(el=>{
   el.value='이동욱';
   el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'이동욱'}));
   el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'이동욱'}));
 });
 await expect(page.locator('#ip-master-catalog tbody').first()).toContainText('LEE DONG WOOK');
 await expect(page.locator('#ip-master-catalog tbody').first()).not.toContainText('SEVENTEEN');
 await page.locator('#catalog-search').fill('세븐틴');
 await expect(page.locator('#ip-master-catalog tbody').first()).toContainText('SEVENTEEN');
 await expect(page.locator('#catalog-search')).toHaveValue('세븐틴');
 expect(errors).toEqual([]);
});
test('Agency tree is primary, raw IP table collapsed until requested',async({page})=>{
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await expect(page.locator('#company-tree')).toBeVisible();
 await expect(page.locator('#catalog-raw-table')).not.toHaveAttribute('open',/.+/);
 await page.locator('#catalog-raw-table summary').click();
 await expect(page.locator('#catalog-raw-table')).toHaveAttribute('open',/.*/);
});

test('New domestic fanmeeting actor enters ANIC agency tree as priority A with verified ticket tiers',async({page})=>{
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await page.locator('#catalog-search').fill('김윤식');
 await expect(page.locator('#company-tree')).toContainText('애닉이엔티');
 await page.locator('[data-detail-ip="김윤식"]').first().click();
 await expect(page.locator('#ip-detail')).toContainText('김윤식');
 await expect(page.locator('#ip-detail')).toContainText('2026-12-19');
 await expect(page.locator('#ip-detail')).toContainText('백주년기념관 콘서트홀');
 await expect(page.locator('#ip-detail')).toContainText('132,000');
 await expect(page.locator('#ip-detail')).toContainText('OFFICIAL_DOMESTIC_FANMEETING');
 const dataset=await page.evaluate(async()=>{
  const d=await (await fetch('./data/ip-events.json')).json();
  const q=await (await fetch('./data/ip-qualification.json')).json();
  return {shows:d.events.filter(x=>x.artist==='김윤식'),priority:q.records.find(x=>x.name==='김윤식')};
 });
 expect(dataset.shows.length).toBe(2);
 expect(dataset.shows.map(x=>x.time_local)).toEqual(['15:00','19:00']);
 expect(dataset.shows.every(x=>x.published_ticket_tiers[0].price===132000&&x.show_sellable_capacity===null&&x.paid_attendance===null)).toBe(true);
 expect(dataset.priority.tier).toBe('A');
 expect(errors).toEqual([]);
});