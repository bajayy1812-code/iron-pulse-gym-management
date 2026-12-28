/* Run with Playwright installed and the frontend served at TEST_BASE_URL.
   All API calls are mocked; no live database or payment gateway is touched. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8765';
const plans = Object.fromEntries(Object.entries({ Basic:999, Standard:1999, Premium:2999, Elite:4999 }).map(([key,monthlyPrice])=>[key,{monthlyPrice,features:['Demo feature']}]));
(async () => {
 const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), headless:true, args:['--no-sandbox'] });
 const page = await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[]; page.on('pageerror', error=>errors.push(error.message));
 await page.route('**/*', async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/api/membership/plans') return route.fulfill({json:{plans}, headers:{'access-control-allow-origin':base,'access-control-allow-credentials':'true'}});
   if(url.pathname.startsWith('/api/')) return route.fulfill({status:200,json:{},headers:{'access-control-allow-origin':base,'access-control-allow-credentials':'true'}});
   if(url.origin!==base) return route.abort();
   return route.continue();
 });
 try {
  await page.goto(base+'/index.html');
  assert.equal(await page.locator('#lBmiResult').textContent(),'—');
  assert.deepEqual(await page.locator('[data-plan-price]').allTextContents(),['999','1,999','2,999','4,999']);
  await page.locator('#lHeight').fill('180'); await page.locator('#lWeight').fill('90');
  await page.getByRole('button',{name:'Calculate BMI'}).click();
  assert.equal(await page.locator('#lBmiResult').textContent(),'27.8');
  await page.locator('#lHeight').fill('0'); await page.getByRole('button',{name:'Calculate BMI'}).click();
  assert.equal(await page.locator('#lBmiResult').textContent(),'—');
  assert.equal(await page.locator('#bmiError').isVisible(),true);
  assert.equal(await page.locator('#lHeight').getAttribute('aria-invalid'),'true');
  assert.ok(page.url().endsWith('index.html'));
  await page.getByRole('link',{name:'Choose Premium',exact:true}).click();
  await page.waitForURL('**/register.html?plan=Premium');
  assert.match(await page.locator('.selection-notice').textContent(),/Premium/);
  const gender=await page.locator('#gender').inputValue(); assert.equal(gender,'');
  await page.getByRole('link',{name:'Log In Instead'}).click();
  await page.waitForURL('**/login.html?plan=Premium');
  await page.getByRole('link',{name:'Forgot password?'}).click();
  assert.equal(await page.locator('#forgotModal').getAttribute('role'),'dialog');
  assert.equal(await page.locator('#forgotModal').evaluate(e=>e.classList.contains('open')),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#forgotModal').evaluate(e=>e.classList.contains('open')),false);
  assert.equal(await page.locator('#forgotPasswordLink').evaluate(e=>e===document.activeElement),true);
  for (const width of [375, 768, 1024, 1440]) {
   await page.setViewportSize({width,height:900});
   await page.goto(base+'/index.html');
   const dims=await page.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,grid:getComputedStyle(document.querySelector('.bmi-widget-card')).gridTemplateColumns.split(' ').length}));
   assert.ok(dims.doc<=dims.width+1, 'Horizontal overflow at '+width+': '+JSON.stringify(dims));
   if(width<=768) assert.equal(dims.grid,1,'BMI grid at '+width);
   if(width===375) {
     const nav=page.locator('#navToggle');
     await nav.click(); assert.equal(await nav.getAttribute('aria-expanded'),'true');
     assert.equal(await page.locator('li.mobile-login').isVisible(),true);
     await page.keyboard.press('Escape');
     assert.equal(await nav.getAttribute('aria-expanded'),'false');
     await page.screenshot({path:'/tmp/iron-mobile.png'});
   }
  }
  await page.screenshot({path:'/tmp/iron-desktop.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS: initial prices, valid/invalid BMI, selected-plan handoff, registration defaults, password modal, mobile menu, 375/768/1024/1440px overflow and JS errors.');
 } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1});
