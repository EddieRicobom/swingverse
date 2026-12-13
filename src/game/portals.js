import {Vector3,Group,PlaneGeometry,Mesh,ShaderMaterial,Color,DoubleSide,WebGLRenderTarget,PerspectiveCamera} from 'three'
const Y=new Vector3(0,1,0)
const vertexShader=`
  varying vec2 local;
  varying vec4 clip;
  void main(){
    local=uv*2.-1.;
    clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_Position=clip;
  }`
const fragmentShader=`
  varying vec2 local;
  varying vec4 clip;
  uniform sampler2D beyond;
  uniform float clock, linked;
  uniform vec3 ink;
  void main(){
    float a=atan(local.y,local.x), t=clock;
    float r=length(local), w=sin(9.*a-4.*t+sin(4.*a+t)*3.)*.009+sin(a*22.+t*5.)*.004;
    float d=r-.76+w, edge=abs(d);
    if(r>1.)discard;
    vec2 uv=clip.xy/clip.w*.5+.5;
    vec2 ripple=vec2(-local.y,local.x)*(.015*cos(a*4.-t*2.)+.02)*pow(min(r/.76,1.),5.);
    vec3 other=texture2D(beyond,uv+ripple).rgb;
    float coil=sin(7.*a-3.*t-10.*log(max(.04,r)));
    vec3 well=vec3(.035,.016,.095)+ink*(.06+.15*r+.12*coil)*r;
    float cuts=smoothstep(.34,.47,fract(a*6.3662-t*.68));
    float strokes=(1.-smoothstep(.001,.013,abs(d-.06-.014*sin(6.*a+t))))*cuts;
    float corona=exp(-23.*edge)+strokes*.93+.55*exp(-80.*abs(d-.135))*max(0.,cos(3.*a-t*3.));
    vec3 c=mix(well,other,linked)*(1.-smoothstep(-.07,.01,d));
    c+=ink*(corona*1.7+exp(-10.*edge)*.39)+vec3(1.8,1.48,1.26)*exp(-110.*edge);
    gl_FragColor=vec4(c,max(1.-smoothstep(.0,.02,d),min(1.,5.*corona)));
  }`

// Swept crossing catches a gate even when a single rush tick skips its plane.
export function crosses(a,b,gate){
  const start=gate.normal.dot(a)-gate.plane, end=gate.normal.dot(b)-gate.plane
  if(start*end>0||Math.abs(start-end)<1e-6)return false
  const u=start/(start-end)
  const x=a.x+(b.x-a.x)*u-gate.base.x, z=a.z+(b.z-a.z)*u-gate.base.z
  const y=a.y+(b.y-a.y)*u-gate.base.y
  return (x*x+z*z)/1.96+y*y/3.24<1
}

export function portals(ctx){
  const {scene,camera,renderer}=ctx
  const group=new Group(),view=new PerspectiveCamera()
  group.name='Rifts'
  const gates=[],target=new Vector3(),direction=new Vector3(),velocity=new Vector3()
  let clock=0,lock=0,frame=0
  function clear(){
    for(const gate of gates){
      group.remove(gate.mesh)
      gate.mesh.geometry.dispose()
      gate.mesh.material.dispose()
      gate.rt.dispose()
    }
    gates.length=0
    scene.remove(group)
    lock=clock=0
  }
  function place(motor,yaw){
    if(gates.length===2){clear();return 'Portais fechados'}
    const normal=new Vector3(Math.sin(yaw),0,Math.cos(yaw))
    const start=motor.position.clone()
    start.y+=1
    target.copy(start).addScaledVector(normal,-3.8)
    const reach=Math.min(3.8,motor.cast(start,target,.58,false)-.55)
    if(reach<1.1)return 'Mire em um espaço livre'
    const base=motor.position.clone().addScaledVector(normal,-reach)
    if(gates.length&&base.distanceTo(gates[0].base)<5)return 'Afaste-se do primeiro portal'
    const rt=new WebGLRenderTarget(ctx.low?320:640,ctx.low?240:400)
    const uniforms={beyond:{value:rt.texture},clock:{value:0},linked:{value:0},
      ink:{value:new Color(gates.length?0xff5b32:0x36ebff)}}
    const mesh=new Mesh(new PlaneGeometry(3.8,4.85),new ShaderMaterial({
      uniforms,vertexShader,fragmentShader,side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
    }))
    mesh.rotation.y=yaw
    mesh.position.copy(base)
    mesh.position.y+=1.57
    mesh.renderOrder=6
    group.add(mesh)
    if(!gates.length)scene.add(group)
    gates.push({normal,plane:normal.dot(base),base,yaw,rt,mesh,uniforms})
    return gates.length===1?'Entrada criada · escolha a saída':'Portais conectados'
  }
  function travel(from,motor,time,dt){
    clock+=dt
    lock-=dt
    for(const gate of gates)gate.uniforms.clock.value=clock
    if(gates.length<2||lock>0)return null
    for(const gate of gates){
      if(!crosses(from,motor.position,gate))continue
      const dest=gates[1-gates.indexOf(gate)]
      const rotation=dest.yaw-gate.yaw+Math.PI
      velocity.copy(motor.velocity).applyAxisAngle(Y,rotation)
      target.copy(motor.position).sub(gate.base).applyAxisAngle(Y,rotation).add(dest.base)
      const side=velocity.dot(dest.normal)>=0?1:-1
      target.addScaledVector(dest.normal,side*.74)
      lock=.32
      if(motor.teleport(target,{velocity,yaw:motor.yaw+rotation,time}))return rotation
    }
    return null
  }
  // Transform the eye across each plane. Hide the pair during the offscreen
  // render to avoid recursive views and texture feedback.
  function preview(){
    if(gates.length<2)return
    const previous=renderer.getRenderTarget()
    camera.getWorldDirection(direction)
    group.visible=false
    try{
      frame++
      for(let i=0;i<2;i++){
        const a=gates[i],b=gates[1-i]
        target.subVectors(a.mesh.position,camera.position)
        if(target.dot(direction)<-2.5||target.lengthSq()>120*120)continue
        if(a.uniforms.linked.value&&target.lengthSq()>400&&(frame+i)%4)continue
        const turn=b.yaw-a.yaw+Math.PI
        view.position.copy(camera.position).sub(a.mesh.position).applyAxisAngle(Y,turn).add(b.mesh.position)
        view.quaternion.copy(camera.quaternion)
        view.rotateOnWorldAxis(Y,turn)
        view.aspect=camera.aspect
        view.fov=camera.fov
        view.far=camera.far
        view.near=Math.max(.1,Math.abs(target.dot(a.normal))*.73)
        view.updateProjectionMatrix()
        renderer.setRenderTarget(a.rt)
        renderer.clear()
        renderer.render(scene,view)
        a.uniforms.linked.value=1
      }
    }finally{
      renderer.setRenderTarget(previous)
      group.visible=true
    }
  }
  return {place,travel,preview,clear,get count(){return gates.length}}
}
