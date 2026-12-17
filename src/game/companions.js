import {Group, Mesh, SphereGeometry, CapsuleGeometry, TorusGeometry, MeshStandardMaterial, Vector3} from 'three'

// Independent, local manifestations keep companion powers out of player state.
const powers = ['flight','rush','warp','gravity','rewind','phase','orbit','portal','clone','storm','energy','vision']
const hues = [186,35,279,221,162,195,18,312,50,233,10,143]
export function companions(scene, motor) {
  const group = new Group()
  group.name = 'Power companions'
  scene.add(group)
  const sphere = new SphereGeometry(.23,8,6)
  const capsule = new CapsuleGeometry(.23,.65,3,8)
  const ring = new TorusGeometry(.9,.035,4,24)
  const trail = [], delta = new Vector3(), target = new Vector3(), from = new Vector3(), to = new Vector3(), avoid = new Vector3()
  let sample = 0, heading = 0
  const actors = powers.map((power,i)=>{
    const root = new Group(), body = new Group()
    const material = new MeshStandardMaterial({color:`hsl(${hues[i]},65%,58%)`,roughness:.75, transparent:true})
    const glow = new MeshStandardMaterial({color:material.color,emissive:material.color,emissiveIntensity:2,transparent:true,opacity:.65})
    const torso = new Mesh(capsule,material)
    torso.position.y=1.05
    const head = new Mesh(sphere,material)
    head.position.y=1.85
    body.add(torso,head)
    const limbs = []
    for(let j=0;j<4;j++){
      const pivot=new Group(), limb=new Mesh(capsule,material)
      pivot.position.set((j%2?1:-1)*(j<2?.38:.17),j<2?1.5:.7,0)
      limb.scale.set(.43,.65,.43)
      limb.position.y=-.32
      pivot.add(limb);body.add(pivot);limbs.push(pivot)
    }
    const aura = new Mesh(ring,glow)
    aura.position.y=1
    const echo=body.clone(true)
    echo.visible=false
    root.add(body,aura,echo)
    group.add(root)
    root.userData.power=power
    root.userData.color=`hsl(${hues[i]},95%,70%)`
    return {root,body,limbs,aura,echo,material,glow,power,velocity:new Vector3(),phase:i*1.71,history:[],wasActive:false}
  })
  function reset(){
    trail.length=0;sample=0;heading=motor.yaw||0
    for(const a of actors){a.root.visible=false;a.velocity.set(0,0,0);a.history.length=0;a.wasActive=false}
  }
  function step(t,dt){
    if(!(dt>0))return
    const v=motor.velocity
    if(v && Math.hypot(v.x,v.z)>3){
      const turn=Math.atan2(v.x,v.z)-heading
      heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*2))
    }
    if(trail.length && trail.at(-1).distanceToSquared(motor.position)>120**2){
      trail.length=0
      sample=0
    }
    sample-=dt
    if(sample<=0){
      sample=.15
      if(!trail.length||trail.at(-1).distanceToSquared(motor.position)>4)trail.push(motor.position.clone())
      if(trail.length>600)trail.shift()
    }
    for(let i=0;i<actors.length;i++){
      const a=actors[i], p=a.root.position
      // Follow actual travelled distance, so stopping never collapses the group.
      let distance=0, index=trail.length-1
      const lag=44+Math.floor(i/2)*8
      while(index>0&&distance<lag){distance+=trail[index].distanceTo(trail[index-1]);index--}
      target.copy(trail[Math.max(0,index)])
      // Spread out behind the starting heading before there is a recorded route.
      if(distance<lag){
        const angle=heading+(Math.floor(i/2)-2.5)*.39
        target.x-=Math.sin(angle)*(lag-distance)
        target.z-=Math.cos(angle)*(lag-distance)
      }
      const partner=actors[i^1]
      const social=Math.sin(t*.19+Math.floor(i/2)*1.71)>.65 &&
        partner.root.visible && partner.root.position.distanceTo(p)<12
      const side=i%2?1:-1
      target.x+=side*(social?1.5:4)+Math.sin(t*.24+a.phase)*2
      target.z+=Math.cos(t*.21+a.phase)*2
      const flying=['flight','energy','orbit','storm'].includes(a.power)
      if(a.power==='flight'||a.power==='energy'){
        const angle=heading+(i===0?-.18:.18)
        target.copy(motor.position)
        target.x+=Math.sin(angle)*48
        target.z+=Math.cos(angle)*48
        target.y-=Math.min(32,Math.max(0,motor.position.y*.2))
      }
      if(flying)target.y+=4+(a.power==='orbit'?12*Math.max(0,Math.sin(t*.6+a.phase)):Math.sin(t+a.phase))
      const active=Math.sin(t*.55+a.phase)>.65
      // Keep a personal space even when the player doubles back through the group.
      avoid.subVectors(target,motor.position)
      if(avoid.length()<40){
        if(avoid.lengthSq()<.01)avoid.set(side,0,-1)
        target.copy(motor.position).add(avoid.normalize().multiplyScalar(40))
      }
      // Regroup after a warp or getting stuck well outside the formation.
      if(!a.root.visible||p.distanceTo(motor.position)>160){
        p.copy(target)
        a.velocity.set(0,0,0)
        a.history.length=0
        a.root.visible=true
      }
      delta.subVectors(target,p)
      const gap=delta.length()
      const speed=Math.min(420,gap*(a.power==='rush'&&active?5:2.2))
      delta.normalize().multiplyScalar(gap<1?0:speed)
      for(const other of actors){
        if(other===a||!other.root.visible)continue
        avoid.subVectors(p,other.root.position)
        const separation=avoid.length()
        if(separation>0&&separation<3)delta.addScaledVector(avoid,(3-separation)*3/separation)
      }
      a.velocity.lerp(delta,1-Math.exp(-dt*6))
      to.copy(p).addScaledVector(a.velocity,dt)
      from.copy(p);from.y+=1
      to.y+=1
      const span=from.distanceTo(to)
      const clear=a.power==='phase'||motor.cast(from,to,.4,false)>=span
      if(clear){p.copy(to);p.y-=1}
      else {
        // Try both sides of an obstacle before waiting for a clear route.
        const dx=a.velocity.x*dt,dz=a.velocity.z*dt
        for(const sign of [side,-side]){
          to.set(from.x+dz*sign,from.y,from.z-dx*sign)
          if(motor.cast(from,to,.4,false)>=from.distanceTo(to)){
            p.x=to.x;p.z=to.z
            break
          }
        }
        if(a.power==='gravity')p.y+=dt*3
        a.velocity.multiplyScalar(.3)
      }
      if(active&&!a.wasActive&&['warp','portal'].includes(a.power)&&gap>8){
        from.copy(p);from.y+=1
        to.copy(target);to.y+=1
        if(motor.cast(from,to,.4,false)>=from.distanceTo(to))p.copy(target)
      }
      if(a.power==='rewind'){
        if(active&&a.history.length)p.copy(a.history.pop())
        else if(!active){a.history.push(p.clone());if(a.history.length>120)a.history.shift()}
      }
      a.wasActive=active
      // Settle onto roofs and streets without sinking through the ground.
      if(!flying){
        from.copy(p);from.y+=2
        to.copy(from);to.y-=8
        const floor=motor.cast(from,to,.2,false)
        if(floor<8)p.y+=(from.y-floor-p.y)*(1-Math.exp(-dt*9))
      }
      if(a.velocity.lengthSq()>.1)a.body.rotation.y=Math.atan2(a.velocity.x,a.velocity.z)
      if(social){
        const friend=partner.root.position
        a.body.rotation.y=Math.atan2(friend.x-p.x,friend.z-p.z)
      }
      a.limbs.forEach((limb,j)=>{limb.rotation.x=Math.sin(t*(gap>3?8:3)+a.phase+(j%2)*Math.PI)*Math.min(.65,gap*.07)})
      if(social)a.limbs[0].rotation.z=-1+Math.sin(t*3)*.25
      else a.limbs[0].rotation.z=0
      a.aura.visible=active
      a.aura.rotation.set(a.power==='portal'?0:Math.PI/2,t*.7,0)
      a.aura.scale.setScalar(a.power==='vision'?1+(t%3)*2:1)
      a.material.opacity=a.power==='phase'&&active?.3:1
      a.material.emissive.copy(a.material.color)
      a.material.emissiveIntensity=a.power==='energy'?1.5:.65
      a.echo.visible=active&&['clone','rewind','warp'].includes(a.power)
      a.echo.position.set(side*2,0,-2)
      a.echo.rotation.y=a.body.rotation.y
      a.body.rotation.z=a.power==='gravity'&&active?.6:0
      if(a.power==='storm')a.glow.opacity=Math.sin(t*23)>.8?1:.15
    }
  }
  return {step,reset,members:group.children}
}
