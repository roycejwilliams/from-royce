// Run against a production build: MENU_TEST_URL=http://localhost:3208/portfolio node tests/menu-keyboard.cjs
// Requires Playwright and its Chromium browser installed in the test environment.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async () => {
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(process.env.MENU_TEST_URL || 'http://localhost:3208/portfolio');
 const open=page.getByRole('button',{name:'Open menu',exact:true});
 await open.click();
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Close menu');
 // Pointer opening does not force a focus ring onto HOME; first Tab enters the links.
 assert.equal(await page.locator('#mobile-navigation li a').evaluateAll(es=>es.every(e=>!e.matches(':focus-visible'))),true);
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Home');
 assert.equal(await page.locator('#page-content').evaluate(e=>e.inert),true);
 for(const text of ['Ethos','Work','Instagram','Github','LinkedIn','Close menu','Home']) {
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label') || document.activeElement.textContent),text);
 }
 await page.keyboard.press('Shift+Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Close menu');
 await page.keyboard.press('Shift+Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'LinkedIn');
 await page.keyboard.press('Escape');
 assert.equal(await open.getAttribute('aria-expanded'),'false');
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Open menu');
 assert.equal(await page.locator('#page-content').evaluate(e=>e.inert),false);
 // Scroll-triggered parent render must not reset focused navigation.
 await open.focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.textContent==='Home');
 assert.equal(await page.evaluate(()=>document.activeElement.matches(':focus-visible')),true);
 await page.keyboard.press('Tab');await page.evaluate(()=>window.dispatchEvent(new Event('scroll')));
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Ethos');
 await page.keyboard.press('Escape');
 // Closing fades the open menu out instead of hiding it instantly.
 const nav=page.locator('#mobile-navigation');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#mobile-navigation')).display==='none');
 await open.click();
 await page.waitForFunction(()=>{const s=getComputedStyle(document.querySelector('#mobile-navigation'));return s.display==='flex'&&s.opacity==='1';});
 await page.getByRole('button',{name:'Close menu',exact:true}).click();
 const midClose=await nav.evaluate(async e=>{await new Promise(r=>setTimeout(r,100));const s=getComputedStyle(e);return{display:s.display,opacity:Number(s.opacity)};});
 assert.equal(midClose.display,'flex');assert(midClose.opacity>0&&midClose.opacity<1,`mid-close opacity ${midClose.opacity}`);
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#mobile-navigation')).display==='none');
 // A quick close then reopen must leave the menu open (no stale close callback).
 await open.click();await page.waitForTimeout(150);
 await page.getByRole('button',{name:'Close menu',exact:true}).click();await page.waitForTimeout(100);
 await open.click();await page.waitForTimeout(700);
 assert.deepEqual(await nav.evaluate(e=>{const s=getComputedStyle(e);return[s.display,s.opacity];}),['flex','1']);
 console.log('menu focus entry/cycle/reverse/Escape/inert/return, close fade and quick reopen tests passed');
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
