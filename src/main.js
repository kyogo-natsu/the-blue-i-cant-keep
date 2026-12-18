import './style.css';
import {Book} from './book.js';
import {BOOK} from './config.js';
import {sideCutouts} from './binding.js';

const icons={
  left:'<path d="M19 12H5m6-6-6 6 6 6"/>',
  right:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  zoom:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6M10 7v6"/>',
  grid:'<path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  retry:'<path d="M19 7a8 8 0 1 0 1 9M19 2v6h-6"/>',
};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const button=(id,name,label)=>`<button class="icon-button" id="${id}" aria-label="${label}">${icon(name)}</button>`;
document.querySelector('#app').innerHTML=`
  <main><section id="scene" aria-label="Interactive book. Click or drag a page to turn. Scroll to zoom; press 0 to fit the book."><div id="loading" role="status" aria-label="Loading book"><span class="spinner" aria-hidden="true"></span></div></section></main>
  <nav class="controls" aria-label="Book controls">
    <button class="icon-button" id="index-toggle" aria-label="Page thumbnails" aria-expanded="false" aria-controls="index-panel">${icon('grid')}</button>
    ${button('prev','left','Previous page')}${button('next','right','Next page')}${button('zoom','zoom','Zoom to read')}
  </nav>
  <aside id="index-panel" hidden aria-label="Page thumbnails">
    <div class="panel-tools">${button('close-index','close','Close thumbnails')}</div>
    <div id="page-list"></div>
    <label class="icon-button import-button" aria-label="Replace selected page image">${icon('upload')}<input id="import-file" type="file" accept="image/*" aria-label="Replace selected page image"></label>
    <span class="sr-only" id="import-status" role="status" aria-live="polite"></span>
  </aside>
  <dialog id="reader" aria-label="Reading view">
    <div class="reader-tools">${button('close-reader','close','Close reading view')}</div>
    <div id="reader-pages" class="reader-pages"></div>
    <nav class="reader-nav" aria-label="Reading controls">${button('reader-prev','left','Previous page')}${button('reader-next','right','Next page')}</nav>
  </dialog>`;

const $=s=>document.querySelector(s);
const urls=BOOK.pages.map(p=>p.src),last=BOOK.pages.length/2;
let current=0,selectedPage=0,busy=false,ready=false;
function visiblePages(){return current===0?[0]:current===last?[BOOK.pages.length-1]:[current*2-1,current*2];}
function update(index){
  current=index;
  $('#prev').disabled=$('#reader-prev').disabled=!ready||index===0;
  $('#next').disabled=$('#reader-next').disabled=!ready||index===last;
  $('#zoom').disabled=!ready;
  renderIndex();if($('#reader').open)renderReader();
}
function renderIndex(){
  $('#page-list').innerHTML=BOOK.pages.map((p,i)=>p.synthetic?'':`<button class="page-item ${visiblePages().includes(i)?'is-visible':''} ${selectedPage===i?'is-selected':''}" data-page="${i}" aria-label="${p.label}: ${p.title}" aria-pressed="${selectedPage===i}"><img src="${p.thumbSrc||urls[i]}" alt="" draggable="false" loading="lazy" decoding="async"></button>`).join('');
}
function renderReader(){
  $('#reader-pages').innerHTML=visiblePages().map(i=>{
    const cuts=sideCutouts(i,BOOK.pages),below=i%2?i-2:i+2;
    const backing=cuts.length&&below>=0&&below<urls.length?`<img class="reader-underlay" src="${urls[below]}" alt="" aria-hidden="true">`:'';
    return `<figure data-page="${i}">${backing}<img data-artwork src="${urls[i]}" alt="${BOOK.pages[i].title}"></figure>`;
  }).join('');
  for(const figure of $('#reader-pages').querySelectorAll('figure')){
    const cuts=sideCutouts(Number(figure.dataset.page),BOOK.pages);if(!cuts.length)continue;
    const paths=cuts.map(c=>{const x=(c.center[0]-c.size[0]/2)*1000,y=(c.center[1]-c.size[1]/2)*1000;return `M${x},${y}h${c.size[0]*1000}v${c.size[1]*1000}h${-c.size[0]*1000}Z`;}).join(' ');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path fill="white" fill-rule="evenodd" d="M0,0H1000V1000H0Z ${paths}"/></svg>`;
    figure.querySelector('[data-artwork]').style.maskImage=`url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    figure.querySelector('[data-artwork]').style.maskSize='100% 100%';
  }
}
const book=new Book($('#scene'),update);
update(0);
$('#prev').onclick=()=>book.turn(-1);$('#next').onclick=()=>book.turn(1);
$('#reader-prev').onclick=()=>book.turn(-1);$('#reader-next').onclick=()=>book.turn(1);
$('#zoom').onclick=()=>{renderReader();$('#reader').showModal();};
$('#close-reader').onclick=()=>$('#reader').close();
function toggleIndex(open){$('#index-panel').hidden=!open;$('#index-toggle').setAttribute('aria-expanded',String(open));}
$('#index-toggle').onclick=()=>toggleIndex($('#index-panel').hidden);$('#close-index').onclick=()=>toggleIndex(false);
async function goTo(target){
  if(!ready||book.motion||book.drag||busy)return;
  busy=true;
  try{await book.jumpTo(target);}finally{busy=false;}

}
$('#page-list').onclick=e=>{
  const item=e.target.closest('[data-page]');if(!item||busy)return;
  selectedPage=Number(item.dataset.page);renderIndex();goTo(Math.ceil(selectedPage/2));
};
$('#import-file').onchange=async e=>{
  const file=e.target.files[0];if(!file||!ready)return;const url=URL.createObjectURL(file);
  try{await book.replacePage(selectedPage,url);if(urls[selectedPage].startsWith('blob:'))URL.revokeObjectURL(urls[selectedPage]);urls[selectedPage]=url;renderIndex();if($('#reader').open)renderReader();$('#import-status').textContent=`Image replaced: ${file.name}`;}
  catch{$('#import-status').textContent='Could not load image. Choose a PNG, JPEG or WebP file.';URL.revokeObjectURL(url);}
  e.target.value='';
};
document.addEventListener('keydown',e=>{
  if(e.target.matches('input'))return;
  if(e.key==='ArrowRight'){e.preventDefault();book.turn(1);}
  if(e.key==='ArrowLeft'){e.preventDefault();book.turn(-1);}
  if(e.key==='Home'){e.preventDefault();book.resetZoom();goTo(0);}
  if(e.key==='0'&&!e.ctrlKey&&!e.metaKey&&!$('#reader').open){e.preventDefault();book.resetZoom();}
  if(e.key==='Escape')toggleIndex(false);
});
book.load().then(()=>{ready=true;$('#loading').remove();update(0);}).catch(()=>{
  $('#loading').setAttribute('aria-label','Could not load book. Reload to retry.');
  $('#loading').innerHTML=button('retry','retry','Retry loading book');$('#retry').onclick=()=>location.reload();
});
window.__book=book;
