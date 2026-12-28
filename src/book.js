import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOOK as C } from './config.js';
import { clamp, releaseTarget } from './state.js';
import {bindingLayout,sheetPose} from './binding.js';
import {paperGeometry} from './paper-geometry.js';
import {wheelZoom} from './zoom.js';

export class Book {
  constructor(container, onChange) {
    this.container=container; this.onChange=onChange; this.index=0; this.leaves=[]; this.progress=0;this.zoomFactor=1;this.zoomPan=new THREE.Vector2();
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.shadowMap.enabled=true; this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace; this.renderer.toneMapping=THREE.NoToneMapping;
    container.append(this.renderer.domElement);
    this.scene=new THREE.Scene();
    const pmrem=new THREE.PMREMGenerator(this.renderer); this.scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture; pmrem.dispose();
    this.camera=new THREE.PerspectiveCamera(32,1,.1,100); this.camera.up.set(0,1,0);
    this.scene.add(new THREE.HemisphereLight(0xffffff,0xc3c6ca,1.2));
    const light=new THREE.DirectionalLight(0xffffff,1.8);light.position.set(-3,5,9);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-8;light.shadow.camera.right=8;light.shadow.camera.top=7;light.shadow.camera.bottom=-7;light.shadow.normalBias=.006;light.shadow.bias=-.0001;light.shadow.radius=5;this.scene.add(light);
    this.binding=bindingLayout(C,C.pages.length/2);
    this.makeTabletop();
    this.group=new THREE.Group();this.group.rotation.z=-.025;this.scene.add(this.group);
    this.makeContactShadows();
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this.resizeObserver=new ResizeObserver(()=>this.resize()); this.resizeObserver.observe(container);
    this.bind(); this.resize(); this.animate=this.animate.bind(this);requestAnimationFrame(this.animate);
  }
  makeTabletop(){
    // Uniform near-black albedo; microstructure affects normals only, never color.
    const size=512,data=new Uint8Array(size*size*4);let seed=19247;
    for(let i=0;i<size*size;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const grain=112+(seed>>>27);data.set([grain,grain,grain,255],i*4);}
    const micro=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
    micro.wrapS=micro.wrapT=THREE.RepeatWrapping;micro.repeat.set(160,160);
    micro.generateMipmaps=true;micro.minFilter=THREE.LinearMipmapLinearFilter;micro.magFilter=THREE.LinearFilter;micro.needsUpdate=true;
    const matte=new THREE.MeshPhysicalMaterial({
      color:new THREE.Color().setRGB(.0016,.0016,.0016),roughness:1,metalness:0,
      specularIntensity:.015,envMapIntensity:0,clearcoat:0,
      bumpMap:micro,bumpScale:.0002,
    });
    matte.name='Fine matte black laminate';
    this.tabletop=new THREE.Mesh(new THREE.PlaneGeometry(200,200),matte);
    this.tabletop.name='Edge-free black studio tabletop';this.tabletop.position.z=-.025;this.tabletop.receiveShadow=true;this.scene.add(this.tabletop);
  }
  makeContactShadows(){
    // Tight, softly feathered ambient contact beneath each paper pile, not a light halo.
    const w=256,h=192,data=new Uint8Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=Math.max(0,Math.abs((x+.5)/w*2-1)-.86)/.14;
      const dy=Math.max(0,Math.abs((y+.5)/h*2-1)-.85)/.15;
      const alpha=Math.exp(-4*(dx*dx+dy*dy));data[(y*w+x)*4+3]=Math.round(alpha*255);
    }
    const texture=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
    this.contactShadows=[-1,1].map(side=>{
      const shadow=new THREE.Mesh(new THREE.PlaneGeometry(C.width+.2,C.height+.2),new THREE.MeshBasicMaterial({map:texture,color:0x000000,transparent:true,opacity:.32,depthWrite:false}));
      shadow.position.set(side*(C.width/2+C.gap),0,-.024);shadow.renderOrder=1;shadow.name=side<0?'Left pile contact':'Right pile contact';this.group.add(shadow);return shadow;
    });
  }
  async load(){
    this.textures=new Array(C.pages.length).fill(null);this.pendingTextures=new Map();
    this.textureQueue=[];this.activeLoads=0;
    for(let i=0;i<C.pages.length/2;i++)this.makeLeaf(i);
    this.makeRings();await this.ensurePages([0]);this.settle();
  }
  spreadPages(index){
    const indices=index===0?[0]:index===this.leaves.length?[C.pages.length-1]:[index*2-1,index*2];
    for(const i of [...indices])if(C.pages[i].cutouts?.length||C.pages[i].synthetic){const below=i%2?i-2:i+2;if(below>=0&&below<C.pages.length)indices.push(below);}
    return [...new Set(indices)];
  }
  turnPages(direction){
    const i=direction>0?this.index:this.index-1;
    return [...new Set([i*2,i*2+1,...this.spreadPages(this.index+direction)])].filter(n=>n>=0&&n<C.pages.length);
  }
  ensurePages(indices,priority=true){
    return Promise.all(indices.map(i=>{
      if(this.textures[i])return Promise.resolve(this.textures[i]);
      if(this.pendingTextures.has(i)){
        if(priority){const at=this.textureQueue.findIndex(j=>j.i===i);if(at>=0)this.textureQueue.unshift(...this.textureQueue.splice(at,1));}
        return this.pendingTextures.get(i);
      }
      const promise=new Promise((resolve,reject)=>{const job={i,resolve,reject};priority?this.textureQueue.unshift(job):this.textureQueue.push(job);});
      this.pendingTextures.set(i,promise);this.pumpTextures();return promise;
    }));
  }
  pumpTextures(){
    while(this.activeLoads<2&&this.textureQueue.length){
      const job=this.textureQueue.shift();this.activeLoads++;
      this.loadTexture(job.i).then(job.resolve,job.reject).finally(()=>{this.pendingTextures.delete(job.i);this.activeLoads--;this.pumpTextures();});
    }
  }
  async loadTexture(i){
    const t=await new THREE.TextureLoader().loadAsync(C.pages[i].src),image=t.image;
    const maxEdge=Math.min(C.maxTextureEdge,this.renderer.capabilities.maxTextureSize);
    const scale=Math.min(1,maxEdge/Math.max(image.width,image.height));
    if(scale<1){const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);t.image=canvas;image.src='';}
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;
    this.textures[i]=t;const leaf=this.leaves[Math.floor(i/2)],mesh=i%2?leaf.back:leaf.front;mesh.material.map=t;mesh.material.needsUpdate=true;this.dirtyFrames=Math.max(this.dirtyFrames??0,2);return t;
  }
  prefetch(){
    const adjacent=[this.index+1,this.index-1].filter(i=>i>=0&&i<=this.leaves.length);
    this.ensurePages([...new Set(adjacent.flatMap(i=>this.spreadPages(i)))],false).catch(()=>{});
  }
  async prepare(indices){
    this.preparing=true;this.container.setAttribute('aria-busy','true');
    try{await this.ensurePages(indices);return true;}catch(error){console.error(error);return false;}
    finally{this.preparing=false;this.container.removeAttribute('aria-busy');}
  }
  async jumpTo(index){
    if(this.motion||this.drag||this.preparing)return;
    index=clamp(index,0,this.leaves.length);
    if(await this.prepare(this.spreadPages(index))){this.index=index;this.settle();}
  }
  material(texture,side){
    // Artwork is display-referred color, not a diffuse reflectance value that
    // should be multiplied by studio lights. Decode sRGB once, then output sRGB.
    return new THREE.MeshBasicMaterial({map:texture,color:0xffffff,side,toneMapped:false});
  }
  paperShadow(geometry,side,z){
    // A separate, darkening-only receiver shares the exact deformed/cut geometry.
    const material=new THREE.ShadowMaterial({color:0x000000,opacity:C.pageShadowOpacity,side,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.z=z;mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=3;return mesh;
  }
  showLeafFaces(leaf,visible=true){
    for(const mesh of [leaf.front,leaf.back,leaf.frontShadow,leaf.backShadow])mesh.visible=visible;
  }
  makeLeaf(i){
    const group=new THREE.Group();this.group.add(group);
    const geometry=paperGeometry(i,C,this.binding),thick=geometry.thickness;
    const front=new THREE.Mesh(geometry.front,this.material(this.textures[i*2],THREE.FrontSide));
    const back=new THREE.Mesh(geometry.back,this.material(this.textures[i*2+1],THREE.BackSide));
    front.position.z=thick/2;back.position.z=-thick/2;
    const edge=new THREE.Mesh(geometry.edge,new THREE.MeshStandardMaterial({color:i===0?0xd9d628:0xe5e3d8,roughness:.9}));
    for(const mesh of [front,back,edge]){mesh.castShadow=true;mesh.receiveShadow=mesh===edge;group.add(mesh);}
    const frontShadow=this.paperShadow(geometry.front,THREE.FrontSide,thick/2),backShadow=this.paperShadow(geometry.back,THREE.BackSide,-thick/2);
    group.add(frontShadow,backShadow);
    this.leaves.push({group,front,back,edge,frontShadow,backShadow,i,progress:0,thick});
  }
  makeRings(){
    const metal=new THREE.MeshStandardMaterial({color:0xcbd1d4,metalness:1,roughness:.2});
    this.rings=[];
    C.ringPositions.forEach(y=>{
      const mount=new THREE.Group();mount.position.set(0,y,this.binding.centerZ);mount.rotation.x=this.binding.tilt;this.group.add(mount);
      // Spin the whole binder ring about its own circular axis: the upper arc
      // remains continuous while the actual hinge sits below the paper pile.
      const rotor=new THREE.Group();rotor.rotation.z=-Math.PI/3;mount.add(rotor);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(this.binding.radius,C.ringTube,16,128),metal);ring.castShadow=true;rotor.add(ring);
      const hinge=new THREE.Mesh(new THREE.CylinderGeometry(C.ringTube,C.ringTube,.035,12),metal);
      hinge.name='Underside clasp';hinge.position.x=this.binding.radius;rotor.add(hinge);
      this.rings.push({mount,rotor,ring,hinge});
    });
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.3,C.height),new THREE.MeshBasicMaterial({color:0x323c40,transparent:true,opacity:.10,depthWrite:false}));shadow.position.z=.071;this.group.add(shadow);
  }
  deform(leaf,p){
    if(leaf.posed&&Math.abs(leaf.progress-p)<1e-10)return;
    leaf.progress=p;
    const pose=sheetPose(leaf.i,p,C.pages.length/2,C,this.binding);
    leaf.group.rotation.y=-pose.angle;leaf.group.position.set(pose.x,pose.y,pose.z);
    const bend=Math.sin(Math.PI*p)*C.bend*(leaf.i===0?.35:1);
    const rigidEnd=this.binding.holeX+.12;
    for(const mesh of [leaf.front,leaf.back,leaf.edge]){
      const a=mesh.geometry.attributes.position,base=mesh.geometry.userData.basePositions;
      for(let k=0;k<a.count;k++){
        const x=base[k*3],t=clamp((x-rigidEnd)/(C.width+C.gap-rigidEnd),0,1);
        a.setZ(k,base[k*3+2]-Math.sin(t*Math.PI)**2*bend);
      }
      a.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
    }
    leaf.posed=true;
  }
  settle(){this.leaves.forEach(l=>{this.deform(l,l.i<this.index?1:0);const near=l.i>=this.index-2&&l.i<=this.index+1;this.showLeafFaces(l,near);});this.dirtyFrames=25;this.updateUI();this.prefetch();}
  updateUI(){this.container.dataset.spread=String(this.index);this.onChange(this.index);}
  async turn(direction){
    if(this.motion||this.drag||this.preparing||!this.leaves.length)return;
    const i=direction>0?this.index:this.index-1;if(i<0||i>=this.leaves.length)return;
    if(await this.prepare(this.turnPages(direction)))this.startMotion(this.leaves[i],direction>0?1:0);
  }
  async replacePage(index, url){
    const texture=await new THREE.TextureLoader().loadAsync(url);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
    const mesh=index%2?this.leaves[Math.floor(index/2)].back:this.leaves[Math.floor(index/2)].front;
    this.textures[index]?.dispose();this.textures[index]=texture;mesh.material.map=texture;mesh.material.needsUpdate=true;this.dirtyFrames=Math.max(this.dirtyFrames??0,2);
  }
  startMotion(leaf,to){this.showLeafFaces(leaf);const neighbor=this.leaves[leaf.i+(to>leaf.progress?1:-1)];if(neighbor)this.showLeafFaces(neighbor);this.motion={leaf,from:leaf.progress,to,start:performance.now(),duration:C.turnDuration*Math.max(.25,Math.abs(to-leaf.progress))};}
  hit(e){
    const r=this.container.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
    const candidates=[];if(this.index<this.leaves.length)candidates.push(this.leaves[this.index].front);if(this.index>0)candidates.push(this.leaves[this.index-1].back);
    const hit=this.raycaster.intersectObjects(candidates,false)[0];return hit?this.leaves.find(l=>l.front===hit.object||l.back===hit.object):null;
  }
  bind(){const el=this.renderer.domElement;
    el.addEventListener('wheel',e=>{
      e.preventDefault();if(this.drag||!this.leaves.length)return;
      const r=el.getBoundingClientRect(),anchor={x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2};
      const next=wheelZoom({factor:this.zoomFactor,pan:this.zoomPan},e.deltaY,e.deltaMode,anchor,C.zoom,r.height);
      this.zoomFactor=next.factor;this.zoomPan.set(next.pan.x,next.pan.y);this.applyZoom();this.dirtyFrames=Math.max(this.dirtyFrames,2);
    },{passive:false});
    el.addEventListener('pointerdown',e=>{if(this.motion||this.preparing||!e.isPrimary||e.button!==0)return;const leaf=this.hit(e);if(!leaf)return;const direction=leaf.progress<.5?1:-1;if(this.turnPages(direction).some(i=>!this.textures[i])){this.turn(direction);return;}el.setPointerCapture(e.pointerId);this.showLeafFaces(leaf);const below=this.leaves[leaf.i+(leaf.progress<.5?1:-1)];if(below)this.showLeafFaces(below);this.drag={leaf,startX:e.clientX,lastX:e.clientX,initial:leaf.progress,direction:leaf.progress<.5?1:-1};el.classList.add('dragging');});
    el.addEventListener('pointermove',e=>{if(!this.drag){el.style.cursor=this.hit(e)?'grab':'default';return;}const d=this.drag;d.lastX=e.clientX;const width=this.container.clientWidth;this.dirtyFrames=Math.max(this.dirtyFrames??0,2);this.deform(d.leaf,clamp(d.initial+(d.startX-e.clientX)/(width*.42),0,1));});
    const end=(e,cancel=false)=>{if(!this.drag)return;const d=this.drag;this.drag=null;el.classList.remove('dragging');this.startMotion(d.leaf,cancel?d.initial:releaseTarget(d.leaf.progress,d.lastX-d.startX,d.direction));};
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',e=>end(e,true));el.addEventListener('lostpointercapture',()=>{if(this.drag)end(null,true);});
  }
  applyZoom(){
    const w=this.container.clientWidth,h=this.container.clientHeight;
    this.camera.zoom=this.zoomFactor;this.camera.setViewOffset(w,h,this.zoomPan.x*w/2,-this.zoomPan.y*h/2,w,h);this.camera.updateProjectionMatrix();
  }
  resetZoom(){this.zoomFactor=1;this.zoomPan.set(0,0);this.applyZoom();this.dirtyFrames=Math.max(this.dirtyFrames,2);}
  fitDistance(effective=this.index){const open=Math.max(0,Math.min(1,effective,this.leaves.length-effective));return Math.max(12,(5.3+4.5*open)/(2*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*this.camera.aspect));}
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.distance=this.fitDistance();this.camera.position.set(.2,-this.distance*.23,this.distance);this.camera.lookAt(0,0,0);this.applyZoom();this.dirtyFrames=25;}
  animate(now){
    requestAnimationFrame(this.animate);
    if(!this.motion&&!(this.dirtyFrames>0))return;
    if(this.dirtyFrames>0)this.dirtyFrames--;
    if(this.motion){const m=this.motion,t=clamp((now-m.start)/m.duration,0,1),s=t*t*(3-2*t);this.deform(m.leaf,THREE.MathUtils.lerp(m.from,m.to,s));if(t===1){this.index=m.leaf.i+(m.to===1?1:0);this.motion=null;this.settle();}}
    const effective=this.motion?this.motion.leaf.i+this.motion.leaf.progress:this.drag?this.drag.leaf.i+this.drag.leaf.progress:this.index;
    this.contactShadows[0].material.opacity=.32*clamp(effective,0,1);
    this.contactShadows[1].material.opacity=.32*clamp(this.leaves.length-effective,0,1);
    // At the closed back cover, keep the underside clasp under the left pile.
    this.rings?.forEach(({rotor})=>{const underside=Math.acos(.12/this.binding.radius);rotor.rotation.z=effective>this.leaves.length-.5?-Math.PI+underside:-underside;});
    const center=effective<1?-(C.width+C.gap)/2*(1-effective):effective>this.leaves.length-1?(C.width+C.gap)/2*(effective-(this.leaves.length-1)):0;
    this.group.position.x=THREE.MathUtils.lerp(this.group.position.x,center,.25);
    const targetDistance=this.fitDistance(effective);this.camera.position.lerp(new THREE.Vector3(.2,-targetDistance*.23,targetDistance),.25);this.camera.lookAt(0,0,0);
    this.renderer.render(this.scene,this.camera);
  }
}
