import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
await page.goto('http://127.0.0.1:3000/');await page.waitForFunction(()=>window.__book?.leaves.length===22&&!document.querySelector('#loading'));
// Capture the actual Immersion / the sea spread; only hide the surrounding icon controls.
await page.evaluate(async()=>{await window.__book.jumpTo(8);window.__book.zoomFactor=1.3;window.__book.zoomPan.set(0,0);window.__book.applyZoom();window.__book.dirtyFrames=25;document.querySelector('.controls').style.visibility='hidden';});
await page.waitForFunction(()=>window.__book.dirtyFrames===0);
await page.screenshot({path:'public/share-immersion-v2.jpg',type:'jpeg',quality:92});await browser.close();
