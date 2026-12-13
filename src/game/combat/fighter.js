import {SPECIAL,STYLES} from './moves.js'

const dodge={name:'Esquiva',anim:'Roll_Dodge',from:0,to:1,dur:.46,cancel:.3,hits:[],seq:'d',lunge:3.3}
export function fighter(){
  const f={style:'claws'}
  function reset(){
    Object.assign(f,{move:null,age:0,chain:'',idle:0,queue:[],combo:0,streak:0,hp:100,fury:0,immune:0})
  }
  reset()
  function begin(move){
    f.move=move
    f.age=0
    f.chain=move.cont??move.seq
    f.idle=0
  }
  function command(key,air,back){
    if(key==='d'){
      if(f.move!==dodge)begin(dodge)
      f.queue.length=0
      return
    }
    if(f.move&&f.age<f.move.cancel){
      if(f.queue.length<3)f.queue.push(key)
      return
    }
    if(STYLES[key]){
      if(f.style===key)return
      f.style=key
      f.chain=''
      if(f.streak>2.4)begin(STYLES[key].moves.S)
      return
    }
    if(key==='F'){
      if(f.fury>=100){f.fury=0;begin(SPECIAL)}
      return
    }
    if(key!=='L'&&key!=='H')return
    const moves=STYLES[f.style].moves
    const chain=f.chain
    const seq=air?(key==='H'?'aH':chain+'L'):back&&key==='H'?'B':f.idle>.09&&moves[chain+'.'+key]?chain+'.'+key:chain+key
    begin(moves[seq] && !!moves[seq].air===air?moves[seq]:moves[(air?'a':'')+key])
  }
  function step(dt,key,air,back,onHit){
    f.immune-=dt
    f.streak-=dt
    if(f.streak<=0)f.combo=0
    if(key)command(key,air,back)
    if(f.queue.length&&(!f.move||f.age>=f.move.cancel))command(f.queue.shift(),air,back)
    if(!f.move){
      f.idle+=dt
      if(f.idle>.45)f.chain=''
      return
    }
    const m=f.move,prev=f.age
    f.age+=dt
    if(m.plunge&&air)f.age=Math.min(f.age,m.plungeAt??.12)
    for(const hit of m.hits)if(prev<hit.t&&f.age>=hit.t)onHit(hit,m)
    if(f.age>=m.dur)f.move=null
  }
  function hurt(damage){
    if(f.immune>0||f.move===dodge||f.move===SPECIAL)return false
    f.hp=Math.max(0,f.hp-damage)
    f.immune=.75
    f.combo=f.streak=0
    return true
  }
  return Object.assign(f,{step,reset,hurt})
}
