import test from 'node:test';
import assert from 'node:assert/strict';
import * as current from '../world.js';
import * as baseline from '../qa/world-before-round11.js';

test('navigation cache follows inserted, edited, removed blockers and map changes',()=>{
  const a={x:14.5,y:8.5},b={x:14.5,y:15.5};
  const compare=()=>assert.deepEqual(current.findPath(a,b),baseline.findPath(a,b));
  compare(); // Warm the original graph before mutating it.
  const blocks=[current,baseline].map(module=>{
    const box={solid:true,x1:13,y1:10,x2:16,y2:11};
    module.WORLD.geometry.push(box);return box;
  });
  try{
    compare();
    for(const box of blocks)box.x2=14;
    compare();
    for(const box of blocks)box.solid=false;
    compare();
  }finally{
    for(const [i,module] of [current,baseline].entries())module.WORLD.geometry.splice(module.WORLD.geometry.indexOf(blocks[i]),1);
  }
  compare();
  const rows=[current.WORLD.map[11],baseline.WORLD.map[11]];
  try{
    for(const module of [current,baseline])module.WORLD.map[11]=module.WORLD.map[11].slice(0,13)+'###'+module.WORLD.map[11].slice(16);
    compare();
  }finally{
    current.WORLD.map[11]=rows[0];baseline.WORLD.map[11]=rows[1];
  }
  compare();
});

