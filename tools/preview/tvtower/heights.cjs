// Draw the three highest standard crowns on one ground line, using the production roof rules.
module.exports=({layer,box,cyl,sign})=>{
 const {run}=require('../../checks/replay.cjs').open(require('node:path').resolve(__dirname,'../../..'))
 const survey=run(`({
  count:CITY3D.allBuildings.length,
  buildings:FacadeLayout.buildings(CITY3D).map(b=>{
   const kind=skylineFeature(b),mast=roofMast(b,kind)
   return {name:b.name,id:b.id,w:b.w,roof:b.height,kind,top:b.height+(mast?mast.base+mast.h+.21:0)}
  }).sort((a,b)=>b.top-a.top).slice(0,3),steps:observationSteps
 })`)
 layer('heights')
 const ink='#12364c',glass='#568094',trim='#dadacb'
 for(const [i,b] of survey.buildings.entries()){
  const x=-36*(i+1)
  for(let j=0;j<b.roof/3.2-.01;j++){
   const w=b.w-2*Math.min(3,Math.floor(j/7))
   box(glass,x,3.2*j+1.6,0,w,3.2,w)
   box(trim,x,3.2*j+.2,0,w+.1,.42,w+.1)
   for(let k=1;k<8;k++)box('#aec4c5',x+w*(k/8-.5),3.2*j+1.6,w/2,.11,3.2,.14)
  }
  let y=b.roof
  if(b.kind==='landmark')for(const [factor,h] of survey.steps){
   const w=(b.w-6)*.84*factor
   box(ink,x,y+h/2,0,w,h,w);box(trim,x,y+.17,0,w+.15,.34,w+.15);y+=h
  }
  cyl(ink,x,(y+b.top)/2,0,.27,b.top-y)
  sign(b.name,x,-5,0,25,5.3,0,ink)
  sign(b.top.toFixed(2)+' m',x,b.top+5,0,23,5.7,0,ink)
 }
 box(ink,-53,-.35,0,152,.67,3)
 sign('中央电视塔',0,-5,0,26,5.3,0,'#a53c22')
 const {tip}=require('./levels.cjs')
 sign(tip+' m',0,tip+5,0,20,5.7,0,'#a53c22')
 for(let i=0;i<24;i++)box('#9e573a',-36+1.5*i,survey.buildings[0].top,0,.9,.18,.18)
 return survey
}
