// 原楼外墙决定碎料色、窗框和钢构做法。随机序列只在重建该街区时读取。
function ruinPalette({style,high,old}){
  const facade=style?.facade;
  const brick=old||facade==='brick';
  const steel=facade==='metal'||facade==='glass'||high>22;
  const wall=style?.base||(brick?0x955842:0x877c6e);
  const trim=style?.trim||0xbaaf97;
  const accent=style?.accent||0x916752;
  return {brick,steel,wall,trim,accent,
    rock:[0x49433e,0x736962,wall,0x827972,brick?0x884433:0x58534f,0x938a7e,0x534c48],
    plates:[0x696661,0x867c70,brick?0xa18670:0x8d8a83,0xa59c8a,0x72675e]};
}

function drawRemains(site,boxes,chips,detail,distant=false){
  const colors=ruinPalette(site);
  const {wall,trim,brick,steel,rock,accent}=colors;
  const {w,d,point,base,yaw}=site;
  const random=CityMath.mulberry32(site.seed);
  const count=distant?0:Math.min(328,Math.ceil(.75*w*d));
  let windows=steel&&site.high>16?2:1;
  const select=(list,r)=>list[Math.floor(r()*list.length)];
  // 烟熏的地坪仍能辨认原楼边界。砖片与玻璃在旧墙脚聚集，散入过道的部分低于步高。
  for(let i=0;i<count;i++){
    const size=.062+.59*random()**2,angle=random()*TAU;
    const [x,z]=point(w*(random()-.5)*.952,d*(random()-.5)*.949);
    const tone=select(rock,random),thickness=.053+.063*random();
    if(detail||size>.51){
      if(i%5===0)boxes.push([x,base+.026,z,size,.047,size*.6,brick?wall:0x798c8d,angle,.032]);
      else chips.push([x,base+.022,z,size,thickness,size*.74,tone,angle,.09]);
      if(detail&&i%4===2){
        const length=size*(steel?4.3:2.72);
        boxes.push([x,base+.029,z,.06+size*.25,.05,length,i%8===2?0x767371:0x4a3832,yaw+angle*.27,.031]);
      }
    }
  }
  for(const o of site.parts){
    if(o.broken)continue;
    const {x,z,low,solidShape:{c,s}}=o;
    const rand=CityMath.mulberry32(CityMath.hashStr(o.id+'|debris'));
    const range=(min,max)=>min+(max-min)*rand();
    const stone=()=>select(rock,rand);
    const a=o.w/2,b=o.d/2,h=o.top-low;
    function place(batch){
      return (u,y,v,width,height,depth,tone,turn=0,roll=0,pitch=0)=>
        batch.push([x+u*c+v*s,low+y,z-u*s+v*c,width,height,depth,tone,o.yaw+turn,roll,pitch]);
    }
    const block=place(boxes),chip=place(chips);
    if(distant&&!o.edges){
      block(0,h*.5,0,o.w,h,o.d,steel?0x706d68:wall);
      continue;
    }
    function bars(u,v,top,count,radius){
      const turn=range(-1.2,1.2);
      for(let i=0;i<count;i++){
        const tone=rand()>.5?0x422e25:0x74442d;
        const length=range(.43,1.54)*radius,first=range(-.68,.68);
        const x0=u+range(-.125,.125),z0=v+range(-.103,.103);
        let x=x0,y=top-.082,z=z0;
        for(const [roll,len] of [[first,length*.65],[first+range(-1.54,1.54),length*.35]]){
          const dx=-len*Math.sin(roll)*Math.cos(turn),dz=len*Math.sin(roll)*Math.sin(turn),dy=len*Math.cos(roll);
          block(x+dx/2,y+dy/2,z+dz/2,.031,len+.012,.031,tone,turn,roll);
          x+=dx;y+=dy;z+=dz;
        }
      }
    }
    const surface=v=>rubbleHeight(o,v)-low;
    const pitch=Math.atan2(o.rise,o.d);
    function crack(u,v,angle,length,n){
      for(let i=0;i<n;i++){
        const k=angle+range(-.56,.56),du=length*Math.cos(k),dv=-length*Math.sin(k);
        if(Math.abs(u+du)>a*.87||Math.abs(v+dv)>b*.97)break;
        block(u+du*.5,surface(v+dv*.5)+.006,v+dv*.5,length+.013,.012,.016+.013*(1-i/n),0x332d2c,
          k,Math.atan(Math.sin(k)*Math.tan(pitch)),pitch*Math.cos(k));
        if(i===1&&n>4)crack(u,v,k+1.23,length*.61,3);
        u+=du;v+=dv;
      }
    }
    if(o.fracture&&!o.edges){
      const {severity,u,v,y}=o.fracture;
      if(y>surface(v)*.75)crack(u,v,Math.atan2(v,-u),.17,5+Math.ceil(6*severity));
      else{
        const front=b-Math.abs(v)<a-Math.abs(u);
        for(let i=0;i<Math.ceil(severity*6);i++){
          const k=i-1;
          const dx=front?clamp(u+.074*k,-a*.96,a*.96):Math.sign(u)*(a+.008);
          const dz=front?Math.sign(v)*(b+.008):clamp(v+.074*k,-b*.96,b*.96);
          block(dx,clamp(y+.135*k,.08,h-.06),dz,.048,.223,.024,0x362921,front?0:Math.PI/2,i%2?.42:-.73);
        }
      }
    }

    if(o.edges){
      // 顶面由真实剖面生成。沿断边填入不同厚度与埋深的碎块、压弯的楼板和钢筋。
      const pile=o.type==='stonePile';
      const n=o.edges.length-1;
      const at=v=>{
        const t=clamp((v+b)/o.d*n,0,n),i=Math.min(Math.floor(t),n-1);
        const l=o.edges[i],r=o.edges[i+1];
        return [CityMath.lerp(l.left,r.left,t-i),CityMath.lerp(l.right,r.right,t-i)];
      };
      if(pile){
        // 原楼板斜插在塌芯中，倾角明显错开，避免呈均匀水平层叠。
        const n=Math.min(distant?3:10,Math.ceil(h*1.42));
        const glass=site.style?.facade==='glass';
        for(let j=0;j<n;j++){
          const v=b*range(-.68,.46),width=range(.68,1.58)*a;
          const u=range(-.34,.34)*a,dy=surface(v)*range(.18,.74);
          const sign=j%2?1:-1;
          const roll=sign*range(.28,.95);
          const slant=pitch+sign*range(.24,.68);
          const plateTone=glass&&j%3===1?0x507683:j%3===0?wall:select(colors.plates,rand);
          block(u,dy,v,width,range(.11,.26),b*range(.66,1.42),
            plateTone,range(-.95,.95),roll,slant);
        }
        if(distant)continue;
        if(steel&&detail){
          // 弯折钢桁架/工字钢残骸
          const tx=range(-.28,.28)*a,tz=range(-.35,.32)*b,ty=surface(tz)*.76;
          const tlen=Math.min(3.8,Math.max(o.w,o.d)*.62),tt=range(-1.2,1.2);
          block(tx,ty,tz,.09,tlen,.09,0x3f4549,tt,range(.38,1.12),range(-.35,.35));
          block(tx+.22,ty-.08,tz-.15,.07,tlen*.72,.07,0x5a4c42,tt+.65,range(-.98,-.34),range(.15,.48));
        }else if(brick&&detail){
          // 砖块与崩裂瓦片簇
          const bx=range(-.42,.42)*a,bz=range(-.42,.42)*b,by=surface(bz)*.88;
          for(let k=0;k<5;k++){
            chip(bx+range(-.38,.38),Math.max(.08,by+range(-.22,.16)),bz+range(-.38,.38),
              range(.16,.36),range(.05,.12),range(.18,.34),k%2?0x8a4834:0x6e3a2b,range(-1.5,1.5),range(-.6,.6),range(-.6,.6));
          }
        }
        if(glass&&detail){
          // 幕墙铝框与横梁残件
          const gx=range(-.3,.3)*a,gz=range(-.3,.3)*b,gy=surface(gz)*.82;
          block(gx,gy,gz,range(.8,1.45),.05,.07,0x3b444a,range(-.9,.9),range(.28,.82),range(-.3,.3));
          block(gx,gy+.06,gz,range(.65,1.2),.04,.06,0x6a7982,range(-.9,.9),range(-.82,-.28),range(-.3,.3));
        }
        const v=-b*range(.42,.88);
        if(rand()<.65||o.name==='crown')bars(range(-.23,.23)*a,v,surface(v),detail?2:1,Math.min(1.31,h*.56));
      }
      if(!detail)continue;
      const shards=Math.ceil((o.w+o.d)*(pile?2.57:1.47));
      for(let j=0;j<shards;j++){
        const along=rand()*(a+b)>a;
        const v=along?range(-b,b):(rand()<.68?-b:b);
        const [left,right]=at(v);
        const u=along?(rand()<.5?left:right):range(left,right);
        const top=surface(v);
        if(top<.19)continue;
        const r=Math.min(pile?1.48:.39,top*.86,range(.17,1.74));
        const height=r*range(.38,1.17),y=range(height*.24,top-height*.45-.07);
        const broken=rand()<.74?chip:block;
        broken(u*.924,y,v*.935,r*range(.59,1.28),height,r*range(.52,1.03),stone(),
          range(-1.38,1.38),range(-.61,.61),range(-.62,.62));
      }
      if(o.crushed){
        // 破碎层沿着各自的脊线堆积，灰砖、梁头和屋面残片分布在同一断面上。
        for(let i=0;i<Math.min(40,a*b*4.6);i++){
          const v=b*range(-.92,.92),[left,right]=at(v),u=range(left,right);
          const length=range(.23,Math.min(1.72,o.w*.61)),width=length*range(.42,1.08);
          const height=Math.min(surface(v),width*range(.19,.53));
          const item=rand()<.7?chip:block;
          item(u,surface(v)-height*.29,v,length,height,width,stone(),range(-1.4,1.4),
            range(-.41,.41),range(-.41,.41));
        }
      }
      if(o.type==='stoneLintel'){
        bars(a*.62,-b*.59,surface(-b*.59),2,.62);
      }
      if(windows&&pile&&!o.crushed&&h>1.3&&rand()<(steel?.52:.24)){
        windows--;
        // 倒下的窗带或扭曲的工字钢，保留建筑原本的配色。
        const v=b*range(-.42,.32),u=a*range(-.16,.16),span=a*range(.82,1.3);
        const length=b*range(.44,.85)/Math.cos(pitch),y=surface(v);
        const trimTone=steel?0x42484b:trim;
        for(const side of [-1,1]){
          block(u+side*span*.5,y+.006,v,.063,.08,length*range(.71,1.09),trimTone,0,0,pitch);
          const dz=side*length*.5*Math.cos(pitch);
          if(side===1||rand()<.62)block(u,surface(v+dz)+.009,v+dz,span,.066,.075,trimTone);
        }
        if(steel){
          block(u-span*.27,y+.014,v,span*.4,.041,length*.79,0x4e757f,0,0,pitch);
          block(u+span*.05,y+.006,v,.058,.091,length,0x303337,0,0,pitch);
        }
      }
      for(let j=0;j<Math.min(42,a*b*1.4);j++){
        const v=range(-.9,.9)*b,[l,r]=at(v),u=range(l*.95,r*.95);
        const size=range(.058,.36);
        chip(u,surface(v),v,size,.048,size*.71,stone(),0,0,pitch);
      }
      continue;
    }

    // 断墙、窗洞和跨在两根断柱上的低梁都有独立的支撑关系。
    const upright=o.type==='stoneWall',header=o.name==='header';
    const frame=steel?0x515154:brick?0x773f32:0x817971;
    block(0,h*.5,0,o.w,h,o.d,header?0x776e64:frame);
    if(header){
      block(0,h-.048,0,o.w+.043,.096,o.d+.047,steel?trim:0x948b7e);
      if(steel){
        for(const sign of [-1,1]){
          block(0,.045,b*sign,o.w+.06,.07,.103,0x404045);
          block(0,h-.057,b*sign,o.w+.06,.082,.127,wall);
        }
      }
      if(detail){
        for(const sign of [-1,1]){
          for(let j=0;j<Math.ceil(a*2.4);j++){
            const u=range(-a,a);
            chip(u,h*.62,b*sign,.31,.173,.119,stone(),range(-1,1),range(-.6,.6));
          }
        }
      }
    }else if(upright){
      if(steel){
        for(const side of [-1,1]){
          block(side*(a-.031),h*.5,0,.068,h,b*2+.089,wall);
          block(0,h*.414,side*(b+.008),a*1.74,h*.82,.065,wall);
        }
        block(.06*a,h*.78,b+.027,a*1.49,.082,.126,accent);
      }else if(brick&&detail){
        const rows=Math.ceil(h/.214),slice=h/rows;
        for(let j=0;j<rows;j++){
          const width=.436;
          for(let pos=-a-(j%2)*.218;pos<a;pos+=width){
            const l=Math.max(-a,pos),r=Math.min(pos+width-.016,a);
            if(l+.035>r||rand()<.105)continue;
            block((l+r)*.5,(j+.5)*slice,0,r-l,slice*.941,o.d+range(.029,.081),
              select([0x994f37,0x9c623f,0xaa6e53,0x8d4b37,wall],rand),range(-.041,.041));
          }
        }
      }else{
        block(0,h*.493,0,o.w*.87,h*.976,o.d+.027,wall);
        block(0,h*.27,0,o.w+.043,.11,o.d+.091,trim);
      }
      if(o.name!=='sill')bars(0,0,h,3,steel?1.4:.68);
      for(let j=0;j<Math.ceil(a*5);j++){
        chip(range(-a,a),h,range(-b,b)*.68,.37,range(.16,.48),.28,stone(),range(0,2),range(-.5,.5));
      }
    }
    if(o.type==='stonePier'){
      const sign=o.name==='cheek1'?1:-1;
      for(let i=0;i<8;i++){
        const v=range(-b,b),width=range(.31,.57);
        chip(sign*(a+.052),h*.46,v,width,h*range(.74,1.67),width,stone(),range(0,2),range(-.47,.47));
      }
    }
    if(detail&&!header)for(let j=0;j<12;j++){
      const u=range(-1.06,1.06)*a,v=range(-1.3,1.3)*b;
      chip(u,.022,v,range(.13,.44),range(.09,.29),range(.16,.41),stone(),range(-1.6,1.6),range(-.45,.45));
    }
  }
}
