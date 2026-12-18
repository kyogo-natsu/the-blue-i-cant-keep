import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pileHeight,releaseTarget} from '../src/state.js';
test('left and right piles preserve printed page order after every forward and backward landing',()=>{
  for(const index of [0,1,2,3,4,5,4,3,2,1,0]){
    const left=[],right=[];
    for(let i=0;i<5;i++)(i<index?left:right).push(pileHeight(i,i<index,5,.012));
    for(let i=1;i<left.length;i++)assert.ok(left[i]>left[i-1]);
    for(let i=1;i<right.length;i++)assert.ok(right[i]<right[i-1]);
  }
});
test('clicks turn in the requested direction; short drags return and long drags land',()=>{
  assert.equal(releaseTarget(0,0,1),1);assert.equal(releaseTarget(1,0,-1),0);
  assert.equal(releaseTarget(.2,-40,1),0);assert.equal(releaseTarget(.8,40,-1),1);
  assert.equal(releaseTarget(.7,-180,1),1);assert.equal(releaseTarget(.3,180,-1),0);
});
