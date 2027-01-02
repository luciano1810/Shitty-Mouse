// Authored in the same metre frame as the street, shore and atlas.
// Fixed details are batched by material. Motion is limited to a few groups.
function buildCoast({CONTACT3,TIDE_FERRY,TIDE_CAPSIZE,TIDE_DISTRICT,inView}){
  const {Kit,branch,PI}=TIDE_KIT;
  const ink=0x173a43,sea=0x087f82,teal=0x43b0ab,pale=0xe7eee5,cream=0xffefc4,
    gold=0xffb436,red=0xea5b3c,steel=0x73868c,deep=0x273941,light=0xffe592;
  const solid=(x,z,w,d,h,yaw=0,disc=false)=>CONTACT3.cityPart(x,z,w,d,0,h,yaw,disc);
  function fixture(k,type,x,z,w,d,h,fn,angle=0){
    return CITYPARTS.group(type,o=>{
      k.object(o,fn);CITYPARTS.bounds(o,x,0,z,w,h,d);
      CONTACT3.cityPart(x,z,w,d,0,h,angle,false,o);
    },'city');
  }
  function ring(k,x,y,z,r,w,c,kind='metal',n=24){
    for(let i=0;i<n;i++){
      const a=(i+.5)*2*PI/n;
      k.box(x+Math.cos(a)*r,y,z+Math.sin(a)*r,w,.014,2*r*Math.tan(PI/n)+.018,c,kind,-a);
    }
  }
  function arch(k,x,z,w,h,text,sub,bg='#135664',collider=solid){
    for(const s of [-1,1]){
      const u=x+s*w/2;
      k.box(u,h*.5,z,.27,h,.34,ink,'metal');collider(u,z,.31,.39,h);
      k.box(u,.33,z,.56,.66,.6,0x939992,'stone');
      k.box(u,h-1.3,z,.29,.24,.36,gold,'emit');
      k.box(u,h+.15,z,.16,.17,.17,red,'emit');
    }
    k.box(x,h-.5,z,w+.52,1.12,.32,ink,'metal');
    for(const s of [-1,1])k.sign(x,h-.51,z+s*.168,w+.27,1.02,text,sub,s<0?PI:0,bg,'#fff2c8','#ffc23a');
    k.box(x,h+.08,z,w+.72,.095,.72,steel,'metal');
  }
  function road(k,points,w,c,y=.028){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i];
      k.box((u+x)/2,y,(z+v)/2,Math.hypot(x-u,z-v)+.04,.012,w,c,'stone',Math.atan2(z-v,u-x));
      k.cyl(u,y,v,w/2,.012,c,'stone');
    }
  }
  function pier(root,p,index,paving){
    const group=branch(root,p.name+' · F'),k=new Kit(group,0);
    const x=p.x,z=p.z,len=z-p.land;
    const [boardX,boardZ]=TIDE_FERRY.place(index);
    if(index){
      // A bare timber landing on the uninhabited shore. No ticket hall,
      // street furniture, destination board or road behind the jetty.
      for(let j=0;j<28;j++)k.box(x,.11,z-(j+.5)*len/28,2*p.half,.1,len/28-.02,j%3?0x986d48:0xad845d,'wood');
      for(const side of [-1,1]){
        const u=x+side*(p.half-.26);
        k.box(u,.035,z-len/2,.24,.22,len,0x594430,'wood');
        for(let j=0;j<=3;j++){
          const v=z-.31-j*(len-.68)/3;
          k.cyl(u,.16,v,.14,1.03,0x634932,'wood');
          for(let n=0;n<3;n++)k.cyl(u,.52+n*.041,v,.152,.035,0xb69961,'matte');
          if(j)k.beam([u,.54,v],[u,.54,v+(len-.68)/3],.036,0xc0ac7b,'matte');
        }
      }
      const a=p.land-.82,b=p.land+.02;
      k.panel([[x-1.715,.01,a],[x-1.715,.14,b],[x+1.715,.14,b],[x+1.715,.01,a]],
        [0,1,0],.04,0xb39366,'wood');
      k.finish(paving);return group;
    }
    // A flush sill at the indoor boarding gates. Use the very same rise as
    // walkHeightAt, including the first 1.5 m, not a raised box over the door.
    const boarding=(a,b)=>TIDE_SITE.marina.surface(x,a)??b;
    const start=p.land+1.5,flat=z-start;
    k.box(x,.087,z-flat/2,11.98,.124,flat,ink,'metal');
    for(let i=0;i<48;i++){
      const a=p.land+len*i/48,b=p.land+len*(i+1)/48,c=i%3?0xb6885d:0xbb946d;
      const plank=(u,v)=>{
        const h=boarding(u,.16)-.014,H=boarding(v,.16)-.014;
        k.panel([[x-6,h,u],[x-6,H,v],[x+6,H,v],[x+6,h,u]],[0,1,0],.028,c,'wood');
      };
      if(a<start&&b>start){plank(a,start);plank(start,b);}
      else plank(a,b);
    }
    // A freely passable centreline, with yellow tactile edging at the lip.
    for(const s of [-1,1]){
      k.box(x+s*2.94,.16,z-flat/2,.09,.004,flat,gold,'matte');
      for(let j=0;j<3;j++){
        const a=x+s*4.05,b=j===2?p.land+2.41:z-3.8-j*4;
        k.cyl(a,.54,b,.123,.81,ink);k.cyl(a,.92,b,.17,.12,pale);
        solid(a,b,.29,.29,1);
        if(j===1){
          k.cyl(a,2,b,.055,3.3,steel);
          LIGHT3.fixture(group,a,3.28,b,LIGHT3.downlight(3.28-.16,.29),7.4,true,1.19);
          k.cyl(a,3.56,b,.24,.47,light,'emit');k.cyl(a,3.85,b,.37,.13,sea);
          k.box(a,2.53,b,1.43,.78,.126,ink,'metal');
          for(const side of [-1,1])k.sign(a,2.53,b+side*.07,1.38,.73,'F  客轮','FERRY',side<0?PI:0);
        }
      }
      for(let j=0;j<2;j++){
        const a=x+s*3.96,b=z-6.67-j*4.1;
        fixture(k,'bench',a,b,.72,2.4,.88,()=>{
          k.box(a,.54,b,.62,.12,2.4,0x805337,'wood');
          k.box(a+s*.29,.78,b,.1,.44,2.4,0xb58a54,'wood');
          for(const e of [-.84,.84])k.box(a,.34,b+e,.48,.4,.1,steel,'metal');
        });
      }
      k.cyl(x+s*4.98,.37,z-.55,.23,.64,ink);
      k.cyl(x+s*4.98,.65,z-.55,.27,.14,gold);solid(x+s*4.98,z-.55,.54,.54,.71);
      k.box(x+s*3.88,.16,z-.34,3.88,.004,.34,gold,'matte');
    }
    ring(k,boardX,.155,boardZ,1.48,.15,gold,'emit');
    k.box(boardX,.16,boardZ,1.78,.004,.069,cream);
    for(const d of [-1,1])k.box(boardX+d*.25,.16,boardZ+.34,.64,.004,.095,cream,'metal',-d*.6);
    k.finish(paving);return group;
  }
  const root=new THREE.Group();root.name='潮湾 · 东部海岸';
  const paving=Treads.layer(),campus=Treads.layer();
  const docks=TIDE_SITE.ports.map((p,i)=>pier(root,p,i,paving)),ship=TIDE_FERRY_ART.build(root,TIDE_FERRY,TIDE_CAPSIZE,inView,Treads.layer());
  const plantCover=[];
  function prepareCover(eye,view){
    if(!eye?.isPerspectiveCamera||Math.abs(eye.position.x-TIDE_SITE.plant.gate[0])>93||
       Math.abs(eye.position.z-115)>77||TIDE_DISTRICT.gone()||TIDE_DISTRICT.show()?.age>0)return;
    for(let g=root;g;g=g.parent)if(!g.visible)return;
    for(const {box,owner,parent} of plantCover){
      if(!parent.visible||owner.broken||box.containsPoint(eye.position)||!view.intersectsBox(box))continue;
      VISIBILITY3.detailWall(box);
    }
  }
  const parts={plantCover,Kit,branch,PI,ink,sea,teal,pale,cream,gold,red,steel,deep,light,fixture,ring,arch,road,campus};
  const station=plantModel(root,parts,TIDE_DISTRICT,CONTACT3),island=islandModel(root);
  function draw(eye,water,panorama){
    const t=G.t,b=TIDE_FERRY.boat();
    const close=(x,z,r)=>(x-eye.x)**2+(z-eye.z)**2<r*r;
    for(let i=0;i<docks.length;i++){
      const p=TIDE_SITE.ports[i];docks[i].visible=close(p.x,p.z,240);
    }
    ship(b,close(b.x,b.z,365),eye,t,water);
    const landscape=(x,z,r)=>panorama||close(x,z,r);
    station(t,landscape);island(landscape);
  }
  return {root,draw,paving,campus,prepareCover};
}
