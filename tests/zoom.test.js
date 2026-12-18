import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wheelZoom} from '../src/zoom.js';
const settings={min:1,max:3.5,wheelSpeed:.0015};
test('wheel direction, normalized line units and clamped limits',()=>{
  const initial={factor:1,pan:{x:0,y:0}},anchor={x:.4,y:-.2};
  const zoomed=wheelZoom(initial,-120,0,anchor,settings,800);assert.ok(zoomed.factor>1);
  const line=wheelZoom(initial,-7.5,1,anchor,settings,800);assert.equal(line.factor,zoomed.factor);
  let state=initial;for(let i=0;i<100;i++)state=wheelZoom(state,-200,0,anchor,settings,800);assert.equal(state.factor,3.5);
  for(let i=0;i<100;i++)state=wheelZoom(state,200,0,anchor,settings,800);assert.equal(state.factor,1);assert.equal(state.pan.x,0);assert.equal(state.pan.y,0);
});
test('zoom holds the world point under the cursor fixed in screen space',()=>{
  const state={factor:1.6,pan:{x:.15,y:-.1}},anchor={x:.4,y:.25};
  const next=wheelZoom(state,-90,0,anchor,settings,800);
  const world={x:(anchor.x+state.pan.x)/state.factor,y:(anchor.y+state.pan.y)/state.factor};
  assert.ok(Math.abs(world.x*next.factor-next.pan.x-anchor.x)<1e-12);
  assert.ok(Math.abs(world.y*next.factor-next.pan.y-anchor.y)<1e-12);
});
