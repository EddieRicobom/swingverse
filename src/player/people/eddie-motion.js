import {Bone,Group,Matrix4,Quaternion,Vector3,Vector4,QuaternionKeyframeTrack,VectorKeyframeTrack,MathUtils} from 'three'
import {movement} from '../movement.js'
import {director} from '../phases.js'
import {tailMotion} from './eddie-tail.js'

const V=Vector3,Q=Quaternion
const sides=['Left','Right']

// The movement solver works in metres with a 45° A pose. Rebuild that
// reference frame using Eddie's own segment lengths and joint axes. Keep
// the skinned hierarchy intact so the original combat clips still fit.
function walkingRig(model,root){
  const bones=[],bind=[],links=[],byName={}
  const pivot=new Group()
  root.add(pivot)
  model.updateWorldMatrix(true,true)
  function add(name,parent,source,aim,child){
    const b=new Bone()
    b.name=name
    const src=source&&model.getObjectByName(source)
    const p=new V(),q=new Q()
    if(src){
      src.getWorldPosition(p)
      src.getWorldQuaternion(q)
      if(parent!=='root'){
        const delta=p.clone().sub(src.parent.getWorldPosition(new V()))
        p.copy(byName[parent].p).add(delta.applyQuaternion(byName[parent].adjust))
      }else p.set(0,p.y,0)
    }else if(parent)p.copy(byName[parent].p)
    const adjust=new Q()
    if(aim){
      const dir=model.getObjectByName(child).getWorldPosition(new V()).sub(src.getWorldPosition(new V()))
      adjust.setFromUnitVectors(dir.normalize(),aim.normalize())
      q.premultiply(adjust)
    }
    byName[name]={b,p,adjust}
    const container=parent?byName[parent].b:pivot
    container.add(b)
    bones.push(b)
    bind.push(new Matrix4().compose(p,q,new V(1,1,1)))
    if(src)links.push({b,src,previous:new Q()})
  }
  add('root')
  add('hip','root','Hips')
  add('spine_01','hip','Spine02')
  add('spine_02','spine_01','Spine01')
  add('spine_03','spine_02','Spine')
  add('neck','spine_03','neck')
  add('head','neck','Head')
  for(const [i,s] of sides.entries()){
    const k=i?'_r':'_l',side=i?-1:1
    add('shoulder'+k,'spine_03',s+'Shoulder')
    add('upperarm'+k,'shoulder'+k,s+'Arm',new V(side,-1,0),s+'ForeArm')
    add('lowerarm'+k,'upperarm'+k,s+'ForeArm',new V(side,-1,.55),s+'Hand')
    add('hand'+k,'lowerarm'+k,s+'Hand')
    add('upperleg'+k,'hip',s+'UpLeg',new V(side*.06,-1,.04),s+'Leg')
    add('lowerleg'+k,'upperleg'+k,s+'Leg',new V(0,-1,-.04),s+'Foot')
    add('foot'+k,'lowerleg'+k,s+'Foot')
    add('ball'+k,'foot'+k,s+'ToeBase')
    // The source mesh has solid paws. Only the solver needs digit joints.
    for(const digit of ['thumb','index','middle','ring','pinky']){
      let parent='hand'+k
      for(let n=1;n<=3;n++){
        const name=digit+'_0'+n+k
        add(name,parent)
        parent=name
      }
    }
  }
  return {bones,bind,links,hip:byName.hip.b}
}

// Sample moves on their hit clock, including interrupted combinations.
// Blending from the last displayed pose avoids a flash of the bind pose.
function sampler(model,clips){
  const cache=new Map()
  return (name,phase)=>{
    const clip=clips[name]
    if(!cache.has(name))cache.set(name,clip.tracks.map(track=>{
      const bone=model.getObjectByName(track.b),rotation=track.p==='q'
      const Track=rotation?QuaternionKeyframeTrack:VectorKeyframeTrack
      return {target:rotation?bone.quaternion:bone.position,
        curve:new Track(track.b,track.t,track.v).createInterpolant()}
    }))
    for(const {target,curve} of cache.get(name))target.fromArray(curve.evaluate(phase*clip.d))
  }
}

export function eddieMotion(root,model,clips,feet,wrists,eyes){
  const table=walkingRig(model,root),hips=model.getObjectByName('Hips')
  const hands=sides.map(s=>model.getObjectByName(s+'Hand'))
  const paws=sides.map(s=>model.getObjectByName(s+'Foot'))
  const head=model.getObjectByName('Head')
  const uniforms={look:{value:new Vector4()},motion:{value:new Vector4()},time:{value:0}}
  const solve=movement({table,root,uniforms,feet,eyes})
  const direct=director(),sample=sampler(model,clips),tail=tailMotion(model,root)
  const previous=new V(),stance=clips.Combat_Stance.d
  let last,elapsed=0,span=0,heading=0,lastPhase=0
  return function update(t,dt,speed,reset,action,fight){
    const ground=action.mode==='ground'||action.mode==='land'
    const move=fight.move,guard=fight.active&&ground&&speed<.6&&!move
    const key=move?.anim??(guard?'Combat_Stance':null)
    const phase=move?fight.phase:(t%stance)/stance
    const target=root.rotation.y
    const turn=Math.atan2(Math.sin(target-heading),Math.cos(target-heading))
    heading=reset?target:heading+MathUtils.clamp(turn,-dt*23,dt*23)
    root.rotation.y=heading
    solve(t,dt,speed,reset,direct(action,dt,reset))
    if(reset){span=0;elapsed=0}
    else if(key!==last||(move&&phase<lastPhase)){
      for(const link of table.links)link.previous.copy(link.src.quaternion)
      previous.copy(hips.position)
      elapsed=0
      span=move?Math.min(.105,(move.hits?.[0]?.t??.2)*.72):.155
    }
    last=key
    lastPhase=phase
    if(key){
      sample(key,phase)
      hips.position.z-=13.18
      feet.contact=0
    }else{
      for(const {src,b} of table.links)src.quaternion.copy(b.quaternion)
      // Eddie's digitigrade ankles sit higher than the solver's shoes.
      hips.position.copy(table.hip.position).multiplyScalar(100)
      hips.position.y+=7
    }
    if(elapsed<span){
      elapsed+=dt
      const keep=1-MathUtils.smoothstep(elapsed,0,span)
      for(const link of table.links)link.src.quaternion.slerp(link.previous,keep)
      hips.position.lerp(previous,keep)
    }
    tail(dt,reset,action,!!move)
    model.updateWorldMatrix(true,true)
    for(let i=0;i<2;i++){
      wrists[i].setFromMatrixPosition(hands[i].matrixWorld)
      if(key){
        feet[i].setFromMatrixPosition(paws[i].matrixWorld)
        feet[i].y-=.17
      }
    }
    eyes.setFromMatrixPosition(head.matrixWorld)
  }
}
