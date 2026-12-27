// 从仓库根目录运行 node tools/preview/jinghu/game-floors.cjs。
// SVG 使用游戏米制坐标，向下为南。浏览器只切换已经绘好的楼层及图层。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const city=require('../../checks/plans.cjs');
const {activities,TYPE_BY_KEY}=require('../../../src/content/street-interactables.js');
const F=JinghuForm,S=JinghuSite,building=city.getBuilding(S.stadium);
const plans=building.floors.map((_,i)=>FloorPlans.generate(building,i));
const garage=FloorPlans.generate(city.getBuilding(S.garage),S.link.level);
const target=path.resolve(__dirname,'../../../verification/jinghu/floors.html');
const ink='#173e42',teal='#377976',light='#fdfbf2',sand='#ebd9b5',edge='#8c744c';
const groups={home:['主队','#'+F.squads[0].shirt],away:['客队','#'+F.squads[1].shirt],
  public:['观众','#694aa0'],tour:['参观','#ae6a0d']};
const kinds={locker:'储物柜',bench:'长凳',net:'球网',ball:'训练用球',cone:'标志碟',sink:'洗手池',rug:'训练垫',
  weights:'力量器械',desk:'服务桌',reception:'服务台',cabinet:'储物柜',plantbig:'绿植',bin:'垃圾桶',
  shelf:'陈列架',counter:'柜台',displayCase:'展示柜',whiteboard:'战术板',table:'桌子',bed:'理疗床',
  chair:'座椅',treadmill:'跑步机',toilet:'坐便器',freezer:'冷柜',fridge:'冰箱',car:'停车位',parkingline:'车位线'};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const n=x=>+x.toFixed(3),pair=p=>p.map(n).join(','),index=i=>String(i+1).padStart(2,'0');
const paint=(fill,stroke='none',w=.08)=>'fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"';
const shape=(pts,fill,stroke,w)=>'<polygon points="'+pts.map(pair).join(' ')+'" '+paint(fill,stroke,w)+'/>';
const line=(pts,color=ink,w=.12,more='')=>'<polyline points="'+pts.map(pair).join(' ')+'" '+paint('none',color,w)+' '+more+'/>';
const rect=(x,z,w,d,fill,stroke,sw,r=0)=>`<rect x="${n(x)}" y="${n(z)}" width="${n(w)}" height="${n(d)}" rx="${r}" ${paint(fill,stroke,sw)}/>`;
const box=(x,z,w,d,...c)=>rect(x-w/2,z-d/2,w,d,...c);
const circle=(x,z,r,...c)=>`<circle cx="${n(x)}" cy="${n(z)}" r="${r}" ${paint(...c)}/>`;
const caption=(x,z,txt,size=.84,color=ink)=>`<text x="${n(x)}" y="${n(z)}" fill="${color}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${esc(txt)}</text>`;
const group=(attr,children,title)=>`<g ${attr}>${title?'<title>'+esc(title)+'</title>':''}${children}</g>`;
const place=(x,z,degrees,children,title)=>group(`transform="translate(${pair([x,z])}) rotate(${n(degrees)})"`,children,title);
const mid=([a,b],[c,d])=>[(a+c)/2,(b+d)/2],repeat=(m,fn)=>Array.from({length:m},(_,i)=>fn(i)).join('');
const defs=Object.entries(groups).map(([id,[,color]])=>
  `<marker id="${id}" markerWidth="3.8" markerHeight="3.8" refX="3" refY="2" orient="auto" viewBox="0 0 4 4"><path fill="${color}" d="M0 0L4 2L0 4L.9 2Z"/></marker>`).join('');
