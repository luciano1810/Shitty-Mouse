function terminalRooms(services){
  const {contacts,available,request,shellWalls,deck,luggageRide,indexFloor,state}=services;
  const {Kit,branch,PI}=TIDE_KIT;
  const {signBoard}=TIDE_FITTINGS;
  const ivory=0xebe8de,slate=0x344f5d,ice=0xc6d4d0,ink=0x203542,limestone=0xb7bfbc,
    green=0x188883,amber=0xf2bd49,warm=0xffedcb,sky=0x8eafbc;
  function slab(k,p,x,z,w,d,top,thick,c,overhead=false){
    if(!(w>0&&d>0))return;
    k.box(x+w*.5,top-thick*.5,z+d*.5,w,thick,d,c,'stone');
    if(overhead)p.slabs.push(slabBox3(p.x0+x,p.y0+z,p.x0+x+w,p.y0+z+d,p.floorY+top-thick,p.floorY+top));
  }
  // Paint and flush brass inlays stay just above the terrazzo. The arrows
  // read from a low camera even if the overhead signs are out of frame.
  function arrow(k,x,z,yaw,c,size=1){
    k.at(x,.037,z,yaw,()=>{
      for(const s of [-1,1])k.box(.121*s*size,0,0,.305*size,.005,.067*size,c,'stone',s*.65);
    });
  }
  function decal(k,x,z,yaw,w,title,sub,bg='#174f59'){
    k.sign(x,.041,z,w,.746,title,sub,yaw+PI,bg,'#fff9e9',null,-PI/2);
  }
  function runner(k,x,z,w,d){
    k.box(x,.019,z,w,.006,d,0x496370,'cloth');
    for(const s of [-1,1]){
      k.box(x+s*(w*.5-.034),.024,z,.056,.006,d,slate,'metal');
      k.box(x,.024,z+s*(d*.5-.041),w-.124,.006,.06,0x899c9c,'metal');
    }
  }
  function floor(k,p){
    const shafts=[p.stairs,p.arrivalStairs];
    const slabWithHole=(top,depth,c,overhead)=>{
      let start=0;
      for(const s of shafts){
        const {gx:x,gy:z,w,h}=s;
        slab(k,p,0,start,p.w,z-start,top,depth,c,overhead);
        slab(k,p,0,z,x,h,top,depth,c,overhead);
        slab(k,p,x+w,z,p.w-x-w,h,top,depth,c,overhead);
        start=z+h;
      }
      slab(k,p,0,start,p.w,42-start,top,depth,c,overhead);
    };
    if(p.level)slabWithHole(.011,.206,ice,false);
    else slab(k,p,0,0,68,42,.011,.174,limestone);
    // The tile joints stop at the stair opening, not along the entire lane.
    for(let i=1;i<68;i++){
      const gap=p.level&&shafts.find(s=>i>s.gx&&i<s.gx+s.w);
      for(const [lo,hi] of gap?[[0,gap.gy],[gap.gy+gap.h,42]]:[[0,42]])
        k.box(i,.013,(lo+hi)/2,i%6?.009:.024,.004,hi-lo,i%6?0x9daea9:0x7e9391,'stone');
    }
    for(let j=1;j<42;j++){
      const gap=p.level&&shafts.find(s=>j>s.gy&&j<s.gy+s.h);
      for(const [lo,hi] of gap?[[0,gap.gx],[gap.gx+gap.w,68]]:[[0,68]])
        k.box((lo+hi)/2,.012,j,hi-lo,.004,j%6?.009:.024,j%6?0xa3b0ae:0x7e9391);
    }
    for(const edge of [-1,1]){
      k.box(34,.017,21+20.29*edge,67.1,.005,.34,0x7d908f,'stone');
      k.box(34,.017,21+20.06*edge,67.1,.005,.023,0xba985a,'metal');
      k.box(34+33.3*edge,.017,21,.345,.005,40.21,0x7d908f,'stone');
      k.box(34+33.07*edge,.017,21,.023,.005,40.12,0xba985a,'metal');
    }
    if(!p.level)slabWithHole(4.795,.31,ivory,true);
    else{
      // Raised roof lanterns above check-in and both waiting areas.
      for(const [start,end] of [[0,7],[10,32],[35,42]])slab(k,p,0,start,68,end-start,5.532,.166,ivory,true);
      for(const z1 of [8.5,33.5]){
        k.box(34,5.321,z1,68,.068,3.025,sky,'glass');
        for(let x=0;x<=68;x+=2)k.box(x,5.184,z1,.082,.202,3.184,slate,'metal');
        for(const s of [-1,1])k.box(34,5.22,z1+s*1.49,68,.18,.081,slate,'metal');
      }
    }
    const {rows,centers,ceiling:ceilingHeight}=TIDE_T1.hallLights;
    const ceiling=ceilingHeight(p.level);
    for(const z1 of rows){
      // Recessed acoustic baffles flank the continuous light channels.
      for(const s of [-1,1]){
        k.box(34,ceiling-.064,z1+s*.365,67.84,.12,.318,0xbbb3a0,'stone');
        k.box(34,ceiling-.13,z1+s*.257,67.85,.062,.068,0x9a8063,'wood');
        k.box(34,ceiling-.134,z1+s*.473,67.85,.066,.068,0xc19564,'wood');
      }
      for(const [i,x] of centers.entries()){
        k.box(x,ceiling-.168,z1,7.813,.146,.254,slate,'metal');
        k.box(x,ceiling-.247,z1,TIDE_T1.hallLights.length,.03,.18,warm,'emit');
        if(i%2===0)for(let j=-2;j<=2;j++)k.box(x,ceiling-.107,z1+1+.089*j,1.88,.043,.047,slate,'metal');
      }
    }
    // Columns leave the door, queue, baggage belt and boarding lanes clear.
    const points=p.level?[[3,6],[19,5],[32,5],[52,6],[3,27],[22,27],[51,27],[64,31],[31,39]]:
      [[3,6],[19,5],[32,5],[52,6],[3,27],[22,28],[39,28],[64,31],[31,39]];
    for(const [x,z1] of points){
      k.cyl(x,ceiling/2,z1,.262,ceiling,ivory,'stone');
      k.cyl(x,.33,z1,.286,.661,slate,'metal');
      k.cyl(x,.665,z1,.289,.029,amber);
      k.cyl(x,ceiling-.267,z1,.284,.51,ivory,'stone',0,0,2.58);
      k.cyl(x,.053,z1,.304,.075,ink,'metal');
      k.cyl(x,ceiling-.49,z1,.346,.039,warm,'emit');
      k.cyl(x,ceiling-.55,z1,.28,.062,0xa68756,'metal');
      contacts.wall(p,p.x0+x,ceiling/2,p.y0+z1,.523,ceiling,.523,0,null);
    }
    for(const shaft of [p.elevator,...shafts]){
      for(const s of [-1,1])
        k.box(shaft.gx+(s<0?.056:shaft.w-.056),ceiling*.5,shaft.gy+shaft.h*.5,
          .102,ceiling,shaft.h,slate,'metal');
      k.box(shaft.gx+shaft.w/2,ceiling/2,shaft.gy+.045,shaft.w,ceiling,.078,slate);
    }
    k.box(21.5,(ceiling+2.46)*.5,11.998,2.997,ceiling-2.459,.11,slate,'metal');
    k.sign(21.5,3.012,12.071,2.628,.605,'电梯    '+(p.level?'↓ 到达':'↑ 出发'),'LIFT   '+(p.level?'01':'02'),0);
    k.sign(31.5,3.171,12.161,2.66,.617,'楼梯    '+(p.level?'↓ 到达':'↑ 出发'),'STAIRS',0);
    const stairs=p.level?'↓  到达厅    /    行李提取':'↑  出发厅   /   值机';
    for(const [x,title,sub] of [[21.5,stairs,p.level?'ARRIVALS':'DEPARTURES'],[31.5,'楼梯   '+(p.level?'↓':'↑'),'STAIRS']])
      signBoard(k,title,sub,x,2.891,6.781,3.37,.838);
    for(let i=-1;i<=1;i++){
      k.box(26.5+i*.063,.022,6.791,.044,.009,13.56,amber);
      k.box(26.5,.028,13.541+i*.063,10.17,.006,.044,amber);
    }
    for(const x of [21.5,26.5,31.5])
      for(let i=0;i<4;i++)k.box(x,.033,13.289+i*.164,.571,.008,.078,0xd7a44e,'stone');
    runner(k,1.29,20.5,2.28,3.164);
    if(!p.level)runner(k,26.5,1.48,2.564,2.552);
  }
  function hung(k,x,z,title,sub,w=5.369,level=0,yaw=PI){
    const height=level?3.379:3.075;
    for(const sign of [-1,1]){
      const d=w*.398;
      k.cyl(x+sign*d*Math.cos(yaw),(height+(level?5.4:4.4))*.5,z-sign*d*Math.sin(yaw),.029,
        (level?5.4:4.4)-height,slate);
    }
    signBoard(k,title,sub,x,height,z,w,.912,yaw);
  }
  // Each carousel feeds into the same walk-through service aisle. Keep
  // both the floor and the existing moving transfer case clear of posts.
  function baggagePassage(k,p){
    const {baggage:x,feeds,hall}=TIDE_T1;
    const throat=feeds[1]+1.4,mid=(throat+hall)/2,d=hall-throat;
    for(const obj of p.objs){
      if(obj.terminal!=='carousel'||obj.broken)continue;
      const z=feeds[obj.number-1];
      k.object(obj,()=>{
        // The hood covers the end of the real moving belt. Open portals
        // at both ends allow a mouse to get in from either side of it.
        k.box(x-.51,2.26,z,3.35,.16,2.89,slate,'metal');
        k.box(x-.04,2.15,z,1.78,.046,.216,warm,'emit');
        for(const side of [-1,1]){
          const end=z+side*1.4;
          for(const edge of [-1,1]){
            const u=x+edge*1.092;
            k.box(u,1.094,end,.12,2.19,.11,slate,'metal');
            contacts.wall(p,p.x0+u,1.094,p.y0+end,.12,2.19,.11,0,obj);
            for(let j=0;j<3;j++)k.box(u,.28+j*.19,end,.126,.085,.117,amber,'metal');
          }
          // The rubber strips hang directly from the underside of the hood.
          for(let i=-5;i<=5;i++){
            const top=2.18,bottom=1.41-.06*Math.abs(i);
            k.box(x+i*.184,(top+bottom)/2,end,.174,top-bottom,.035,ink,'rubber');
          }
        }
      });
    }
    // Enclosed service tunnel leading through a genuine opening in the
    // airside curtain wall. The ribbed floor meets the apron at grade.
    k.box(x,2.383,mid,2.392,.135,d,slate,'metal');
    for(const side of [-1,1]){
      const u=x+1.122*side;
      contacts.wall(p,p.x0+u,1.18,p.y0+mid,.118,2.36,d,0,null);
      k.box(u,.44,mid,.118,.88,d,slate,'metal');
      k.box(u,1.59,mid,.068,1.444,d,sky,'glass');
      k.box(u-side*.073,.78,mid,.052,.092,d,amber,'metal');
      k.box(x+side*.65,2.29,mid,.072,.04,d,warm,'emit');
      for(let i=0;i<=6;i++)k.box(u,1.174,throat+(d-.1)*i/6,.128,2.35,.087,ink,'metal');
    }
    k.box(x,.018,mid,2.096,.014,d,ink,'rubber');
    for(let i=0;i<44;i++)k.box(x,.026,throat+(i+.5)*d/44,1.97,.002,.021,slate,'metal');
    for(const s of [-1,1])k.box(x+s*.752,.028,mid,.076,.004,d,amber);
    for(const z of [30.1,33.4,36.7,40])arrow(k,x,z,0,amber,.9);
    signBoard(k,'行李提取   ↑','BAGGAGE CLAIM',x,2.04,40.92,2.07,.42,0);
  }
  function signage(k,p){
    const level=p.level;
    hung(k,61.43,10.218,'卫生间   WC','RESTROOMS',3.894,level,0);
    hung(k,5.349,20.5,level?'出发   ↑   值机':'到达   ↑   行李提取',level?'CHECK-IN':'BAGGAGE CLAIM',6.09,level,-PI/2);
    hung(k,5.562,20.5,level?'↑   出发落客':'↑   出租车 / 接机',level?'DEPARTURE CURB':'TAXI   ·   PICK-UP',5.91,level,PI/2);
    if(!level){
      hung(k,26.5,3.856,'←   行李提取       出发  2F    ↑','BAGGAGE CLAIM    ·    DEPARTURES',7.769);
      hung(k,26.5,4.095,'西北侧门   /   机场巴士','SIDE EXIT    /    BUS',6.581,0,0);
      hung(k,38.5,36.12,'到达出口   ·   请勿逆行','ARRIVALS ONLY',3.35,0,0);
      hung(k,41.32,31.6,'行李提取  ↑    出口','BAGGAGE   /   EXIT',3.2,0,0);
      k.box(39.43,.023,37.14,3.42,.006,.12,green);
      k.box(41.1,.023,28.83,.12,.006,16.72,green);
      for(const z of [34.2,30.3,26.4,22.5])arrow(k,41.1,z,PI,green);
      for(const x of [9,16,23,29])arrow(k,x,20.5,-PI/2,amber);
      decal(k,20.5,20.5,-PI/2,3.2,'主出口   ·   接机路','MAIN EXIT    /    TAXI');
      hung(k,36.39,20.1,'行李提取  01  /  02','BAGGAGE CLAIM',5.723,0,-PI/2);
      hung(k,36.68,20.1,'到达出口  ↑','ARRIVALS EXIT',5.784,0,PI/2);
      for(const edge of [-1,1])k.box(60.18+edge*.533,.028,21.5,.042,.008,12.65,amber);
      for(const v of [16.5,19,21.5,24,26.5])arrow(k,60.18,v,0,amber,.62);
      hung(k,18.76,29.672,'交通服务     /     餐饮','TRANSPORT   ·   CAFÉ',5.969);
      for(const edge of [-1,1]){
        k.box(37.713,.019,20.5+edge*1.704,44.255,.005,.216,0x839a97,'stone');
        k.box(37.713,.023,20.5+edge*1.566,44.255,.004,.028,0xb49b6f,'metal');
      }
      k.box(44.462,.024,20.5,31.033,.011,.106,green);
      decal(k,32.8,20.5,PI/2,2.326,'行李提取    01–02','BAGGAGE CLAIM');
      for(const x of [34.047,39.104,44.419,49.734,55.049])arrow(k,x,20.5,PI/2,green);
      decal(k,38.51,19.592,-PI/2,1.637,'出口   /   接机','EXIT   ·   PICK-UP','#2e4b5c');
    }else{
      hung(k,10.823,9.306,'A   值机 / 托运','CHECK-IN   ·   BAG DROP',6.317,1,0);
      hung(k,42.05,9.306,'B   值机 / 托运','CHECK-IN   ·   BAG DROP',6.317,1,0);
      // Facing the apron (+z), the larger local x values are on the left.
      hung(k,26.585,16.362,'←  值机  B      安检 ↑      值机  A  →','CHECK-IN     ·    SECURITY     ·     CHECK-IN',9.261,1);
      hung(k,26.585,16.589,'到达厅  1F   ↑     /     出口','ARRIVALS     ·     EXIT',6.822,1,0);
      hung(k,30.2,26.914,'←   02    登机口    01   →','GATES    ·    DEPARTURES',7.31,1);
      hung(k,55.63,34.05,'贵宾休息室','EXECUTIVE LOUNGE',4.55,1,-PI/2);
      k.box(60.83,.022,34.9,9.54,.008,7.06,0x235853,'cloth');
      for(const side of [-1,1])k.box(60.83,.028,34.9+side*3.42,9.35,.005,.044,amber);
      // Both jet bridges feed the same amber route behind the seating banks.
      hung(k,38.5,36.22,'到达   ↓   行李提取','ARRIVALS   /   BAGGAGE   1F',4.05,1,0);
      k.box(28.5,.03,40.06,32,.005,.108,amber);
      k.box(39.24,.03,38.04,.108,.005,4.12,amber);
      for(const x of [15.6,20.3,24.8,30,35,42.25])arrow(k,x,40.06,x>39.24?-PI/2:PI/2,amber);
      arrow(k,39.24,37.45,PI,amber);
      for(const g of TIDE_T1.gates){
        hung(k,g.x,39.963,g.id+'    '+g.to+'    /    '+g.flight,'BOARDING    ·   GATE  '+g.id,5.316,1);
        hung(k,g.x,40.198,g.id==='01'?'到达    /    行李提取  →':'←  到达    /    行李提取','ARRIVALS   ·   BAGGAGE   1F',4.56,1,0);
        k.box(g.x,.023,34.357,.094,.008,14.76,green);
        for(const x of [g.id==='02'?33.36:g.x-4.996,g.x+5.51]){
          k.box(x,.019,33.59,6.82,.01,9.089,0x748d96,'cloth');
          for(const edge of [-1,1]){
            k.box(x+3.379*edge,.027,33.59,.062,.006,9.089,0x466977,'cloth');
            k.box(x,.027,33.59+edge*4.507,6.69,.006,.069,0x466977,'cloth');
          }
          for(let j=-2;j<=2;j++)k.box(x,.026,33.59+j*1.745,6.69,.004,.021,0x93a8ac,'cloth');
        }
        runner(k,g.x,40.566,2.491,1.745);
        decal(k,g.x,36.661,0,1.964,'登机口   '+g.id,'GATE    /    '+g.flight);
        for(const z of [28.46,33.338,37.37])arrow(k,g.x,z,0,green);
        arrow(k,g.x,40.57,0,0xe8d4a1,1.38);
      }
    }
  }
  function barrier(k,root,p,tasks,x,z,width,gate){
    const boarding=!!gate;
    const y=boarding?2.39:2.206;
    const group=branch(root,boarding?'登机口 '+gate:'安检通道',x,0,z);
    const halves=[];
    // Half-height passenger gates leave a real opening below the leaves.
    // A full-height shutter seals an unavailable bridge instead.
    const sill=.64;
    const go=branch(group,'通行'),hold=branch(group,'待验');
    const ready=new Kit(go,0),locked=new Kit(hold,0);
    for(const s of [-1,1]){
      const a=branch(group,'自动滑门');
      const leaf=new Kit(a,0);
      leaf.box(0,(y+sill)*.5,0,width*.5-.016,y-sill,.038,0x68c3d3,'tint');
      leaf.box(0,y*.446,0,width*.5,.112,.058,boarding?blueColor:green,'metal');
      leaf.box(0,y*.446+.103,0,width*.5,.023,.054,ivory,'metal');
      leaf.box(0,sill+.047,0,width*.5,.094,.074,slate,'metal');
      leaf.box(-s*width*.244,(y+sill)*.5,0,.046,y-sill,.084,slate,'metal');
      leaf.finish();halves.push(a);
      k.box(x+s*(width*.5+.027),1.266,z,.131,2.531,.234,slate,'metal');
      const j=s*(width*.5+.027);
      k.box(x+j,1.141,z-.131,.106,.667,.029,ink,'metal');
      ready.box(j,1.149,-.149,.058,.523,.014,0x4ee5be,'emit');
      locked.box(j,1.149,-.149,.058,.137,.014,amber,'emit');
    }
    ready.finish();locked.finish();
    k.box(x,2.511,z,width+.225,.149,.314,slate,'metal');
    if(!boarding){
      const lane=1+TIDE_T1.screening.indexOf(x);
      signBoard(k,'0'+lane+'    安检   SECURITY','',x,2.688,z-.186,2.47,.435);
      runner(k,x,z-.126,width-.142,3.039);
      for(const side of [-1,1]){
        k.box(x+side*.949,.03,z-.117,.048,.006,2.81,0xb9d4d1,'stone');
        arrow(k,x+side*.483,z-.415,0,0xd0eee3,.801);
      }
      k.box(x,.032,z-1.689,2.618,.006,.07,amber);
    }
    const {stop,closed,step}=boardingGate(gate,x,z,available,request);
    contacts.wall(p,x+p.x0,(y+sill)/2,z+p.y0,width,y-sill,.092,0,stop);
    const shutter=branch(group,'机位关闭');
    if(boarding){
      const screen=new Kit(shutter,0);
      screen.box(0,y/2,0,width,y,.119,slate);
      for(let i=0;i<12;i++)screen.box(0,.106+i*.19,0,width,.018,.137,ink);
      signBoard(screen,'通道关闭    CLOSED','',0,1.38,-.079,2.12,.48);
      screen.finish();
      contacts.wall(p,x+p.x0,y/2,z+p.y0,width,y,.124,0,closed);
    }
    tasks.push((t,s,dt)=>{
      const open=step(dt);
      shutter.visible=!closed.broken;
      go.visible=stop.broken;hold.visible=!stop.broken;
      for(let i=0;i<2;i++)halves[i].position.x=(2*i-1)*width*(.25+.254*open);
    });
  }
  const blueColor=0x286694;
  // Keep the terminal seating, each cabin and each bank of four rows in
  // distinct spatial batches. A long row of windows should never drag the
  // check-in hall into a seat's shadow pass (or the other way around).
  function departureBatches(root,p,tasks){
    const planes=new Map(),lounges=new Map();
    const kit=(parent,name)=>new Kit(branch(parent,name),0);
    function shell(g){
      const node=branch(root,g.flight+' / 客舱');
      const cabin={g,node,skin:kit(node,'舷墙与行李架'),rows:[]};
      planes.set(g.id,cabin);
      return cabin.skin;
    }
    function row(o){
      const cabin=planes.get(o.gate);
      if(!cabin)return null;
      const i=Math.floor((o.row-1)/4),start=63+i*4;
      return cabin.rows[i]??={
        start,end:Math.min(82,start+4),
        body:kit(cabin.node,'座位 '+(i*4+1)),
        back:kit(cabin.node,'椅背屏与桌板 '+(i*4+1)),
      };
    }
    function lounge(o,x,z,w){
      // Split along the concourse and security lanes, not per chair. All
      // contact, tread and fragment ranges stay on the original model.
      const zone=(x<34?0:1)+(z<23?0:2);
      if(!lounges.has(zone)){
        const body=kit(root,'候机排椅 '+zone),far=kit(root,'远处候机排椅 '+zone);
        far.root.visible=false;
        lounges.set(zone,{body,far,owners:[],left:Infinity,right:-Infinity,front:Infinity,rear:-Infinity});
      }
      const bank=lounges.get(zone);
      bank.owners.push(o);
      bank.left=Math.min(bank.left,x-w*.5);
      bank.right=Math.max(bank.right,x+w*.5);
      bank.front=Math.min(bank.front,z-.5);
      bank.rear=Math.max(bank.rear,z+.5);
      return bank;
    }
    function finish(layer){
      for(const bank of lounges.values()){
        bank.body.finish(layer,-.028,.055);
        bank.far.finish();
        for(const mesh of bank.far.root.children)mesh.castShadow=false;
      }
      for(const cabin of planes.values()){
        cabin.skin.finish(layer,-.028,.055);
        for(const seats of cabin.rows)if(seats){
          seats.body.finish(layer,-.028,.055);
          seats.back.finish(layer,-.028,.055);
          seats.casters=seats.body.root.children.filter(o=>o.castShadow);
          for(const m of seats.back.root.children)m.castShadow=false;
          seats.shade=true;
        }
      }
      tasks.push(update);
    }
    function update(){
      const camera=Tide.editorPreview&&Tide.inspectionCamera||R3.camera;
      if(!camera)return;
      const eye=camera.position,u=eye.x-p.x0,v=eye.z-p.y0;
      const focal=innerHeight*.5*camera.projectionMatrix.elements[5];
      const dy=Math.max(0,Math.abs(eye.y-TIDE_JET.floor-.65)-.65);
      const local=TerminalFrame.inside()&&!camera.isOrthographicCamera;
      for(const bank of lounges.values()){
        const distance=Math.hypot(Math.max(0,bank.left-u,u-bank.right),
          Math.max(0,bank.front-v,v-bank.rear));
        // The far batch is visual only. Restore original ranges for the
        // entire zone if a seat is hit, moved or missing. Never draw both.
        const distant=local&&distance>14&&.535*focal<distance*(bank.far.root.visible?17:14)&&
          !bank.owners.some(o=>o.broken||o._hidden||o.group?.visible===false);
        bank.body.root.visible=!distant;
        bank.far.root.visible=distant;
      }
      for(const {g,rows} of planes.values()){
        const dx=Math.max(0,Math.abs(u-g.axis)-1.61);
        for(const s of rows)if(s){
          const d=Math.hypot(dx,dy,Math.max(0,s.start-v,v-s.end));
          const scale=camera.isOrthographicCamera?focal:focal/Math.max(.1,d);
          // Screens face aft. Keep the complete seat silhouette and its
          // received shadows even where the tray is fully behind that seat.
          const back=s.back.root;
          back.visible=(v>s.start-.65||d<1.5)&&.353*scale>(back.visible?8:10);
          const shade=d<(s.shade?6.8:6)&&.115*scale>(s.shade?5:6);
          if(shade!==s.shade){
            s.shade=shade;
            for(const m of s.casters)m.castShadow=shade;
          }
        }
      }
    }
    return {shell,row,lounge,finish};
  }
  function build(group,p){
    const root=branch(group,'白帆机场 T1 / '+p.programLabel,p.x0,0,p.y0);
    const k=new Kit(root,24),tasks=[],cabins=p.level?departureBatches(root,p,tasks):null;
    shellWalls(p);
    floor(k,p);signage(k,p);
    if(p.level){
      // Direct, level route from A line into the public check-in aisle.
      const violet=0x735390;
      k.box(59.5,.024,18.5,16.962,.009,.112,violet);
      for(const edge of [-1,1])
        k.box(59.5,.021,18.5+edge*1.263,16.962,.008,.059,0x93859f,'stone');
      for(const x of [52.5,56.441,60.633,64.825])arrow(k,x,18.5,PI/2,violet);
      decal(k,63.258,18.5,PI/2,2.12,'A   机场快线','AIRPORT TRAIN','#593979');
      decal(k,54.27,18.5,-PI/2,2.12,'出发    /    值机','DEPARTURES   ·   CHECK-IN');
      for(const x of [53.5,65.55]){
        k.box(x,3.469,18.5,.128,1.032,4.118,0x4b326b,'metal');
        for(const s of [-1,1])k.cyl(x,4.671,18.5+s*1.587,.021,1.419,slate);
        k.sign(x-.071,3.469,18.5,4.01,.969,'A  机场快线  ↑','AIRPORT TRAIN   /   FANYING PIER',-PI/2,'#523466');
        k.sign(x+.071,3.469,18.5,4.01,.969,'出发  /  值机  ↑','DEPARTURES   /   CHECK-IN',PI/2);
      }
      deck.papers(root,tasks);
      for(const x of TIDE_T1.screening)barrier(k,root,p,tasks,x,22.5,2.93,null);
      for(const g of TIDE_T1.gates){
        barrier(k,root,p,tasks,g.x,41.415,2.549,g.id);
        if(available(g.id)){
          TIDE_JET.cabin(cabins.shell(g),p,g,contacts.wall);
          deck.build(root,p,g,tasks);
        }
      }
    }
    if(!p.level)luggageRide.arrivals(root,tasks);
    TIDE_FITTINGS.fixtures(p,root,k,tasks,services,cabins);
    if(!p.level)baggagePassage(k,p);
    const layer=indexFloor(p,k);
    cabins?.finish(layer);
    const update=(dt=0)=>{for(const task of tasks)task(G.t,state(),dt);};
    update(.33);
    return update;
  }
  return {build};
}
