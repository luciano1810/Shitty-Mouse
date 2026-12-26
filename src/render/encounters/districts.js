const DistrictScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const {makeArticulatedBird} = EncounterBirds;
  const eventModel=StreetModels.modelFactory('城区奇遇 · ');
  function buildEventMesh(id){
    const makeModel=eventModel;
    const g=new THREE.Group();
    g.name='随机奇遇 · '+id;
    switch(id){
      case 'hygiene_award':{
        const cart=makeModel('红旗评比车',(box,cyl,sph,form,coat)=>{
          const {cart,pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
          cart(0,0,1.207,.765,.758,0x498e86);
          cyl(0x9d9059,0,1.445,0,.028,1.448);
          pad(0x274451,0,.471,.37,.92,.318,.048);
          wire(0x41474b,.023,[[-.427,.691,-.284],[-.419,.974,-.311],[.419,.974,-.311],[.427,.691,-.284]],'metal',false);
        });
        const redFlag=makeModel('流动红旗',(box,cyl,sph,form,coat)=>{
          coat('cloth',()=>{
            form(FORM3.loft('x',[[0,.279,.021],[.274,.289,.021,.018,-.057],[.56,.29,.021,-.034,.016],[.834,.267,.018,-.047,.084]],8,.31),0xb42a31,0,1.888,0);
            box(0xfbc04b,.31,1.875,-.009,.21,.206,.025,0,.785);
            cyl(0xdca24e,0,1.896,0,.044,.572);
          });
        });
        const whiteFlag=makeModel('投降白旗',(box,cyl,sph,form,coat)=>{
          coat('cloth',()=>form(FORM3.loft('x',[[0,.274,.024],[.246,.284,.018,-.014,.077],[.517,.257,.014,-.056,.028],[.767,.233,.014,-.126,.098]],8,.23),0xe9e2d4,0,1.746,0));
        });
        whiteFlag.visible=false;
        g.cart=cart;g.redFlag=redFlag;g.whiteFlag=whiteFlag;
        EncounterPrint(cart,.89,.274,0,.472,.401,'#1b4547','#f7dfad','流动红旗评比');
        cart.add(redFlag,whiteFlag);g.add(cart);
        return g;
      }
      case 'steamer_stall':{
        const cart=makeModel('早点蒸笼车',(box,cyl,sph,form,coat)=>{
          const wood=0x97532b,brass=0xffca78;
          coat('wood',()=>{
            box(wood,0,.48,0,1.35,.82,.82);
            for(let i=-4;i<=4;i++)box(i%2?0xba763e:0xc88546,i*.143,.48,.394,.137,.63,.032);
            for(const s of [-1,1])for(const y of [.17,.792])box(0x864728,0,y,.385*s,1.35,.069,.05);
            for(const s of [-1,1]){
              const h=s===1?.44:.38;
              for(let j=0;j<3;j++){
                const y=.89+(j+.5)*h/3;
                cyl(j===1?0xc18341:0xe5aa61,.28*s,y,0,.27,h/3-.005);
                for(const d of [-1,1])cyl(brass,.28*s,y+d*(h/6-.015),0,.28,.022);
              }
              cyl(wood,.28*s,.885+h,0,.225,.018);
              for(let j=-2;j<=2;j++)box(brass,.28*s,.899+h,j*.071,.406-.055*Math.abs(j),.014,.048);
              cyl(0x433732,.28*s,1.26,-.36,.028,1.22);
            }
          });
          coat('cloth',()=>{
            for(let i=-4;i<=4;i++){
              const color=i%2?0xffe3a5:0xc4322d;
              box(color,i*.15,1.898,-.34,.15,.284,.08);
              sph(color,i*.15,1.761,-.34,.075,.041,.04);
            }
          });
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'quilt_line':{
        const poles=makeModel('晾衣竿架',(box,cyl,sph,form,coat)=>{
          const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          for(const s of [-1,1]){
            lathe(0x765232,s*1.601,0,0,[[0,.159],[.145,.143],[.174,.048],[2.35,.042],[2.399,.049]],9);
            for(const y of [.341,1.648,2.265])cyl(0x99804d,s*1.601,y,0,.055,.055);
          }
          wire(0x9e723e,.017,[[-1.611,2.288,0],[0,2.245,0],[1.611,2.288,0]],'cloth',false);
        });
        const quilt=makeModel('大花被子',(box,cyl,sph,form,coat)=>{
          const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>{
            pad(0xb34d55,0,0,0,1.433,1.258,.124);
            for(let i=-2;i<=2;i++){
              pad(i%2?0xb94754:0xbf4f57,i*.281,0,.035,.278,1.205,.081);
              for(let j=-1;j<=1;j++){
                const x=.284*i,y=.338*j+(i%2?.024:-.024);
                for(let k=0;k<4;k++){
                  const a=k*P/2;
                  sph(i%2?0xf3b998:0xffd9c0,x+.062*Math.cos(a),y+.062*Math.sin(a),.078,.039,.044,.009);
                }
                sph(0xdcb441,x,y,.088,.036,.039,.009);
              }
              pad(0xf3cf99,i*.281,.562,.078,.279,.045,.014);
            }
            for(const s of [-1,1])pad(0xb7a267,s*.596,.591,.07,.046,.17,.053);
          });
        });
        const fish=makeModel('晾晒咸鱼',(box,cyl,sph,form,coat)=>{
          const {wire}=EncounterCraft(box,cyl,sph,form,coat);
          for(const x of [.962,1.239]){
            wire(0x86654a,.011,[[x,2.282,0],[x,2.069,0]],'cloth');
            form(FORM3.loft('y',[[0,.033,.022],[.163,.088,.034],[.328,.063,.027],[.381,.019,.021],[.456,.077,.014]],9),0x7b9ca4,x,1.613,0);
            sph(0x29333a,x+.021,1.684,.029,.013,.016,.007);
          }
        });
        quilt.position.y=1.633;
        g.quilt=quilt;g.fish=fish;g.add(poles,quilt,fish);
        return g;
      }
      case 'inflatable_cat':{
        const base=makeModel('鼓风机底座',(box,cyl,sph,form,coat)=>{
          const {pad,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
          pad(0x35424b,0,.26,0,.95,.52,.95);
          cyl(0xc8493e,0,.535,0,.447,.091);
          grille(-.178,.241,.476,.383,.264,6);
          controls(.238,.271,.477,.29,.266);
        });
        const body=makeModel('充气招财猫',(box,cyl,sph,form,coat)=>{
          const {lathe,pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('plastic',()=>{
            lathe(0xf0c76b,0,0,0,[[0,.441],[.36,.63],[.945,.718],[1.45,.579],[2.02,.477]],16);
            sph(0xeecb83,0,2.471,0,.736,.678,.715);
            for(const s of [-1,1]){
              form(RIG.cylG(.052,.195,.361,8),0xc17646,s*.451,2.91,.168,0,-s*.487);
              wire(0xf4cf84,[.173,.222,.184],[[s*.427,1.33,0],[s*.817,1.669,.09],[s*.974,2.153+s*.212,.191]],'plastic',false);
              sph(0x854227,.241*s,2.525,.664,.056,.074,.038);
              sph(0xd87857,.41*s,2.358,.573,.108,.067,.029);
              wire(0x713d2c,.018,[[0,2.378,.711],[s*.093,2.312,.687],[s*.174,2.349,.688]],'plastic');
            }
            sph(0x914938,0,2.404,.708,.07,.041,.021);
            cyl(0xac3736,0,1.858,0,.561,.173);
            cyl(0xb37a34,0,1.497,.564,.282,.107,0,0,P/2);
            cyl(0xf6c247,0,1.497,.628,.242,.069,0,0,P/2);
            box(0xa06637,0,1.497,.665,.174,.167,.014);
          });
        });
        body.position.y=.56;
        g.body=body;g.add(base,body);
        return g;
      }
      case 'nightmarket_tasting':{
        const stall=makeModel('试吃辣椒摊',(box,cyl,sph,form,coat)=>{
          const {cart,pad,lathe,wire,bottle}=EncounterCraft(box,cyl,sph,form,coat);
          cart(0,0,1.799,.924,.832,0x984c2e);
          for(const s of [-1,1]){
            cyl(0x654c36,s*.813,1.495,-.347,.029,1.241);
            const x=.346*s;
            coat('ceramic',()=>lathe(0xe4d3b3,x,.92,0,[[0,.125],[.044,.163],[.188,.241],[.214,.233]],14));
            cyl(0x964020,x,1.134,0,.212,.014);
            for(let i=0;i<7;i++){
              const u=x+Math.cos(i*2.4)*.108,v=Math.sin(i*2.4)*.104;
              wire(i%3?0xc62d22:0x769338,[.028,.043,.007],[[u-.039,1.149,v-.071],[u,1.159,v],[u+.068,1.178,v+.067]],'gloss');
            }
            bottle(s*.696,.924,.141,0x62442b);
          }
          coat('cloth',()=>{
            pad(0xb93737,0,2.137,0,2.001,.127,1.199);
            for(let i=-5;i<=5;i++)pad(0xe49241, i*.179,2.055,.553,.152,.146,.047);
          });
        });
        g.add(stall);
        return g;
      }
      case 'street_busker':{
        const boom=makeModel('蓝牙大音箱',(box,cyl,sph,form,coat)=>{
          const {speakerBox,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          speakerBox(0,.338,0,.85,.626,.426,0x35354a);
          coat('cloth',()=>lathe(0x664334,1.1,0,.4,[[0,.175],[.083,.192],[.111,.257],[.131,.26]],13));
          cyl(0x382a24,1.1,.134,.4,.17,.009);
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'square_dance':{
        const trike=makeModel('广场舞音响车',(box,cyl,sph,form,coat)=>{
          const {cart,speakerBox}=EncounterCraft(box,cyl,sph,form,coat);
          cart(0,0,1.194,.687,.771,0xbb3f40);
          speakerBox(0,.976,0,.797,.554,.512,0x24333b);
        });
        g.trike=trike;g.add(trike);
        return g;
      }
      case 'dog_leash_tangle':{
        const pet=encounterPet(makeModel);
        const d1=pet('宠物狗A',0xd9a159,0x814329,0xc83a32);
        const d2=pet('宠物狗B',0x8c5d38,0x4b3025,0x239a9c);
        d1.position.set(-.65,0,.85);d2.position.set(.65,0,-.85);
        const rope=makeModel('牵引绳',(box,cyl,sph,form,coat)=>{
          const {wire}=EncounterCraft(box,cyl,sph,form,coat);
          wire(0xbc423e,.014,[[-.5,0,0],[-.276,.152,0],[0,.178,0],[.244,.137,0],[.5,0,0]],'cloth',false);
        });
        g.dogs=[d1,d2];g.rope=rope;
        g.add(d1,d2,rope);
        return g;
      }
      case 'matchmaking_corner':{
        g.umbrellas=[];
        const cols=[0xe85d75,0x499be6,0xf2a63b];
        for(let i=0;i<3;i++){
          const umb=makeModel('相亲伞_'+i,(box,cyl,sph,form,coat)=>{
            const {wire,lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
            cyl(0x495959,0,.919,0,.027,1.832);
            lathe(0x374841,0,0,0,[[0,.216],[.058,.216],[.127,.056]]);
            coat('cloth',()=>lathe(cols[i],0,1.624,0,[[-.203,.95],[-.063,.906],[.154,.503],[.26,.034]],12));
            for(let j=0;j<12;j++){
              const a=j*TAU2/12;
              wire(0xf2dbaf,.008,[[0,1.894,0],[.506*Math.sin(a),1.788,.506*Math.cos(a)],[.911*Math.sin(a),1.557,.911*Math.cos(a)]],'cloth');
            }
            for(let j=-1;j<=1;j++){
              const x=j*.356;
              wire(0x45433f,.008,[[x,1.717,.478],[x,1.34,.478]],'cloth');
              pad(0xf4e5c7,x,1.186,.478,.247,.324,.018);
              pad([0x7d5c61,0x446686,0x8c5750][j+1],x,1.277,.492,.155,.043,.012);
              for(let k=0;k<4;k++)box(0x645b54,x,1.204-k*.034,.493,k===3?.132:.172,.009,.012);
            }
          });
          umb.position.set((i-1)*1.7,0,(i%2)*.4);
          g.umbrellas.push(umb);g.add(umb);
        }
        return g;
      }
      case 'ribbon_cut':{
        const carpet=makeModel('剪彩红毯',(box,cyl,sph,form,coat)=>{
          const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>{
            pad(0xab3843,0,.021,0,3.8,.042,1.402);
            for(const s of [-1,1])box(0xc9a051,0,.044,s*.594,3.711,.009,.029);
          });
          for(const s of [-1,1]){
            lathe(0xc79238,1.703*s,0,0,[[.034,.145],[.071,.162],[.136,.055],[.973,.037],[1.018,.067]]);
            sph(0xe9c267,1.703*s,1.057,0,.087,.085,.087);
          }
        });
        const ribbon=makeModel('剪彩红绸',(box,cyl,sph,form,coat)=>{
          coat('cloth',()=>{
            const rows=[];
            for(let i=0;i<=12;i++)rows.push([(i-6)*.281,.068,.021,.922+.061*Math.cos(i*P/3),.04*Math.sin(i*.6)]);
            form(FORM3.loft('x',rows,7,.33),0xba2741,0,0,0);
            for(let k=-1;k<=1;k++)for(let i=0;i<8;i++){
              const a=i*P/4;
              form(FORM3.bevel(.092,.157,.137,.031),i%2?0xee5b65:0xe44642,k*.872+.091*Math.sin(a),.963+.092*Math.cos(a),.034,0,-a);
            }
          });
        });
        g.ribbon=ribbon;g.add(carpet,ribbon);
        return g;
      }
      case 'coffee_relay':{
        const tray=makeModel('冰美式外带架',(box,cyl,sph,form,coat)=>{
          coat('wood',()=>box(0x88552e,0,.42,0,.92,.08,.56));
          cyl(0x4a5562,0,.21,0,.08,.42);
          for(let i=-1;i<=1;i++){
            const x=i*.26;
            coat('plastic',()=>{
              form(FORM3.loft('y',[[0,.052,.052],[.011,.057,.057],[.201,.073,.073]],14),0x563321,x,.46,0);
              cyl(0xe6b472,x,.548,0,.065,.09);
              cyl(0xfef8ed,x,.668,0,.076,.022);
              cyl(0x258271,x,.687,0,.067,.018);
              cyl(0xeae7ba,x,.705,0,.008,.03,0,.21);
              cyl(0x246955,x,.55,.066,.028,.005,0,0,P/2);
            });
          }
        });
        g.tray=tray;g.add(tray);
        return g;
      }
      case 'soap_bubble':{
        const buckets=makeModel('擦窗泡泡桶',(box,cyl,sph,form,coat)=>{
          const {cart,lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
          cart(0,0,1.5,.468,.851,0x637b87);
          for(const s of [-1,1]){
            const x=.368*s;
            coat('plastic',()=>lathe(s<0?0x4e9fa7:0xd17485,x,.468,0,[[0,.187],[.392,.247],[.415,.254],[.427,.243]],15));
            cyl(0xabc7d1,x,.897,0,.222,.013);
            wire(0x5d655f,.012,[[x-.233,.803,0],[x-.171,.697,.186],[x,.643,.233],[x+.165,.693,.187],[x+.238,.803,0]]);
            for(let i=0;i<7;i++)sph(0xefe9e1,x+.127*Math.sin(i*2.399),.916,.127*Math.cos(i*2.399),.095,.079,.094);
          }
        });
        const drone=makeModel('送餐无人机',(box,cyl,sph,form,coat)=>{
          const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
          pad(0x364756,0,0,0,.337,.157,.357);
          for(const s of [-1,1]){
            for(const t of [-1,1]){
              wire(0x323b41,.031,[[s*.119,0,t*.12],[s*.34,.044,t*.34]],'metal',false);
              cyl(0x75bdc7,.34*s,.056,.34*t,.058,.079);
              pad(0x232f3a,.34*s,.111,.34*t,.431,.025,.057,s*t*.538);
            }
            wire(0x323e4e,.015,[[s*.132,-.067,0],[s*.176,-.154,0]]);
          }
          pad(0xe7a73d,0,-.24,0,.4,.258,.322);
          box(0x353e42,0,-.177,0,.409,.026,.332);
          box(0xfbe9c8,0,-.269,.168,.191,.078,.016);
        });
        drone.position.set(0,2.35,0);
        g.drone=drone;g.add(buckets,drone);
        return g;
      }
      case 'chess_disaster':{
        const table=makeModel('象棋石桌',(box,cyl)=>{
          cyl(0x969ba1,0,.38,0,.22,.76);
          box(0xd8d3c5,0,.78,0,1.15,.1,1.15);
          box(0xdb9e5f,0,.85,0,.82,.03,.82);
          for(let j=-4;j<=4;j++){
            box(0x754329,j*.083,.866,0,.003,.002,.749);
            box(0x754329,0,.866,j*.083,.668,.002,.003);
          }
          for(const s of [-1,1])for(let j=-4;j<=4;j++){
            const z=s*(Math.abs(j)===2?.208:.372);
            cyl(0xf5ca86,j*.083,.88,z,.034,.026);
            cyl(s===1?0xc94127:0x43322a,j*.083,.895,z,.021,.004);
          }
        });
        g.table=table;g.add(table);
        return g;
      }
      case 'school_balloons':{
        const stand=makeModel('氦气瓶架',(box,cyl,sph,form,coat)=>{
          const {pad,lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('metal',()=>lathe(0x42749c,0,0,0,[[0,.136],[.037,.16],[.728,.162],[.816,.112],[.849,.06],[.934,.042]]));
          cyl(0xbc9048,0,.934,0,.071,.056);
          pad(0xf6eccb,0,.422,.154,.141,.266,.019);
          wire(0x43474e,.011,[[.041,.923,0],[.148,.919,0],[.176,.882,0]]);
        });
        const bunch=new THREE.Group();
        const cols=[0xff5964,0xffd24c,0x52c8ff,0x6bd46b,0xd46bff,0xff9642];
        for(let i=0;i<8;i++){
          const b=makeModel('氦气球_'+i,(box,cyl,sph,form,coat)=>{
            const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
            const a=i*TAU2/8;
            coat('gloss',()=>lathe(cols[i%cols.length],0,0,0,[[-.265,.012],[-.134,.151],[.048,.209],[.183,.162],[.254,.061]],12));
            wire(0x82765e,.005,[[0,-.26,0],[-Math.cos(a)*.42,.965-2.15-(i%3)*.25,-Math.sin(a)*.42]],'cloth',false);
          });
          const a=i/8*TAU2;
          b.position.set(Math.cos(a)*.42,2.15+(i%3)*.25,Math.sin(a)*.42);
          bunch.add(b);
        }
        g.bunch=bunch;g.add(stand,bunch);
        return g;
      }
      case 'viaduct_top':{
        const top=makeModel('巨型大陀螺',(box,cyl,sph,form,coat)=>{
          const {lathe}=EncounterCraft(box,cyl,sph,form,coat);
          coat('wood',()=>lathe(0xc94e33,0,0,0,[[.016,.052],[.093,.134],[.304,.406],[.389,.44],[.614,.442],[.692,.347],[.723,.094]],20));
          lathe(0xdca245,0,0,0,[[0,.023],[.096,.137],[.126,.149]]);
          cyl(0x268175,0,.521,0,.453,.138);
          for(const y of [.412,.62])cyl(0xf0bc56,0,y,0,.447,.023);
          for(let j=0;j<9;j++){
            const a=j*TAU2/9;
            box(0xffe7ac,.452*Math.sin(a),.524,.452*Math.cos(a),.065,.069,.011,a,.785);
          }
        });
        g.top=top;g.add(top);
        return g;
      }
      case 'taichi_squad':{
        const boom=makeModel('太极收音机',(box,cyl,sph,form,coat)=>{
          const {speakerBox,wire}=EncounterCraft(box,cyl,sph,form,coat);
          speakerBox(0,.188,0,.568,.324,.25,0x74462a);
          wire(0x9b9c91,.009,[[-.221,.327,0],[-.426,.705,0]],'metal',false);
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'lake_wedding':{
        const arch=makeModel('湖畔婚纱反光板架',(box,cyl,sph,form,coat)=>{
          const {wire,pad}=EncounterCraft(box,cyl,sph,form,coat);
          for(let j=0;j<3;j++){
            const a=j*TAU2/3;
            wire(0x374450,.019,[[.4,.666,1.55],[.4+.296*Math.sin(a),.023,1.55+.296*Math.cos(a)]],'metal',false);
          }
          cyl(0x485560,.4,.883,1.55,.029,.617);
          cyl(0x36444c,.4,1.152,1.55,.477,.059,0,0,P/2);
          for(const s of [-1,1])cyl(s<0?0xf3e6c3:0xa6b2b7,.4,1.151,1.55+s*.029,.435,.022,0,0,P/2);
          coat('cloth',()=>pad(0xd3bcb8,0,.023,0,1.603,.046,1.395));
        });
        g.arch=arch;g.add(arch);
        return g;
      }
      case 'goose_patrol':{
        g.geese=[];
        for(let i=0;i<4;i++){
          const goose=EncounterBirds.makeArticulatedBird('goose');
          goose.position.set((i-1.5)*.9,0,(i%2)*.6);
          g.geese.push(goose);g.add(goose);
        }
        return g;
      }
      case 'forklift_drift':{
        const lift=makeModel('工业叉车',(box,cyl,sph,form,coat)=>{
          const {pad,wheel,wire,grille,crate}=EncounterCraft(box,cyl,sph,form,coat);
          coat('metal',()=>{
            pad(0xd88e24,0,.564,0,1.22,.651,1.875);
            pad(0xedaf35,0,.834,-.664,1.222,.329,.558);
            pad(0x36444d,0,.24,0,1.124,.138,1.774);
            pad(0x344553,0,1.735,-.051,1.116,.092,1.153);
            for(const s of [-1,1]){
              for(const z of [-.563,.458])box(0x2b4047,.498*s,1.189,z,.07,1.076,.072);
              box(0x35414a,.431*s,1.028,.868,.094,1.592,.089);
              cyl(0x95a6a8,.312*s,1.08,.815,.044,1.331);
              box(0x50636a,.34*s,.223,1.4,.124,.058,1.095);
              box(0x364852,.34*s,.506,.933,.124,.59,.121);
            }
            box(0x364552,0,1.79,.866,.94,.078,.098);
            box(0x52626a,0,.55,.937,.943,.102,.098);
          });
          for(const s of [-1,1])for(const j of [-1,1])wheel(s*.542,.249,j*.598,.249,.162);
          coat('rubber',()=>{
            pad(0x332f34,0,.932,-.13,.525,.146,.45);
            pad(0x343a3e,0,1.158,-.341,.512,.481,.118,0,0,-.139);
          });
          wire(0x424851,.029,[[0,.824,.374],[0,1.183,.233]]);
          cyl(0x283735,0,1.185,.222,.156,.032,0,0,-.447);
          grille(0,.67,-.942,.773,.308,6);
          crate(0,.256,1.446,.938,.742,.908,0xa56135,true);
          coat('matte',()=>{
            pad(0xb88453,0,.611,1.448,.837,.658,.821);
            pad(0xd8aa72,0,1.294,1.45,.834,.592,.827);
            box(0xb48a59,0,1.294,1.45,.113,.595,.837);
            box(0xf5e4c2,.19,1.36,1.873,.202,.117,.015);
          });
        });
        g.lift=lift;g.add(lift);
        return g;
      }
      case 'paint_spill':{
        const cart=makeModel('荧光油漆车',(box,cyl,sph,form,coat)=>{
          const {wheel,pad,lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
          pad(0x697986,0,.337,0,1.351,.158,.877);
          for(const s of [-1,1])for(const v of [-1,1])wheel(s*.566,.143,v*.289,.143,.082);
          for(let i=-1;i<=1;i++){
            const c=[0xcd568d,0x5cb785,0xe2ad55][i+1],x=i*.412;
            lathe(0x928f84,x,.412,0,[[0,.163],[.428,.195],[.464,.204]]);
            coat('plastic',()=>cyl(c,x,.658,0,.196,.267));
            cyl(c,x,.883,0,.181,.012);
            wire(0x4a5053,.012,[[x-.19,.738,0],[x,.644,.186],[x+.19,.738,0]]);
            box(0xf4e9ca,x,.681,.189,.124,.076,.018);
          }
        });
        const pool=makeModel('荧光油漆池',(box,cyl,sph,form,coat)=>{
          const {spill}=EncounterCraft(box,cyl,sph,form,coat);
          coat('gloss',()=>spill(0x419c87,1.433,4));
          for(let i=0;i<12;i++){
            const a=i*2.4;
            sph(i%2?0xedb344:0xc43979,.89*Math.sin(a),.021,.768*Math.cos(a),.14+.17*Math.sin(i)**2,.014,.177);
          }
        });
        pool.visible=false;
        g.cart=cart;g.pool=pool;g.add(cart,pool);
        return g;
      }
      case 'blindbox_qc':{
        const crate=makeModel('易碎盲盒大木箱',(box,cyl,sph,form,coat)=>{
          const {crate,pad}=EncounterCraft(box,cyl,sph,form,coat);
          crate(0,0,0,1.36,1.36,1.36,0x9a6036,true);
          coat('wood',()=>{
            pad(0x68452e,0,.681,0,1.307,1.318,1.307);
            for(let i=-2;i<=2;i++)box(0xb87a47,i*.261,1.348,0,.251,.041,1.311);
            for(const s of [-1,1]){
              box(0xb88252,0,.683,s*.686,1.623,.123,.04,0,.782*s);
              box(0xb88252,s*.68,.683,0,.038,.121,1.629,0,0,s*.787);
            }
          });
          pad(0x983332,0,.683,.713,.73,.261,.036);
        });
        EncounterPrint(crate,.706,.234,0,.684,.738,'#932f26','#ffe6bd','易碎   轻放');
        g.crate=crate;g.add(crate);
        return g;
      }
      case 'fish_escape':{
        const crates=makeModel('海鲜鱼筐堆',(box,cyl,sph,form,coat)=>{
          const {crate,pad}=EncounterCraft(box,cyl,sph,form,coat);
          for(const s of [-1,1]){
            crate(s*.598,0,0,.85,.566,.753,s<0?0x2b7c92:0x32768b);
            pad(0x9cbfc7,s*.598,.297,0,.739,.457,.669);
            for(let i=0;i<4;i++){
              const x=s*.598+(i-1.5)*.172;
              form(FORM3.loft('z',[[-.313,.067,.029],[-.214,.024,.021],[.055,.086,.069],[.239,.051,.039],[.286,.014,.021]],8),i%2?0x66929a:0xa3bdb4,x,.552,0,i*.092);
              sph(0x203746,x,.615,.177,.017,.012,.017);
            }
          }
        });
        g.crates=crates;g.add(crates);
        return g;
      }
      case 'crab_auction':{
        const stage=makeModel('海鲜拍卖台',(box,cyl,sph,form,coat)=>{
          const {pad,trestle,controls}=EncounterCraft(box,cyl,sph,form,coat);
          trestle(0,.814,0,1.8,1.082);
          pad(0x346677,0,.826,0,1.768,.178,1.089);
          pad(0xbfc9c5,0,.938,0,1.643,.084,.974);
          controls(0,.772,.548,.436,.203);
        });
        const crab=makeModel('巨型帝王蟹',(box,cyl,sph,form,coat)=>{
          const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          coat('gloss',()=>{
            sph(0xa33824,0,.142,0,.341,.142,.241);
            sph(0xcd5833,0,.188,0,.321,.147,.241);
            for(const s of [-1,1]){
              sph(0x282a29,.136*s,.225,.219,.032,.041,.028);
              for(let i=0;i<3;i++){
                const z=-.19+i*.123;
                wire(0xb7432a,[.052,.049,.033,.012],[[.207*s,.144,z],[.413*s,.222,z*1.3],[s*(.461+i*.08),.19,z*1.562],[s*(.537+i*.077),.014,z*1.88]],'gloss',false);
              }
              wire(0xc9512c,.052,[[.183*s,.11,.131],[.372*s,.162,.264],[.452*s,.331,.326]],'gloss',false);
              sph(0xe06d3b,.482*s,.364,.33,.107,.106,.078);
              for(const j of [-1,1])wire(0x973525,[.056,.033,.008],[[.485*s+j*.071,.4,.356],[.469*s+j*.076,.485,.351],[.442*s+j*.036,.542,.364]],'gloss');
            }
          });
        });
        crab.position.y=.979;
        g.crab=crab;g.add(stage,crab);
        return g;
      }
      case 'seagull_raid':{
        const table=makeModel('海滨小吃桌',(box,cyl,sph,form,coat)=>{
          cyl(0x39575a,0,.027,0,.321,.054);
          cyl(0x48686b,0,.42,0,.078,.84);
          cyl(0x3d5450,0,.81,0,.49,.048);
          coat('wood',()=>cyl(0xb47141,0,.86,0,.68,.08));
          coat('ceramic',()=>form(FORM3.loft('y',[[0,.118,.118],[.021,.192,.192],
            [.039,.204,.204],[.043,.192,.192],[.023,.143,.143]],16),0xffecd3,-.156,.903,.051));
          for(let i=0;i<9;i++){
            const a=i*2.4;
            box(i%2?0xffc843:0xdc9034,-.156+.08*Math.cos(a),.953+i*.007,.051+.076*Math.sin(a),.027,.028,.172,a,.08,.14);
          }
          coat('plastic',()=>form(FORM3.loft('y',[[0,.061,.061],[.211,.082,.082],[.221,.081,.081]],12),
            0xcf4831,.23,.904,-.144));
          cyl(0xf8eed6,.23,1.134,-.144,.089,.021);
          cyl(0xf9cd56,.245,1.195,-.144,.008,.143,0,-.175);
        });
        g.gulls=[];
        for(let i=0;i<5;i++){
          const gull=makeArticulatedBird('gull');
          const a=i/5*TAU2;
          gull.position.set(Math.cos(a)*1.8,2.6+(i%2)*.4,Math.sin(a)*1.8);
          g.gulls.push(gull);g.add(gull);
        }
        g.add(table);
        return g;
      }
      case 'dried_fish':{
        const rack=makeModel('晒咸鱼竹架',(box,cyl,sph,form,coat)=>{
          const {wire,pad}=EncounterCraft(box,cyl,sph,form,coat);
          coat('wood',()=>{
            for(const s of [-1,1]){
              cyl(0x9c6736,s*1.4,1,0,.056,2);
              pad(0x75462b,s*1.4,.054,0,.175,.108,.61);
              for(const y of [.236,.832,1.421,1.913])cyl(0xd7a961,s*1.4,y,0,.068,.051);
              wire(0xb6874a,.033,[[s*1.39,.472,0],[s*1.4,.061,.291]],'wood',false);
            }
            box(0x88552f,0,1.901,0,2.85,.076,.065);
          });
          for(let j=-2;j<=2;j++){
            const x=j*.508,z=.019*j;
            wire(0x745132,.007,[[x,1.922,0],[x,1.714,z]],'cloth',false);
            form(FORM3.loft('y',[[0,.043,.029],[.134,.087,.067],[.316,.066,.036],[.42,.022,.021],[.525,.087,.017]],10),j%2?0xb9aa8b:0x819895,x,1.201,z,0,.018*j);
            sph(0x2e3939,x+.032,1.297,z+.062,.013,.019,.012);
            for(let k=0;k<4;k++)box(0xd1cbb4,x,1.34+k*.044,z+.066-.004*k,.127,.011,.009,0,.351);
          }
        });
        g.rack=rack;g.add(rack);
        return g;
      }
      case 'sandcastle_contest':{
        const castle=makeModel('冠军大沙堡',(box,cyl,sph,form,coat)=>{
          const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
          const sand=0xd0a465,rim=0xedca8c;
          coat('rough',()=>{
            pad(0xc49957,0,.083,0,2.113,.183,1.954);
            for(const s of [-1,1]){
              pad(sand,s*.612,.467,0,.712,.882,1.651);
              pad(sand,s*.881,.502,0,.129,.796,1.898);
              for(const j of [-1,1]){
                const x=s*.851,z=j*.748;
                lathe(sand,x,0,z,[[0,.353],[.251,.342],[1.25,.259],[1.331,.33],[1.488,.32]],14);
                for(let k=0;k<7;k++)pad(rim,x+.256*Math.sin(k*.898),1.544,z+.256*Math.cos(k*.898),.123,.19,.127);
              }
            }
            pad(sand,0,.821,0,.584,.238,1.68);
            lathe(0xe0b578,0,.721,0,[[0,.481],[.096,.418],[.896,.36],[.938,.438],[1.009,.448],[1.294,.046]],16);
            for(let j=-2;j<=2;j++)pad(rim,j*.223,.977,.763,.136,.196,.158);
          });
          cyl(0x643d22,0,2.105,0,.019,.406);
          coat('cloth',()=>form(FORM3.loft('x',[[0,.14,.016],[.246,.111,.012,0,.069],[.53,.008,.009,.048,-.028]],6),0xd05037,.007,2.183,0));
        });
        g.castle=castle;g.add(castle);
        return g;
      }
      case 'shrimp_paste':{
        const jars=makeModel('百年虾酱坛',(box,cyl,sph,form,coat)=>{
          const {lathe,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
          for(let i=-1;i<=1;i++){
            const x=i*.849;
            coat('ceramic',()=>lathe(i?0x80472e:0x624231,x,0,0,[[0,.211],[.055,.246],[.366,.342],[.64,.303],[.79,.204],[.853,.231]],16));
            coat('cloth',()=>lathe(0xa1342b,x,.762,0,[[0,.26],[.104,.239],[.181,.161],[.212,.053]],11));
            fine('cloth',()=>cyl(0xdbb15e,x,.837,0,.251,.037));
            box(0xffd6a1,x,.439,.329,.283,.282,.022,0,.786);
            for(let j=-1;j<=1;j++)box(0x81341f,x,.432+j*.052,.346,.158,.017,.013,0,j*.078);
          }
        });
        g.jars=jars;g.add(jars);
        return g;
      }
      case 'birdwatching_masters':{
        g.birds=[];
        for(let i=0;i<3;i++){
          const lens=EncounterBirds.scope(false);
          lens.position.set((i-1)*1.15,0,-1.05);
          g.add(lens);
        }
        for(let i=0;i<3;i++){
          const egret=makeArticulatedBird('egret');
          egret.position.set((i-1)*1.15,0,1.65+(i%2)*.55);
          egret.rotation.y=P+(i-1)*.3;
          g.birds.push(egret);g.add(egret);
        }
        return g;
      }
      case 'wetland_sketch':{
        g.easels=[];
        for(let i=0;i<3;i++){
          const e=makeModel('水彩画架_'+i,(box,cyl,sph,form,coat)=>{
            const {wire,pad,fine}=EncounterCraft(box,cyl,sph,form,coat);
            for(const s of [-1,1])wire(0x936736,.029,[[.324*s,.008,.038],[s*.116,1.467,0]],'wood',false);
            wire(0x6c4a2b,.026,[[0,.008,-.283],[0,1.221,.033]],'wood',false);
            pad(0x785337,0,.751,0,.819,.076,.181);
            coat('cloth',()=>pad(0xe7d7b3,0,1.078,.051,.72,.582,.035));
            fine('matte',()=>{
              box([0x9cc4cd,0xe6b169,0xe4a895][i],0,1.081,.074,.641,.496,.013);
              sph(0xffe6a2,i===1?-.114:.112,1.181,.091,.08,.077,.011);
              for(let k=-3;k<=3;k++)sph(i%2?0x7f8767:0x69998e,k*.076,.992,.09,.085,.051+Math.abs(Math.sin(k+i))*.085,.012);
              box(0x577d7b,0,.93,.107,.633,.181,.01);
              for(let j=-1;j<=1;j++)box(0xe9d0a5,j*.059,.936+.026*j,.123,.136,.009,.009);
            });
          });
          e.position.set((i-1)*1.35,0,0);
          g.easels.push(e);g.add(e);
        }
        return g;
      }
      case 'camping_mattress':{
        const tent=makeModel('亮黄露营帐篷',(box,cyl,sph,form,coat)=>{
          const {wire,pad}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>{
            form(FORM3.loft('y',[[0,1.022,.89],[.266,1.016,.884],[.812,.714,.763],[1.174,.33,.552],[1.242,.132,.307]],12,.411),0xd6a534,0,0,-.9);
            pad(0x655837,0,.066,-.9,2.087,.132,1.814);
            form(FORM3.loft('y',[[.024,.48,.023],[.41,.407,.033],[.799,.274,.026],[.91,.122,.027]],9,.55),0x3e5144,0,0,-.032);
          });
          for(const s of [-1,1]){
            wire(0x624727,.024,[[s*1.012,.032,-.04],[s*.946,.381,-.151],[s*.673,.823,-.282],[s*.216,1.24,-.612],[0,1.263,-.918]],'metal',false);
            wire(0xf1d277,.019,[[s*.47,.066,-.01],[s*.409,.393,-.003],[s*.27,.776,-.016],[s*.119,.915,-.01],[0,.94,-.01]],'cloth');
          }
        });
        const mat=makeModel('充气大床垫',(box,cyl,sph,form,coat)=>{
          const {pad}=EncounterCraft(box,cyl,sph,form,coat);
          coat('rubber',()=>{
            pad(0x407687,0,.117,1.154,1.799,.234,1.094);
            for(let j=-3;j<=3;j++)pad(j%2?0x589caf:0x4d8fa7,0,.258,1.15+j*.151,1.762,.174,.161);
            pad(0x8fc1bc,-.676,.362,1.151,.354,.126,.863);
          });
          cyl(0x35464e,.893,.189,1.163,.055,.052,0,P/2);
        });
        g.tent=tent;g.mat=mat;g.add(tent,mat);
        return g;
      }
      case 'cliff_meditation':{
        const bowl=makeModel('疗愈铜颂钵',(box,cyl,sph,form,coat)=>{
          const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>lathe(0x963e3a,0,0,0,[[0,.216],[.059,.238],[.096,.209]]));
          coat('metal',()=>lathe(0xc6913e,0,.082,0,[[0,.17],[.036,.242],[.139,.326],[.29,.35],[.306,.333]],18));
          cyl(0x7b522a,0,.392,0,.306,.009);
          wire(0x653c22,.03,[[.43,.033,.19],[.329,.402,.082]],'wood',false);
          sph(0xbb854a,.336,.41,.082,.057,.068,.057);
        });
        g.add(bowl);
        return g;
      }
      case 'wig_escape':{
        const table=makeModel('海风红酒小桌',(box,cyl,sph,form,coat)=>{
          const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
          lathe(0x45545a,0,0,0,[[0,.294],[.057,.289],[.115,.081],[.702,.042],[.844,.148]]);
          coat('wood',()=>lathe(0x996142,0,.821,0,[[0,.341],[.028,.38],[.072,.376]],16));
          coat('glass',()=>lathe(0x93474d,-.189,.89,.096,[[0,.061],[.013,.059],[.022,.012],[.114,.012],[.138,.067],[.221,.057]]));
          lathe(0xbaa78a,0,.895,-.018,[[0,.129],[.036,.115],[.091,.04],[.247,.029],[.268,.116]]);
        });
        const wig=makeModel('金色大波浪假发',(box,cyl,sph,form,coat)=>{
          const {wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('fur',()=>{
            sph(0xc7863e,0,0,0,.212,.151,.231);
            for(let i=0;i<15;i++){
              const a=.662+5*i/14,x=Math.sin(a),z=Math.cos(a);
              wire([0xcf913b,0xedba64,0xd3a147][i%3],[.053,.078,.071,.056,.024],
                [[x*.093,.116,z*.089],[x*.181,.066,z*.182],[x*.224,-.033,z*.219],[x*.178,-.121,z*.166],[x*.232,-.198,z*.224]],'fur');
            }
          });
        });
        wig.position.set(0,1.26,0);
        g.wig=wig;g.add(table,wig);
        return g;
      }
      case 'tidal_selfie':{
        const sign=makeModel('涨潮警告牌',(box,cyl,sph,form,coat)=>{
          const {pad,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          lathe(0x5a5040,0,0,0,[[0,.115],[.108,.096],[.156,.049],[1.277,.041]]);
          pad(0x674b39,0,1.252,0,.791,.586,.078);
          pad(0xd1953a,0,1.252,.037,.732,.534,.022);
        });
        const wave=makeModel('四米望潮大浪',(box,cyl,sph,form,coat)=>{
          const {wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('water',()=>{
            form(FORM3.loft('y',[[0,2.791,.794],[.743,2.782,.507,.015,.223],[1.887,2.638,.302,-.023,.404],
              [2.619,2.538,.466,-.083,.185],[3.188,2.423,.51,-.181,-.207],[3.298,2.184,.251,-.145,-.53]],20,.591),0x4b9caa,0,0,0);
            for(let j=-7;j<=7;j++){
              const x=j*.334;
              sph(j%3?0xcae0d3:0x98cbd0,x,3.144+.162*Math.cos(j*1.44),.546,.374,.269,.358);
              sph(0xc5e5df,x+.094,3.444+.132*Math.sin(j*2.43),.762,.091,.096,.086);
            }
          });
        });
        wave.visible=false;
        EncounterPrint(sign,.692,.482,0,1.252,.062,'#d59638','#3b2d27',['潮湾海事','涨潮危险','请勿靠近']);
        g.sign=sign;g.wave=wave;g.add(sign,wave);
        return g;
      }
      case 'rc_regatta':{
        g.boats=[];
        for(let i=0;i<3;i++){
          const boat=makeModel('遥控帆船_'+i,(box,cyl,sph,form,coat)=>{
            const {wire}=EncounterCraft(box,cyl,sph,form,coat);
            const c=[0xc54137,0x447aa6,0xeaae4a][i];
            form(FORM3.loft('z',[[-.474,.059,.068],[-.286,.154,.086],[.096,.178,.089],[.322,.089,.078,0,.027],[.476,.009,.048,0,.076]],9,.499),c,0,.084,0);
            cyl(0x405160,0,.608,0,.016,1.046);
            for(const s of [-1,1]){
              const y=s<0?.993:.742;
              coat('cloth',()=>form(FORM3.loft('y',[[.293,.011,.172,0,.181*s],[y*.616,.017,.104,.027,.118*s],[y,.008,.005,0,.012*s]],7,.438),s<0?0xffedc6:c,0,0,0));
              wire(0x625246,.008,[[0,y,0],[0,.192,-.389*s]]);
            }
          });
          boat.position.set((i-1)*1.1,0,1.25);
          g.boats.push(boat);g.add(boat);
        }
        return g;
      }
      case 'kindergarten_walk':{
        const flag=makeModel('春游引导小黄旗',(box,cyl,sph,form,coat)=>{
          const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          lathe(0x734f2e,-1.2,0,0,[[0,.117],[.091,.114],[.121,.026],[1.769,.024]]);
          sph(0xefaf43,-1.2,1.764,0,.051,.049,.049);
          coat('cloth',()=>form(FORM3.loft('x',[[0,.178,.014],[.234,.166,.014,.024,.056],[.579,.14,.013,-.027,.021]],8,.311),0xf3ba42,-1.2,1.535,0));
          for(let i=0;i<4;i++)sph(0xfff4ce,-.919+.049*Math.sin(i*P/2),1.553+.046*Math.cos(i*P/2),.092,.027,.026,.009);
        });
        g.flag=flag;g.add(flag);
        return g;
      }
      case 'windchime_alley':{
        const arch=makeModel('百串风铃廊',(box,cyl,sph,form,coat)=>{
          const {pad,wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          coat('wood',()=>{
            for(const s of [-1,1]){
              lathe(0x85462e,s*1.502,0,0,[[0,.117],[.158,.119],[.227,.078],[2.406,.078]]);
              pad(0xa36440,s*1.502,2.16,0,.294,.095,.169);
              wire(0x6a3924,.041,[[s*1.5,1.893,0],[s*1.197,2.34,0]],'wood',false);
            }
            pad(0x724d35,0,2.354,0,3.204,.124,.178);
            pad(0x37575a,0,2.427,0,3.241,.064,.311);
          });
        });
        g.chimes=[];
        for(let i=0;i<7;i++){
          const c=makeModel('玻璃风铃_'+i,(box,cyl,sph,form,coat)=>{
            const {wire,lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
            wire(0x5b4237,.008,[[0,.026,0],[0,-.566,0]],'cloth',false);
            coat('glass',()=>lathe([0xd6748c,0x4d9298,0xdaab62,0x799868][i%4],0,-.357,0,[[-.097,.12],[-.051,.118],[.054,.098],[.111,.052],[.132,.022]]));
            cyl(0xdfbeb0,0,-.417,0,.121,.012);
            sph(0x936138,0,-.481,0,.038,.037,.038);
            coat('cloth',()=>pad(0xf3dfb9,0,-.649,0,.083,.233,.014));
            for(let j=-1;j<=1;j++)box(0xa05438,0,-.644+j*.051,.012,.036,.025,.006,0,.32);
          });
          c.position.set((i-3)*.42,2.28,0);
          g.chimes.push(c);g.add(c);
        }
        g.add(arch);
        return g;
      }
      case 'symphony_tuba':{
        const tuba=makeModel('金色大号',(box,cyl,sph,form,coat)=>{
          const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          coat('metal',()=>{
            lathe(0xd7a44d,.179,.032,.066,[[.439,.086],[.846,.114],[1.148,.178],[1.269,.28],[1.372,.49],[1.418,.525]],19,0,0,.139);
            cyl(0x7e4c25,.179,1.442,.264,.456,.024,0,0,.139);
          });
          wire(0xd6a247,.075,[[.181,.617,.146],[.181,.243,.077],[.063,.115,.031],[-.177,.11,0],[-.341,.262,0],[-.341,.778,0],[-.264,.871,0],[-.153,.833,0],[-.12,.4,.02],[-.003,.384,.008],[-.014,.965,-.064]],'metal',false);
          for(let i=-1;i<=1;i++){
            const x=-.059+i*.072;
            cyl(0xb77f39,x,.654,.163,.028,.463);
            cyl(0xefe1bb,x,.899,.163,.032,.037);
          }
        });
        g.add(tuba);
        return g;
      }
      case 'robot_launch':{
        const stage=makeModel('科技发布会红毯',(box,cyl,sph,form,coat)=>{
          const {pad,grille}=EncounterCraft(box,cyl,sph,form,coat);
          coat('metal',()=>pad(0x283545,0,.12,0,3.2,.24,2));
          coat('cloth',()=>pad(0x43778a,0,.26,0,2.8,.04,1.612));
          for(const s of [-1,1]){
            box(0x6ccad4,0,.167,s*.999,2.894,.028,.015);
            grille(s*1.267,.082,1.004,.339,.089,3);
          }
          cyl(0x244557,0,.283,0,.561,.013);
        });
        const bot=makeModel('防摔人形机器人',(box,cyl,sph,form,coat)=>{
          const {pad,controls,wire}=EncounterCraft(box,cyl,sph,form,coat);
          const c=0xc6d2ce,d=0x263848;
          coat('metal',()=>{
            form(FORM3.loft('y',[[.601,.116,.088],[.832,.177,.139],[1.04,.249,.154],[1.164,.222,.122],[1.195,.104,.087]],12,.498),c,0,0,0);
            cyl(d,0,1.234,0,.083,.127);
            pad(c,0,1.381,0,.398,.321,.338);
            pad(d,0,1.383,.156,.347,.188,.106);
            pad(d,0,.619,0,.387,.133,.217);
            for(const s of [-1,1]){
              const x=s*.128;
              pad(0x75d0d6,s*.078,1.39,.212,.092,.047,.011);
              sph(d,.248*s,1.069,0,.084,.091,.085);
              pad(c,.291*s,.922,0,.126,.256,.138,0,.19*s);
              sph(d,.316*s,.781,0,.056,.064,.064);
              pad(c,.299*s,.687,.052,.097,.176,.126,0,-.126*s,-.39);
              pad(d,.286*s,.594,.111,.094,.124,.103);
              pad(c,x,.472,0,.137,.234,.169);
              cyl(d,x,.35,0,.069,.15,0,P/2);
              pad(c,x,.214,-.014,.136,.219,.161);
              pad(0x3a4653,x,.058,.038,.171,.116,.268);
            }
          });
          controls(0,.954,.15,.17,.159);
        });
        bot.position.y=.285;
        g.bot=bot;g.add(stage,bot);
        return g;
      }
      case 'art_heist_swap':{
        const frame=makeModel('金框百万名画',(box,cyl,sph,form,coat)=>{
          const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('wood',()=>{
            pad(0x74472e,0,1.15,0,1.801,1.406,.118);
            for(const s of [-1,1]){
              box(0x664733,s*.663,.473,0,.083,.94,.101);
              pad(0x513f34,s*.664,.032,0,.298,.064,.447);
            }
          });
          for(const s of [-1,1]){
            pad(0xc1934a,s*.831,1.15,.063,.116,1.349,.082);
            pad(0xd1a55f,0,1.15+s*.64,.062,1.755,.117,.083);
          }
          coat('cloth',()=>{
            pad(0xf3d9ae,0,1.15,.063,1.55,1.151,.049);
            box(0x67919e,0,1.167,.093,1.438,1.032,.011);
            sph(0xf0b45e,.369,1.416,.111,.172,.173,.009);
            for(let j=-3;j<=3;j++)sph(j%2?0x477678:0x3c6473,j*.176,1.098,.119,.173,.167+.071*Math.sin(j),.008);
            box(0x3a505e,0,.893,.134,1.438,.467,.015);
            for(let j=0;j<12;j++)box(j%2?0xb99561:0x9f8859,.378+.116*Math.cos(j*2.399),.708+j*.033,.148,.173+.117*Math.cos(j),.019,.008);
            box(0xe5deb5,-.296,1.089,.152,.023,.418,.008);
            for(let i=0;i<7;i++)box(0xe2d2a7,-.335-.012*i,1.224-.034*i,.153,.043+.028*i,.037,.006);
            box(0xb44f3a,-.316,.967,.158,.412,.063,.007);
          });
        });
        const swap=makeModel('鼠屁股后现代画',(box,cyl,sph,form,coat)=>{
          const {wire}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>{
            box(0xf1dab9,0,1.15,.173,1.538,1.135,.014);
            for(const s of [-1,1]){
              sph(0xb68179,s*.213,1.462,.189,.091,.082,.012);
              sph(0x685f58,s*.113,1.193,.194,.249,.292,.022);
              sph(0xa29583,s*.119,1.109,.217,.216,.216,.011);
            }
            wire(0xd58877,[.034,.031,.024,.016,.009],[[0,1.103,.235],[.013,.848,.216],[.238,.746,.211],[.474,.79,.206],[.525,.879,.199]],'cloth');
          });
        });
        swap.visible=false;
        g.frame=frame;g.swap=swap;g.add(frame,swap);
        return g;
      }
      case 'zero_days_sign':{
        const board=makeModel('安全生产电子牌',(box,cyl,sph,form,coat)=>{
          const {pad,controls}=EncounterCraft(box,cyl,sph,form,coat);
          coat('metal',()=>{
            for(const s of [-1,1]){
              pad(0x364654,s*1.07,.982,0,.12,1.966,.137);
              pad(0x384454,s*1.07,.062,0,.325,.124,.351);
              for(let j=0;j<3;j++)box(0xe0b356,s*1.07,.218+j*.116,0,.123,.059,.14);
            }
            pad(0x1b232d,0,1.65,0,2.504,.95,.18);
            pad(0x2e474d,0,1.088,0,1.759,.245,.074);
          });
        });
        function counter(text,color,ink){
          return makeModel(text+'天',(box)=>{
            box(color,0,1.65,.11,2.25,.7,.04);
            const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg'];
            for(let i=0;i<4;i++){
              const x=(i-1.5)*.427;
              for(const bar of segments[+text[i]]){
                const j='abcdefg'.indexOf(bar),side=[0,1,1,0,-1,-1,0][j];
                box(ink,x+.122*side,1.65+[2,1,-1,-2,-1,1,0][j]*.118,.14,side?.045:.246,side?.205:.047,.02);
              }
            }
          });
        }
        const ok=counter('3650',0x196359,0xffe485),zero=counter('0000',0xb43832,0xfff4d8);
        zero.visible=false;
        EncounterPrint(board,1.717,.213,0,1.088,.041,'#1d3d47','#e2e6cc','连续安全生产天数');
        g.ok=ok;g.zero=zero;g.add(board,ok,zero);
        return g;
      }
      case 'geiger_panic':{
        const counter=makeModel('便携盖革计数器箱',(box,cyl,sph,form,coat)=>{
          const {pad,wire,controls,grille}=EncounterCraft(box,cyl,sph,form,coat);
          pad(0x263946,0,.207,0,.445,.413,.514);
          pad(0xe9b447,0,.45,0,.452,.088,.513);
          wire(0x364552,.021,[[-.163,.46,-.202],[-.147,.639,-.183],[.147,.639,-.183],[.164,.465,-.203]],'rubber',false);
          controls(0,.277,.258,.376,.24);
          grille(0,.089,.256,.327,.06,3);
        });
        const helmet=makeModel('防化头盔',(box,cyl,sph,form,coat)=>{
          const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
          coat('plastic',()=>lathe(0xe3ad3c,0,0,0,[[0,.221],[.045,.228],[.079,.186],[.179,.143],[.217,.076]],16));
          pad(0x364850,0,.084,.182,.238,.068,.042);
          pad(0xc7e2de,0,.084,.207,.142,.037,.011);
        });
        helmet.position.set(0,.496,.033);
        g.helmet=helmet;g.add(counter,helmet);
        return g;
      }
      case 'delay_lunchbox':{
        const cart=makeModel('航空延误盒饭车',(box,cyl,sph,form,coat)=>{
          const {cart,pad,grille}=EncounterCraft(box,cyl,sph,form,coat);
          cart(0,0,1.499,1.001,.842,0x91a5ac,0xc6d6d7);
          for(let i=-1;i<=1;i++){
            const x=i*.428;
            pad(0x343e48,x,1.077,0,.386,.123,.563);
            pad(0xe4d0a2,x,1.149,0,.391,.037,.577);
            box(0xbd6547,x,1.099,0,.104,.154,.584);
            box(0xe3dfd0,x+.091,1.178,.012,.075,.016,.153);
            pad(0x43525a,x,.576,.409,.387,.53,.038);
            for(let j=0;j<3;j++){
              pad(0x9bacae,x,.415+j*.17,.434,.366,.152,.029);
              box(0x39434b,x,.446+j*.17,.453,.177,.027,.011);
            }
          }
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'vip_honor_guard':{
        const carpet=makeModel('游轮VIP红毯',(box,cyl,sph,form,coat)=>{
          const {pad,wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
          coat('cloth',()=>{
            pad(0x8f2838,0,.021,0,1.61,.042,4.189);
            for(const s of [-1,1]){
              box(0xe7ac5b,s*.683,.044,0,.039,.009,4.096);
              for(let j=-5;j<=5;j++)box(0xe7ac5b,s*.601,.044,j*.355,.083,.011,.083,0,0,0);
            }
          });
          for(const s of [-1,1]){
            const x=s*.768;
            for(let j=-1;j<=1;j++){
              const z=j*1.911;
              lathe(0xc0934a,x,.032,z,[[0,.14],[.061,.106],[.113,.034],[.688,.031],[.752,.057]]);
              sph(0xd8ae63,x,.808,z,.063,.068,.063);
              if(j<1)wire(0xb53743,.023,[[x,.737,z],[x,.511,z+.49],[x,.458,z+.951],[x,.51,z+1.433],[x,.737,z+1.911]],'cloth',false);
            }
          }
        });
        g.add(carpet);
        return g;
      }
    }
    return g;
  }

  function duck(i){
    const c=i%2?0xedbf42:0xe77f9d;
    const rubber=eventModel('弹跳橡皮鸭'+i%2,(box,cyl,sph,form,coat)=>coat('rubber',()=>{
      sph(c,0,-.029,0,.134,.111,.174);
      sph(c,0,.092,.099,.093,.096,.104);
      sph(0xe9812c,0,.071,.192,.059,.025,.058);
      for(const s of [-1,1]){
        sph(0x2a3834,s*.058,.111,.165,.013,.016,.012);
        sph(c,s*.118,-.014,-.005,.033,.047,.079);
      }
    }));
    rubber.rotation.y=i*2.4;
    return rubber;
  }
  return {buildEventMesh,duck};
})();
