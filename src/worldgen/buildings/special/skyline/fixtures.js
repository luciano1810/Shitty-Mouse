// 两遍使用同一套木作函数。首遍记录图纸坐标、碰撞和家具槽，挂载楼层时只写顶点区间。
function skylineFixtures(p,T=null,displays=null){
  const {design,site}=p;
  const storyKinds=new Set(['stage','copier','glasses','seal','cake']);
  const names={suite:'nightstand',work:'workstation',files:'bookshelf',lounge:'coffee',bar:'counter',
    endTable:'table',dine:'table',board:'meeting',vault:'cabinet',supply:'cabinet',gym:'treadmill'};
  if(!T){p.skyOwners=[];p.skySeats=[];}
  let m=null,cursor=0,lastDesk=null;
  function slot(kind,u=0,v=0){
    const n=cursor++;
    if(T)return p.skyOwners[n];
    const x=site.x+(m?m.x+m.c*u-m.s*v:u),z=site.z+(m?m.z+m.s*u+m.c*v:v);
    const o=RoomLayout.furnishingRecord(p,kind,Math.floor(x)-p.x0,Math.floor(z)-p.y0,1,1,true,{
      fixture:true,fixtureName:'sky:'+n,centerX:x,centerZ:z,bypassTile:true,occupiedCells:[],
      skyItem:m?design.items.indexOf(m):null
    });
    p.objs.push(o);
    return p.skyOwners[n]=p.objs.length-1;
  }
  const timber=new Set([design.theme[1],0xa16e47,0xc8a77d,0x906846,0x96785d,0xd6bc98,0xb7946b]);
  const textile=new Set([design.theme[2],0x9cafa9,0xb4b4a5,0xe8dbc2,0xdce4e0,0xede1cd,0xe6d9be]);
  const hardware=new Set([0xc29968,0xb58b54,0xb38f62,0x7e8e8f,0x788b91,0x33484c,0x32484d]);
  const live={displays,contactOnly:!T,height:p.ceilY-p.floorY,owner:null,
    finish(c,mat){
      if(mat!=='stone')return mat;
      if(timber.has(c))return 'wood';
      if(hardware.has(c))return 'metal';
      if(textile.has(c)||p.slots[this.owner]?.kind==='sofa')return 'cloth';
      if(c===0xede8db||c===0xe4e1d6)return 'plaster';
      if(c===0xf4f0e7||c===0xf4f1e9)return 'ceramic';
      return mat;
    },
    begin(item){
      m=item;lastDesk=null;
      this.owner=slot(names[m.type]||m.type);
    },
    wrap(kind,fn){
      if(storyKinds.has(m?.type))return fn;
      return function(...args){
        const prev=live.owner;
        const [u,v,a=0]=args;
        const i=live.owner=slot(kind,kind==='monitor'&&args.length<3?0:u,kind==='bed'?-m.d/2+1.337:v);
        if(!T){
          if(kind==='desk')lastDesk=i;
          if(kind==='chair'||kind==='sofa'){
            const o=p.objs[i],ang=(kind==='chair'?Math.atan2(-Math.cos(a),-Math.sin(a)):Math.PI/2)+m.a*Math.PI/180;
            Object.assign(o,{ang,seat:p.level+':'+i,tableSlot:lastDesk});
            p.skySeats.push({x:o.centerX,z:o.centerZ,ang,slot:i,tableSlot:lastDesk,area:m.name,type:m.type});
          }
        }
        try{return fn(...args);}finally{live.owner=prev;}
      };
    }};
  const k=SkylineDraft.model(T,site,live);
  if(!T){
    const seen=new Set();
    function fit(x,z,w,d,low,h,yaw=0,round=false){
      const slot=live.owner,o=p.objs[slot];
      if(low+h<.105||low>2.75||(Math.max(w,d)<.065&&h<.13)||Math.min(w,d,h)<.001)return;
      if(o)seen.add(slot);
      p.fittings.push({type:o?.kind||'trim',x:x+site.x,z:z+site.z,w,d,
        low:SkylinePlan.finishY(p,low),h:SkylinePlan.finishY(p,low+h),yaw,round,slot});
    }
    k.box=(c,x,y,z,w,h,d)=>fit(x,z,w,d,y-h/2,h);
    k.drum=(c,x,y,z,r,h,r2=r)=>fit(x,z,2*Math.max(r,r2),2*Math.max(r,r2),y,h,0,true);
    k.slab=(color,loop,y,h)=>{
      // Use the actual board axes. Rotated terrace furniture has no parent room.
      const a=m?m.a*Math.PI/180:Math.atan2(loop[1][1]-loop[0][1],loop[1][0]-loop[0][0]);
      const c=Math.cos(a),s=Math.sin(a);
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(const [x,z] of loop){
        const u=x*c+z*s,v=z*c-x*s;
        l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
      }
      fit(((l+r)*c-(t+b)*s)/2,((l+r)*s+(t+b)*c)/2,r-l,b-t,y,h,-a);
    };
    k.beam=(color,a,b,w)=>{
      const [x,y,z]=a,[u,v,t]=b;
      fit((x+u)/2,(z+t)/2,Math.hypot(x-u,z-t)+w,w,Math.min(y,v),Math.abs(v-y)+w,-Math.atan2(t-z,u-x));
    };
    SkylineDraft.fittings(k,site,design);
    // Pure containers may consist solely of subobjects. They should not leave invisible hit targets.
    const remap=[],kept=[];
    for(const [i,o] of p.objs.entries())if(seen.has(i)||!o.fixtureName){
      remap[i]=kept.length;kept.push(o);
    }
    p.objs=kept;
    p.skyOwners=p.skyOwners.map(i=>remap[i]);
    for(const f of p.fittings)if(f.slot!=null)f.slot=remap[f.slot];
    for(const s of p.skySeats){
      s.slot=remap[s.slot];s.tableSlot=remap[s.tableSlot];kept[s.slot].tableSlot=s.tableSlot;
    }
    return;
  }
  SkylineDraft.fittings(k,site,design);
  if(cursor!==p.skyOwners.length)throw Error('木作构件数量与图纸不一致 '+p.buildingId+' '+p.label);
  return k.batches;
}
if(typeof module!=='undefined')module.exports=skylineFixtures;
