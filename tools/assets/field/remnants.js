// 用原场景、原放置和实际损伤流程取景。客厅只拍碎裂与烟散之后的落点。
// views remnants-embers=281 remnants-shop=189
{
  const captures=new THREE.Box3(),partWorld=new THREE.Matrix4();
  function instances(prefix,base){
    const result={};
    R3.scene.traverseVisible(m=>{
      if(!m.isInstancedMesh||!m.count||!m.name.startsWith(prefix))return;
      const kind=m.name.slice(prefix.length).split(':')[0];
      const row=result[kind]??={count:0,low:1e4,high:-1e4};
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,partWorld);
        partWorld.premultiply(m.matrixWorld);
        captures.copy(m.geometry.boundingBox).applyMatrix4(partWorld);
        row.low=Math.min(row.low,captures.min.y-base);
        row.high=Math.max(row.high,captures.min.y-base);
        row.count++;
      }
    });
    return result;
  }
  function lounge(){
    switchFloor(0);
    const closest=(kind,x,z)=>MAP[0].objs.filter(o=>o.kind===kind&&!o.broken)
      .map(o=>({...fixtureCenter(o),o})).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    const sofa=closest('sofa',7.5,53.5),{x,z}=sofa;
    const coffee=closest('coffee',x,z),chair=closest('armchair',x,z);
    const set=[sofa,coffee,chair],lit=[],log=[];
    CITYGAME.goto(x+.959,z-2.56);
    Object.assign(rat,{x:(x+1.44)*TILE,y:(z-2.14)*TILE,vx:0,vy:0,inv:120});
    let out=null;
    function home(){
      look([x+.38,1.208,z-2.33],[x,.305,z],49);
    }
    home();
    drive=()=>{
      Tide.fieldShot='';
      if(frames===8){
        for(const t of set){
          const f=TideFire.light({x:t.x,z:t.z,base:0,scope:'street'},14,false,3,true);
          if(f)lit.push(f);
        }
      }
      for(const a of set)if(!a.dropped&&a.o.charred===1){
        a.dropped=frames;
        log.push([a.o.kind,frames,!!a.o.broken,a.o.hp]);
      }
      if(!out&&set.every(a=>a.dropped)){
        out=frames;
        for(const f of lit)TideFire.extinguish(f);
      }
      if(sofa.dropped===frames-6)Tide.fieldShot=label+'-burst';
      if(frames<229)home();
      else if(frames<249){
        look([chair.x-.29,1.086,chair.z-1.214],[chair.x,.331,chair.z],47);
        if(frames===244)Tide.fieldShot=label+'-chair';
      }else if(frames<268){
        look([x+1.683,1.92,z-2.38],[x,.052,z-.923],64);
        if(frames===263)Tide.fieldShot=label+'-pieces';
      }else look([x+.2,1.665,z-2.62],[x+.531,.255,z-.34],62);
    };
    report=()=>note('residue',{origin:[x,z],log,frame:instances('p3:ash:',0),chips:instances('p3:bits:',0)});
  }
  function shop(){
    if(!CITYGAME.enterBuilding('arcade-113',0))throw Error('bookshop missing');
    CITYACT.listIndoor(CITYGAME.current().plan);
    const target=key=>CITYACT.indoorRecs().find(r=>r.variant.key===key);
    const vinyl=target('vinyl'),catalog=target('catalog'),history=[];
    if(!vinyl||!catalog)throw Error('record or catalogue missing');
    const turn=94;
    function aim(rec,frame){
      const x=rec.px/TILE,z=rec.py/TILE,base=rec.baseY??CITYGAME.floorBaseY();
      const a=rec.rot||0,s=Math.sin(a),f=Math.cos(a);
      const at=(u,h,w)=>[x+u*f+w*s,base+h,z-u*s+w*f];
      const t=Math.max(0,Math.min(1,(frame-23)/30));
      const pos=at(-1.325,0,.77);
      Object.assign(rat,{x:pos[0]*TILE,y:pos[2]*TILE,inv:90,vx:0,vy:0});
      look(at(.419,1.277+t*.66,1.983+t*.759),at(0,.831-t*.755,.131+t*.781),56);
    }
    aim(vinyl,0);
    drive=()=>{
      const rec=frames<turn?vinyl:catalog,t=frames%turn;
      Tide.fieldShot='';
      aim(rec,t);
      if(t===10)CITYDAMAGE.damage(rec,999,false,true);
      const stamp=({7:'whole',21:'air',38:'drop',85:'floor'})[t];
      if(stamp&&frames<turn*2)Tide.fieldShot=label+'-'+rec.variant.key+'-'+stamp;
    };
    post=()=>{
      if(!Tide.fieldShot)return;
      const rec=frames<turn?vinyl:catalog;
      const pieces=instances('wreck:bound-',rec.baseY??CITYGAME.floorBaseY());
      history.push([frames,rec.variant.key,rec.broken,pieces]);
    };
    report=()=>{
      note('fragments',history);
      check(vinyl.broken&&history.some(r=>r[1]==='vinyl'&&r[3].disc?.count===3),'missing loose records');
      check(catalog.broken&&history.some(r=>r[1]==='catalog'&&r[3].card?.count&&
        (r[3].blue?.count||0)+(r[3].red?.count||0)===4),'missing books and cards');
    };
  }
  routes.remnants=angle=>angle==='embers'?lounge():shop();
}
