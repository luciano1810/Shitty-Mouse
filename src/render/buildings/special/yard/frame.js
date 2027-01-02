function yardFrame(kit){
  const {amber, asset, at, beam, blue, box, cement, cityPart, columns, cyl, footprint, grade, half, ink,
    movable, plan, rand, red, rust, shadow, sign, silver, solid, state, steel, stock, teal, timber,
    well, white, yellow}=kit;
  function rail(x,y,z,length,angle=0,owned=true){
    const run=()=>{
      box(0,y+.15,0,length,.221,.061,amber);
      box(0,y+.994,0,length,.072,.062,red);
      box(0,y+.557,0,length,.051,.052,white);
      const n=Math.ceil(length/2.06);
      for(let k=0;k<=n;k++){
        const u=length*(k/n-.5);
        box(u,y+.539,0,.066,1.07,.066,red);
        box(u,y+.029,0,.135,.046,.081,steel);
        box(u,y+.991,0,.108,.088,.079,ink);
      }
      for(let k=.42;k<length-.14;k+=1.1)
        box(k-length/2,y+.994,0,.337,.074,.064,white);
      if(owned)solid(0,0,length,.082,y,1.042);
    };
    at(x,0,z,angle,()=>owned?asset('safetyFence',run):run());
  }
  function stairs(y){
    const w=well;
    const run=w.x1-w.mid,rise=plan.storey/2,depth=(w.z1-w.z0)/2;
    box((w.x0+w.mid)/2,y+rise-.1,w.split,w.mid-w.x0,.2,depth*2,cement);
    for(let i=0;i<2;i++){
      const z=i?w.split+depth/2:w.split-depth/2;
      const h=i?y+rise:y,dir=i?1:-1;
      for(let k=0;k<10;k++){
        const x=(i?w.mid:w.x1)+dir*run*(k+.5)/10,top=h+(k+1)*rise/10;
        box(x,top-.17,z,run/10+.003,.34,depth-.02,cement);
        box(x-dir*(run*.05-.024),top+.009,z,.046,.018,depth-.049,yellow);
      }
      const x0=i?w.mid:w.x1,x1=i?w.x1:w.mid;
      for(const side of [-1,1]){
        const edge=z+side*(depth/2-.044);
        beam([x0,h-.02,edge],[x1,h+rise-.02,edge],.114,steel);
        beam([x0,h+.981,edge],[x1,h+rise+.981,edge],.059,red);
        beam([x0,h+.42,edge],[x1,h+rise+.42,edge],.042,white);
        for(let j=0;j<=4;j++)box(x0+(x1-x0)*j/4,h+rise*j/4+.509,edge,.059,.974,.056,red);
      }
    }
    for(const z of [w.z0,w.z1])rail((w.x0+w.mid)/2,y+rise,z,w.mid-w.x0,0,false);
    rail(w.x0,y+rise,w.split,w.z1-w.z0,half,false);
  }
  function scaffold(x,z,n,angle){
    at(x,grade,z,angle,()=>{
      for(let bay=0;bay<n;bay++)at((bay+.5-n*.5)*2.54,0,0,0,()=>asset('scaffold',()=>{
        solid(0,0,2.52,1.17,0,17.25);
        for(const u of [-1,1]){
          box(u*1.253,8.69,.51,.067,17.38,.071,steel);
          box(u*1.253,8.69,-.51,.061,17.38,.071,silver);
        }
        box(0,17.319,.504,2.53,.077,.08,yellow);
        for(let k=0;k<11;k++){
          const y=k*1.6+.093;
          box(0,y,.524,2.542,.061,.062,silver);
          if(k%2===0)for(const side of [-1,1]){
            cyl(side*1.248,y,.51,.059,.121,amber,0,0,7);
            box(side*1.248,y,.565,.04,.048,.035,ink);
          }
          if(k%2===0)box(0,y,0,2.54,.112,1.12,timber);
          if(k===10)continue;
          beam([-1.24,y,.511],[1.24,y+1.54,.511],.061,steel);
          beam([1.24,y,.511],[-1.24,y+1.54,.511],.06,silver);
          // 透空网布条带在转角接缝处收边，保留底部运料通道。
          if(k>=2 && k<10 && !(k>=8 && bay===0)){
            box(0,y+.8,.424,2.51,1.474,.034,k%4===0?0x33857e:teal);
            for(let r=1;r<4;r++)box(0,y+r*.39,.45,2.521,.031,.028,0x529889);
          }
        }
        for(let k=1;k<=5;k++)box(0,k*3.2+.242,.575,2.538,.16,.064,k%2?yellow:amber);
      }));
    });
  }
  function concreteFrame(){
    const w=well,f=footprint,h=plan.storey,n=plan.floors;
    // 楼板限制镜头，行走则按梯面高度计算，避免最后两级与楼板侧边顶住。
    const soffit={type:'stairs',family:'site',cameraOnly:true,get broken(){return state.collapsed;}};
    const xs=[92.33,98.47,104.66],zs=[411.38,416.45,421.57,426.65];
    function slab(x0,z0,x1,z1,y){
      const x=(x0+x1)/2,z=(z0+z1)/2;
      box(x,y-.117,z,x1-x0,.234,z1-z0,cement);
      if(y<=grade+plan.storey+.01)kit.floorCover(x0,z0,x1,z1,y-.117);
      cityPart(...plan.world(x,z),x1-x0,z1-z0,y-.234,.234,plan.yaw,false,soffit);
    }
    function cage(x,y,z,height){
      asset('rebarCage',()=>{
        for(const s of [-1,1])for(const k of [-1,1])
          cyl(x+s*.177,y+height/2,z+k*.177,.031,height,rust,0,0,6);
        for(let i=.181;i<height-.12;i+=.362){
          for(const s of [-1,1]){
            box(x,y+i,z+s*.197,.428,.032,.028,rust);
            box(x+s*.193,y+i,z,.029,.03,.418,rust);
          }
        }
        solid(x,z,.43,.429,y,height);
      });
    }
    for(let k=0;k<n;k++){
      const y=grade+h*k,top=y+h;
      slab(f.x0,f.z0,f.x1,w.z0,top);slab(f.x0,w.z1,f.x1,f.z1,top);
      slab(f.x0,w.z0,w.x0,w.z1,top);slab(w.x1,w.z0,f.x1,w.z1,top);
      stairs(y);
      for(const z of zs)box(98.5,top-.356,z,12.91,.32,.42,0xa4a196);
      for(const x of xs){
        box(x,top-.332,419,.45,.31,15.749,0x96968e);
        for(const z of zs)asset('concretePost',o=>{
          if(!k)columns.push(o);
          box(x,y+h/2,z,.495,h,.507,k%2?0xadaea7:0xb7b4a9);
          box(x,y+.281,z,.518,.434,.534,shadow);
          if(!k){
            for(let j=0;j<4;j++)box(x,y+.443+j*.21,z,.513,.207,.522,j%2?ink:yellow);
          }
          if(!k)kit.cover(x,y+h*.5,z,.482,h-.026,.491,true);
          solid(x,z,.5,.51,y,h-.2);
        });
      }
      for(let j=0;j<2;j++){
        const a=xs[j],b=xs[j+1];
        rail((a+b)/2,top,411.124,b-a);
        rail((a+b)/2,top,426.93,b-a);
      }
      for(const x of [92.12,104.894])for(let j=0;j<3;j++)
        rail(x,top,(zs[j]+zs[j+1])/2,zs[j+1]-zs[j],half);
      // 洞口防护只在三个封闭边设置，东侧是楼梯出入口。
      for(const z of [w.z0,w.z1])rail((w.x0+w.x1)/2,top,z,w.x1-w.x0,0,false);
      rail(w.x0,top,w.split,w.z1-w.z0,half,false);
      if(k===n-1)rail(w.x1,top,(w.z0+w.split)/2,w.split-w.z0,half,false);
      // 墙体进度由下往上递减，灰缝和构造柱分段收口。
      for(let section=0;section<3;section++){
        const rows=[10,6,3,0,0][k]-(section===1?3:0);
        if(rows<=0)continue;
        at(section===2?101.6:92.379,y,section===2?426.57:413.92+section*5.1,section===2?0:half,()=>{
          asset('blockWall',()=>{
            for(let j=0;j<rows;j++)for(let i=0;i<7;i++){
              if(j>rows-3 && i>j%3+3)continue;
              if(k===0 && i>1 && i<5 && j>=4 && j<9)continue;
              box((i-3)*.598+(j%2-.5)*.3,.128+j*.254,0,.585,.244,.203,(i+j)%3?0xc39877:0xcba482);
            }
            solid(0,0,4.28,.208,0,rows*.254);
          });
        });
      }
    }
    const y=grade+n*h;
    for(const x of xs)for(const z of zs){
      if(x<94 && z<421 || x>103 && z>422){
        asset('formwork',()=>{
          box(x,y+1.42,z,.683,2.84,.709,timber);
          for(let i=0;i<6;i++)box(x,y+.27+i*.449,z,.752,.07,.761,ink);
          for(const s of [-1,1])beam([x,y+2.16,z],[x+(x<94?1.22:-1.22),y+.046,z+s*.95],.088,steel);
          solid(x,z,.76,.769,y,2.883);
        });
        cage(x,y+2.836,z,.65);
      }else cage(x,y,z,1.35+rand()*.663);
    }
    // 小块双向绑筋面及模板堆，泵管末端正下方是浇筑作业区。
    for(let j=0;j<=16;j++){
      box(101.47,y+.021,421.89+j*.242,4.748,.026,.025,rust);
      box(99.14+j*.293,y+.046,423.82,.027,.025,3.86,rust);
    }
    stock(95.28,y,418.46,0,'timber');
    stock(101.21,grade+h*2,414.58,0,'block');
    scaffold(91.31,419,6,half);
    scaffold(98.5,427.715,5,0);
    // 东侧留下两个通行跨，避免把楼梯厅围死。
    scaffold(105.648,413.82,2,-half);
    asset('siteSign',o=>{
      box(95.35,grade+7.062,411.016,5.196,1.175,.142,blue);
      solid(95.35,411.016,5.196,.14,grade+6.477,1.175);
      sign(movable(o,95.35,grade+7.062,410.94),0,0,0,5.13,1.147,'南港二期 · 1 号楼','主体施工    /    注意上方吊物','#185467');
    });
  }
  let shaft;
  function stairRails(){
    const w=well,y=grade,mid=(w.x1+w.x0)/2,run=w.x1-w.mid,H=plan.storey*plan.floors;
    // 固定护栏也是上下跑的分界。它和楼梯属于结构，随整栋框架坍塌。
    shaft={family:'site',type:'stairs'};
    const barrier=(x,z,width,depth,low,h)=>cityPart(...plan.world(x,z),width,depth,low,h,plan.yaw,false,shaft);
    for(const z of [w.z0,w.z1]){
      barrier(mid,z,w.x1-w.x0,.08,y,H+1);
      rail(mid,y,z,w.x1-w.x0,0,false);
    }
    barrier(w.x0,w.split,.08,w.z1-w.z0,y,H+1);
    rail(w.x0,y,w.split,w.z1-w.z0,half,false);
    barrier((w.mid+w.x1)/2,w.split,run,.094,y,H+1);
    const d=(w.z1-w.z0)/2;
    barrier(w.x1,w.split+d/2,.09,d,y,1.1);
    rail(w.x1,y,w.split+d/2,d,half,false);
    barrier(w.x1,w.split-d/2,.09,d,y+H,1.1);
  }
  return {concreteFrame,stairRails,get shaft(){return shaft;}};
}
