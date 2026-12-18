import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BOOK} from '../src/config.js';
import {bindingLayout,sheetPose} from '../src/binding.js';
import {paperGeometry} from '../src/paper-geometry.js';

test('ring tube does not cross solid paper through forward and reverse poses',()=>{
  for(const count of [5,14,24]){
    const b=bindingLayout(BOOK,count),sin=Math.sin(b.tilt),cos=Math.cos(b.tilt);
    for(const index of [0,Math.floor(count/2),count-1])for(let step=0;step<=80;step++){
      const p=step/80,pose=sheetPose(index,p,count,BOOK,b),ca=Math.cos(pose.angle),sa=Math.sin(pose.angle);
      for(let a=0;a<192;a++)for(let t=0;t<16;t++){
        const angle=a/192*Math.PI*2,tube=t/16*Math.PI*2;
        const radial=b.radius+BOOK.ringTube*Math.cos(tube);
        const x=radial*Math.cos(angle),yy=radial*Math.sin(angle),zz=BOOK.ringTube*Math.sin(tube);
        const y=yy*cos-zz*sin,z=b.centerZ+yy*sin+zz*cos;
        const dx=x-pose.x,dz=z-pose.z,lx=ca*dx+sa*dz,lz=-sa*dx+ca*dz,ly=y-pose.y;
        const thick=index===0||index===count-1?BOOK.coverThickness:BOOK.thickness;
        if(lx<BOOK.gap||lx>BOOK.gap+BOOK.width||Math.abs(lz)>thick/2||Math.abs(ly)>BOOK.height/2)continue;
        const inHole=((lx-b.holeX)/b.holeRadius)**2+(ly/b.holeRadius)**2<1;
        assert.ok(inHole,JSON.stringify({count,index,p,lx,ly,lz}));
      }
    }
  }
});
test('rectangular window is real missing geometry on both faces with thickness walls',()=>{
  const config={...BOOK,pages:[{}, {cutouts:[{center:[.5,.5],size:[.29,.38]}]}]};
  const b=bindingLayout(config,1),g=paperGeometry(0,config,b);
  for(const [geometry,side] of [[g.front,THREE.FrontSide],[g.back,THREE.DoubleSide]]){
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side}));mesh.updateMatrixWorld();
    const center=new THREE.Raycaster(new THREE.Vector3(config.gap+config.width*.5,0,1),new THREE.Vector3(0,0,-1));assert.equal(center.intersectObject(mesh).length,0);
    const solid=new THREE.Raycaster(new THREE.Vector3(config.gap+config.width*.8,0,1),new THREE.Vector3(0,0,-1));assert.ok(solid.intersectObject(mesh).length>0);
  }
  assert.ok(g.edge.attributes.position.count>0);
  for(const geometry of [g.front,g.back,g.edge])geometry.dispose();
});

test('resting cardstock stays flat and thickness leaves an air gap between adjacent sheets',()=>{
  const count=BOOK.pages.length/2,b=bindingLayout(BOOK,count);
  for(let i=0;i<count;i++){
    assert.ok(Math.abs(sheetPose(i,0,count,BOOK,b).angle)<1e-9);
    assert.ok(Math.abs(sheetPose(i,1,count,BOOK,b).angle-Math.PI)<1e-9);
    if(i===count-1)continue;
    const t=j=>j===0||j===count-1?BOOK.coverThickness:BOOK.thickness;
    const right=sheetPose(i,0,count,BOOK,b).z-t(i)/2-(sheetPose(i+1,0,count,BOOK,b).z+t(i+1)/2);
    const left=sheetPose(i+1,1,count,BOOK,b).z-t(i+1)/2-(sheetPose(i,1,count,BOOK,b).z+t(i)/2);
    assert.ok(right>.0007&&left>.0007);
  }
});
test('deformable paper has no unmatched triangle edges inside its solid area',()=>{
  const b=bindingLayout(BOOK,BOOK.pages.length/2),g=paperGeometry(0,BOOK,b),edges=new Map(),positions=g.front.attributes.position;
  const indices=g.front.index.array;
  for(let i=0;i<indices.length;i+=3)for(const [a,c] of [[indices[i],indices[i+1]],[indices[i+1],indices[i+2]],[indices[i+2],indices[i]]]){const key=a<c?`${a}:${c}`:`${c}:${a}`;edges.set(key,(edges.get(key)??0)+1);}
  for(const [key,count] of edges){
    assert.ok(count===1||count===2);
    if(count===2)continue;
    const [a,c]=key.split(':').map(Number),x=(positions.getX(a)+positions.getX(c))/2,y=(positions.getY(a)+positions.getY(c))/2;
    const border=Math.abs(x-BOOK.gap)<1e-5||Math.abs(x-BOOK.gap-BOOK.width)<1e-5||Math.abs(Math.abs(y)-BOOK.height/2)<1e-5;
    const punch=BOOK.ringPositions.some(ry=>Math.abs(Math.hypot(x-b.holeX,y-ry)-b.holeRadius)<.003);
    assert.ok(border||punch,`Internal crack at ${x},${y}`);
  }
  for(const geometry of [g.front,g.back,g.edge])geometry.dispose();
});
