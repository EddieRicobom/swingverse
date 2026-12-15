import { MathUtils, Vector3 } from 'three'
import { rideable } from './bank.js'

export const STRATOSPHERE = 950
export const MACH = 343
const STREET = -19.2, WALL_REACH = 12, WALL_GAP = .39
const {clamp,smoothstep} = MathUtils

export function powerMotion({geo,feet,p,v,action,inside,wind,air,land,waterAt,teleport,face}){
  const from = new Vector3(), to = new Vector3(), direction = new Vector3(), goal = new Vector3()
  const normal = new Vector3(), tangent = new Vector3(), drive = new Vector3()
  const safe = new Vector3(), contact = new Vector3(), nearby = []
  let wall = null, attachDelay = 0, embedded = false, hasSafe = false, apexTime = 0

  function clear(x,y,z){
    goal.set(x,y,z)
    return Number.isFinite(x+y+z) && y <= STRATOSPHERE &&
      y >= (waterAt?.(x,z) ? -22.2 : STREET)-.001 &&
      inside(goal) && feet.clear(x,y,z)
  }

  // Aim from the character's chest, then test the full capsule at the
  // destination. A sloped sight line can hit the street as well as a roof.
  function aim(yaw,pitch,range=140){
    if(!clear(p.x,p.y,p.z))return null
    from.copy(p).y += 1.15
    const cos = Math.cos(pitch)
    direction.set(-Math.sin(yaw)*cos,-Math.sin(pitch),-Math.cos(yaw)*cos)
    if(direction.y<-.001){
      const street = (STREET-from.y)/direction.y
      if(street<range && !waterAt?.(from.x+direction.x*street,from.z+direction.z*street))
        range = street
    }
    to.copy(from).addScaledVector(direction,range)
    const limit = geo.cast(from,to,.25,false)
    let reach = limit < range ? limit-.8 : range
    for(; reach>=1.5; reach-=.75){
      to.copy(from).addScaledVector(direction,reach)
      const floor = feet.below(to.x,to.y,to.z,2)
      to.y = Math.max(to.y-.88,floor?.y ?? (waterAt?.(to.x,to.z) ? -21 : STREET))
      to.y = Math.min(STRATOSPHERE-.1,to.y)
      if(clear(to.x,to.y,to.z))return to.clone()
    }
    return null
  }

  function endGravity(){
    wall = null
    attachDelay = 0
    action.gravity = false
    action.runWall = null
  }

  function reset(){
    endGravity()
    action.warp = null
    action.boom = null
    action.phase = false
    action.orbit = false
    embedded = hasSafe = false
    apexTime = 0
  }

  function relocate(){
    wall = null
    if(action.gravity)action.gravity = true
    apexTime = 0
    embedded = !feet.clear(p.x,p.y,p.z)
    if(!embedded){
      safe.copy(p)
      hasSafe = true
    }
  }

  function togglePhase(){
    if(!action.phase){
      if(clear(p.x,p.y,p.z)){
        safe.copy(p)
        hasSafe = true
      }
      action.phase = true
      action.orbit = false
      endGravity()
      if(!action.flight)air()
      return
    }
    if(!clear(p.x,p.y,p.z)){
      // Back away from the current point toward the last clear position.
      // Prefer the nearer exit when it is still on the same side.
      to.copy(p)
      if(!feet.separate(to) || !clear(to.x,to.y,to.z) || to.distanceTo(p)>3){
        if(!hasSafe || !clear(safe.x,safe.y,safe.z))return
        to.copy(safe)
      }
      if(!teleport(to,{velocity:v}))return
    }
    action.phase = embedded = false
  }

  function phaseMove(dt,input,heading,intent){
    const speed = action.rush ? (action.flight?150:110) : action.flight ? (input.run?78:38) : input.run ? 45 : 24
    drive.copy(intent).multiplyScalar(speed)
    drive.y = (Number(!!input.jump)-Number(!!input.dive))*speed*.7
    drive.clampLength(0,speed)
    v.lerp(drive,1-Math.exp(-dt*9))
    wind(p,v,dt,true,heading,STRATOSPHERE)
    to.copy(p).addScaledVector(v,dt)
    to.y = clamp(to.y,waterAt?.(to.x,to.z) ? -22.2 : STREET,STRATOSPHERE)
    // Let her stay at street level while running through the block. The
    // power also allows climbing or dropping along the path of a sweep.
    if(to.y !== p.y+v.y*dt)v.y = 0
    p.copy(to)
    embedded = !clear(p.x,p.y,p.z)
    if(!embedded){
      safe.copy(p)
      hasSafe = true
    }
    face(heading.x,heading.z,dt)
  }

  function captureWall(heading){
    let best = Infinity
    wall = null
    for(const s of geo.query(p.x-WALL_REACH,p.z-WALL_REACH,p.x+WALL_REACH,p.z+WALL_REACH,
        nearby,p.y+.28,p.y+1.4)){
      if(!rideable(s) || s.r || s.slope || p.y < s.minY || p.y+1.69 > s.maxY)continue
      const hit = geo.overlap(s,p.x,p.z,WALL_REACH)
      if(!hit || hit.depth>WALL_REACH)continue
      const axis = Math.max(Math.abs(hit.nx*s.cos-hit.nz*s.sin),Math.abs(hit.nx*s.sin+hit.nz*s.cos))
      if(axis<.999)continue
      const gap = WALL_REACH-hit.depth
      const cost = gap+2.5*Math.max(0,heading.x*hit.nx+heading.z*hit.nz)
      contact.set(p.x+(WALL_GAP-gap)*hit.nx,p.y,p.z+(WALL_GAP-gap)*hit.nz)
      from.copy(p).y+=.85
      to.copy(contact).y+=.85
      const length=from.distanceTo(to)
      if(cost>=best || !clear(contact.x,contact.y,contact.z) || geo.cast(from,to,.24,false)<length-.01)continue
      best = cost
      wall = s
      normal.set(hit.nx,0,hit.nz)
    }
  }

  function wallMove(dt,input,heading,forward){
    attachDelay = Math.max(0,attachDelay-dt)
    if(!wall && !attachDelay){
      captureWall(heading)
      if(wall)air()
    }
    if(!wall)return false
    if(input.jumpDown){
      v.addScaledVector(normal,27).y += 12
      wall = null
      attachDelay = .4
      action.gravity = true
      action.runWall = null
      return true
    }
    const hit = geo.overlap(wall,p.x,p.z,WALL_REACH)
    if(!hit || hit.nx*normal.x+hit.nz*normal.z<.99){
      wall = null
      action.gravity = true
      action.runWall = null
      return false
    }
    const gap = WALL_REACH-hit.depth
    tangent.set(normal.z,0,-normal.x)
    if(tangent.x*(-forward.z)+tangent.z*forward.x<0)tangent.negate()
    drive.copy(tangent).multiplyScalar(input.x||0).y=(input.y||0)-(input.dive?1:0)
    drive.clampLength(0,1).multiplyScalar(action.rush ? 46 : input.run ? 24 : 14)
    if(gap>.8)drive.multiplyScalar(.15)
    v.lerp(drive,1-Math.exp(-dt*12))
    v.addScaledVector(normal,clamp((WALL_GAP-gap)*17,-63,8)-v.dot(normal))
    const {support,impact} = feet.move(p,v,dt,false,null,false)
    const keeping = geo.overlap(wall,p.x,p.z,.65)
    if((support && drive.y<0) || p.y+1.69>wall.maxY || p.y<wall.minY || (gap<.65 && !keeping)){
      wall = null
      action.gravity = true
      action.runWall = null
      attachDelay = .24
      if(support)land(support,impact)
      return true
    }
    const grounded = !!keeping && keeping.nx*normal.x+keeping.nz*normal.z>.98
    action.gravity = grounded ? normal : true
    action.runWall = grounded ? normal : null
    face(v.x-v.dot(normal)*normal.x,v.z-v.dot(normal)*normal.z,dt)
    return true
  }

  function orbitMove(dt,input,heading,intent){
    if(action.orbit === 'rise'){
      v.y = Math.min(230,v.y+dt*105,Math.max(0,(STRATOSPHERE-p.y)*2.7))
      if(p.y>STRATOSPHERE-2){
        action.orbit = 'apex'
        apexTime = 0
      }
    } else if(action.orbit === 'apex'){
      v.y *= Math.exp(-dt*8)
      apexTime += dt
      if(apexTime>1.8)beginDive()
    } else {
      v.y = Math.max(-390,v.y-dt*138)
      action.dive = true
    }
    const speed = action.rush ? 105 : input.run ? 68 : 38
    v.x += (intent.x*speed-v.x)*(1-Math.exp(-dt*2.8))
    v.z += (intent.z*speed-v.z)*(1-Math.exp(-dt*2.8))
    wind(p,v,dt,true,heading,STRATOSPHERE)
    const count = Math.max(1,Math.ceil(v.length()*dt/.56))
    for(let i=0;i<count;i++){
      const {support,impact,head} = feet.move(p,v,dt/count,false,heading)
      if(support){
        if(action.orbit === 'dive')action.boom = 'impact'
        action.orbit = false
        land(support,impact)
        break
      }
      if(head && action.orbit === 'rise'){
        action.orbit = 'apex'
        apexTime = 0
        break
      }
      if(waterAt?.(p.x,p.z) && p.y <= -22.2){
        p.y = -22.2
        action.orbit = false
        action.boom = 'impact'
        break
      }
    }
    face(heading.x,heading.z,dt)
  }

  function beginDive(){
    action.orbit = 'dive'
    action.boom = 'dive'
    v.y = Math.min(-27,v.y)
  }

  function advance(dt,input,yaw,pitch,heading,intent,forward){
    if(input.power === 'warp'){
      const target = aim(yaw,pitch)
      const start = target && p.clone()
      if(target && teleport(target,{velocity:v,yaw:Math.atan2(heading.x,heading.z)}))
        action.warp = {from:start,to:p.clone()}
    } else if(input.power === 'phase')togglePhase()
    else if(input.power === 'gravity'){
      if(action.gravity)endGravity()
      else if(!action.phase && !action.orbit){
        action.flight = false
        action.gravity = true
      }
    } else if(input.power === 'orbit'){
      if(action.orbit === 'dive')action.orbit = false
      else if(action.orbit)beginDive()
      else if(!action.phase){
        const launch=action.gravity?.isVector3
        if(launch)v.addScaledVector(action.gravity,34)
        endGravity()
        action.flight = false
        air()
        action.orbit = 'rise'
        v.y = launch ? 119 : 69
      }
    }
    if(action.phase){
      if(input.grip || input.gripDown)action.flight = false
      else if(input.flight)action.flight = !action.flight
      phaseMove(dt,input,heading,intent)
      return true
    }
    if(action.orbit){
      if(input.flight || input.grip || input.gripDown)action.orbit = false
      else{
        orbitMove(dt,input,heading,intent)
        return true
      }
    }
    if(action.gravity){
      if(input.flight || input.grip || input.gripDown)endGravity()
      else return wallMove(dt,input,heading,forward)
    }
    return false
  }

  function cast(a,b,r,lens,seconds){
    return action.phase && embedded ? a.distanceTo(b) : geo.cast(a,b,r,lens,seconds)
  }

  return {aim,clear,reset,relocate,advance,cast}
}
