function newBayLayout(p,building,fitRoom,openRoom){
  const rec=building.floors[p.level];
  p.newBay=true;
  p.directoryLabels=building.floors.map(f=>f.label);
  p.floorY=rec.y;
  p.ceilY=rec.y+[3.18,3.18,3.3,3.3,3.855,4.13,3.05][p.level];
  p.programLabel=rec.theme;
  openRoom(p,building);
  // Service points follow the model galleries. Coordinates below are world metres.
  // Points on the aisle side double as map destinations and interaction anchors.
  const suites=[
    [['冷链取货','fridge','cold'],['蔬果称重','crate','weigh'],['干货铺','shelf','spice']],
    [['旧版地图','shelf','map'],['旅行用品','boxes','ticket'],['装帧工作室','desk','bind'],['行李寄存','locker','bag']],
    [['失物招领','reception','lost'],['城市花房','planter','water'],['候车客厅','sofa','departures'],['新湾问讯','counter','guide']],
    [['录音间','desk','sound'],['唱片试听','shelf','listen'],['器材租借','locker','sample'],['混音台','tv','mix']],
    [['备餐台','sink','prep'],['焗饭厨房','counter','cook'],['食客长桌','table','snack'],['取餐窗口','hoststand','meal']],
    [['杯测吧','counter','brew'],['共享工位','desk','draft'],['洽谈区','sofa','pause'],['图纸室','whiteboard','print']],
    [['设备间','server','sync'],['调度席','desk','dispatch'],['评审室','meeting','review']]
  ][p.level];
  p._featureRooms=[];p.bayPoints=[];p.lanes=new Uint8Array(p.w*p.h);
  const l=p.level;
  const retail=l>=2&&l<=4,entry=retail&&newBayEntry();
  if(retail)p.bayReserved=[];
  const stations=l<2?[[598,226],[609,226],[637,226],[632,224]]:
    l===4?[[610,213],[630,213],[610,231],[631,231]]:
    l<4?[[610,211],[630,211],[610,231],[631,231]]:
    [[605,228],[612,232],[635,232],[616,227]];
  const put=(kind,x,z,w=1,h=1,opts={})=>fitRoom(p,kind,x-p.x0,z-p.y0,w,h,opts);
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i+.5,z=p.y0+j+.5,a=x-newBayTree.x,b=z-221;
    let wall=false;
    if(l<2){
      const {left,right,north,south}=newBayRoads.basement;
      wall=x<left||x>=right||z<north||z>=(l?south:newBayRoads.basement.marketSouth);
      if(!l){
        const m=newBayMarketSteps;
        if(Math.abs(x-m.x)<m.half&&z>=m.top-m.run-.4&&z<m.top-1)wall=true;
      }
    }
    else if(l>=5){
      // Keep the tile mask outside the wall. Precise contact is provided by
      // the same angled panels as the visible perimeter.
      const edge=newBayOffice[l-5];
      wall=x<597||x>642||z<224;
      if(!wall){
        const i=edge.findIndex(pt=>pt[0]>x),[u,v]=edge[i-1],[r,t]=edge[i];
        wall=z>v+(t-v)*(x-u)/(r-u)+1;
      }
    }
    else{
      // Upper levels have an open void. At grade the seat, soil and
      // trunk are separate solids, with a reserved footprint for pathfinding.
      wall=l===2?a*a+b*b<newBayTree.seat**2:newBayAtrium.contains(x,z);
      if(Math.abs(x-entry.x)<entry.w/2&&Math.abs(z-entry.z)<entry.d/2)wall=true;
      const g=newBayGallery;
      if(Math.abs(Math.abs(a)-g.offset)<g.half&&z>=g.toe&&z<g.top)wall=true;
      if(Math.abs(x-629.15)<1.39&&Math.abs(z-216.5)<1.39)wall=true;
      const porch=l===2&&Math.abs(a)<(b<0?7.5:5.5);
      if(!porch&&!newBayShell.inside(x,z))wall=true;
      for(const side of [-1,1])for(const offset of [-8,0,8]){
        const u=a*side-(offset?19:25),v=Math.abs(b-offset);
        if(Math.abs(u)<4.55&&v<3.5&&(v>2.85||u>2&&u<3.45&&v<2.18||u>4.1||u< -3.8&&v>1.3))wall=true;
        if(l<4&&Math.abs(u+1)<1.7&&Math.abs(v-1.48)<.52)wall=true;
      }
    }
    if(newBayShops.bayCell(l,x,z))wall=true;
    if(l===1&&z>=newBayRoads.basement.south){
      const {garageLeft,garageRight}=newBayRoads.basement;
      wall=z<233?x<garageLeft||x>=garageRight:x<613||x>=643;
      if(z<237&&z>=233&&(Math.abs(x-621.25)<.4||Math.abs(x-625.75)<.4))wall=true;
      if(!wall&&newBayRoads.parked.some(([a,b])=>Math.abs(x-a)<.95&&Math.abs(z-b)<2.16))wall=true;
    }
    if(wall&&p.grid[j][i]!=='X'){
      p.grid[j][i]='#';
      if(retail)p.bayReserved.push([p.x0+i,p.y0+j]);
    }
    else p.lanes[j*p.w+i]=1;
  }
  p.surfaceY=l===2?.038:0;
  if(l>0)p.stairs.downRise=p.floorY-building.floors[l-1].y;
  p.stairs.rise=[3.6,3.6,3.6,3.6,4.155,4.895,4.895][l];
  suites.forEach(([label,kind,key],i)=>{
    const [x,z]=stations[i],front=z>228?-1:1;
    const o=put(kind,x,z,1,1,{front,flip:front<0,store:label,bayKey:key});
    p._featureRooms.push({feature:true,kind:'bay',label,x:x-p.x0-2,y:z-p.y0-1,w:5,h:3});
    p.bayPoints.push({label,key,gx:x-p.x0+.5,gz:z-p.y0+.5,front,object:o});
  });
  if(l>=2&&l<=4)p.shopDevices=newBayShops.devices(p);
  if(l===2){
    // Two seating bays beside the lift. Leave the south entrance axis open.
    for(const x of [606,633]){
      put('sofa',x,233,2,1,{front:-1,flip:true});
      put('planter',x+2,233);
      put('bench',x,230,2,1,{front:1});
    }
  }
  if(p.work){
    p.workDevice={type:l===5?'drawerUnit':'waterDispenser',x:615-p.x0,y:232-p.y0,rot:Math.PI};
    for(const x of [604,608,632,638]){
      const desk=put('workstation',x,231,2,1,{front:-1}),chair=put('chair',x,230);
      if(desk&&chair)Object.assign(chair,{desk:desk.seed,seatX:desk.x+1,seatZ:desk.y-.24});
    }
    for(const x of [603,607,611,631,637,640])if(l!==6||x>604&&x<640)put('files',x,232,1,1,{front:-1});
    for(const x of [600,614,636])put('planter',x,228);
    if(l===6)put('whiteboard',620,233,3,1,{front:-1,flip:true});
  }
}
if(typeof module!=='undefined')module.exports=newBayLayout;
