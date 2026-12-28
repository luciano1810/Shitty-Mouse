'use strict';
const fs=require('node:fs'),path=require('node:path');
const T=require('../../../vendor/three.min.js');
const city=require('../../checks/city.cjs').city();
const {sites,context}=require('./site.cjs')(city,require('./designs.cjs'));
const architecture=require('./model.cjs'),neighbourhood=require('./context.cjs');
const out=path.resolve(__dirname,'../../../output/skyline');
const write=(name,body)=>fs.writeFileSync(path.join(out,name),body);
const models=Object.fromEntries(sites.map(s=>[s.key,require('./'+s.key+'.cjs')]));
fs.mkdirSync(path.join(out,'models'),{recursive:true});
const schedule={};
for(const [index,s] of sites.entries()){
  const k=architecture(T,s);
  models[s.key](k,s);
  require('./street.cjs')(k,s,require('./layout.cjs'));
  schedule[s.name]=require('./schedule.cjs')(s,k.plans);
  let height=0;
  for(const {p} of Object.values(k.batches))
    for(let i=1;i<p.length;i+=3)height=Math.max(height,p[i]);
  s.top=+height.toFixed(2);
  s.file='models/'+String(index+1).padStart(2,'0')+'-'+s.name+'.glb';
  write(s.file,require('./glb.cjs')(s,k.batches));
}
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const source=Object.entries(models).map(([key,fn])=>key+':'+fn.toString()).join(',\n');
const embed=value=>JSON.stringify(value,(_k,v)=>typeof v==='number'?+v.toFixed(4):v);
const html=read('view.html').replace('/* BUILD */',()=>[
  read('../../../vendor/three.min.js'),
  'const sites='+embed(sites)+', mapData='+embed(context)+';',
  'const architecture='+architecture+', neighbourhood='+neighbourhood+';',
  ...['programme','layout','street','joinery','fittings','routes','glb'].map(name=>'const '+name+'='+require('./'+name+'.cjs')+';'),
  'const models={'+source+'};',read('viewer.js')
].join('\n'));
write('潮湾市九座地标.html',html);
write('潮湾市九座地标-逐层方案.html',html.replace("else show('all');","else show('floor',0);"));
write('models/floor-plans.json',JSON.stringify(schedule,null,2)+'\n');
write('models/sites.json',JSON.stringify(sites,null,2)+'\n');
console.log(out);
