'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const out=path.resolve(__dirname,'../../../docs/hospital')
fs.mkdirSync(out,{recursive:true})
const city=require('../../checks/city.cjs').city()
const kit=require('./geometry.cjs')()
Object.assign(kit,require('./details.cjs')(kit))
const {levels,shell}=require('./architecture.cjs')
const survey=require('./site.cjs')(kit,city)
shell(kit)
require('./rooms.cjs')(kit,city)
const {layer,person,C,batches,signs,emit}=kit
layer('visitor');person(0,0,0,0,C.coral)
layer('nurse');person(0,0,0,0,C.white,true)
const group=k=>/^(?:skin)?([EWB])(\d)$/.exec(k)
const project=k=>group(k)||k==='beacon'
const glb=kit.encode(key=>project(key)||['ground','streets','deck','neighbors','foreground','gurney'].includes(key))
const defaults=Object.fromEntries([...batches].filter(([key])=>project(key)).map(([key,m])=>{
 const min=[Infinity,Infinity,Infinity],max=min.map(n=>-n)
 for(const {p} of m.values())for(let j=0;j<p.length;j++){
  min[j%3]=Math.min(min[j%3],p[j]);max[j%3]=Math.max(max[j%3],p[j])
 }
 return [key,{min,max}]
}))
survey.proposal={levels,extents:defaults,top:Math.max(...Object.values(defaults).map(b=>b.max[1])),
 area:survey.plots.reduce((s,b)=>s+b.w*b.d,0),lane:[714,716],bridges:[2,3],garden:4}
const save=(name,data)=>fs.writeFileSync(path.join(out,name),data)
save('hospital.glb',glb)
const json=(obj,n=4)=>JSON.stringify(obj,(k,v)=>typeof v==='number'?+v.toFixed(n):v)
save('survey.json',json(survey))
// Retain the city coordinates, profile the shore and draw streets below the numbered facilities.
const points=p=>p.map(v=>v.map(Math.round).join(',')).join(' ')
const coast=city.landforms.slice(0,3).map(a=>points(a.points))
const lakes=city.lagoons.map(a=>points(a.points))
const roads=city.roads.filter(r=>!r.elevated).map(r=>points(r.points.map(p=>[p.x,p.z])))
const district={coast,lakes,roads,care:survey.care,total:survey.total}
const data={levels,signs,emit,district,top:survey.proposal.top}
const html=fs.readFileSync(path.join(__dirname,'view.html'),'utf8')
 .replace('/*ENGINE*/',()=>fs.readFileSync(require.resolve('../../../vendor/three.min.js'),'utf8'))
 .replace('/*PROJECT*/',()=> 'const model='+json(data)+', file="'+zlib.gzipSync(glb,{level:7}).toString('base64')+'"')
 .replace('/*SCENE*/',()=>fs.readFileSync(path.join(__dirname,'viewer.js'),'utf8'))
save('index.html',html)
const original=path.resolve(__dirname,'../../../output/playwright/hospital/original')
for(const name of ['current','north','emergency']){
 const file=path.join(original,name+'.png')
 if(fs.existsSync(file))fs.copyFileSync(file,path.join(out,name+'.png'))
}
console.log(out,glb.length,'bytes,',batches.size,'layers,',survey.care.length,'medical sites')
