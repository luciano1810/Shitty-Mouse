// Exercise production entry geometry and the wayfinding atlas, without the game loop.
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const city=require('../../checks/city.cjs').city();
const THREE=global.THREE=require('../../../vendor/three.min.js');
const root=new THREE.Group(),chunks=[],noop=()=>{};
const Diagram=require('../../../src/render/transit/rail/diagram.js');
const drawings=[];
const globals={THREE,SkylineDraft:global.SkylineDraft,StationDraft:require('../../../src/render/transit/rail/station-draft.js'),
  inkCanvas:createCanvas,TIDE_SITE:global.TIDE_SITE,
  StationEntry:require('../../../src/worldgen/buildings/shared/station-entry.js'),
  MeshKit:require('../../../src/render/kit.js'),SURFACE3:{apply:noop},LIGHT3:{bar:()=>({})},
  CITYPARTS:{current:()=>null,asset:()=>({}),frame:(_,fn)=>fn(),group:(_,fn)=>{fn();return {}},mark:noop,finish:noop},
  StationDiagram:{network:Diagram.network,paint(g,lines,id,w,h){
    Diagram.paint(g,lines,id,w,h);
    drawings.push({id,canvas:g.canvas});
  }}};
const sources=['transit/rail/interior','transit/rail/exterior','world/wayfinding','world/bay-parts','buildings/shared/station-entry'].map(p=>
  fs.readFileSync(path.resolve(__dirname,'../../../src/render/'+p+'.js'),'utf8'));
const {bayParts,StationEntryModel}=vm.runInNewContext(sources.join('\n')+'\n;({bayParts,StationEntryModel})',globals);
const env={...bayParts(root,chunks,noop),city,localSpace:()=>({box:noop}),stationLights:()=>noop};
const {panel}=env;
for(const hub of city.stationIndex.entries){
  const count=drawings.length;
  env.panel=(text,sub,p,dx,dz,...args)=>{
    if(typeof text==='function'&&args[0]<2*args[1]){
      assert(Math.hypot(dx-hub.facing.x,dz-hub.facing.z)<1e-6);
      const at=city.entryLocal(hub,p.x,p.z);
      assert(at.a>1.63&&at.b>4&&at.b<5.51&&p.y>1&&p.y<2);
    }
    panel(text,sub,p,dx,dz,...args);
  };
  StationEntryModel.build(hub,env,noop);
  assert.equal(drawings.length,count+1,hub.id);
  assert.equal(drawings.at(-1).id,hub.hubId||hub.id);
}
env.finishSheet();
const sheets=new Set(drawings.map(d=>d.canvas));
assert.equal(sheets.size,1);
const maps=chunks.filter(c=>sheets.has(c.mesh.material.map?.image));
assert.equal(maps.reduce((n,c)=>n+c.mesh.geometry.index.count,0),19*6);
if(process.argv[2])fs.writeFileSync(process.argv[2],drawings[0].canvas.toBuffer('image/png'));
console.log('Validated',drawings.length,'game entry maps on one atlas.');
