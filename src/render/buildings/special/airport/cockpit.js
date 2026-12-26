function flightDeckModel({keys,spots,available,advance,wall:record}){
  const base=-TIDE_T1.drop;
  const {Kit,branch,PI}=TIDE_KIT;
  function papers(root,tasks){
    const sheets=spots.map(({x,z,key,gate})=>{
      const sheet=branch(root,'散页 / '+keys[key],x,TIDE_T1.deck(z)+.045,z,.19*(key-1));
      const k=new Kit(sheet,0);
      k.at(0,.078,0,0,()=>{
        k.box(0,0,0,.394,.019,.509,0xf7edd0,'matte');
        k.box(-.158,.012,0,.041,.007,.51,0xfdb335,'emit');
        k.box(.031,.013,-.144,.251,.008,.074,0x156669,'gloss');
        for(let j=0;j<4;j++)k.box(.01,.012,-.042+j*.049,.199+.032*(j%2),.007,.013,0x51646a);
        k.box(.101,.017,.17,.073,.01,.056,0xca513e);
        k.box(-.018,.027,-.247,.111,.022,.042,0xfdd04f,'emit');
      },.34,-.075);k.finish();
      const glint=branch(sheet,'折角',.104,.216,-.128),star=new Kit(glint,0);
      for(const s of [0,PI/2])star.box(0,0,0,.097,.016,.016,0xffd458,'emit',0,0,s);
      star.finish();
      return {sheet,glint,gate,key};
    });
    tasks.push((time,s)=>{
      for(const {sheet,glint,gate,key} of sheets){
        sheet.visible=!s.pages.includes(key)&&(!gate||available(gate));
        if(sheet.visible)glint.scale.setScalar(.72+.48*Math.sin(time*3+key));
      }
    });
  }
  function build(root,p,g,tasks){
    const cabin=branch(root,g.flight+' / 驾驶舱',g.axis,base,0);
    const k=new Kit(cabin,0),ink=0x213641,grey=0x8da3ac,ivory=0xe6e6e0,teal=0x19787e;
    function block(x,z,w,depth,h,owner=null){
      record(p,p.x0+g.axis+x,base+h/2,p.y0+z,w,h,depth,0,owner);
    }
    // The doorway is the only aperture between the two rooms.
    const door=branch(cabin,'驾驶舱门',0,0,59.04);
    const slide=new Kit(door,0),stop={outer:true,broken:false};
    slide.box(0,1,0,1.02,2,.066,grey,'metal');
    slide.box(0,1,.044,.934,1.91,.023,0x6c828a,'metal');
    slide.box(.325,1.014,.08,.151,.048,.072,ivory,'metal');
    slide.sign(0,1.475,.067,.645,.214,'驾驶舱','FLIGHT DECK',0,'#304958','#f4faf7',null);
    slide.finish();block(0,59.04,1.02,.085,2,stop);
    // 下缘留在 1.998，与平顶搭接，避免驾驶舱关门时顶端漏光。
    k.box(0,2.113,58.98,2,.23,.112,grey);
    k.box(0,-.054,57.53,2.63,.113,2.98,0x344956,'cloth');
    k.box(0,.009,57.88,.899,.013,2.237,0x52636c,'cloth');
    k.box(0,.408,56.465,2.39,.814,.86,ink);
    k.box(0,.828,56.614,2.32,.065,.837,grey,'metal');
    block(0,56.454,2.9,1.09,1.24);
    for(const s of [-1,1]){
      k.box(s*1.033,1.077,58.98,1.053,2.154,.108,grey);
      block(s*1.026,58.98,1.04,.119,2.2);
      block(s*1.31,57.954,.112,2.014,2);
      k.box(s*1.297,.402,57.88,.161,.81,2.11,ivory);
      k.box(s*.485,.022,57.866,.024,.013,2.03,0xf3c876,'emit');
      k.beam([0,1.08,55.905],[0,1.847,56.84],.042,grey);
      k.beam([s*.782,1.15,56.23],[s*.917,1.643,57.066],.034,grey);
      k.box(s*.841,.245,57.874,.51,.49,.484,ink,'metal');
      k.box(s*.841,.532,57.826,.639,.154,.592,0x23475b,'cloth');
      k.box(s*.841,.917,58.112,.628,.854,.146,0x23475b,'cloth',0,.094);
      k.box(s*.841,1.298,58.134,.479,.237,.158,ivory,'cloth');
      block(s*.841,57.896,.614,.689,1.41);
      for(const a of [-1,1])k.box(s*.841+a*.319,.746,57.879,.063,.09,.449,ink);
      // Twin screens sit behind the four coded, coloured keys.
      k.at(s*.588,.938,56.672,0,()=>{
        k.box(0,0,0,1.02,.39,.12,ink);
        for(const i of [-1,1]){
          const x=.241*i;
          k.box(x,0,.07,.41,.29,.025,0x0c2634,'gloss');
          k.box(x,.067,.086,.37,.104,.01,0x58b5c6,'emit');
          k.box(x,-.036,.086,.37,.088,.01,teal,'emit');
          k.box(x,0,.098,.14,.017,.013,0xffdc57,'emit');
        }
      },-.27);
    }
    for(let j=0;j<keys.length;j++){
      const x=(j-1.5)*.289;
      k.box(x,.885,56.973,.257,.082,.143,[0x4cbfba,0xffb452,0xf07c5e,0x97b0ee][j],'emit');
      k.box(x,.932,56.963,.217,.014,.152,ink);
      k.sign(x,.823,57.045,.23,.114,keys[j],'',0,'#1f313a','#fff4c5',null);
    }
    k.finish();
    tasks.push((time,s,dt)=>{
      const amount=advance(g.id,dt);
      door.position.x=-1.04*amount;stop.broken=amount>.89;
    });
  }
  return {papers,build};
}
