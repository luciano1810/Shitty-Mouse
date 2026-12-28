// Local, metre-based details for a cutaway. Partition openings and the route planner
// use the same door offset. Desks, counters and drawers have a finished back.
module.exports=function joinery(m,p,h){
  const {w,d,type,door}=m,{block,cyl,rod,table,seat,rug,plant,screen,sofa,panel}=h;
  const [accent,wood,fabric]=p.theme,white=0xf4f1e9,edge=0x32484d,wall=0xe4e1d6,oak=0xc8a77d,
    bronze=0xb38f62,flax=0xe1cdaf,steel=0x788b91,blue=0x759ba6,green=0x568478,
    red=0xb76248,blush=0xcf9d7d,paper=0xfdfaf0,dark=0x20303a;
  const l=-w/2,r=w/2,n=-d/2,f=d/2,pi=Math.PI;
  const soft=type==='salon'||type==='chief'||type==='booth';
  const wc=type==='wash'||type==='shower',service=type==='supply'||type==='vault';
  const finish=wc?0xb5c9c5:service?0xbfc3b8:soft?0xd6bc98:type==='kitchen'?0xdbcbb8:
    type==='review'?0xa9b9b2:type==='lab'?0xc4c8bd:0xb7c4c3;
  function lamp(x,z,y){
    cyl(bronze,x,z,.123,y,.027);cyl(bronze,x,z,.026,y,.303);
    cyl(0xffdfac,x,z,.183,y+.243,.204,.132,12);
  }
  function books(x,z,width,y,rows=1){
    const palette=[accent,flax,paper,0xa65c45,0x627581,0x8b9f92];
    const count=Math.floor(width/.123),dx=width/count;
    for(let j=0;j<rows;j++)for(let i=0;i<count;i++){
      const a=(i+3*j+p.level)%6,xx=x+(i-(count-1)/2)*dx;
      block(palette[a],xx,z,dx-.012,.207,y+j*.36,.214+(a%4)*.024);
      if(i%3===0)block(white,xx,z+.105,dx-.051,.015,y+j*.36+.15,.028);
    }
  }
  function storage(x,z,width,depth,height,open=false){
    const count=Math.max(2,Math.round(width/.62)),dx=width/count;
    block(edge,x,z,width-.092,depth-.083,.02,.117,.019);
    block(wood,x,z,width,depth,.125,height-.146,.024);
    block(oak,x,z,width+.024,depth+.021,height-.022,.05,.021);
    for(let i=0;i<count;i++){
      const u=x+dx*(i+.5-count/2);
      const lead=z+depth/2;
      if(open&&i%3!==2){
        block(edge,u,lead,dx-.033,.023,.165,height-.21);
        const rows=Math.max(1,Math.floor((height-.11)/.36));
        for(let j=0;j<rows;j++){
          block(wood,u,lead+.061,dx-.021,.257,.143+.36*j,.036);
          books(u,lead+.072,dx-.062,.181+.36*j);
        }
      }else{
        block(i%4===3?flax:wall,u,lead,dx-.028,.037,.137,height-.176);
        block(steel,u,lead+.024,.147,.024,height-.136,.038);
      }
    }
  }
  function monitorWall(width,z=n+.145){
    block(edge,0,z,width,.092,.394,.827,.019);
    block(0x325665,0,z+.057,width-.082,.036,.445,.721);
    for(let i=0;i<8;i++){
      const t=.135+.18*Math.sin((i+p.level)*1.21)**2+i*.032;
      block(i===6?0xe0ac73:0x82c4be,(i-3.51)*width/10,z+.084,width*.069,.018,.524,t);
    }
  }
  function mug(x,z,y,c=paper){
    h.mug(x,z,y,c);
  }
  function faucet(x,z,y){
    block(steel,x,z-.158,.037,.038,y,.21);
    block(steel,x,z-.077,.035,.194,y+.184,.039);
  }
  function basin(x,z,y){
    cyl(paper,x,z,.218,y,.105,.26);cyl(0xc4d4d2,x,z,.197,y+.105,.008);
    faucet(x,z,y+.092);
  }
  function fitting(kind,x,z,draw){
    if(h.live)h.live.wrap(kind,draw)(x,z);
    else draw(x,z);
  }
  // Vanity backs face the corridor wall. Mirror, warm task light, drawers and fittings
  // belong to the same removable unit. Keep the tap and soap inside the marble rim.
  function vanity(x,span,front,y){
    const back=f-.143;
    const panes=Math.max(1,Math.ceil(span/1.15)),pitch=span/panes;
    block(0xd9ddd5,x,back,span-.043,.038,y+.052,.966-y);
    for(let i=0;i<panes;i++){
      const u=x+(i+.5-panes/2)*pitch;
      block(bronze,u,back,pitch-.064,.044,1.01,.925,.014);
      block(0xa9c6ca,u,back-.025,pitch-.092,.013,1.03,.878);
      block(0xd7e5e3,u-pitch*.338,back-.034,.038,.007,1.034,.868);
      block(0xc0d7da,u-pitch*.267,back-.034,.012,.007,1.034,.868);
      block(edge,u,back-.023,pitch-.105,.081,1.946,.048,.012);
      block(0xffe6b7,u,back-.067,pitch-.154,.016,1.938,.046);
      for(let j=0;j<2;j++){
        const base=y-.67+j*.279;
        block(j?oak:wood,u,front,pitch-.05,.024,base,.261,.009);
        block(bronze,u,front-.022,Math.min(.31,pitch*.48),.034,base+.212,.018);
      }
    }
  }
  function soap(x,z,y,c){
    block(c,x,z,.071,.061,y,.127,.014);
    block(white,x,z,.059,.065,y+.038,.051,.007);
    cyl(bronze,x,z,.021,y+.127,.043,.02,8);
    block(dark,x+.012,z,.057,.015,y+.169,.011);
  }
  function towel(x,z,y,width){
    block(white,x,z,width,.257,y,.064,.023);
    block(fabric,x,z+.086,width-.013,.022,y+.063,.004);
    block(flax,x,z+.119,width-.021,.009,y+.063,.004);
  }
  function folio(x,z,y){
    block(red,x,z,.284,.365,y,.023,.018);
    block(white,x+.032,z-.008,.264,.341,y+.021,.014);
    block(steel,x-.069,z,.012,.25,y+.039,.014);
  }
  function banquette(x,z,len){
    sofa(x,z,len);
  }
  if(h.live){
    storage=h.live.wrap('cabinet',storage);
    monitorWall=h.live.wrap('monitor',monitorWall);
    lamp=h.live.wrap('lamp',lamp);
  }
  // A low section line crosses the glazing, joinery and interior walls.
  if(m.enclosed){
    block(finish,0,0,w-.052,d-.056,.003,.012);
    if(soft||wc||type==='kitchen'){
      const pitch=soft?.241:.603;
      for(let z=n+pitch;z<f-.12;z+=pitch)block(soft?0xc5aa86:0xdadcd2,0,z,w-.16,.015,.015,.002);
      if(!soft)for(let x=l+pitch;x<r-.12;x+=pitch)block(0xdadcd2,x,0,.014,d-.16,.015,.002);
    }
    for(const q of [-1,1])panel(q*(r-.061),0,.116,d,1.18);
    panel(0,n+.058,w-.215,.114,wc||service?1.19:.88);
    if(!wc&&!service){
      block(steel,0,n+.057,w-.258,.079,.94,.029);
      for(const q of [-1,1])block(wood,q*(r-.15),n+.109,.092,.105,.92,.326);
    }
    const half=m.opening*.5;
    for(const q of [-1,1]){
      const end=door+q*half,xx=(q*r+end)/2,ww=Math.abs(q*r-end);
      if(ww>.76&&!wc&&!service){
        const top=type==='studio'?.34:.52;
        panel(xx,f-.06,ww,.111,top);
        const transom=h.live?h.live.height-.09:1.15;
        block(0x91b4b6,xx,f-.06,ww,.054,top+.048,transom-top-.04,0,h.live?'partition':'stone');
        block(edge,xx,f-.06,ww,.096,transom,.058);
        const div=Math.max(1,Math.round(ww/1.28));
        for(let j=1;j<div;j++)block(edge,xx+ww*(j/div-.5),f-.06,.049,.079,top+.045,transom-top-.02);
        if(ww>1.38)for(let j=0;j<4;j++)block(wood,q*(r-.167-j*.118),f-.102,.043,.101,.029,1.21);
      }else panel(xx,f-.061,ww,.119,1.18);
      block(wood,end,f-.092,.085,.166,0,h.live?2.24:1.366);
      block(bronze,end,f-.091,.101,.179,1.36,.024);
    }
    if(h.live)block(wood,door,f-.06,m.opening,.113,2.24,h.live.height-2.24);
    // An open sliding leaf, brass threshold and facet-coloured room sign.
    const q=door>0?-1:1,leaf=Math.min(m.opening*.91,r+Math.abs(door)-half-.22);
    if(leaf>.18){
      const u=door+q*(half+leaf/2);
      const top=h.live?2.133:1.071;
      block(fabric,u,f-.171,leaf,.05,.019,top);
      for(const i of [-1,1])block(wood,u+i*(leaf/2-.021),f-.171,.048,.062,.019,top);
      block(bronze,u,f-.172,leaf,.062,top,.024);
      block(bronze,door+q*(half+.082),f-.209,.028,.038,h.live?.774:.57,h.live?.51:.342);
    }
    block(accent,door,f-.061,m.opening,.172,.015,.017);
    block(accent,door+q*(half+.306),f+.012,.47,.056,.778,.217,.02);
    block(flax,door+q*(half+.306),f+.044,.316,.021,.875,.04);
  }
  switch(type){
    case 'suite':{
      const shallow=d<4.63&&w>5.1,large=w>6&&d>=4.63;
      const bathWidth=Math.min(w-2.64,large?2.56:shallow?1.94:2.07);
      const bathDepth=shallow?2.13:Math.min(2.71,d-2.44),b=r-bathWidth,t=f-bathDepth;
      const bedX=l+(large?1.95:1.645),bedZ=n+1.337;
      for(const q of [-1,1])panel(q*(r-.059),0,.112,d,1.14);
      const opening=m.balcony?1.41:0;
      panel(-opening/2,n+.06,w-opening,.113,.757);
      if(opening)block(wood,r-.745,n+.051,1.17,.24,.02,.024);
      for(const q of [-1,1]){
        const u=door+q*.547;
        panel((q*r+u)/2,f-.064,Math.abs(q*r-u),.119);
        block(wood,u,f-.094,.066,.176,.019,h.live?2.221:1.228);
      }
      if(h.live)block(wood,door,f-.064,1.094,.119,2.24,h.live.height-2.24);
      block(wood,door,f-.082,1.09,.212,.007,.023);
      const plaque=door-.722;
      block(accent,plaque,f+.014,.31,.034,.734,.236);
      block(flax,plaque,f+.037,.22,.013,.834,.051);
      block(bronze,plaque,f+.037,.125,.014,.789,.012);
      block(0x80cbad,plaque+.097,f+.038,.021,.015,.92,.02);
      const switchX=door+(door<0?1:-1)*.719;
      block(oak,switchX,f-.134,.166,.019,1.003,.143);
      for(let j=-1;j<=1;j++)block(j===1?accent:paper,switchX+j*.046,f-.15,.039,.016,1.036,.079);
      // Bedroom bay with a slim headboard, reading lights and a clear path to the glazing.
      const ww=m.twin?2.21:1.9;
      block(wood,bedX,n+.184,ww+.666,.136,.025,.994,.033);
      block(fabric,bedX,n+.254,ww+.204,.09,.313,.547,.072);
      block(bronze,bedX,n+.255,ww+.583,.019,.958,.021);
      for(let j=-2;j<=2;j++){
        const x=bedX+j*(ww+.11)/5;
        block(accent,x,n+.302,.009,.008,.467,.377);
        block(flax,x,n+.309,.017,.011,.772,.017);
      }
      rug(fabric,bedX,bedZ+.097,ww+.657,2.458);
      // Loft a pillow from seam to crown. The ends curl up a little and each
      // pair leans back against the headboard at a slightly different angle.
      function pillow(c,x,z,y,width,depth,height,rake,twist,piping){
        if(h.live?.contactOnly){
          block(c,x,z,width,depth+Math.abs(rake),y,height,.056);
          return;
        }
        const curve=a=>Math.sign(a)*Math.pow(Math.abs(a),.61);
        let prev;
        for(const [t,scale] of [[0,.28],[.11,.68],[.28,.913],[.48,1],[.51,1],[.72,.919],[.91,.686],[1,.27]]){
          const ring=Array.from({length:16},(_,i)=>{
            const a=pi*i/8,u=curve(Math.cos(a))*scale,v=curve(Math.sin(a))*scale;
            return [x+width*.5*u,y+height*t+.026*u*u+.008*Math.sin(4*u+v),
              z+depth*.5*v+(t-.5)*rake+twist*u];
          });
          if(prev)for(let i=0;i<ring.length;i++){
            const j=(i+1)%ring.length;
            h.face(t===.51?piping:c,[prev[i],ring[i],ring[j],prev[j]]);
          }
          else h.face(c,ring);
          prev=ring;
        }
        h.face(c,prev.reverse());
      }
      function bed(x,width){
        const runner=p.level%3===1?fabric:accent;
        const linen=[0xe8dbc2,0xdce4e0,0xede1cd][p.level%3];
        block(0x654636,x,bedZ+.047,width-.162,1.91,.021,.113,.064);
        block(wood,x,bedZ+.047,width,2.088,.127,.161,.08);
        block(bronze,x,bedZ+1.09,width-.168,.004,.147,.01);
        h.cushion(white,x,bedZ+.047,.286,width-.041,2.036,.294,0,0,0xe4dbcc);
        if(h.live?.contactOnly){
          block(linen,x,bedZ+.313,width+.014,1.548,.56,.145,.074);
          block(linen,x,bedZ+1.059,width,.057,.309,.303,.028);
        }else{
          // The cuff, woven stripes and foot hem use the same cloth mesh, so
          // the stripes follow every fold and bend round both hanging corners.
          const columns=[[-1,.304],[-.997,.233],[-.991,.108],[-.978,.043],[-.94,.008]];
          const steps=m.twin?8:16;
          for(let i=0;i<=steps;i++)columns.push([1.72*i/steps-.86,0]);
          columns.push([.94,.008],[.978,.043],[.991,.108],[.997,.233],[1,.304]);
          const rows=[[-.461,.081,paper],[-.428,.003,paper],[-.377,-.034,paper],
            [-.243,-.045,paper],[-.229,-.043,flax],[-.201,-.028,paper],[-.195,.002,paper],
            [-.129,0,linen],[.061,0,linen],[.256,0,linen],[.421,0,linen],[.587,0,linen],
            [.596,-.014,runner],[.631,-.016,runner],[.644,-.016,flax],[.666,-.016,runner],
            [.672,-.016,bronze],[.808,-.016,runner],[.926,-.016,runner],[.933,-.016,bronze],
            [.957,-.016,runner],[.971,-.016,flax],[1.014,-.005,runner],[1.053,.017,runner],
            [1.072,.051,runner],[1.074,.069,runner],[1.079,.095,linen],[1.083,.191,linen],
            [1.084,.279,linen],[1.084,.288,flax],[1.083,.316,linen]];
          let prev;
          for(const [v,drop,col] of rows){
            const points=columns.map(([u,side])=>{
              const wave=Math.sin(12*u+3*v+x),fold=Math.sin(23*u-4*v+bedX);
              const hang=Math.max(0,drop,side);
              const top=.631+.035*(1-u*u)+.011*wave+.007*fold;
              const y=top-side-drop*(1-side/.337)+.047*hang*Math.sin(17*u+v);
              const edge=v>1?.004:.013;
              return [x+u*(width/2+.006-.005*hang*(1+wave)),y,bedZ+v+edge*wave+.004*fold];
            });
            if(prev)for(let i=1;i<points.length;i++)
              h.face(col,[prev[i-1],points[i-1],points[i],prev[i]]);
            prev=points;
          }
        }
        for(const q of m.twin?[0]:[-1,1]){
          const u=x+q*.45,lean=q||Math.sign(x-bedX);
          pillow(paper,u,bedZ-.768,.562,.83,.354,.375,-.158,lean*.019,0xd7c7af);
          pillow(white,u+lean*.016,bedZ-.541,.574,.739,.298,.249,-.105,-lean*.021,flax);
          pillow(q===1?fabric:runner,u-lean*.082,bedZ-.371,.685,.456,.163,.22,-.081,lean*.021,bronze);
        }
      }
      if(h.live)bed=h.live.wrap('bed',bed);
      if(m.twin){bed(bedX-.614,.984);bed(bedX+.614,.984);}
      else bed(bedX,ww);
      for(const q of [-1,1]){
        const x=bedX+q*(ww/2+.219);
        block(wood,x,n+.612,.381,.504,.035,.425,.047);
        block(oak,x,n+.865,.324,.021,.215,.197,.01);
        block(bronze,x,n+.883,.122,.026,.345,.014);
        block(steel,x,n+.267,.179,.019,.595,.115);
        for(const sign of [-1,1])block(white,x+sign*.039,n+.281,.064,.012,.624,.062);
        fitting('lamp',x,n+.612,(u,v)=>{
          // Turned celadon base, pleated shade, brass piping and a pull chain.
          cyl(bronze,u,v,.109,.461,.023,.101);
          cyl(0x527d78,u,v,.074,.484,.092,.101);
          cyl(0x89ada0,u,v,.101,.576,.062,.049);
          cyl(bronze,u,v,.046,.638,.021,.042);
          cyl(bronze,u,v,.017,.659,.327);
          cyl(0xffe3ab,u,v,.173,.724,.009,.173,32);
          cyl(0xffe8be,u,v,.115,.946,.009,.115,32);
          if(h.live?.contactOnly)cyl(flax,u,v,.18,.733,.213,.122,16);
          else{
            const pleat=(i,r,y)=>{
              const a=i*pi/16,radius=r+.009*(i%2);
              return [u+radius*Math.cos(a),y,v+radius*Math.sin(a)];
            };
            for(let i=0;i<32;i++)
              h.face(i%2?0xffeac3:0xeec48f,[pleat(i,.172,.733),pleat(i,.114,.946),
                pleat(i+1,.114,.946),pleat(i+1,.172,.733)],'light');
          }
          cyl(bronze,u,v,.031,.96,.024,.02);
          cyl(bronze,u-q*.106,v+.069,.004,.644,.082,.004,6);
          cyl(bronze,u-q*.106,v+.069,.013,.618,.027,.009,8);
        });
      }
      // Wet room: sliding side door, WC, vanity and a screened shower with floor drain.
      block(0xaec3c3,(r+b)/2,(t+f)/2,bathWidth-.11,bathDepth-.11,.014,.019);
      for(let i=1;i<bathWidth/.445;i++)
        block(0xc5d6d5,b+i*.445,(f+t)/2,.008,bathDepth-.13,.033,.002);
      for(let i=1;i<bathDepth/.445;i++)
        block(0xc5d6d5,(b+r)/2,t+i*.445,bathWidth-.13,.008,.033,.002);
      panel((b+r)/2,t,bathWidth,.092,h.live?1.14:1.043);
      panel(b,t+.342,.089,.705,h.live?1.14:1.054);
      panel(b,f-.259,.089,.49,h.live?1.14:1.054);
      // A small moonlit seascape on the dry face of the bathroom partition.
      // Flush with the moulding, clear of the sliding door and shower.
      if(h.live&&!h.live.contactOnly){
        const print=(c,offset,points)=>h.face(c,points.map(([u,v])=>[b-.045-offset,1.53+v,t+.352+u]),'stone');
        const mat=(c,offset,dx,dy)=>print(c,offset,[[-dx,-dy],[dx,-dy],[dx,dy],[-dx,dy]]);
        mat(0x634738,.007,.222,.422);mat(bronze,.009,.208,.408);
        mat(paper,.011,.198,.398);mat(0x416072,.013,.161,.352);
        print(0xf0c895,.015,Array.from({length:20},(_,i)=>[.038+.078*Math.cos(i*pi/10),.166+.078*Math.sin(i*pi/10)]));
        print(0x84afa9,.017,[[-.161,-.352],[.161,-.352],[.161,-.139],[-.161,-.043]]);
        print(0x284f55,.019,[[-.161,-.352],[.161,-.352],[.161,-.122],[-.161,-.239]]);
        for(let i=0;i<6;i++){
          const u=.038+.018*Math.sin(4*i),v=-.125-.033*i,dx=.077-.009*i;
          print(i%2?flax:bronze,.021,[[u-dx,v],[u+dx,v],[u+dx*.34,v+.009],[u-dx*.77,v+.009]]);
        }
      }
      block(wood,b,t+.701,.13,.061,.014,h.live?2.126:1.084);
      block(wood,b,f-.514,.13,.061,.014,h.live?2.126:1.084);
      if(h.live)block(wood,b,(t+.701+f-.514)/2,.107,bathDepth-1.215,2.14,h.live.height-2.14);
      block(0xdfe9df,r-.633,t+.574,.976,.916,.033,.025);
      block(0x87aaaf,r-.609,t+1.049,.976,.055,.029,h.live?1.99:.979,0,h.live?'partition':'stone');
      block(steel,r-.609,t+1.049,.976,.065,h.live?2.013:1.004,.025);
      block(steel,r-1.082,t+1.049,.033,.061,.035,h.live?1.982:.973);
      block(steel,r-.2,t+.543,.072,.058,.05,1.362);
      block(edge,r-.221,t+.543,.087,.218,.824,.058,.019);
      block(bronze,r-.242,t+.543,.055,.126,.879,.021);
      rod(steel,[r-.2,1.395,t+.543],[r-.569,1.395,t+.543],.04);
      cyl(steel,r-.569,t+.543,.151,1.37,.062);
      cyl(steel,r-.516,t+.636,.058,.058,.019);
      block(oak,b+.435,t+.135,.546,.176,.933,.034,.014);
      soap(b+.247,t+.132,.967,accent);
      soap(b+.358,t+.132,.967,blush);
      block(steel,b+.449,t+.128,.136,.127,.969,.013);
      block(white,b+.449,t+.128,.104,.075,.982,.03,.017);
      const basinX=b+Math.min(.622,bathWidth*.262);
      fitting('sink',basinX,f-.374,(x,z)=>{
        block(wood,x,z,.704,.436,.033,.716,.032);
        block(paper,x,z,.733,.486,.741,.059,.023);
        cyl(white,x,z-.016,.195,.801,.116);cyl(0xb8cdca,x,z-.016,.147,.918,.014);
        vanity(x,.704,z-.218,.741);
        block(steel,x,z+.197,.037,.043,.801,.223);
        block(steel,x,z+.138,.037,.152,1.007,.024);
        soap(x-.273,z+.06,.801,accent);
        cyl(white,x+.269,z-.058,.057,.801,.117,.063,10);
        cyl(0xb6c9c4,x+.269,z-.058,.051,.918,.003,.05,10);
      });
      block(white,r-.519,f-.317,.493,.244,.128,.557,.021);
      block(white,r-.519,f-.622,.481,.564,.041,.378,.116);
      cyl(0xbacccd,r-.519,f-.684,.141,.419,.026);
      block(paper,r-.519,f-.316,.51,.25,.683,.032,.018);
      cyl(steel,r-.519,f-.317,.036,.715,.008,.035,10);
      block(steel,r-.519,f-.172,.47,.076,1.133,.024,.008);
      block(paper,r-.519,f-.203,.329,.039,.816,.348,.009);
      block(accent,r-.519,f-.225,.326,.008,.839,.022);
      if(d>=4.46){
        const end=f-.24,start=Math.max(n+2.79,end-1.57),span=end-start;
        block(wood,l+.357,(start+end)*.5,.443,span,.026,1.14,.023);
        for(const q of [-1,1]){
          block(flax,l+.582,(start+end)*.5+q*span*.25,.041,span*.5-.031,.086,.981);
          block(steel,l+.613,(start+end)*.5+q*.069,.026,.039,.466,.229);
        }
      }
      if(large){
        // A separate sitting bay with a writing desk opposite the entrance.
        const x=r-1.644;
        rug(0xc7b599,x,n+1.44,2.757,2.464);
        banquette(x,n+.682,2.54);
        h.coffeeTable(x,n+1.729,.486,.509,white);mug(x+.057,n+1.729,.512);
        if(d>=5.34){
          const u=b-.613;
          table(u,f-1.163,.688,1.59,.739);seat(u-.779,f-1.163,-pi/2);
          lamp(u,f-1.61,.741);folio(u,f-.931,.741);
        }
      }else if(d>6.4){
        const z=n+3.716;
        table(l+.522,z,.69,1.78,.748);seat(l+1.331,z,pi/2);
        lamp(l+.526,z-.492,.752);folio(l+.526,z+.182,.752);
        seat(r-1.006,z-.334,.77,fabric);cyl(wood,r-1.786,z-.533,.306,.039,.46);
      }else if(w>5.07){
        const x=shallow?b-.675:l+3.68;
        seat(x,n+.769,pi,fabric);
        cyl(wood,x,n+1.536,.295,.034,.432);mug(x,n+1.536,.468);
      }else if(!m.balcony)plant(r-.57,n+.597,1.31);
      else{
        // Fit the tea tray between the duvet and the balcony aisle, even in the narrowest bay.
        const start=Math.max(b+.045,bedX+ww/2+.09),span=Math.min(.694,r-1.145-start);
        if(span>.23){
          const u=start+span/2;
          storage(u,t-.266,span,.387,.639);
          block(flax,u,t-.266,span-.04,.342,.67,.023,.024);
          mug(u-.03,t-.266,.693);
        }
      }
      break;
    }
    case 'studio':case 'lab':{
      // Keep a full-height circulation strip down the entry side of each desk island.
      const flip=door>0?-1:1,span=w-1.54,cx=flip*.465,deep=d>=6.96;
      const count=Math.max(1,Math.floor(span/1.31));
      const pitch=span/count,lab=type==='lab',alloy=0x97a8a9,ink=0x425961,honey=0xdba553;
      // Printed surfaces are part of the parent fixture, never loose collision strips.
      function label(c,x,z,y,width,height,q=1){
        if(h.live?.contactOnly)return;
        h.face(c,[[x-q*width/2,y,z],[x+q*width/2,y,z],[x+q*width/2,y+height,z],[x-q*width/2,y+height,z]],'plastic');
      }
      function print(c,x,z,y,width,depth){
        if(h.live?.contactOnly)return;
        h.face(c,[[x-width/2,y,z-depth/2],[x-width/2,y,z+depth/2],
          [x+width/2,y,z+depth/2],[x+width/2,y,z-depth/2]],'plastic');
      }
      // In-tray with two separate folded lips, a report in progress and a tabbed copy.
      function inbox(x,z,y,q){
        block(edge,x,z,.211,.265,y,.014,.009);
        for(const side of [-1,1]){
          block(steel,x+side*.099,z,.011,.258,y+.014,.105);
          block(edge,x+side*.092,z+q*.125,.021,.013,y+.014,.106);
        }
        block(steel,x,z-q*.126,.192,.012,y+.014,.104);
        block(alloy,x,z,.195,.256,y+.071,.009,.007);
        for(const i of [0,1]){
          const top=y+.015+.066*i;
          block(i?fabric:blush,x,z+q*.006,.181,.242,top,.006,.006);
          block(paper,x,z+q*.011,.166,.235,top+.006,.018);
          block(i?honey:green,x+q*.043,z+q*.131,.045,.021,top+.013,.003);
        }
        print(ink,x-q*.025,z-q*.077,y+.106,.091,.012);
        for(let i=0;i<5;i++){
          print([blue,green,honey][i%3],x+q*(i-2)*.026,z-q*.017,y+.106,.016,.022+i*.009);
          print(steel,x,z+q*(.045+i*.013),y+.106,.129-i*.006,.004);
        }
      }
      function journal(x,z,q){
        const y=.764;
        block(0x784c39,x,z,.284,.213,y,.008,.01);
        for(const a of [-1,1]){
          const page=x+q*a*.068;
          block(0xdbcba8,page,z,.133,.202,y+.008,.013,.004);
          block(paper,page,z,.128,.202,y+.021,.003);
          print(a<0?accent:red,page-q*.013,z-q*.078,y+.025,.072,.008);
          for(let j=0;j<8;j++){
            const v=z+q*(j*.018-.057),len=.054+.039*Math.sin(j*1.81+a)**2;
            print(0xc2cecd,page,v+q*.004,y+.025,.106,.002);
            if(a<0||j<4)print(ink,page+q*(len-.097)/2,v,y+.026,len,.003);
          }
        }
        for(let i=-4;i<=4;i++)block(steel,x,z+i*.021,.022,.005,y+.024,.004);
        block(red,x+q*.093,z+q*.105,.007,.033,y+.011,.003);
        rod(dark,[x+q*.031,y+.032,z+q*.087],[x+q*.114,y+.032,z-q*.029],.012);
        rod(bronze,[x+q*.114,y+.032,z-q*.029],[x+q*.124,y+.032,z-q*.044],.009);
      }
      function pencilPot(x,z,q){
        cyl(ink,x,z,.046,.764,.103,.051,12);
        cyl(bronze,x,z,.053,.867,.006,.052,12);
        cyl(dark,x,z,.046,.873,.002,.046,12);
        for(let i=0;i<5;i++){
          const dx=Math.cos(2.4*i),dz=Math.sin(2.4*i),tip=.924+.013*(i%3);
          const a=x+.024*dx,b=z+.024*dz;
          rod([honey,white,red,green,alloy][i],[a,.872,b],[a+.024*dx,tip,b+.021*dz],.011);
          rod(i%2?dark:flax,[a+.024*dx,tip,b+.021*dz],[a+.026*dx,tip+.01,b+.023*dz],.009);
        }
        block(0xe5c663,x,z+q*.128,.081,.079,.764,.021,.003);
        print(0xf6da86,x,z+q*.128,.786,.081,.079);
      }
      function samples(x,z,q){
        block(steel,x,z,.174,.15,.764,.014,.012);
        for(const a of [-1,1])for(const b of [-1,1]){
          const u=x+.037*a,v=z+.032*q*b;
          cyl(b>0?0x91735a:0x577983,u,v,.026,.778,.081,.026,10);
          cyl(paper,u,v,.027,.791,.037,.027,10);
          cyl(a>0?red:accent,u,v,.024,.859,.02,.024,10);
        }
      }
      function desktop(x,z,q,mode){
        // Work in the sitter's coordinates. The mouse mat occupies [-.288,.410]
        // in front of the screen, and the monitor itself extends to ±.377.
        const side=Math.min(.571,pitch/2-.13),left=x-q*side,right=x+q*side;
        if(mode===0)inbox(left,z+q*.194,.764,q);
        else if(mode===1)pencilPot(left,z+q*.166,q);
        else{
          const u=x-q*(q>0?side+.004:side-.041);
          cyl(0x956d53,u,z+q*.225,.094,.764,.007,.094,16);
          mug(u,z+q*.225,.771,q>0?accent:paper);
        }
        if(mode!==1)journal(x-q*.474,z+q*.54,q);
        else{
          const u=x-q*.485,v=z+q*.525;
          block(0xa0614e,u,v,.241,.305,.764,.012,.008);
          block(paper,u,v,.213,.277,.776,.011);
          block(alloy,u,v-q*.131,.085,.028,.787,.009,.005);
          print(accent,u-q*.028,v-q*.085,.788,.113,.014);
          for(let i=0;i<7;i++){
            print(i===4?red:steel,u-q*.074,v+q*(i*.023-.05),.788,.014,.011);
            print(ink,u+q*.015,v+q*(i*.023-.05),.788,.126-i*.006,.005);
          }
        }
        if(lab)samples(right,z+q*.199,q);
        else if(mode===1)inbox(right,z+q*.194,.764,q);
        else if(mode===2)pencilPot(right,z+q*.166,q);
        else{
          const u=x+q*(q>0?side-.041:side+.004);
          cyl(0x956d53,u,z+q*.221,.094,.764,.007,.094,16);
          mug(u,z+q*.221,.771,white);
        }
        // A tacked memo and a smaller coloured marker sit above the accessory shelf.
        const u=mode===0?left:right;
        block(mode===1?0x9acabf:0xf2c973,u,z+q*.027,.124,.005,.929,.127,.002);
        block(red,u+q*.01,z+q*.034,.014,.011,1.037,.013,.003);
        for(let i=0;i<4;i++)label(ink,u-q*.009,z+q*.031,1.01-i*.016,.082-.01*(i%3),.004,q);
        label(paper,u+q*.028,z+q*.031,.936,.047,.012,q);
      }
      function frame(x,z){
        block(edge,x,z,span-.074,1.425,.704,.023,.042);
        block(wood,x,z,span,1.49,.727,.012,.045);
        block(oak,x,z,span,1.49,.739,.025,.045);
        // The wire trough hangs between the rails, clear of the knees on both sides.
        block(ink,x,z,span-.27,.21,.548,.021,.011);
        for(const q of [-1,1]){
          block(steel,x,z+q*.105,span-.27,.012,.552,.097);
          block(alloy,x,z+q*.105,span-.27,.025,.649,.009);
          block(edge,x,z+q*.457,span-.23,.046,.657,.047);
          rod(q>0?dark:0x486e73,[x-span/2+.16,.585,z+q*.039],[x+span/2-.16,.586,z+q*.039],.022);
        }
        for(let j=0;j<=count;j++){
          const u=x+pitch*(j-count/2),end=j===0?1:j===count?-1:0;
          const post=u+end*.047;
          block(steel,post,z,.035,.06,.765,.347,.008);
          block(edge,post,z,.073,.086,.764,.042,.009);
          block(alloy,post,z,.049,.069,1.111,.011,.007);
          if(!end&&j%2)continue;
          const leg=u+end*.129;
          block(edge,leg,z,.093,1.233,.646,.057,.009);
          block(steel,leg,z,.092,1.219,.036,.036,.014);
          for(const q of [-1,1]){
            const v=z+q*.538;
            cyl(dark,leg,v,.042,.013,.023,.035,10);
            block(edge,leg,v,.077,.083,.072,.334,.009);
            block(alloy,leg,v,.063,.069,.403,.244,.009);
            block(steel,leg,v,.083,.087,.393,.026,.009);
            block(ink,leg,v,.139,.122,.623,.031,.011);
          }
        }
        for(let j=0;j<count;j++){
          const u=x+pitch*((j+.5)-count/2);
          block(ink,u,z,pitch-.041,.036,.808,.298,.015);
          block(accent,u,z,pitch-.067,.047,.819,.274,.018,'cloth');
          block(alloy,u,z,pitch-.062,.045,1.093,.011,.007);
          for(const q of [-1,1]){
            const mode=(count-1-j+(q<0?1+(p.level+(z<0?1:0))%2:0))%3;
            desktop(u,z,q,mode);
          }
        }
      }
      function pair(z){
        rug(0x9aaead,cx,z,span+.27,2.91);
        fitting('desk',cx,z,frame);
        for(let j=0;j<count;j++){
          const x=cx+pitch*(j+.5-count/2);
          for(const q of [-1,1]){
            seat(x,z+q*1.056,q>0?0:pi);
            screen(x,z+q*.204,q,.764);
          }
        }
      }
      // Low window cabinets have a recessed toe kick and real open shelves.
      // Folders sit inside the carcase, with spine labels and a finger hole.
      function files(x,z,y,num){
        const palette=[accent,steel,0xa9694c,green,ink];
        for(let j=0;j<num;j++){
          const u=x+(j-(num-1)/2)*.069,ht=.271+.009*(j%3);
          block(palette[(j+p.level)%5],u,z,.065,.236,y,ht,.005);
          block(flax,u,z-.004,.051,.19,y+ht,.003);
          label(paper,u,z+.119,y+.123,.045,.109);
          label(ink,u,z+.12,y+.204,.027,.007);
          label(steel,u,z+.12,y+.184,.031,.005);
          label(dark,u,z+.119,y+.048,.021,.022);
        }
      }
      function credenza(x,z){
        const width=w-1.77,bays=Math.max(2,Math.round(width/.695)),dx=width/bays;
        block(edge,x,z,width-.093,.397,.018,.118,.017);
        block(wood,x,z,width,.479,.124,.034,.013);
        block(wood,x,z-.221,width,.038,.158,.625);
        block(wood,x,z,width,.48,.778,.021,.013);
        block(oak,x,z,width+.024,.501,.799,.028,.021);
        for(let i=0;i<=bays;i++)block(wood,x+(i-bays/2)*(dx-.024/bays),z,.024,.467,.158,.62);
        for(let i=0;i<bays;i++){
          const u=x+(i+.5-bays/2)*dx;
          if(i%3===1){
            block(wood,u,z,dx-.021,.46,.464,.018);
            files(u,z+.081,.482,Math.min(6,Math.floor((dx-.09)/.069)));
            block(0xab9b84,u,z+.025,dx-.103,.364,.158,.217,.009);
            block(0xcbbc9f,u,z+.025,dx-.087,.379,.375,.027,.008);
            label(paper,u,z+.209,.228,.169,.084);
            label(ink,u,z+.21,.251,.094,.014);
          }else{
            for(let j=0;j<2;j++){
              const y=.159+j*.308;
              block(i%3?0xb7c4c3:wall,u,z+.218,dx-.039,.041,y,.297,.005);
              block(edge,u,z+.241,.183,.014,y+.202,.042,.005);
              block(alloy,u,z+.25,.149,.015,y+.227,.016,.005);
              label(paper,u,z+.24,y+.075,.118,.048);
              label(steel,u,z+.241,y+.089,.074,.008);
            }
          }
        }
        if(lab){
          block(edge,x,z,1.32,.466,.827,.147,.037);
          block(blue,x,z,.86,.391,.974,.009,.012);
          block(white,x+.04,z,.83,.401,.983,.038,.015);
          label(ink,x,z+.234,.863,.865,.071);
          for(let i=0;i<4;i++)label(i===0?green:alloy,x+.495+i*.035,z+.234,.914,.019,.015);
        }else{
          const u=x-width/2+.281;
          block(ink,u,z,.422,.291,.827,.016,.009);
          for(const q of [-1,1])block(steel,u+q*.205,z,.013,.289,.84,.228);
          files(u,z,.843,5);
          inbox(x+width/2-.323,z,.827,1);
          if(width>2.67){
            block(wood,x+.137,z,.382,.314,.827,.081,.016);
            block(0xb98b66,x+.137,z,.396,.329,.908,.019,.009);
            label(bronze,x+.137,z+.158,.854,.123,.032);
            label(dark,x+.137,z+.159,.862,.071,.014);
          }
        }
      }
      if(deep){pair(-1.742);pair(1.742);}
      else{
        const z=d>=4.38?.21:0;pair(z);
        if(d>=4.38){
          fitting('cabinet',.252*flip,n+.399,credenza);
          if(!lab)plant((l+.687)*flip,n+.69,1.24);
        }
        if(d>=5.52){
          // Respect the clear opening even when the front door is centred (Galaxy F24).
          const x=.83*flip,span=w-2.46;
          for(const [a,b] of [[x-span/2,Math.min(x+span/2,door-m.opening/2-.21)],
            [Math.max(x-span/2,door+m.opening/2+.21),x+span/2]]){
            if(b-a>.57)storage((a+b)/2,f-.48,b-a,.42,.877,true);
          }
        }
      }
      break;
    }
    case 'review':{
      const z=d>4.5?-.21:0,ww=w-1.88,dd=Math.min(1.46,d-2.46);
      rug(fabric,0,z,w-.81,Math.min(d-.46,3.87));
      table(0,z,ww,dd,.776,wood);
      block(edge,0,z,Math.max(.37,ww*.49),.124,.778,.016,.043);
      const count=Math.max(2,Math.floor(ww/1.08));
      for(let j=0;j<count;j++)for(const q of [-1,1]){
        const x=ww*((j+.5)/count-.5);
        seat(x,z+q*(.417+dd/2),q>0?0:pi);
        folio(x,z+q*dd*.286,.779);
        if(j%2)mug(x+.289,z+q*dd*.326,.779);
      }
      if(w>4.68)for(const q of [-1,1])seat(q*(ww/2+.407),z,q*pi/2,edge);
      monitorWall(Math.min(w*.47,3.61));
      if(d>4.48){
        for(const q of [-1,1]){
          const span=Math.min(2.47,(w-2.59)/2);
          if(span>1.3)storage(q*(r-.27-span/2),f-.53,span,.435,.751);
          else plant(q*(r-.56),f-.64,1.18);
        }
      }
      if(w>5.35)plant(r-.61,n+.593,1.26);
      break;
    }
    case 'watch':case 'chief':{
      const chief=type==='chief',large=w>5.46,shift=large?-w*.165:0,deskZ=n+(d<3.2?1.38:1.85);
      const ww=Math.min(chief?2.41:3.27,w-.97);
      if(large)storage((l+w*.369),n+.354,w*.64,.43,.98,true);
      rug(0x98a9a7,shift,deskZ,ww+.53,Math.min(2.69,d-.42));
      table(shift,deskZ,ww,.85,.781,chief?wood:oak);
      seat(shift,deskZ-.75,pi);screen(shift-.135,deskZ+.139,-1,.781);
      if(ww>1.7){folio(shift+.628,deskZ,.784);mug(shift-.682,deskZ-.11,.784);}
      if(d>=3.76)for(const q of [-1,1])seat(shift+.52*q,deskZ+.87,0,fabric);
      if(large){
        const x=r-1.22;
        plant(x,n+.656,1.46);
        if(d>4){
          seat(x,.74,0,fabric);seat(x,-.779,pi,fabric);
          cyl(wood,x,0,.395,.074,.406);cyl(white,x,0,.413,.471,.058);
          mug(x,0,.533);
        }
      }
      if(d>5.4){
        storage(l+w*.23,f-.498,w*.35,.441,.893,true);
        if(w>6.29)banquette(r-1.61,f-1.12,2.62);
      }
      break;
    }
    case 'booth':{
      const z=d>=4.62?-.32:-.048;
      rug(0xc4b39e,0,z,w-.44,Math.min(d-.49,3.08));
      if(w>=3.86){
        banquette(0,n+.69,Math.min(w-.69,3.07));
        table(0,n+1.91,Math.min(2.24,w-.93),.73,.56,oak);
        folio(.24,n+1.89,.563);
        if(d>3.24)for(const q of [-1,1])seat(q*.749,n+2.74,0);
        if(d>4.21)plant(l+.601,f-.62,1.29);
      }else{
        const rr=Math.min(.574,w*.166,d*.163);
        cyl(edge,0,z,.15,.029,.674);cyl(oak,0,z,rr,.703,.082);
        seat(-rr-.391,z,-pi/2);seat(rr+.391,z,pi/2);
        folio(.052,z,.787);
        if(d>=3.43)storage(0,n+.354,w-.54,.448,.82,true);
        if(d>=5.35)banquette(0,n+1.38,w-.51);
      }
      break;
    }
    case 'salon':{
      const span=Math.min(3.73,w-.783),wide=w>5.26,cx=wide?-w*.164:0;
      const z=n+Math.min(d*.429,2.48);
      rug(0xb9aa98,cx,z,span+.4,Math.min(3.79,d-.43));
      banquette(cx,z-.619,span);
      h.coffeeTable(cx,z+.486,.514,.478,paper);
      folio(cx,z+.45,.482);mug(cx+.271,z+.494,.481);
      if(d>3.45)for(const q of [-1,1])seat(cx+q*(span/2-.354),z+.966,q*1.09);
      if(wide){
        plant(r-.66,n+.752,1.44);
        const x=r-1.1;
        table(x,z,.86,1.43,.733,oak);seat(x-.798,z,-pi/2);
        lamp(x,z-.438,.737);folio(x,z+.26,.736);
      }
      if(d>4.7&&w>4.12){
        for(const q of [-1,1])storage(q*(w*.307),f-.512,w*.289,.452,.982,true);
      }
      break;
    }
    case 'vault':case 'supply':{
      const linen=type==='supply'&&p.floor.program==='hotel',nRows=Math.max(1,Math.floor((d-.73)/1.78));
      const ww=w>3.61?w-1.52:w-.47;
      for(let i=0;i<nRows;i++){
        const z=n+.46+i*1.76,xx=(i===0?0:door>0?-.51:.51),span=i===0?w-.4:ww;
        if(i&&w<=3.61)continue;
        storage(xx,z,span,.603,1.29,!linen);
        if(linen){
          for(let j=0;j<4;j++){
            const yy=1.323+j*.057;
            for(const q of [-1,1])block(j===2?fabric:paper,q*span*.253,z,.643,.402,yy,.057,.034);
          }
        }
      }
      if(w<=3.61&&d>3.92){
        const q=door>0?-1:1;
        for(let i=0;i<Math.floor((d-1.67)/.689);i++){
          const z=n+1.37+i*.691;
          block(wood,q*(r-.414),z,.587,.663,.022,1.28,.024);
          for(let j=0;j<3;j++){
            block(wall,q*(r-.714),z,.029,.598,.105+j*.381,.35);
            block(steel,q*(r-.741),z,.047,.161,.354+j*.381,.038);
          }
        }
      }
      if(w>4.43&&d>4.08){
        const x=door>0?l+1.21:r-1.21;
        table(x,f-.758,1.82,.68,.77);folio(x,f-.75,.775);
      }
      if(linen){
        const z=f-.906;
        block(edge,.78,z,.74,.658,.119,.257,.055);
        for(let j=0;j<3;j++)block(j===1?fabric:white,.78,z,.694,.589,.38+j*.162,.159,.051);
        block(steel,.78,z+.328,.706,.04,.36,.643);
      }
      break;
    }
    case 'kitchen':{
      const span=w-.392,z=n+.52;
      storage(0,z,span,.711,.833);
      block(paper,0,z,span+.028,.761,.862,.086,.028);
      // Tile upstand, brushed metal trims and task rail on the existing worktop.
      block(0xd6dfda,0,n+.135,span,.036,.944,.482);
      for(let j=1;j<Math.ceil(span/.342);j++){
        const u=span*(j/Math.ceil(span/.342)-.5);
        block(0xb1c3bd,u,n+.156,.007,.006,.949,.469);
      }
      for(let j=1;j<=2;j++)block(0xb1c3bd,0,n+.156,span,.007,.948+j*.158,.008);
      block(steel,0,n+.151,span,.053,1.422,.027);
      const x=l+.874;
      fitting('sink',x,z,(u,v)=>{
        block(steel,u,v,.754,.486,.949,.029,.057);
        block(blue,u,v,.617,.364,.978,.021,.058);faucet(u,v,.992);
        cyl(edge,u,v+.031,.048,1,.005,.047,10);
        cyl(steel,u,v+.031,.032,1.005,.004,.032,10);
        for(const q of [-1,1])cyl(steel,u+q*.088,v-.158,.022,1,.041,.023,8);
        soap(u-.319,v-.29,.949,green);
      });
      const brewer=r-.679;
      fitting('coffee',brewer,z,(u,v)=>{
        block(dark,u,v,.621,.471,.948,.454,.056);
        block(steel,u,v+.2,.503,.083,1.143,.132);
        block(edge,u,v+.243,.453,.013,1.163,.095);
        block(0x99d3c7,u,v+.253,.138,.009,1.186,.048);
        for(const side of [-1,1]){
          block(bronze,u+side*.17,v+.255,.041,.012,1.19,.041,.005);
          cyl(steel,u+side*.054,v+.259,.022,1.094,.071,.022,8);
        }
        block(steel,u,v+.292,.43,.134,.951,.032,.011);
        for(let i=-3;i<=3;i++)block(edge,u+i*.052,v+.294,.012,.104,.983,.003);
        cyl(paper,u,v+.286,.06,.986,.094,.065,10);
        cyl(0x6b4830,u,v+.286,.055,1.08,.004,.055,10);
        for(let j=-1;j<=1;j++)cyl(j?white:fabric,u+j*.159,v-.028,.059,1.402,.103,.053,10);
      });
      if(w>3.67){
        block(edge,.017,z,.762,.48,.949,.046,.039);
        for(const q of [-1,1]){
          cyl(steel,.19*q,z,.142,.997,.02);
          cyl(dark,.19*q,z,.126,1.017,.006);
          block(q<0?blush:steel,.19*q,z+.19,.116,.023,.996,.008);
        }
        cyl(accent,.19,z,.103,1.023,.154,.121,12);
        cyl(steel,.19,z,.124,1.177,.021,.107,12);
        cyl(wood,.19,z,.031,1.198,.022,.03,8);
        for(const q of [-1,1])block(edge,.19+q*.137,z,.067,.065,1.135,.032,.009);
      }
      if(w>4.12){
        block(oak,-.618,z,.32,.423,.949,.026,.023);
        for(let j=-1;j<=1;j++){
          cyl([accent,flax,blush][j+1],-.619,z+j*.128,.052,.975,.149,.052,8);
          cyl(oak,-.619,z+j*.128,.056,1.124,.021,.056,8);
        }
      }
      if(d>3.64){
        const length=Math.min(w-.4,w>4.39?w*.65:1.86),cx=w>4.39?-.34:0;
        table(cx,.24,length,.748,.937,oak);
        for(let i=0;i<Math.floor(length/.69);i++){
          const x=cx+(i-(Math.floor(length/.69)-1)*.5)*.694;
          mug(x,.29,.94,i%2?accent:paper);
          if(w>3.6){
            cyl(steel,x,.986,.051,.02,.619);cyl(accent,x,.986,.231,.639,.084);
          }
        }
      }
      if(w>4.54){
        fitting('fridge',r-.612,n+1.567,(x,z)=>{
          block(steel,x,z,.838,1.148,.022,1.417,.06);
          block(white,x,z+.569,.722,.051,.578,.731);
          block(white,x,z+.569,.722,.051,.157,.394);
          block(edge,x,z+.579,.718,.029,.559,.014);
          block(bronze,x-.294,z+.617,.031,.046,.678,.437);
          block(bronze,x-.294,z+.617,.031,.046,.242,.219);
          block(dark,x+.158,z+.598,.261,.018,1.165,.088);
          block(0x7fdfc5,x+.153,z+.611,.117,.01,1.194,.032);
          for(let j=0;j<3;j++)block(edge,x,z+.577,.681,.016,.064+j*.021,.009);
        });
        plant(l+.577,f-.61,1.34);
      }
      break;
    }
    case 'wash':case 'shower':{
      const shower=type==='shower',count=Math.max(1,Math.floor((w-.31)/1.06)),dx=(w-.31)/count;
      const depth=Math.min(shower?1.61:1.55,d-1.21);
      const side=door>0?-1:1;
      for(let i=0;i<count;i++){
        const x=l+.155+(i+.5)*dx,z=n+.636;
        if(i)panel(x-dx/2,n+.09+depth/2,.069,depth,h.live?1.14:1.12);
        const wet=shower&&i>0;
        if(wet){
          block(0x91b1b3,x,n+.15+depth/2,dx-.094,depth-.083,.02,.048);
          block(steel,x,n+.198,.066,.09,.069,1.53);
          rod(steel,[x,1.59,n+.189],[x,1.59,n+.605],.046);
          cyl(edge,x,n+.605,.154,1.54,.068);cyl(steel,x,z,.073,.068,.028);
          block(steel,x,n+.194,.202,.083,.785,.047);
          block(wood,x+.308,n+.201,.291,.167,1.01,.03,.012);
          soap(x+.25,n+.215,1.04,green);soap(x+.361,n+.215,1.04,white);
        }else{
          block(paper,x,n+.306,.534,.257,.165,.565,.04);
          block(white,x,z,.479,.613,.047,.34,.116);
          block(paper,x,z+.076,.528,.609,.385,.077,.152);
          cyl(0x9fb4b3,x,z+.118,.148,.462,.009);
          block(paper,x,n+.306,.549,.268,.729,.034,.026);
          cyl(steel,x,n+.302,.035,.764,.012,.033,8);
          block(steel,x,n+.145,.162,.043,.857,.111,.012);
          block(white,x,n+.171,.098,.015,.889,.051);
        }
        const at=n+depth+.081;
        block(edge,x-dx/2+.105,at,.144,.08,.042,h.live?2.02:1.169);
        block(edge,x+dx/2-.101,at,.118,.084,.042,h.live?2.02:1.169);
        block(wet?0x89aeae:fabric,x-dx/2+.192,at-.268,.068,.531,.095,h.live?1.93:1.1);
        block(wood,x-dx/2+.198,at-.492,.089,.046,.524,.165);
      }
      const ww=Math.min(w-1.58,Math.max(1.04,w*.51));
      const xx=side*(r-.187-ww/2);
      fitting('sink',xx,f-(d>3.11?.499:.382),(x,z)=>{
        if(d>3.11){
          block(wood,x,z,ww,.527,.042,.685);
          block(paper,x,z,ww+.045,.565,.73,.076,.029);
          const count=Math.max(1,Math.floor(ww/.867));
          for(let i=0;i<count;i++)basin(x+ww*((i+.5)/count-.5),f-.49,.809);
          vanity(x,ww,z-.263,.73);
          if(ww/count>.704)soap(x-ww/2+.092,z+.082,.809,accent);
        }else{
          block(wood,x,z,ww,.419,.023,.69);
          cyl(white,x,z,.187,.713,.124);
          vanity(x,ww,z-.209,.713);
          cyl(0xa8c5c3,x,z,.143,.837,.008,.143,12);
          block(steel,x,z+.171,.038,.035,.739,.191);
          block(steel,x,z+.122,.04,.132,.919,.027);
        }
      });
      if(shower&&d>4.88){
        for(let j=0;j<5;j++){
          const x=l+.435+.506*j;
          block(j%2?fabric:wood,x,n+2.71,.48,.556,.021,1.316);
          block(steel,x+.132,n+2.998,.042,.033,.647,.247);
        }
        table(l+1.55,n+3.71,2.56,.483,.437,wood);
        for(let j=0;j<3;j++)towel(l+.941,n+2.71,1.337+j*.068,.416);
      }
      break;
    }
    case 'switchgear':case 'credenza':case 'sill':{
      if(m.name.includes('布草')||m.name.includes('客房服务')){
        storage(0,-.07,w-.114,.492,1.155);
        for(const q of [-1,1]){
          for(let j=0;j<3;j++)block(j===0?fabric:paper,q*.806,-.068,.699,.413,1.184+j*.047,.046,.033);
        }
      }else if(type==='switchgear'){
        const n=Math.floor(w/.71);
        for(let i=0;i<n;i++){
          const u=(i-(n-1)/2)*.713;
          block(steel,u,0,.685,.69,.024,1.387,.024);
          block(wall,u,.339,.607,.042,.14,1.16);
          block(dark,u,.364,.477,.03,.922,.223);
          for(let j=0;j<3;j++)block(j?green:red,u+(j-1)*.11,.387,.053,.023,.962,.089);
        }
      }else if(type==='sill'){
        table(0,0,w-.1,d-.06,.76,wood);
        lamp(l+.443,0,.763);folio(.16,0,.762);
        mug(r-.337,0,.761,accent);
      }else{
        storage(0,-.05,w-.061,d-.21,.803);
        if(m.name.includes('印')){
          block(wall,l+.691,0,.92,.554,.835,.337,.046);
          block(dark,l+.691,0,.93,.561,1.172,.096);
          block(white,l+.748,0,.841,.512,1.268,.082,.031);
          folio(.27,0,.835);
        }else{
          for(let i=0;i<4;i++)mug(-.302+i*.199,.017,.841);
          block(edge,l+.371,0,.52,.451,.831,.53,.024);
        }
        if(w>2.94)plant(r-.41,0,.71,.835);
      }
      break;
    }
  }
};
