const assert=require('node:assert/strict');const{chromium}=require('playwright');
const BASE=new URL(process.env.MOTION_TEST_URL||'http://localhost:3212/portfolio');
const url=path=>new URL(path,BASE).href;
// Records, from before any app script runs, whether Lenis ever touched <html>
// and every inline style the splash logo ever had.
const recorder=()=>{
 window.__motion={lenis:false,logoStyles:[]};
 new MutationObserver(records=>{for(const r of records){
  const t=r.target;
  if(t===document.documentElement&&((r.oldValue||'').includes('lenis')||t.classList.contains('lenis')))window.__motion.lenis=true;
  if(t.matches?.('a[href="/portfolio"]')&&t.querySelector('img'))window.__motion.logoStyles.push(r.oldValue||'',t.getAttribute('style')||'');
 }}).observe(document,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','style']});
};
// Safari < 14: MediaQueryList has addListener/removeListener but no addEventListener.
const legacyMediaQueryList=()=>{
 const original=window.matchMedia.bind(window);
 window.matchMedia=query=>{const list=original(query);if(query==='(prefers-reduced-motion: reduce)'){Object.defineProperty(list,'addEventListener',{value:undefined});Object.defineProperty(list,'removeEventListener',{value:undefined});}return list;};
};
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await ctx.addInitScript(recorder);
const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e));
// Splash: the logo must never be put into its animation start state (opacity 0).
await p.goto(url('/'));
await p.waitForFunction(()=>window.__motion.logoStyles.some(s=>/opacity:\s*1/.test(s)));
const logoStyles=await p.evaluate(()=>window.__motion.logoStyles);
assert(!logoStyles.some(s=>/opacity:\s*0[;\s]/.test(s+' ')),`splash logo animated under reduced motion: ${JSON.stringify(logoStyles)}`);
assert.equal(await p.evaluate(()=>window.__motion.lenis),false);
await p.goto(BASE.href);
await p.waitForFunction(()=>document.querySelector('footer')||document.body.innerText.includes('FIND ME'));
assert.equal(await p.locator('.photos,.photo,.photo-caption').count(),0);
assert.equal(await p.locator('.pin-spacer').count(),0);
assert.equal(await p.locator('html').evaluate(e=>getComputedStyle(e).scrollBehavior),'auto');
// Lenis is never created, not even for one frame, on a reduced-motion load.
assert.equal(await p.evaluate(()=>window.__motion.lenis),false);
await p.emulateMedia({reducedMotion:'no-preference'});
await p.waitForFunction(()=>document.documentElement.classList.contains('lenis'));
assert.equal(await p.locator('.photos,.photo,.photo-caption,.pin-spacer').count(),0);
await p.emulateMedia({reducedMotion:'reduce'});
await p.waitForFunction(()=>!document.documentElement.classList.contains('lenis'));
await p.setViewportSize({width:390,height:844});
await p.getByRole('button',{name:'Open menu',exact:true}).click();
await p.keyboard.press('Escape');
assert.equal(await p.getByRole('button',{name:'Open menu',exact:true}).getAttribute('aria-expanded'),'false');
assert.deepEqual(errors,[]);
await ctx.close();
// Legacy MediaQueryList: no crash, and preference changes still arrive through addListener.
const legacy=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await legacy.addInitScript(legacyMediaQueryList);
const lp=await legacy.newPage();const legacyErrors=[];lp.on('pageerror',e=>legacyErrors.push(e));
await lp.goto(BASE.href);
await lp.waitForFunction(()=>document.querySelector('footer')||document.body.innerText.includes('FIND ME'));
assert.equal(await lp.locator('html.lenis').count(),0);
await lp.emulateMedia({reducedMotion:'no-preference'});
await lp.waitForFunction(()=>document.documentElement.classList.contains('lenis'));
assert.deepEqual(legacyErrors,[]);
await legacy.close();
console.log('splash/Lenis never start under reduced motion, photo section absent, noPin, preference cleanup, legacy addListener and mobile Escape pass');
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
