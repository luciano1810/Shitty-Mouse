// T1. All dimensions in metres. Ground and departures have identical columns,
// lift and stairs. Apron and cabin coordinates remain in the same world.
const TIDE_T1=(()=>{
  const gates=[{id:'01',flight:'CW 213',to:'海陵',x:12.5,axis:18.5},
    {id:'02',flight:'CW 607',to:'星沙',x:44.5,axis:50.5}];
  const hall=42, length=88, landing=60.5, drop=1.58;
  // The visible strips and the downward lights share these local coordinates.
  const hallLights={
    rows:[3,14,19,27,39],length:7.731,
    centers:Array.from({length:8},(_,i)=>4.25+i*8.5),
    ceiling:level=>level?5.36:4.43
  };
  // Keep the baggage throat, the ramp toe and both bridge landings in
  // surveyed metres. The ramp starts flush with the outside apron.
  const baggage=60.18,feeds=[15.5,27.5],ramp={toe:50,top:59.4,half:1.09,offset:4,apron:.03};
  // Cross the tug road once and keep the walk behind the road edge, clear
  // of the loading bays. Join the actual northern taxiway at its tangent.
  const fork=ramp.toe-1,aisle=60.2;
  function apronRoute(){
    const rw=TIDE_SITE.runway;
    const tangent=TIDE_SITE.local(...TIDE_SITE.axis(rw.links[0]+16,TIDE_SITE.survey(...rw.apron[0]).t));
    return [[baggage,hall],[baggage,fork],[baggage,aisle],[baggage+4,aisle],
      [baggage+6,aisle+2.32],[tangent[0],aisle+2.32],tangent];
  }
  // The two glass doors have full-width runners. The narrow half-tile
  // doormat used for homes would leave a lip halfway across the T1 entry.
  function arrivalsFloor(u,v){
    if(v>=feeds[1]+1.4&&Math.abs(u-baggage)<1.18)
      return ramp.apron*Math.min(1,(v-feeds[1]-1.4)*2);
    if(u<2.43&&Math.abs(v-20.5)<1.58)
      return Math.min(.016+.006*Math.max(0,u/.15),.022,.11*(2.43-u));
    if(v<2.76&&Math.abs(u-26.5)<1.28)
      return Math.min(.0415-.0195*Math.min(1,Math.max(0,v/.62)),.11*(2.76-v));
    return 0;
  }
  const rampGate=u=>gates.find(g=>Math.abs(u-g.x+ramp.offset)<1.48);
  function deck(z,u){
    if(z>=ramp.toe-1&&z<ramp.top&&u!=null&&rampGate(u)){
      const low=ramp.apron-TIDE_SITE.terminal.storey;
      return low+(-drop-low)*Math.max(0,(z-ramp.toe)/(ramp.top-ramp.toe));
    }
    return -drop*Math.min(1,Math.max(0,(z-hall)/(landing-1.6-hall)));
  }
  const pier={z:(hall+landing-1.6)/2,top:-drop*.5-.16,base:-4.55};
  // Hall and cabin meshes are room-local. The sleeve is built in the
  // terminal frame at full height, so remove the storey exactly once.
  const paving=new WeakMap(),sleeves=new Map();
  function indexFloor(p,k){
    const layer=CR3.walkLayer(p.level?(u,v)=>deck(v,u):null);
    k.finish(layer,-.028,.055);
    // Flat lettering (separate rather than baked meshes) can be the
    // highest surface underneath a paw, particularly the gate arrows.
    for(const mesh of k.root.children){
      if(!mesh.isMesh||mesh.matrixAutoUpdate||mesh._kitBaked||Math.abs(mesh.matrix.elements[13])>.055)continue;
      const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix);
      if(geo.index&&geo.attributes.normal)layer.addTreads(geo,-.028,.055);
      geo.dispose();
    }
    paving.set(p,layer);
  }
  function indexBridge(g,k,height){
    const layer=CR3.walkLayer((u,v)=>height+deck(v,u));
    k.finish(layer,-.029,.055);
    sleeves.set(g.id,{layer,height});
  }
  function span(p,u,v){
    if(!p.level||v<hall-.9)return null;
    const id=u<32?'01':'02';
    return sleeves.has(id)&&TIDE_STRUCTURE.available(id)?sleeves.get(id):null;
  }
  function tread(p,u,v){
    const shape=p.level?deck(v,u):arrivalsFloor(u,v);
    const spanMesh=span(p,u,v);
    const deckY=spanMesh?.layer.at(u,v);
    return Math.max(shape,paving.get(p)?.at(u,v)??-Infinity,
      deckY==null?-Infinity:deckY-spanMesh.height);
  }
  function peak(p,u,v,r){
    const q=span(p,u,v);
    return Math.max(paving.get(p)?.peak(u,v,r)??-Infinity,q?q.layer.peak(u,v,r)-q.height:-Infinity);
  }
  const screening=[18.5,26.5,34.5,42.5];
  function layout(p,b,roomPoint,fitRoom,entranceInfo){
    p.airport=true;p.storey=b.floorHeight;
    p.floorY=p.level*p.storey;p.ceilY=p.floorY+(p.level?5.52:4.48);
    p.programLabel=b.floors[p.level].theme;
    p.meta={thinWalls:true,airport:true,openPlan:true,roomCount:0,seed:p.seed};
    const e=p.entrance=entranceInfo(p,b);
    e.insideX=0;e.insideY=b.entrance.y-b.y0;
    if(!p.level){
      p.exit=roomPoint(p,0,e.insideY,{side:'W'});
      p.sideExit=roomPoint(p,26,0,{side:'N'});
    }
    p._corridor={y0:12,y1:20,walkY:13,walkY2:14};
    p.h=p.level?length:hall;
    p.y1=p.y0+p.h-1;
    p.grid=Array.from({length:p.h},(_,j)=>Array(p.w).fill(j<hall?'x':'#'));
    const clear=(x,y,w,d)=>{
      for(let i=y;i<y+d;i++)p.grid[i].fill('x',x,x+w);
    };
    const zone=(name,x,y,w,h)=>p.rooms.push({x,y,w,h,name,label:name,kind:'airport'});
    const put=(kind,x,y,w,h,model,opts={})=>{
      const obj=fitRoom(p,kind,x,y,w,h,{terminal:model,fixture:true,...opts});
      if(!obj)throw new Error('T1 overlap '+[p.level,model,x,y]);
      return obj;
    };
    for(const k of ['elevator','stairs']){
      const q=b.core[k];
      p[k]={...q,front:'S',name:k.toUpperCase(),rise:p.storey};
      put(k,q.gx,q.gy,q.w,q.h,'core',{core:true});
    }
    // Shared by the two inbound gates. The landing is inside baggage claim,
    // beyond the public partition and on the secure side of security upstairs.
    p.arrivalStairs=roomPoint(p,37,31,{w:3,h:5,front:'S',rise:p.storey,name:'ARRIVALS'});
    p.arrivalStairs.x+=1;p.arrivalStairs.y+=2;
    p.arrivalStairs.wx=p.arrivalStairs.x*40;p.arrivalStairs.wz=p.arrivalStairs.y*40;
    put('stairs',37,31,3,5,'core',{core:true});
    const pots=(list)=>list.forEach(([x,y])=>put('planter',x,y,1,1,'planter'));
    const seats=(x,y,n,face=0)=>put('bench',x,y,n,1,'seats',{face});
    const divider=(x,y,w,h)=>put('window',x,y,w,h,'partition',{vertical:h>w});
    const service=(x,y,tag='coffee')=>put('cafeTable',x,y,4,2,'cafe',{service:tag});
    // Identity, damage, appearance and interaction all share one record.
    const kiosk=(x,y,tag,label)=>put('kiosk',x,y,1,1,'kiosk',{service:tag,plate:label});
    const screen=(x,y,text)=>put('display',x,y,3,1,'display',{service:'flights',plate:text});
    const cart=(x,y)=>put('trolley',x,y,1,1,'trolley',{service:'cart'});
    function restrooms(){
      divider(55,1,1,8);
      divider(56,9,4,1);divider(63,9,5,1);
      for(let i=0;i<4;i++){
        put('toilet',56+3*i,1,2,2,'toilet',{service:'flush'});
        divider(58+3*i,1,1,3);
      }
      for(const x of [57,59,63,65])put('sink',x,7,2,1,'sink',{service:'wash'});
    }
    restrooms();
    if(!p.level){
      zone('公共到达厅',0,0,36,40);zone('行李提取',38,8,30,30);
      zone('接机区',3,12,16,17);zone('问讯及交通',6,30,26,11);
      for(const x of [6,13,43])seats(x,7,4,0);
      for(const x of [7,15,25]){
        seats(x,26,4,0);seats(x,25,4,1);
      }
      put('desk',12,13,5,1,'desk',{plate:'问讯   INFORMATION',service:'info'});
      put('desk',47,36,5,1,'desk',{plate:'行李服务   BAGGAGE',service:'bagHelp'});
      put('desk',17,35,6,1,'desk',{plate:'交通服务   TRAVEL',service:'travel'});
      for(let i=0;i<feeds.length;i++)put('conveyor',42,feeds[i]-2.5,17,5,'carousel',
        {number:i+1,service:'claim',plate:'0'+(i+1)});
      divider(36,0,1,16);divider(36,24,1,18);
      screen(37,6,'到达   ARRIVALS');
      screen(19,30,'抵达航班   ARRIVALS');
      // Keep the main east–west arrivals walk clear between the seating banks.
      zone('巴士与租车',4,1,14,5);
      put('desk',6,2,5,1,'desk',{plate:'租车   CAR RENTAL',service:'travel'});
      put('desk',13,2,5,1,'desk',{plate:'机场巴士   BUS',service:'bus'});
      for(const x of [22,29]){seats(x,16,4,1);seats(x,17,4);}
      for(const x of [5,13,22])seats(x,31,4,1);
      for(const x of [44,50])seats(x,4,4,0);
      for(const x of [49,55,62])seats(x,33,4,1);
      screen(25,23,'接机   MEET & GREET');
      kiosk(32,15,'info','问讯');kiosk(12,35,'water','饮水');
      pots([[20,17],[27,16],[30,23],[20,31],[66,33],[58,4],[12,2]]);
      kiosk(7,18,'travel','交通');kiosk(10,18,'flights','到达');
      kiosk(33,7,'flights','航班');service(7,34);
      put('vending',29,35,2,1,'vending',{service:'water'});
      for(const [x,y] of [[4,4],[5,4],[6,4],[62,20],[63,20],[64,20],[33,22]])cart(x,y);
      for(const [x,y] of [[41,9],[53,21],[64,36],[31,28]])
        put('suitcase',x,y,1,1,'case',{service:'case'});
      pots([[3,10],[3,30],[15,29],[33,3],[34,38],[39,2],[45,35],[64,14],[64,29],[58,39]]);
    }else{
      zone('出发大厅',0,0,53,17);zone('值机及托运',4,4,46,8);
      zone('安检区',14,18,35,7);zone('候机厅',1,26,65,15);
      zone('贵宾休息室',55,30,12,10);
      // A public aisle links the upstairs curb to the central lift lobby.
      for(const [x,id] of [[5,'A'],[36,'B']]){
        for(let i=0;i<3;i++){
          put('desk',x+i*4,6,4,2,'checkin',{plate:id+'0'+(i+1),service:i===2?'bag':'checkin'});
        }
        for(let i=0;i<4;i++)put('bollard',x+4*i,10,1,3,'rope');
      }
      for(const x of [6,9,12,38,41,44])kiosk(x,15,'checkin','值机');
      screen(29,3,'出发   DEPARTURES');
      screen(55,16,'出发   DEPARTURES');
      screen(57,29,'登机   BOARDING');
      service(58,23);seats(57,35,5,1);
      put('vending',64,24,2,1,'vending',{service:'water'});
      for(const [x,y] of [[2,4],[3,4],[51,5],[51,6]])cart(x,y);
      zone('候机餐饮',22,28,10,10);
      service(24,29);service(24,35);
      seats(23,32,5,1);seats(27,38,4);
      screen(29,28,'转机   TRANSFER');
      seats(51,11,5);seats(57,11,5);
      for(const x of [7,14,36,43])seats(x,2,4);
      for(const x of [19,33,50])kiosk(x,15,'flights','航班');
      pots([[22,30],[29,35],[52,12],[64,11],[35,3],[48,2]]);
      // Lanes are kept clear for the full player capsule. The moving leaves
      // are independent of the desk either side and cannot block the return.
      let left=0;
      for(const x of screening){
        const i=Math.floor(x);
        divider(left,22,i-left-1,1);
        put('bench',i+2,20,2,5,'tray',{service:'tray'});
        left=i+4;
      }
      divider(left,22,68-left,1);
      for(const g of gates){
        const x=Math.floor(g.x);
        clear(x-1,42,3,20);
        clear(x-ramp.offset-1,ramp.toe,3,62-ramp.toe);
        clear(x-ramp.offset-1,59,ramp.offset+1,3);
        zone('机坪坡道 '+g.id,x-ramp.offset-1,ramp.toe,3,62-ramp.toe);
        clear(x,59,7,3);
        clear(x+5,56,3,28);
        // Physical aisle and side seats occupy separate plan cells. The
        // forward door opens on the left, directly onto the turning cabin.
        zone('登机口 '+g.id,x-7,33,17,9);
        zone('登机廊桥',x-1,42,3,19);
        zone('驾驶舱 '+g.id,x+5,56,3,3);
        zone('客舱 '+g.id,x+5,59,3,25);
        put('desk',x+2,38,3,1,'gateDesk',{gate:g.id,service:'board',plate:g.id});
        put('turnstile',x-2,39,1,1,'reader',{gate:g.id,service:'board',plate:g.id});
        for(const y of [30,31,35,36]){
          seats(g.id==='02'?32:x-7,y,4,+(y===30||y===35));
          seats(x+3,y,5,+(y===30||y===35));
        }
        for(let i=-1;i<=1;i+=2)for(let k=0;k<19;k++){
          put('chair',x+6+i,63+k,1,1,'cabinSeat',{side:i,row:k+1,gate:g.id,
            service:'seat',plate:(k+1)+(i<0?'B':'C')});
        }
        put('cabinet',x+7,60,1,2,'galley',{service:'galley',gate:g.id});
        put('case',x+5,82,1,1,'carryon',{service:'case',gate:g.id});
      }
      pots([[3,9],[3,25],[4,39],[24,31],[29,31],[49,11],[53,28],[54,39],[65,36]]);
    }
    p.meta.roomCount=p.rooms.length;
  }
  return {gates,hall,hallLights,length,landing,drop,screening,deck,layout,baggage,feeds,ramp,rampGate,apronRoute,arrivalsFloor,
    pier,indexFloor,indexBridge,tread,peak};
})();
if(typeof module!=='undefined')module.exports=TIDE_T1;
