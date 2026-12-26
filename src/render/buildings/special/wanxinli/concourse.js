// 两线站厅的商业开间。坐标与店员、地图和公用商铺设备出自同一份楼层图纸。
// 货架和盆栽沿用新湾城的陈列构件，收银台留出侧向补货口。
function wanxinliConcourse(k,lot){
  const {greenWest,greenNorth,redLanding,redNorth}=StationEntry.wanxinli;
  const oak=0xa56941,ash=0xd3a26d,cream=0xffefd3,green=0x174841,brass=0xc49252;
  const glow=0xffdda1,dark=0x183936,pi=Math.PI;
  const {racks,plant}=BAY_INTERIORS;
  const cloth=[0xdc8555,0x449584,0xe3c27e,0x964d51,0x55768d,cream];
  function display(kind,i,x,z,y){
    const c=cloth[i%cloth.length];
    if(kind==='flowers'){
      plant(k,x,y,z,.69);
      for(let j=0;j<5;j++){
        const a=j*2.4;
        k.ellipse(x+.126*Math.cos(a),y+.75-.032*j,z+.124*Math.sin(a),.16,.128,.15,i%2?0xea9770:0xf1c459);
      }
    }else if(kind==='clothes'){
      k.beam([x-.18,y+.69,z],[x,y+.79,z],.019,oak);
      k.beam([x+.18,y+.69,z],[x,y+.79,z],.019,oak);
      k.box(x,y+.817,z,.023,.09,.022,brass);
      k.pad(x,y+.354,z,.31,.64,.155,c);
      for(const s of [-1,1])k.box(x+s*.18,y+.54,z,.115,.267,.136,c,'cloth',0,0,s*.295);
      k.box(x,y+.642,z+.082,.11,.039,.017,cream);
    }else if(kind==='travel'){
      k.pad(x,y+.35,z,.415,.592,.25,c);
      for(const s of [-1,1]){
        k.cyl(x+s*.14,y+.045,z,.041,.156,dark,'stone',pi/2);
        k.box(x+s*.094,y+.72,z,.024,.16,.038,brass);
        k.box(x+s*.128,y+.358,z+.126,.039,.48,.024,cream);
      }
      k.box(x,y+.788,z,.22,.031,.063,dark);
    }else if(kind==='coffee'){
      k.cyl(x,y+.153,z,.134,.306,i%2?green:0x9b5234,'stone');
      k.cyl(x,y+.317,z,.142,.034,brass);
      k.box(x,y+.158,z+.132,.152,.109,.012,cream);
    }else if(kind==='bake'){
      k.ellipse(x,y+.1,z,.35,.21,.27,0xc97d33);
      for(const s of [-1,0,1])k.box(x+s*.073,y+.196,z,.018,.009,.104,0xffcd75,'stone',.35);
    }else{
      k.box(x,y+.147,z,.315,.292,.146,c);
      k.box(x,y+.192,z+.077,.228,.082,.013,cream);
    }
  }
  function tenant({width:w,name,color,kind}){
    const small=kind==='travel',back=small?-1.64:-2.54,front=small?1.71:2.78;
    const c=parseInt(color,16),cw=small?2.39:3.15;
    const finish=kind==='bake'||kind==='coffee'?0xe6bd8c:0xe5dcc4;
    k.box(0,.007,.01,w-.04,.014,front*2,finish);
    k.box(0,1.683,back-.212,w-.17,3.363,.106,c);
    k.box(0,.339,back,w-.183,.662,.492,oak,'wood');
    k.section('sill','x',0,.682,back,w-.17,.058,.535,ash,'wood');
    for(const s of [-1,1]){
      const u=s*(w/2-.08);
      k.box(u,1.677,.02,.152,3.355,front*2,cream);
      k.box(u,1.62,front-.06,.178,3.24,.203,green,'wood');
      k.box(u,.21,front-.06,.227,.42,.234,brass);
      if(!small){
        const x=s*(w/2-.57);
        k.box(x,.356,1.8,.967,.712,1.836,c);
        k.section('sill','z',x,.723,1.8,.984,.072,1.847,ash,'wood');
        for(let i=0;i<3;i++)display(kind,i+(s+1)*2,x,1.26+i*.536,.759);
        k.box(x,.517,2.721,.786,.052,.022,brass);
      }
    }
    k.box(0,3.315,.01,w,.202,front*2+.25,cream);
    k.box(0,2.84,front,w-.066,.815,.294,c);
    k.box(0,2.423,front,w,.065,.311,brass);
    k.box(0,2.388,front-.129,w-.27,.024,.083,glow,'emit');
    k.sign(0,2.844,front+.153,3.04,.601,name,'',0,'#'+color,'#fff2cd',null);
    // 背柜分格，成衣与拉杆箱按件上架，书和面包使用不同托架。
    const count=small?2:3,span=(w-.38)/count;
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*span;
      k.box(x-span/2,.1+1.091,back,.075,2.31,.515,oak,'wood');
      k.box(x,2.255,back,span,.078,.502,ash,'wood');
      k.box(x,2.203,back+.214,span-.17,.031,.037,glow,'emit');
      if(['flowers','clothes','travel'].includes(kind)){
        for(let i=0;i<4;i++)display(kind,i+j,x+span*(i-1.5)/4,back+.053,.714);
        k.box(x,1.579,back,span,.049,.41,brass);
      }else racks(k,x,.75,back+.04,span-.12,j,kind==='books'?'cover':kind==='bake'?'bakery':'box');
    }
    // 进门左手收银，右手预留公共设备和绕到柜后的通道。
    k.box(-.44,.457,0,cw-.1,.913,.799,oak,'wood');
    k.box(-.44,.502,.397,cw-.19,.66,.03,c);
    k.box(-.44,.915,0,cw,.09,.87,cream);
    for(let i=-3;i<=3;i++)k.box(-.44+i*.122*cw,.476,.427,.022,.674,.019,brass);
    k.box(.24,1.002,0,.439,.084,.278,dark);
    k.box(.24,1.15,.011,.355,.265,.062,dark,'metal',0,-.216);
    k.box(.24,1.156,.051,.31,.21,.011,0x81baa0,'stone',0,-.216);
    if(kind==='bake'||kind==='mart'||kind==='coffee'||kind==='books'){
      k.box(-1,1.191,0,1.53,.471,.649,0xaddcde,'glass');
      k.box(-1,1.434,0,1.56,.043,.683,brass);
      for(let i=0;i<3;i++)display(kind,i,-1.476+.473*i,.071,.967);
    }
  }
  function deck(x0,z0,x1,z1,h,c){
    k.box((x0+x1)/2,h-.149,(z0+z1)/2,x1-x0,.298,z1-z0,c);
    for(let x=x0+1.2;x<x1;x+=1.2)k.box(x,h+.002,(z0+z1)/2,.014,.004,z1-z0,0xb7a284);
    for(let z=z0+1.2;z<z1;z+=1.2)k.box((x0+x1)/2,h+.002,z,x1-x0,.004,.014,0xb7a284);
  }
  const g=lot.floors[3].y,r=lot.floors[4].y;
  deck(211,92,217.23,97.6,g,0xe8cfaa);
  deck(205,97.6,greenWest.x,117.2,g,0xf5e2c4);
  // 站厅板收在商业石材下，铺装直接对接导盲带，衔接处没有台阶。
  k.box(234.98,g+.004,(greenNorth.z+80.15)/2,16.16,.008,greenNorth.z-80.15,0xe8d5b3);
  for(const [x,z,h,w] of [[greenNorth.x0,greenNorth.z,g,.75],[greenNorth.x1,greenNorth.z,g,.75],[redNorth.x0,redNorth.z,r,.61]]){
    k.box(x,h+1.98,z,w-.055,3.96,.396,cream);
    k.box(x,h+.32,z,w,.64,.42,green);
    k.box(x,h+.667,z,w,.054,.42,brass);
  }
  for(const x of [211.1,217.11]){
    k.box(x,g+.531,94.82,.133,1.062,5.66,0xa4d1cd,'glass');
    k.box(x,g+1.06,94.82,.159,.083,5.66,oak,'wood');
    for(let j=0;j<=5;j++)k.box(x,g+.537,92.08+j*1.104,.08,1.07,.077,green);
  }
  for(const s of [-1,1]){
    k.box(214.14+s*1.6,g+.009,102.47,.072,.018,27.43,green);
    k.box(214.14+s*1.5,g+.009,102.47,.044,.018,27.43,brass);
    k.box(220.62,g+.01,100.42+s*1.45,12.87,.02,.061,green);
    k.box(214.14+s*1.69,g+3.98,104.16,.181,.127,23.81,oak,'wood');
    k.box(214.14+s*1.69,g+3.9,104.16,.109,.048,23.8,glow,'emit');
    k.box(214.14+s*1.98,g+3.69,96.95,.04,1.18,.04,brass);
  }
  for(let j=0;j<8;j++){
    const z=94.42+2.88*j;
    k.box(214.14,g+4.077,z,5.98,.149,.201,green);
    k.cyl(214.14,g+3.857,z,.028,.45,brass);
    k.cyl(214.14,g+3.58,z,.35,.211,glow,'emit',0,0,.63);
  }
  k.box(214.14,g+2.86,96.95,4.31,.577,.122,green);
  k.sign(214.14,g+2.86,97.023,4.13,.521,'茶园　·　客梯　↑','',0,'#174841','#ffefce',null);
  k.sign(214.14,g+2.86,96.877,4.13,.521,'← G02 南北线　 商街 ↑','',pi,'#174841','#ffefce',null);
  for(const {x,z} of lot.floors[3].waiting){
    k.box(x,g+.206,z,.13,.41,.38,green,'metal');
    k.box(x,g+.451,z,.98,.092,.59,oak,'wood');
    k.box(x,g+.78,z+.28,.966,.596,.08,green,'metal');
    for(let i=0;i<4;i++)k.box(x,g+.58+i*.132,z+.236,.893,.103,.028,ash,'wood');
    for(const side of [-1,1]){
      k.box(x+side*.469,g+.574,z,.035,.223,.061,brass,'metal');
      k.box(x+side*.469,g+.701,z,.052,.048,.464,brass,'metal');
    }
  }
  k.box(223.71,g+1.95,103.544,4.8,1.06,.088,green);
  k.sign(223.71,g+1.95,103.493,4.52,.84,'← G02　 西关站','南北线　·　换乘海湾线',pi,'#174841','#fff2d6',null);
  deck(217.3,redLanding.z,redNorth.x1,redNorth.z,r,0xe5caa2);
  for(const [a,b,z] of [[217.3,redLanding.x0,redLanding.z],[217.3,redNorth.x0,redNorth.z]]){
    k.box((a+b)/2,r+.553,z,b-a,1.1,.145,green);
    k.box((a+b)/2,r+1.119,z,b-a,.07,.155,brass);
  }
  for(const {y,shops} of lot.floors)for(const shop of shops||[])
    k.at(shop.x,y,shop.z,shop.yaw,()=>tenant(shop));
}
