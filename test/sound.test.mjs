// One Sound switch: the effects and the music on and off together, kept in
// one setting, and a browser that muted either of the two old switches
// starts muted.
import test from 'node:test'
import assert from 'node:assert/strict'

function storage(entries={}) {
  const map = new Map(Object.entries(entries))
  return {getItem:k=>map.has(k)?map.get(k):null, setItem:(k,v)=>map.set(k,String(v)), removeItem:k=>map.delete(k), map}
}

async function sound(entries,options) {
  const before = {localStorage:globalThis.localStorage, document:globalThis.document}
  const store = storage(entries)
  globalThis.localStorage = store
  globalThis.document = {hidden:false, addEventListener(){}}
  try {
    const {createSound} = await import('../src/sound.js')
    return {sound:createSound(options), store, restore:()=>Object.assign(globalThis,before)}
  } catch (e) { Object.assign(globalThis,before); throw e }
}

test('compact audio decodes one track at a time at half the 48 kHz rate',async t=>{
  const {sound:s,restore}=await sound({}, {compact:true})
  t.after(restore)
  const rates=[]
  let active=0,peak=0
  class Context {
    sampleRate=48000
    resume(){return Promise.resolve()}
    suspend(){return Promise.resolve()}
    async decodeAudioData(){
      rates.push(this.sampleRate)
      peak=Math.max(peak,++active)
      await Promise.resolve()
      active--
      return {duration:0}
    }
  }
  for(const [key,value] of Object.entries({
    AudioContext:Context,
    OfflineAudioContext:class extends Context{
      constructor(channels,length,rate){super();this.sampleRate=rate}
    },
    fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})
  })){
    const prior=globalThis[key]
    t.after(()=>{globalThis[key]=prior})
    globalThis[key]=value
  }
  s.start()
  s.start()
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(rates,[24000,24000])
  assert.equal(peak,1)
})

test('sound starts on, and one switch turns it off and on, kept in one setting',async()=>{
  const {sound:s, store, restore} = await sound()
  try {
    assert.equal(s.on,true)
    s.toggle()
    assert.equal(s.on,false)
    assert.deepEqual([...store.map],[['swing-sound','off']])
    s.toggle()
    assert.equal(s.on,true)
    assert.equal(store.map.size,0)
  } finally { restore() }
})

test('a browser that muted the sound or the music starts muted',async()=>{
  for (const entries of [{'swing-sound':'off'},{'swing-music':'off'},{'swing-sound':'off','swing-music':'off'}]) {
    const {sound:s, store, restore} = await sound(entries)
    try {
      assert.equal(s.on,false,JSON.stringify(entries))
      // Turned on again, the old music setting goes with it.
      s.toggle()
      assert.equal(s.on,true)
      assert.equal(store.map.size,0)
    } finally { restore() }
  }
})
