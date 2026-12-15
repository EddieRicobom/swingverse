const storageKey='swing-world-v1'
export const defaultKeys=['KeyG','KeyX','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0']
export const skies={cycle:'Ciclo',day:'Dia',sunset:'Poente',night:'Noite'}
export const favoriteKeys=['KeyB','KeyN','KeyM']
export const persistent=['flight','rush','phase','gravity','clone','storm','energy','vision']
export const assignable=code=>/^(Key[GXKOUY]|Digit[0-9]|Numpad[0-9])$/.test(code)
const validSet=list=>Array.isArray(list)&&list.every(id=>persistent.includes(id))&&
  !(list.includes('gravity')&&(list.includes('flight')||list.includes('phase')))

// Never save destinations, momentary commands or the contents of the rewind buffer.
export function preferences(){
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
  const prefs={
    sky:Object.hasOwn(skies,saved.sky)?saved.sky:'cycle',
    scale:[70,85,100].includes(saved.scale)?saved.scale:100,
    events:saved.events!==false, free:!!saved.free, cinema:saved.cinema!==false,
    keys:Array.isArray(saved.keys)&&saved.keys.length===12&&saved.keys.every(assignable)
      &&new Set(saved.keys).size===12?saved.keys:[...defaultKeys],
    favorites:favoriteKeys.map((_,i)=>validSet(saved.favorites?.[i])?[...new Set(saved.favorites[i])]:null)
  }
  return {prefs,save(){
    try{localStorage.setItem(storageKey,JSON.stringify(prefs));return true}catch{return false}
  }}
}

export function rebind(keys,i,code){
  if(!assignable(code))return false
  const other=keys.indexOf(code)
  if(other>=0)keys[other]=keys[i]
  keys[i]=code
  return true
}

// Switch off incompatible motion first. Each command goes through normal gameplay
// so collision checks still govern the exit from a wall and stopping a rewind.
export function commands(active,target){
  const changes=[]
  if(active.has('rewind'))changes.push('rewind')
  if(active.has('orbit'))changes.push('flight')
  const current=new Set(active)
  if(active.has('orbit'))current.add('flight')
  for(const key of ['gravity','phase','energy','flight','rush','storm','clone','vision']){
    const next=target.includes(key)
    if(key==='energy'&&next&&!current.has(key))current.add('flight')
    if(current.has(key)!==next)changes.push(key)
  }
  return changes
}
