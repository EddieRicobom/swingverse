import {Group, Bone, SkinnedMesh, Skeleton, ShaderMaterial, Color, Vector3} from 'three'

// A single history for both rewind and delayed doubles. Keep local joint
// transforms, including the authored holds between key poses, at simulation rate.
export function history(size=601){
  const frames=new Array(size)
  let end=0,count=0
  function at(delay=0){return delay<count?frames[(end+size-1-delay)%size]:null}
  return {
    at,
    push(make){
      const row=frames[end]??=make()
      end=(end+1)%size
      count=Math.min(size,count+1)
      return row
    },
    back(){
      if(count<2)return null
      end=(end+size-1)%size
      count--
      return at()
    },
    clear(){end=count=0},
    get seconds(){return Math.max(0,count-1)/60}
  }
}

function pose(nodes,data,read){
  for(let i=0,k=0;i<nodes.length;i++,k+=7){
    const n=nodes[i]
    if(read){
      n.position.fromArray(data,k)
      n.quaternion.fromArray(data,k+3)
    }else{
      n.position.toArray(data,k)
      n.quaternion.toArray(data,k+3)
    }
  }
}

// Share geometry only. Each double has its own skeleton and pose clock.
function double(scene,source,nodes,color){
  const mirror=new Map()
  const copies=nodes.map(n=>{
    const copy=n.isBone?new Bone():new Group()
    copy.scale.copy(n.scale)
    mirror.set(n,copy)
    return copy
  })
  for(const n of nodes)mirror.get(n.parent)?.add(mirror.get(n))
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tint:{value:new Color(color)},fade:{value:1}},
    vertexShader:`
      #include <skinning_pars_vertex>
      varying float rim;
      varying float height;
      void main(){
        vec3 transformed=position, objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 eye=modelViewMatrix*vec4(transformed,1.);
        rim=1.-abs(dot(normalize(normalMatrix*objectNormal),normalize(-eye.xyz)));
        height=position.y;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float fade;
      varying float rim;
      varying float height;
      void main(){
        float edge=smoothstep(.32,.92,rim);
        float band=smoothstep(.6,.95,sin(height*119.-gl_FragCoord.x*.09));
        gl_FragColor=vec4(tint*(.6+edge*1.5+band*.5)+edge*edge*.28,fade*(.26+.45*edge+.14*band));
      }`
  })
  const mesh=new SkinnedMesh(source.geometry,material)
  const rig=source.skeleton
  mesh.bind(new Skeleton(rig.bones.map(b=>mirror.get(b)),rig.boneInverses),source.bindMatrix)
  mesh.renderOrder=8
  mesh.frustumCulled=false
  mirror.get(source.parent).add(mesh)
  const root=copies[0]
  const offset=new Vector3()
  root.name='Echo'
  scene.add(root)
  return {
    show(row,amount,now,wing){
      root.visible=!!row&&amount>.025
      if(!root.visible)return
      pose(copies,row.pose,true)
      // A chase camera overtakes a delayed runner in a few ticks. Keep the
      // recorded pose and turn, bringing long trails into a loose formation.
      if(wing!=null){
        offset.subVectors(row.position,now.position).clampLength(0,.85)
        root.position.sub(row.position).add(now.position).add(offset)
        root.position.x+=Math.cos(now.view)*wing
        root.position.z-=Math.sin(now.view)*wing
        if(wing===0)root.position.y+=1.35
      }
      material.uniforms.fade.value=amount
    },
    dispose(){scene.remove(root);mesh.skeleton.dispose();material.dispose()}
  }
}

export function timeline(scene,actor,low){
  const source=actor.root.getObjectByProperty('isSkinnedMesh',true)
  const tree=new Set([actor.root])
  for(const joint of [...source.skeleton.bones,source]){
    for(let n=joint.parent;n&&!tree.has(n);n=n.parent)tree.add(n)
    if(joint!==source)tree.add(joint)
  }
  const nodes=[...tree], tape=history(), echoes=[]
  const branch=[]
  let reversing=false
  function rewind(clone){
    if(!reversing)branch.length=0
    reversing=true
    // The circular buffer reuses the abandoned slots as soon as play
    // resumes. Keep only joint transforms for the alternate path.
    if(clone&&tape.at(1))branch.push({pose:tape.at().pose.slice()})
    return tape.back()
  }
  function frame(){
    return {pose:new Float32Array(nodes.length*7),position:new Vector3(),velocity:new Vector3(),
      anchor:new Vector3(),eye:new Vector3(),feet:[new Vector3(),new Vector3()],wrists:[new Vector3(),new Vector3()]}
  }
  function record(motor,lens,time){
    const row=tape.push(frame),a=motor.action
    pose(nodes,row.pose,false)
    row.position.copy(motor.position)
    row.velocity.copy(motor.velocity)
    row.eye.copy(actor.eyes)
    for(let i=0;i<2;i++){
      row.feet[i].copy(actor.feet[i])
      row.wrists[i].copy(actor.wrists[i])
    }
    row.hand=a.anchor?a.hand:0
    if(a.anchor)row.anchor.copy(a.anchor)
    row.yaw=motor.yaw
    row.view=lens.yaw
    row.pitch=lens.pitch
    row.time=time
    row.flight=!!a.flight
    row.energy=!!a.activePowers?.has('energy')
    row.rush=!!a.rush
    row.orbit=a.orbit
    row.phase=!!a.phase
    row.gravity=!!a.gravity
  }
  function restore(row){
    pose(nodes,row.pose,true)
    actor.root.updateMatrixWorld(true)
    actor.eyes.copy(row.eye)
    for(let i=0;i<2;i++){
      actor.feet[i].copy(row.feet[i])
      actor.wrists[i].copy(row.wrists[i])
    }
  }
  function display(active){
    const rewind=active.has('rewind'), enabled=rewind||active.has('clone')
    if(!active.has('clone'))branch.length=0
    if(!rewind)reversing=false
    const colors=[0x60faff,0xf15cdc,0xffad55]
    if(enabled&&!echoes.length){
      for(const col of colors.slice(0,low?2:3))echoes.push(double(scene,source,nodes,col))
    }
    for(let i=0;i<echoes.length;i++){
      if(!rewind&&i===0&&branch.length){
        const fade=Math.min(1,branch.length/15)
        echoes[i].show(branch.pop(),fade,null,null)
        continue
      }
      const row=enabled?tape.at((i+1)*(rewind?5:23)):null
      const now=tape.at()
      const far=row?row.position.distanceToSquared(now.position):0
      const wing=rewind?null:i===0?1.28:i===1?-1.28:0
      echoes[i].show(row,(rewind?Math.min(1,far*5):1)*(1-i*.17),now,wing)
    }
  }
  return {tape,record,restore,rewind,display,dispose(){for(const e of echoes)e.dispose()}}
}
