'use strict';
const fs=require('node:fs'),path=require('node:path'),T=require('../../../vendor/three.min.js');
const out=path.resolve(__dirname,'../../../output/stations');
if(!fs.existsSync(path.join(out,'map.json')))require('./survey.cjs');
const {sites:map,context,network,entries}=require(path.join(out,'map.json'));
const architecture=require('../skyline/model.cjs'),neighbourhood=require('../skyline/context.cjs'),glb=require('../skyline/glb.cjs');
const stationModel=require('./kit.cjs'),platform=require('./platform.cjs'),entry=require('./entry.cjs');
entry.coast=require('./coast.cjs');
entry.old=require('./haijiao.cjs');
entry.luwan=require('./luwan.cjs');
entry.qilou=require('./qilou.cjs');
const write=(p,data)=>fs.writeFileSync(path.join(out,p),data);
fs.mkdirSync(path.join(out,'models'),{recursive:true});
const {createCanvas}=require('@napi-rs/canvas');
const StationDiagram=require('../../../src/render/transit/rail/diagram.js');
fs.mkdirSync(path.join(out,'线路图'),{recursive:true});
const maps={};
for(const {id,hub,name} of entries){
  if(id!==hub)continue;
  const canvas=createCanvas(1200,960);
  StationDiagram.paint(canvas.getContext('2d'),network,id,canvas.width,canvas.height);
  maps[id]=canvas.toBuffer('image/png');
  write('线路图/'+name+'.png',maps[id]);
}
const sites=require('./designs.cjs').map(([id,title,place,copy,materials,main,trim,glass],i)=>{
  const s={...map.find(h=>h.id===id),title,place,copy,materials,main,trim,glass};
  if(!s.name)throw Error(id+' missing in map');
  const {batches,signs,diagram}=stationModel(T,s,architecture,platform,entry);
  let xyz=[Infinity,Infinity,Infinity],end=xyz.map(v=>-v);
  for(const b of Object.values(batches)){
    for(let j=0;j<b.p.length;j++){
      const d=j%3;
      xyz[d]=Math.min(xyz[d],b.p[j]);end[d]=Math.max(end[d],b.p[j]);
    }
  }
  s.roof=end[1];s.w=end[0]-xyz[0];s.d=end[2]-xyz[2];
  s.centre=end.map((a,i)=>(a+xyz[i])/2);
  s.dir=Math.abs(s.facing.x)>.707?s.facing.x>0?'E':'W':s.facing.z>0?'S':'N';
  s.file=String(i+1).padStart(2,'0')+'-'+s.name+'.glb';
  s.boards=signs;s.diagram=diagram;
  write('models/'+s.file,glb(s,batches,null,{...diagram,png:maps[id]}));
  return s;
});
write('models/sites.json',JSON.stringify(sites,null,2));
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8');
write('说明.md',read('README.md'));
const panels=Object.fromEntries(sites.map(({id})=>[id,maps[id].toString('base64')]));
const payload=[read('../../../vendor/three.min.js'),'const panels='+JSON.stringify(panels)+', sites='+JSON.stringify(sites)+', cityData='+JSON.stringify(context)+';',
  ...Object.entries({architecture,neighbourhood,glb,stationModel,platform,entry,label:require('./label.cjs')}).map(([name,fn])=>'const '+name+'='+fn+';'),'entry.old='+entry.old+';entry.coast='+entry.coast+';entry.luwan='+entry.luwan+';entry.qilou='+entry.qilou+';',read('viewer.js')];
write('潮湾地铁站.html',read('view.html').replace('/*MODELS*/',()=>payload.join('\n')));
console.log('Built',sites.length,'station exteriors in',out);
