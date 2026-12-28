// 从现行城市方案及同源的建筑几何提取九座楼。只读，不加载游戏运行环境。
'use strict';
const fs=require('fs'),path=require('path');
const root=process.env.PROJECT||process.cwd(),join=path.join,at=s=>require(join(root,s)),T=at('vendor/three.min.js');
const out=process.env.TMPDIR_PRESS||join(__dirname,'../proof/sectionwork');
fs.mkdirSync(out,{recursive:true});
const sd=name=>at('tools/preview/skyline/'+name+'.cjs');
const defs=sd('designs'),keys=defs.map(([,k])=>k);
const a=at('src/worldgen/buildings/special/skyline/draft.js');
const read=n=>JSON.parse(fs.readFileSync(join(out,n+'.json'),'utf8'));
const save=(p,q)=>fs.writeFileSync(join(out,p+'.json'),JSON.stringify(q));
const plans={
 exchange:[1,7,8,15,27,28,34,37,38,39,40],dawn:[1,14,15,16,21,25,28],
 galaxy:[1,16,17,18],iron:[1,8,9,10,15,22],civic:[1,14,15,16,17,18,19,20],
 bay:[1,5,22,23,24,32,33,34],gate:[1,5,18,19,20,21,24],marine:[1,2,5,8,14,16,17,20],moon:[1,4,5,7,9,10,11,12]
};
function survey(){
 const city=at('tools/checks/city.cjs').city();
 const fields='id name production landmark height x0 y0 w d floorCount floorHeight design skyline entrance'.split(' ');
 save('live',city.allBuildings.map(b=>Object.fromEntries(fields.map(k=>[k,b[k]]))));
 for(const [id,key] of defs){
   const b=city.getBuilding(id),p=SkylinePlan.get(b);
   save(key,{site:p.site,levels:b.floors.map((r,i)=>SkylinePlan.layout(b,i)),skyEntry:b.skyEntry});
 }
}
function write(k,name,interior=false){
 const fd=fs.openSync(join(out,'sky_'+name+'.bin'),'w');
 // 将建模器的线性颜色写回 sRGB。表皮在远景图中保留反射色，内部图仅保留低窗台。
 function channel(v){return Math.round(255*Math.max(0,Math.min(1,v<.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)));}
 for(const [finish,{p,i,rgb,light}] of Object.entries(k.batches)){
  let mode=finish==='glass'?(interior?2:4):(finish==='light'?5:0);
  const raw=new Float32Array(i.length/3*11);let n=0;
  for(let f=0;f<i.length;f+=3){
    for(let j=f;j<f+3;j++){const t=i[j]*3;raw[n++]=p[t];raw[n++]=p[t+1];raw[n++]=p[t+2];}
    const t=i[f]*3;
    raw[n++]=(channel(rgb[t])<<16)+(channel(rgb[t+1])<<8)+channel(rgb[t+2]);
    raw[n++]=mode;
  }
  fs.writeSync(fd,raw);
 }
 fs.closeSync(fd);
}
const round=x=>typeof x==='number'?+x.toFixed(4):x;
const argv=process.argv.slice(2);
if(argv.includes('survey')||!fs.existsSync(join(out,'exchange.json')))survey();
const jobs=argv.filter(k=>keys.includes(k));
const pl={};
for(const [id,key,title,degree,desc,palette]of defs){
 const {site:s,levels}=read(key);
 let facade;
 function build(){
    const kit=a.model(T,s);
    a.facades[key](kit,s);a.street(kit,s,a.layout);
    return kit;
 }
 const part=m=>Object.fromEntries('name type x z w d a'.split(' ').map(p=>[p,m[p]]));
 pl[key]={id,name:s.name,street:s.street,dir:s.dir,x:s.x,z:s.z,w:s.w,d:s.d,h:s.roof,palette,
  levels:levels.map((p,i)=>({title:p.name,tag:p.floor.label,bottom:p.floor.y,h:p.floor.height,
     entry:p.entry.map(part),cores:p.cores.map(part),zones:p.zones.map(part),
     outlines:p.parts.map(({loop})=>loop),decks:p.decks}))};
 if(jobs.length&&!jobs.includes(key))continue;
 const model=build();
 write(model,key);
 const floors=plans[key];
 for(const f of floors){
   const suite=a.model(T,s),p=levels[f-1];
   a.fittings(suite,s,p);write(suite,key+'_'+f,true);
 }
 console.log(key,s.name,levels.length,'层',floors.length,'张室内模型');
}
fs.writeFileSync(join(out,'nine.json'),JSON.stringify(pl,(p,v)=>round(v)));
