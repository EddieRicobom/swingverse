import {BufferGeometry, BufferAttribute, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial} from 'three'

// Sample the actual flight path. Each pair of crests spreads sideways and
// falls back into the river, independently of subsequent changes of heading.
export function skim(ctx){
  const count=ctx.low?16:32, samples=Array.from({length:count},()=>({life:0}))
  const geometry=new BufferGeometry(),indices=[]
  const xyz=new BufferAttribute(new Float32Array(count*6*3),3).setUsage(DynamicDrawUsage)
  const strength=new BufferAttribute(new Float32Array(count*6),1).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position',xyz)
  geometry.setAttribute('strength',strength)
  for(let i=0;i<count-1;i++)for(const j of [0,1,3,4]){
    const k=i*6+j
    indices.push(k,k+6,k+1,k+1,k+6,k+7)
  }
  geometry.setIndex(indices)
  const wake=new Mesh(geometry,ctx.beam(new ShaderMaterial({
    side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute float strength;
      varying float foam;
      void main(){
        foam=strength;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float foam;
      void main(){gl_FragColor=vec4(vec3(.53,.81,1.1)*foam,foam);}`
  })))
  wake.name='River spray'
  wake.visible=false
  wake.frustumCulled=false
  ctx.scene.add(wake)
  let head=0,remaining=0,next=0,used=0
  function reset(){wake.visible=false;used=remaining=next=0}
  function step(dt,p,a){
    const v=a.velocity, speed=Math.hypot(v.x,v.z)
    const height=a.water==null?Infinity:p.y-a.water
    const power=height<7&&height>=0&&speed>12&&a.mode!=='swim'?
      Math.min(1,(speed-12)/44)*(1-height/7):0
    next-=dt
    if(next<=0){
      next=1/30
      if(power||remaining){
        const old=samples[head]
        if(!remaining||Math.hypot(p.x-old.x,p.z-old.z)>20)used=0
        used=Math.min(count,used+1)
        head=(head+1)%count
        const s=samples[head]
        s.x=p.x;s.z=p.z;s.y=a.water??old.y
        s.nx=v.z/(speed||1);s.nz=-v.x/(speed||1)
        s.life=power
        remaining=power?count:Math.max(0,remaining-1)
      }
    }
    wake.visible=remaining>0
    if(!remaining)return
    let k=0
    geometry.setDrawRange(0,Math.max(0,used-1)*24)
    for(let i=0;i<used;i++){
      const s=samples[(head+count-i)%count],u=i/count
      const amp=s.life
      for(const sign of [-1,1])for(const edge of [-1,0,1]){
        const lateral=sign*(.45+u*6+edge*(.34+u))
        const crest=(1-Math.abs(edge))*amp*Math.sin(Math.PI*u)*(.86+.19*Math.sin(s.x*2+s.z))
        xyz.setXYZ(k,(s.x??p.x)+lateral*(s.nx||0),(s.y??-22.2)+.09+crest*1.8,(s.z??p.z)+lateral*(s.nz||0))
        strength.setX(k++,crest*(1-u)*1.9)
      }
    }
    xyz.needsUpdate=strength.needsUpdate=true
  }
  return {step,reset,wake}
}
