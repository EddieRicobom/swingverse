import {Vector3,Mesh,PlaneGeometry,ShaderMaterial,DoubleSide,BufferGeometry,BufferAttribute,LineSegments,LineBasicMaterial,DynamicDrawUsage,AdditiveBlending} from 'three'
import {MACH} from './motion/powers.js'
import {skim} from './skim.js'

const face=new Vector3(0,0,1), vertical=new Vector3(0,1,0)

// A thin sheet of condensation curls backwards along the velocity vector.
// The detached fronts expand at the point of braking or impact.
export function pressure(ctx){
  const sheet=new PlaneGeometry(2,2,32,32)
  const axis=new Vector3(),p=new Vector3(),last=new Vector3(),normal=new Vector3()
  const waves=[]
  const spray=skim(ctx), sonic=ctx.u.sonicWave?.value
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  let landed=false
  let clock=0,next=0
  function wave(){
    const fade={value:0},depth={value:0},spin={value:0}
    const mesh=new Mesh(sheet,ctx.beam(new ShaderMaterial({
      side:DoubleSide,forceSinglePass:true,uniforms:{fade,depth,spin},
      vertexShader:`
        varying vec2 point;
        uniform float depth;
        void main(){
          point=position.xy;
          vec3 pos=vec3(point,-length(point)*depth);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`
        varying vec2 point;
        uniform float spin,fade,depth;
        void main(){
          float a=atan(point.y,point.x);
          float r=length(point)+.013*sin(8.*a+spin)+.009*cos(a*19.-spin);
          float wind=.5+.5*sin(a*37.+sin(7.*a+spin)*5.);
          float line=exp(-abs(r-.78)*110.)+wind*exp(-abs(r-.87)*95.);
          float mist=exp(-abs(r-.77)*14.)*(.36+.21*wind);
          mist+=depth*.17*smoothstep(.18,.68,r)*(1.-smoothstep(.68,.8,r));
          vec3 color=mix(vec3(.27,.59,.85),vec3(.95,.98,1.),wind);
          gl_FragColor=vec4((line*vec3(.88,1.05,1.25)+mist*color)*fade,fade*mist);
        }`
    })))
    mesh.visible=false
    mesh.frustumCulled=false
    mesh.renderOrder=9
    ctx.scene.add(mesh)
    return {mesh,fade,depth,spin,age:1}
  }
  // Branching filaments are anchored to animated joints at both ends.
  const vertices=new BufferAttribute(new Float32Array(4*12*6),3).setUsage(DynamicDrawUsage)
  const geometry=new BufferGeometry().setAttribute('position',vertices)
  const arcs=new LineSegments(geometry,new LineBasicMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending}))
  arcs.visible=false
  arcs.frustumCulled=false
  arcs.renderOrder=10
  ctx.scene.add(arcs)
  function update(dt,active,event,trigger){
    clock+=dt
    const {actor,action}=ctx,v=action.velocity,speed=v.length()
    const reverse=active.has('rewind')
    if(reverse)spray.reset()
    else spray.step(dt,actor.root.position,action)
    if(sonic){
      if(event==='mach'&&!calm?.matches)sonic.set(...actor.root.position.toArray(),0)
      else if(sonic.w>=0)sonic.w=reverse||sonic.w>.6?-1:sonic.w+dt
    }
    if(!landed&&action.mode==='land'&&action.impact>19&&!event&&!reverse)event='landing'
    landed=action.mode==='land'
    const cone=action.flight&&speed>MACH*.94&&!reverse
    if(cone||event||trigger==='orbit'||trigger==='warp'){
      if(!waves.length)for(let i=0;i<4;i++)waves.push(wave())
    }
    if(waves.length){
      const w=waves[0]
      w.mesh.visible=cone
      if(cone){
        w.mesh.position.copy(actor.root.position).y+=1
        w.mesh.quaternion.setFromUnitVectors(face,axis.copy(v).normalize())
        w.mesh.scale.setScalar(2.2+.08*Math.sin(clock*46))
        w.fade.value=Math.min(.72,(speed/MACH-.94)*6)
        w.depth.value=1.8
        w.spin.value=clock*13
      }
      if(event||trigger==='orbit'||trigger==='warp'){
        const ring=waves[1+next++%3]
        ring.age=0
        ring.mesh.position.copy(actor.root.position)
        const ground=event==='impact'||event==='landing'||event==='brake'||trigger==='orbit'
        ring.mesh.position.y+=ground?.14:1
        normal.copy(ground||speed<.1?vertical:v).normalize()
        ring.mesh.quaternion.setFromUnitVectors(face,normal)
        ring.radius=event==='landing'?Math.min(18,action.impact*.21):event==='impact'?31:trigger==='warp'?6:15
        ring.amount=event==='landing'?Math.min(.82,action.impact/85):1
      }
      for(let i=1;i<waves.length;i++){
        const ring=waves[i],u=ring.age+=dt*1.65
        ring.mesh.visible=u<1
        if(u>=1)continue
        ring.mesh.scale.setScalar(.45+ring.radius*(2*u-u*u))
        ring.fade.value=(1-u)**2*ring.amount*(calm?.matches?.42:1)
        ring.spin.value=clock*6
      }
    }
    const plasma=active.has('energy')
    arcs.visible=plasma||active.has('rush')&&speed>11
    if(!arcs.visible)return
    arcs.material.color.setHex(plasma?0xffbe59:0x9ceaff)
    arcs.material.opacity=.74+.23*Math.sin(clock*74)
    const seed=Math.floor(clock*26)
    for(let i=0,k=0;i<4;i++){
      const end=i<2?actor.wrists[i]:actor.feet[i-2]
      last.copy(actor.eyes)
      for(let j=1;j<=12;j++){
        const u=j/12,a=seed*8.13+i*2.43+j*10.3
        const r=Math.sin(u*Math.PI)*(.08+.08*Math.sin(a*31))
        p.lerpVectors(actor.eyes,end,u)
        p.x+=r*Math.sin(a)
        p.z+=r*Math.cos(a)
        vertices.setXYZ(k++,last.x,last.y,last.z)
        vertices.setXYZ(k++,p.x,p.y,p.z)
        last.copy(p)
      }
    }
    vertices.needsUpdate=true
  }
  function reset(){
    for(const w of waves){w.age=1;w.mesh.visible=false}
    arcs.visible=false
    spray.reset()
    if(sonic)sonic.w=-1
    landed=false
    clock=0
  }
  return {update,reset,objects:()=>[spray.wake,arcs,...waves.map(w=>w.mesh)]}
}
