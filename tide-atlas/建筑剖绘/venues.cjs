// 读取与城市共用的建筑尺寸、楼板和门窗，输出剖视图绘制用的三角面。
// 不修改地图文件。以米为单位，y 向上，x 向东，z 向南。
'use strict';
const fs=require('fs'),path=require('path');
const dir=process.env.PROJECT||process.cwd(),out=process.env.TMPDIR_PRESS||path.join(__dirname,'../proof/sectionwork');
const load=n=>require(path.join(dir,n)),src=n=>fs.readFileSync(path.join(dir,n+'.js'),'utf8');
const file=k=>path.join(out,k);
const city=load('tools/checks/plans.cjs'),T=global.THREE;
const scope=(n,id)=>new Function([n].flat().map(k=>src(k)).join('\n')+'\nreturn '+id)();
const render='src/render/',bld=render+'buildings/',spec=bld+'special/';
const take=(n,id)=>global[id]=scope(n,id);
take(render+'form','FORM3');
take(bld+'shared/kit','TIDE_KIT');
take(bld+'shared/landmark','landmarkKit');
const noop=()=>{},assets={asset:()=>({fragments:[]}),bounds:noop};
const contacts=new Proxy({room:()=>({cover:noop,add:noop,object:noop,wall:noop}),bounds:()=>({}),wall:noop,bayFixture:noop,cityPart:noop},{get:(ob,k)=>ob[k]||noop});
Object.assign(global,{clamp:(v,l,h)=>Math.min(Math.max(l,v),h),SURFACE3:{apply:x=>x,codes:{}},CITYPARTS:assets,CONTACT3:contacts});
const {Kit,branch}=TIDE_KIT,F=TIDE_MARINA_FORM;
function hex(c){return typeof c==='string'?parseInt(c.replace(/^#/,''),16):c;}
Kit.prototype.piece=function(g,m,c,kind='stone'){
 if(kind==='shadow'||!g)return;
 const finish=kind==='glass'?2:kind==='tint'?6:kind==='emit'?5:0;
 (this.root.__pen??=[]).push([g,this.matrix.clone().multiply(m),hex(c),finish]);
};
Kit.prototype.sign=function(x,y,z,w,h,title,sub='',yaw=Math.PI,bg='#153646',fg='#fbefdd',accent='#c68b42',pitch=0){
 if(bg)this.box(x,y,z,w,h,.013,hex(bg),'metal',yaw,pitch);
 if(accent&&bg)this.at(x,y,z,yaw,()=>this.box(0,h*.47,.009,w,h*.05,.01,hex(accent),'metal'),pitch);
 return new T.Group();
};
Kit.prototype.finish=function(){return this.root};
const defs='src/worldgen/buildings/';
for(const [path,name] of [
 ['shared/openings','verticalOpenings'],['special/marina/facade','MarinaFacade'],
 ['special/airport/envelope','TerminalEnvelope'],['special/airport/carousel','TerminalCarousel']
])take(defs+path,name);
take('src/sim/physics/contact','ContactMath');
for(const k of ['slabPanels3','slabBox3'])take('src/sim/physics/slabs',k);
global.PartIndex={recordPanel:()=>({})};
const unit=new T.Matrix4();
const data=(key,o)=>fs.writeFileSync(file(key+'.json'),JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(6):v));
function exportScene(key,root,only=()=>true,view=unit){
 const handle=fs.openSync(file('ven_'+key+'.bin'),'w'),max=11*48000;
 const cells=new Float32Array(max),v=new T.Vector3(),m=new T.Matrix4(),xyz=new Float32Array(9);
 let n=0,count=0,damages=0;
 function flush(){fs.writeSync(handle,cells.subarray(0,n));n=0;}
 function leaf(g,world,col=0x7f9989,kind=0){
  const p=g.attributes.position,idx=g.index?.array;
  if(!p)return;
  const a=new Float32Array(3*p.count);
  if(!Number.isFinite(col))throw new Error('Colour '+col);
  for(let i=0;i<p.count;i++)v.fromBufferAttribute(p,i).applyMatrix4(world).toArray(a,3*i);
  for(let j=0;j<(idx?.length??p.count)-2;j+=3){
   for(let i=0;i<3;i++){
    const q=(idx?idx[i+j]:i+j)*3;
    xyz[3*i]=a[q];xyz[3*i+1]=a[q+1];xyz[3*i+2]=a[q+2];
   }
   if(!Number.isFinite(xyz.reduce((s,t)=>s+t,0))){damages++;continue;}
   cells.set(xyz,n);n+=9;cells[n++]=col;cells[n++]=kind;count++;
   if(n===max)flush();
  }
 }
 root.updateMatrixWorld(true);
 function visit(obj){
  if(!only(obj)||!obj.visible)return;
  const mat=view.clone().multiply(obj.matrixWorld);
  if(obj.__pen)for(const [g,p,c,s]of obj.__pen)leaf(g,m.multiplyMatrices(mat,p),c,s);
  if(obj.isMesh&&!obj.__skip)leaf(obj.geometry,mat,obj.name==='足球场草皮'?0x72a25f:obj.material?.color?.getHex()??0xb2c9bc,obj.material?.transparent?2:0);
  obj.children.forEach(visit);
 }
 visit(root);flush();fs.closeSync(handle);console.log(key,count,'triangles',damages?'invalid '+damages:'');
}
function by(kind){return city.allBuildings.find(b=>b.design===kind||b[kind]);}
function kit(root,label,x=0,y=0,z=0,a=0){return new Kit(branch(root,label,x,y,z,a),0);}
function survey(b){
 const floors=b.floors.map((floor,i)=>{
  const p=FloorPlans.generate(b,i),o={};
  for(let k of ['level','floorY','ceilY','tenant','x0','y0','x1','y1','entryDeck','stairs','walls','program','title','core','wayfinding','voids','windows','doors'])o[k]=p[k];
  o.objs=(p.objs||[]).map(v=>Object.fromEntries(Object.entries(v).filter(([k,t])=>typeof t==='string'||typeof t==='number')));
  return o;
 });
 return {name:b.name,core:b.core,x:b.x0,z:b.y0,w:b.w,d:b.d,floors};
}
function stadium(){
 const jt=spec+'jinghu/';
 const api=scope(['complex','stadium','stadium-skin','stadium-bowl','interior'].map(q=>jt+q),'{jinghuComplex,jinghuInterior}');
 const f=JinghuForm;
 for(const park of [false,true]){
  const b=city.getBuilding(park?JinghuSite.garage:JinghuSite.stadium);
  const base=api.jinghuComplex(city,park,contacts,{});
  const root=base.root,key=park?'parking':'stadium';
  const json=survey(b);
  for(const [l,lv]of b.floors.entries()){
   const p=FloorPlans.generate(b,l),g=branch(root,'陈设 '+l,0,p.floorY,0);
   p.fittings??=[];p.slabs??=[];p.ceiling??=[];
   api.jinghuInterior(p,g,contacts,{geos:[]});
  }
  exportScene(key,root);
  data('ven_'+key,json);
 }
 data('pitch',{origin:f.world(0,0),angle:f.angle,outline:f.outline,ground:f.lower,gates:f.gates,field:f.field,grass:f.grass,stands:f.sections,steps:f.entryFlights,express:f.expressFlights,stairs:f.stairs,teamFlights:f.teamFlights,doors:f.streetDoors,link:JinghuSite.link});
}
function marina(){
 const ma=spec+'marina/';
 for(const name of ['skin','hall','gateway'])take(ma+name,'TIDE_MARINA_'+name.toUpperCase());
 const G=take(ma+'garden','MarinaGardenView'),ext=take(ma+'exterior','MarinaExterior');
 const garden=scope(ma+'glasshouse','railGarden')(assets,noop);
 const arcade=scope('src/content/marina/arcade','marinaArcade')(noop);
 const root=new T.Group(),shell=branch(root,'帆影汇',F.x0,0,F.y0),owners=[];
 TIDE_MARINA_SKIN.build(shell,()=>({}),noop);
 const cover=new Kit(shell,0);
 const add=g=>ext.addGate(g,cover,shell,assets);
 for(const g of F.gates)if(!g.inside)add(g);
 add({x:F.streetX-F.x0,z:F.streetZ-F.y0,role:'street',width:6,side:'N',level:0});
 G.build(shell);
 TIDE_MARINA_GATEWAY.build(shell,owners,assets);
 garden.build(shell,owners);
 TIDE_MARINA_HALL.build(root,owners,{assets,contacts,arcade});
 const b=by('marina'),json=survey(b);
 data('ven_port',json);data('port_form',F);
 exportScene('port',root);
 const interiors=new T.Group();
 const room=new Function(src(ma+'interior').replace('return {shell,fitOut','return {slab,shell,sails,shopTrims,fitOut')+';return marinaInterior;')()({contacts,market:{partition:noop}});
 for(const [l,lv]of b.floors.entries()){
  const p=FloorPlans.generate(b,l),k=kit(interiors,'商场'+l,0,p.floorY,0),v={pos:[],nor:[],col:[],uv:[]};
  p.slabs=[];
  const batch={box:(c,w,h,d,x,y,z,fin,ry,rx,rz)=>k.box(x,y,z,w,h,d,hex(c),fin,ry,rx,rz),glass:(x,y,z,w,h,d,c,axis)=>k.box(x,y,z,axis?d:w,h,axis?w:d,hex(c),'glass'),fitting:noop,b:{rough:v}};
  room.shell(p,batch);
  room.slab(p,batch,l,verticalOpenings);
  if(l===b.floors.length-1)room.slab(p,batch,l+1,verticalOpenings);
  if(v.pos.length)k.piece(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v.pos,3)),new T.Matrix4(),0xeadfc7,'stone');
 }
 exportScene('portin',interiors);
}

