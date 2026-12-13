import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createMotor} from '../src/game/motor.js'
import {geometry} from '../src/game/motion/geometry.js'

function street(shapes=[]){
  const motor=createMotor({shapes})
  motor.reset([0,-19.2,100])
  let ticks=0
  const step=(input={},n=1)=>{
    for(let i=0;i<n;i++)motor.step(++ticks/60,1/60,input)
  }
  return {motor,step}
}

test('flight takes off, hovers without drift, climbs and lands on dive',()=>{
  const {motor:m,step}=street()
  step({flight:true})
  step({},60)
  assert.ok(m.action.flight&&m.position.y>-18)
  assert.equal(m.velocity.length(),0)
  step({jump:true},35)
  assert.ok(m.position.y>-9)
  step({dive:true},60)
  assert.equal(m.position.y,-19.2)
  assert.equal(m.action.flight,false)
})

test('launching a rope cancels flight and a reset clears both powers',()=>{
  const {motor:m,step}=street()
  step({flight:true,rush:true})
  step({jump:true},12)
  step({grip:true,gripDown:true})
  assert.equal(m.action.flight,false)
  assert.equal(m.action.rush,true)
  m.reset([0,-19.2,100])
  assert.equal(m.action.rush,false)
  assert.equal(m.action.flight,false)
})

test('rush accelerates, sprints and brakes while normal speed stays intact',()=>{
  const {motor:m,step}=street()
  step({y:1,run:true},35)
  assert.equal(m.runSpeed,17.4)
  step({rush:true,y:1})
  step({y:1},28)
  assert.equal(m.runSpeed,68)
  step({y:1,run:true},28)
  assert.equal(m.runSpeed,98)
  step({},22)
  assert.equal(m.runSpeed,0)
  step({rush:true})
  step({y:1},30)
  assert.equal(m.runSpeed,7.6)
})

test('powered flight cannot tunnel through a thin facade',()=>{
  const {motor:m,step}=street([{tag:'building',x:0,y:0,z:70,w:30,d:.2,h:80}])
  step({flight:true,rush:true})
  step({y:1,run:true},60)
  assert.ok(m.position.z>70.4&&m.position.z<71)
  assert.ok(m.action.flight)
})

test('traffic velocities slow with the city clock without mutating raw shapes',()=>{
  const raw={tag:'car',x:0,y:1,z:0,w:2,h:2,d:4,vx:12,vz:-4}
  const p=new Vector3()
  const geo=geometry({shapes:[],movers:()=>[raw]},p)
  geo.update(.01,p,1/60,.025)
  const [car]=geo.query(-4,-4,4,4)
  assert.ok(Math.abs(car.vx-.3)<.001)
  assert.equal(car.vz,-.1)
  assert.equal(raw.vx,12)
})
