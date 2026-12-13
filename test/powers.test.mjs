import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createMotor} from '../src/game/motor.js'
import {geometry} from '../src/game/motion/geometry.js'

function street(shapes=[]){
  const motor=createMotor({shapes})
  motor.reset([0,-19.2,100])
  let ticks=0
  const step=(input={},n=1,yaw=0,pitch=0)=>{
    const events=[]
    for(let i=0;i<n;i++){
      motor.step(++ticks/60,1/60,input,yaw,pitch)
      if(motor.action.boom)events.push(motor.action.boom)
    }
    return events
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

const facade={tag:'building',grip:true,x:0,y:9,z:86,w:26,d:10,h:58}

test('warp finds a clear landing before the aimed facade and blocks buried portal exits',()=>{
  const {motor:m,step}=street([facade])
  const destination=m.aim(0,0)
  assert.ok(destination.z>91.35&&destination.z<94)
  step({power:'warp'})
  assert.equal(m.action.warp.from.z,100)
  assert.equal(m.action.warp.to.z,destination.z)
  assert.equal(m.teleport(new Vector3(0,0,86)),false)
  step()
  assert.equal(m.action.warp,null)
  assert.equal(m.teleport(new Vector3(24,1,150),{velocity:new Vector3(1,2,3),yaw:.23}),true)
  assert.deepEqual(m.position.toArray(),[24,1,150])
  assert.deepEqual(m.velocity.toArray(),[1,2,3])
  assert.equal(m.yaw,.23)
})

test('gravity powers move up and across the facade and kick away',()=>{
  const {motor:m,step}=street([facade])
  step({power:'gravity',y:1})
  step({y:1},62)
  assert.ok(m.action.gravity.isVector3)
  assert.ok(m.position.y>-9)
  assert.ok(Math.abs(m.position.z-91.39)<.001)
  step({x:1},22)
  assert.ok(m.position.x>2)
  step({jumpDown:true})
  assert.equal(m.action.gravity,true)
  assert.ok(m.velocity.z>20)
  step({},10)
  assert.ok(m.position.z>94)
})

test('phase runs through the facade and safely materializes mid-block',()=>{
  const {motor:m,step}=street([facade])
  step({power:'phase',y:1,run:true})
  step({y:1,run:true},23)
  assert.ok(m.action.phase&&m.position.z>81&&m.position.z<91)
  step({power:'phase'})
  assert.equal(m.action.phase,false)
  assert.ok(m.position.z>=91.35||m.position.z<=80.65)
  m.reset([0,-19.2,100])
  step({power:'phase',y:1,run:true})
  step({y:1,run:true},55)
  assert.ok(m.position.z<80)
})

test('orbital launch climbs above the skyline then lands a supersonic dive',()=>{
  const {motor:m,step}=street()
  step({power:'orbit'})
  step({},360)
  assert.equal(m.action.orbit,'apex')
  assert.ok(m.position.y>=948)
  assert.deepEqual(step({power:'orbit'}),['dive'])
  const events=step({},320)
  assert.ok(events.includes('mach')&&events.includes('impact'))
  assert.equal(m.position.y,-19.2)
  assert.equal(m.action.orbit,false)
})

test('boosted flight reaches Mach 1 at altitude and emits a braking cue',()=>{
  const {motor:m,step}=street()
  m.reset([0,760,246])
  step({flight:true,rush:true,run:true,y:1})
  assert.ok(step({run:true,y:1},28).includes('mach'))
  assert.ok(m.velocity.length()>370)
  assert.ok(step({},36).includes('brake'))
})

test('rewind restores position, momentum and power state without resetting the motor',()=>{
  const {motor:m,step}=street([facade])
  step({flight:true,rush:true})
  const frame={position:m.position.clone(),velocity:m.velocity.clone(),yaw:m.yaw,flight:true,rush:true}
  step({run:true,y:1},50)
  assert.notDeepEqual(m.position.toArray(),frame.position.toArray())
  assert.equal(m.restore(frame,4),true)
  assert.deepEqual(m.position.toArray(),frame.position.toArray())
  assert.deepEqual(m.velocity.toArray(),frame.velocity.toArray())
  assert.equal(m.action.flight,true)
  assert.equal(m.action.rush,true)
  assert.equal(m.restore({...frame,position:new Vector3(0,0,86)},4),false)
})
