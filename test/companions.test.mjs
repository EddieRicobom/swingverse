import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {companions} from '../src/game/companions.js'

function setup(){
  const scene=new Scene()
  const motor={position:new Vector3(),yaw:0,cast:(a,b)=>a.distanceTo(b)}
  const company=companions(scene,motor)
  return {motor,company,actors:scene.children[0].children}
}
test('all twelve companions appear at a distance without requiring player movement',()=>{
  const {company,actors}=setup()
  company.reset()
  company.step(0,1/60)
  assert.equal(actors.length,12)
  assert.equal(new Set(actors.map(a=>a.userData.power)).size,12)
  for(const actor of actors){
    assert.ok(actor.visible)
    assert.ok(actor.position.length()>40)
  }
})
test('companions stay finite through turns, pauses and reset',()=>{
  const {company,actors,motor}=setup()
  company.reset()
  for(let frame=0;frame<7200;frame++){
    const t=frame/60
    if(frame<3600)motor.position.set(Math.sin(t*.1)*80,0,-t*4)
    company.step(t,1/60)
    for(const actor of actors)assert.ok(Number.isFinite(actor.position.length()))
  }
  const before=actors.map(a=>a.position.clone())
  company.step(121,0)
  actors.forEach((a,i)=>assert.ok(a.position.equals(before[i])))
  company.reset()
  assert.ok(actors.every(a=>!a.visible))
})
