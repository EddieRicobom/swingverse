import {Vector3} from 'three'
import {portals} from './portals.js'
import {timeline} from './timeline.js'
import {powerFX} from './power-fx.js'
import {pressure} from './pressure.js'

const modes=['flight','rush','phase','gravity','orbit']
const switches=['storm','energy','clone','vision']

export function constellation(ctx,motor,lens,fiber){
  const active=new Set(), gates=portals(ctx), fx=powerFX(ctx), air=pressure(ctx)
  const previous=new Vector3(), action=motor.action
  let track=timeline(ctx.scene,ctx.actor,ctx.low), notice='', ttl=0,trigger='',resuming=false
  function say(text){notice=text;ttl=1.8}
  function toggle(key,on){if(on)active.add(key);else active.delete(key)}
  function cut(rotation=0){
    fiber.reset()
    ctx.cut?.()
    lens.reset({yaw:lens.yaw+rotation,pitch:lens.pitch,zoom:lens.arm})
  }
  function sync(){
    for(const key of modes)toggle(key,action[key])
    toggle('portal',gates.count)
  }
  function reset(){
    active.clear()
    gates.clear()
    track.tape.clear()
    track.display(active)
    fx.reset()
    air.reset()
    trigger=notice=''
    resuming=false
  }
  function change(actor){
    track.dispose()
    track=timeline(ctx.scene,actor,ctx.low)
    active.delete('rewind')
    resuming=false
  }
  function before(input,dt,t){
    trigger=input.power||''
    ttl-=dt
    if(ttl<=0)notice=''
    if(trigger||input.flight||input.rush){
      notice=''
      if(active.has('rewind')){
        active.delete('rewind')
      }else if(trigger==='rewind'){
        if(track.tape.seconds>0){
          active.add('rewind')
          fiber.reset()
          air.reset()
          ctx.cut?.()
        }else say('Sem histórico para rebobinar')
      }
    }
    if(active.has('rewind')){
      const row=track.tape.at(1)
      if(row&&motor.restore(row,row.time)){
          track.rewind(active.has('clone'))
        track.restore(row)
        lens.reset({yaw:row.view,pitch:row.pitch,zoom:lens.arm})
        resuming=true
        return row
      }
      if(row)say('Trajeto bloqueado')
      active.delete('rewind')
    }
    if(resuming){
      resuming=false
      if(active.has('clone'))say('O clone segue seu trajeto anterior')
      cut()
      ctx.actor.update(t,0,motor.runSpeed,true,action)
    }
    if(switches.includes(trigger))toggle(trigger,!active.has(trigger))
    if(trigger==='portal')say(gates.place(motor,lens.yaw))
    previous.copy(motor.position)
    return null
  }
  function after(time,dt){
    if(action.warp)cut()
    else if(trigger==='warp'){say('Não há um destino livre nessa direção');trigger=''}
    else{
      const rotation=gates.travel(previous,motor,time,dt)
      if(rotation!=null){
        trigger='portal'
        cut(rotation)
      }
    }
    if((trigger==='gravity'||trigger==='orbit')&&action.phase)
      say('Desative a intangibilidade primeiro')
    else if(trigger==='gravity'&&action.gravity===true)say('Aproxime-se de uma fachada')
    else if(action.gravity?.isVector3&&notice==='Aproxime-se de uma fachada')notice=''
  }
  function display(dt,rewinding){
    sync()
    track.display(active)
    fx.update(dt,active,trigger,ctx.actor)
    air.update(dt,active,rewinding?null:action.boom,trigger)
  }
  return {active,reset,change,before,after,display,preview:gates.preview,
    get track(){return track},get effects(){return air.objects()},
    record(time){track.record(motor,lens,time)},
    get notice(){return notice},get portals(){return gates.count},
    get seconds(){return track.tape.seconds},get orbit(){return action.orbit}}
}
