import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:3000',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__book?.rings?.length===2&&!document.querySelector('#loading'));
async function checkHinges(){
  const result=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js');const b=window.__book;b.scene.updateMatrixWorld(true);
    return b.rings.map(({hinge})=>{const point=hinge.getWorldPosition(new T.Vector3());const ray=new T.Raycaster(b.camera.position,point.clone().sub(b.camera.position).normalize());const hits=ray.intersectObjects(b.leaves.flatMap(l=>[l.front,l.back]));return{z:point.z,x:point.x,covered:hits.some(h=>h.distance<b.camera.position.distanceTo(point))};});
  });
  assert.ok(result.every(r=>r.z<.06&&r.covered),JSON.stringify(result));return result;
}
const material=await page.evaluate(()=>{const b=window.__book,m=b.tabletop.material;return{roughness:m.roughness,metalness:m.metalness,specular:m.specularIntensity,env:m.envMapIntensity,bump:m.bumpScale,fullViewport:b.container.clientHeight===innerHeight};});
assert.equal(material.roughness,1);assert.equal(material.fullViewport,true);assert.ok(material.specular<.02);assert.equal(material.env,0);console.log('Matte studio surface:',material);
console.log('Closed cover hinges:',await checkHinges());await page.screenshot({path:'artifacts/matte-studio-cover.png'});
await page.click('#next');await page.waitForFunction(()=>window.__book.index===1&&!window.__book.motion);console.log('Open spread hinges:',await checkHinges());await page.screenshot({path:'artifacts/matte-studio-open.png'});
await page.click('#zoom');assert.equal(await page.locator('#reader img').count(),2);await page.click('#close-reader');
await page.evaluate(()=>{const b=window.__book;b.index=b.leaves.length;b.settle();b.group.position.x=(4.4+.065)/2;b.dirtyFrames=1;});await page.waitForFunction(()=>window.__book.dirtyFrames===0);console.log('Back cover hinges:',await checkHinges());await page.screenshot({path:'artifacts/matte-studio-back.png'});
await page.evaluate(()=>{const b=window.__book;b.index=0;b.settle();b.group.position.x=-(4.4+.065)/2;b.dirtyFrames=1;});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.screenshot({path:'artifacts/matte-studio-mobile.png'});
assert.equal(await page.locator('body').innerText(),'');assert.deepEqual(errors,[]);console.log('PASS: cover/open/back clasps occluded by paper; full viewport matte surface; page turn and reader; mobile; no visible UI text or browser errors.');await browser.close();
