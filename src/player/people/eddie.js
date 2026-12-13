import {eddieMotion} from './eddie-motion.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {encounter} from '../../game/combat/encounter.js'
import {STYLES} from '../../game/combat/moves.js'

const V=T.Vector3
export async function loadEddie(){
  const loader=new GLTFLoader()
  const [hero,bat,claws,katana,hammer,clips]=await Promise.all([
    new URL('../../../art/eddie/eddie.glb',import.meta.url),
    new URL('../../../art/eddie/bat.glb',import.meta.url),
    new URL('../../../art/eddie/claws.glb',import.meta.url),
    new URL('../../../art/eddie/katana.glb',import.meta.url),
    new URL('../../../art/eddie/hammer.glb',import.meta.url)
  ].map(url=>loader.loadAsync(url.href)).concat(fetch(new URL('../../../art/eddie/anims.json',import.meta.url)).then(r=>r.json())))
  return {create:scene=>create(scene,hero.scene,bat.scene,{claws,katana,hammer},clips)}
}

// Fit the original models to the palm in the rig's rest pose.
function equip(root,side,style,asset,length,grip){
  const hand=root.getObjectByName(side+'Hand'),fore=root.getObjectByName(side+'ForeArm')
  const inverse=hand.getWorldQuaternion(new T.Quaternion()).invert()
  const arm=hand.getWorldPosition(new V()).sub(fore.getWorldPosition(new V())).normalize()
  const claw=style==='claws',axis=claw?arm.clone():new V(0,.15,1).projectOnPlane(arm).normalize()
  const mount=new T.Group(),model=asset.scene.clone(),pivot=new T.Group()
  const box=new T.Box3().setFromObject(model)
  model.position.sub(box.getCenter(new V()))
  if(claw)model.rotation.z=Math.PI/2
  pivot.add(model)
  pivot.scale.setScalar(length/box.getSize(new V())[claw?'x':'y'])
  if(side==='Left')pivot.scale.x*=-1
  pivot.position.y=(.5-grip)*length
  mount.add(pivot)
  mount.scale.divide(hand.getWorldScale(new V()))
  mount.position.copy(arm).applyQuaternion(inverse).multiplyScalar(claw?.02:.04).multiply(mount.scale)
  mount.quaternion.setFromUnitVectors(new V(0,1,0),axis.applyQuaternion(inverse))
  mount.traverse(o=>{
    if(!o.isMesh)return
    o.material.map.colorSpace=T.NoColorSpace
    o.material=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide})
    o.material.color.lerp(new T.Color(STYLES[style].color),.25).multiplyScalar(1.4)
  })
  hand.add(mount)
  return {mount,style}
}

function create(scene,model,bat,gear,clips){
  const root=new T.Group()
  root.add(model)
  const skin=model.getObjectByName('char1')
  model.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=true
    o.frustumCulled=false
    o.material.map.colorSpace=T.NoColorSpace
    o.material=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide})
  })
  const weapons=[equip(root,'Right','katana',gear.katana,1.25,.14),
    equip(root,'Right','hammer',gear.hammer,1.35,.17),
    ...['Left','Right'].map(side=>equip(root,side,'claws',gear.claws,.52,.22))]
  const feet=[new V(),new V()],wrists=[new V(),new V()],eyes=new V()
  const fight=encounter(scene,bat)
  const animate=eddieMotion(root,model,clips,feet,wrists,eyes)
  let outfit
  return {root,feet,wrists,eyes,fight,pace:{peak:0},get outfit(){return outfit},
    wear(set){
      outfit=set
      if(skin?.material)skin.material.color.setHex(0xffffff).lerp(new T.Color(set.lining),.22).multiplyScalar(1.32)
    },
    update(t,dt,speed,reset,action){
      this.action=action
      for(const w of weapons)w.mount.visible=fight.active&&w.style===fight.style&&!action.anchor
      animate(t,dt,speed,reset,action,fight)
    }}
}
