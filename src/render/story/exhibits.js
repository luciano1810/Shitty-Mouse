// Stage props use local metres and the existing shot-size selection. The
// gameplay part lists remain the source of collision and debris locations.
const StoryExhibits=(()=>{
  const brass=0xe6a740,bronze=0x955127,light=0xffe6a4,iron=0x253342,
    pewter=0x80939c,ruby=0xbe293b,ivory=0xf4e4c2,walnut=0x562f22,pi=Math.PI;
  // Wide plinths, rugs and decks enlarge the bounding sphere without
  // increasing the screen size of the instrument or prop on top.
  const projection={museum:2.2,archive:1.91,concert:2.72,wetland:2.9,hotel:2.26,theatre:2.53,
    art:1.8,starbank:1.85,gate:2.21,projector:1.25,crab:1.65,cryo:1.69,hotpot:1.52};
  // 同一座台座、管身和喇叭口在常设展陈与剧情期间使用相同的接触轮廓。
  const concertBodies=[
    {x:0,z:-.7,w:2.4,d:1.4,low:0,h:.54},
    {x:.02,z:-.7,w:.87,d:.76,low:.54,h:.85},
    {x:-.27,z:-.7,w:1.10,d:1.10,low:1.39,h:.26,round:true}
  ];
  function build(key){
    const mesh=StoryProps.fixture(api=>{
      const {part,box,rod,lod,joint}=api,n=[24,14,8][lod];
      const disk=(c,x,y,z,r,h,axis='y',kind='metal')=>
        part(RIG.cylG(r,r,h,n),c,x,y,z,kind,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0);
      const ring=(c,x,y,z,r,t,axis='z')=>part(RIG.torusG(r,t,lod?4:7,n),c,x,y,z,'metal',
        axis==='y'?pi/2:0,axis==='x'?pi/2:0);
      const line=(c,r,...pts)=>part(FORM3.tube(pts.map(p=>new THREE.Vector3(...p)),r,lod?5:8),c,0,0,0,'metal');
      const oval=(c,x,y,z,w,h,d)=>part(RIG.sphG(1,lod?8:14,lod?5:9).clone().scale(w,h,d),c,x,y,z);
      const panel=(x,y,z,w,h)=>{
        box(iron,x,y,z,w,h,.034,'metal');
        box(pewter,x,y,z+.02,w-.038,h-.035,.02,'metal');
        if(lod===2)return;
        box(bronze,x,y+.08,z+.033,.244,.087,.014,'metal');
        box(ivory,x,y+.08,z+.041,.213,.061,.005);
        if(!lod)for(const s of [-1,1]){
          box(iron,x-.02,y+.08+s*.012,z+.045,s<0?.112:.148,.005,.002);
          disk(light,x+.366*s,y-.086,z+.032,.012,.007,'z');
        }
        line(iron,.014,[x-.107,y,z+.03],[x-.096,y,z+.078],[x+.096,y,z+.078],[x+.107,y,z+.03]);
      };
      function dais(w,d,h,z,col){
        if(lod===2){box(col,0,h/2,z,w,h,d,'wood');return;}
        box(col,0,h/2,z,w-.1,h,d-.09,'wood');
        box(col,0,h-.046,z,w,.092,d,'wood');
        // Front and rear recessed panels follow the plinth's actual depth.
        if(!lod&&h>.42){
          const count=Math.ceil(w/1.2),pitch=(w-.18)/count;
          for(const side of [-1,1]){
            const front=z+side*(d*.5-.042);
            for(let i=0;i<count;i++){
              const x=pitch*(i-(count-1)/2);
              box(0x352732,x,h*.5-.02,front,pitch-.053,h-.263,.011,'wood');
              box(col,x,h*.5-.02,front+side*.008,pitch-.084,h-.295,.014,'wood');
              for(const s of [-1,1])
                box(bronze,x+s*(pitch*.5-.067),h*.5-.02,front+side*.017,.01,h-.32,.006,'metal');
            }
          }
        }
        for(const y of [.064,h-.103])box(brass,0,y,z,w-.046,.027,d-.04,'metal');
      }
      if(key==='concert')box(0x822138,0,.003,0,4.8,.006,3.8,'cloth');
      else if(key==='archive'||key==='museum')box(0x293946,0,.02,0,4.8,.03,3.8,'cloth');
      switch(key){
        case 'museum':{
          dais(3.4,1.15,.69,-.6,walnut);
          const spine=i=>[i*.16,1.55+.15*Math.cos(i*.38)+.088*i,-.6+.065*Math.sin(i*.48)];
          const segment=i=>{
            const k=Math.floor((i+9)/3);
            joint('spine'+k,...spine(k*3-8));
          };
          for(let i=-9;i<9;i+=3){
            segment(i);
            line(lod===2?ivory:0xb39669,lod===2?.061:.04,...[i,i+1,i+2,i+3].map(spine));
          }
          if(lod===2){
            for(const i of [-4,-2,0,2]){
              segment(i);
              const [x,y,z]=spine(i);
              for(const s of [-1,1])rod(ivory,.04,[x,y,z],[x+.13,y-.35,z+.19*s]);
            }
            for(const i of [-5,2]){
              segment(i);rod(ivory,.061,spine(i),[i*.16,.72,-.6]);
            }
            joint('skull',1.418,2.14,-.6);
            box(ivory,1.428,2.155,-.6,.6,.32,.318);
            break;
          }
          for(let i=-9;i<=8;i++){
            segment(i);
            const [x,y,z]=spine(i),r=.089-.005*Math.abs(i);
            oval(ivory,x,y,z,.072,r,r);
            if(i< -5||i>3)continue;
            rod(ivory,.025,[x,y,z],[x-.033,y+.14,z]);
            const l=.45-.016*(i+1)**2;
            for(const s of [-1,1])line(ivory,.024,[x,y,z],[x+.018,y-.086,z+s*l*.57],
              [x+.065,y-l*.62,z+s*l*.66],[x+.13,y-l,z+s*l*.27]);
          }
          for(const i of [-5,2]){
            const [x,y,z]=spine(i);
            segment(i);
            rod(bronze,.021,[x,.68,z],[x,y,z]);
            for(const s of [-1,1]){
              const k=s*.23,ankle=[x+.07,.766,z+k];
              line(ivory,.048,[x,y-.06,z],[x-.11,1.04,z+k],[x+.02,.91,z+k],ankle);
              oval(0xdac79c,x-.11,1.04,z+k,.08,.077,.081);
              for(let j=-1;j<=1;j++)rod(ivory,.026,ankle,[x+.26,.712,z+k+.082*j]);
            }
          }
          joint('skull',1.418,2.14,-.6);
          part(FORM3.loft('x',[[-.29,.105,.132],[-.17,.218,.18],[.08,.16,.14],[.344,.07,.087]],12),ivory,1.418,2.14,-.6);
          for(const s of [-1,1]){
            oval(0x4a392b,1.332,2.189,-.6+s*.163,.08,.078,.026);
            if(!lod){
              ring(0xcaa879,1.332,2.189,-.6+s*.179,.077,.012);
              oval(0x78583c,1.673,2.162,-.6+s*.101,.032,.021,.011);
              line(0xdcb886,.017,[1.283,2.104,-.6+s*.155],[1.45,2.074,-.6+s*.138],
                [1.688,2.068,-.6+s*.081]);
            }
            rod(ivory,.036,[1.25,2.05,-.6+s*.115],[1.727,1.932,-.6+s*.079]);
            if(!lod)for(let i=0;i<6;i++)part(RIG.cylG(.023,.003,.074,5),ivory,1.48+i*.046,1.976+.011*i,-.6+.092*s);
          }
          break;
        }
        case 'archive':
          for(const x of [-1.4,0,1.4]){
            joint('drawer'+Math.sign(x),x,.035,-.29);
            box(0x40505e,x,.94,-.7,.958,1.81,.62,'metal');
            if(lod===2){
              box(ruby,x,1.32,-.376,.748,.14,.023,'cloth');
              box(pewter,x,.67,-.37,.83,.035,.023,'metal');
              continue;
            }
            for(let j=0;j<5;j++){
              const y=.25+.35*j,z=x===0&&j===2?-.17:-.38;
              if(z>-.2){
                box(iron,x,y,z-.18,.832,.3,.35);
                for(let i=0;i<6;i++)box(i%2?0xc69555:ivory,x,y+.136,z-.067-i*.025,.76,.153,.02);
              }
              panel(x,y,z,.87,.323);
            }
            box(ruby,x,1.32,-.296,.748,.134,.009,'cloth',0,0,.113);
            disk(0x961431,x,1.32,-.275,.109,.033,'z');
            ring(brass,x,1.32,-.254,.066,.008);
          }
          break;
        case 'concert':
          dais(2.4,1.4,.54,-.7,walnut);
          disk(iron,.023,.568,-.7,.39,.056);
          for(const x of [-.224,.209])rod(bronze,.025,[x,.581,-.7],[x,.701,-.7]);
          joint('horn',0,1.1,-.7);
          line(brass,.104,[-.27,1.33,-.7],[-.27,.804,-.7],[-.185,.696,-.7],[.21,.696,-.7],[.36,.835,-.7],[.36,1.399,-.7]);
          part(FORM3.loft('y',[[.87,.111,.111],[1.263,.181,.181],[1.49,.298,.298],[1.615,.532,.532],
            [1.625,.51,.51],[1.473,.254,.254],[1.21,.12,.12]],n),brass,-.27,0,-.7,'metal');
          if(lod===2){
            box(brass,.131,1.1,-.624,.314,.55,.17,'metal');
            break;
          }
          disk(bronze,-.27,1.223,-.7,.133,.011);
          ring(light,-.27,1.62,-.7,.525,.025,'y');
          for(let j=0;j<3;j++){
            const x=.04+.11*j;
            line(light,.033,[x,1.37,-.44],[x,.867+j*.056,-.44],[x-.07,.806+j*.056,-.44],
              [-.22,.806+j*.056,-.44],[-.31,.931+j*.056,-.44],[-.31,1.1,-.64]);
            disk(brass,x,1.19,-.44,.048,.248);
            disk(ivory,x,1.39,-.44,.041,.025);
            if(!lod){
              for(const y of [1.081,1.301])disk(bronze,x,y,-.44,.052,.017);
              disk(pewter,x,1.345,-.44,.017,.065);
              line(brass,.018,[x,1.104,-.404],[x,1.104,-.326],[x,1.208,-.326],[x,1.208,-.404]);
            }
          }
          line(light,.028,[.36,1.36,-.7],[.41,1.49,-.7],[.63,1.49,-.7]);
          disk(brass,.65,1.49,-.7,.058,.074,'x');
          break;
        case 'wetland':
          box(walnut,0,.073,0,5.2,.146,3.4,'wood');
          if(lod<2)for(let i=-6;i<=6;i++)box(0x89613d,0,.166,i*.25,5.14,.044,.242,'wood');
          box(0x234c33,0,1.55,-1.55,3.8,1.95,.1);
          for(const x of [-1.8,0,1.8]){
            joint();
            if(x)box(walnut,x,.544,-1.55,.09,.732,.104,'wood');
            joint('tripod'+Math.sign(x),x,.188,.955);
            for(let i=0;i<3;i++){
              const a=i*pi*2/3;
              const fx=x+.39*Math.sin(a),fz=1.15+.39*Math.cos(a);
              rod(iron,.022,[x,1.107,1.15],[fx,.205,fz]);
              disk(iron,fx,.201,fz,.045,.026);
              if(!lod){
                rod(pewter,.015,[x,.632,1.15],[(x+fx)/2,.65,.575+fz*.5]);
                disk(brass,(x+fx)/2,.65,.575+fz*.5,.031,.038);
              }
            }
            if(lod===2){box(x?ivory:iron,x,1.206,1,.236,.241,.55,'metal');continue;}
            disk(pewter,x,.873,1.15,.025,.566);
            disk(pewter,x,1.084,1.15,.078,.094);
            box(iron,x,1.22,1.222,.311,.239,.202);
            box(0x3295ad,x,1.222,1.327,.181,.114,.012,'glass');
            disk(x?ivory:iron,x,1.22,.925,.107,.479,'z');
            for(const z of [.695,.784,1.064])disk(iron,x,1.22,z,.115,.046,'z');
            disk(0x17415a,x,1.22,.669,.09,.01,'z','glass');
            if(!lod){
              ring(bronze,x,1.22,.658,.092,.007);
              disk(0x3c84a0,x,1.22,.661,.071,.006,'z','glass');
              oval(0xbadcda,x-.028,1.254,.657,.021,.011,.002);
              disk(pewter,x,1.333,.939,.045,.061);
              disk(iron,x,1.369,.939,.048,.021);
            }
            box(iron,x,1.359,1.226,.114,.065,.158);
          }
          break;
        case 'art':
          dais(2.2,1.6,.84,0,iron);
          // 双层镀金画框和包角，保持拍品画布本身留白。
          box(bronze,0,.858,0,1.92,.041,1.4,'metal');
          box(brass,0,.888,0,1.88,.041,1.36,'metal');
          box(0xfdf7e5,0,.912,0,1.751,.024,1.25,'cloth');
          if(lod<2)for(const s of [-1,1])for(const r of [-1,1]){
            box(light,.881*s,.913,.64*r,.107,.014,.074,'metal');
            disk(bronze,.891*s,.922,.64*r,.011,.006);
          }
          if(!lod)for(const side of [-1,1]){
            box(0x4a2a1b,0,.914,side*.642,1.679,.013,.016,'wood');
            box(light,.895*side,.915,0,.013,.012,1.16,'metal');
          }
          box(0xad863e,0,.627,.76,.54,.16,.021,'metal');
          for(const y of [.649,.608])box(iron,0,y,.777,.34,.016,.009);
          break;
        case 'starbank':
          dais(2.8,1.1,1.16,0,iron);
          for(const x of [-.81,0,.81]){
            box(0x192737,x,1.48,-.261,.796,.61,.135,'metal');
            box(0x194c61,x,1.49,-.188,.74,.523,.019,'glass');
            if(lod===2)continue;
            box(pewter,x,1.268,-.169,.704,.021,.023);
            if(!lod){
              for(let i=0;i<3;i++)box(0x387383,x,1.382+i*.125,-.177,.693,.005,.006,'matte');
              disk(x===0?ruby:0x64cab5,x+.333,1.202,-.187,.012,.026,'z','gloss');
            }
            for(let j=0;j<8;j++){
              const h=.04+.26*Math.abs(Math.sin(x*3+j*.67));
              box(j===6?ruby:0x78dad2,x-.288+.082*j,1.314+h/2,-.168,.048,h,.016);
            }
            if(x>0)continue;
            box(0x101923,x,1.173,.203,.722,.038,.431,'metal');
            for(let j=0;j<5;j++){
              box(pewter,x-.26+j*.13,1.195,.18,.015,.016,.255,'metal');
              box(ivory,x-.26+j*.13,1.212,.18+.089*Math.sin(j+x),.071,.028,.043);
              box(j%2?ruby:brass,x-.26+j*.13,1.219,.36,.076,.03,.063);
            }
          }
          disk(pewter,.9,1.179,.2,.191,.062);
          disk(ruby,.9,1.243,.2,.159,.082);
          break;
        case 'gate':
          box(ruby,0,.024,0,4.8,.04,3.4,'cloth');
          dais(3.2,1.5,.98,0,walnut);
          box(0x84232f,0,1.018,0,.981,.08,.85,'cloth');
          disk(bronze,0,1.102,0,.387,.113);
          disk(brass,0,1.213,0,.367,.148);
          disk(light,0,1.302,0,.391,.035);
          ring(bronze,0,1.453,0,.159,.059);
          if(!lod)for(let i=0;i<24;i++){
            const a=i*pi/12;
            box(bronze,.367*Math.sin(a),1.212,.367*Math.cos(a),.012,.111,.01,'metal',0,a);
          }
          if(lod<2)for(const s of [-1,1]){
            for(let i=0;i<3;i++)box(ivory,s*(1.01+i*.034),.994+.012*i,.028,.491,.011,.601,'paper',0,s*i*.087);
            for(let j=0;j<5;j++)box(iron,s*1.073,1.027,-.126+j*.051,.313,.006,.011);
            disk(ivory,s*1.362,1.079,-.389,.086,.191);
            disk(walnut,s*1.362,1.178,-.389,.073,.012);
          }
          break;
        case 'projector':
          box(iron,0,.46,0,.84,.92,.66,'metal');
          for(const y of [.239,.667])panel(0,y,.326,.721,.389);
          box(pewter,0,.94,0,.9,.05,.72,'metal');
          box(0x263e4c,0,1.18,0,.52,.4,.56,'metal');
          for(const s of [-1,1]){
            const z=s*.189;
            joint();
            rod(iron,.032,[-.232,1.26,0],[-.292,1.519,z]);
            joint('reel'+s,-.3,1.52,z);
            disk(iron,-.3,1.52,z,.147,.046,'x');
            if(lod===2)continue;
            for(const x of [-.331,-.269]){
              ring(pewter,x,1.52,z,.166,.015,'x');
              disk(pewter,x,1.52,z,.049,.018,'x');
              for(let i=0;i<6;i++)rod(pewter,.019,[x,1.52,z],[x,1.52+.16*Math.sin(i*pi/3),z+.16*Math.cos(i*pi/3)]);
            }
          }
          joint();
          for(const s of [-1,1])rod(0x513622,.007,[-.299,1.52,.189*s],[-.253,1.225,.128*s]);
          disk(iron,0,1.22,.349,.11,.166,'z');
          if(!lod){
            disk(0x122331,0,1.22,.435,.091,.009,'z','glass');
            ring(0x587b89,0,1.22,.441,.067,.006);
            disk(0x326273,0,1.22,.442,.059,.006,'z','glass');
            oval(0xb8d9d0,-.024,1.246,.446,.017,.011,.003);
            for(const s of [-1,1])disk(bronze,.268*s,1.18,.17,.052,.03,'x');
          }
          if(lod<2)for(const z of [.3,.374,.424])ring(brass,0,1.22,z,.101,.009);
          if(lod<2)for(let i=0;i<7;i++)box(pewter,.13,1.065+i*.031,.283,.16,.012,.009);
          break;
        case 'crab':
          dais(3.2,1.25,.9,0,0x264257);
          box(0x2987a6,0,1.418,-.535,3,1.04,.063,'glass');
          box(0x87d5ca,0,.901,0,3,.045,1.08,'glass');
          for(const s of [-1,1]){
            for(const z of [-.51,.51])box(pewter,1.45*s,1.4,z,.066,1.02,.066,'metal');
            box(pewter,0,1.936,s*.51,3,.07,.071,'metal');
            box(pewter,s*1.45,1.936,0,.071,.07,1.038,'metal');
            if(lod<2)line(iron,.045,[1.32*s,1.1,-.44],[1.32*s,1.982,-.44],[1.32*s,1.982,-.616],[1.32*s,.66,-.616]);
          }
          if(!lod){
            for(let i=-8;i<=8;i++){
              const x=i*.153,y=.944+.014*Math.cos(i*4.6);
              oval(i%3?0xbc9c75:0x587d7b,x,y,-.372+.044*Math.sin(i*1.9),.102,.043,.077);
            }
          }
          joint('water',0,.932,0);
          if(lod<2)for(const s of [-1,1]){
            for(let j=0;j<6;j++)oval(0xafe5ea,s*(1.25+.038*Math.cos(1.51*j)),1.04+j*.126,-.32+.07*Math.sin(j),.022,.024,.022);
            for(const y of [1.612,1.665])rod(0x98e2de,.009,[s*.21,y,.491],[s*1.394,y,.491],'glass');
          }
          for(const x of [-.9,0,.9]){
            joint('crab'+Math.sign(x),x,.924,0);
            if(lod===2){
              oval(0xdc4825,x,1.09,0,.317,.173,.235);
              for(const s of [-1,1])box(ruby,x+s*.29,1.194,.168,.123,.245,.092);
              continue;
            }
            oval(0xdc4825,x,1.134,.006,.227,.118,.214);
            for(const s of [-1,1]){
              oval(iron,x+s*.084,1.222,.157,.033,.043,.03);
              for(let j=0;j<4;j++)line(0xed6b34,.024,[x,1.141,0],[x+s*.303,1.164,.11-j*.099],[x+s*.402,.926,.16-j*.123]);
              line(ruby,.035,[x,1.11,0],[x+.31*s,1.147,.212],[x+.246*s,1.33,.277]);
              oval(0xee5628,x+.246*s,1.339,.277,.094,.103,.063);
              if(!lod){
                oval(0xffb47a,x+s*.142,1.213,.016,.047,.022,.083);
                oval(ivory,x+s*.084,1.237,.184,.009,.009,.006);
                line(0xf68c4a,.019,[x+.204*s,1.354,.287],[x+.188*s,1.419,.274],[x+.214*s,1.462,.293]);
                line(0xef6738,.024,[x+.265*s,1.357,.276],[x+.283*s,1.438,.264],[x+.244*s,1.467,.293]);
                rod(ivory,.013,[x+.244*s,1.357,.314],[x+.319*s,1.419,.331]);
              }
            }
          }
          break;
        case 'cryo':
          box(0x254055,0,.68,0,2.4,1.36,1.1,'metal');
          disk(pewter,0,1.5,0,.421,.28);
          disk(0x48d7df,0,1.55,0,.43,.061,'y','glass');
          disk(iron,0,1.541,.43,.072,.298,'z');
          joint('valve',0,1.541,.574);
          ring(ruby,0,1.541,.574,.215,.028);
          disk(bronze,0,1.541,.595,.045,.044,'z');
          disk(ivory,0,1.742,.593,.026,.022,'z');
          if(lod<2)for(let i=0;i<5;i++)rod(ruby,.016,[0,1.541,.574],[.214*Math.sin(i*1.257),1.541+.214*Math.cos(i*1.257),.574]);
          for(const s of [-1,1]){
            joint();
            const x=s*1.7;
            box(0x7799ac,x,.55,-.2,.85,1.1,.85,'metal');
            for(const h of [.114,.924])box(iron,x,h,-.2,.866,.088,.875,'metal');
            line(pewter,.069,[s*.224,1.54,0],[s*.713,1.54,0],[s*.713,1.24,0]);
            if(!lod){
              for(const end of [-1,1])disk(pewter,s*.672+end*.193,1.07,.558,.014,.029,'z');
              box(iron,.99*s,.831,.555,.235,.118,.024,'metal');
              for(let j=-1;j<=1;j++)disk(j===0?0x51bbc5:bronze,.99*s+.061*j,.831,.574,.018,.014,'z','gloss');
              disk(iron,.717*s,1.403,0,.089,.035);
            }
            disk(iron,s*.672,1.07,.572,.191,.056,'z');
            disk(ivory,s*.672,1.07,.605,.161,.016,'z');
            if(lod<2){
              ring(bronze,s*.672,1.07,.612,.169,.011);
              for(let j=0;j<13;j++){
                const a=(j-6)*.364;
                rod(j>=10?ruby:iron,j%3?.004:.007,
                  [s*.672+.118*Math.sin(a),1.07+.118*Math.cos(a),.616],
                  [s*.672+.144*Math.sin(a),1.07+.144*Math.cos(a),.616]);
              }
              for(let j=0;j<6;j++)box(pewter,s*.613,.26+j*.078,.563,.8,.036,.039,'metal');
            }
            joint('needle'+s,s*.672,1.07,.62);
            rod(ruby,.011,[s*.672,1.07,.62],[s*.589,1.149,.62]);
            disk(iron,s*.672,1.07,.623,.022,.018,'z');
          }
          break;
        case 'theatre':
          dais(4.4,2.6,.28,0,ruby);
          dais(1.15,.85,1.088,0,0x741b35);
          oval(ruby,0,1.119,0,.586,.12,.423);
          joint('medal',0,1.23,0);
          disk(brass,0,1.23,0,.336,.093);
          for(const s of [-1,1])box(0xf58d39,s*.124,1.228,-.352,.102,.019,.235,'cloth',0,-.32*s);
          if(lod===2)break;
          ring(light,0,1.278,0,.304,.015,'y');
          disk(bronze,0,1.28,0,.22,.012);
          if(!lod)for(let j=0;j<20;j++){
            const a=j*pi/10;
            box(light,.264*Math.sin(a),1.284,.264*Math.cos(a),.012,.014,j%5?.028:.053,'metal',0,a);
          }
          for(const s of [-1,1])disk(light,s*.084,1.299,-.073,.06,.018);
          disk(light,0,1.301,.041,.113,.021);
          break;
        case 'hotel':
          box(ruby,0,.02,0,4.8,.04,3,'cloth');
          dais(3,1.15,.98,0,walnut);
          box(0x274b42,0,.998,0,1.11,.038,.714,'cloth');
          for(const s of [-1,1]){
            box(ivory,s*.24,1.024,0,.45,.016,.61);
            if(lod<2)for(let i=0;i<8;i++)box(iron,s*.24,1.034,-.234+i*.047,i?.292:.167,.002,.01);
          }
          disk(ruby,.31,1.037,.194,.071,.007);
          if(!lod){
            ring(ivory,.31,1.042,.194,.052,.003,'y');
            for(const s of [-1,1]){
              box(bronze,0,1.019,.338*s,1.078,.004,.007,'metal');
              box(bronze,.537*s,1.019,0,.007,.004,.68,'metal');
              box(light,0,1.05,s*.209,.047,.017,.019,'metal');
            }
          }
          joint('stamp',.75,.981,0);
          disk(brass,.75,1.028,0,.128,.094);
          if(lod===2)break;
          disk(bronze,.75,1.13,0,.048,.126);
          oval(brass,.75,1.218,0,.103,.077,.103);
          joint();
          rod(iron,.018,[-.808,.998,-.16],[-.698,.998,.197]);
          rod(brass,.014,[-.698,.998,.197],[-.686,.998,.238]);
          box(0x754c36,0,1.033,0,.026,.021,.59,'wood');
          break;
        case 'hotpot':
          box(ruby,0,.013,0,3.35,.026,2.81,'cloth');
          joint('table',0,.026,.79);
          dais(2.8,1.6,.98,0,walnut);
          joint('pot',0,.983,0);
          part(FORM3.loft('y',[[.982,.336,.336],[1.036,.522,.522],[1.22,.58,.58],[1.218,.551,.551],[1.167,.542,.542]],n),pewter,0,0,0,'metal');
          joint('broth',0,1.192,0);
          for(const s of [0,1])part(new THREE.CylinderGeometry(.55,.55,.016,n,1,false,s*pi,pi),
            s?0xc83218:0xf3cf69,0,1.192,0);
          joint('pot');
          ring(pewter,0,1.22,0,.571,.024,'y');
          if(!lod){
            ring(bronze,0,1.106,0,.548,.014,'y');
            for(const side of [-1,1])for(const edge of [-1,1])
              disk(iron,.553*side,1.165,.149*edge,.022,.045,'x');
          }
          box(pewter,0,1.211,0,.03,.043,1.114,'metal');
          for(const s of [-1,1]){
            joint('pot');
            if(lod<2){
              line(pewter,.027,[s*.51,1.17,-.163],[s*.712,1.192,-.14],[s*.712,1.192,.14],[s*.51,1.17,.163]);
              joint('broth');
              for(let i=0;i<(lod?5:10);i++){
                const x=s*(.218+.11*Math.cos(i*4.2)),z=(i*(lod?2:1)-4.5)*.083;
                if(i%3===1)box(ivory,x,1.219,z,.084,.067,.082,'matte',.13*i,.31*i,.18);
                else oval(i%3?0x9c2718:0x769437,x,1.207,z,.066,.043,.043);
                if(!lod)oval(s<0?0xffb024:ivory,x*.69,1.202,z*.712,.016,.006,.017);
              }
            }
            joint('dish'+s,s*.992,.982,0);
            part(RIG.cylG(.21,.116,.088,n),ivory,s*.992,1.026,0,'ceramic');
            disk(bronze,s*.992,1.069,0,.163,.011);
            if(lod===2)continue;
            for(let j=0;j<5;j++)oval(j%2?0xf3ba5d:0x688740,s*.992+.062*Math.sin(j*1.22),1.078,.073*Math.cos(j*1.22),.042,.026,.047);
            joint('sticks'+s,s*.992,.995,.302);
            for(const z of [.282,.322])rod(0x9b4528,.012,[s*.741,.995,z],[s*1.241,.995,z],'wood');
          }
          joint('spill',0,.029,-.2);
          for(const s of [-1,1]){
            const stain=s<0?0xc23a1d:0xf0b752;
            for(let i=0;i<(lod===2?3:9);i++){
              const a=i*2.378,x=s*(.284+.219*Math.sin(a)),z=-.17+.242*Math.cos(a);
              oval(stain,x,.03+i*.00051,z,.278,.007,.202+.046*Math.cos(i*2.8));
              if(lod===2)continue;
              oval(stain,x+s*.392,.036,z+.181*Math.sin(a),.028+.034*(i%2),.009,.035);
              oval([0x578134,ivory,0xe77233][i%3],x*1.23,.056,z+.035,.059,.025,.041);
            }
          }
          break;
      }
    },projection[key]);
    if(key==='crab'){
      // The glass and water disappear with the broken front. A shallow tint
      // leaves the legs, circulating pipes and eyes readable through the pane.
      const water=mesh.joints.water;
      const finish=new THREE.MeshStandardMaterial({color:0x77d7e3,metalness:.14,roughness:.153,
        transparent:true,opacity:.197,depthWrite:false,side:THREE.DoubleSide});
      const panel=(w,h,x,y,z,pitch,yaw)=>{
        const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),finish);
        face.position.set(x,y-.932,z);
        face.rotation.set(pitch,yaw,0);
        water.add(face);
      };
      panel(2.834,1.03,0,1.417,.514,0,0);
      panel(2.81,1.01,0,1.659,0,-pi/2,0);
      for(const s of [-1,1])panel(.99,1.02,1.457*s,1.424,0,0,s*pi/2);
    }
    if(mesh.joints?.spill)mesh.joints.spill.visible=false;
    mesh.name='story:exhibit:'+key;
    mesh.userData.exhibit=key;
    return mesh;
  }
  // 每场只构建两种局部网格，发散旋转与存续时间仍由 StoryProps 控制。
  function fragments(parent,key,count,completed=false){
    function piece(alt){
      return StoryProps.fixture(({box,rod,part,lod})=>{
        const n=[12,8,6][lod];
        const ball=(c,x,y,z,r)=>part(RIG.sphG(r,n,5),c,x,y,z);
        const disc=(c,x,r,h)=>part(RIG.cylG(r,r,h,n),c,x,0,0,'metal');
        const loop=(c,r)=>part(RIG.torusG(r,.012,4,n),c,0,0,0,'metal');
        switch(key){
          case 'museum':
            rod(ivory,.023,[-.12,0,0],[.12,0,0],'stone');
            for(const s of [-1,1]){
              ball(ivory,s*.114,.009,0,.037);
              if(!lod)ball(0xddcda4,s*.114,-.019,.016,.031);
            }
            if(alt)rod(0xddcda4,.017,[0,0,0],[0,.077,.041],'stone');
            break;
          case 'concert':
            if(alt){
              loop(brass,.083);
              rod(light,.019,[.08,0,0],[.08,.133,0]);
            }else{
              disc(brass,0,.031,.177);
              for(const x of [-1,1])part(RIG.cylG(.048,.048,.02,n),light,0,.081*x,0,'metal');
            }
            break;
          case 'crab':
            // The three large animals leave the tank as intact articulated
            // sections. The remaining spray contains only glass and water.
            if(alt)ball(0xb1eeef,0,0,0,.047);
            else part(RIG.cylG(.012,.053,.153,5),0x83d9eb,0,0,0,'glass');
            break;
          case 'cryo':case 'starbank':
            part(RIG.cylG(.038,.101,.095,5),alt?0x75b6de:0xc3edf4,0,0,0,'glass');
            if(!lod)part(RIG.cylG(.031,.058,.073,4),0xe4fbfc,.049,.019,.014,'glass',0,0,-.42);
            break;
          case 'hotpot':
            if(alt){
              disc(0xeeedcf,0,.087,.026);
              ball(0xde3522,.027,.019,-.021,.033);
              ball(0x789238,-.024,.021,.034,.039);
            }else{
              for(const s of [-1,1])rod(0xbb6835,.011,[-.124,0,s*.014],[.124,0,s*.036],'wood');
            }
            break;
          case 'theatre':case 'gate':
            disc(alt?brass:ruby,0,.086,.021);
            disc(light,0,.053,.025);
            if(!lod)for(const s of [-1,1])box(ruby,s*.027,0,-.123,.038,.012,.129,'cloth',0,-s*.18);
            break;
          default:
            // 合同、封条和拍品卡有印章与横线。
            box(alt?ivory:0xfff6e1,0,0,0,.228,.006,.168);
            box(key==='archive'?ruby:bronze,-.014,.004,-.051,.164,.003,.019);
            if(lod<2){
              for(let i=0;i<3;i++)box(iron,-.018,.004,-.012+i*.021,.142,.002,.005);
              part(RIG.cylG(.021,.021,.004,8),ruby,.066,.005,.039);
            }
        }
      },.32);
    }
    const models=[piece(false),piece(true)];
    const group=StoryProps.scatterGroup(parent,count,i=>{
      const mesh=models[i%2];
      return new THREE.Mesh(mesh.geometry,mesh.material);
    });
    ExhibitMotion.install(group,parent.children.find(o=>o.userData.exhibit===key),completed);
    return group;
  }
  return {build,fragments,concertBodies};
})();
