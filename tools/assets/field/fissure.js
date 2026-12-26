// views panerow-whole-rain=151 panerow-split-rain=46 panerow-out-rain=117 concourseglass-whole-night=94 concourseglass-split-night=60 concourseglass-out-night=103
// views bayseal-first=97 bayseal-tangent bayseal-pair=91 bayseal-other bayseal-break=153 bayseal-back
// views sheetglass-first=86 sheetglass-tangent sheetglass-pair=93 sheetglass-other sheetglass-break=144 sheetglass-back
// views refraction-first=103 refraction-tangent refraction-pair=90 refraction-other refraction-break=208 refraction-back
// views firth-first=92 firth-tangent firth-pair=84 firth-other firth-break=152 firth-back
// views facet-first=25 facet-tangent facet-pair=29 facet-other facet-break=84 facet-back
// views liner-first=27 liner-tangent liner-pair=31 liner-other liner-break=94 liner-back
{
  function testPane(angle,key){
    const gate=['liner','sheetglass','firth','concourseglass'].includes(key);
    const row=['panerow','concourseglass'].includes(key);
    const tent=gate?TIDE_SITE.terminal:TIDE_MARINA_FORM;
    const b=CITY3D.getBuilding(tent.id);
    const target=gate?CityWalls.edge(b,b.x0+(key==='liner'?22:36),b.y0+(key==='liner'?41:0),0):
      TIDE_MARINA.panels(0,b.x1-3,b.y1-3,18).map(q=>q.o||q.owner||q).find(q=>q.pane&&
        Math.min(Math.abs(q.pane.nx),Math.abs(q.pane.nz))>.24&&q.pane.index%5!==0)?.pane;
    if(!target)throw Error('no oblique panel');
    const {cx,cz,nx,nz,x:tx,z:tz}=target,dx=target.dx??nz,dz=target.dz??nx;
    const u=key==='liner'||key==='facet'?.157:-.059,y=gate?1.692:1.334;
    function at(d,h=0,v=0){
      const x=cx+nx*d+dx*(u+v),z=cz+nz*d+dz*(u+v);
      const [a,l]=gate?TerminalFrame.at(x,z):[x,z];
      return [a,y+h,l];
    }
    const [x,,z]=at(2.96,0,-1.81);
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:90,ang:0});
    const p={x:cx+dx*u,z:cz+dz*u,y,base:0};
    const amount={first:1,pair:3,break:15,split:4,out:15}[angle];
    if(amount){
      const hit= CITYBREACH.hit(b,tx,tz,amount,false,true,0,true,{at:p});
      check(hit===(angle==='break'||angle==='out'),'pane damage state');
      CITYBREACH.update();
    }
    const camera={first:[.946,.085,-.165],tangent:[.208,.039,.851],pair:[1.046,.164,.34],
      other:[.437,-.119,-.784],break:[1.937,.235,.377],back:[2.86,.61,-1.1]}[angle];
    if(row)look(at(3.55,-.114,-.74),at(0,-.06,.18),54);
    else look(at(...camera),at(0),angle==='tangent'?41:angle==='back'?61:49);
    report=()=>{
      const rec=BuildingDamage.states.get(b.id),h=rec?.wounds.get(BuildingDamage.key(0,tx,tz));
      const decals=[];
      R3.scene.traverse(m=>{
        const data=m.material?.tidePortal;
        if(data)for(const cut of data.cuts)if(cut.box&&cut.center.w<-13)decals.push([m.name,cut.center.toArray(),cut.extents.toArray()]);
      });
      const preview=gate?AirportSession.preview()?.plan.level:TIDE_MARINA.stats().preview;
      if(row)check(!G.inBuilding,'premature room entry');
      if(row||['refraction','firth'].includes(key)&&angle==='back')check(preview===0,'missing room through broken pane');
      note('glass',{cx,cz,nx,nz,dx,dz,impact:h?.impact,decals,count:rec?.holes.size,preview,rat:[rat.x/TILE,rat.y/TILE]});
      if(['break','back','whole','out'].includes(angle))check(!h&&!decals.length,'leftover glass crack');
      else check(h?.hp&&Math.abs(h.impact.u-u)<.01&&decals.length>0,'no mark on pane');
    };
  }
  routes.panerow=routes.concourseglass=routes.facet=routes.liner=routes.bayseal=routes.sheetglass=routes.refraction=routes.firth=testPane;
}
