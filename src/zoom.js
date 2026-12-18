import {clamp} from './state.js';

export function wheelZoom(state,deltaY,deltaMode,anchor,settings,height){
  const delta=clamp(deltaY*(deltaMode===1?16:deltaMode===2?height:1),-240,240);
  const factor=clamp(state.factor*Math.exp(-delta*settings.wheelSpeed),settings.min,settings.max);
  const ratio=factor/state.factor,limit=Math.max(0,factor-settings.min);
  return {factor,pan:{x:clamp(ratio*(anchor.x+state.pan.x)-anchor.x,-limit,limit),y:clamp(ratio*(anchor.y+state.pan.y)-anchor.y,-limit,limit)}};
}
