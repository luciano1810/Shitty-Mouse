'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const city=require('../../checks/plans.cjs')
const hall=city.getBuilding(PlanningHall.id),kit=require('./kit.cjs')()
const shape=require('../../../src/render/buildings/standard/planning-hall.js')
const {planningModel,planningRelief}=require('../../../src/render/buildings/standard/planning-models.js')
const {T,colors:C,layer,box,mesh,cyl,orb,rod,face,sign,tree,bench,person}=kit
const {ink,ivory,oak,bronze,teal,red,plant,light,glass,clear,steel}=C
const output=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../../../docs/planning')
fs.mkdirSync(output,{recursive:true})
const X=hall.x0+hall.w/2,Z=hall.y0+hall.d/2,a=hall.w/2,b=hall.d/2,H=hall.height
const door=hall.entrance.x+.5-X
const plans=hall.floors.map(f=>FloorPlans.generate(hall,f.level))
const pi=Math.PI
const design=require('../../../src/render/buildings/standard/planning-design.js')({...kit,city,planningModel,planningRelief})
function garden(){
  layer('roof')
  design.garden(hall,H)
  person(.154,H+.121,2.312,.431,red)
}
function exterior(){
  layer('skin')
  shape.contours(hall,{box,face,sign:(x,y,z,w,h)=>sign(hall.name,x,y,z+.01,w,h)})
  shape.windows(hall,(side,i,u,w,j)=>{
    design.windowBay(a,b,side,i,u,w,j,i*hall.floorHeight)
  })
  for(const s of [-1,1]){
    box(clear,door+s*.444,1.23,b+.04,.875,2.314,.043)
    box(ink,door+s*.886,1.235,b+.03,.049,2.393,.098)
    box(bronze,door+s*.086,1.19,b+.105,.042,.816,.068)
    box(ivory,door+s*.443,.847,b+.072,.87,.055,.024)
    for(const t of [-1,1])box(ink,s*(a-.086),H/2,t*(b-.086),.231,H,.231)
  }
  box(ink,door,1.225,b+.04,.035,2.311,.05)
  box(teal,door,.117,b+.441,2.16,.02,.85)
}
function site(){
  // A removable base records the adjacent pavement and entrance, leaving the viaduct to the locator plan.
  layer('pavement')
  const w=hall.w+3.64,d=hall.d+4.08
  box(0xa39c8c,0,-.362,.54,w,.598,d)
  box(0xf5f1e3,0,-.033,.54,w+.042,.121,d+.042)
  for(let j=0;j<Math.floor(w);j++){
    const x=j-w/2+1
    box(0xcac6b8,x,.029,b+1.245,.016,.007,2.66)
  }
  for(const z of [.047,.905,1.771,2.542])box(0xc1beb2,0,.029,b+z,w,.007,.015)
  box(0xafa896,0,-.042,b+2.59,w,.151,.139)
  design.frontage(a,b,door,PlanningHall.halls)
  person(door-.386,.042,b+1.419,3.48,red)
  person(door+.418,.039,b+1.998,2.84,teal)
  person(3.714,.039,b+1.969,-1.833,bronze)
  person(4.43,.038,b+1.853,-1.509,ink,.74)
}
function core(p,y){
  const x=p.elevator.x-X,z=p.elevator.y-Z
  box(ink,x,y+1.5,z,2,3,2)
  for(const s of [-1,1])box(steel,x+s*.365,y+1.2,z+1.015,.715,2.34,.04)
  sign(p.label,x,y+2.63,z+1.021,1.59,.312)
  box(light,x+.877,y+1.38,z+1.022,.067,.205,.037)
  const u=p.stairs.x-X,v=p.stairs.y-Z
  design.stairs(u,y,v)
}
function floor(p){
  const y=p.floorY+.055
  layer('floor'+p.level)
  // Openings in the deck use the actual shaft rectangles.
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    if(p.level&&[p.elevator,p.stairs].some(q=>i>=q.gx&&i<q.gx+q.w&&j>=q.gy&&j<q.gy+q.h))continue
    box((i+j)%2?0xebe3d1:0xeee7d5,i-a+.5,y-.091,j-b+.5,.998,.182,.998)
  }
  for(const s of [-1,1]){
    box(0xb7b6a7,s*(a-.062),y+.16,0,.113,.32,hall.d)
    box(ink,0,y+.044,s*(b-.061),hall.w,.09,.116)
    box(steel,s*(a-.062),y+.338,0,.136,.034,hall.d)
    for(const t of [-1,1])box(ink,s*(a-.081),y+1.441,t*(b-.081),.164,2.882,.164)
  }
  core(p,y)
  box(0x215057,0,y+1.431,-b+.069,hall.w-.134,2.854,.135)
  box(0xc68b56,0,y+2.865,-b+.081,hall.w-.125,.07,.19)
  sign('0'+(p.level+1)+'     '+p.programLabel,0,y+2.344,-b+.155,5.893,.497)
  for(const d of p.activities){
    const x=d.x-a+.5,z=d.y-b+.5
    design.device(d.theme,x,y,z,d.rot)
  }
  for(const o of p.objs)if(!o.core)design.furnish(o,o.x+o.w/2-X,y,o.y+o.h/2-Z,p.programLabel)
  const paths=[[[-.75,3.44,pi],[2.38,-1.12,3.7]],[[3.98,1.7,-1.19],[-3.76,2.72,1.68]],[[-4.71,2.9,1.73],[4.79,1.63,-1.8]],[[2.71,1.6,-1.31],[-3.51,2.27,1.51]]]
  layer('people'+p.level)
  paths[p.level].forEach(([x,z,r],i)=>person(x,y,z,r,i?red:teal))
}
site()
exterior()
for(const p of plans)floor(p)
garden()
const raw=require('../../../src/content/data/lots.js')
const hospital=city.getBuilding(PlanningHall.hospital),shop=city.getBuilding(PlanningHall.shop)
const row=b=>({id:b.id,name:b.name,x:b.x0,z:b.y0,w:b.w,d:b.d,door:[b.entrance.x+.5,b.entrance.y+.5],height:b.height})
const old=b=>{
  const [x,z,w,d,ex,ez]=raw[b.id]
  return {...row(b),x,z,w,d,door:[ex+.5,ez+.5],height:6.4}
}
const bounds=[646,486,760,579]
const blocks=city.allBuildings.filter(b=>b.x1>bounds[0]&&b.x0<bounds[2]&&b.y1>bounds[1]&&b.y0<bounds[3]&&b!==hall&&b!==shop&&b!==hospital).map(row)
const roads=city.roads.filter(r=>!r.legacy&&r.x1>=bounds[0]&&r.x0<bounds[2]&&r.y1>=bounds[1]&&r.y0<bounds[3]).map(r=>({
 name:r.name,id:r.id,width:r.width,sidewalk:r.sidewalk,deck:r.elevated,points:r.points.map(p=>[+p.x.toFixed(2),+p.z.toFixed(2)])}))
