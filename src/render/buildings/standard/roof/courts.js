// 每个区域用自己的局部坐标。近景绘制细部并登记可踩物，中景并入立面，远景只投放共享轮廓。
function roofCourts(geometry,terraces){
  const {boxC,cylY,cylBetween,col3}=geometry;
  const {shade}=ColorHex;
  const iron=0x263941,aluminium=0x9bafae,cedar=0x985532,cream=0xffe7b7;
  function draw(b,y,R,place){
    const {zones,accent,walk,design}=b.roofPreview;
    const near=!!R?.site,far=!!place;
    const paving=design==='utility'||design==='solar'?0x99a9ab:0xd0b280;
    for(const [x,z,w,d] of walk){
      if(far){place('block','wall',x,y+.068,z,w,.048,d,paving);continue;}
      const length=Math.max(w,d),n=near?Math.max(1,Math.round(length/.815)):1;
      const step=length/n;
      for(let i=0;i<n;i++){
        const offset=(i+.5)*step-length*.5;
        boxC(R.wall,x+(w>d?offset:0),y+(near?.041:.068),z+(w>d?0:offset),
          w>d?step-.026:w,.046,w>d?d:step-.026,paving,near?.77+.037*(i%3):.57);
      }
      if(near)RoofPlan.item(R.site,null,x,z,w,d,y+.064);
    }
    for(const {kind,x,z,w,d,q} of zones){
      const yaw=q*Math.PI*.5,c=Math.cos(yaw),s=Math.sin(yaw);
      const X=(u,v)=>x+c*u+s*v,Z=(u,v)=>z-s*u+c*v;
      function box(u,h,v,a,t,l,color,rot=0){
        if(far)place('block','wall',X(u,v),y+h,Z(u,v),a,t,l,color,yaw+rot);
        else boxC(R.wall,X(u,v),y+h,Z(u,v),a,t,l,color,near?.87:.64,yaw+rot);
      }
      function face(vertices,tint,nx,ny,nz){
        const pts=vertices.map(([u,h,v])=>[X(u,v),y+h,Z(u,v)]);
        const len=Math.hypot(nx,ny,nz);
        const finish=[...col3(tint,near?.92:.73),(nx*c+nz*s)/len,ny/len,(nz*c-nx*s)/len];
        if(pts.length===3)R.wall.tri(...pts,...finish);
        else R.wall.quad(...pts.flat(),0,0,1,1,...finish);
      }
      function item(type,u,v,a,l,h){
        if(near)RoofPlan.item(R.site,type,X(u,v),Z(u,v),q%2?l:a,q%2?a:l,y+h);
      }
      function round(u,h,v,r0,r1,t,color,n=10){
        cylY(R.metal,X(u,v),y+h,Z(u,v),r0,r1,t,color,near?.94:.69,n);
      }
      function pipe(u,h,v,a,t,l,r,color){
        cylBetween(R.metal,X(u,v),y+h,Z(u,v),X(a,l),y+t,Z(a,l),r,color,1,near?7:5);
      }
      function crown(u,h,v,r,color,i){
        if(near)terraces.crown(R.wall,X(u,v),y+h,Z(u,v),r,i%3,color);
        else {
          round(u,h-r*.77,v,r*.48,r,r*.75,color,6);
          round(u,h-r*.02,v,r,r*.36,r*.84,shade(color,1.25),6);
        }
      }
      // 俯看能认出花心和外圈，低视角能看见茎和叶脉。花瓣向上翻，叶片向下垂。
      function rosette(u,h,v,n,phase,r,lift,tint){
        for(let j=0;j<n;j++){
          const a=j*2*Math.PI/n+phase,dx=r*Math.cos(a),dz=r*Math.sin(a);
          const point=(l,t,y1)=>[X(u+dx*l-dz*t,v+dz*l+dx*t),y+h+y1,Z(u+dx*l-dz*t,v+dz*l+dx*t)];
          const base=point(0,0,0),tip=point(1,0,lift);
          const rise=r*.26+lift*.56;
          for(const s of [-1,1]){
            const edge=point(.61,.35*s,rise*.7);
            const p=point(.55,0,rise);
            const color=col3(tint,(j%3)*.074+(s<0?.7:.925));
            const points=s===1?[base,edge,tip,p]:[base,p,tip,edge];
            R.wall.quad(...points.flat(),0,0,1,1,...color,-.5*Math.cos(a-yaw),.866,-.5*Math.sin(a-yaw));
          }
        }
      }
      function bed(u,v,a,l){
        const edge=.077;
        box(u,.25,v,a,.34,l,cedar);
        item('food',u,v,a,l,.56);
        if(far){box(u,.58,v,a,.46,l,0x427733);return;}
        box(u,.434,v,a-.085,.05,l-.085,0x30271c);
        for(const side of [-1,1]){
          box(u,.46,v+side*(l-edge)/2,a,.10,edge,0xbf8750);
          if(near){
            box(u+side*(a-edge)/2,.46,v,edge,.10,l-.15,0xbf8750);
            for(const end of [-1,1])box(u+side*(a*.5-.105),.29,v+end*l*.5,.072,.38,.032,iron);
          }
        }
        const n=Math.round(a/.64);
        for(let i=0;i<n;i++){
          const g=u+a*((i+.5)/n-.5);
          const tint=[0x489130,0x31662a,0x70942a][i%3];
          if(!near){crown(g,.604,v,.35,tint,i);continue;}
          rosette(g,.526,v,8,i,.361,.033,tint);
          rosette(g,.494,v,6,i+.8,.276,.237,shade(tint,1.22));
          for(const k of [-1,1]){
            const px=g+k*.135,pz=v+Math.sin(2.3*i+k)*.152;
            const h=.87+.125*Math.sin(i*3.76+k);
            pipe(g,.45,v,px,h,pz,.018,0x397035);
            rosette(px,h-.125,pz,3,i*.64,.15,.063,tint);
            rosette(px,h,pz,7,k,.138,.046,[0xf45638,0xfcb232,0xfff0c1,0xee869e][(i+b.seed)%4]);
            round(px,h,pz,.054,.047,.051,0xf1971e,7);
          }
        }
      }
      function tree(u,v,i){
        if(far){place('tree','wall',X(u,v),y,Z(u,v),1,1.12,1,0xffffff);return;}
        round(u,.09,v,.44,.58,.6,0xa74a26);
        round(u,.61,v,.615,.615,.14,0xcd7440);
        round(u,.74,v,.525,.52,.02,0x392c21);
        round(u,.755,v,.106,.063,1.32,0x563822,7);
        item('food',u,v,1.12,1.12,.76);
        item(null,u,v,.2,.2,2.97);
        for(const side of [-1,1]){
          pipe(u,1.21,v,u+side*.45,1.86,v+.07,.061,0x69462a);
          crown(u+side*.38,2.02+side*.1,v+.075,.76,side<0?0x275e27:0x548526,i);
        }
        crown(u,2.48,v-.2,.73,0x629427,i+1);
        if(near)for(const side of [-1,1])for(let j=0;j<6;j++){
          const a=(j/5-.5)*Math.PI*1.08+.14*i;
          const x=u+side*(.38+.628*Math.cos(a)),z=v+.075+.628*Math.sin(a);
          const h=1.808+side*.1+.14*Math.sin(a*3+i);
          pipe(x,h+.12,z,x-side*.099,h+.26,z-.09*Math.sin(a),.015,0x4f7334);
          const fruit=j%3===0?0xffb326:0xf28210;
          round(x,h,z,.039,.093,.059,fruit,7);
          round(x,h+.059,z,.093,.085,.079,fruit,7);
          round(x,h+.138,z,.085,.032,.039,fruit,7);
        }
      }
      function seat(u,v,a,side){
        const back=v+side*.305;
        item('rest',u,v,a,.61,.59);
        item(null,u,back,a,.088,1.02);
        box(u,.31,v,a-.12,.42,.52,0x66361e);
        box(u,.535,v,a,.112,.61,cream);
        box(u,.77,back,a,.495,.088,accent);
        if(near){
          for(let i=0;i<3;i++)box(u,.698+i*.135,back-side*.062,a-.07,.112,.049,0xb67536);
          for(const k of [-1,1]){
            const x=u+k*(a/2-.1);
            box(x,.178,v,.093,.17,.535,iron);
            box(x,.683,v-side*.174,.061,.212,.053,iron);
            box(x,.805,v,.102,.058,.567,cedar);
            box(x,.632,back+side*.058,.073,.735,.057,iron);
          }
          box(u,1.025,back,a+.032,.048,.144,cedar);
        }
      }
      // 座椅和树盆都立在同一层木台上，边缘低于鼠的跨步高度。
      function patio(color){
        box(0,.061,0,w,.092,d,shade(color,.76));
        if(near){
          const boards=Math.ceil(d/.265),pitch=d/boards;
          for(let i=0;i<boards;i++)box(0,.113,(i+.5)*pitch-d/2,w-.12,.013,pitch-.013,
            shade(color,[1,.84,.96,1.08,.91][i%5]));
        }
        item(null,0,0,w,d,.12);
      }
      if(kind==='court'){
        practiceCourt({w,d,box,pipe,item,near,far,seed:b.seed});
      }else if(kind==='conservatory'){
        roofConservatory({w,d,box,pipe,item,face,near,far});
      }else if(kind==='laundry'){
        dryingCourt({w,d,box,item,round,pipe,near,far,accent});
      }else if(kind==='bleachers'){
        patio(0x926439);
        seat(0,.19,w*.57,1);
        for(const k of [-1,1])bed(k*(w*.5-.556),.17,.937,1.038);
      }else if(kind==='orchard'){
        patio(0x9d7148);
        for(const side of [-1,1]){
          tree(side*(w/2-1.18),d/2-1.18,side+1);
          bed(side*w*.247,-d*.29,w*.39,1.14);
        }
        seat(0,d*.29,2.08,1);
        if(!far)for(let i=-2;i<=2;i++)box(i*1.066,.127,0,.947,.021,.77,0xc8a476);
      }else if(kind==='terrace'){
        patio(0xb97641);
        // 十二片拼色伞布，檐下有骨架和下垂的包边，主杆穿过圆桌。
        const u=-w*.19,v=0,rad=Math.min(1.91,d*.35);
        seat(u,d*.335,w*.42,1);
        seat(u,-d*.335,w*.42,-1);
        for(const side of [-1,1])bed(w*.316,side*d*.279,w*.242,.908);
        if(far){
          place('shade','wall',X(u,v),y,Z(u,v),rad,1,rad,accent);
          continue;
        }
        round(u,.105,v,.405,.32,.132,iron);
        round(u,.22,v,.11,.09,.59,iron);
        round(u,.76,v,.824,.824,.105,0xce8849,16);
        round(u,.86,v,.047,.048,1.94,0x583e31,7);
        item(null,u,v,1.38,1.38,.865);
        item(null,u,v,.096,.096,2.84);
        const rim=a=>[X(u+Math.cos(a)*rad,v+Math.sin(a)*rad),y+2.25,Z(u+Math.cos(a)*rad,v+Math.sin(a)*rad)];
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,p=rim(a),r=rim(a+Math.PI/6);
          const tone=j%2?cream:accent,angle=a+Math.PI/12-yaw;
          const nx=Math.cos(angle),nz=Math.sin(angle);
          const peak=[X(u,v),y+2.8,Z(u,v)];
          R.wall.tri(peak,r,p,...col3(tone,.91),nx*.305,.952,nz*.305);
          R.wall.tri(peak,p,r,...col3(tone,.49),-nx*.305,-.952,-nz*.305);
          R.wall.quad(...p,...r,r[0],r[1]-.15,r[2],p[0],p[1]-.15,p[2],0,0,1,1,...col3(tone,.78),nx,0,nz);
          if(near)pipe(u,2.61,v,u+rad*Math.cos(a),2.244,v+rad*Math.sin(a),.021,0x60493e);
        }
        round(u,2.79,v,.116,.07,.115,cream);
        if(near){
          round(u+.485,.864,v-.12,.12,.158,.216,0x477977);
          crown(u+.485,1.104,v-.12,.181,0x63ae40,1);
          for(const sign of [-1,1]){
            const x=u-.345,z=v+.264*sign;
            round(x,.865,z,.161,.161,.013,0xd7e6d8);
            round(x,.878,z,.068,.091,.124,cream);
            round(x,1.002,z,.076,.076,.004,0x5f351a);
            pipe(x-.065,.905,z,x-.128,.922,z,.014,cream);
            pipe(x-.128,.922,z,x-.122,.976,z,.014,cream);
            pipe(x-.122,.976,z,x-.07,.981,z,.014,cream);
          }
        }
      }else if(kind==='pergola'){
        // 花架只在一侧爬满藤蔓。横木间留透光缝，另一边让出整段坐凳。
        patio(0xa26543);
        seat(.45,d*.29,w*.56,1);
        const side=b.seed%2?1:-1;
        for(const i of [-1,1])for(const j of [-1,1]){
          const u=i*(w*.5-.31),v=j*(d*.5-.32);
          box(u,1.34,v,.153,2.49,.153,cedar);
          item(null,u,v,.153,.153,2.59);
        }
        for(const k of [-1,1])box(0,2.55,k*(d*.5-.32),w,.21,.16,cedar);
        const n=far?6:12;
        for(let i=0;i<n;i++)box(((i+.5)/n-.5)*w,2.702,0,far?.43:.163,.136,d,0xc48b54);
        if(far){box(side*w*.285,2.84,0,w*.414,.36,d,0x4e8137);continue;}
        const flower=b.seed%3?0xae79b7:0xf1c785;
        for(let i=0;i<8;i++){
          const u=side*(w*.41-.91*(i%2)),v=(Math.floor(i/2)-1.5)*.758;
          crown(u,2.84,v,.665,i%3?0x538133:0x2e6027,i);
          if(near)for(let j=0;j<3;j++){
            const height=.318+.083*((i+j)%4);
            round(u+.31*(j-1),2.68-height,v+.273*Math.cos(4*i+j),.038,.127,height,flower,6);
          }
        }
        for(const end of [-1,1]){
          const u=side*(w*.5-.31),v=end*(d*.5-.32);
          for(let i=0;i<5;i++)crown(u+.088*Math.sin(i*2),.47+i*.49,v,.338,0x487834,i);
        }
      }else if(kind==='solar'){
        // 独立的支架。整阵列几何和充能判定使用相同的台阶高度。
        const rows=d>5.5?3:2,cols=Math.floor(w/1.77),pitch=w/cols;
        const glass=[0x102953,0x122444,0x153663];
        for(let i=0;i<rows;i++){
          const z=(i+.5-rows/2)*d/rows,h=.53+i*.132;
          box(0,h-.057,z,w,.11,1.424,aluminium);
          item('solar',0,z,w,1.424,h+.02);
          if(far){box(0,h+.033,z,w-.06,.09,1.348,glass[i]);continue;}
          for(let j=0;j<cols;j++){
            const x=(j+.5-cols/2)*pitch;
            box(x,h,z,pitch-.096,.043,1.32,glass[(i+j)%3]);
            for(const side of [-1,1])box(x,.5*(h-.082),z+side*.484,.132,h-.096,.126,iron);
            if(near){
              for(let k=1;k<7;k++)box(x+(k/7-.5)*(pitch-.102),h+.024,z,.011,.006,1.32,0x6c8ea3);
              for(let k=-1;k<=1;k++)box(x,h+.024,z+k*.331,pitch-.102,.006,.012,0x7999a7);
              box(x,.095,z,.74,.111,1.267,0x435463);
              pipe(x,.13,z-.45,x,h-.128,z+.45,.033,0x728786);
            }
          }
        }
      }else if(kind==='utility'){
        // 并联风机置于有检修标线的防振底座上，双路管道在背面汇合。
        patio(0x455259);
        const r=Math.min(1.296,w*.166);
        for(const side of [-1,1]){
          const u=side*w*.233;
          box(u,.73,-.411,2.15*r,1.23,2.15*r,0x9ba8a2);
          item('fan',u,-.411,2.15*r,2.15*r,1.632);
          if(far){box(u,1.44,-.411,r*1.8,.2,r*1.8,iron);continue;}
          round(u,1.344,-.411,r,r,.193,0x465459,12);
          round(u,1.532,-.411,.899*r,.899*r,.021,0x131d23,12);
          for(let j=0;j<7;j++){
            const a=j*2*Math.PI/7;
            box(u+r*.48*Math.cos(a),1.564,-.411-r*.48*Math.sin(a),r*.739,.02,r*.235,0x738789,a+.36);
          }
          round(u,1.55,-.411,.204,.18,.067,accent);
          if(near){
            for(let i=-5;i<=5;i++)box(u+i*r*.175,1.62,-.411,.027,.025,r*1.97*Math.sqrt(1-(i*.17)**2),iron);
            for(let i=0;i<8;i++)box(u,.34+i*.11,-.42-r*1.08,r*1.86,.069,.067,iron);
            for(const edge of [-1,1])box(u+edge*r*1.01,.74,-.418-r*1.08,.086,1.18,.074,accent);
          }
        }
        for(const side of [-1,1]){
          const v=d*.308+side*.186,tint=side<0?0xb35d23:0x388694;
          box(0,.426,v,w*.75,.232,.23,tint);
          if(!far)for(const end of [-1,1]){
            const u=w*.372*end;
            pipe(u,.428,v,u,.428,.48,.116,tint);
            for(const dx of [0,.31])box(u-end*dx,.42,v,.062,.29,.285,iron);
          }
        }
        item(null,0,d*.308,w*.776,.65,.561);
        if(!far)for(const end of [-1,1]){
          box(end*w*.235,.226,d*.308,.135,.245,.707,iron);
          box(0,.131,end*(d/2-.132),w-.268,.016,.089,0xffb435);
        }
      }else if(kind==='herbs'){
        patio(0x91795a);
        bed(0,0,w-.25,1.38);
      }else if(kind==='monitor'){
        // 采光带分成可独立维护的几扇，深色泛水收边一直保留到天际线。
        box(0,.256,0,w,.476,d,iron);
        item(null,0,0,w,d,.61);
        const n=far?1:Math.max(3,Math.floor(w/1.19));
        for(let i=0;i<n;i++)box((i+.5-n/2)*w/n,.537,0,w/n-.093,.14,d-.134,i%2?0x508a99:0x6098a5);
        if(near)box(0,.629,0,w,.048,.055,aluminium);
      }
    }
  }
  return draw;
}
