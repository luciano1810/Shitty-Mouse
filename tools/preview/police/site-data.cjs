'use strict'
const fs=require('node:fs'),path=require('node:path')
const {cx,cz,plot,local,inside,proposal}=require('../../../src/worldgen/buildings/special/police/definition.js')
const origin=[cx,cz]
function survey(){
  const c=require('../../checks/city.cjs').city(null,{beforePolice:true})
  const bounds=[446,670,590,802], [W,N,E,S]=bounds
  const inFrame=(x,z)=>x>=W&&x<E&&z>=N&&z<S
  const buildings=c.allBuildings.filter(b=>b.x1>=W&&b.x0<E&&b.y1>=N&&b.y0<S).map(b=>({
    id:b.id,name:b.name,kind:b.kind,use:b.use,landmark:b.landmark,infill:b.infill,
    x:b.x0,z:b.y0,w:b.w,d:b.d,h:b.height,floors:b.floorCount,door:[b.entrance.x+.5,b.entrance.y+.5]
  }))
  const replace=buildings.filter(b=>inside(b.x,b.z)).sort((a,b)=>a.x-b.x)
  const locator=c.landforms.filter(l=>['mainland','sail','cape'].includes(l.id))
    .map(l=>({id:l.id,name:l.name,outline:(l.outline||l.points).filter((p,i)=>i%4===0)}))
  const roads=c.roads.filter(r=>['cape-coast','cape-main','bridge-cape','hw-bridge-cape','hw-cape','cape-04'].includes(r.id))
    .map(({id,name,width,sidewalk,points})=>({id,name,width,sidewalk,points:points.map(p=>[p.x,p.z,p.y||0])}))
  const route=c.railways.find(r=>r.name==='南北线')
  const rail={name:route.name,points:route.points.filter(p=>inFrame(p.x,p.z)).map(p=>[p.x,p.z,p.y])}
  const shore=c.landforms.find(l=>l.id==='cape').points.filter(([x,z])=>x>W-5&&x<E+5&&z<750).sort((a,b)=>a[0]-b[0])
  const bus=[]
  for(const row of fs.readFileSync(path.resolve(__dirname,'../../../docs/transport/bus-stops.csv'),'utf8').trim().split(/\r?\n/).slice(1)){
    const a=row.split(','),x=+a[19],z=+a[20]
    if(!inFrame(x,z))continue
    const old=bus.find(b=>b.id===a[5])
    if(old){if(!old.lines.includes(a[0]))old.lines.push(a[0]);continue}
    bus.push({id:a[5],name:a[4],lines:[a[0]],x,z})
  }
  const siteUses={},flags=[]
  for(let x=489;x<538;x++)for(let z=722;inside(x,z);z++){
    const b=c.buildingAt(x,z),f=c.fillAt(x,z),k=b?.id||f?.label||'通道及铺地'
    siteUses[k]=(siteUses[k]||0)+1
    if(c.isSea(x,z)||c.isReserved(x,z)||c.overheadAt(x+.5,z+.5)||c.railMarginAt(x,z)||c.shorePathAt(x,z)||
      c.stationApproachAt(x,z)||c.site.designed(x,z)||['=','V','y'].includes(c._ground[z][x]))flags.push([x,z])
  }
  const all=c.allBuildings
  const far=all.filter(b=>b.x0>318&&b.x0<724&&b.y0>452&&b.y0<660).map(b=>[b.x0,b.y0,b.w,b.d,b.height])
  const opposite=[]
  for(let x=300;x<=730;x+=2){
    let z=676
    while(z>520&&(c.isSea(x,z)||c.bridgeAt(x,z)))z--
    opposite.push([x,z])
  }
  return {origin,bounds,plot,locator,opposite,far,siteUses,flags,replace,buildings,roads,bus,rail,shore,
    inventory:{total:all.length,police:all.filter(b=>/警察局|警署|派出所|公安局|警务|police|precinct/i.test([b.name,b.kind,b.use].join(' '))).map(b=>b.name)},
    proposal}
}
module.exports={origin,plot,local,inside,survey}