function core(p){
  const s=p.flight,e=p.lift,steel='#bfd5d4',a=s.x-s.half,b=s.x+s.half;
  let out=rect(e.x-e.half,e.back,e.half*2,e.deep*2,steel);
  out+=line([[e.x-e.gap,e.front],[e.x-e.half,e.front],[e.x-e.half,e.back],[e.x+e.half,e.back],
    [e.x+e.half,e.front],[e.x+e.gap,e.front]],ink,.17)+caption(e.x,e.z,'↕',1.29);
  out+=rect(a,s.back,2*s.half,s.front-s.back,steel)+line([[a,s.front],[a,s.back],[b,s.back],[b,s.front]],ink,.17);
  for(const dir of [-1,1]){
    const f=LANDING3.segment(p,s,dir),x=s.x-dir*s.mid;
    if(!f)out+=line([[x-s.width/2,s.front],[x+s.width/2,s.front]],ink,.2);
    const count=(f||s).count;
    out+=repeat(count,i=>line([[x-s.width/2,s.turn+s.run*i/count],[x+s.width/2,s.turn+s.run*i/count]],teal,.055));
    if(f)out+=circle(x,s.turn+s.run/2,.44,light)+caption(x,s.turn+s.run/2,dir>0?'↑':'↓',.83);
  }
  return group('',out+line([[s.x,s.turn],[s.x,s.front]],ink),'客梯及折返楼梯');
}
function stairs(g,level){
  const top=g.upper??g.lower+1,r=g.rail;
  if(level<g.lower||level>top)return '';
  const voided=g.cut&&level>g.lower,open=level===top||level===g.lower;
  const start=voided?Math.min(g.along(...g.cut(level)),g.along(...g.cut(level).slice(2))):0;
  const a=s=>g.point(s,-r),b=s=>g.point(s,r);
  const color=g.team!=null?groups[g.team?'away':'home'][1]:g.tint?'#'+g.tint:teal;
  let out=shape([a(start),b(start),b(g.run),a(g.run)],open?'#d3e4e1':'url(#hatch)');
  if(open)out+=repeat(g.steps,i=>{
    const s=i*g.run/g.steps;
    return s<start?'':line([a(s),b(s)],color,.045);
  });
  for(const edge of [a,b])out+=line([edge(start),edge(g.run)],color,.165);
  if(level!==top)out+=line([a(g.run),b(g.run)],color,.16);
  if(level!==g.lower)out+=line([a(start),b(start)],color,.16);
  return group('',out,g.name+' · '+(open?plans[g.lower].label+' ↔ '+plans[top].label:'挑空，不停靠'));
}
function furniture(o,court){
  const {x,y:z,w,h:d,kind,practice}=o;
  if(o.core||o.jinghu)return '';
  const a=x+w/2,b=o.centerZ??z+d/2;
  let out='';
  if(practice){
    const {x:u,z:v,clearW,clearD,d:depth}=court;
    if(practice==='goal')out=box(u,v+o.side*(depth/2+.44),2.38,.88,'url(#hatch)',ink);
    if(practice==='side')out=line([[u+o.side*(clearW/2-.08),o.from],[u+o.side*(clearW/2-.08),o.to]],ink,.15);
    if(practice==='end')out=box(u,v+o.side*(clearD/2-.082),clearW,.14,ink);
    if(practice==='cone')out=circle(o.u,o.v,.2,'#f79140',light,.065);
    if(practice==='balls')out=repeat(3,i=>circle(a+.13*(i%2),b-.23*i,.11,light,ink,.04));
  }else if(kind==='plantbig')out=circle(a,b,.41,'#91b581',teal)+circle(a,b,.2,'#6c985f');
  else if(kind==='parkingline')out=box(a,b,.08,d,light);
  else if(kind==='bin')out=circle(a,b,.33,'#8b9c97',ink);
  else{
    const wide=kind==='bench'||kind==='desk',machine=['treadmill','weights','bed','sink','toilet','rug','car'].includes(kind);
    out=box(a,b,w-.13,d-(wide?.37:.13),machine?'#c9dcdd':sand,machine?teal:edge,.068,.09);
    if(['cabinet','shelf','locker','displayCase','counter','reception'].includes(kind)){
      out+=repeat(Math.max(0,w-1),i=>line([[x+i+1,b-d*.38],[x+i+1,b+d*.38]],edge,.05));
      out+=box(a,b+(o.flip?-.28:.28),w-.24,.11,edge);
    }else if(kind==='weights'){
      out+=box(a,b,1.46,.102,ink)+box(a-.63,b,.22,.5,ink)+box(a+.63,b,.22,.5,ink);
    }else if(kind==='treadmill')out+=d>w?box(a,b,.49,d*.6,teal)+box(a,b-.72,.57,.13,ink):
      box(a,b,w*.6,.49,teal)+box(a-.72,b,.13,.57,ink);
    else if(kind==='bed'||kind==='car')out+=box(a,b-d*.28,w*.7,d*.23,light,teal,.04,.08);
    else if(kind==='bench')out+=box(a,b,w-.23,.048,edge);
    else if(kind==='toilet'||kind==='sink')out+=circle(a,b,.24,light,teal);
  }
  return group('',out,o.service||o.store||kinds[kind]||kind);
}
function pitch(p){
  const practice=p.practiceCourt,[x,z]=practice?[practice.x,practice.z]:F.world(0,0);
  const w=practice?practice.d:44,d=practice?practice.w:F.halfWidth*2,r=practice?2.25:3;
  let turf=practice?box(0,0,practice.clearD,practice.clearW,'#398076'):shape(F.field,'#418268');
  const stripes=practice?16:12;
  turf+=repeat(stripes,i=>practice?rect(-w/2,-d/2+i*d/stripes,w,d/stripes+.012,i%2?'#65a883':'#70b18c'):
    rect(-w/2+i*w/stripes,-d/2,w/stripes+.012,d,i%2?'#62a37b':'#6bac83'));
  turf+=box(0,0,w,d,'none',light,.095)+line([[0,-d/2],[0,d/2]],light,.09)+circle(0,0,r,'none',light,.09)+circle(0,0,.126,light);
  for(const side of [-1,1]){
    const reach=practice?3.66:6,gap=practice?0:1.5;
    const arc=Array.from({length:37},(_,i)=>{
      const a=i*Math.PI/36;
      return [side*(w/2-reach*Math.sin(a)),gap+reach*Math.cos(a)];
    });
    for(const q of arc.slice(19))q[1]-=gap*2;
    if(!practice)arc.splice(19,0,[side*(w/2-reach),-gap]);
    turf+=line(arc,light,.084)+circle(side*(practice?5.03:13),0,.114,light);
  }
  if(practice){
    turf+=repeat(11,i=>box(1.753+i*.518,4.1,.058,.77,'#ffcf78'))+
      [-1,1].map(s=>box(4.35,4.1+s*.373,5.25,.052,ink)).join('');
    return place(x,z,90,turf);
  }
  for(const o of p.objs.filter(o=>o.jinghu)){
    const {anchor,jinghu:key}=o,[u,v]=F.local(anchor.x,anchor.z),side=Math.sign(u);
    if(key.startsWith('goal'))turf+=box(side*(w/2+.55),v,1.1,3.1,'url(#hatch)',light,.14);
    else if(key.startsWith('bench'))turf+=group('',box(u,v,4.29,.55,ink,light,.05)+box(side*12.319,v,.43,.43,'#88c7ce',ink),'替补席及水箱');
    else turf+=group('',box(u,v,.46,2.7,ink),'计分屏');
  }
  for(const [a,b,h=F.fenceHeight] of F.fence)turf+=group('',line([a,b],ink,h===F.fenceHeight?.105:.176),'栏高 '+h+' m');
  for(const gate of [F.visitPosts,...F.teamFlights.map(g=>g.mouth)])for(const post of gate)turf+=circle(...post,.13,ink,light,.044);
  const rim=(q,t)=>{const [u,,v]=F.row(q,t,0);return [u,v];};
  for(const section of F.sections){
    const {a,b,chairs}=section;
    turf+=shape([rim(a,0),rim(b,0),rim(b,1),rim(a,1)],'#b9ceca',teal);
    for(const row of chairs)for(const seat of row){
      turf+=place(seat.u,seat.v,(seat.ang+F.angle+Math.PI/2)*180/Math.PI,
        box(0,0,F.stand.pitch-.08,.43,seat.r%2?'#'+section.gate.tint:'#285965',undefined,0,.058));
    }
    const [u,v]=section.point(section.w/2,.5);
    turf+=place(u,v,F.angle*180/Math.PI,box(0,0,1.74,.93,light,'#'+section.gate.tint,.06,.16)+caption(0,0,section.id,.74));
  }
  for(const {a,b,rails,steps,treads} of F.aisles){
    turf+=repeat(steps,i=>line([rim(a,treads[i]),rim(b,treads[i])],edge,.056));
    for(const q of rails)turf+=line([rim(q,0),rim(q,1)],ink,.128);
  }
  return place(x,z,-F.angle*180/Math.PI,turf);
}

