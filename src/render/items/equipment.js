// 家电、玩具和容器的可动部件。
const EquipmentModel = (() => {
  'use strict';
  const {TAU3, V3, addPart, boxG, coneG, cylG, makeModel, matBody, matCloth, matGloss, matMetal,
    meshOf, num, sphG, torusG}=RIG;
  function createItem(it,split=false){
    const item = it || {};
    const id = item.id || 'box';
    const root = new THREE.Group();
    const parts=[],metal=[],glass=[],soft=[],solids=[];
    let spin=null,pendulum=null,glow=null,shadow=.3;
    const moving=[];
    function rotor(list,material,x,y,z){
      if(split){
        const origin=new THREE.Matrix4().makeTranslation(x,y,z);
        for(const p of list){p.m.premultiply(origin);moving.push(p);}
        return null;
      }
      const m=meshOf(list,material());
      m.position.set(x,y,z);
      root.add(m);
      return m;
    }
    const box=(set,c,w,h,d,x,y,z,rx=0,ry=0,rz=0)=>addPart(set,boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const ring=(set,c,r,t,x,y,z,rx=Math.PI/2,ry=0)=>addPart(set,torusG(r,t,6,24),c,x,y,z,rx,ry,0);
    const round=(set,c,rows,n=18,shape=1,x=0,y=0,z=0,ry=0)=>
      addPart(set,FORM3.loft('y',rows,n,shape),c,x,y,z,0,ry);
    const wire=(set,c,path,r)=>addPart(set,FORM3.tube(path.map(p=>new V3(...p)),r,7),c);
    const hull=(w,d,low,high,x=0,z=0,yaw=0,disc=false)=>solids.push({x,z,w,d,low,high,yaw,disc});
    const post=(r,low,high,x=0,z=0)=>hull(2*r,2*r,low,high,x,z,0,true);
    const steel='#a5aeb2',iron='#343840',brass='#bb9052';
    switch (id){
      case 'fan': {
        shadow=.43;
        const h=1.083,r=.223;
        round(parts,'#596773',[[0,.177,.177],[.016,.184,.184],[.032,.16,.16],[.047,.052,.052]],24);
        addPart(metal,cylG(.019,.024,h-.04,12),steel,0,h/2+.02,-.038);
        addPart(parts,cylG(.029,.032,.119,12),iron,0,.678,-.038);
        addPart(parts,cylG(.074,.058,.14,18),'#5d6975',0,h,-.054,Math.PI/2);
        for(const z of [-.022,.052])ring(metal,steel,r,.005,0,h,z,0);
        for(const q of [.073,.121,.17])ring(metal,steel,q,.0019,0,h,.074-.023*q/r,0);
        for(let i=0;i<21;i++){
          const a=i*TAU3/21,x=r*Math.cos(a),y=r*Math.sin(a);
          wire(metal,'#8e9ca2',[[0,h,.077],[x*.64,h+y*.64,.062],[x,h+y,.052],[x,h+y,-.022],[0,h,-.051]],.0019);
        }
        for(let i=0;i<3;i++){
          const x=.039*(i-1);
          box(parts,i===0?'#b9523c':'#ede1ce',.031,.012,.048,x,.034,.107);
          box(metal,iron,.012,.002,.003,x,.041,.096);
        }
        const blades=[];
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          addPart(blades,FORM3.loft('y',[[.022,.022,.009],[.076,.039,.011,.005],
            [.157,.049,.011,.025],[.187,.033,.009,.03],[.196,.016,.006,.027]],12,.71),
            '#aabfc9',0,0,0,0,0,a);
        }
        spin=rotor(blades,matGloss,0,h,.019);
        addPart(parts,cylG(.047,.047,.029,18),iron,0,h,.075,Math.PI/2);
        post(.032,.046,h,0,-.038);
        hull(2*r,.15,h-r,h+r);
        break;
      }
      case 'fan2': {
        // 轴心在天花板下。扇叶水平旋转，下面可通行。
        shadow=0;
        addPart(metal,cylG(.018,.018,.311,12),iron,0,2.287,0);
        addPart(metal,cylG(.08,.056,.055,16),brass,0,2.419,0);
        round(metal,'#736953',[[2.047,.042,.042],[2.071,.113,.113],[2.152,.119,.119],
          [2.177,.077,.077],[2.181,.041,.041]],24);
        const blades=[];
        for(let i=0;i<5;i++)addPart(blades,FORM3.loft('z',[
          [.077,.019,.006],[.14,.038,.007],[.54,.055,.009],[.581,.048,.008],[.599,.026,.007]
        ],10,.425),'#936c43',0,0,0,0,TAU3*i/5,.116);
        spin=rotor(blades,matBody,0,2.095,0);
        break;
      }
      case 'toy': {
        addPart(soft,FORM3.loft('z',[[-.073,.016,.016,0,.046],[-.049,.045,.037,0,.041],
          [.009,.049,.041,0,.043],[.055,.034,.03,0,.044],[.091,.008,.011,0,.034]],14),'#948293');
        for(const s of [-1,1]){
          addPart(soft,sphG(1,10,6),'#cb9ea3',s*.027,.072,.039,.16,0,-s*.31,.018,.023,.009);
          addPart(glass,sphG(.006,8,5),'#201b23',s*.022,.054,.066);
        }
        addPart(soft,sphG(.008,9,5),'#c6898d',0,.037,.091);
        wire(soft,'#b9939f',[[0,.042,-.068],[.013,.026,-.102],[.036,.006,-.123],[.046,.005,-.171],[.076,.005,-.196]],[.005,.005,.004,.004,.003]);
        shadow=.218;
        break;
      }
      case 'can':
      case 'can2': {
        const biscuit=id==='can2',r=biscuit?.102:.055,h=biscuit?.079:.067;
        shadow=r*2.9;
        round(metal,steel,[[0,r*.93,r*.93],[.003,r,r],[h-.003,r,r],[h,r*.95,r*.95],
          [h-.004,r-.004,r-.004],[.006,r-.004,r-.004]],24);
        const wrapper=new THREE.CylinderGeometry(r+.0006,r+.0006,h-.012,24,1,true);
        addPart(parts,wrapper,biscuit?'#435c72':'#b75235',0,h/2,0);
        for(const y of [.003,h-.002])ring(metal,biscuit?brass:'#c6c7c4',r,.0025,0,y,0);
        if(biscuit){
          addPart(metal,cylG(r*1.012,r*1.012,.011,24),'#998358',0,h-.004,0);
          ring(metal,brass,r*.79,.002,0,h+.002,0);
          addPart(parts,cylG(.052,.052,.001,18),'#935b40',0,h+.002,0);
        }else{
          addPart(metal,cylG(r*.974,r*.974,.0035,24),steel,0,h-.0018,0);
          ring(metal,'#64686a',r*.85,.0015,0,h+.0005,0);
          addPart(metal,torusG(.009,.002,6,14),'#dadcde',0,h+.002,.007,Math.PI/2,0,0,.8,1.23,1);
          addPart(parts,sphG(1,12,6),'#f6dfa1',0,h*.5,r+.0002,0,0,0,.019,.01,.002);
          addPart(parts,coneG(.009,.016,3),'#f6dfa1',-.023,h*.5,r-.004,0,0,-Math.PI/2);
        }
        break;
      }
      case 'box': {
        shadow=.7;
        const w=.51,d=.394,h=.302,t=.009;
        box(parts,'#6e5437',w,t,d,0,t*.5,0);
        for(const s of [-1,1]){
          box(parts,'#bb9263',w,h,t,0,h*.5,s*(d-t)*.5);
          box(parts,'#a48157',t,h,d-t*2,s*(w-t)*.5,h*.5,0);
          const a=.76,l=.15;
          box(parts,'#c99b67',l,t,d-.023,s*(w*.5+Math.cos(a)*l*.5),h+Math.sin(a)*l*.5,0,0,0,s*a);
          box(parts,'#b68955',w-.018,t,.141,0,h+.038,s*(d*.5+.059),-s*.57);
          box(parts,'#d2b489',.044,h+.001,t*.47,.031,h*.5,s*(d*.5+.001));
        }
        box(parts,'#dfd2bc',.128,.081,.003,-.12,.168,d*.5+.002);
        for(let i=0;i<15;i++)box(parts,iron,i%3?.002:.004,.039,.002,-.164+i*.006,.162,d*.5+.004);
        hull(w,d,0,h);
        break;
      }
      case 'box2': {
        shadow=.71;
        box(parts,'#6b4a2d',.562,.286,.407,0,.143,0);
        for(let i=0;i<4;i++){
          for(const s of [-1,1])box(parts,i%2?'#8c6541':'#805937',.56,.065,.012,0,.039+i*.07,s*.206);
          box(parts,'#956e49',.571,.04,.1,0,.303,-.155+i*.103);
        }
        for(const s of [-1,1]){
          box(metal,iron,.036,.33,.434,s*.201,.165,0);
          for(const y of [.034,.245,.3])addPart(metal,sphG(.006,8,5),steel,s*.201,y,.218);
        }
        box(metal,brass,.069,.068,.012,0,.259,.218);
        box(metal,iron,.012,.023,.006,0,.253,.226);
        hull(.571,.434,0,.33);
        break;
      }
      case 'yarn': {
        const r=.084;
        addPart(soft,sphG(r,18,12),'#a4607f',0,r,0);
        for(let i=0;i<18;i++){
          const band=(i%6-2.5)*.0095,rot=Math.floor(i/6)*1.08;
          addPart(soft,torusG(Math.sqrt(r*r-band*band),.0038,5,24),
            i%2?'#bb7291':'#cb8aa0',band*Math.sin(rot),r,band*Math.cos(rot),.28,rot,i*.39);
        }
        wire(soft,'#b06a86',[[.07,.042,0],[.1,.008,.009],[.131,.005,.045],
          [.118,.004,.086],[.142,.004,.109],[.199,.004,.092],[.234,.004,.135]],.0037);
        post(.086,0,r*2);
        break;
      }
      case 'slipper':
      case 'boots': {
        const boot=id==='boots',width=boot?.056:.05;
        shadow=.41;
        for(const s of [-1,1]){
          const x=s*.076,yaw=s*.115;
          const geom=FORM3.loft('z',[[-.119,.021,.009,0,.013],[-.105,.038,.013,0,.014],
            [-.048,.043,.012,0,.013],[.022,width*.94,.012,-s*.003,.014],
            [.086,width,.012,-s*.004,.014],[.132,.042,.011,-s*.006,.015],
            [.148,.019,.007,-s*.006,.018]],14,.702);
          addPart(parts,geom,boot?'#1e2921':'#6c5c4d',x,0,0,0,yaw);
          if(boot){
            round(glass,'#30493b',[[.021,.043,.081,0,.029],[.052,.05,.08,0,.032],
              [.094,.047,.067,0,.043],[.143,.044,.057,0,.046],[.227,.052,.066,0,.043],
              [.297,.058,.073,0,.043],[.301,.054,.069,0,.043],[.292,.05,.065,0,.043],
              [.222,.047,.059,0,.044],[.14,.04,.052,0,.045]],16,.83,x,0,0,yaw);
            addPart(glass,FORM3.loft('z',[[-.045,.046,.044,0,.061],[.011,.047,.04,0,.059],
              [.069,.054,.031,0,.051],[.121,.044,.023,0,.046],[.144,.029,.016,0,.038]],12,.78),
              '#354f40',x,0,0,0,yaw);
            round(parts,'#bd9e58',[[.263,.057,.071,0,.043],[.273,.058,.072,0,.043]],16,.83,x,0,0,yaw);
            hull(.111,.143,.02,.3,x-.043*Math.sin(yaw),-.043*Math.cos(yaw),yaw);
          }else{
            addPart(soft,FORM3.loft('z',[[.012,.046,.028,0,.049],[.037,.052,.031,0,.053],
              [.089,.052,.026,0,.048],[.129,.039,.021,0,.041],[.146,.021,.014,0,.034]],16,.83),
              s<0?'#ad8873':'#ae8a73',x,0,0,0,yaw);
            const trim=[];
            for(let i=0;i<=10;i++){
              const a=i*Math.PI/10;
              trim.push(new V3(.047*Math.cos(a),.043+.035*Math.sin(a),.015));
            }
            addPart(soft,FORM3.tube(trim,.004,6),'#ead5b5',x,0,0,0,yaw);
            addPart(soft,FORM3.loft('z',[[-.11,.028,.004,0,.026],[-.088,.036,.004,0,.027],
              [-.042,.037,.004,0,.028],[.016,.043,.004,0,.028]],10,.8),'#c0a27d',x,0,0,0,yaw);
            for(const t of [-1,1]){
              const seam=[new V3(.033*t,.076,.034),new V3(.034*t,.073,.057),
                new V3(.034*t,.067,.085),new V3(.027*t,.059,.107)];
              addPart(soft,FORM3.tube(seam,.0018,5),'#e1c5a3',x,0,0,0,yaw);
            }
            addPart(soft,FORM3.bevel(.035,.007,.022,.003),'#7c4336',x+.06*Math.sin(yaw),.08,.06,0,yaw);
          }
        }
        break;
      }
      case 'remote': {
        shadow=.216;
        round(parts,'#28272d',[[0,.021,.084],[.007,.027,.09],[.018,.026,.088],[.021,.023,.085]],16,.37);
        for(let i=0;i<15;i++){
          addPart(parts,cylG(.005,.0055,.003,9),i===0?'#d75644':i===2?'#579c8f':'#8b8991',
            (i%3-1)*.014,.022,.064-Math.floor(i/3)*.017);
        }
        ring(parts,'#b7b8b4',.012,.0038,0,.022,-.032);
        addPart(parts,cylG(.006,.006,.003,12),'#535862',0,.022,-.032);
        break;
      }
      case 'bucket': {
        shadow=.446;
        round(glass,'#456e81',[[0,.112,.112],[.009,.118,.118],[.251,.149,.149],
          [.267,.152,.152],[.272,.144,.144],[.252,.141,.141],[.014,.108,.108]],26);
        ring(parts,'#6d93a2',.15,.006,0,.263,0);
        if(!split)addPart(glass,cylG(.136,.136,.004,24),'#46697b',0,.212,0);
        const bail=[];
        for(let i=0;i<=14;i++){
          const a=i*Math.PI/14;
          bail.push([Math.cos(a)*.156,.235+Math.sin(a)*.1,Math.sin(a)*.123]);
        }
        wire(metal,steel,bail,.0033);
        wire(parts,iron,bail.slice(6,9),.008);
        for(const s of [-1,1])addPart(metal,cylG(.012,.012,.021,10),steel,s*.151,.235,0,0,0,Math.PI/2);
        post(.149,0,.272);
        break;
      }
      case 'pot': {
        shadow=.405;
        round(metal,'#8a9096',[[0,.107,.107],[.005,.118,.118],[.016,.125,.125],
          [.132,.132,.132],[.139,.137,.137],[.143,.135,.135],[.142,.13,.13],
          [.126,.126,.126],[.012,.114,.114]],24);
        ring(metal,steel,.137,.004,0,.141,0);
        round(metal,'#b7b8b3',[[.145,.133,.133],[.16,.104,.104],[.173,.051,.051],[.174,.019,.019]],24);
        round(parts,iron,[[.173,.021,.021],[.184,.016,.016],[.192,.024,.024],[.2,.023,.023]]);
        for(const s of [-1,1]){
          wire(parts,iron,[[s*.124,.11,-.04],[s*.168,.117,-.04],[s*.179,.117,-.03],
            [s*.179,.117,.03],[s*.168,.117,.04],[s*.124,.11,.04]],.009);
        }
        post(.132,0,.167);
        break;
      }
      case 'pfan': {
        shadow=.69;
        round(metal,'#414143',[[0,.26,.26],[.029,.257,.257],[.055,.165,.165],
          [.067,.06,.06],[.157,.028,.028]],22);
        addPart(metal,cylG(.019,.022,2.113,12),'#8b8378',0,1.143,0);
        round(soft,'#ba5448',[[2.167,.034,.034],[2.143,.22,.22],[2.063,.555,.555],[1.874,.929,.929],[1.819,.93,.93],[1.819,.939,.939],[1.89,.94,.94],[2.079,.558,.558],
          [2.16,.22,.22],[2.185,.04,.04]],12,1);
        addPart(metal,sphG(.041,10,6),brass,0,2.187,0);
        for(let i=0;i<12;i++){
          const a=TAU3*i/12,c=Math.cos(a),s=Math.sin(a);
          wire(metal,'#cab998',[[0,1.623,0],[.493*c,1.948,.493*s],[.938*c,1.873,.938*s]],.009);
          wire(soft,'#efd3a2',[[.037*c,2.188,.037*s],[.224*c,2.163,.224*s],
            [.558*c,2.083,.558*s],[.941*c,1.891,.941*s],[.94*c,1.821,.94*s]],.006);
        }
        post(.031,.062,1.96);
        break;
      }
      case 'lamp2': {
        shadow=.247;
        round(metal,'#79644c',[[0,.079,.079],[.017,.077,.077],[.041,.065,.065],
          [.067,.057,.057],[.085,.045,.045]],20);
        round(glass,'#e7bf7b',[[.084,.041,.041],[.102,.054,.054],[.151,.053,.053],
          [.211,.032,.032],[.238,.03,.03]],20);
        round(metal,'#836649',[[.224,.062,.062],[.237,.057,.057],[.255,.032,.032],
          [.284,.03,.03],[.291,.038,.038],[.298,.034,.034]],16);
        for(const s of [-1,1])wire(metal,brass,[[.047*s,.043,0],[.079*s,.095,0],
          [.075*s,.203,0],[.041*s,.244,0]],.006);
        ring(metal,brass,.022,.0028,0,.319,0,0);
        if(!split){glow=glowSprite(0xffb653,.46,.49);glow.position.y=.155;}
        post(.07,0,.296);
        break;
      }
      case 'clock': {
        shadow=.405;
        // 有木座、圆拱表壳及黄铜摆锤的座钟。
        const w=.294,r=.106;
        box(parts,'#61432b',w+.041,.036,.156,0,.018,0);
        box(parts,'#885b36',w,.047,.134,0,.054,0);
        box(parts,'#704a2d',w-.025,.248,.118,0,.196,0);
        addPart(parts,cylG(.134,.134,.118,28),'#744928',0,.319,0,Math.PI/2);
        box(parts,'#241e1b',.123,.143,.009,0,.141,.061);
        const swing=[];
        box(swing,brass,.007,.082,.008,0,-.047,0);
        addPart(swing,cylG(.026,.026,.01,14),brass,0,-.092,0,Math.PI/2);
        pendulum=rotor(swing,matMetal,0,.207,.072);
        addPart(parts,cylG(r,r,.016,28),'#e2d4b4',0,.319,.067,Math.PI/2);
        ring(metal,brass,r,.008,0,.319,.077,0);
        for(let i=0;i<12;i++){
          const a=i*TAU3/12;
          box(parts,'#332a24',.004,i%3?.01:.016,.003,Math.sin(a)*.09,.319+Math.cos(a)*.09,.076,0,0,-a);
        }
        box(parts,iron,.007,.085,.003,.022,.349,.081,0,0,-.58);
        box(parts,iron,.011,.064,.003,-.023,.327,.082,0,0,1.29);
        hull(w,.14,0,.425);
        break;
      }
      case 'bell': {
        shadow=0;
        const h=2.04,top=item.ceilH?Math.max(2.437,item.ceilH):2.437;
        addPart(parts,cylG(.124,.122,.021,18),'#745335',0,h,0);
        for(let i=0;i<6;i++){
          const a=i*TAU3/6,x=Math.cos(a)*.096,z=Math.sin(a)*.096;
          const len=.146+i*.017;
          if(i%2===0)wire(parts,'#846649',[[x,h,z],[0,2.304,0],[0,top,0]],.0025);
          addPart(parts,cylG(.0018,.0018,.113,6),'#bfa27d',x,h-.056,z);
          round(metal,brass,[[-len,.015,.015],[-len+.008,.011,.011],[0,.011,.011]],12,1,x,h-.109,z);
        }
        addPart(parts,cylG(.003,.003,.45,6),'#765747',0,h-.225,0);
        addPart(parts,cylG(.048,.046,.021,12),'#9a6c46',0,h-.22,0);
        box(soft,'#b94d3a',.06,.13,.005,0,h-.435,0,0,.37);
        break;
      }
      default: {
        box(parts,'#806949',.29,.234,.271,0,.117,0);
        box(parts,'#b69366',.303,.031,.286,0,.242,0);
        hull(.3,.28,0,.257);
      }
    }
    if(split)return GearBreak.split(id,parts,metal,soft,glass,moving);
    for(const [list,mat] of [[parts,matBody],[metal,matMetal],[soft,matCloth],[glass,matGloss]]){
      if(list.length)root.add(meshOf(list,mat()));
    }
    const pieces=root.children.slice();
    if(glow)root.add(glow);
    if(shadow)root.add(shadowBlob(shadow,.59));
    let time=0;
    function update(o,dt){
      dt=Math.min(.06,num(dt,.016));time+=dt;
      if(!o)return;
      if(spin){
        const axis=id==='fan2'?'y':'z';
        spin.rotation[axis]+=dt*((o.cd||o.state)?15:1.1);
      }
      if(pendulum)pendulum.rotation.z=.32*Math.sin(time*3.3);
      if(glow)glow.material.opacity=o.flash>0?.91:(o.cd>8?.75:.39)+Math.sin(time*4)*.04;
    }
    return GearBreak.bind(item,makeModel(root,update,{solids}),pieces);
  }

  return {createItem};
})();
