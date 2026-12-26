// Three.js uses Y up. Draw in city metres, translate only at export.
const {city:readCity}=require('../../checks/city.cjs')
const StationEntry=require('../../../src/worldgen/buildings/shared/station-entry.js')
const source=require.resolve('../../../src/sim/transit/rail/section.js')
const RailSection=require('node:vm').runInNewContext(
 require('node:fs').readFileSync(source,'utf8')+'\nRailSection',{},{filename:source})
const palette={ivory:'f6e5c4',porcelain:'fffae6',pine:'174841',jade:'34766a',tile:'245b55',
  gold:'dba355',brass:'b87843',ochre:'d99349',clay:'b95138',wood:'8e4f37',ink:'173934',glass:'9edade',
  deep:'2b5553',mint:'8da788',light:'ffda90',stone:'ccaf8b',peach:'efb279'}
const names={
 site:['中街 · 油坊街 · 南门街',-5], context:['骑楼街市 · 环境示意',-5],
 f1:['01 · 早市骑楼',0],f2:['02 · 木版印坊',4],f3:['03 · 一盅两件',8],
 plates:['茶楼瓷碟',8],f4:['04 · 茶园与跨街大厅',12],facade:['油坊街 · 连续拱廊',0],screen:['梯厅 · 木格屏风',0],base:['南门街 · 街市基座',0],
 podium:['低区 · 茶园屋面',14],upper:['高区 · 钟楼基座与侧翼',30],service:['钟楼 · 检修梯',28],
 workshop:['钟楼 · 钟表修配廊',28],vault:['海湾线 · 跨线拱顶',30],
 room:['钟楼 · 机房',35],crown:['钟楼 · 采光亭',38],
 machine:['机芯 · 支架',35],gearA:['机芯 · 主轮',35],gearB:['机芯 · 从轮',35],
 jam:['机芯 · 扳手',35],bell:['报时铜钟',35],hammer:['活动钟锤',35],rope:['悬绳',35],
 weight:['配重',35],mouse:['花枝鼠',35],hour:['时针',38],minute:['分针',38],
 core:['西关站 · 共用梯井与双跑楼梯',0],tower:['湾心里 · 八角钟盘',38],
 gp:['G02 · 南北线双侧站台',3],gh:['G02 · 南北线站厅',12],
 rp:['R02 · 海湾线双侧站台',20],rh:['R02 · 海湾线站厅与南门街连桥',28]
}
function makeWest({T,mesh,box,cyl,groups,labels,begin}){
 const city=readCity(),{levels,lines}=city.stationIndex
 const red=levels.get('west'),green=levels.get('west-g'),hub=red
 const west=city.getBuilding('infill-0638')
 if(red.island||green.island||!west||red.facing.z!==-1||red.stairSide!==-1)
   throw Error('西关站或骑楼地块已改变，请重新测绘。')
 const layer=id=>{
   const [name,offset]=names[id]
   begin(name,offset)
   groups.at(-1).id=id
 }
 function sign(s,x,y,z,w,h,angle=0,bg=palette.ink,fg=palette.porcelain,flat=false){
   labels.push({g:groups.length-1,s,x:x-225,y,z:z-99,w,h,angle,bg,fg,flat})
 }
 function beam(color,a,b,w,d=w){
   const delta=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
   const geo=new T.BoxGeometry(w,delta.length(),d)
   geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
   mesh(geo,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
 }
 function tree(x,y,z,h=4){
   cyl('865a40',x,y+h*.3,z,h*.04,h*.6,h*.028,8)
   for(let i=0;i<6;i++){
     const t=i*2.4+x+z,r=i? h*.22:0
     const a=Math.cos(t)*r,b=Math.sin(t)*r
     if(i)beam('865a40',[x,y+.3*h,z],[x+a,y+.59*h,z+b],h*.029)
     mesh(new T.DodecahedronGeometry(h*(i?.23:.265),0).scale(1,.92,1),
       ['95ab60','90aa68','6d934f','7c9856','698b5c','a6b865'][i],x+a,y+h*(i?.57+.025*i:.775),z+b,t)
   }
 }
 function person(x,y,z,c='ae5134',ry=0){
   const head='b27c56',skin='f0bd8c',coat='304845'
   for(const s of [-1,1]){
     const dx=Math.cos(ry)*s*.096,dz=-Math.sin(ry)*s*.096
     beam(coat,[x+dx,y+.07,z+dz+s*.11],[x+dx,y+.8,z+dz],.127,.14)
     beam(c,[x+dx*2.15,y+1.22,z+dz*2.15],[x+dx*2.5,y+.84,z+dz*2.5-s*.13],.12)
   }
   cyl(c,x,y+1,z,.211,.64,.185,9)
   cyl(skin,x,y+1.454,z,.154,.278,.16,10)
   cyl(c==='ae5134'?head:coat,x,y+1.583,z,.169,.132,.135,10)
 }
 const kit={T,city,red,green,hub,west,layer,box,cyl,mesh,beam,sign,tree,person,p:palette,StationEntry,RailSection}
 for(const build of [require('./site.cjs'),require('./rail.cjs'),require('./core.cjs'),require('./arcade.cjs'),
   require('../../../src/render/buildings/special/wanxinli/base.js'),
   require('../../../src/render/buildings/special/wanxinli/hall.js')])build(kit)
 const dial=require('./belfry.cjs')(kit)
 const machine=require('./mechanism.cjs')(kit)
 // Sample both tracks in world coordinates for the independent north-up drawing.
 const track=(st,u,v)=>lines.get(st.lineId).at(st.s+u,v)
 const {stairV,start,end}=RailSection.station
 let ur=0,ug=0
 for(let i=0;i<5;i++){
   ur+=track(green,ug,0).x-track(red,ur,0).x
   ug+=track(red,ur,0).z-track(green,ug,0).z
 }
 const cross=track(red,ur,0),crossG=track(green,ug,0)
 if(Math.hypot(cross.x-crossG.x,cross.z-crossG.z)>.001)throw Error('红绿线交点未收敛')
 const stop=st=>{
   const route=lines.get(st.lineId),i=route.stations.indexOf(st)
   const deck=st.y+RailSection.profile.platform,h=st.hallHeight
   const v=st.side*stairV
   const pos=(u,v,y)=>{const pt=track(st,u,v);return [pt.x,y,pt.z]}
   const stairs=[pos(0,st.side*3.3,deck),pos(end+.73,st.side*4.31,deck),
     pos(end+.73,v,deck),pos(end,v,deck),pos(start,v,h),pos(st.exitOffset,v,h),pos(st.exitOffset,st.side*6.74,h)]
   const rails=[-1,1].map(side=>Array.from({length:69},(_,k)=>pos(k-34,side*1.36,st.y)))
   return {stairs,rails,x:st.x,z:st.z,rail:st.y,deck:st.y+RailSection.profile.platform,hall:st.hallHeight,
     before:route.stations[i-1].name,after:route.stations[i+1].name}
 }
 return {dial,machine,cross:[cross.x,cross.z],red:stop(red),green:stop(green),shaft:hub.shaft,street:StationEntry.street,entry:hub.entrance,
   district:city.districtAt(hub.entrance.x,hub.entrance.y).name,base:[225,99]}
}
module.exports={makeWest}
