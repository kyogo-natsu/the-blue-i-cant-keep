import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ARTWORK} from '../src/artwork.js';
const manifest=JSON.parse(await readFile(new URL('../source-artwork/manifest.json',import.meta.url)));
const pages=ARTWORK.filter(p=>!p.synthetic);
assert.equal(pages.length,43);
for(let i=0;i<43;i++){
 const name=`zine1-${String(i+1).padStart(2,'0')}.jpg`;
 assert.equal(pages[i].src,`/pages/${name}`);assert.equal(manifest[i].filename,name);
 const data=await readFile(new URL(`../public/pages/${name}`,import.meta.url));
 assert.equal(createHash('sha256').update(data).digest('hex'),manifest[i].sha256,name);
}
console.log('PASS: all 43 original files are byte-identical, in numeric order.');
