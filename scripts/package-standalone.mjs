import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let html=await readFile(resolve(root,'dist/index.html'),'utf8');
const jsPath=html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/)[1];
const cssPath=html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)[1];
let js=await readFile(resolve(root,'dist',jsPath.slice(1)),'utf8');
const assets=[...new Set(js.match(/\/pages\/[a-zA-Z0-9._-]+/g))];
const blocks=[];
for(let i=0;i<assets.length;i++){
  const path=assets[i],bytes=await readFile(resolve(root,'public',path.slice(1))),type=path.endsWith('.svg')?'image/svg+xml':path.endsWith('.png')?'image/png':'image/jpeg';
  // Keep large artwork payloads outside the JavaScript parser. Reconstitute
  // local Blob URLs before the deferred application module executes.
  const needle=JSON.stringify(path);if(!js.includes(needle))throw new Error(`Missing embedded source ${path}`);
  js=js.replaceAll(needle,`window.__EMBEDDED_ARTWORK[${needle}]`);
  blocks.push(`<script type="application/octet-stream" data-artwork-src="${path}" data-mime="${type}">${bytes.toString('base64')}</script>`);
}
const boot=`<script>window.__EMBEDDED_ARTWORK={};for(const node of document.querySelectorAll('script[data-artwork-src]')){const text=node.textContent.trim(),chunks=[];for(let at=0;at<text.length;at+=131072){const raw=atob(text.slice(at,at+131072)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);chunks.push(bytes);}window.__EMBEDDED_ARTWORK[node.dataset.artworkSrc]=URL.createObjectURL(new Blob(chunks,{type:node.dataset.mime}));node.remove();}</script>`;
const css=await readFile(resolve(root,'dist',cssPath.slice(1)),'utf8');
html=html.replace(/<link[^>]*rel="stylesheet"[^>]*>/,()=>`<style>${css}</style>`);
html=html.replace(/<script[^>]*src="[^"]+"[^>]*><\/script>/,()=>`<script type="module">${js.replace(/<\/script/gi,'<\\/script')}</script>`);
const icon=await readFile(resolve(root,'public/favicon.svg'));
html=html.replace('href="/favicon.svg"',`href="data:image/svg+xml;base64,${icon.toString('base64')}"`);
html=html.replace('</body>',()=>`${blocks.join('\n')}${boot}</body>`);
await writeFile(resolve(root,'../The-Blue-Open-Me.html'),html);
await writeFile(resolve(root,'../The-Blue-Complete-Zine.html'),html);
console.log(`Standalone complete zine: ${assets.length} embedded assets, ${(Buffer.byteLength(html)/1048576).toFixed(1)} MiB.`);