// 只为识图串联已有的楼层节点，箭头表示去向，不模拟人员寻路。
function draw(p){
  const l=p.level-building.streetLevel,level=p.level;
  const shell=l===3?F.bowl:l===2?F.outline:F.lower,publicHall=l===2;
  const xs=shell.map(a=>a[0]),zs=shell.map(a=>a[1]);
  const x0=Math.floor(Math.min(...xs))-3,z0=Math.floor(Math.min(...zs))-2;
  const width=Math.ceil(Math.max(...xs))-x0+4,height=Math.ceil(Math.max(...zs))-z0+3;
  const unit=width/65;
  const legend=[],paths=[],walls=[],background=[],icons=[],items=[],notes=[];
  const pin=(label,x,z)=>legend.push({label,x,z});
  const route=(type,...pts)=>paths.push({type,pts});
  const frame=(x,z,u,v)=>line([[x,z],[x,v],[u,v],[u,z]],ink,.18);
  const gate=(a,b)=>line([a,b],light,.37)+line([a,b],'#168b80',.14,'stroke-dasharray=".28 .16"');
  const {x:ex,front:ez}=p.lift,{x:sx,front:sz,mid:offset}=p.flight;
  background.push(shape(shell,light,ink,.27));
  if(l!==3){
    for(const r of p.rooms){
      const x=p.x0+r.x,z=p.y0+r.y;
      const tag=p.teamRooms?.find(t=>r.label===t.name);
      if(tag)background.push(rect(x+.6,z+.6,r.w-1.2,r.h-1.2,groups[tag.team?'away':'home'][1]+'26'));
      if(r.label==='折返跑道'){
        background.push(rect(x,z,r.w,r.h,'#72a09a'),repeat(r.h+1,i=>line([[x+.16,z+i],[x+r.w-.16,z+i]],light,.064)));
      }
      const cx=x+r.w/2,cz=z+r.h/2;
      if(r.label==='南门票厅')pin(r.label,cx,cz);
      else if(r.label==='东厅')pin(r.label,cx-3.2,cz-2.4);
      else if(r.label==='观众环廊')pin(r.label,cx,cz+1.9);
      else if(r.label==='饮品站'||r.label==='比赛日餐吧')pin(r.label,cx,cz-2.22);
      else if(r.label==='队史长廊')pin(r.label,cx,cz-1.57);
      else if(r.label==='参观集合')pin(r.label,cx+1.72,cz-1.8);
      else pin(r.label,cx,cz);
    }
  }
  if(l===3||p.practiceCourt)background.push(pitch(p));
  const names=new Set();
  const devices=q=>{
    for(const o of q.objs)items.push(furniture(o,q.practiceCourt));
    for(const a of [...q.activities,...q.shopDevices]){
      const x=q.x0+a.cx,z=q.y0+a.cy,label=activities[a.theme]?.name||TYPE_BY_KEY[a.type]?.name||a.theme||a.type;
      names.add(label);
      icons.push(place(x,z,45,box(0,0,.79,.79,'#ca512b',light,.112,.095)+circle(0,0,.12,light),label));
    }
    walls.push(core(q));
    for(const {x,z,w,d} of q.fittings)walls.push(box(x,z,w,d,ink));
  };
  devices(p);
  for(const g of [...F.expressFlights,...F.teamFlights,...F.gates])walls.push(stairs(g,level));
  const [west,street,east]=F.south,bus=F.busDoor,doubled=mid(F.entryFlights[0].entry,F.entryFlights[1].entry);
  if(l===-1){
    notes.push('练球馆两侧开门，东西向通道连接教室、球场和热身区。');
  }else if(l===0){
    const south=(west+east)/2,z=(bus.z0+bus.z1)/2;
    walls.push(gate([west,street],[east,street]),gate([bus.x,bus.z0],[bus.x,bus.z1]));
    pin('南门',south,street+1.46);pin('公交东门',bus.x+1.52,z);
    for(const o of p.objs){
      if(o.service&&o.kind==='reception'&&o.y===450)pin(o.service,o.x+o.w/2,o.y+o.h+1.08);
      if(o.programFixture)pin('综合服务及广播',o.x+o.w/2,o.y+o.h+1.08);
    }
    route('public',[south,street+.42],[south,doubled[1]+.83]);
    for(const g of F.entryFlights)route('public',[south,doubled[1]+.83],g.entry,g.point(g.run-.43));
    const goAround=613.8;
    route('public',[bus.x+.6,z],[goAround,z],[goAround,doubled[1]+.83],F.entryFlights[1].entry);
    const team=F.squadDoor,g=F.squadFlight;
    walls.push(gate([team.left,team.z],[team.right,team.z]));
    pin('球员入口',team.x,team.z+1.38);
    for(const side of [-1,1]){
      const path=s=>g.point(s,side*.29);
      route(side>0?'home':'away',[team.x-side*.29,team.z+.34],path(-.55),path(g.run-.42));
    }
    const x=587.5,y=441.15,turn=sx+p.flight.half+.92;
    route('tour',[x,y],[turn,y],[turn,sz+1.24],[sx-offset,sz+1.24],[sx-offset,sz+.14]);
    route('tour',[turn,y],[turn,ez+1.18],[ex,ez+1.18],[ex,ez+.11]);
    notes.push('观众从南门或公交东门进厅。参观走西侧客梯或折返楼梯。','球员入口在南门以西 16 米。专梯直达 3F 球队内廊。');
  }else if(l===1){
    for(const g of F.expressFlights)pin(g.name+'挑空',...mid(g.entry,g.door));
    notes.push('南厅双梯四面设栏。球队专梯全封闭。三梯均不停靠训练层。');
  }else if(publicHall){
    const link=S.link,mx=(link.x0+link.x1)/2;
    const {x,z0:a,z1:b}=StationEntry.jinghu.venue,mz=(a+b)/2;
    const shaft=p.reservedContacts.filter(([u,v])=>u>=Math.floor(x)&&u<garage.x1&&v<link.z-1);
    const north=Math.min(...shaft.map(k=>k[1]))+.29,south=Math.max(...shaft.map(k=>k[1]))+1;
    const right=Math.max(...shaft.map(k=>k[0]))+1-(x%1);
    walls.push(line([[x,a],[x,north],[right,north],[right,south],[x,south],[x,b]],ink,.2),
      rect(x+.09,north+.1,right-x-.19,south-north-.2,'url(#hatch)'),gate([x,a],[x,b]));
    pin('镜湖站出口',x+(right-x)/2,mz);
    const {x0:u,y0:v,x1,y1}=garage;
    background.push(rect(u,v,garage.w,garage.h,'#e5e7df'));
    walls.push(frame(u,v,x1+1,y1+1),line([[u,v],[link.x0,v]],ink,.18),line([[link.x1,v],[x1+1,v]],ink,.18),gate([link.x0,v],[link.x1,v]));
    devices(garage);pin('P3 停车楼',u+garage.w/2,v+garage.h/2);
    const {west:wx,east:ex2,cross,transfer,north:nz,south:sz2}=F.concourse;
    route('public',[x+.35,mz],[transfer,mz],[transfer,cross],[ex2,cross]);
    route('public',[mx,link.z+1.5],[mx,link.z-2.5],[transfer,link.z-2.5],[transfer,cross]);
    route('public',[ex2,cross],[wx,cross]);
    for(const z of [nz,sz2])route('public',[ex2,z],[wx,z]);
    for(const g of F.entryFlights){
      route('public',g.door,[g.door[0],cross]);
      pin(g.name,...mid(g.door,g.entry));
    }
    for(const g of F.gates){
      route('public',...g.lobby,g.point(g.run-.25));
      pin(g.name,...g.point(g.run/2));
    }
    for(const r of p.teamRooms){
      const g=F.teamFlights[r.team];
      const offset=r.team?.16:-.16;
      const approach=r.approach.slice(0,-1).map(([x,z],i)=>[x+offset,z+(i?offset:0)]);
      route(r.team?'away':'home',...approach,...r.tunnel,g.point(g.run-.19));
    }
    pin(F.squadFlight.name,...F.squadFlight.point(5.4));
    const [start]=F.visitHall,west=sx-p.flight.half-.58;
    route('tour',...F.visitHall.slice().reverse(),[ex,ez+.24]);
    route('tour',start,[west,start[1]],[west,sz+.84],[sx-offset,sz+.84],[sx-offset,sz+.11]);
    notes.push('镜湖站、P3 和南厅双梯汇入环廊。参观走北廊。','球队专梯只通内廊。裁判室、队医室和两队更衣室在同一围墙内。');
  }else if(l===3){
    const total=F.sections.reduce((sum,s)=>sum+s.chairs.flat().length,0);
    pin('比赛场地',...F.world(0,0));
    for(const g of F.gates)pin(g.name,...g.point(g.run*.5));
    for(const sector of F.sections)route('public',...sector.accessPath);
    for(const g of F.teamFlights){
      const [u,v]=mid(...g.mouth);
      route(g.team?'away':'home',g.door,F.world(u,v),F.world(u+4,v));
      pin(g.name,...F.world(u+5.72,v));
    }
    const gate=F.world(...F.visit),turn=[F.stairs[0]-.47,gate[1]-.26];
    route('tour',[sx+offset,sz+.08],[sx+offset,sz+.61],[turn[0],sz+.61],turn,gate,F.world(F.visit[0]+2.65,F.visit[1]));
    route('tour',[ex,ez+.08],[ex,ez+.86],turn);
    pin('参观入口',...F.world(F.visit[0]+5.2,F.visit[1]));
    notes.push('场地长 44 米，宽 '+2*F.halfWidth+' 米。'+F.sections.length+' 个座区，共 '+total+' 席。观众走四角梯，沿 '+F.fenceHeight.toFixed(2)+' 米低栏外侧入座。','西球门后设三道口。主队走北口，客队走南口，参观从两队之间进场。');
  }
  pin('客梯',ex-1.84,ez-.77);pin('折返楼梯',sx-2.89,sz-2.42);
  const arrows=paths.map(({type,pts})=>{
    const color=groups[type][1],pattern=type==='public'?'1.08 .26':type==='tour'?'.27 .36':'none';
    return group('class="route '+type+'"',line(pts,light,.49)+
      line(pts,color,.29,`stroke-dasharray="${pattern}" marker-end="url(#${type})"`),groups[type][0]+'动线');
  }).join('');
  const labels=legend.map(({x,z,label},i)=>group(`class="pin" data-i="${i}"`,
    circle(x,z,.81*unit,ink,light,.116*unit)+caption(x,z,index(i),.83*unit,light),label)).join('');
  const available=[...new Set(paths.map(t=>t.type))];
  const scale=5,x=x0+1,z=z0+height-.7;
  const bar=line([[x,z-.4],[x,z],[x+scale,z],[x+scale,z-.4]],ink,.13)+caption(x+scale/2,z-.63,'5 m',.84);
  const north=place(x0+width-1.9,z0+2.3,0,caption(0,-1.26,'北',.88)+shape([[0,-.55],[.55,1.04],[0,.63],[-.55,1.04]],ink));
  const svg=`<svg viewBox="${x0} ${z0} ${width} ${height}" role="img" aria-label="${p.label} ${esc(p.tenant)}">
    ${background.join('')}${walls.join('')}<g class="furn">${items.join('')}${icons.join('')}</g>
    ${arrows}<g class="numbers">${labels}</g>${north}${bar}</svg>`;
  const list=legend.map(({label},i)=>`<button data-i="${i}"><b>${index(i)}</b>${esc(label)}</button>`).join('');
  const content=notes.map(note=>'<p>'+esc(note)+'</p>').join('');
  const mark=names.size?'<div class="devices"><span>◆</span> '+[...names].map(esc).join(' · ')+'</div>':'';
  return `<article data-level="${p.label}" data-routes="${available.join(' ')}">
    <div class="canvas"><div class="sheet">${svg}</div></div>
    <aside><div class="meta"><strong>${p.label}</strong><span>地坪　${p.floorY>0?'+':''}${p.floorY.toFixed(2)} m</span></div>
    <h2>${esc(p.tenant)}</h2><div class="legend">${list}</div>${mark}<div class="notes">${content}</div></aside></article>`;
}

