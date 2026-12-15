import {BufferGeometry,Line,LineBasicMaterial,MathUtils,Vector3} from 'three'
import './studio.css'

// Read the same ten-second pose tape as rewind, without advancing or restoring
// physics. Only the drawn skeleton and the camera visit the old positions.
export function studio(ctx,game,sync){
  const {camera,scene,canvas,u}=ctx
  const sheet=document.createElement('dialog')
  sheet.className='photo-studio'
  sheet.setAttribute('aria-label','Fotografia e replay')
  sheet.innerHTML=`
    <div class="studio-screen" aria-label="Arraste para girar a câmera"></div>
    <div class="studio-bar">
      <div><b>Foto e replay</b><span>Arraste para girar</span><button data-exit>Voltar</button></div>
      <div><button data-play>Reproduzir</button><input aria-label="Posição no replay" type="range" min="0" step="1"><time></time></div>
      <div><button data-rate>0,5×</button><button data-auto>Órbita</button>
        <button aria-label="Afastar" data-far>−</button><button aria-label="Aproximar" data-near>+</button>
        <button data-photo>Salvar PNG</button></div>
    </div>`
  // Append lazily so the pause dialog remains the primary game menu.
  const get=q=>sheet.querySelector(q)
  const stage=get('.studio-screen'), range=get('input'), play=get('[data-play]'), auto=get('[data-auto]')
  const eye=new Vector3(),focus=new Vector3(),axis=new Vector3()
  const line=new Line(new BufferGeometry().setFromPoints([eye,focus]),new LineBasicMaterial({color:0xfff6e5}))
  line.frustumCulled=false
  let anchor,track,hidden,previous,request,rotation,pitch,radius,cursor,frames,drag,live
  let speed=.5,rolling=false,orbit=false
  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  const seconds=n=>(n/60).toFixed(1).replace('.',',')+' s'
  function draw(){
    const delay=frames-Math.round(cursor)
    const row=track.tape.at(delay)
    if(!row)return
    range.value=String(Math.round(cursor))
    get('time').textContent=delay?'−'+seconds(delay):'Agora'
    track.restore(row)
    const past=delay>0
    for(const [mesh,visible] of hidden)mesh.visible=visible&&!past
    line.visible=past&&!!row.hand
    if(line.visible){
      const attr=line.geometry.attributes.position,wrist=row.wrists[row.hand<0?1:0]
      attr.setXYZ(0,wrist.x,wrist.y,wrist.z)
      attr.setXYZ(1,row.anchor.x,row.anchor.y,row.anchor.z)
      attr.needsUpdate=true
    }
    focus.copy(game.actor.root.position).y+=1.08
    const yaw=row.view+rotation
    axis.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    eye.copy(focus).addScaledVector(axis,radius)
    const reach=game.motor.cast(focus,eye,.18,true)
    camera.position.copy(focus).addScaledVector(axis,Math.max(.38,Math.min(radius,reach-.1)))
    camera.lookAt(focus)
    camera.fov=47
    camera.updateProjectionMatrix()
    u.focus.value=camera.position.distanceTo(focus)
    if(past)u.powerSubject.value.set(+row.phase,+row.energy,0,0)
    else u.powerSubject.value.copy(live.power)
    ctx.playerTime=game.t-delay/60
    ctx.render(row.time,0,row.position,game.actor)
  }
  function run(on){
    rolling=on
    play.textContent=on?'Pausar':'Reproduzir'
    cancelAnimationFrame(request)
    if(on){
      previous=performance.now()
      request=requestAnimationFrame(tick)
    }
  }
  function tick(now){
    const dt=MathUtils.clamp((now-previous)/1000,0,.1)
    previous=now
    cursor=Math.min(frames,cursor+dt*speed*60)
    if(orbit)rotation+=dt*.38
    draw()
    if(cursor>=frames)run(false)
    else request=requestAnimationFrame(tick)
  }
  function show(){
    if(sheet.open)return
    if(!sheet.isConnected)document.body.append(sheet)
    track=game.powers.track
    frames=cursor=Math.round(track.tape.seconds*60)
    range.max=frames
    range.disabled=play.disabled=!frames
    rotation=0
    pitch=MathUtils.clamp(game.lens.pitch,-1,1)
    radius=MathUtils.clamp(game.lens.arm,2,10)
    live={camera:camera.clone(),focus:u.focus.value,power:u.powerSubject.value.clone()}
    hidden=[...game.powers.effects,...scene.children.filter(n=>['Silverpoint','Echo','Rifts'].includes(n.name))]
      .map(n=>[n,n.visible])
    anchor=document.querySelector('.ink-controls dialog[open]')
    anchor?.classList.add('studio-behind')
    game.race.draw(camera,{hide:true})
    scene.add(line)
    sheet.showModal()
    orbit=!calm.matches
    auto.setAttribute('aria-pressed',String(orbit))
    ctx.cut?.()
    draw()
  }
  function close(){
    if(!sheet.open)return
    run(false)
    sheet.close()
    anchor?.classList.remove('studio-behind')
    track.restore(track.tape.at())
    for(const [mesh,visible] of hidden)mesh.visible=visible
    scene.remove(line)
    camera.position.copy(live.camera.position)
    camera.quaternion.copy(live.camera.quaternion)
    camera.fov=live.camera.fov
    camera.updateProjectionMatrix()
    u.focus.value=live.focus
    u.powerSubject.value.copy(live.power)
    ctx.playerTime=game.t
    ctx.cut?.()
    sync()
  }
  function zoom(delta){radius=MathUtils.clamp(radius+delta,1.25,24);draw()}
  stage.onpointerdown=e=>{
    drag=e
    stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove=e=>{
    if(e.pointerId!==drag?.pointerId)return
    rotation-=(e.clientX-drag.clientX)*.009
    pitch=MathUtils.clamp(pitch+(e.clientY-drag.clientY)*.007,-1.43,1.43)
    drag=e
    draw()
  }
  stage.onlostpointercapture=()=>{drag=null}
  stage.onwheel=e=>{e.preventDefault();zoom(e.deltaY*.012)}
  range.oninput=()=>{run(false);cursor=+range.value;draw()}
  get('[data-exit]').onclick=close
  get('[data-near]').onclick=()=>zoom(-1)
  get('[data-far]').onclick=()=>zoom(1)
  get('[data-rate]').onclick=e=>{
    speed=speed===.5?1:speed===1?.25:.5
    e.target.textContent=String(speed).replace('.',',')+'×'
  }
  auto.onclick=()=>{orbit=!orbit;auto.setAttribute('aria-pressed',String(orbit))}
  play.onclick=()=>{if(cursor>=frames)cursor=0;run(!rolling)}
  get('[data-photo]').onclick=()=>{
    run(false)
    draw()
    canvas.toBlob(blob=>{
      if(!blob){get('time').textContent='Erro ao salvar';return}
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob)
      a.download='swingverse-'+Date.now()+'.png'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    })
  }
  sheet.oncancel=e=>{e.preventDefault();close()}
  sheet.onkeydown=e=>{
    e.stopPropagation()
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault()
      if(!e.repeat)close()
    }
  }
  function adjust(x,y,z){
    rotation-=x*.038
    pitch=MathUtils.clamp(pitch+y*.025,-1.43,1.43)
    zoom(z*.12)
  }
  function seek(delta){
    run(false)
    cursor=MathUtils.clamp(cursor+delta,0,frames)
    draw()
  }
  return {show,close,draw,adjust,seek,toggle:()=>play.click(),save:()=>get('[data-photo]').click(),
    get open(){return sheet.open}}
}