const bus=fs.readFileSync(path.resolve(__dirname,'../../../docs/transport/bus-stops.csv'),'utf8').split(/\r?\n/).map(s=>s.split(','))
 .filter(a=>a[0]==='12 路'&&[hall.name,hospital.name].includes(a[4])).map(a=>({id:a[5],name:a[4],x:+a[19],z:+a[20]}))
const station=city.stations.find(s=>s.name==='镜湖站').entrance
const court=city.fillers.find(f=>f.kind==='basketball'&&f.x0>=hall.x1&&f.x0<hall.x1+10&&f.y0>=hall.y0&&f.y1<hall.y1+1)
const survey={court:{x:court.x0,z:court.y0,w:court.w,d:court.h},hall:row(hall),before:old(hall),hospital:row(hospital),shop:row(shop),shopBefore:old(shop),bounds,blocks,roads,bus,station,
  floors:plans.map(p=>({title:p.programLabel,height:p.floorY,devices:p.activities.map(q=>q.theme),model:p.objs.find(o=>o.diorama)?.diorama}))}
const glb=kit.exportGLB(),data={survey,labels:kit.labels}
const json=JSON.stringify
const html=fs.readFileSync(path.join(__dirname,'view.html'),'utf8')
  .replace('/*ENGINE*/',()=>fs.readFileSync(require.resolve('../../../vendor/three.min.js'),'utf8'))
  .replace('/*MODEL*/',()=> 'const data='+json(data)+', source="'+zlib.gzipSync(glb,{level:8}).toString('base64')+'"')
  .replace('/*VIEW*/',()=>fs.readFileSync(path.join(__dirname,'viewer.js'),'utf8'))
const save=(name,body)=>fs.writeFileSync(path.join(output,name),body)
save('index.html',html)
save('gallery.glb',glb)
save('survey.json',json(survey,null,1))
console.log('Planning gallery:',glb.length,'bytes;',survey.floors.map(f=>f.title).join(' / '))
