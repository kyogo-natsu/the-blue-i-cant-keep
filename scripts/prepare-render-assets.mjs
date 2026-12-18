// Optional maintainer utility: capture exactly the browser's existing 1280px
// sRGB canvas texture, then encode its pixels losslessly as WebP (Pillow).
import {chromium} from '@playwright/test';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
await writeFile('.asset-prep.html','<!doctype html><html><head><meta charset="UTF-8"></head><body></body></html>');
await mkdir('public/render',{recursive:true});await mkdir('artifacts/render-png',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:3000/.asset-prep.html');
 for(let i=1;i<=43;i++){
  const name=`zine1-${String(i).padStart(2,'0')}`;
  const data=await page.evaluate(async name=>{
   const image=new Image();image.src=`/pages/${name}.jpg`;await image.decode();
   const scale=Math.min(1,1280/Math.max(image.width,image.height));
   const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
   const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/png').split(',')[1];
  },name);
  await writeFile(`artifacts/render-png/${name}.png`,Buffer.from(data,'base64'));
 }
}finally{await browser.close();await rm('.asset-prep.html',{force:true});}
const result=spawnSync('python',['-c',`from PIL import Image
from pathlib import Path
import json
mapping={}
for p in Path('artifacts/render-png').glob('*.png'):
 a=Image.open(p).convert('RGB');out=Path('public/render')/(p.stem+'.webp');a.save(out,lossless=True,method=6)
 b=Image.open(out).convert('RGB');assert a.tobytes()==b.tobytes(),p.name
 original=Path('public/pages')/(p.stem+'.jpg')
 if out.stat().st_size<original.stat().st_size:mapping['/pages/'+original.name]='/render/'+out.name
 else:out.unlink()
Path('src/render-assets.js').write_text('export const RENDER_ASSETS='+json.dumps(mapping,indent=2)+';\\n')
print('PASS: all 43 cached textures preserve every browser canvas RGB pixel.')`],{stdio:'inherit'});
if(result.status!==0)process.exit(result.status??1);
