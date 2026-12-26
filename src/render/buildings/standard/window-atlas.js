let facadeRoomSheet;
// 图集里 0–3 分别为起居、餐厨、书房、卧室，开间和图集绘制共用同一索引。
function windowLayout(i){return (i+(i>>3)*3+(i>>2))%4;}
// 中、远景各一对底色与灯光图。窗框、窗帘、家具和花台在两张图上用同一
// 局部坐标遮住室内光，避免夜里竖挺消失，整排窗变成一片发光的白色矩形。
function shadeFacadeBay(g,e,x,y,w,h,seed,lit,mullion,transom,commercial){
  const roll=FacadeSeed.rngFor(seed>>>0),cool=roll();
  const shade=(a,b,c,d,light,colour='rgba(27,46,52,.64)')=>{
    const u=x+w*a,v=y+h*b,dw=w*c,dh=h*d;
    g.fillStyle=colour;g.fillRect(u,v,dw,dh);
    if(lit){
      e.fillStyle='rgba(0,0,0,'+light+')';
      e.fillRect(u,v,dw,dh);
    }
  };
  // Passers-by can still see the returns at the sides and the shadowed soffit.
  shade(0,0,.088,1,.57);shade(.938,0,.062,1,.42);
  shade(.088,0,.85,.064,.33);
  shade(0,.853,1,.147,.66);
  if(lit)shade(.06,.06,.88,.795,.025+.25*roll(),'rgba(51,71,79,.09)');
  const mode=roll();
  if(mode<.32){
    const a=.18+.34*roll();
    shade(0,0,1,a,.48,cool<.5?'rgba(85,110,116,.58)':'rgba(156,130,99,.53)');
    shade(0,a-.045,1,.055,.79);
  }else if(mode<.7){
    const width=.13+.27*roll();
    shade(roll()<.5?.04:.96-width,0,width,1,.56,cool<.5?'rgba(41,79,80,.49)':'rgba(89,58,47,.58)');
  }
  if(commercial){
    const a=.16+.38*roll();
    shade(.07,.744,.86,.073,.81);
    shade(a,.498,.232,.19,.89);
    shade(a+.086,.679,.064,.076,.76);
  }else if(roll()<.66){
    const h0=.19+.24*roll();
    shade(.06+.42*roll(),.91-h0,.334,h0,.69);
  }
  if(mullion)shade(.466,0,.068,1,.93);
  if(transom)shade(0,.257,1,.06,.93);
}
function facadeWindows(){
  const {rngFor} = FacadeSeed;
  function makeWindowAtlas(){
    if(facadeRoomSheet)return facadeRoomSheet;
    const SIZE = 1024, CELLS = 8, CELL = SIZE / CELLS;
    const c = inkCanvas(SIZE,SIZE);
    const g = c.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);

    function cellRect(i){
      return { x: (i % CELLS) * CELL, y: ((i / CELLS) | 0) * CELL, s: CELL };
    }
    // Each existing cell packs two layers. The upper half is the far wall,
    // the lower half holds furniture on a transparent intermediate plane.
    // Frames, glass, curtains and side walls are not painted into either layer.
    for(let i=0;i<64;i++){
      const {x,y}=cellRect(i),rnd=rngFor(9173+i*71);
      const store=i>=56||i>=24&&i<32,office=i>=40&&i<52||i>=16&&i<24;
      const dark=i<8||i>=48&&i<56||i>=16&&i<24&&!(i%2);
      const cold=office||i>=12&&i<16||i>=36&&i<40;
      const paper=dark?'#606c70':cold?'#a5ced1':'#edc78d';
      const glow=dark?'#809394':cold?'#dbffff':'#fff0bd';
      const edge=dark?'#1c303c':cold?'#3e585f':'#784938';
      const palette=['#c0664d','#cab071','#456664','#6d8980','#deb577','#ac6547','#ebd8b2'];
      const color=()=>palette[Math.floor(rnd()*palette.length)];
      const rect=(col,u,v,w,h)=>{g.fillStyle=col;g.fillRect(x+u,y+v,w,h);};
      const dot=(col,u,v,r)=>{g.fillStyle=col;g.beginPath();g.arc(x+u,y+v,r,0,Math.PI*2);g.fill();};
      function flowers(u,v){
        for(let j=0;j<8;j++){
          const t=j*.79;
          dot(j%2?'#477859':'#315752',u+Math.cos(t)*6,v-12+Math.sin(t)*5,4);
        }
        rect('#99543c',u-5,v-8,10,9);rect('#dc895e',u-6,v-9,12,3);
      }
      function books(u,v,n){
        for(let j=0;j<n;j++){
          const h=4+Math.floor(6*rnd());
          rect(color(),u+3*j,v-h,2.6,h);
        }
      }
      const pool=g.createRadialGradient(x+66,y+21,4,x+65,y+32,72);
      pool.addColorStop(0,glow);pool.addColorStop(.64,paper);pool.addColorStop(1,edge);
      rect(pool,0,0,128,64);rect(edge,0,58,128,6);
      const variant=windowLayout(i);
      const alternate=(i>=32)!==(i%3===1);
      const wood=dark?'#2a3d43':cold?'#546975':'#945834';
      const paperWhite=dark?'#9aa6a3':'#fce6c7';
      function print(u,v,w,h){
        rect(edge,u,v,w,h);rect(paperWhite,u+1,v+1,w-2,h-2);
        rect('#739995',u+3,v+3,w-6,h-6);dot('#ffd789',u+w*.71,v+h*.34,h*.13);
        for(let j=3;j<w-3;j++){
          const rise=Math.round(2+Math.sin(j*.27+i)*1.7+Math.max(0,6-Math.abs(j-w*.45)));
          rect(j<w*.63?'#34585b':'#537360',u+j,v+h-3-rise,1,rise);
        }
      }
      function cabinet(u,v,w,h){
        rect(edge,u,v,w,h);
        for(let j=0;j<3;j++){
          rect(wood,u+1+j*w/3,v+1,w/3-2,h-2);
          rect('#dbb67d',u+w*(j+.5)/3-2,v+3,4,1);
        }
      }
      function taskLamp(u,v){
        rect(edge,u-6,v-2,12,2);rect(edge,u-1,v-24,2,22);
        dot(glow,u,v-18,4);
        for(let j=0;j<9;j++)rect(paperWhite,u-5-j*.45,v-26+j,10+j*.9,1.2);
      }
      function shelf(u,v,n){
        rect(edge,u,v-38,n*3+5,38);
        for(let j=0;j<3;j++){
          books(u+2,v-27+j*12,n);
          rect(wood,u,v-26+j*12,n*3+5,2);
        }
      }
      function bottles(u,v,n){
        for(let j=0;j<n;j++){
          const h=6+Math.floor(rnd()*7),c=color(),a=u+j*8;
          rect(c,a+2,v-h-3,2,4);rect(c,a,v-h,6,h);
          rect(paperWhite,a+1,v-h+2,4,3);
        }
      }
      // 背墙与中层各自排版，隔着相邻窗格也能分辨起居、餐厨和工作区。
      if(store){
        if(variant===0||variant===3){
          for(const u of [6,42,78])shelf(u,58,10);
        }else{
          rect(edge,13,12,102,24);
          for(let j=0;j<4;j++){
            const a=18+j*24;
            rect('#456862',a,14,21,20);
            for(let l=0;l<4;l++)rect(paperWhite,a+3,17+l*4,8+7*rnd(),1.2);
          }
          cabinet(9,46,110,12);bottles(16,46,12);
        }
      }else if(office){
        if(variant===1||variant===2){
          shelf(7,58,7);shelf(95,58,7);
          rect(edge,35,13,57,26);rect(paperWhite,37,15,53,22);
          for(let j=0;j<9;j++){
            const h=4+12*rnd();
            rect(j%3?'#557b81':'#b86f4c',42+5*j,34-h,3,h);
          }
        }else{
          for(let j=0;j<3;j++)print(14+j*35,14,28,21);
          cabinet(7,43,114,15);flowers(91,43);
        }
      }else if(variant===0){
        if(alternate){
          shelf(6,58,7);cabinet(39,46,76,12);
          rect(edge,49,16,52,28);rect('#324656',51,18,48,24);
          rect('#557384',53,20,44,3);flowers(111,45);
        }else{
          print(31,12,52,28);flowers(105,57);cabinet(17,46,67,12);
        }
      }else if(variant===1){
        if(alternate){
          cabinet(7,7,52,19);rect(wood,72,19,41,3);
          bottles(75,19,4);
        }else for(const u of [6,42,78])cabinet(u,9,35,17);
        rect(wood,6,31,107,2);bottles(18,43,5);cabinet(5,43,109,15);
        rect(edge,77,38,20,6);rect(paperWhite,78,36,18,2);
      }else if(variant===2){
        if(i&4){
          shelf(12,58,9);shelf(86,58,9);print(49,20,29,21);
        }else{
          shelf(86,58,10);print(16,12,42,24);cabinet(7,46,62,12);flowers(31,46);
        }
      }else{
        if(alternate){
          cabinet(87,6,34,52);print(14,11,52,27);
          cabinet(8,47,26,11);taskLamp(21,47);
        }else{
          for(const u of [31,66])print(u,13,29,24);
          cabinet(10,47,32,11);taskLamp(24,47);flowers(103,58);
        }
      }
      const lamp=35+Math.floor(rnd()*55);
      rect(edge,lamp,0,1,8);dot(glow,lamp,11,3);rect(edge,lamp-7,7,14,3);
      if(store){
        if(variant===0||variant===2){
          cabinet(3,108,122,20);
          if(variant===2)bottles(14,108,13);
          else for(let j=0;j<9;j++){
            const u=10+j*12,h=6+rnd()*12;
            rect(color(),u,108-h,9,h);rect('#ffefc3',u+1,110-h,7,2);
          }
          rect('#cd9252',3,107,122,3);
        }else{
          rect(wood,12,112,104,16);
          for(let j=0;j<3;j++){
            const u=18+33*j;
            if(variant===3)flowers(u+12,113);
            else{
              rect(paperWhite,u,109,26,3);
              for(let k=0;k<3;k++)dot('#c98239',u+5+k*8,105,5);
            }
          }
        }
      }else if(office||variant===2){
        for(const u of (office&&variant!==0?[12,71]:[37])){
          rect('#263640',u,92,29,17);rect('#739caf',u+2,94,25,13);
          for(let l=0;l<4;l++)rect('#bad4d2',u+4,96+l*2,8+10*rnd(),1);
          rect(edge,u+13,109,3,5);rect(wood,u-5,113,48,4);
          for(const t of [0,37])rect(edge,u+t,116,3,12);
          rect('#31414d',u+19,106,16,17);dot('#31414d',u+27,109,8);
          rect(edge,u+25,122,4,6);
        }
        if(!office||variant===0)taskLamp(72,113);
        flowers(110,113);
      }else if(variant===1){
        rect(wood,21,108,86,5);rect(edge,60,113,8,15);flowers(72,108);
        for(const u of [24,84]){
          rect(edge,u,102,18,5);rect(edge,u,115,18,3);
          for(const a of [u,u+15])rect(edge,a,105,3,23);
        }
      }else if(variant===3){
        const u=alternate?8:18,w=alternate?66:91;
        rect(wood,u,98,w,30);rect(paperWhite,u+3,101,w-6,24);
        for(const j of alternate?[u+14]:[28,68])rect('#e2bca7',j,103,30,14);
        rect(color(),u+2,113,w-4,14);rect(paperWhite,u+2,114,w-4,2);
      }else{
        const u=i&4?46:15,upholstery=palette[i%palette.length];
        rect(edge,u,104,63,23);rect(edge,u-2,120,67,8);
        for(let j=0;j<3;j++){
          const a=u+j*20;
          dot(upholstery,a+6,106,5);dot(upholstery,a+16,106,5);
          rect(upholstery,a+1,106,19,13);rect('rgba(0,0,0,.24)',a+1,115,19,4);
          rect(upholstery,a+1,120,19,4);
        }
        rect(edge,u-3,112,8,11);rect(edge,u+57,112,8,11);
        taskLamp(u>25?25:96,120);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.roomAtlas=true;
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    tex._releaseCanvas = true;
    return facadeRoomSheet={
      tex, canvas: c, cols: CELLS, rows: CELLS, size: SIZE,
      uv: function(i){
        i = ((i % 64) + 64) % 64;
        const col = i % CELLS, row = (i / CELLS) | 0;
        const pad = 1.5 / SIZE;
        const u0 = col / CELLS + pad, u1 = (col + 1) / CELLS - pad;
        const v1 = 1 - row / CELLS - pad, v0 = 1 - (row + 1) / CELLS + pad;
        return { u0, v0, u1, v1 };
      }
    };
  }
  return {makeWindowAtlas};
}
