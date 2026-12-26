// 可食用物品的外观。
const FoodModel = (() => {
  'use strict';
  const {TAU3, V3, addPart, addSeg, boxG, cachedGeo, cylG, matBody, matGloss, meshOf, sphG, torusG}=RIG;
  const templates=new Map();
  function buildFood(k){
    const def=FOOD[k];
    const hex = def.hex;
    const dark = def.dark;
    const parts = [];

    if(k==='banana'){
      const path=Array.from({length:13},(_,i)=>new V3((i-6)*.018,.028+.00165*(i-6)**2,0));
      addPart(parts,FORM3.tube(path,path.map((_,i)=>.028-.00049*(i-6)**2),9),hex);
      for(const s of [-1,1])addPart(parts,FORM3.tube(path.map((v,i)=>new V3(v.x,
        v.y+.002,s*(.027-.00049*(i-6)**2))),.0016,4),'#e6aa33');
      addPart(parts,cylG(.006,.012,.039,8),dark,.113,.101,0,0,0,-.4);
      addPart(parts,sphG(.011,8,5),dark,-.109,.088,0);
    }else if(k==='durian'){
      addPart(parts,sphG(.075,14,10),hex,0,.08,0);
      for(let row=-3;row<=3;row++)for(let i=0;i<10;i++){
        const a=i*.6283+row*.32,b=row*.41;
        const point=r=>new V3(r*Math.cos(b)*Math.sin(a),.08+r*Math.sin(b),r*Math.cos(b)*Math.cos(a));
        addSeg(parts,point(.069),point(.096),.017,.001,i%3?dark:hex,5);
      }
      addPart(parts,cylG(.01,.014,.039,8),'#825333',0,.168,0);
    }else if(k==='soda'){
      addPart(parts,FORM3.loft('y',[[.004,.037,.037],[.012,.038,.038],[.018,.044,.044],
        [.119,.044,.044],[.13,.038,.038],[.136,.037,.037]],18),hex);
      for(const h of [.008,.138])addPart(parts,cylG(.039,.039,.006,18),'#dad7ca',0,h,0);
      addPart(parts,torusG(.037,.0024,5,18),'#fff6db',0,.141,0,Math.PI/2);
      addPart(parts,sphG(1,9,4),'#4a4a44',0,.141,.018,0,0,0,.012,.001,.008);
      for(let j=0;j<6;j++)addPart(parts,sphG(.008,8,5),'#fefced',.044*Math.sin(j),.028+j*.017,.044*Math.cos(j));
      addPart(parts,cylG(.045,.045,.026,18),dark,0,.08,0);
      addPart(parts,torusG(.012,.003,6,12),dark,0,.145,0,Math.PI/2);
    }else if(k==='ice'){
      addPart(parts,cylG(.055,.008,.12,12),dark,0,.061,0);
      for(let i=0;i<3;i++)addPart(parts,cylG(.024+i*.014,.023+i*.014,.006,12),'#f7c582',0,.039+i*.034,0);
      addPart(parts,sphG(.06,14,9),hex,0,.148,0);
      addPart(parts,sphG(.021,10,7),'#d62c40',0,.212,0);
    }else if(k==='rainbow'){
      for(let i=0;i<7;i++)
        addPart(parts,sphG(1,12,6),rainbowBands[i],.006*Math.sin(i*3),.013+i*.023,0,0,0,0,.054,.014,.054);
    }else if(k==='chili'){
      // 果肉由肩部逐渐弯向尖端，萼片与弯柄共用中心。
      addPart(parts,FORM3.loft('z',[
        [-.082,.014,.014,-.012,.036],[-.074,.029,.028,-.012,.035],
        [-.046,.033,.032,-.009,.033],[-.01,.027,.026,-.002,.029],
        [.03,.02,.019,.01,.023],[.064,.012,.012,.024,.021],
        [.085,.006,.006,.04,.027],[.099,.0015,.002,.051,.038]
      ],14,.89),hex);
      addPart(parts,FORM3.tube([new V3(-.012,.036,-.08),new V3(-.012,.04,-.097),
        new V3(-.01,.054,-.112),new V3(0,.058,-.12)],[.009,.006,.005,.004]),'#577435');
      addPart(parts,sphG(1,12,7),'#628637',-.012,.036,-.079,0,0,0,.022,.022,.008);
    }else if(k==='milk'){
      const w=.046;
      addPart(parts,FORM3.loft('y',[[0,.042,.041],[.004,w,.044],[.145,w,.044],
        [.15,.045,.043],[.18,.044,.006],[.186,.044,.002]],12,.16),hex);
      addPart(parts,boxG(.089,.012,.003),'#ded4c0',0,.19,0);
      for(const s of [-1,1]){
        addPart(parts,boxG(.076,.053,.0018),'#4b789a',0,.093,s*.044);
        addPart(parts,boxG(.08,.006,.0018),'#d1b571',0,.057,s*.044);
        addPart(parts,sphG(1,12,7),'#f2efe3',0,.094,s*.046,0,0,0,.012,.017,.0015);
      }
      addPart(parts,cylG(.013,.014,.012,14),'#427997',-.018,.17,.025,.94);
    }else if(k==='glow'){
      addPart(parts,FORM3.loft('y',[[0,.021,.022],[.009,.027,.026],[.037,.019,.017,.005],
        [.079,.014,.015,.009],[.094,.019,.02,.004]],12),'#cfe7d6');
      addPart(parts,FORM3.loft('y',[[.074,.021,.021],[.071,.064,.061],[.076,.075,.072],
        [.09,.065,.064],[.116,.047,.044],[.127,.026,.023],[.13,.006,.006]],20,1,
        i=>i<2?[.56,.71,.56]:[1,1,1]),hex,0,.006,0);
      for(let i=0;i<7;i++){
        const a=i*TAU3/7,r=i%2?.043:.058;
        addPart(parts,sphG(.006,8,5),'#dbf5d9',r*Math.cos(a),i%2?.123:.108,r*Math.sin(a));
      }
    }else if(k==='fish'){
      // 银鳞背、浅色鱼腹和一对分开的尾鳍。
      addPart(parts,FORM3.loft('z',[
        [-.096,.008,.009,0,.032],[-.065,.037,.028,0,.034],[-.024,.044,.037,0,.038],
        [.021,.039,.032,0,.034],[.066,.015,.013,0,.026],[.08,.009,.009,0,.025]
      ],14,1,(i,x,y)=>y<-.16?[1.33,1.25,1.05]:y>.52?[.44,.65,.69]:[1,1,1]),hex);
      for(const s of [-1,1]){
        addPart(parts,sphG(1,11,7),dark,s*.021,.025,.09,0,.54*s,0,.013,.009,.035);
        addPart(parts,sphG(.012,10,7),'#fcf7ce',s*.029,.052,-.065);
        addPart(parts,sphG(.007,8,6),'#182936',s*.032,.059,-.069);
      }
      for(let i=0;i<3;i++)
        addPart(parts,boxG(.036,.004,.006),'#f6ecd3',0,.075-i*.003,i*.025-.031,0,-.38,0);
    }else if(k==='coffee'){
      // 三颗烘焙豆，每颗都有一条弯曲中缝。
      for(const [x,z,a] of [[-.036,-.028,-.4],[.038,-.019,.31],[-.008,.053,1.2]]){
        addPart(parts,sphG(1,14,9),hex,x,.023,z,0,a,0,.032,.023,.047);
        const seam=[];
        for(let i=-3;i<=3;i++){
          const u=.005*Math.sin(i*1.1),v=i*.013;
          seam.push(new V3(x+u*Math.cos(a)+v*Math.sin(a),.046-i*i*.00108,z+v*Math.cos(a)-u*Math.sin(a)));
        }
        addPart(parts,FORM3.tube(seam,.0038,6),dark);
      }
    }else if(k==='rice'){
      // 糯米团下方压平，用叶片包住下半边。
      addPart(parts,FORM3.loft('y',[[.001,.057,.047],[.01,.074,.057],[.053,.082,.064],
        [.092,.064,.049],[.114,.035,.029],[.119,.009,.009]],16,.91),hex);
      for(const side of [-1,1]){
        addPart(parts,boxG(.069,.057,.006),'#315447',0,.033,side*.061,-side*.145);
        addPart(parts,boxG(.065,.006,.008),'#759256',0,.061,side*.065);
      }
      for(let i=0;i<11;i++){
        const a=i*2.4,r=.014+i*.004;
        addPart(parts,sphG(1,7,5),i%4?'#fff8e7':'#d9b781',r*Math.sin(a),.12-6.5*r*r,.8*r*Math.cos(a),0,a,0,.01,.004,.005);
      }
    }else{
      // 弧形硬皮与贯穿气孔。挤出时给切口倒圆，保留孔内的阴影。
      const wedge=cachedGeo('cheese-cut',()=>{
        const contour=new THREE.Shape();
        contour.moveTo(-.083,.054);contour.quadraticCurveTo(0,.109,.083,.054);
        contour.lineTo(.005,-.094);contour.quadraticCurveTo(0,-.1,-.005,-.094);
        contour.closePath();
        for(const [x,y,r] of [[-.036,.039,.012],[.024,.018,.009],[0,-.037,.007],[.006,.058,.005]]){
          const hole=new THREE.Path();hole.absarc(x,y,r,0,TAU3,true);contour.holes.push(hole);
        }
        return new THREE.ExtrudeGeometry(contour,{depth:.068,bevelThickness:.0028,
          bevelSize:.002,bevelSegments:2,curveSegments:6}).rotateX(-Math.PI/2);
      });
      addPart(parts,wedge,hex,0,.003,0);
      const rind=[];
      for(let i=0;i<=12;i++){const t=i/12;rind.push(new V3(-.083+.166*t,.009,-.055-.11*t*(1-t)));}
      addPart(parts,FORM3.tube(rind,.0034,6),dark);
    }
    const mesh=meshOf(parts,k==='chili'||k==='glow'?matGloss():matBody());
    const geo=mesh.geometry;
    geo.computeBoundingBox();
    geo.translate(0,.001-geo.boundingBox.min.y,0);
    geo.__keep=true;
    templates.set(k,mesh);
    return mesh;
  }
  function createFood(kind){
    const k=Object.hasOwn(FOOD,kind)?kind:'cheese',root=new THREE.Group();
    root.add((templates.get(k)||buildFood(k)).clone());
    root.add(shadowBlob(k==='milk'?.17:.25,.52));
    if (k === 'glow'){
      const gl = glowSprite(0x6fd8ac, 0.55, .32);
      gl.position.y = 0.10;
      root.add(gl);
    }
    return root;
  }

  return {createFood};
})();
