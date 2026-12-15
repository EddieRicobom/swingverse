import {abilities} from './power-wheel.js'
import {defaultKeys, favoriteKeys, persistent, rebind, skies} from '../preferences.js'
import './world.css'

const keyName=code=>code.replace(/^(Digit|Key)/,'').replace('Numpad','Num ')
const label=id=>abilities.find(a=>a.id===id)?.label

export function worldPanel(game,store,apply,recall){
  const {prefs}=store
  function open(host,back){
    const sheet=document.createElement('div')
    sheet.className='world-options'
    host.append(sheet)
    sheet.innerHTML=`
      <header><h2>Mundo</h2><button type="button">Voltar</button></header>
      <nav aria-label="Opções de jogo"><button>Cidade</button><button>Favoritos</button><button>Atalhos</button></nav>
      <section></section><small role="status"></small>`
    sheet.querySelector('header button').onclick=back
    const area=sheet.querySelector('section'), status=sheet.querySelector('small')
    const tabs=[...sheet.querySelectorAll('nav button')]
    function commit(){
      apply()
      status.textContent=store.save()?'':'Configuração válida apenas nesta sessão.'
    }
    function button(text,click,parent=area){
      const b=document.createElement('button')
      b.type='button'
      b.textContent=text
      b.onclick=click
      parent.append(b)
      return b
    }
    function note(text){
      const p=document.createElement('p')
      p.textContent=text
      area.append(p)
    }
    function choice(title,key,values,describe=String){
      const b=button('',()=>{
        prefs[key]=values[(values.indexOf(prefs[key])+1)%values.length]
        commit()
        city(b.dataset.field)
      })
      b.dataset.field=key
      b.append(title)
      const strong=document.createElement('b')
      strong.textContent=describe(prefs[key])
      b.append(strong)
    }
    function city(focus){
      area.replaceChildren()
      choice('Ao iniciar','free',[true,false],v=>v?'Modo livre':'Corrida')
      choice('Céu','sky',Object.keys(skies),v=>skies[v])
      choice('Clima variável','events',[true,false],v=>v?'Sim':'Não')
      choice('Câmera dinâmica','cinema',[true,false],v=>v?'Sim':'Não')
      choice('Resolução de tela','scale',[100,85,70],v=>v+'%')
      note('No celular, reduza a resolução para ganhar fluidez.')
      if(focus)area.querySelector('[data-field="'+focus+'"]').focus()
    }
    function favorites(){
      note('Salve os poderes contínuos em uso. Escolha um favorito para equipar e use Aplicar no jogo. Usar poderes inicia o modo livre.')
      favoriteKeys.forEach((code,i)=>{
        const row=document.createElement('div')
        area.append(row)
        const recallButton=button('',()=>recall(i),row)
        function show(){
          const list=prefs.favorites[i]
          recallButton.textContent=keyName(code)+' · '+(list?list.map(label).join(' + ')||'Sem poderes':'Vazio')
          recallButton.disabled=!list
        }
        show()
        button('Salvar',()=>{
          prefs.favorites[i]=persistent.filter(id=>game.powers.active.has(id))
          commit()
          if(!status.textContent)status.textContent='Combinação salva.'
          show()
        },row)
      })
      note('Energia + Velocidade acelera o voo. Voo + Intangível atravessa prédios. Com Clone, rebobine para disputar seu próprio trajeto. Ative Órbita na parede para ganhar impulso.')
      note('Portais, dobra, órbita e rebobinar são ações individuais.')
    }
    function keys(){
      note('Os atalhos equipam. Use V ou clique com o mouse capturado para ativar. No controle, use ←.')
      note('Para trocar um atalho, escolha um poder e pressione 0 a 9, G, X, K, O, U ou Y. Teclas em uso trocam de lugar.')
      const fields=abilities.map(({label},i)=>{
        const b=button(label,()=>{
          paint()
          b.lastChild.textContent='Pressione…'
          b.onkeydown=e=>{
            e.preventDefault()
            e.stopPropagation()
            if(e.code!=='Escape'&&!rebind(prefs.keys,i,e.code)){
              status.textContent='Tecla reservada. Escolha outra ou use Esc.'
              return
            }
            paint()
            commit()
          }
        })
        b.append(document.createElement('kbd'))
        b.onblur=paint
        return b
      })
      function paint(){
        for(const [i,b] of fields.entries()){
          b.onkeydown=null
          b.lastChild.textContent=keyName(prefs.keys[i])
        }
      }
      paint()
      button('Restaurar teclas',()=>{prefs.keys=[...defaultKeys];paint();commit()})
      note('Z abre a roda. J faz uma manobra no ar. Use A ou D para girar de lado e S para um mortal para trás. No controle, use ↓ para girar.')
      note('No replay com controle, use A para reproduzir, X para salvar uma foto, ← e → para avançar ou voltar e o analógico direito para girar.')
    }
    function select(i){
      status.textContent=''
      tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
      area.replaceChildren()
      const pages=[city,favorites,keys]
      pages[i]()
    }
    tabs.forEach((b,i)=>b.onclick=()=>select(i))
    select(0)
  }
  return {open}
}
