// 同一套拱廊、拱顶、翼楼也用于测绘页。游戏只装配建筑，轨道和站厅由各自车站维护。
function wanxinliBuilding(city,cityPart){
  const T=THREE,{frame}=TIDE_KIT;
  const p={ivory:'f6e5c4',porcelain:'fffae6',pine:'174841',jade:'34766a',tile:'245b55',
    gold:'dba355',brass:'b87843',ochre:'d99349',clay:'b95138',wood:'8e4f37',ink:'173934',
    glass:'9edade',deep:'2b5553',mint:'8da788',light:'ffda90',stone:'ccaf8b',peach:'efb279'};
  const shell=landmarkKit('湾心里','西关站 · 骑楼街市',p,cityPart);
  const {root,parts,part,layer,box,mesh,beam,cyl,sign}=shell;
  const red=city.stationIndex.levels.get('west'),green=city.stationIndex.levels.get('west-g');
  const leaf=new T.DodecahedronGeometry(1);
  function tree(x,y,z,h){
    cyl(p.wood,x,y+h*.32,z,h*.044,h*.64,h*.03,8);
    for(let i=0;i<6;i++){
      const a=i*2.4+x+z,r=i?.22*h:0,t=h*(i?.223:.273);
      shell.batch.piece(leaf,frame(x+Math.cos(a)*r,y+h*(i?.58+i*.025:.78),z+Math.sin(a)*r,a)
        .scale(new T.Vector3(t,t*.92,t)),[0x95ab60,0x90aa68,0x6d934f,0x7c9856,0x698b5c,0xa6b865][i]);
    }
  }
  const kit={T,p,box,cyl,mesh,beam,sign,tree,part,parts,layer,red,green,city,live:true};
  wanxinliHall(kit);
  wanxinliSouth(kit);
  shell.store();
  wanxinliArcade(kit);
  wanxinliClock(kit);
  wanxinliConcourse(shell.batch,city.getBuilding(city.stationIndex.hubs.get('west').buildingId));
  // A public passage around the outside of the stair connects both R entrances.
  const y=red.hallHeight;
  for(let j=0;j<26;j++){
    const z=85+(j+.5)*9.5/26;
    box(j%2?'c69357':'d6a669',231,y+.007,z,2,.014,.36);
    box(p.pine,231.89,y+.52,z,.06,1.04,.055);
  }
  for(const h of [.22,1.04]){
    box(p.brass,231.89,y+h,89.75,.086,.08,9.5);
    for(const z of [85.06,94.44])box(p.pine,231,y+h,z,1.86,.08,.08);
  }
  for(const z of [85.06,94.44]){
    box(p.jade,230.96,y+.51,z,1.87,1.02,.087);
    cyl(p.brass,231.84,y+1.28,z,.082,.58);
    cyl(p.light,231.84,y+1.69,z,.154,.36);
  }
  box(p.pine,229.87,25.73,86,.122,.544,1.86);
  sign('检修梯　→',229.8,25.73,86,1.81,.488,-Math.PI/2);
  box(p.ink,230.24,25.73,93.71,.23,.544,1.62);
  sign('钟楼检修口',230.36,25.73,93.71,1.58,.48,Math.PI/2);
  // Ribbed entrance sidelights flank the standard door leaf at x=203.5.
  for(const s of [-1,1]){
    box(p.jade,203.5+s*1.077,1.27,80.13,.848,2.38,.18);
    box(p.glass,203.5+s*1.077,1.34,80.011,.71,1.85,.037);
    for(const v of [-1,0,1])box(p.brass,203.5+s*1.077+.224*v,1.34,79.981,.029,1.9,.046);
  }
  part('brokenTea',null,()=>{
    for(let i=0;i<24;i++){
      const a=i*2.4,r=.19+i*.054;
      mesh(new T.CylinderGeometry(.237,.163,.041,5,1,false,0,1.46),i%4?p.porcelain:p.jade,
        205.78+Math.cos(a)*r,6.57+i%3*.008,89+Math.sin(a)*r,a,.095);
    }
  });
  shell.finish();
  return {root,parts};
}
