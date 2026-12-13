import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Vector3} from 'three'
import {history} from '../src/game/timeline.js'
import {crosses, portals} from '../src/game/portals.js'

test('ten seconds of poses wrap, rewind, then branch without replaying the discarded future',()=>{
  const tape=history()
  let allocated=0
  const make=()=>({id:allocated++})
  for(let i=0;i<=720;i++)tape.push(make).tick=i
  assert.equal(allocated,601)
  assert.equal(tape.seconds,10)
  assert.equal(tape.at(600).tick,120)
  for(let i=1;i<=600;i++)assert.equal(tape.back().tick,720-i)
  assert.equal(tape.back(),null)
  tape.push(make).tick=900
  assert.equal(tape.at(1).tick,120)
  assert.equal(tape.at(2),null)
  tape.clear()
  assert.equal(tape.at(),null)
  assert.equal(tape.seconds,0)
})

test('a fast crossing is swept through the ellipse in either direction',()=>{
  const gate={normal:new Vector3(0,0,1),plane:5,base:new Vector3(0,0,5)}
  const a=new Vector3(0,0,1),b=new Vector3(1,0,7)
  assert(crosses(a,b,gate))
  assert(crosses(b,a,gate))
  assert(!crosses(a,b.set(5,0,7),gate))
  assert(!crosses(a,b.set(0,5,7),gate))
  assert(!crosses(a,b.set(0,0,3),gate))
})

test('paired portals rotate velocity, guard against bouncing and clean up',()=>{
  const scene=new Scene(),pair=portals({scene,low:true})
  const motor={position:new Vector3(),velocity:new Vector3(0,0,-72),yaw:Math.PI,
    cast:()=>3.8,teleport(p,{velocity}){this.position.copy(p);this.velocity.copy(velocity);return true}}
  pair.place(motor,0)
  pair.place(motor,0)
  assert.equal(pair.count,1)
  motor.position.x=35
  pair.place(motor,Math.PI/2)
  assert.equal(pair.count,2)
  motor.position.set(0,0,-4)
  assert.equal(pair.travel(new Vector3(),motor,4,1/60),Math.PI*1.5)
  assert(motor.position.x>32)
  assert(Math.abs(motor.velocity.x-72)<1e-6)
  assert.equal(pair.travel(new Vector3(),motor,4.01,1/60),null)
  pair.place(motor,0)
  assert.equal(pair.count,0)
  assert.equal(scene.children.length,0)
})
