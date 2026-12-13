import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Skeleton,SkinnedMesh} from 'three'
import {cuttingTable} from '../src/player/atelier.js'
import {shoes} from '../src/player/shoes.js'

for(const twist of [false,true])test('shoes and cuffs follow each shin '+(twist?'with':'without')+' twist bones',()=>{
  const scene=new Group(), source=new SkinnedMesh(), bones=[]
  function bone(name,x=0){
    const b=new Bone()
    b.name=name
    b.position.x=x
    bones.push(b)
    scene.add(b)
  }
  bone('root')
  for(const side of ['l','r']){
    const x=side==='l'?.106:-.106
    for(const name of ['foot','ball','lowerleg'])bone(name+'_'+side,x)
    if(twist)bone('lowerleg_twist_'+side,x)
  }
  scene.add(source)
  scene.updateMatrixWorld(true)
  source.bind(new Skeleton(bones))
  const table=cuttingTable({scene})
  shoes(table)
  const {skinIndex,skinWeight,position}=table.finish().geometry.attributes
  const used=new Set()
  let detached=0
  for(let i=0;i<position.count;i++){
    const side=position.getX(i)>0?'_l':'_r'
    for(let j=0;j<4;j++){
      if(!skinWeight.getComponent(i,j))continue
      const name=bones[skinIndex.getComponent(i,j)].name
      if(!name.endsWith(side))detached++
      used.add(name)
    }
  }
  assert.equal(detached,0)
  for(const side of ['_l','_r'])assert(used.has((twist?'lowerleg_twist':'lowerleg')+side))
})
