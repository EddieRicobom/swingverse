import './power-wheel.css'

// The accent follows each ability around the wheel and into its description.
export const abilities = [
  {id:'flight', label:'Voo', title:'Voo livre', hint:'Espaço sobe, Q desce. Combine Shift e Velocidade em altitude.', touch:'Pulo para subir. Mergulho para descer.', hue:186},
  {id:'rush', label:'Velocidade', title:'Supervelocidade', hint:'Corra enquanto a cidade desacelera.', hue:35},
  {id:'warp', label:'Dobra', title:'Dobra espacial', hint:'Olhe para o destino e salte pelo espaço.', hue:279},
  {id:'gravity', label:'Gravidade', title:'Gravidade lateral', hint:'Perto da fachada, avance para subir. Pule para se soltar.', hue:221},
  {id:'rewind', label:'Rebobinar', title:'Reversão temporal', hint:'Volte até 10 segundos. Ative outra vez para parar.', hue:162},
  {id:'phase', label:'Intangível', title:'Intangibilidade', hint:'Atravesse as construções.', hue:195},
  {id:'orbit', label:'Órbita', title:'Salto orbital', hint:'Dispare para o alto. Ative outra vez para mergulhar.', hue:18},
  {id:'portal', label:'Portais', title:'Portais dimensionais', hint:'Marque dois pontos e atravesse um portal. Ative de novo para fechar.', hue:312},
  {id:'clone', label:'Clone', title:'Clone temporal', hint:'Crie cópias que repetem seus movimentos recentes.', hue:50},
  {id:'storm', label:'Tempestade', title:'Controle climático', hint:'Invoque uma tempestade sobre a cidade.', hue:233},
  {id:'energy', label:'Energia', title:'Forma de energia', hint:'Transforme o corpo em plasma e ative o voo.', hue:10},
  {id:'vision', label:'Visão', title:'Visão cósmica', hint:'Revele os contornos e a energia da cidade.', hue:143}
]

export const powerWheelMarkup = `
  <div class="powers">
    <button class="power-launch" type="button" data-do="wheel" aria-haspopup="dialog" aria-controls="power-wheel" aria-expanded="false" aria-keyshortcuts="Z">
      <i aria-hidden="true"></i><b>Poderes</b><kbd>Z</kbd><kbd class="gamepad">↑</kbd><span hidden></span>
    </button>
  </div>
  <dialog class="power-wheel" id="power-wheel" aria-labelledby="power-wheel-title">
    <header><h2 id="power-wheel-title">Poderes</h2>
      <button class="power-close" type="button" aria-label="Fechar roda de poderes">Fechar</button>
    </header>
    <div class="power-dial">
      <div class="power-hub" aria-live="polite">
        <b></b><p></p>
      </div>
      ${abilities.map(({id,label,title,hue},i)=>{
        const angle=Math.PI*i/6
        const column=50+36*Math.sin(angle)
        return `<i class="power-wedge" aria-hidden="true" style="--ability:hsl(${hue} 86% 73%)"></i>
          <button type="button" class="power-segment" data-power="${id}" aria-label="${title}"
          style="--x:${column}%;--y:${50-37*Math.cos(angle)}%;--ability:hsl(${hue} 86% 73%)">
            <i aria-hidden="true"></i><span>${label}</span>
          </button>`
      }).join('')}
    </div>
    <footer class="keys">Setas para escolher <span>·</span> Enter para ativar <span>·</span> Z para fechar</footer>
    <footer class="gamepad">Direcional para escolher <span>·</span> A para ativar <span>·</span> B para fechar</footer>
  </dialog>`

