// Field notes and the cockpit use the same four fictional switch codes.
// Only the reader's collection and each door's travel survive a room rebuild.
const TIDE_DECK=(()=>{
  const {Kit,branch,PI}=TIDE_KIT;
  const t=TIDE_SITE.terminal,base=-TIDE_T1.drop;
  const keys=['M8','K2','F3','R5'];
  const notes=[
    ['候机咖啡单背面','滑行','有了动力，按 M8 接管方向。','W 前进，S 刹车。弯道用 A / D。'],
    ['廊桥交班条','脱桥','先按 K2，收回贴着舱门的廊桥。','桥还在动时，其他按钮都没反应。'],
    ['机尾杂志夹页','起飞','跑道上的速度条进入绿色区，','按 F3 才能让飞机飞起来。'],
    ['值机柜台的便签','点火','R5 让安静的机坪响起来。','它只认已经脱桥的飞机。']
  ];
  const spots=[
    {key:3,x:8.08,z:16.32},{key:3,x:39.96,z:16.32},
    {key:0,x:28.41,z:30.34}
  ];
  for(const g of TIDE_T1.gates){
    spots.push({key:1,x:g.x+.89,z:51.25,gate:g.id},
      {key:2,x:g.axis+.43,z:82.08,gate:g.id});
  }
  function state(id){
    const decks=TIDE_AIRPORT.state().decks;
    return decks[id]??={open:false,k:0,when:-10};
  }
  function inHall(){
    return G3.started&&TIDE_FRAME.inside()&&G.inBuilding.level===1&&!G.inBuilding.riding&&
      !G.over&&!TIDE_RUNAWAY.active()&&!G3.catchState();
  }
  function eligible(g){
    const s=TIDE_AIRPORT.state();
    return !!g&&inHall()&&TIDE_STRUCTURE.available(g.id)&&!s.rest;
  }
  function ready(g){
    if(!eligible(g))return false;
    const d=state(g.id),s=TIDE_AIRPORT.state();
    return d.open&&d.k>.89&&s.pages.length===notes.length&&
      reachable(d,rat.x/TILE-t.x0-g.axis,rat.y/TILE-t.y0);
  }
  function reachable(d,x,z){
    if(!d.open)return z>=59&&Math.abs(x)<=1.14&&Math.hypot(x,z-59.18)<=1.65;
    return d.k>.89&&Math.abs(x)<.69&&z<58.62&&Math.hypot(x,z-57.19)<=1.47;
  }
  function canRead(i,x,z){
    const q=spots[i],s=TIDE_AIRPORT.state();
    return q&&inHall()&&!s.rest&&!s.pages.includes(q.key)&&Math.hypot(x-q.x,z-q.z)<1.52&&
      (!q.gate||eligible(TIDE_T1.gates.find(g=>g.id===q.gate)));
  }
  function nearby(p,x,z,list){
    if(!inHall())return;
    for(let i=0;i<spots.length;i++){
      if(!canRead(i,x,z))continue;
      const q=spots[i],u=p.x0+q.x,v=p.y0+q.z;
      list.push({kind:'cityact',ref:{airport:true,service:'leaflet',index:i},
        label:'拾起飞行笔记  '+keys[q.key],r:TILE*1.52,x:u*TILE,y:v*TILE,doorFocus:true,
        anchor:{x:u,z:v,base:p.floorY+TIDE_T1.deck(q.z)+.025,r:.23,h:.29}});
    }
    if(z<55)return;
    for(const g of TIDE_T1.gates){
      if(!eligible(g))continue;
      const d=state(g.id);
      if(!reachable(d,x-g.axis,z))continue;
      const u=p.x0+g.axis,v=p.y0+(d.open?57.19:59.18);
      list.push({kind:'cityact',ref:{airport:true,service:'deck',gate:g.id,phase:d.open?'panel':'door'},
        label:d.open?'查看驾驶台':'打开驾驶舱门',r:TILE*(d.open?1.47:1.65),x:u*TILE,y:v*TILE,doorFocus:true,
        anchor:{x:u,z:v,base:p.floorY+base+.11,r:d.open?.37:.43,h:d.open?.84:1.62}});
    }
  }
  function pickup(i){
    if(G3.paused||!canRead(i,rat.x/TILE-t.x0,rat.y/TILE-t.y0))return false;
    const s=TIDE_AIRPORT.state();
    s.pages.push(spots[i].key);s.page=s.pages.length-1;s.pageUntil=G.t+7.5;
    AU.tone(AU.now(),490,810,.12,'triangle',.05);
    AU.tone(AU.now()+.12,766,880,.19,'triangle',.035);
    return true;
  }
  function use(id,phase){
    const g=TIDE_T1.gates.find(v=>v.id===id);
    if(!eligible(g)||G3.paused)return false;
    const d=state(id),x=rat.x/TILE-t.x0-g.axis,z=rat.y/TILE-t.y0;
    if(phase&&phase!==(d.open?'panel':'door')||!reachable(d,x,z)||G.t-d.when<.24)return false;
    d.when=G.t;
    if(!d.open){d.open=true;AU.playEvent('door',auXY());return true;}
    const s=TIDE_AIRPORT.state();
    if(s.pages.length<keys.length){
      s.missingUntil=G.t+9;
      UI3.toast('驾驶台上有四个代号，先找齐散落的飞行笔记','info',3.4);
      return true;
    }
    s.pageUntil=s.missingUntil=0;
    return TIDE_RUNAWAY.start(g);
  }
  function key(c){
    if(!G3.started||G.over||G3.paused||CITYUI.isOpen()||G3.catchState())return false;
    const active=TIDE_RUNAWAY.active();
    if(!active&&!inHall())return false;
    const s=TIDE_AIRPORT.state();
    if(c==='ArrowUp'||c==='ArrowDown'){
      if(!s.pages.length)return false;
      if(c==='ArrowDown')s.pageUntil=0;
      else{
        s.page=s.pageUntil>G.t?(s.page+1)%s.pages.length:0;
        s.pageUntil=G.t+9;s.missingUntil=0;
      }
      sfx.click();return true;
    }
    if(!active)return false;
    if(c==='ArrowLeft'||c==='ArrowRight'){
      TIDE_RUNAWAY.choose(c==='ArrowLeft'?-1:1);return true;
    }
    if(c==='Enter'){TIDE_RUNAWAY.leave();return true;}
    return false;
  }
  function hud(){
    if(!TIDE_RUNAWAY.active()&&!inHall())return null;
    const s=TIDE_AIRPORT.state(),n=s.pages.length;
    if(!n&&!(G.t<s.missingUntil))return null;
    const q={count:n,flight:TIDE_RUNAWAY.hud()};
    if(s.pageUntil>G.t&&n){
      const id=s.pages[s.page];
      q.note=[keys[id],...notes[id],s.page+1];
    }else if(G.t<s.missingUntil)q.missing=['候机餐饮','廊桥','机尾','值机区'].filter((_,i)=>!s.pages.includes(i));
    return q;
  }
  function summary(){
    const a=TIDE_RUNAWAY.state();
    if(a)return TIDE_RUNAWAY.status();
    if(!G3.started)return '找飞行笔记';
    const n=TIDE_AIRPORT.state().pages.length;
    return n<keys.length?'笔记 '+n+' / 4':'去驾驶舱';
  }
  function target(g,p){
    // The pin gets the player into the departures hall, never onto a note.
    const complete=TIDE_AIRPORT.state().pages.length===keys.length;
    return [p.x0+(complete?g.axis:g.x),p.y0+(complete?59.65:39.9),complete?'驾驶舱':'留意散落的笔记',p.buildingId,p.level];
  }
  function papers(root,tasks){
    const sheets=spots.map(({x,z,key,gate})=>{
      const sheet=branch(root,'散页 / '+keys[key],x,TIDE_T1.deck(z)+.045,z,.19*(key-1));
      const k=new Kit(sheet,0);
      k.at(0,.078,0,0,()=>{
        k.box(0,0,0,.394,.019,.509,0xf7edd0,'matte');
        k.box(-.158,.012,0,.041,.007,.51,0xfdb335,'emit');
        k.box(.031,.013,-.144,.251,.008,.074,0x156669,'gloss');
        for(let j=0;j<4;j++)k.box(.01,.012,-.042+j*.049,.199+.032*(j%2),.007,.013,0x51646a);
        k.box(.101,.017,.17,.073,.01,.056,0xca513e);
        k.box(-.018,.027,-.247,.111,.022,.042,0xfdd04f,'emit');
      },.34,-.075);k.finish();
      const glint=branch(sheet,'折角',.104,.216,-.128),star=new Kit(glint,0);
      for(const s of [0,PI/2])star.box(0,0,0,.097,.016,.016,0xffd458,'emit',0,0,s);
      star.finish();
      return {sheet,glint,gate,key};
    });
    tasks.push((time,s)=>{
      for(const {sheet,glint,gate,key} of sheets){
        sheet.visible=!s.pages.includes(key)&&(!gate||TIDE_STRUCTURE.available(gate));
        if(sheet.visible)glint.scale.setScalar(.72+.48*Math.sin(time*3+key));
      }
    });
  }
  function build(root,p,g,tasks){
    const cabin=branch(root,g.flight+' / 驾驶舱',g.axis,base,0);
    const k=new Kit(cabin,0),ink=0x213641,grey=0x8da3ac,ivory=0xe6e6e0,teal=0x19787e;
    function block(x,z,w,depth,h,owner=null){
      CONTACT3.wall(p,p.x0+g.axis+x,base+h/2,p.y0+z,w,h,depth,0,owner);
    }
    // The doorway is the only aperture between the two rooms.
    const door=branch(cabin,'驾驶舱门',0,0,59.04);
    const slide=new Kit(door,0),stop={outer:true,broken:false};
    slide.box(0,1,0,1.02,2,.066,grey,'metal');
    slide.box(0,1,.044,.934,1.91,.023,0x6c828a,'metal');
    slide.box(.325,1.014,.08,.151,.048,.072,ivory,'metal');
    slide.sign(0,1.475,.067,.645,.214,'驾驶舱','FLIGHT DECK',0,'#304958','#f4faf7',null);
    slide.finish();block(0,59.04,1.02,.085,2,stop);
    k.box(0,2.103,58.98,2,.21,.112,grey);
    k.box(0,-.054,57.53,2.63,.113,2.98,0x344956,'cloth');
    k.box(0,.009,57.88,.899,.013,2.237,0x52636c,'cloth');
    k.box(0,.408,56.465,2.39,.814,.86,ink);
    k.box(0,.828,56.614,2.32,.065,.837,grey,'metal');
    block(0,56.454,2.9,1.09,1.24);
    for(const s of [-1,1]){
      k.box(s*1.033,1.077,58.98,1.053,2.154,.108,grey);
      block(s*1.026,58.98,1.04,.119,2.2);
      block(s*1.31,57.954,.112,2.014,2);
      k.box(s*1.297,.402,57.88,.161,.81,2.11,ivory);
      k.box(s*.485,.022,57.866,.024,.013,2.03,0xf3c876,'emit');
      k.beam([0,1.08,55.905],[0,1.847,56.84],.042,grey);
      k.beam([s*.782,1.15,56.23],[s*.917,1.643,57.066],.034,grey);
      k.box(s*.841,.245,57.874,.51,.49,.484,ink,'metal');
      k.box(s*.841,.532,57.826,.639,.154,.592,0x23475b,'cloth');
      k.box(s*.841,.917,58.112,.628,.854,.146,0x23475b,'cloth',0,.094);
      k.box(s*.841,1.298,58.134,.479,.237,.158,ivory,'cloth');
      block(s*.841,57.896,.614,.689,1.41);
      for(const a of [-1,1])k.box(s*.841+a*.319,.746,57.879,.063,.09,.449,ink);
      // Twin screens sit behind the four coded, coloured keys.
      k.at(s*.588,.938,56.672,0,()=>{
        k.box(0,0,0,1.02,.39,.12,ink);
        for(const i of [-1,1]){
          const x=.241*i;
          k.box(x,0,.07,.41,.29,.025,0x0c2634,'gloss');
          k.box(x,.067,.086,.37,.104,.01,0x58b5c6,'emit');
          k.box(x,-.036,.086,.37,.088,.01,teal,'emit');
          k.box(x,0,.098,.14,.017,.013,0xffdc57,'emit');
        }
      },-.27);
    }
    for(let j=0;j<keys.length;j++){
      const x=(j-1.5)*.289;
      k.box(x,.885,56.973,.257,.082,.143,[0x4cbfba,0xffb452,0xf07c5e,0x97b0ee][j],'emit');
      k.box(x,.932,56.963,.217,.014,.152,ink);
      k.sign(x,.823,57.045,.23,.114,keys[j],'',0,'#1f313a','#fff4c5',null);
    }
    k.finish();
    tasks.push((time,s,dt)=>{
      const d=state(g.id);
      d.k=clamp(d.k+(d.open?1:-1)*dt*2.7,0,1);
      door.position.x=-1.04*d.k;stop.broken=d.k>.89;
    });
  }
  return {build,nearby,use,papers,pickup,key,keys,ready,hud,summary,target};
})();
