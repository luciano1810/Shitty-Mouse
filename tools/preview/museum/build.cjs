'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {kit,pack}=require('./model.cjs')
const city=require('../../checks/city.cjs').city(),api=kit()
const output=path.resolve(__dirname,'../../../docs/museum')
fs.mkdirSync(output,{recursive:true})
const site=require('./site.cjs')(api,city)
const plan=require('./shell.cjs')(api)
require('./interiors.cjs')(api,plan)
const mount=require('./fossils.cjs')(api,plan)
const scene=require('./views.cjs')(mount)
const file=pack(api.groups,new Set(['existing','context','outline','gallery']))
const extent=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]]
for(const [key,map] of api.groups){
 if(['existing','site','context','outline','forecourt'].includes(key))continue
 for(const {p} of map.values())for(let j=0;j<p.length;j++){
  const d=j%3;extent[0][d]=Math.min(extent[0][d],p[j]);extent[1][d]=Math.max(extent[1][d],p[j])
 }
}
const world=p=>p.map(([x,z])=>[x+site.origin[0],z+site.origin[1]])
site.proposal={title:'潮湾自然博物馆',extent,heights:plan.floors,replace:site.plots.map(k=>k.id),outline:world(plan.ring),
 lobby:world(plan.lobby),floor:world(plan.upper),void:world(plan.voidRing),skylight:world(plan.eye),stairs:plan.stairCuts.map(world),lift:world(plan.liftCut)}
// The regional plate is drawn from the same survey, without embedding unrelated city geometry in the GLB.
const work=path.resolve(__dirname,'../../../output/playwright/museum')
fs.mkdirSync(work,{recursive:true})
const land=({name,points})=>({name,points})
fs.writeFileSync(path.join(work,'region.json'),JSON.stringify({land:city.landforms.map(land),
 lagoons:city.lagoons.map(land),roads:city.roads.map(r=>r.points.filter((p,i)=>!i||i===r.points.length-1||i%4===0).map(p=>[p.x,p.z]))}))
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const html=read('view.html').replace('/*THREE*/',()=>read('../../../vendor/three.min.js'))
 .replace('/*VIEWER*/',()=>read('finish.js')+'\n'+read('viewer.js'))
 .replace('/*DATA*/',()=>'const design='+JSON.stringify({scene,mount,labels:api.labels,palette:api.P})+',encoded="'+zlib.gzipSync(file,{level:7}).toString('base64')+'"')
fs.writeFileSync(path.join(output,'index.html'),html)
fs.writeFileSync(path.join(output,'museum.glb'),file)
fs.writeFileSync(path.join(output,'survey.json'),JSON.stringify(site,(k,v)=>typeof v==='number'?+v.toFixed(4):v,1))
console.log('潮湾自然博物馆',extent,api.groups.size+' layers',file.length+' bytes')
