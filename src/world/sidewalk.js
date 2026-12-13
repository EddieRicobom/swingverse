import { passing } from './sidewalk/match.js'
import { routes } from './sidewalk/routes.js'
import { company } from './sidewalk/company.js'
import { shade } from './sidewalk/shade.js'

export function sidewalk(ctx){
  const outside=[]
  const people=routes(ctx,passing(ctx),outside)
  const cast=company(ctx)
  const draw=shade(ctx,cast.count)
  // The capture build can count who is drawn each frame (ctx.census).
  ctx.tick((t,dt,camera,player)=>{
    const list=people(t,dt,camera,player)
    if(typeof __CAPTURE__!=='undefined'&&__CAPTURE__)ctx.census?.walkers(list,ctx.low)
    ctx.powerPedestrians?.(list)
    draw(t,list,cast,outside)
  })
}
