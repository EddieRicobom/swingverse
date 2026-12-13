import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {eddieMotion} from '../src/player/people/eddie-motion.js'
import {STYLES} from '../src/game/combat/moves.js'

// Exercise the actual bind hierarchy without requiring a browser image decoder.
async function rig(){
  const bytes=readFileSync(new URL('../art/eddie/eddie.glb',import.meta.url))
  const end=20+bytes.readUInt32LE(12)
  const descriptor=JSON.parse(bytes.subarray(20,end))
  descriptor.materials=[{}]
  delete descriptor.images
  delete descriptor.textures
  const loader=new GLTFLoader()
  loader.register(parser=>({name:'embedded',beforeRoot(){
    parser.cache.add('buffer:0',Promise.resolve(bytes.buffer.slice(bytes.byteOffset+end+8,bytes.byteOffset+bytes.length)))
  }}))
  const {scene:model}=await loader.parseAsync(descriptor,'')
  const clips=JSON.parse(readFileSync(new URL('../art/eddie/anims.json',import.meta.url)))
  const root=new Group(),hands=[new Vector3(),new Vector3()]
  root.add(model)
  const animate=eddieMotion(root,model,clips,[new Vector3(),new Vector3()],hands,new Vector3())
  const action={mode:'ground',age:0,velocity:new Vector3(),impact:18,touchdown:Infinity,tension:.7}
  let frame=0
  function step(fight={}){
    root.position.addScaledVector(action.velocity,1/60)
    animate(frame/60,1/60,Math.hypot(action.velocity.x,action.velocity.z),frame===0,action,fight)
    frame++
    action.age+=1/60
  }
  return {root,model,hands,action,step}
}

test('Eddie tail articulates all five joints and keeps segment lengths through turns and combat',async()=>{
  const {root,model,step,action}=await rig()
  const tail=Array.from({length:5},(_,i)=>model.getObjectByName('Tail0'+(i+1)))
  const previous=tail.map(b=>b.quaternion.clone()),motion=tail.map(()=>0)
  for(let n=0;n<220;n++){
    root.rotation.y=n<120?0:Math.PI*.8
    if(n===120)action.velocity.set(4,0,-6)
    step(n>=160&&n<180?{move:STYLES.claws.moves.L,phase:(n-160)/20}:{})
    tail.forEach((b,i)=>{
      if(n>0&&n<120)motion[i]+=previous[i].angleTo(b.quaternion)
      previous[i].copy(b.quaternion)
      const point=b.getWorldPosition(new Vector3())
      assert.ok(point.y>.1)
      if(i)assert.ok(Math.abs(point.distanceTo(tail[i-1].getWorldPosition(new Vector3()))-.01*b.position.length())<1e-5)
    })
  }
  assert.ok(motion.every(x=>x>.1))
})

test('Eddie changes from a planted stance to a high rope grip and back',async()=>{
  const {root,hands,action,step}=await rig()
  step()
  const low=hands[0].y
  action.mode='swing'
  action.age=0
  action.hand=1
  action.velocity.z=16
  action.anchor=new Vector3(3,35,14)
  for(let i=0;i<40;i++)step()
  assert.ok(hands[0].y>low+.42)
  action.mode='land'
  action.age=0
  action.anchor=null
  action.hand=0
  action.velocity.z=0
  for(let i=0;i<12;i++)step()
  action.mode='ground'
  for(let i=0;i<60;i++)step()
  assert.ok(Math.abs(hands[0].y-low)<.2)
  root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
})
