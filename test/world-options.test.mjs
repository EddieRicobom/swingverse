import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,BufferGeometry,Group,Scene,Skeleton,SkinnedMesh,Vector3,Vector4} from 'three'
import {preferences,defaultKeys,rebind,commands} from '../src/game/preferences.js'
import {weather} from '../src/game/weather.js'
import {skim} from '../src/game/skim.js'
import {timeline} from '../src/game/timeline.js'
import {createMotor} from '../src/game/motor.js'

test('world settings recover from corrupt storage and exchange keys without losing a power',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let data='{'
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>data,setItem:(_,s)=>{data=s}}})
  try{
    const {prefs,save}=preferences()
    assert.equal(prefs.events,true)
    assert.deepEqual(prefs.keys,defaultKeys)
    assert.equal(rebind(prefs.keys,0,'KeyJ'),false)
    assert.ok(rebind(prefs.keys,0,'Digit0'))
    assert.equal(prefs.keys[11],'KeyG')
    prefs.favorites=[['flight','energy'],['warp'],['phase','gravity']]
    prefs.free=true
    assert.ok(save())
    const read=preferences().prefs
    assert.deepEqual(read.favorites,[['flight','energy'],null,null])
    assert.equal(read.free,true)
    assert.deepEqual(read.keys,prefs.keys)
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})

test('favorites account for the implicit takeoff and cancel conflicting modes first',()=>{
  assert.deepEqual(commands(new Set(),['flight','rush','energy']),['energy','rush'])
  assert.deepEqual(commands(new Set(['gravity']),['flight','phase']),['gravity','phase','flight'])
  assert.deepEqual(commands(new Set(['rewind','rush']),['rush']),['rewind'])
  assert.deepEqual(commands(new Set(['orbit']),['flight']),['flight'])
})

test('weather cycle starts at sunset and returns to it, with independent rain and fixed sky',()=>{
  const u={cityWeather:{value:new Vector4()},skySun:{value:new Vector3()},sun:{value:new Vector3(0,1,1)}}
  const ctx={u},c=weather(ctx)
  const cycle=t=>c.step(t,0,{sky:'cycle',events:true})
  assert.equal(cycle(0),0)
  assert.equal(cycle(80),1)
  assert.ok(ctx.naturalStorm)
  assert.equal(cycle(320),0)
  assert.equal(u.cityWeather.value.x,1)
  assert.equal(cycle(480),0)
  assert.equal(u.cityWeather.value.x,0)
  assert.equal(c.step(80,0,{sky:'day',events:false}),0)
  assert.equal(u.cityWeather.value.y,0)
  assert.equal(c.step(0,0,{sky:'night',storm:true}),1)
  assert.equal(u.cityWeather.value.y,1)
})

test('spray lifts from the river and disperses after the player leaves',()=>{
  const spray=skim({scene:new Scene(),beam:m=>m,low:true})
  const p=new Vector3(0,-21,0),a={velocity:new Vector3(60,0,0),water:-22.2,mode:'air'}
  for(let i=0;i<25;i++){p.x++;spray.step(1/60,p,a)}
  assert.ok(spray.wake.visible)
  const pos=spray.wake.geometry.attributes.position
  assert.ok([...pos.array].every(Number.isFinite))
  assert.ok(pos.getY(37)>-22)
  a.water=null
  for(let i=0;i<45;i++)spray.step(1/60,p,a)
  assert.ok(!spray.wake.visible)
})

test('energy and speed increase cruising speed without changing normal flight',()=>{
  function cruise(energy){
    const m=createMotor({shapes:[]})
    m.reset([0,100,100])
    m.action.activePowers=new Set(energy?['energy']:[])
    for(let i=0;i<60;i++)m.step(i/60,1/60,{flight:i===0,rush:i===0,y:1})
    return m.velocity.length()
  }
  assert.ok(cruise(false)<89)
  assert.ok(cruise(true)>110)
})

test('a temporal clone follows the discarded future while the player takes a different path',()=>{
  const root=new Group(),mesh=new SkinnedMesh(new BufferGeometry()),bone=new Bone()
  root.add(mesh,bone)
  mesh.bind(new Skeleton([bone]))
  const scene=new Scene(),pair=()=>[new Vector3(),new Vector3()]
  const actor={root,eyes:new Vector3(),feet:pair(),wrists:pair()}
  const track=timeline(scene,actor,true),active=new Set(['clone','rewind'])
  const motor={position:root.position,velocity:new Vector3(),action:{},yaw:0}
  const record=x=>{root.position.x=x;track.record(motor,{yaw:0,pitch:0},x/60)}
  for(let i=0;i<60;i++)record(i)
  for(let i=0;i<30;i++){track.rewind(true);track.display(active)}
  active.delete('rewind')
  record(150)
  track.display(active)
  assert.equal(scene.getObjectByName('Echo').position.x,30)
  assert.equal(track.tape.at().position.x,150)
  track.dispose()
})
