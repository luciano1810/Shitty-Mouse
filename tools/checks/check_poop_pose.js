// node tools/checks/verify_wildlife.cjs tools/checks/check_poop_pose.js
// 复现路沿上静止排便。使用实机骨架、动作时钟和贴地器，只替换地形采样。
(()=>{
  'use strict';
  const x=15,z=23.5,point=new THREE.Vector3();
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,livedTime:10,floor:0,inBuilding:null,inHole:false,
    fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null,
    evt:null,total:0,chain:0,weather:{rain:.6,type:'rain'}});
  PURSUIT.reset();Casebook.reset();Stains.reset();Senses.reset();Evidence.reset();
  FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
  const off=()=>false,empty=()=>null;
  function gaps(model,terrain){
    model.group.updateMatrixWorld(true);
    return model.feet.soles.map(sole=>{
      const pos=sole.geometry.attributes.position;
      let low=Infinity;
      for(let j=0;j<pos.count;j++){
        point.fromBufferAttribute(pos,j).applyMatrix4(sole.matrixWorld);
        low=Math.min(low,point.y-terrain(point.x,point.z));
      }
      return low;
    }).sort((a,b)=>a-b);
  }
  for(const {id,body} of HERO3.roster){
    const curb=id==='capybara'?.14:body.step;
    for(const [name,yaw,terrain,force,dt] of [
      ['flat',0,()=>0,0,1/60],
      ['slope',2.81,(u,v)=>.15+.13*(u-x)-.22*(v-z),.75,1/30],
      ['curb',Math.PI,(_,v)=>v>z+.016?curb:0,.82,1/60],
      ['across',-.32,u=>u>x+.009?body.step*.67:0,.6,1/30]
    ]){
      const label=id+' '+name;
      stopSpray();
      Object.assign(rat,{hero:id,x:x*TILE,y:z*TILE,ang:Math.PI/2-yaw,vx:0,vy:0,cd:0,inv:0,
        gut:95,gutTypes:['banana'],stamina:120,slack:0,tired:0,jumpY:0,jumpVy:0,charge:0,charging:false,
        deck:null,stairway:null,dashT:0,slipT:0,sprinting:false,hidden:0,pouch:0,dazed:0});
      G.poops=[];
      const model=playerModel(id,PlayerAnimation),root=model.group;
      I3.init({rat:()=>model});
      const ground=playerGroundContact({terrain,ready:()=>true,body:()=>body,inCover:off,
        riding:off,plan:empty,sewer:off,railActive:off,shipFloor:empty,beginHeight:empty,
        walkCeiling:empty,sitePeak:empty,islandPeak:empty});
      let previous,drop,peak=0,low=Infinity,high=-Infinity;
      function frame(){
        G.t+=dt;
        if(drop){
          drop.life+=dt;
          rat.slipT=Math.max(0,rat.slipT-dt);
          checkPlayerSlip(Stains.contact,samePoopSurface);
        }
        root.position.set(x,terrain(x,z)+rat.jumpY,z);
        model.update(rat,dt);
        root.rotation.set(0,yaw,0);
        I3.update(dt);
        assert.equal(root.rotation.y,yaw,label+' 朝向');
        assert.equal(root.rotation.x,0,label+' 重复俯仰');
        assert.equal(root.rotation.z,0,label+' 重复侧倾');
        assert.equal(root.scale.y,body.scale,label+' 根节点缩放');
        assert.equal(root.position.y,terrain(x,z)+rat.jumpY,label+' 动作抬根');
        ground.fitPose(root);
        ground.fitStreet(root,model.feet);
        assert.equal(root.position.x,x);assert.equal(root.position.z,z);
        if(rat.jumpY)return;
        const feet=gaps(model,terrain);
        assert.ok(feet[0]>-.001 && feet[1]<.022,label+' 足底间隙 '+feet);
        assert.ok(Math.abs(model.joints.pose.rotation.z)<.04,label+' 原地侧翻');
        if(previous)assert.ok(previous.angleTo(root.quaternion)<.055,label+' 贴坡角跳变');
        previous=root.quaternion.clone();
        low=Math.min(low,root.position.y);high=Math.max(high,root.position.y);
        if(drop)peak=Math.max(peak,model.joints.body.rotation.x);
      }
      for(let i=0;i<5;i++)frame();
      assert.ok(startCharge('ptr'));
      for(let i=1;i<=20&&force;i++){rat.charge=CFG.chargeFull*force*i/20;frame();}
      assert.ok(releaseCharge());
      drop=G.poops[0];
      assert.equal(model.poseId(),'strain');
      assert.ok(rat.slipT>0);
      for(let i=0;i<Math.ceil(.82/dt);i++)frame();
      assert.equal(I3.state(),null);
      assert.ok(high-low<.025,label+' 根节点高度变化 '+(high-low));
      assert.ok(peak>.019,label+' 未抬胯');
      // 空中释放不能吸回地面，结束或中断时不能回写上一帧的坡角。
      rat.jumpY=.26;
      assert.ok(I3.play('poop',null,null));
      frame();
      assert.ok(root.position.y>=terrain(x,z)+.259);
      const q=root.quaternion.clone();
      I3.cancel();
      assert.ok(q.angleTo(root.quaternion)<1e-6);
      model.dispose();
    }
  }
})();
