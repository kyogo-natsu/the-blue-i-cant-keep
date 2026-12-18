import {chromium} from '@playwright/test';
import {RENDER_ASSETS} from '../src/render-assets.js';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const url=process.argv[2]||'http://127.0.0.1:3000/';
await mkdir('artifacts',{recursive:true});
console.log('Launching browser');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1200,height:800},deviceScaleFactor:1});
const page=await context.newPage();page.setDefaultTimeout(90000);
const errors=[],bad=[],requests=[];
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`);});page.on('request',r=>requests.push(r.url()));
try{
 console.log('Opening',url);
 await page.goto(url,{waitUntil:'domcontentloaded'});
 console.log('Waiting for cover');
 await page.waitForFunction(()=>window.__book?.leaves.length===22&&!document.querySelector('#loading'));
 const initialArtworkRequests=requests.filter(u=>/\/(?:pages|render)\/.*\.(?:jpg|webp)/.test(u)).length;console.log('Initial interactive artwork requests:',initialArtworkRequests);
 assert.ok(initialArtworkRequests<10,'Book must become interactive before loading all artwork');
 assert.equal(await page.locator('.page-item').count(),43);assert.equal(await page.locator('body').innerText(),'');
 const materials=await page.evaluate(()=>{const b=window.__book;return [b.leaves[0].front.material.type,b.leaves[0].frontShadow.material.type,b.leaves[0].front.material.toneMapped,b.renderer.toneMapping];});
 assert.deepEqual(materials,['MeshBasicMaterial','ShadowMaterial',false,0]);
 console.log('Turning from',await page.evaluate(()=>window.__book.index));await page.click('#next');await page.waitForFunction(()=>window.__book.index===1&&!window.__book.motion);
 await page.click('#zoom');const first=await page.locator('#reader [data-artwork]').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')));assert.ok(first[0].endsWith('zine1-02.jpg')&&first[1].endsWith('zine1-03.jpg'));await page.click('#close-reader');
 // Project a fixed point on the right page; wheel zoom must retain its screen location.
 const project=()=>page.evaluate(()=>{const b=window.__book;b.scene.updateMatrixWorld(true);b.camera.updateMatrixWorld();const p=b.camera.position.clone().set(1.8,0,.004);b.leaves[b.index].group.localToWorld(p);p.project(b.camera);return{x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};});
 await page.waitForFunction(()=>window.__book.dirtyFrames===0);
 console.log('Checking zoom');const point=await project();await page.mouse.move(point.x,point.y);await page.mouse.wheel(0,-160);await page.waitForFunction(()=>window.__book.zoomFactor>1.1);await page.waitForFunction(()=>window.__book.dirtyFrames===0);const shifted=await project();assert.ok(Math.hypot(point.x-shifted.x,point.y-shifted.y)<1,JSON.stringify({point,shifted}));
 console.log('Turning from',await page.evaluate(()=>window.__book.index));await page.click('#next');await page.waitForFunction(()=>window.__book.index===2&&!window.__book.motion&&!window.__book.preparing);
 console.log('Preparing drag');await page.evaluate(()=>window.__book.ensurePages(window.__book.turnPages(1)));console.log('Drag textures ready');
 await page.waitForFunction(()=>window.__book.dirtyFrames===0);const drag=await project();console.log('Drag start',drag);await page.mouse.move(drag.x,drag.y);await page.mouse.down();await page.mouse.move(drag.x-650,drag.y,{steps:8});await page.mouse.up();console.log('Drag released',await page.evaluate(()=>({index:window.__book.index,motion:!!window.__book.motion,drag:!!window.__book.drag})));await page.waitForFunction(()=>window.__book.index===3&&!window.__book.motion);
 await page.keyboard.press('0');assert.equal(await page.evaluate(()=>window.__book.zoomFactor),1);
 // Use the actual thumbnail control to jump to the final cover.
 console.log('Checking final window');await page.click('#index-toggle');await page.locator('[data-page="43"]').click();await page.waitForFunction(()=>window.__book.index===22&&!window.__book.preparing);await page.click('#close-index');await page.waitForFunction(()=>window.__book.dirtyFrames===0);
 const hole=await page.evaluate(()=>{const b=window.__book;b.scene.updateMatrixWorld(true);const cover=b.leaves.at(-1),p=b.camera.position.clone().set(.065+4.4*(1-(647+1178)/2/1780),(.5-(422+954)/2/1376)*3.4,-cover.thick/2);cover.group.localToWorld(p);const ray=new b.raycaster.constructor(b.camera.position,p.clone().sub(b.camera.position).normalize());const hits=ray.intersectObjects(b.leaves.flatMap(l=>[l.front,l.back]));return{coverHits:hits.filter(h=>h.object===cover.back||h.object===cover.front).length,leaf:b.leaves.findIndex(l=>l.front===hits[0]?.object||l.back===hits[0]?.object),waterLoaded:!!b.textures[41]};});
 assert.deepEqual(hole,{coverHits:0,leaf:20,waterLoaded:true});await page.screenshot({path:'artifacts/pages-cutout.png'});
 await page.click('#zoom');assert.ok((await page.locator('.reader-underlay').getAttribute('src')).endsWith('zine1-42.jpg'));await page.locator('.reader-underlay').evaluate(img=>img.decode());await page.click('#close-reader');
 const metadata=await page.locator('meta[property="og:image"]').getAttribute('content');assert.ok(/^https:\/\//.test(metadata));assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'),'summary_large_image');
 // Test share asset on the tested origin, including repository subpath.
 console.log('Checking every artwork asset URL');
 for(let start=1;start<=43;start+=8)await Promise.all(Array.from({length:Math.min(8,44-start)},async(_,k)=>{const name=`zine1-${String(start+k).padStart(2,'0')}`;for(const path of [`pages/${name}.jpg`,...(RENDER_ASSETS[`/pages/${name}.jpg`]?[RENDER_ASSETS[`/pages/${name}.jpg`].slice(1)]:[]),`thumbs/${name}.webp`]){const r=await context.request.head(new URL(path,url).href);assert.equal(r.status(),200,path);assert.ok(r.headers()['content-type']?.startsWith('image/'),path);}}));
 const image=await context.request.get(new URL(new URL(metadata).pathname.split('/').at(-1),url).href);assert.equal(image.status(),200);
 console.log('Checking mobile touch');const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});const mp=await mobile.newPage();mp.setDefaultTimeout(90000);mp.on('pageerror',e=>errors.push(e.message));await mp.goto(url);await mp.waitForFunction(()=>window.__book?.leaves.length===22&&!document.querySelector('#loading'));await mp.evaluate(()=>window.__book.ensurePages(window.__book.turnPages(1)));await mp.waitForFunction(()=>window.__book.dirtyFrames===0);
 const touch=await mp.evaluate(()=>{const b=window.__book;b.scene.updateMatrixWorld(true);const p=b.camera.position.clone().set(2.1,0,.004);b.leaves[0].group.localToWorld(p);p.project(b.camera);return{x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};});
 const client=await mobile.newCDPSession(mp);await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touch.x,y:touch.y}]});for(let step=1;step<=8;step++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touch.x-200*step/8,y:touch.y}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mp.waitForFunction(()=>window.__book.index===1&&!window.__book.motion);assert.equal(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mp.screenshot({path:'artifacts/pages-mobile.png'});await mobile.close();
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 await writeFile('artifacts/deployment-check.json',JSON.stringify({url,passed:['progressive loading','43 pages in order','unlit artwork and separate shadows','click turn','cursor anchored wheel zoom','drag after zoom','0 reset','full original reading','thumbnail jump','real window exposes page 42','mobile touch drag','metadata','share image','no HTTP errors','no browser errors'],initialArtworkRequests},null,2));
 console.log('PASS: browser deployment checks',url);
}finally{await browser.close();}
