// 帆影汇的北翼是两层挑高的共同大厅。唯一的街道玻璃门朝北，
// 电梯、楼梯、商铺、候船区之间没有第二套门槛或露天接驳路。
const TIDE_MARINA_HALL=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT,m=TIDE_MARINA_FORM;
  const stone=0xe2d9c6,ivory=0xf9efd6,cedar=0xb07b50,navy=0x123345,bronze=0xb17c43,
    golden=0xe7bf80,lit=0xffebbb,teal=0x167571,steel=0x476876,water=0x7dc4cb;
  const axis=m.axis,y=.065,up=[0,1,0];
  // Two-sided concourse clock follows the same local hour as the sky.
  // Only four pivot transforms change. No canvas textures in the frame loop.
  const hands=[],fixtures=[];
  let minute=-1;
  function update(hour){
    if(!hands.length)return;
    const n=Math.floor(hour*60);
    if(n===minute)return;
    minute=n;
    for(const h of hands)h.node.rotation.z=-2*PI*(n%h.period)/h.period;
  }
  function clock(parent,k,x,z){
    const h=4.16;
    for(const s of [-1,1]){
      k.beam([x+s*.397,5.99,z],[x+s*.397,h+.531,z],.024,bronze);
      k.at(x,h,z,s>0?0:PI,()=>{
        k.cyl(0,0,.076,.745,.157,navy,'metal',PI/2);
        k.cyl(0,0,.156,.698,.043,golden,'metal',PI/2);
        k.cyl(0,0,.181,.63,.022,0xffedcd,'emit',PI/2);
        for(let n=0;n<60;n++){
          const a=n*PI/30,main=n%5===0,r=main?.52:.557;
          k.box(r*Math.sin(a),r*Math.cos(a),.199,main?.056:.012,main?.135:.045,.013,navy,'metal',0,0,-a);
        }
        k.cyl(0,0,.248,.053,.042,bronze,'metal',PI/2);
      });
      const face=branch(parent,'帆影汇 · 站钟',x,h,z+s*.207,s>0?0:PI);
      for(const [period,len,width,c] of [[720,.366,.048,navy],[60,.531,.026,0x914426]]){
        const node=branch(face,period===60?'分针':'时针',0,0,period===60?.019:0);
        const arm=new Kit(node,0);
        arm.box(0,len*.4,0,width,len,.012,c,'metal');arm.finish();
        hands.push({node,period});
      }
    }
  }
  function lintel(k){
    // A single transom bridges the small height difference between
    // the concourse ceiling and the shopping arcade's deeper slab.
    const x=(1276.25+1315)/2,z=m.y0;
    k.box(x,9.225,z-.113,38.75,.665,.457,navy,'metal');
    for(const h of [8.894,9.437])k.box(x,h,z-.12,38.75,.066,.493,ivory,'metal');
    k.box(x,8.846,z-.046,38.75,.037,.098,lit,'emit');
    for(let a=1276.44;a<1314.97;a+=.305)
      k.box(a,9.196,z-.052,.092,.456,.616,cedar,'wood');
    for(const h of [2.97,8.934]){
      k.box(axis,h,z,6.439,.232,.874,navy,'metal');
      for(const s of [-1,1]){
        k.box(axis,h+.052,z+s*.445,6.456,.047,.029,golden,'metal');
        k.box(axis,h-.092,z+s*.445,6.433,.027,.036,lit,'emit');
        for(let j=0;j<7;j++){
          const w=.069+.023*j,dz=.778+.061*j;
          k.box(axis+s*(3.095+j*.147),h-1.469,z,w,2.97,dz,j%2?bronze:cedar,'wood');
        }
      }
    }
  }

  // Clip the canopy around the actual diagonal two-run stair and lift shaft.
  function lid(k){
    const f=m.facing;
    const local=([x,z])=>[(x-m.shaft.x)*f.x+(z-m.shaft.z)*f.z,
      (z-m.shaft.z)*f.x-(x-m.shaft.x)*f.z];
    const world=([a,b],h)=>[m.shaft.x+a*f.x-b*f.z,h,m.shaft.z+a*f.z+b*f.x];
    let poly=m.wing.map(local);
    for(const [index,side,limit] of [[0,1,1.65],[0,-1,1.65],[1,1,8.3],[1,-1,1.45]]){
      const span=[],remain=[];
      let a=poly.at(-1),u=a[index]*side-limit;
      for(const b of poly){
        const v=b[index]*side-limit;
        if((u>0)!==(v>0)){
          const t=u/(u-v),cross=a.map((q,j)=>q+(b[j]-q)*t);
          span.push(cross);remain.push(cross);
        }
        (v>0?span:remain).push(b);
        a=b;u=v;
      }
      if(span.length>2)k.panel(span.reverse().map(q=>world(q,9.055)),up,.13,stone,'metal');
      poly=remain;
    }
    // A continuous rim on the glazed stair void. No opaque floor over the stairs.
    for(let i=0;i<poly.length;i++)k.beam(world(poly[i],8.93),world(poly[(i+1)%poly.length],8.93),
      .053,bronze,'metal',true);
  }
  function build(parent,owners,{assets,contacts,arcade}){
    const hall=branch(parent,'帆影汇  ·  轨道及客运大堂');
    const k=new Kit(hall,0,true);
    function item(type,x,z,w,d,low,h,angle,draw){
      const o=assets.asset(type,'city');
      const u=Math.abs(Math.cos(angle)),v=Math.abs(Math.sin(angle));
      assets.bounds(o,x,low,z,w*u+d*v,h,w*v+d*u);
      o.bypassTile=true;
      k.object(o,()=>k.at(x,low,z,angle,()=>draw(o)));
      contacts.cityPart(x,z,w,d,low,h,angle,false,o);
      owners.push(o);
      return o;
    }
    // Concentric spandrels follow the curve continuously. Glazing is made
    // of individual replaceable bays, not a non-interactive backdrop.
    function front(a,b){
      const [x,z]=a,dx=b[0]-x,dz=b[1]-z,w=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx);
      if(w<.001||z===636&&b[1]===636)return;
      const n=Math.ceil(w/2.18),span=w/n;
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,u=x+dx*t,v=z+dz*t;
        for(const [base,h] of [[.055,3.105],[3.16,3.04],[6.20,2.90]]){
          item('glass',u,v,span,.104,base,h,angle,()=>{
            k.box(0,h/2,0,span-.031,h-.059,.042,base>3.3?0x458395:water,'glass');
            k.box(-span/2,h/2,0,.073,h,.162,navy,'metal');
            k.box(0,.039,0,span,.085,.126,bronze,'metal');
            k.box(0,h-.039,0,span,.076,.126,steel,'metal');
            if(base<1){
              for(const strip of [.92,1.046])k.box(0,strip,0,span,.039,.066,ivory,'metal');
              k.box(0,.165,0,span,.25,.153,stone,'stone');
            }
            k.box(-span/2+.036,h/2,-.141,.048,h,.154,golden,'metal');
          });
        }
      }
      k.at(x+dx/2,0,z+dz/2,angle,()=>{
        for(const h of [6.14,8.97]){
          k.box(0,h-.067,-.14,w+.113,.245,.448,ivory,'metal');
          k.box(0,h-.163,-.373,w+.093,.043,.04,golden,'metal');
          k.box(0,h-.181,-.205,w+.067,.042,.101,lit,'emit');
        }
      });
    }
    let last=m.wing.at(-1);
    for(const b of m.wing){
      if(last[1]===m.streetZ&&b[1]===m.streetZ){
        front(last,[m.streetX-3,m.streetZ]);
        front([m.streetX+3,m.streetZ],b);
        k.box(m.streetX,4.634,m.streetZ,6,2.89,.066,water,'glass');
        for(let i=-2;i<=2;i++)k.box(m.streetX+1.5*i,4.63,m.streetZ,.08,2.89,.13,bronze,'metal');
        frontHigh(k);
      }else front(last,b);
      last=b;
    }
    lid(k);lintel(k);clock(hall,k,axis,628.85);
    // Interior guides are inlaid; the player, baggage and debris share the
    // finished stone plane. The ticket barriers are upstairs on R and A.
    for(let z=611;z<636;z+=2)k.box(1295.5,y+.0009,z,38.86,.0018,.013,0x9f998a,'stone');
    for(let x=1277;x<1315;x+=2)k.box(x,y+.0009,622.5,.013,.0018,25,0x9f998a,'stone');
    function stripe(x,z,u,v,width,c){
      k.box((u+x)/2,y+.0024,(v+z)/2,width,.003,Math.hypot(v-z,u-x),c,'metal',Math.atan2(u-x,v-z));
    }
    for(const s of [-1,1]){
      for(const off of [2.67,2.8])stripe(axis+s*off,619.85,axis+s*off,635,.034,bronze);
      // Keep the middle reserved for the colour key. Mark two separate
      // walking lines so a passenger following the arrows can pass another.
      const lane=axis+s*m.aisleOffset;
      for(let z=620;z<635;z+=4)for(const d of [-1,1])
        stripe(lane+d*.306,z-s*.319,lane,z,.106,navy);
    }
    for(const [a,c,w] of [[0,0xb98650,.118],[-.32,0xa24039,.048],[-.19,0x7056a6,.048],[.22,0x208472,.048]]){
      const x=axis+a,u=x-w/2,v=x+w/2;
      stripe(x,614.8,x,635,w,c);
      k.panel([[u,.067,635],[u,.018,636],[v,.018,636],[v,.067,635]],up,.002,c,'metal');
    }
    stripe(1295,610.15,1295,614.8,.105,bronze);
    stripe(1295,614.8,1289.5,614.8,.105,bronze);
    // The north wing continues the internal timber ceiling and the light
    // well. Slim recessed lights alternate with sculptural oak ribs.
    for(let x=1277.25;x<1314.8;x+=.72){
      const depth=x<1288.53?13.27:x>1310.3?16.42:24.33;
      k.box(x,6.019,635.83-depth*.5,.119,.156,depth,cedar,'wood');
      if(Math.round((x-1277.25)/.72)%4===1)k.box(x,5.931,635.83-depth*.5,.074,.029,depth,lit,'emit');
    }
    for(const z of [622.65,634.28]){
      for(const x of [1285.42,1293.58,1306.59]){
        k.beam([x,5.9,z],[x,3.56,z],.024,navy);
      }
      k.box(axis,3.96,z,8.87,.88,.118,navy,'metal');
      k.sign(axis,3.966,z-.073,8.72,.779,
        z===622.65?'帆 影 汇　 ·　 客轮码头　↑':'F  候船厅　↑　　 商场电梯　↖',
        z===622.65?'HARBOUR  PLAZA     /     F   FERRY':'FERRY  LOUNGE      /      MALL  LIFTS',PI);
      k.sign(axis,3.966,z+.073,8.72,.779,'R  海湾线　　 A  机场快线　↑','METRO    /    AIRPORT  EXPRESS',0);
      k.box(1306.59,3.967,z,3.64,.658,.123,teal,'metal');
      k.sign(1306.59,3.967,z-.076,3.51,.57,'港 湾 里','MARKET',PI,'#195352','#ffebbe','');
      k.sign(1306.59,3.967,z+.076,3.51,.57,'北门　↑','NORTH EXIT',0,'#195352','#ffebbe','');
    }
    // Compact retailers face the 6 m public aisle. The old footbridge site
    // is now occupied by these shop bays and the two-level station atrium.
    for(const [j,z] of [616.98,623.31,629.73].entries()){
      const x=1306.59;
      const shade=[0x126555,0x8f4938,0x1e4566][j];
      const names=['潮 湾 花 市','渔 人 书 店','行 李 寄 存'];
      const subtitles=['FLOWER  MARKET','FERRY  BOOKS','BAGGAGE'];
      const owner=item(j?'shelf':'planter',x,z,1.18,4.43,y,2.57,0,()=>{
        k.box(0,.135,0,1.19,.28,4.44,stone,'stone');
        for(const u of [-.496,.496])for(const d of [-2.14,2.14])
          k.box(u,1.39,d,.074,2.54,.081,bronze,'metal');
        k.box(0,2.423,0,1.291,.438,4.58,shade,'metal');
        for(const s of [-1,1])k.sign(s*.659,2.426,0,4.32,.414,names[j],subtitles[j],s*PI/2,
          ['#186659','#874636','#204764'][j],'#fff6d8','');
        if(j===0){
          for(let i=-3;i<=3;i++){
            const zz=i*.569;
            k.cyl(0,.547,zz,.27,.553,0xa36a54,'stone',0,0,1.29);
            for(let n=0;n<4;n++){
              const a=n*PI/2+.16*i;
              k.ellipse(.269*Math.cos(a),1.08+.119*Math.sin(i+2*n),zz+.169*Math.sin(a),
                .45,.92,.456,[0x518763,0x6c8c56,0x385e48][(n+3+i+3)%3],'matte');
              k.ellipse(.24*Math.cos(a),1.457+.09*Math.cos(n+i),zz+.186*Math.sin(a),
                .2,.185,.243,n%2?0xdd9162:0xffce9e,'matte');
            }
          }
        }else if(j===1){
          for(let n=0;n<4;n++){
            k.box(0,.305+n*.46,0,1.186,.076,4.24,cedar,'wood');
            for(let t=-9;t<=9;t++){
              const h=.26+.072*Math.sin(t+1.43*n);
              k.box(0,.345+n*.46+h/2,t*.215,.992,h,.176,
                [0x976448,0xe0b681,0xa4563a,0x284e64,0xeee0b3][(t+9+n)%5],'matte');
            }
          }
        }else{
          k.box(0,1.188,0,1.081,1.943,4.32,navy,'metal');
          for(const s of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<7;j++){
            k.box(s*.55,.55+i*.636,(j-3)*.608,.045,.608,.574,ivory,'metal');
            k.box(s*.582,.659+i*.636,(j-3)*.608-.112,.021,.08,.158,navy,'metal');
          }
        }
      });
      fixtures.push({x,z,w:1.18,d:4.43,owner,tag:'shop',label:names[j].replace(/ /g,'')});
    }
    arcade.build(k,item,fixtures);
    // Timber seating winds around a pair of trees above the metro hall.
    for(const x of [1280.54,1299.75])for(const z of [625.22,632.12]){
      const owner=item('planter',x,z,2.7,2.7,y,4.051,0,()=>{
        k.cyl(0,.19,0,1.28,.375,stone,'stone');
        k.cyl(0,.407,0,1.365,.095,cedar,'wood');
        k.cyl(0,.51,0,.768,.18,bronze);
        k.cyl(0,.6,0,.725,.072,0x584942,'matte');
        k.cyl(0,1.553,0,.114,2.19,0x825b3e,'wood',0,0,.65);
        for(let i=0;i<8;i++){
          const u=Math.sin(i*2.4),v=Math.cos(i*2.4),h=2.15+i*.161;
          k.beam([0,1.65,0],[.53*u,h,.51*v],.044,cedar,'wood');
          k.ellipse(.6*u,h,.56*v,1.31,1.031,1.27,[0x52815c,0x7b9c51,0x37654d][i%3],'matte');
        }
      });
      fixtures.push({x,z,w:2.7,d:2.7,owner,tag:'tree'});
    }
    // The central school of suspended sails marks the location of the quay
    // without adding a pillar or prop in the walking path.
    for(let i=0;i<29;i++){
      const a=i*.287,x=1296.62+2.36*Math.cos(a),z=614.6+i*.635,h=3.97+.499*Math.sin(1.62*a);
      k.beam([x,5.945,z],[x,h,z],.011,bronze);
      const hue=[ivory,golden,water][i%3];
      k.at(x,h,z,a,()=>{
        k.panel([[-.513,0,0],[.253,-.064,-.37],[.893,0,0]],[0,1,0],.018,hue,'metal');
        k.panel([[-.513,0,0],[.893,0,0],[.19,.395,.271]],[0,1,0],.018,hue,'metal');
      });
    }
    k.finish();
    return hall;
  }

  function frontHigh(k){
    const z=m.streetZ,x=m.streetX;
    k.box(x,7.624,z,6.01,2.62,.028,water,'glass');
    for(let j=-2;j<=2;j++)k.box(x+1.5*j,7.618,z,.064,2.67,.12,navy,'metal');
    for(const h of [6.176,8.91])k.box(x,h,z-.1,6.125,.254,.265,ivory,'metal');
    // A scallop over the high glass street entrance. The eave is cut back
    // at the lift, and its soffit never projects into the roadway.
    const v=(t,u)=>[x+21.4*(t-.5),4.301+.73*Math.sin(2*PI*t)+u*.422,z-.118-u*(.62+.982*Math.sin(t*PI))];
    for(let i=0;i<36;i++){
      const a=i/36,b=(i+1)/36,p=v(a,1),q=v(b,1);
      k.panel([v(a,0),p,q,v(b,0)],up,.128,ivory,'metal');
      k.beam(p,q,.115,stone,'metal',true);k.beam(p,v(a,0),.038,cedar,'wood',true);
      k.beam([p[0],p[1]-.122,p[2]],[q[0],q[1]-.122,q[2]],.022,lit,'emit');
    }
    k.sign(x,5.481,z-.235,11.33,1.018,'帆影汇　 ·　 帆影码头站','FAN YING    /    R  METRO     A  AIRPORT     F  FERRY',PI);
  }
  return {build,update,fixtures:()=>fixtures};
})();
