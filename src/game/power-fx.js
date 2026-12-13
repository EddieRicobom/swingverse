import {BufferAttribute,BufferGeometry,DynamicDrawUsage,MathUtils,Points,ShaderMaterial,Vector3} from 'three'

const {smoothstep}=MathUtils

// Pedestrians remain visible behind the architecture, using their real positions.
function signatures(ctx){
  const capacity=84,geometry=new BufferGeometry()
  const position=new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage)
  const presence=new BufferAttribute(new Float32Array(capacity),1).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('presence',presence)
  const material=ctx.beam(new ShaderMaterial({
    name:'Life signatures',
    uniforms:ctx.u,
    vertexShader:/* glsl */`
      attribute float presence;
      uniform vec4 powerWeather;
      varying float intensity;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        intensity=powerWeather.z*presence;
        gl_PointSize=clamp(520./max(1.,-p.z),6.,34.);
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:/* glsl */`
      uniform vec4 powerFrame;
      varying float intensity;
      void main(){
        vec2 uv=2.*gl_PointCoord-1.;
        float y=uv.y+.08*cos(powerFrame.z*4.);
        float core=length(vec2(uv.x*3.,y*.90));
        float head=length(vec2(uv.x,uv.y+.38)*vec2(2.1,3.8));
        float glow=exp(-3.*core)*.52+exp(-3.6*head)*.82;
        float pulse=.44+.56*smoothstep(.05,.98,cos(powerFrame.z*8.+gl_FragCoord.x*.045));
        float band=1.-smoothstep(.08,.23,abs(uv.y+.30*cos(powerFrame.z*7.)));
        float shape=(1.-smoothstep(.16,.65,core))*.44+(1.-smoothstep(.09,.65,head))*.63;
        vec3 mint=vec3(.26,1.12,.91), pearl=vec3(.91,1.27,1.07);
        float halo=(1.-smoothstep(.18,.97,length(uv)))*.13*pulse;
        vec3 light=(mint*(glow+halo)+pearl*shape*(.79+.47*band))*intensity;
        gl_FragColor=vec4(light,clamp((shape+glow+halo)*intensity,0.,1.));
      }
    `
  }))
  material.depthTest=false
  const mesh=new Points(geometry,material)
  mesh.name='Cosmic pedestrian signatures'
  mesh.frustumCulled=false
  mesh.renderOrder=18
  mesh.visible=false
  geometry.setDrawRange(0,0)
  ctx.scene.add(mesh)
  return function draw(list){
    const enabled=ctx.u.powerWeather.value.z>.006
    const length=enabled?Math.min(list.length,capacity):0
    mesh.visible=length>0
    if(!length)return
    for(let i=0;i<length;i++){
      const a=list[i]
      position.setXYZ(i,a.x,a.y+.9*(a.scale??1),a.z)
      presence.setX(i,Math.min(1,(a.coverage??1)*1.4))
    }
    geometry.setDrawRange(0,length)
    position.needsUpdate=presence.needsUpdate=true
  }
}

const approach=(value,target,dt,speed)=>value+(target-value)*(1-Math.exp(-speed*dt))
const transitions=new Set(['warp','portal'])
export function powerFX(ctx){
  const {u,camera}=ctx
  const subject=u.powerSubject.value,weather=u.powerWeather.value
  const frame=u.powerFrame.value,lens=u.powerLens.value
  const center=new Vector3(),projected=new Vector3()
  let clock=0,strike=-3,thunderAt=1.7,age=1,transition=0,boom=0,fast=false
  ctx.powerPedestrians=signatures(ctx)
  // Camera projection is current even when several game ticks are simulated
  // before the next display frame. Hold the centre in world space.
  ctx.tick(()=>{
    if(!transition||age>=1)return
    projected.copy(center).project(camera)
    const seen=Math.abs(projected.x)<1.7&&Math.abs(projected.y)<1.7&&Math.abs(projected.z)<1
    lens.x=seen?.5+.5*projected.x:.5
    lens.y=seen?.5+.5*projected.y:.5
  })
  function update(dt,active,trigger,actor){
    clock+=dt
    const {velocity,flight,rush}=ctx.action??{}
    const speed=velocity?.length()??0
    const mach=flight||rush||active.has('orbit')?smoothstep(speed,46,145):0
    const crossed=mach>(fast?.44:.62)
    if(crossed&&!fast)boom=1
    if(!crossed&&fast&&!mach)boom=Math.max(boom,.66)
    fast=crossed
    boom=Math.max(0,boom-dt*2.25)
    subject.set(
      approach(subject.x,+active.has('phase'),dt,12),
      approach(subject.y,+active.has('energy'),dt,8),
      approach(subject.z,mach,dt,9),
      approach(subject.w,+active.has('rewind'),dt,14)
    )
    const wet=active.has('storm')
    const firstStorm=wet&&trigger==='storm'
    if((firstStorm||wet&&clock>=thunderAt)&&clock-strike>1){
      strike=clock
      thunderAt=clock+4.3+3.9*(.5+.5*Math.cos(clock*1.71))
    }
    const bolt=clock-strike
    const flash=wet?Math.exp(-bolt*14)*.58+.44*Math.exp(-Math.abs(bolt-.135)*31):0
    weather.set(
      approach(weather.x,+wet,dt,wet?1.7:2.4),
      Math.min(1,flash),
      approach(weather.z,+active.has('vision'),dt,7.5),
      approach(weather.w,+active.has('orbit'),dt,3.8)
    )
    frame.set(subject.w,approach(frame.y,+active.has('gravity'),dt,7.5),clock,boom)
    if(transitions.has(trigger)){
      age=0
      transition=trigger==='portal'?-1:1
      if(actor)center.copy(actor.root.position).y+=.8
    }
    age=Math.min(1,age+dt*1.95)
    lens.z=age
    lens.w=age<1?transition:0
  }
  function reset(){
    clock=0
    strike=-3
    thunderAt=1.7
    age=1
    transition=boom=0
    fast=false
    subject.setScalar(0)
    weather.setScalar(0)
    frame.setScalar(0)
    lens.set(.5,.5,1,0)
    ctx.powerPedestrians([])
  }
  return {update,reset}
}
