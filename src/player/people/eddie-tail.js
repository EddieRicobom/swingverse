import {Vector3,Quaternion,MathUtils} from 'three'

const V=Vector3,Q=Quaternion
const up=new V(0,1,0)
const {clamp,damp}=MathUtils

// Follow the pelvis in world space. Each joint has its own angular response
// and a fixed bone length. The offset in the imported rest pose curls left,
// so measure the individual axes instead of assuming a common local axis.
export function tailMotion(model,root){
  const hips=model.getObjectByName('Hips')
  const restHip=hips.getWorldQuaternion(new Q()).invert()
  const joints=Array.from({length:5},(_,i)=>{
    const bone=model.getObjectByName('Tail0'+(i+1))
    const axis=i<4?bone.children[0].position.clone():bone.position.clone()
    const rest=bone.getWorldQuaternion(new Q())
    if(i===4)axis.applyQuaternion(bone.quaternion.clone().invert())
    const length=i<4?axis.length()*.01:.115
    return {bone,length,rest,axis:axis.normalize().applyQuaternion(rest),dir:new V(),velocity:new V()}
  })
  const parent=new Q(),base=new Q(),rotation=new Q(),inverse=new Q(),frame=new Q()
  const back=new V(),side=new V(),goal=new V(),offset=new V(),point=new V(),incoming=new V()
  // Sample the torso and thighs after the pose blend. These move even when
  // the motor is stationary, for instance during a low kick or a roll.
  const guards=['Spine01','LeftUpLeg','RightUpLeg'].map((name,i)=>({
    bone:model.getObjectByName(name),center:new V(),radius:i ? .19 : .245
  }))
  const lastVelocity=new V(),acceleration=new V(),forward=new V()
  let yaw=0,sway=0,lift=0,phase=0,shock=0,previousMode
  return function update(dt,reset,action,attack){
    const v=action.velocity,mode=action.mode
    const ground=mode==='ground'||mode==='land'
    const speed=Math.hypot(v.x,v.z)
    const run=clamp(speed/10,0,1)
    const turn=root.rotation.y-yaw
    yaw=root.rotation.y
    if(reset){
      sway=lift=shock=phase=0
      lastVelocity.copy(v)
    }
    for(const g of guards){
      g.bone.getWorldPosition(g.center)
      if(g.bone.name.endsWith('UpLeg'))g.center.lerp(g.bone.children[0].getWorldPosition(offset),.46)
    }
    const rate=dt?Math.atan2(Math.sin(turn),Math.cos(turn))/dt:0
    acceleration.subVectors(v,lastVelocity).multiplyScalar(dt?1/dt:0).clampLength(0,55)
    lastVelocity.copy(v)
    if(mode==='land'&&previousMode!=='land')shock=clamp((action.impact||0)/32,0,1)
    previousMode=mode
    shock*=Math.exp(-dt*6)
    phase+=dt*(2.65+run*4.2+(attack?1.7:0))
    hips.getWorldQuaternion(parent)
    frame.copy(parent).multiply(restHip)
    back.set(0,0,-1).applyQuaternion(frame)
    side.set(1,0,0).applyQuaternion(frame)
    forward.set(Math.sin(yaw),0,Math.cos(yaw))
    // Follow air flow and let the tip rise on a drop or heavy landing.
    incoming.copy(v).multiplyScalar(-1).normalize()
    const flow=ground ? .16*run : clamp(v.length()/39,0,.78)
    if(incoming.dot(back)>-.7)back.lerp(incoming,flow).normalize()
    const lateral=clamp(rate*.047-acceleration.dot(side)*.008,-.68,.68)
    sway=damp(sway,lateral,9,dt)
    const pitch=ground?-1.03+.91*run+.005*acceleration.dot(forward):clamp(-v.y*.019,-.35,.48)
    lift=damp(lift,pitch+shock*.75+(attack ? .22 : 0),10,dt)
    joints[0].bone.getWorldPosition(point)
    const floor=root.position.y+.145
    for(const [i,j] of joints.entries()){
      const s=i/4
      const wag=(.34+.36*s)*(1-.54*run)*Math.sin(phase-1.75*s)
        +.12*Math.sin(phase*.43-2*s)
      const curl=(ground?1.68-.96*run:.5)*s*s*s-.26*Math.sin(Math.PI*s)
        +.16*Math.sin(phase*1.65-2*s)
      goal.copy(back).addScaledVector(side,wag+sway*(.55+s))
        .addScaledVector(up,lift+curl).normalize()
      if(i)goal.lerp(joints[i-1].dir,.24).normalize()
      if(reset||!j.dir.lengthSq()){
        j.dir.copy(goal)
        j.velocity.setScalar(0)
      }else{
        const frequency=29-14*s
        j.velocity.addScaledVector(offset.subVectors(goal,j.dir),frequency*frequency*dt)
          .multiplyScalar(1/(1+1.45*frequency*dt))
        j.dir.addScaledVector(j.velocity,dt).normalize()
        j.velocity.addScaledVector(j.dir,-j.dir.dot(j.velocity))
        // During a flip keep adjacent segments on a continuous curve.
        const lead=i?joints[i-1].dir:back
        const limit=i ? .65 : .98
        const angle=j.dir.angleTo(lead)
        if(angle>limit){
          rotation.setFromUnitVectors(lead,j.dir)
          rotation.slerp(inverse.identity(),1-limit/angle)
          j.dir.copy(lead).applyQuaternion(rotation)
          j.velocity.multiplyScalar(.45)
        }
      }
      if(i){
        for(const g of guards){
          offset.copy(point).addScaledVector(j.dir,j.length).sub(g.center)
          const distance=offset.length()
          if(distance<g.radius&&distance>.0001){
            j.dir.addScaledVector(offset,(g.radius-distance)/(distance*j.length)).normalize()
            j.velocity.multiplyScalar(.7)
          }
        }
      }
      if(ground&&point.y+j.dir.y*j.length<floor){
        const y=clamp((floor-point.y)/j.length,-1,.96)
        j.dir.setY(0).normalize().multiplyScalar(Math.sqrt(1-y*y)).setY(y)
        j.velocity.y=Math.max(0,j.velocity.y)
      }
      point.addScaledVector(j.dir,j.length)
      base.copy(frame).multiply(j.rest)
      rotation.setFromUnitVectors(offset.copy(j.axis).applyQuaternion(frame),j.dir)
      base.premultiply(rotation)
      j.bone.quaternion.copy(inverse.copy(parent).invert()).multiply(base).normalize()
      parent.copy(base)
    }
  }
}
