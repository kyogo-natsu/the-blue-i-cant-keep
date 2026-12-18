import * as THREE from 'three';
import {refineGeometry} from './refine-geometry.js';
import {leafCutouts} from './binding.js';

export function paperGeometry(index,config,binding){
  const w=config.width,h=config.height,g=config.gap;
  const shape=new THREE.Shape();shape.moveTo(g,-h/2);shape.lineTo(g+w,-h/2);shape.lineTo(g+w,h/2);shape.lineTo(g,h/2);shape.closePath();
  for(const y of config.ringPositions){
    const hole=new THREE.Path();hole.absellipse(binding.holeX,y,binding.holeRadius,binding.holeRadius,0,Math.PI*2,true);shape.holes.push(hole);
  }
  for(const cut of leafCutouts(index,config.pages)){
    const x=g+cut.center[0]*w,y=(.5-cut.center[1])*h,hw=cut.size[0]*w/2,hh=cut.size[1]*h/2;
    const hole=new THREE.Path();hole.moveTo(x-hw,y-hh);hole.lineTo(x-hw,y+hh);hole.lineTo(x+hw,y+hh);hole.lineTo(x+hw,y-hh);hole.closePath();shape.holes.push(hole);
  }
  const flat=new THREE.ShapeGeometry(shape,20);
  const front=refineGeometry(flat,w/10);flat.dispose();
  const pos=front.attributes.position,uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){uv[i*2]=(pos.getX(i)-g)/w;uv[i*2+1]=(pos.getY(i)+h/2)/h;}
  front.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const back=front.clone();for(let i=0;i<back.attributes.uv.count;i++)back.attributes.uv.setX(i,1-back.attributes.uv.getX(i));
  const thickness=index===0||index===config.pages.length/2-1?config.coverThickness:config.thickness;
  const solid=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,steps:1,curveSegments:20});solid.translate(0,0,-thickness/2);
  const edgeGroup=solid.groups.find(g=>g.materialIndex===1),edge=new THREE.BufferGeometry();
  for(const [name,attr] of Object.entries(solid.attributes))edge.setAttribute(name,new THREE.BufferAttribute(attr.array.slice(edgeGroup.start*attr.itemSize,(edgeGroup.start+edgeGroup.count)*attr.itemSize),attr.itemSize));
  solid.dispose();
  const refinedEdge=refineGeometry(edge,w/10);edge.dispose();
  for(const geom of [front,back,refinedEdge])geom.userData.basePositions=geom.attributes.position.array.slice();
  return {front,back,edge:refinedEdge,thickness};
}
