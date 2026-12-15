import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright-core'

// Exercise the real control handlers without a GPU or a running city.
const [{output}]=await build({configFile:false,logLevel:'error',define:{__SIGNUP__:'false'},
  build:{write:false,lib:{entry:'src/game/controls.js',formats:['iife'],name:'Input'}}})
const browser=await chromium.launch({executablePath:process.env.CHROME})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1200,height:760}})
    await page.setContent('<canvas></canvas>')
    await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
    await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
    await page.evaluate(()=>{
      const active=new Set()
      window.ui=Input.controls(document.querySelector('canvas'),{active:()=>active,preferences:{favorites:[['flight','rush']]}})
      ui.powers({active})
    })
    const read=()=>page.evaluate(()=>{
      const {flight,rush,power}=ui.read()
      return [flight,rush,power??null]
    })
    const pick=async selector=>touch?page.tap(selector):page.click(selector)
    const press=key=>page.keyboard.press(key)
    const use=page.locator('.power-use')
    const quiet=[false,false,null]
    for(const id of ['flight','rush','warp','gravity','rewind','phase','orbit','portal','clone','storm','energy','vision']){
      await pick('.power-launch')
      await pick('[data-power="'+id+'"]')
      assert.deepEqual(await read(),quiet,'equipping '+id+' must not activate it')
      assert.equal(await use.getAttribute('data-equipped'),id)
      if(touch)await use.tap()
      else await press('v')
      assert.deepEqual(await read(),[id==='flight',id==='rush',['flight','rush'].includes(id)?null:id])
      assert.deepEqual(await read(),quiet)
    }
    if(touch){
      for(const [width,height] of [[320,568],[390,844],[667,375],[844,390]]){
        await page.setViewportSize({width,height})
        const hit=await use.evaluate(button=>{
          const r=button.getBoundingClientRect()
          return r.width>=44&&r.height>=44&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
            [...document.querySelectorAll('[data-hold],.power-launch,.pause')].every(other=>{
              const b=other.getBoundingClientRect()
              return b.right<=r.left||b.left>=r.right||b.bottom<=r.top||b.top>=r.bottom
            })
        })
        assert.ok(hit,'Power button overlaps another control at '+width)
      }
    }
    await press('z')
    await press('Home')
    await press('Escape')
    assert.equal(await use.getAttribute('data-equipped'),'vision')
    await press('z')
    await press('Home')
    await press('Enter')
    assert.equal(await use.getAttribute('data-equipped'),'flight')
    assert.deepEqual(await read(),quiet)
    await press('x')
    assert.equal(await use.getAttribute('data-equipped'),'rush')
    assert.deepEqual(await read(),quiet)
    await page.evaluate(()=>ui.powers({active:new Set(['rush'])}))
    assert.equal(await use.locator('strong').textContent(),'Desativar')
    await page.evaluate(()=>ui.powers({active:new Set()}))
    await press('b')
    assert.deepEqual(await read(),quiet)
    await press('v')
    assert.deepEqual(await read(),[true,false,null])
    assert.deepEqual(await read(),[false,true,null])
    await page.evaluate(()=>{
      window.pad={index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:[]}
      navigator.getGamepads=()=>[pad]
      window.dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:pad}))
    })
    const tapPad=index=>page.evaluate(async index=>{
      const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      pad.buttons[index]={pressed:true}
      await tick()
      pad.buttons[index]={pressed:false}
      await tick()
    },index)
    await tapPad(12)
    await tapPad(0)
    assert.deepEqual(await read(),quiet)
    await tapPad(14)
    assert.deepEqual(await read(),[true,false,null])
    await page.close()
    console.log(touch?'Touch':'Mouse','and keyboard, gamepad, all powers and favorites passed')
  }
}finally{await browser.close()}
