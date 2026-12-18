import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(90000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:3000',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__book?.leaves.length===22&&!document.querySelector('#loading'),{},{timeout:120000});
const material=await page.evaluate(()=>{const b=window.__book,l=b.leaves[0];return{base:l.front.material.type,shadow:l.frontShadow.material.type,toneMapped:l.front.material.toneMapped,physicalRing:b.rings[0].ring.material.type};});
assert.equal(material.base,'MeshBasicMaterial');assert.equal(material.shadow,'ShadowMaterial');assert.equal(material.toneMapped,false);console.log('Color/shadow separation:',material);
async function snap(index){await page.evaluate(async i=>{const b=window.__book;await b.ensurePages(b.spreadPages(i));b.index=i;b.settle();b.resetZoom();b.group.position.x=i===0?-(4.4+.065)/2:i===22?(4.4+.065)/2:0;const d=b.fitDistance(i);b.camera.position.set(.2,-d*.23,d);b.camera.lookAt(0,0,0);b.scene.updateMatrixWorld(true);b.camera.updateMatrixWorld();b.dirtyFrames=1;},index);await page.waitForFunction(()=>window.__book.dirtyFrames===0);}
async function sample(side,points){return page.evaluate(async({side,points})=>{const T=await import('/node_modules/three/build/three.module.js');const b=window.__book,l=b.leaves[Math.floor(side/2)],img=b.textures[side].image,canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0); b.scene.updateMatrixWorld(true);b.camera.updateMatrixWorld();return points.map(([u,v])=>{const pos=new T.Vector3(.065+4.4*(side%2?1-u:u),(.5-v)*3.4,side%2?-l.thick/2:l.thick/2);l.group.localToWorld(pos);pos.project(b.camera);return{side,u,v,x:Math.round((pos.x+1)/2*1280),y:Math.round((1-pos.y)/2*900),expected:Array.from(ctx.getImageData(Math.floor(u*img.width),Math.floor(v*img.height),1,1).data).slice(0,3)};});},{side,points});}
const cases=[];
for(const c of [{name:'cover',index:0,side:0,points:[[.12,.2],[.7,.7]]},{name:'immersion',index:8,side:15,points:[[.15,.7],[.5,.7],[.8,.7]]},{name:'sea-spread',index:9,side:18,points:[[.08,.45],[.2,.45],[.85,.55]]},{name:'deep-blue',index:17,side:33,points:[[.3,.2],[.75,.4]]}]){
  await snap(c.index);const samples=await sample(c.side,c.points);const filename=`artifacts/color-${c.name}.png`;await page.screenshot({path:filename});cases.push({filename,samples});console.log('Captured color references:',c.name);
}
await writeFile('artifacts/color-samples.json',JSON.stringify(cases,null,2));
await snap(9);await page.screenshot({path:'artifacts/color-shadows-on.png'});await page.evaluate(()=>{const b=window.__book;for(const l of b.leaves)l.frontShadow.visible=l.backShadow.visible=false;b.dirtyFrames=1;});await page.waitForFunction(()=>window.__book.dirtyFrames===0);await page.screenshot({path:'artifacts/color-shadows-off.png'});
await snap(9);
const point=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js');const b=window.__book,p=new T.Vector3(1.8,0,.004);b.leaves[9].group.localToWorld(p);p.project(b.camera);return{x:(p.x+1)*640,y:(1-p.y)*450};});
await page.mouse.move(point.x,point.y);await page.mouse.wheel(0,-160);await page.waitForFunction(()=>window.__book.zoomFactor>1.1);
const shifted=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js');const b=window.__book,p=new T.Vector3(1.8,0,.004);b.leaves[9].group.localToWorld(p);p.project(b.camera);return{x:(p.x+1)*640,y:(1-p.y)*450,factor:b.zoomFactor};});
assert.ok(Math.hypot(shifted.x-point.x,shifted.y-point.y)<.5,JSON.stringify({point,shifted}));console.log('Cursor-anchored wheel zoom:',shifted.factor);
await page.screenshot({path:'artifacts/color-wheel-zoom.png'});
await page.click('#next');await page.waitForFunction(()=>window.__book.index===10&&!window.__book.motion);
const dragPoint=await page.evaluate(async()=>{const T=await import('/node_modules/three/build/three.module.js');const b=window.__book,p=new T.Vector3(1.4,0,.004);b.scene.updateMatrixWorld(true);b.leaves[10].group.localToWorld(p);p.project(b.camera);return{x:(p.x+1)*640,y:(1-p.y)*450};});
await page.mouse.move(dragPoint.x,dragPoint.y);await page.mouse.down();await page.mouse.move(dragPoint.x-650,dragPoint.y,{steps:6});await page.mouse.up();await page.waitForFunction(()=>window.__book.index===11&&!window.__book.motion);
await page.keyboard.press('0');assert.equal(await page.evaluate(()=>window.__book.zoomFactor),1);
await page.click('#zoom');assert.equal(await page.locator('#reader [data-artwork]').count(),2);await page.click('#close-reader');
await snap(22);await page.screenshot({path:'artifacts/color-cutout.png'});await page.click('#zoom');assert.ok((await page.locator('#reader .reader-underlay').getAttribute('src')).endsWith('zine1-42.jpg'));await page.click('#close-reader');
await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{const b=window.__book;b.index=0;b.settle();b.group.position.x=-(4.4+.065)/2;b.resize();b.dirtyFrames=1;});await page.screenshot({path:'artifacts/color-mobile.png'});assert.equal(await page.locator('body').innerText(),'');assert.deepEqual(errors,[]);
console.log('PASS: independent shadows, wheel anchor, click and drag turns while zoomed, 0 reset, reader, cutout and mobile; no browser errors.');await browser.close();
