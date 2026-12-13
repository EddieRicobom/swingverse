import {Box3,Vector3,MeshBasicMaterial,DoubleSide,NoColorSpace} from 'three'
import {fighter} from './fighter.js'
import {STYLES} from './moves.js'
import './fight.css'

// Route short percussive hits through the same effects bus as race chimes.
function impact(ctx,out,style,heavy){
  const t=ctx.currentTime
  const tone=(start,end,duration,volume,type)=>{
    const osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(start,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    gain.gain.setValueAtTime(volume,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t+duration)
  }
  const deep=heavy||style==='hammer'
  tone(deep?174:235,42,deep?.26:.14,deep?.48:.3,'sine')
  if(style==='katana')tone(1760,1250,.22,.085,'triangle')
  else tone(950,95,.06,.12,'sawtooth')
}

export function encounter(scene,bat){
  const f=fighter(),bats=[],offset=new Vector3()
  const box=new Box3().setFromObject(bat),scale=1.6/box.getSize(new Vector3()).x
  bat.position.sub(box.getCenter(new Vector3()).multiplyScalar(scale))
  bat.scale.multiplyScalar(scale)
  for(let i=0;i<5;i++){
    const body=bat.clone()
    body.traverse(o=>{
      if(!o.isMesh)return
      o.material.map.colorSpace=NoColorSpace
      o.material=new MeshBasicMaterial({map:o.material.map,side:DoubleSide})
    })
    body.visible=false
    scene.add(body)
    bats.push({body,p:body.position,v:new Vector3()})
  }
  const hud=document.createElement('div')
  hud.className='eddie-fight'
  hud.hidden=true
  document.body.append(hud)
  let active=false,wave=0,wait=0,time=0,facing=null,flash=0,message=''
  function reset(){
    active=false
    hud.hidden=true
    for(const b of bats)b.body.visible=false
    f.reset()
    facing=null
    wave=wait=flash=0
    message=''
  }
  function spawn(p,yaw){
    wave++
    const count=Math.min(5,wave+1)
    for(let i=0;i<count;i++){
      const b=bats[i],angle=yaw+(i%2?1:-1)*i*.53,r=i?3+i:1.85
      b.p.set(p.x+r*Math.sin(angle),p.y+1.2,p.z+r*Math.cos(angle))
      b.v.setScalar(0)
      b.body.visible=true
      Object.assign(b,{hp:30+5*(wave-1),stun:0,delay:1+i*.7,wind:0,bleed:0})
    }
    message='Morcegos: '+count
  }
  function step(dt,input,motor,effect){
    const key=input.combat,p=motor.position,mode=motor.action.mode
    if((key==='toggle'&&active)||mode==='swim'||motor.action.anchor||input.grip){
      if(active)reset()
      return
    }
    if(!active){
      if(!key)return
      active=true
      spawn(p,motor.yaw)
    }
    time+=dt
    flash-=dt
    if(f.hp===0){
      if((wait-=dt)<=0)reset()
      return
    }
    const air=mode==='air'||mode==='jump'
    let near=Infinity,target
    for(const b of bats)if(b.body.visible&&b.p.distanceTo(p)<near){
      near=b.p.distanceTo(p)
      target=b
    }
    if(!target){
      if((wait-=dt)<=0)spawn(p,motor.yaw)
    }else wait=1.5
    const before=f.move
    f.step(dt,key,air,input.y<-.5,(h,m)=>{
      let connected=false
      for(const b of bats){
        if(!b.body.visible)continue
        offset.subVectors(b.p,p)
        const r=Math.hypot(offset.x,offset.z)
        const dot=(offset.x*Math.sin(facing)+offset.z*Math.cos(facing))/Math.max(.01,r)
        if(Math.abs(offset.y-1)>2.1||r>Math.max(h.ring||0,h.range)||(!h.ring&&dot<Math.cos(h.arc*Math.PI/360)))continue
        b.hp-=h.dmg
        b.stun=h.stun??.31
        b.wind=0
        b.delay=.8
        b.bleed=f.style==='claws'?1.5:0
        b.v.copy(offset).setY(0).normalize().multiplyScalar(h.knock||1.2)
        b.v.y=h.smash?-10:h.launch||0
        if(m.rise)input.launch=true
        f.combo++
        f.streak=3
        f.fury=Math.min(100,f.fury+7)
        flash=.11
        connected=true
      }
      if(connected)effect?.((ctx,out)=>impact(ctx,out,f.style,h.heavy))
    })
    const m=f.move
    if(!m)facing=null
    else {
      if(before!==m||facing==null){
        facing=target&&near<7?Math.atan2(target.p.x-p.x,target.p.z-p.z):motor.yaw
        if(m.seq==='d')facing+=Math.PI
        message=m.name
      }
      if(m.lunge&&f.age<m.dur*.6&&(m.seq==='d'||near>1.8)){
        input.burst={yaw:facing,speed:m.lunge/(m.dur*.6)}
      }
      if(m.plunge&&air)motor.velocity.y=Math.min(-18,motor.velocity.y)
    }
    for(const [i,b] of bats.entries()){
      if(!b.body.visible)continue
      b.stun-=dt
      if((b.bleed-=dt)>0)b.hp-=dt*3
      if(b.hp<=0){b.body.visible=false;continue}
      b.p.addScaledVector(b.v,dt)
      b.v.multiplyScalar(Math.exp(-5*dt))
      offset.subVectors(p,b.p)
      const r=Math.hypot(offset.x,offset.z)
      b.body.rotation.y=Math.atan2(offset.x,offset.z)
      b.body.rotation.z=.16*Math.sin(time*9+i)
      if(b.stun<=0){
        b.p.y+=(p.y+1.25+.2*Math.sin(time*4+i)-b.p.y)*Math.min(1,dt*4)
        if(b.wind>0){
          b.wind-=dt
          if(b.wind<=0){
            if(r<2.45&&Math.abs(offset.y+1)<1.5&&f.hurt(9)){
              message='−9 PV'
              if(!f.hp){message='Derrotado';wait=2}
            }
            b.delay=1.6
          }
        }else if(r>1.6)b.p.addScaledVector(offset.setY(0).normalize(),Math.min(r-1.6,dt*4))
        else if((b.delay-=dt)<=0)b.wind=.55
      }
      b.body.traverse(o=>{
        if(!o.isMesh)return
        const tint=o.material.color
        if(b.stun>0&&flash>0)tint.setRGB(3,3,3)
        else if(b.wind>0)tint.setRGB(3,.35,.35)
        else tint.setRGB(1.25,1,1.2)
      })
    }
  }
  function draw(hide){
    hud.hidden=hide
    if(hide)return
    const style=STYLES[f.style]
    const status=active?style.name+'   ·   '+f.hp+' PV   ·   Fúria '+f.fury+'%   ·   Onda '+wave+'\n'+message+(f.combo?'   ×'+f.combo:'')+'\n1–3 Estilo   J Leve   K Pesado   L Esquiva   U Lua Cheia   B Sair':'Eddie   /   B Combater'
    if(hud.textContent!==status)hud.textContent=status
    hud.style.borderColor=f.immune>0?'#ff5966':style.css
  }
  return {reset,step,draw,get active(){return active},get facing(){return facing},
    get move(){return f.hp?f.move:{anim:'Dead',from:0,to:1}},
    get phase(){return f.hp?f.age/f.move.dur:1-wait/2},get style(){return f.style}}
}