function terminal(){
 const air=spec+'airport/';
 take('src/worldgen/buildings/special/airport/terminal-frame','TerminalFrame');
 take('src/sim/physics/slabs','slabPanels3');
 take(air+'fittings','TIDE_FITTINGS');
 take(render+'vehicles/airframe','TIDE_JET');
 Object.assign(global,{camera:{position:new T.Vector3()},G:{t:0}});
 const structure={portal:noop,pane:(k,l,id,x,w,fn)=>fn(),amenity:(k,type,x,z,w,d,l,h,fn)=>{const o={};k.object(o,()=>fn(o));return o;},aircraft:()=>({jet:{},link:{}})};
 const root=scope(air+'exterior','terminalExterior')({structure,indexBridge:noop,buildPilot:noop}).build(new T.Group(),city);
 root.position.set(0,0,0);root.rotation.set(0,0,0);root.visible=true;
 const b=city.getBuilding(TIDE_SITE.terminal.id);
 data('ven_gate',survey(b));
 exportScene('air',root,obj=>!obj.name.startsWith('候机楼透景')&&obj.name!=='西北服务区');
 const inside=new T.Group(),state=()=>({gates:{},open:false});
 global.boardingGate=()=>({stop:{},closed:{broken:true},step:()=>0});
 // 排版采用固定的旅客厅，不加载动态班次与镜头远近替身。
 const rv=new Function(src(air+'rooms').replace('update(.33);','')+';return terminalRooms')()({contacts,available:()=>false,request:noop,shellWalls:noop,deck:{papers:noop},luggageRide:{arrivals:noop,carousel:noop,scanner:noop},indexFloor:()=>({}),state});
 for(const [l,lv]of b.floors.entries()){
  const p=FloorPlans.generate(b,l);
  p.slabs=[];p.fittings??=[];
  rv.build(branch(inside,'大堂'+l,-p.x0,p.floorY,-p.y0),p);
 }
 exportScene('lounge',inside,obj=>!obj.name.includes('机位关闭')&&!obj.name.includes('远景'));
}
const jobs={stadium,marina,terminal};
const cmd=process.argv.slice(2);
for(const [key,fn] of Object.entries(jobs))if(!cmd.length||cmd.includes(key)){
 try{fn()}catch(e){console.error(key,e.stack.split('\n').slice(0,5).join('\n'));process.exitCode=1;}
}
