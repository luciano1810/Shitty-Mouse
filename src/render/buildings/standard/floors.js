function interiorFloors({C,mixHex,shade,ensureGeo}){
  const {FLOOR_H,PROGRAMS}=FloorPlans;
  const {hashStr}=CityMath;
  const floorColors={'.':0x6e5438,',':0x8a8a80,r:0x665660,c:0x707876,a:0x3e464a,g:0x5c5e54};
  function floorColor(plan,ch,x,y){
    const p=plan.program,base=floorColors[ch]??floorColors['.'];
    if(ch==='r'&&['office','hotel','lobby'].includes(p)){
      const wool=p==='office'?0x4b626a:0x874547;
      const rhythm=(x+y+(plan.seed&3))%6;
      return shade(wool,rhythm===0?.82:rhythm===1?1.09:1);
    }
    let tint = 0;
    if (p === 'office') tint = 0x181c20;
    else if (p === 'hotel' || p === 'apartment' || p === 'lobby') tint = 0x140e08;
    else if (p === 'data' || p === 'mechanical') tint = 0x0c1820;
    else if (p === 'parking' || p === 'industrial') tint = 0x0a0c0c;
    else if (p === 'roof') tint = 0x101408;
    else if (p === 'gym') tint = 0x0c1414;
    const n = ((hashStr(x + ':' + y + ':' + plan.seed) >>> 0) & 7) / 7;
    const f = ch==='.' ? .97+n*.05 : .94+n*.10;
    return shade(mixHex(base, tint, 0.22), f);
  }
  function buildFloor(plan,batch,marina,visible=null){
    const {w,h}=plan;
    // 首层铺装略高于室外简化底图（.013），门槛和地毯仍铺在地面之上。
    const baseY = plan.planningHall ? .055 : plan.level ? .012 : .016;
    plan.surfaceY=baseY;
    const prev=batch.preview;
    if(plan.planningHall)batch.preview=true;
    const floorChar = PROGRAMS[plan.program].floor;
    batch.b.floor={pos:[],nor:[],uv:[],col:[]};
    batch.floorMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.025});
    if(plan.planningHall)batch.floorMat.color.setRGB(1.38,1.43,1.54);
    const code=plan.atrium?',':floorChar==='g'?'c':floorChar;
    // 内墙是薄墙，地板经过整格，遮蔽只沿外沿添加。
    const mask=Array.from({length:h},()=>Array(w).fill(code));
    // 材料只改变铺装，不影响通行、破坏后的底图或商场中庭。仍共用同一批地板网格。
    const finishes={bath:',',kitchen:',',locker:',',stock:'c',office:'r',studio:'a',meeting:'r'};
    for(const r of [...(plan._featureRooms||[]),...(plan.finishes||[])]){
      const finish=r.finish||finishes[r.kind];
      if(!finish)continue;
      for(let y=r.y;y<Math.min(r.y+r.h,h);y++)for(let x=r.x;x<Math.min(r.x+r.w,w);x++)
        mask[y][x]=finish;
    }
    if(!plan.planningHall)SURFACE3.ground(batch.floorMat,mask,0,0,w,h,plan.x0,plan.y0);
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        const a=plan.atrium,s=plan.stairs,e=plan.elevator;
        if(plan.marina && TIDE_MARINA_LAYOUT.isVoid(plan.level,x,y))continue;
        if(plan.level && ((a && x>=a.x && x<a.x+a.w && y>=a.y && y<a.y+a.h) ||
          (s && x>=s.gx && x<s.gx+s.w && y>=s.gy && y<s.gy+s.h) ||
          (e && x>=e.gx && x<e.gx+e.w && y>=e.gy && y<e.gy+e.h))) continue;
        // 薄隔墙两侧现在可通行，地板在墙底连续铺设。
        const wx = plan.x0 + x + 0.5, wz = plan.y0 + y + 0.5;
        if(visible&&!visible(wx,wz))continue;
        if(plan.planningHall){
          // 整块密铺，交替的两种象牙色保留分格。原先砖边的两毫米空隙会漏出楼下。
          batch.add(ensureGeo().box,(x+y)%2?0xebe3d1:0xeee7d5,'floor',wx,baseY-.091,wz,0,0,0,1,.182,1,true);
          continue;
        }
        const color=plan.marina ? marina.floorColor(plan,x,y,mask[y][x]) :
          a?((x+y)%2?0xd7c7b1:0xcab9a8):floorColor(plan,mask[y][x]===code?floorChar:mask[y][x],x,y);
        if(plan.marina && marina.trimTile(plan,batch,x,y,color))continue;
        batch.add(ensureGeo().plane, color, 'floor', wx, baseY, wz, -Math.PI / 2, 0, 0, 1, 1, 1);
      }
    }
    if(plan.planningHall){batch.preview=prev;return;}
    // 嵌边与过道同一平面构图，避让每一块已有地毯、楼梯井、门槛和破损楼板。
    const home=plan.program==='apartment',hotel=plan.program==='hotel';
    const hall=['lobby','medical','office','retail','restaurant'].includes(plan.program);
    if((home||hotel||hall)&&!plan.marina&&!plan.airport&&!plan.atrium&&!plan.newBay&&w*h>=144){
      const busy=(x,z)=>plan.objs.some(o=>!o.broken&&x>=o.x&&x<o.x+(o.w||1)&&z>=o.y&&z<o.y+(o.h||1));
      const ok=(i,j)=>{
        const x=plan.x0+i+.5,z=plan.y0+j+.5;
        const cell=plan.grid[j]?.[i];
        return cell&&!['#','X','V','D','~'].includes(cell)&&!busy(x,z)&&(!visible||visible(x,z))&&
          (!plan.exit||Math.hypot(x-plan.exit.x,z-plan.exit.y)>1.55);
      };
      const along=w>=h,n=along?w:h,m=along?h:w;
      const clear=(i,j)=>along?ok(i,j):ok(j,i);
      // 对称边线切成单格，破坏楼板时仍由原分区裁切。
      const strips=[];
      for(let j=2;j<m-2;j++){
        let begin=1;
        for(let i=1;i<n;i++){
          if(i<n-1&&clear(i,j)&&clear(i,j-1)&&clear(i,j+1))continue;
          if(i-begin>=5)strips.push({j,begin,end:i,score:i-begin-.34*Math.abs(j-m/2)});
          begin=i+1;
        }
      }
      strips.sort((a,b)=>b.score-a.score);
      const pattern=hashStr(plan.buildingId+':rug:'+plan.level)>>>0;
      const wool=home||hotel,body=wool?[0x884a3d,0x476c6e,0x735148,0x4d5e70][pattern%4]:0x506b70;
      const line=wool?0xdfb879:0xcdb697;
      if(strips.length){
        const {j,begin,end}=strips[0];
        for(let i=begin;i<end;i++){
          const u=i+.5,v=j+.5;
          const tile=(du,dv,l,t,color,level=0,angle=0)=>batch.add(ensureGeo().plane,color,wool?'cloth':'stone',
            plan.x0+(along?u+du:v+dv),baseY+.004+.002*level,plan.y0+(along?v+dv:u+du),
            -Math.PI/2,0,angle,along?l:t,along?t:l,1,true);
          tile(0,0,1,1.067,body);
          for(const s of [-1,1]){
            tile(0,s*.447,1,.025,line,1);
            tile(0,s*.404,1,.015,shade(line,.84),1);
          }
          if(i===begin||i===end-1)tile(i===begin?-.419:.419,0,.034,.871,line,1);
          if(wool){
            tile(0,0,.359,.359,line,1,Math.PI/4);
            tile(0,0,.276,.276,shade(body,.75),2,Math.PI/4);
            tile(0,0,.095,.095,line,3,Math.PI/4);
          }else if(i%2)tile(0,0,.074,.074,line,1,Math.PI/4);
        }
      }
    }

    /* 入口脚垫随门方向旋转，橡胶收边、嵌条与防滑肋合批。 */
    if (plan.exit && !plan.marina && !plan.planningHall && (!visible||visible(plan.exit.x,plan.exit.y))){
      const ex = plan.exit.x, ez = plan.exit.y;
      const vertical=/[WE]/.test(plan.exit.side||plan.entrance?.dir||'');
      const col=mixHex(PROGRAMS[plan.program].accent,0x48382b,.41);
      function strip(width,depth,height,off,y,tint,finish){
        batch.box(tint,vertical?depth:width,height,vertical?width:depth,
          ex+(vertical?off:0),y,ez+(vertical?0:off),finish);
      }
      strip(1.25,.78,.011,0,.022,0x302e2c,'rubber');
      strip(1.168,.694,.005,0,.029,col,'cloth');
      for(const s of [-1,1])strip(1.19,.013,.005,s*.351,.029,0x8b806e,'metal');
      for(let i=-6;i<=6;i++)strip(1.138,.023,.004,i*.05,.033,shade(col,.76),'cloth');
    }
  }

  function buildCeiling(plan,batch){
    if(!plan.ceiling)return;
    const {w,h,x0,y0}=plan;
    const border=plan.meta.thinWalls?0:.5;
    const up=plan.level+1<plan.storeys;
    const holes=verticalOpenings(plan,up);
    const bottom=plan.planningHall?FLOOR_H-.127:plan.ceilY-plan.floorY-.005;
    // 展馆的相邻层同时可见。地砖底面在层线下 127 毫米，另做 24 毫米饰面，
    // 避免两个朝下的面在同一深度闪烁。结构和镜头仍按原楼板底面计算。
    const lining=plan.planningHall?.024:0;
    const thick=FLOOR_H-bottom+lining;
    const pal=PROGRAMS[plan.program];
    const plaster=plan.planningHall?0xeee7d5:plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    // 实心板从外墙顶接到上一层地面。首层预览也用这份模型，不随相机朝向剖切。
    slabPanels3(x0+border,y0+border,x0+w-border,y0+h-border,holes,(l,t,r,b)=>{
      batch.box(plaster,r-l,thick,b-t,(l+r)/2,bottom-lining+thick/2,(t+b)/2);
      plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+bottom,plan.floorY+FLOOR_H));
    });

    ceilingPanels(plan,batch);
  }
  // Geometry and layout share the same mask, including the stair and lift cores.
  function ceilingPanels(plan,batch,put,visible=null,street=false){
    const {w,h,x0,y0}=plan,border=plan.meta.thinWalls?0:.5;
    const bottom=plan.ceilY-plan.floorY-.005,pal=PROGRAMS[plan.program];
    const plaster=plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    const inCore=(x,z)=>[plan.stairs,plan.elevator].some(k=>k &&
      x>=k.gx && x<k.gx+k.w && z>=k.gy && z<k.gy+k.h);
    if(plan.planningHall){
      // 原设计的灯槽嵌在窗头，保留照度计算，不在展柜上方追加通用灯架。
      // 两排漫射光分别覆盖展台和另一侧的工作、等候区，避开玻璃外的街面。
      if(put){
        const model=plan.objs.find(o=>o.diorama);
        const center=model.y-plan.y0+model.h/2;
        for(const x of [plan.w/2-2.44,plan.w/2+2.44])for(const z of [center,plan.h-center]){
          const focus=z===center;
          put(x,z,bottom-.06,5.64,focus?1.57:1.03,null,null,false,3.55,0).color=0xfff7e8;
        }
      }
      return;
    }
    if(plan.work){
      for(let z=0;z<h;z++)for(let x=0;x<w;x++){
        if(inCore(x,z))continue;
        const l=Math.max(x,border),r=Math.min(x+1,w-border);
        const t=Math.max(z,border),b=Math.min(z+1,h-border);
        const cx=x0+(l+r)/2,cz=y0+(t+b)/2;
        if(visible&&!visible(cx,cz))continue;
        if(batch&&x%5===1&&z%6===3&&x<w-1&&z<h-1&&!['#','V','~'].includes(plan.grid[z][x])){
          // 嵌入吊顶的回风口，薄片共用原有金属批次。
          const blade=(color,w,d,y,v)=>batch.add(ensureGeo().box,color,'metal',
            cx,bottom-y,cz+v,0,0,0,w,.017,d,true);
          blade(0xb8c1bc,.79,.56,.019,0);
          blade(0x324249,.692,.467,.03,0);
          for(let i=-2;i<=2;i++)blade(0x91a5a3,.68,.042,.042,i*.081);
        }
        batch?.plane(0xdde2e2,r-l-.014,b-t-.014,cx,bottom-.007,cz,Math.PI/2,0,'rough');
        if(x%3===2 && z%3===2 && x<w-1 && z<h-1){
          batch?.plane(0x6e7c7f,.874,.534,cx,bottom-.012,cz,Math.PI/2,0,'metal');
          batch?.plane(pal.light,.82,.48,cx,bottom-.016,cz,Math.PI/2,0,'emit');
          put?.(cx-x0,cz-y0,bottom-.07,5.2,1.13,null,null,false,.82,0);
        }
      }
      return;
    }
    if(street){
      // 楼壳已有结构板，只合并绘制室内同色的下表面。井道和失去支撑的格子保持通透。
      for(let z=0;z<h;z++){
        let start=-1;
        for(let x=0;x<=w;x++){
          if(x<w&&!inCore(x,z)&&visible(x0+x+.5,y0+z+.5)){
            if(start<0)start=x;
          }else if(start>=0){
            const l=Math.max(start,border),r=Math.min(x,w-border),t=Math.max(z,border),b=Math.min(z+1,h-border);
            batch.plane(plaster,r-l,b-t,x0+(l+r)/2,bottom,y0+(t+b)/2,Math.PI/2,0,'rough');
            start=-1;
          }
        }
      }
    }
    const industrial=plan.program==='industrial';
    const trim=industrial?C.metalD:mixHex(plaster,0x7e7563,.4);
    const clear=(x,z)=>x>=0&&z>=0&&x<w&&z<h&&!inCore(x,z)&&
      !['#','V','~'].includes(plan.grid[Math.floor(z)][Math.floor(x)]);
    function lamp(x,z,dx,dz,power){
      if(visible&&!visible(x0+x,y0+z))return;
      const drop=industrial?.20:0,y=bottom-drop;
      const width=industrial?.24:.17;
      const rods=drop?Math.max(2,Math.ceil((dx+dz)/3)):0;
      for(let i=0;i<rods;i++){
        const t=(i+.5)/rods-.5;
        batch?.box(trim,.025,drop,.025,x0+x+t*dx,y+drop/2,y0+z+t*dz,'metal');
      }
      batch?.model(AtelierModels.model('lightTray'),x0+x,y-.03,y0+z,dx+dz+.07,1,(width+.07)/.24,
        dx?0:Math.PI/2,[(dx||width)+.07,.06,(dz||width)+.07]);
      if(industrial&&batch){
        const length=dx+dz;
        // Conduit belongs to the same clear span as the suspended light.
        batch.add(ensureGeo().cyl,trim,'metal',x0+x,bottom-.033,y0+z,
          dz?Math.PI/2:0,0,dx?Math.PI/2:0,.024,length,.024,true);
      }
      batch?.box(pal.light,dx||width,.022,dz||width,x0+x,y-.071,y0+z,'emit');
      put?.(x,z,y-.10,5.6,power,null,null,false,dx,dz);
    }

    // Short fittings follow dining tables and rooms. Fill the remaining open space.
    if(['restaurant','apartment','hotel'].includes(plan.program)){
      const placed=[];
      function panel(x,z,gap){
        if(placed.some(([u,v])=>(u-x)**2+(v-z)**2<gap*gap))return;
        for(const len of [1.6,.76])for(const dx of [len,0]){
          const dz=len-dx;
          if(![-1,0,1].every(i=>[-1,0,1].every(j=>clear(x+i*(dx||.24)/2,z+j*(dz||.24)/2))))continue;
          lamp(x,z,dx,dz,1.95);
          placed.push([x,z]);
          return;
        }
      }
      for(const o of plan.objs)if(o.kind==='diningtable')
        panel(o.x-x0+o.w/2,o.y-y0+o.h/2,2);
      for(const r of plan.rooms)panel(r.x+r.w/2,r.y+r.h/2,2.5);
      const cols=Math.ceil(w/4.5),rows=Math.ceil(h/4.5);
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
        panel((i+.5)*w/cols,(j+.5)*h/rows,3.1);
      return;
    }

    // Keep continuous runs parallel to shelf fronts or across parking bays.
    const shelves=plan.objs.filter(o=>o.kind==='shelf');
    const horizontal=plan.program==='parking'||(shelves.length?
      shelves.reduce((sum,o)=>sum+o.w-o.h,0)>=0:w>=h);
    const across=horizontal?h:w,along=horizontal?w:h;
    const lanes=Math.max(1,Math.round(across/4));
    const overShelf=v=>shelves.some(o=>horizontal?
      v>=o.y-y0&&v<o.y-y0+o.h:v>=o.x-x0&&v<o.x-x0+o.w);
    for(let i=0;i<lanes;i++){
      const center=(i+.5)*across/lanes;
      const v=[center,center-1,center+1].find(t=>t>=1&&t<=across-1&&!overShelf(t))??center;
      let start=-1;
      for(let u=0;u<=along;u++){
        if(u<along&&[-.13,.13].every(d=>horizontal?clear(u+.5,v+d):clear(v+d,u+.5))){
          if(start<0)start=u;
        }else if(start>=0){
          const mid=(start+u)/2,len=u-start-Math.min(1.2,(u-start)*.35);
          lamp(horizontal?mid:v,horizontal?v:mid,horizontal?len:0,horizontal?0:len,industrial?1.35:1.2);
          start=-1;
        }
      }
    }
  }
  return {buildFloor,buildCeiling,ceilingPanels};
}
