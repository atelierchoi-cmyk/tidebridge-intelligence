const {test,expect}=require('@playwright/test');
test('Studio loads JISOO data, production, valuation and language',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'networkidle'});
 await expect(page.locator('#routing-bars .cityrow')).toHaveCount(10);
 await expect(page.locator('#pl-results .kpi')).toHaveCount(4);
 await expect(page.locator('#mg-results .scenario > div')).toHaveCount(3);
 await expect(page.locator('table')).toHaveCount(2);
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