export function powerWheel(on, root, choose) {
  const dialog=root.querySelector('.power-wheel')
  const launch=root.querySelector('.power-launch')
  const dial=dialog.querySelector('.power-dial')
  const description=dial.querySelector('.power-hub')
  const title=description.querySelector('b'), hint=description.querySelector('p')
  const buttons=[...dial.querySelectorAll('button')]
  const wedges=[...dial.querySelectorAll('.power-wedge')]
  const count=launch.querySelector('span')
  let selection=0, activeSignature=''
  // CSS angles are measured on the screen. Project the dial's equal slices
  // onto that screen so the same label stays centered on a squashed wheel.
  function fitWedges() {
    const ratio=dial.clientWidth/dial.clientHeight
    const project=angle=>Math.atan2(Math.sin(angle)*ratio,Math.cos(angle))*180/Math.PI
    wedges.forEach((wedge,i)=>{
      const start=project((i-.5)*Math.PI/6)
      const end=project((i+.5)*Math.PI/6)
      wedge.style.setProperty('--start',start+'deg')
      wedge.style.setProperty('--span',((end-start+360)%360)+'deg')
    })
  }
  on(window,'resize',()=>{if(dialog.open)fitWedges()})
  function select(next, focus=false) {
    selection=(next+abilities.length)%abilities.length
    const ability=abilities[selection]
    dial.style.setProperty('--hue',ability.hue)
    title.textContent=ability.title
    hint.textContent=root.classList.contains('touch') && ability.touch ||
      root.classList.contains('controller') && ability.id==='flight' && 'A para subir. B para descer.' ||
      ability.hint
    buttons.forEach((button,i)=>{
      button.tabIndex=selection===i?0:-1
      button.classList.toggle('selected',selection===i)
      wedges[i].classList.toggle('selected',selection===i)
    })
    if(focus)buttons[selection].focus()
  }
  function show() {
    if(dialog.open)return
    dialog.showModal()
    fitWedges()
    launch.setAttribute('aria-expanded','true')
    select(selection,true)
  }
  function close(focus=true) {
    if(!dialog.open)return
    dialog.close()
    launch.setAttribute('aria-expanded','false')
    if(!focus && document.activeElement===launch)launch.blur()
  }
  function update(active) {
    const signature=abilities.filter(({id})=>active?.has(id)).map(({id})=>id).join(' ')
    if(signature===activeSignature)return
    activeSignature=signature
    const enabled=signature?signature.split(' '):[]
    for(const [i,button] of buttons.entries()){
      const pressed=enabled.includes(button.dataset.power)
      button.classList.toggle('active',pressed)
      wedges[i].classList.toggle('active',pressed)
      if(button.dataset.power!=='warp')button.setAttribute('aria-pressed',String(pressed))
    }
    count.hidden=!enabled.length
    count.textContent=enabled.length
    launch.setAttribute('aria-label',enabled.length?`Poderes (${enabled.length} ativos)`:'Poderes')
  }
  on(dialog,'cancel',e=>{e.preventDefault();close()})
  // Let the entire painted sector respond, even outside the text button.
  function sector(e){
    const button=e.target.closest('.power-segment')
    if(button)return buttons.indexOf(button)
    const rect=dial.getBoundingClientRect()
    const x=((e.clientX-rect.left)/rect.width-.5)/.48
    const y=((e.clientY-rect.top)/rect.height-.5)/.47
    const r=Math.hypot(x,y)
    if(r<.58||r>1)return -1
    return (Math.round(Math.atan2(x,-y)*6/Math.PI)+12)%12
  }
  on(dial,'pointermove',e=>{
    if(e.pointerType!=='mouse')return
    const index=sector(e)
    if(index>=0&&index!==selection)select(index)
  })
  on(dialog,'click',e=>{
    if(e.target===dialog || e.target.closest('.power-close'))return close()
    const index=sector(e)
    if(index<0)return
    select(index)
    close(false)
    choose(abilities[index].id,e)
  })
  on(dialog,'keydown',e=>{
    if(e.code==='Enter'&&e.target.closest('.power-segment')){
      e.preventDefault()
      if(!e.repeat)buttons[selection].click()
    }else if(e.code==='KeyZ' || e.code==='Escape'){
      e.preventDefault()
      if(!e.repeat)close()
    }else if(e.code==='Enter' && e.target.closest('.power-segment')){
      e.preventDefault()
      if(!e.repeat)buttons[selection].click()
    }else if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(e.code)){
      e.preventDefault()
      const delta=e.code==='ArrowRight'||e.code==='ArrowDown'?1:-1
      select(e.code==='Home'?0:e.code==='End'?abilities.length-1:selection+delta,true)
    }
    e.stopPropagation()
  })
  for(const [index,button] of buttons.entries()){
    if(button.dataset.power!=='warp')button.setAttribute('aria-pressed','false')
    on(button,'pointerenter',e=>{if(e.pointerType==='mouse')select(index)})
    on(button,'focus',()=>{if(selection!==index)select(index)})
  }
  return {show,close,update,get open(){return dialog.open},
    move(delta){select(selection+delta,true)}, activate(){buttons[selection].click()}}
}
