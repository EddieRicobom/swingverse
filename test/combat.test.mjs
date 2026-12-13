import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fighter} from '../src/game/combat/fighter.js'
import {STYLES,SPECIAL} from '../src/game/combat/moves.js'

function setup(){
  const f=fighter(),hits=[]
  function tick(key,air=false,back=false){
    f.step(1/60,key,air,back,(h,m)=>hits.push(m.seq))
  }
  function advance(n,air=false){
    for(let i=0;i<n;i++)tick(null,air)
  }
  return {f,hits,tick,advance}
}

test('Eddie has a clip and valid hit timing for every strike',()=>{
  const clips=JSON.parse(readFileSync(new URL('../art/eddie/anims.json',import.meta.url)))
  for(const m of [SPECIAL,...Object.values(STYLES).flatMap(s=>Object.values(s.moves))]){
    assert.ok(clips[m.anim]?.d>0,m.anim)
    for(const h of m.hits)assert.ok(h.t>0&&h.t<=m.dur,m.name)
  }
})

test('buffered light light heavy connects once per strike, then expires',()=>{
  const {f,hits,tick,advance}=setup()
  tick('L');tick('L');tick('H')
  advance(110)
  assert.deepEqual(hits,['L','LL','LLH'])
  assert.equal(f.chain,'')
})

test('pause opens twin claws and dodging opens a counter',()=>{
  const {f,tick,advance}=setup()
  tick('L');advance(21);tick('L');advance(28);tick('L')
  assert.equal(f.move.seq,'LL.L')
  tick('d')
  assert.equal(f.hurt(9),false)
  advance(21);tick('H')
  assert.equal(f.move.seq,'dH')
  assert.equal(f.hurt(9),true)
  assert.equal(f.hurt(9),false)
  assert.equal(f.hp,91)
})

test('aerial dive waits for landing and launcher works in all styles',()=>{
  for(const style of Object.keys(STYLES)){
    const {f,hits,tick,advance}=setup()
    tick(style);tick('H',false,true)
    assert.equal(f.move.seq,'B')
    advance(40);tick('H',true);advance(90,true)
    assert.deepEqual(hits,['B'])
    advance(50)
    assert.deepEqual(hits,['B','aH'])
  }
})

test('swap strike and full moon consume the correct windows',()=>{
  const {f,tick,advance}=setup()
  tick('F')
  assert.equal(f.move,null)
  f.streak=3
  tick('katana')
  assert.equal(f.move.seq,'S')
  advance(40)
  f.fury=100
  tick('F')
  assert.equal(f.move,SPECIAL)
  assert.equal(f.fury,0)
  f.reset()
  assert.equal(f.move,null)
})
