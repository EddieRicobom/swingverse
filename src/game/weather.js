import {MathUtils} from 'three'

const {clamp,lerp,smoothstep,euclideanModulo}=MathUtils
const cycle=480, weatherCycle=410

function envelope(t,start,arrival,departure,end){
  return smoothstep(t,start,arrival)*(1-smoothstep(t,departure,end))
}

export function weather(ctx){
  const {cityWeather,skySun,sun}=ctx.u
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  let night=0

  function step(time,dt,{sky='auto',events=false,storm=false}={}){
    const hour=euclideanModulo(time,cycle)
    const morning=sky==='cycle'&&hour>=152&&hour<274
    let day=+(sky==='day'), dark=+(sky==='night')
    if(sky==='cycle'){
      dark=envelope(hour,9,74,163,235)
      day=envelope(hour,188,266,376,cycle)
    }

    const minute=euclideanModulo(time,weatherCycle)
    const rain=storm?1:events?Math.max(envelope(minute,41,57,88,111),
      .72*envelope(minute,271,290,322,345)):0
    const fog=storm?.18:events?Math.max(.92*envelope(minute,9,19,35,47),
      .68*envelope(minute,178,201,245,265),rain*.31):0
    ctx.naturalStorm=!storm&&rain>.04

    const blend=dt>0?1-Math.exp(-5*dt):1
    const approach=(current,target)=>Math.abs(current-target)<.0005?target:lerp(current,target,blend)
    const air=cityWeather.value
    air.set(approach(air.x,day),approach(air.y,rain),approach(air.z,fog),calm?.matches?0:1)
    night=approach(night,dark)

    // Move the disk separately from the city’s baked shadow maps. At
    // dawn it is across the sky from its evening bearing.
    const base=sun.value
    const bearing=(morning?1-smoothstep(hour,195,274):0)*Math.PI
    const dx=base.x*Math.cos(bearing)-base.z*Math.sin(bearing)
    const dz=base.z*Math.cos(bearing)+base.x*Math.sin(bearing)
    const height=sky==='auto'?.156:lerp(lerp(.156,-.09,night),1.65,air.x)
    skySun.value.set(dx,clamp(height,-1,2),dz).normalize()
    return night
  }
  return {step}
}
