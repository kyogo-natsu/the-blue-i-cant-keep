import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {BOOK} from './src/config.js';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});page.setDefaultTimeout(60000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.goto('http://127.0.0.1:3000',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__book?.leaves.length===22&&!document.querySelector('#loading'),{},{timeout:120000});
console.log('Loaded 43 confirmed originals across 22 physical leaves.');
await page.evaluate(()=>window.__book.dirtyFrames=1);await page.screenshot({path:'artifacts/complete-cover.png'});
assert.equal(await page.locator('body').innerText(),'');assert.equal(await page.locator('.page-item').count(),43);
await page.click('#next');await page.waitForFunction(()=>window.__book.index===1&&!window.__book.motion);assert.equal(await page.locator('#prev').isDisabled(),false);
await page.click('#zoom');assert.equal(await page.locator('#reader [data-artwork]').count(),2);const names=await page.locator('#reader [data-artwork]').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')));assert.ok(names[0].endsWith('zine1-02.jpg')&&names[1].endsWith('zine1-03.jpg'));await page.click('#close-reader');console.log('First spread order: 02 / 03.');
// Freeze the actual render at the reported collision point for inspection.
await page.evaluate(async()=>{const b=window.__book;await b.ensurePages([2,3,4,5]);b.index=2;b.settle();b.leaves[1].front.visible=b.leaves[1].back.visible=true;b.deform(b.leaves[1],.5);b.group.position.x=0;b.dirtyFrames=1;});
await page.screenshot({path:'artifacts/complete-binding-midturn.png'});
// Show the final closed back cover; ray must pass through its actual window
// and land on the preceding water page, rather than on an opaque blue patch.
await page.evaluate(async()=>{const b=window.__book;await b.ensurePages(b.spreadPages(b.leaves.length));b.index=b.leaves.length;b.settle();b.group.position.x=(4.4+.065)/2;b.dirtyFrames=1;});
await page.waitForFunction(()=>window.__book.index===22);await page.screenshot({path:'artifacts/complete-cutout.png'});
const windowHit=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js');const b=window.__book;b.scene.updateMatrixWorld(true);
  const cover=b.leaves.at(-1),p=new T.Vector3(.065+4.4*(1-(647+1178)/2/1780),(.5-(422+954)/2/1376)*3.4,-cover.thick/2);cover.group.localToWorld(p);
  const ray=new T.Raycaster(b.camera.position,p.clone().sub(b.camera.position).normalize());const hits=ray.intersectObjects(b.leaves.flatMap(l=>[l.front,l.back]));return {coverHits:hits.filter(h=>h.object===cover.back||h.object===cover.front).length,firstPage:hits[0]?b.leaves.findIndex(l=>l.front===hits[0].object||l.back===hits[0].object):-1};
});assert.equal(windowHit.coverHits,0);assert.equal(windowHit.firstPage,20);console.log('Back-cover window exposes original water page 42:',windowHit);
await page.click('#zoom');const masked=await page.locator('#reader [data-artwork]').evaluate(el=>el.style.maskImage);assert.ok(masked.startsWith('url('));assert.ok((await page.locator('#reader .reader-underlay').getAttribute('src')).endsWith('zine1-42.jpg'));await page.click('#close-reader');
await page.click('#prev');await page.waitForFunction(()=>window.__book.index===21&&!window.__book.motion);console.log('Back-cover reverse turn passed.');
await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{const b=window.__book;b.index=0;b.settle();b.group.position.x=-(4.4+.065)/2;b.resize();b.dirtyFrames=1;});await page.screenshot({path:'artifacts/complete-mobile.png'});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await browser.close();console.log('PASS: artwork order, real cutout, turning, reader, mobile layout, no interface text and no browser errors.');