const doc=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>镜湖足球场 · 楼层导览</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f7f0;color:${ink};font:15px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft Yahei",sans-serif}
header,nav,.bar,.meta,footer,.tools,.layers,.filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header,footer,.bar,.meta{justify-content:space-between}header{background:#14393c;color:#fffdf1;padding:20px 3.5vw}
h1,h2{margin:0}h1{font-size:24px;letter-spacing:.08em;display:flex;align-items:center;gap:14px}h1 svg{width:47px}
h1 small{font:500 14px/1.5 inherit;font-size:14px;letter-spacing:.18em;font-weight:500;color:#bbd4c8}
button{font:inherit;font-weight:600;background:none;border:0;border-radius:5px;padding:6px 12px;cursor:pointer;color:inherit}
button:disabled{opacity:.31;cursor:default}button:not(:disabled):hover{background:#dfebe1;color:#163739}
button:focus-visible{outline:3px solid #edac4e}nav button{border:1px solid #76908b;min-width:58px}
nav button[aria-pressed=true]{color:${ink};background:#f7ce8f;border-color:#f7ce8f}
.bar{padding:13px 3.5vw;background:#fffef9;border-bottom:1px solid #d8dfd5;font-size:14px}
.filters button,.layers button,.tools button{border:1px solid #d6dfd5;display:flex;gap:9px;align-items:center}
.filters button:before{content:'';width:21px;border-top:3px solid var(--tone)}.filters [data-key=public]:before{border-top-style:dashed}.filters [data-key=tour]:before{border-top-style:dotted}
.bar button[aria-pressed=false]{text-decoration:line-through;opacity:.48}.tools button{font-size:18px;line-height:21px}
.tools .reset{font-size:14px}article{display:none;grid-template-columns:minmax(0,1fr) clamp(322px,27vw,425px)}
article.active{display:grid}.canvas{position:relative;height:calc(100dvh - 181px);min-height:530px;overflow:auto;background-color:#edf1e9;
background-image:linear-gradient(#5e877410 1px,transparent 1px),linear-gradient(90deg,#5e877410 1px,transparent 1px);background-size:26px 26px}
.sheet{width:100%;height:100%}.sheet svg{width:100%;height:100%;display:block;stroke-linejoin:round;stroke-linecap:round;font-weight:650}
.sheet svg text{user-select:none;pointer-events:none}.pin{cursor:pointer}.pin.on circle,.pin:hover circle{fill:#cb592f;stroke-width:.19}
aside{background:#fffdf7;border-left:1px solid #d2ded5;padding:24px clamp(16px,1.9vw,32px)}
.meta{color:#627b74;font-variant-numeric:tabular-nums}.meta strong{font-size:31px;color:${ink};line-height:1.1}
h2{font:700 20px/1.45 "Songti SC","STSong",serif;margin:9px 0 17px;letter-spacing:.025em}
.legend{border-top:1px solid #d8dfd5;border-bottom:1px solid #d8dfd5;padding:13px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}
.legend button{text-align:left;display:flex;align-items:center;gap:7px;font-size:14px;font-weight:500;padding:6px 3px}
.legend b{font:600 12px/24px ui-monospace,monospace;color:#fcfcf0;border-radius:50%;background:${ink};min-width:24px;text-align:center}
.legend .on b{background:#cb592f}.legend .on{background:#f6e7cf}.devices,.notes{font-size:14px;margin-top:17px;color:#395c59}.devices span{color:#ca512b}
.notes p{margin:8px 0}.notes{line-height:1.75}footer{padding:12px 3.5vw;border-top:1px solid #d6dfd5;font-size:13px;color:#536d66}
${[...Object.keys(groups),'furn','numbers'].map(k=>'.no-'+k+' .'+k+'{display:none}').join('')}
@media(max-width:980px){article{grid-template-columns:1fr}.canvas{min-height:320px;height:69vw;max-height:70dvh}aside{border:0}.legend{grid-template-columns:repeat(auto-fit,minmax(155px,1fr))}}
@media(max-width:590px){header{justify-content:center;gap:16px}nav button{min-width:51px}.bar button{font-size:13px;padding:5px 8px}.canvas{min-height:288px}.legend{grid-template-columns:1fr 1fr}}
@media print{@page{size:landscape;margin:9mm}header,.bar,footer{display:none}article{display:grid;break-after:page;grid-template-columns:1fr 310px}.canvas{height:174mm;min-height:0;overflow:hidden}.sheet{width:100%!important;height:100%!important}aside{padding:12px}.legend button{font-size:12px}.legend{gap:1px}}
</style></head><body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}
<pattern id="hatch" width=".35" height=".35" patternUnits="userSpaceOnUse"><rect width=".35" height=".35" fill="#d0dedd"/><path d="M0 .35L.35 0" stroke="#6b8b8b" stroke-width=".055"/></pattern>
</defs></svg>
<header><h1><svg viewBox="0 0 50 34" fill="none" stroke="#f6d4a1" stroke-width="2"><rect x="1" y="1" width="48" height="32" rx="11"/><rect x="7" y="7" width="36" height="20" rx="4"/><circle cx="25" cy="17" r="4.4"/><path d="M25 7V27"/></svg>镜湖足球场<small>楼层导览</small></h1>
<nav aria-label="楼层">${plans.map(p=>`<button data-level="${p.label}">${p.label}</button>`).join('')}</nav></header>
<div class="bar"><div class="filters">${Object.entries(groups).map(([key,[name,hue]])=>`<button style="--tone:${hue}" aria-pressed="true" data-key="${key}">${name}</button>`).join('')}</div>
<div class="layers"><button aria-pressed="true" data-key="numbers">编号</button><button aria-pressed="true" data-key="furn">陈设与设备</button></div>
<div class="tools"><button aria-label="缩小" id="less">−</button><button class="reset" aria-label="恢复全图" id="reset">100%</button><button aria-label="放大" id="more">＋</button><button class="reset" onclick="window.print()">打印图册</button></div></div>
<main>${plans.map(draw).join('')}</main>
<footer><span>点选编号定位区域，放大后可滚动查看细节。</span><span>潮湾市　／　镜湖　·　游戏楼层平面　　单位 m</span></footer>
<script>
const all=q=>[...document.querySelectorAll(q)],one=q=>document.querySelector(q);
let zoom=1,current;
function scale(value,focus){
  const c=current.querySelector('.canvas'),s=c.firstElementChild;
  const x=focus?focus.getBoundingClientRect().left-c.getBoundingClientRect().left+focus.getBoundingClientRect().width/2:c.clientWidth/2;
  const y=focus?focus.getBoundingClientRect().top-c.getBoundingClientRect().top+focus.getBoundingClientRect().height/2:c.clientHeight/2;
  const w=(x+c.scrollLeft)/s.clientWidth,h=(y+c.scrollTop)/s.clientHeight;
  zoom=Math.max(1,Math.min(4,value));s.style.width=s.style.height=zoom*100+'%';
  c.scrollLeft=w*s.clientWidth-c.clientWidth/2;c.scrollTop=h*s.clientHeight-c.clientHeight/2;
  one('#reset').textContent=zoom*100+'%';one('#less').disabled=zoom===1;one('#more').disabled=zoom===4;
}
one('#less').onclick=()=>scale(zoom-.5);one('#more').onclick=()=>scale(zoom+.5);one('#reset').onclick=()=>scale(1);
function select(){
  current=all('article').find(t=>t.dataset.level===location.hash.slice(1))||all('article').at(-1);
  for(const t of all('article'))t.classList.toggle('active',t===current);
  for(const b of all('nav button'))b.setAttribute('aria-pressed',b.dataset.level===current.dataset.level);
  for(const b of all('.filters button'))b.disabled=!current.dataset.routes.split(' ').includes(b.dataset.key);
  scale(1);
}
for(const b of all('nav button'))b.onclick=()=>location.hash=b.dataset.level;
for(const b of all('[data-key]'))b.onclick=()=>b.setAttribute('aria-pressed',!document.body.classList.toggle('no-'+b.dataset.key));
for(const b of all('[data-i]'))b.onclick=()=>{
  const was=b.classList.contains('on');
  if(document.body.classList.contains('no-numbers'))one('[data-key=numbers]').click();
  for(const x of all('[data-i]'))x.classList.toggle('on',!was&&x.dataset.i===b.dataset.i);
  if(!was)scale(Math.max(zoom,1.5),current.querySelector('.pin.on'));
};
window.onhashchange=select;select();
</script></body></html>`;
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,doc);
console.log(target);
