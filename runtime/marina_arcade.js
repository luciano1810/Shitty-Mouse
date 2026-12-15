// 帆影汇一楼北厅。两排设施顺着旅客流向布置，所有柜台的正面、
// 室内图足迹、拆除对象和交互范围使用同一份尺寸，不占六米宽的换乘主轴。
const TIDE_MARINA_ARCADE=(()=>{
  'use strict';
  const pi=Math.PI,sin=Math.sin,cos=Math.cos;
  const ink=0x153341,cream=0xf3ead5,walnut=0x895633,honey=0xc59150,oak=0xb47142,
    aqua=0x286761,teal=0x246e78,terra=0xad5036,gold=0xdcb670,lit=0xffe7b7;
  const paper=[0xddd3b8,0xba6339,0x234c6b,0xc69548,0x548064,0x982f3e];
  const services=[],y=.065;
  let vendor=null,served=-100;
  function build(k,item,markers){
    const line=(code)=>CITY3D.railways.find(l=>l.code===code);
    function fixture(tag,label,type,x,z,w,d,h,front,draw){
      const owner=item(type,x,z,w,d,y,h,0,()=>k.at(0,0,0,front*pi/2,draw));
      const ref={owner,tag,x,z,w,d,label};
      markers.push(ref);
      return (action,text,attrs={},s=front)=>{
        services.push({x,z,hx:w*.5,hz:d*.5,base:y,height:h,sideways:true,front:s,owner,action,label:text,...attrs});
      };
    }
    // A rounded copper edge, shared by the worktop and the upper lightbox.
    function capsule(h,width,depth,thickness,color,material='metal'){
      const r=depth*.5,c=(width-depth)*.5,outline=[];
      for(const sign of [-1,1])for(let i=0;i<=12;i++){
        const t=i*pi/12;
        outline.push([sign*(c+r*sin(t)),h,sign*r*cos(t)]);
      }
      k.panel(outline,[0,1,0],thickness,color,material);
    }
    const sideTitle=(len,h,depth,short,sub,bg)=>{
      for(const s of [-1,1])k.sign(s*len*.5,h,0,depth*.8,.374,short,sub,s*pi/2,bg,'#fff2d3','');
    };
    function island(length,depth,tone,title,subtitle,name,bg){
      for(const [h,w,d,t,c] of [[.084,length-.08,depth-.144,.152,ink],[.49,length-.12,depth-.123,.709,tone],
        [.884,length,depth,.12,cream],[.82,length-.043,depth-.046,.043,honey],
        [2.316,length+.253,depth+.239,.094,honey],[2.6,length+.235,depth+.208,.489,tone],
        [2.878,length+.32,depth+.291,.068,cream],[2.92,length+.179,depth+.23,.058,ink]]){
        capsule(h,w,d,t,c);
      }
      for(const s of [-1,1]){
        // Inside the two endcaps, never between customer and attendant.
        const x=s*(length/2-.443);
        for(const t of [-1,1]){
          k.box(x,1.578,t*depth*.181,.096,1.54,.105,honey,'metal');
          k.box(x,2.13,t*depth*.181,.105,.085,.126,ink,'metal');
        }
        for(let i=-7;i<=7;i++){
          k.box(i*(length-depth)/14,.48,s*(depth-.112)/2,.067,.615,.038,oak,'wood');
        }
        k.box(0,.197,s*(depth*.5-.031),length-depth,.032,.037,lit,'emit');
        k.box(0,2.243,s*depth*.364,length-1.37,.044,.094,lit,'emit');
        k.sign(0,2.61,s*(depth*.5+.111),length-depth-.146,.419,title,subtitle,s>0?0:pi,bg,'#fff2df','');
      }
      sideTitle(length+.257,2.61,depth,name,'',bg);
      for(let i=-3;i<=3;i++)k.box(i*.191,2.245,0,.04,.043,depth-1.04,walnut,'wood');
    }
    const help=fixture('service','换乘问询','counter',1284.6,624.4,1.66,4.36,2.94,1,()=>{
      island(4.36,1.66,teal,'旅客问询','INFORMATION   /   FERRY','旅客问询','#21616b');
      // A short route diagram is readable from the opposite row of shops.
      k.box(-.848,1.542,.066,1.316,1.128,.113,ink,'metal');
      for(const [i,c] of [0xbd483e,0x7a54a6,0x247b68].entries()){
        const t=1.849-.291*i;
        k.box(-.844,t,.129,1.09,.106,.023,c,'metal');
        for(let d=0;d<4;d++)k.cyl(-1.312+.304*d,t,.144,.044,.018,cream,'emit',pi/2);
      }
      k.box(.716,1.054,-.173,.156,.304,.196,ink,'metal');
      k.box(.712,1.293,-.173,.712,.456,.097,ink,'metal',0,.11);
      k.box(.712,1.293,-.231,.666,.392,.018,0x559ca6,'emit',0,.11);
      for(const s of [-1,1])for(let i=0;i<4;i++)
        k.box(.768+.32*s,1.034+.04*i,.425,.281,.038,.328,i===3?teal:cream,'matte',.047*i*s);
      for(const [i,t] of ['R','A','F'].entries()){
        const c=['#b44332','#604487','#217164'][i];
        k.sign((i-1)*.689,.523,.863,.507,.453,t,'',0,c,'#fff4da','');
      }
    });
    help('arrival','问询客轮柜台怎么走');
    const cafe=fixture('cafe','海盐饼屋','cafeKiosk',1294.9,624.64,1.96,4.88,2.94,-1,()=>{
      island(4.88,1.96,terra,'海盐饼屋','SALT   &   BUTTER','现烤点心','#9a462e');
      // Stacked pastry trays and the espresso machine sit at service height.
      for(const [i,x] of [-1.163,-.293,.577].entries()){
        for(const h of [1.018,1.317]){
          k.box(x,h,.29,.808,.045,.764,walnut,'wood');
          k.box(x,h+.037,.29,.737,.031,.713,cream,'stone');
          for(const s of [-1,1])for(const t of [-1,1]){
            const X=x+s*.175,Z=.29+t*.166;
            k.ellipse(X,h+.142,Z,.301,.192,.24,i===0?0xe4a24d:i===1?0xd49756:0xc47737,'matte',s*.31);
            if(i!==2)k.ellipse(X,h+.207,Z,.175,.054,.143,i?0xebc38b:0xf8df8c,'matte');
          }
        }
        k.box(x,1.009,.689,.304,.106,.017,cream,'metal');
      }
      for(const s of [-1,1]){
        k.box(s*1.342-.294,1.291,.326,.031,.706,.857,ink,'metal');
        k.box(-.294,1.309,.32+s*.416,2.713,.712,.023,0x93ced3,'glass');
      }
      k.box(-.294,1.693,.32,2.714,.074,.901,cream,'metal');
      k.box(-.294,1.647,.586,2.49,.027,.091,lit,'emit');
      k.box(1.408,1.223,.012,.49,.564,.704,ink,'metal');
      k.box(1.408,1.301,.371,.392,.235,.041,honey,'metal');
      for(let j=-1;j<=1;j++)k.cyl(1.4+j*.135,1.537,.015,.053,.103,cream);
      for(let i=-7;i<=7;i++)k.box(i*.18,2.161,.942,.178,.182,.264,i%2?terra:cream,'cloth',0,.36);
    });
    cafe('biscuit','取奶酪饼');
    for(const s of [-1,1]){
      const X=s<0?1284.58:1294.94;
      const seat=fixture('bench','休息长椅','bench',X,631.2,1.41,4.2,1.13,-s,()=>{
        k.box(0,.193,0,4.01,.386,.957,ink,'metal');
        k.box(0,.388,0,4.17,.086,1.398,walnut,'wood');
        k.box(0,.75,0,4.12,.719,.186,oak,'wood');
        for(const side of [-1,1]){
          for(let i=0;i<4;i++){
            const c=i===0?0xc88044:i===2?0x346b69:teal,x=(i-1.5)*.946;
            k.box(x,.46,.394*side,.914,.07,.57,c,'cloth');
            k.box(x,.739,.132*side,.915,.569,.096,c,'cloth',0,-.104*side);
          }
          k.box(0,.286,.49*side,3.825,.032,.037,lit,'emit');
          for(const i of [-2,0,2]){
            k.box(i*.965,.612,.389*side,.048,.386,.48,honey,'metal');
            k.box(i*.965,.81,.389*side,.069,.054,.543,walnut,'wood');
          }
        }
        k.box(0,1.103,0,4.169,.072,.237,honey,'metal');
      });
      for(const side of [-1,1])seat('wait','在换乘厅歇脚',{seats:4},side);
    }
    const press=fixture('press','潮湾报亭','shelf',1300.92,615.63,2.25,4.51,2.89,-1,()=>{
      island(4.51,2.25,ink,'潮湾报亭','TIDE   BAY','城市指南','#163849');
      for(let i=-2;i<3;i++)for(let s=0;s<3;s++){
        const x=i*.604,z=.788-.211*s,h=1.082+.339*s,tone=paper[(i+2+s)%6];
        k.box(x,h,z,.549,.466,.175,cream,'stone',0,-.225);
        k.box(x,h+.034,z+.089,.493,.293,.025,tone,'matte',0,-.225);
        k.box(x,h+.038,z+.112,.34,.044,.017,paper[0],'metal');
        k.box(x,h-.131,z+.146,.586,.112,.191,oak,'wood');
      }
    });
    press('guide','翻看帆影汇楼层指南');
    // Independent machine ownership. Breaking one destination only removes
    // that machine from the map and from the interaction resolver.
    const routes=[['R',-1,'海角站',0xa94533],['R',1,'望潮街站',0xa94533],['A',1,'白帆机场站',0x614593]];
    for(const [i,[code,dir,dest,tone]] of routes.entries()){
      const track=line(code);
      if(!track)continue;
      const action=fixture('rail',code+' '+dest,'kiosk',1294.26,618+(i-1)*.989,.79,.944,2.188,-1,()=>{
        k.box(0,.925,0,.92,1.85,.769,ink,'metal');
        k.box(0,1.992,0,.924,.354,.756,tone,'metal');
        k.sign(0,1.997,.383,.874,.271,code+'  '+dest,'',0,code==='A'?'#654895':'#a63e32','#fff9e1','');
        k.box(0,1.378,.397,.786,.724,.087,0x35444b,'metal');
        k.box(0,1.376,.451,.688,.612,.029,0x9ad8ed,'emit');
        for(let j=0;j<4;j++){
          k.box(0,1.57-j*.119,.474,.554,.062,.011,j?0x31556a:tone,'metal');
          k.box(-.187,1.57-j*.119,.488,.099,.029,.007,cream,'emit');
        }
        k.box(0,.921,.431,.701,.081,.163,honey,'metal');
        k.box(-.14,.753,.401,.324,.073,.058,0x18252c,'metal');
        k.box(.213,.776,.403,.108,.111,.066,0x4afab9,'emit');
        for(const s of [-1,1])k.box(s*.384,.35,.391,.027,.669,.049,tone,'metal');
      });
      const owner=markers.at(-1).owner;
      owner.railDir=dir;
      action('departure','查 '+code+' · '+dest+'方向',{line:track,dest});
    }
  }
  function food(){
    if(vendor===rat&&G.t>=served&&G.t-served<45)return '刚好卖完，再等 '+Math.ceil(45-G.t+served)+' 秒出炉。';
    vendor=rat;served=G.t;
    eatIngredient('cheese',CFG.eatGain);sfx.eat();
    return '拿到刚出炉的奶酪饼。';
  }
  return {build,food,services:()=>services};
})();
