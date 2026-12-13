import {Vector3, MathUtils} from 'three'

const palette=[
  [[1.6,.94,.29],[1.5,.24,.22],[.73,.14,1.1]],
  [[.95,1.5,1.4],[.27,.9,1.5],[.43,.3,1.15]]
]
const core=[1.8,1.65,1.33], ink=[.12,.06,.29]
const count=17
const vector=()=>new Vector3()

// Sweep tapered, split brush strokes through the last few poses. Old points
// stay in world space, so the turns are the path actually flown.
export function wakes(nib){
  const paths=Array.from({length:4},()=>Array.from({length:count},vector))
  const p=vector(),side=vector(),up=vector(),forward=vector()
  let slot=0,frames=0,energy=0
  function reset(){slot=frames=energy=0}
  function draw(t,dt,motor,player){
    const {rush,flight,velocity}=motor.action
    const speed=velocity.length()
    const target=rush||flight?MathUtils.smoothstep(speed,4,flight?29:47):0
    energy+=(target-energy)*(1-Math.exp(-dt*(target>energy?19:12)))
    if(energy<.015){reset();return}
    forward.copy(velocity).normalize()
    side.set(Math.cos(motor.yaw),0,-Math.sin(motor.yaw))
    up.crossVectors(forward,side).normalize()
    slot=(slot+1)%count
    frames=Math.min(count,frames+1)
    const colors=palette[+!rush]
    for(let i=0;i<4;i++){
      const path=paths[i],sign=i%2?-1:1,foot=i>=2
      const origin=foot?player.feet[i-2]:player.wrists[i]
      path[slot].copy(origin)
      if(foot)path[slot].y+=.11
      if(frames<3)continue
      const length=Math.min(frames,foot?11:count)
      for(let strand=0;strand<3;strand++){
        nib.begin()
        for(let j=0;j<length;j++){
          const u=j/(length-1),twist=6*u-7*t+i*2.7
          const width=Math.pow(Math.sin(Math.PI*u),.56)*(1.24-u)*energy*(foot?.63:1)
          const flare=energy*u*(flight?.69:.45)
          const split=strand===2?1.65:1
          p.copy(path[(slot+count-j)%count])
            .addScaledVector(side,sign*(flare*(.9+.28*Math.cos(twist))*split+.016*strand))
            .addScaledVector(up,flare*(Math.sin(twist)*.45+(foot?.83:.13))*split)
          if(rush&&strand===2){
            // A second, angular thread peels off the smooth core. Hold its
            // bends across several ticks, with a different phase per limb.
            const phase=Math.floor(t*12)+i*4.13
            const spark=energy*Math.sin(u*Math.PI)*(foot?.14:.29)
            p.addScaledVector(up,spark*Math.sin(j*8.3+phase))
              .addScaledVector(side,spark*Math.cos(j*5.1+phase))
          }
          const pigment=strand===1?core:strand===2&&rush?colors[0]:strand===2&&u>.7?ink:colors[u<.25?0:u<.63?1:2]
          const w=strand===0?.054:strand===1?.014:.011
          nib.point(p,w*width,pigment,(1-u*u)*energy*(strand===1?.98:.83),width*(strand===0?1.25:.64),-1)
        }
        nib.end()
      }
    }
  }
  return {draw,reset}
}
