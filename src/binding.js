import {clamp} from './state.js';

export function sheetThickness(index,count,config){return index===0||index===count-1?config.coverThickness:config.thickness;}
export function restHeight(index,turned,count,config){
  let height=.061+sheetThickness(index,count,config)/2;
  for(let j=0;j<count;j++)if(turned?j<index:j>index)height+=sheetThickness(j,count,config)+.0008;
  return height;
}
export function bindingLayout(config,count){
  const tilt=1.05,holeX=config.holeX??config.ringRadius;
  const top=restHeight(0,false,count,config)+config.coverThickness/2;
  const centerZ=Math.max(config.ringCenterZ??.16,top+.03,config.ringRadius*Math.sin(tilt)+.008);
  const radius=Math.max(config.ringRadius,(centerZ-.008)/Math.sin(tilt));
  return {tilt,radius,holeX,holeRadius:config.holeRadius??.085,centerZ};
}

// Move the physical hole along the tilted ring, rather than rotating paper
// through a stationary ring around an unrelated fixed spine axis.
export function sheetPose(index,progress,count,config,binding){
  const p=clamp(progress,0,1);
  const right=restHeight(index,false,count,config);
  const left=restHeight(index,true,count,config);
  const rise=binding.radius*Math.sin(binding.tilt);
  const start=Math.asin(clamp((right-binding.centerZ)/rise,-.98,.98));
  const end=Math.PI-Math.asin(clamp((left-binding.centerZ)/rise,-.98,.98));
  const phase=start+(end-start)*p;
  const angle=phase<=0?0:phase>=Math.PI?Math.PI:Math.atan2(Math.sin(phase)*Math.sin(binding.tilt),Math.cos(phase));
  const hole={x:binding.radius*Math.cos(phase),y:binding.radius*Math.sin(phase)*Math.cos(binding.tilt),z:binding.centerZ+rise*Math.sin(phase)};
  return {angle,phase,hole,x:hole.x-binding.holeX*Math.cos(angle),y:hole.y,z:hole.z-binding.holeX*Math.sin(angle)};
}

export function leafCutouts(index,pages){
  const front=pages[index*2]?.cutouts??[],back=pages[index*2+1]?.cutouts??[];
  return [...front,...back.map(c=>({...c,center:[1-c.center[0],c.center[1]]}))];
}
export function sideCutouts(index,pages){
  const cuts=leafCutouts(Math.floor(index/2),pages);
  return index%2?cuts.map(c=>({...c,center:[1-c.center[0],c.center[1]]})):cuts;
}
