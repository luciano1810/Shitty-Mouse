function yardCrane(kit){
  const {amber, asset, at, batch, beam, box, branch, cab, cement, cyl, grade, half, ink, lamp, movable,
    plan, put, rust, sign, silver, solid, state, steel, yellow}=kit;
  let slewing,trolley;
  function towerCrane(){
    const [x,z]=plan.local(plan.tower.x,plan.tower.z);
    at(x,grade,z,0,()=>{
      state.mast=asset('towerCrane',o=>{
        solid(0,0,2.97,2.97,0,.6);
        solid(0,0,1.65,1.65,.6,23.28);
        box(0,.3,0,3,.6,3,cement);
        for(const s of [-1,1])for(const v of [-1,1]){
          box(s*.755,.664,v*.755,.421,.156,.421,ink);
          box(s*.755,12.1,v*.755,.144,23.05,.144,yellow);
        }
        for(let k=0;k<14;k++){
          const y=.72+k*1.63;
          for(let side=0;side<4;side++)at(0,y,0,side*half,()=>{
            box(0,0,.741,1.6,.085,.089,amber);
            const x=k%2?.746:-.746;
            beam([x,0,.76],[-x,1.62,.76],.08,yellow);
          });
          if(k%4===2)box(0,y,0,1.881,.111,1.867,steel);
        }
        for(const k of [-1,1])box(k*.272,11.87,-.435,.043,22.16,.041,silver);
        for(let i=0;i<70;i++)box(0,1.146+i*.312,-.435,.57,.045,.042,silver);
        cyl(0,23.573,0,1.373,.499,ink,0,0,16);
        slewing=movable(o,0,23.88,0);
        batch(slewing,()=>{
          box(0,0,0,2.77,.38,4.693,yellow);
          box(0,.09,-4.15,1.863,.342,7.04,yellow);
          cab(-1.224,.152,1.22,1.372,1.83,1.867,yellow);
          box(0,.86,-3.233,1.51,1.195,2.174,steel);
          for(let j=0;j<5;j++)box(0,.267,-5.651-j*.433,2.03,1.738,.397,cement);
          // 三角截面桁架，起重臂拉杆与平衡臂共用塔帽。
          for(const s of [-1,1]){
            beam([s*.729,0,-1.52],[s*.27,4.672,0],.17,yellow);
            beam([s*.729,0,1.13],[s*.27,4.672,0],.17,yellow);
            for(const z of [-6.76,9.52,18.238])
              beam([s*.22,4.605,0],[s*.52,.421,z],.053,ink,true);
            box(s*.594,.19,11,.131,.194,20.737,yellow);
            box(s*.82,.628,-4.42,.047,.052,6.13,yellow);
            for(let k=1;k<=7;k++)box(s*.82,.433,-k,.057,.643,.055,amber);
          }
          box(0,1.323,11,.107,.127,20.737,yellow);
          for(let k=0;k<16;k++){
            const a=.63+k*1.294,b=a+1.294;
            box(0,.191,a,1.179,.095,.093,amber);
            for(const s of [-1,1]){
              beam([s*.578,.213,a],[0,1.323,(a+b)/2],.083,yellow);
              beam([0,1.323,(a+b)/2],[s*.578,.213,b],.083,yellow);
            }
          }
          box(0,.724,21.28,1.199,1.257,.152,amber);
          for(const p of [[0,4.835,0],[0,1.418,21.28],[0,1.235,-7.54]])lamp(...p,.159,.22,.156,0xff4a28);
          for(const x of [-.977,.977])lamp(x,-.242,.945,.63,.13,.47,0xffefb6);
        });
        sign(slewing,0,.267,-7.593,1.938,1.04,'南港','NG  •  02','#16485c');
        trolley=branch(slewing,0,0,10.47);
        batch(trolley,()=>{
          box(0,-.051,0,1.58,.299,1.24,ink);
          for(const s of [-1,1]){
            cyl(s*.45,-4.221,0,.271,.187,amber,half);
            box(s*.435,-2.257,0,.039,4.092,.041,ink);
            beam([s*.273,-4.47,0],[s*1.31,-5.97,0],.051,ink,true);
          }
          box(0,-4.451,0,.663,.317,.341,yellow);
          put(RIG.torusG(.154,.045,5,10),ink,0,-4.696,0);
          for(let k=0;k<9;k++)
            cyl(0,-6.04-Math.floor(k/5)*.19,(k%5-2)*.216,.106,4.26,k%3?rust:0x793929,0,half,8);
          for(const s of [-1,1])box(s*1.31,-6.146,0,.092,.474,1.103,ink);
        });
      });
    });
  }
  return {towerCrane,get slewing(){return slewing;},get trolley(){return trolley;}};
}
