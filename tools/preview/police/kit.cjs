// Metres, Y up. Bake each named layer by material so the inspector can move it as a unit.
'use strict'
const T=require('../../../vendor/three.min.js')
const batches=new Map(),signs=[]
let key
function layer(name){key=name;if(!batches.has(key))batches.set(key,new Map())}
function mesh(g,c,x=0,y=0,z=0,a=0){
  const m=batches.get(key)
  if(!m.has(c))m.set(c,{p:[],n:[],i:[]})
  if(!g.attributes.normal)g.computeVertexNormals()
  if(a)g.rotateY(a)
  g.translate(x,y,z)
  const {p,n,i}=m.get(c),o=p.length/3
  for(const q of g.attributes.position.array)p.push(q)
  for(const q of g.attributes.normal.array)n.push(q)
  if(g.index)for(const j of g.index.array)i.push(j+o)
  else for(let j=0;j<g.attributes.position.count;j++)i.push(j+o)
}
function sign(t,x,y,z,w,h,a=0,bg=navy,fg=white){signs.push([key,t,x,y,z,w,h,a,bg,fg])}
function person(x,y,z,a=0,c=navy,officer=false,pose=0){
  const {p,b,r}=frame(x,y,z,a),skin=pose%2?'#cf8e67':'#edb58c'
  for(const s of sides){
    const step=s*(pose?.148:.05)
    r(coal,[s*.098,.88,0],[s*.12,.12,step],.098,7,.073)
    b(ink,s*.12,.068,step+.048,.146,.125,.26)
    const hand=[s*.27,.885+Math.abs(step)*.6,.13-step]
    r(c,[s*.157,1.34,0],[s*.26,1.083,-step],.092,7,.075)
    r(c,[s*.26,1.083,-step],hand,.073,7,.055)
    oval(skin,...p(...hand),.067,.089,.061,a)
  }
  cyl(c,...p(0,1.11,0),.19,.56,8,.246)
  cyl(ink,...p(0,.884,0),.212,.068,9)
  oval(skin,...p(0,1.564,0),.154,.195,.158,a)
  oval('#463632',...p(0,1.651,-.03),.162,.136,.163,a)
  for(const s of sides)oval(ink,...p(s*.062,1.579,.144),.015,.022,.016,a)
  if(officer){
    cyl(navy,...p(0,1.71,0),.17,.117,10,.196)
    b(ink,0,1.675,.152,.29,.03,.174)
    b(gold,0,1.731,.182,.055,.052,.018)
    b(gold,.099,1.271,.211,.073,.081,.018)
    b(ink,-.102,1.28,.2,.085,.15,.045)
    for(const s of sides)b(silver,.18*s,1.388,0,.095,.024,.19)
  }
}
const {perimeter}=require('../../../src/worldgen/buildings/special/police/definition.js')
const api=require('../../../src/render/buildings/special/police/primitives.js')(T,{layer,mesh,sign,person,perimeter})
const {frame,colors:{navy,ink,coal,gold,silver,white},sides,cyl,oval}=api
module.exports={...api,batches,signs}
