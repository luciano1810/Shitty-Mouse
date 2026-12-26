// 西关站。u 顺线路里程，v 横向向右，所有 y 都是城市标高。
// 轨道、列车和站台的数据取自游戏，雨棚和配色是湾心里的建筑提案。
'use strict'
module.exports=function({T,city,hub,red,green,layer,box,cyl,mesh,sign,beam,person,RailSection,StationEntry}){
  const {profile,station,carriage,recesses,stepTop}=RailSection
  const ink='214441',tile='35645a',edge='6f9a83',brass='cc9457',sand='edddbf',ivory='fff3d8'
  const slate='657774',glass='9edade',window='183e45',oak='bc7443',warning='f2bd50'
  const {half,bedWidth}=city.railSection,{start,end,stairV,stringer}=station
  const sides=[-1,1],length=34
  for(const st of [green,red]){
    const upper=st===red,id=upper?'r':'g',accent=upper?'cd503c':'168461'
    const line=city.stationIndex.lineOf(st),link=StationEntry.layout(city,st)
    const H=st.hallHeight,B=st.y,P=B+profile.platform
    const left=Math.min(-6,link.lo-.88),mid=(left+start)/2,span=start-left
    const angle=p=>-Math.atan2(p.dz,p.dx)
    const at=(u,v=0)=>line.at(st.s+u,v)
    const pt=(u,y,v)=>{const p=at(u,v);return [p.x,y,p.z]}
    function part(c,u,y,v,w,h,d,rz=0,rx=0){
      const p=at(u,v)
      box(c,p.x,y,p.z,w,h,d,angle(p),rz,rx)
    }
    function label(text,u,y,v,w,h,ry,bg=ink){
      const p=at(u,v)
      sign(text,p.x,y,p.z,w,h,angle(p)+ry,bg,ivory)
    }
    // 沿线路扫掠断面，东侧曲线的轨面、梁底和站台边线在同一处弯折。
    function strip(c,a,b,y,v,h,d){
      if(b<=a)return
      const xyz=[],n=Math.ceil((b-a)/1.5)
      const quad=(a,b,c,d)=>xyz.push(...a,...b,...c,...a,...c,...d)
      let prev
      for(let i=0;i<=n;i++){
        const u=a+(b-a)*i/n,base=y+at(u).y-B
        const ring=[[1,-1],[1,1],[-1,1],[-1,-1]].map(([dy,dv])=>pt(u,base+dy*h/2,v+dv*d/2))
        if(!i)quad(ring[3],ring[2],ring[1],ring[0])
        else for(let k=0;k<4;k++){
          const j=(k+1)%4
          quad(prev[k],prev[j],ring[j],ring[k])
        }
        prev=ring
      }
      quad(...prev)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.computeVertexNormals()
      mesh(g,c,0,0,0)
    }
    function track(){
      strip(slate,-length,length,B-.48,0,.64,bedWidth)
      strip('4c5654',-length,length,B-.17,0,.13,5.48)
      for(const s of sides){
        strip(ink,-length,length,B-.98,s*1.94,.48,.46)
        for(const u of [-length,half]){
          const b=u<0?-half:length
          strip('9aaca0',u,b,B-.01,s*2.84,.37,.17)
          strip(accent,u,b,B+.108,s*2.93,.083,.04)
        }
        for(let u=-length;u<=length;u+=.68)
          part('8a816c',u,at(u).y+profile.sleeperTop-.07,s*1.36,.2,.14,2.14)
        for(const k of sides){
          const v=1.36*s+k*profile.halfGauge
          strip('c6c3ad',-length,length,B+(profile.sleeperTop+profile.railTop)/2,v,
            profile.railTop-profile.sleeperTop,profile.railWidth)
        }
        for(let u=-16;u<=16;u+=4){
          part(slate,u,B-.25,s*5.13,.56,.42,5.28)
          beam(slate,pt(u,B-1.1,1.9*s),pt(u,B-.18,7.7*s),.43,.42)
        }
      }
      for(const pier of line.piers){
        const u=pier.s-st.s
        if(Math.abs(u)>length)continue
        const {x,z,y}=at(u,pier.offset)
        cyl('c5baa2',x,(y-1.4)/2,z,.62,y-1.4,.56)
        cyl(slate,x,.34,z,.83,.68)
        part(slate,u,y-1.39,0,1.27,.55,5.7)
        for(const k of sides)beam('c5baa2',pt(u,y-2.6,pier.offset),pt(u,y-1.58,k*2.35),.55,.55)
      }
    }
    function train(s){
      const {spacing,railTop,bogie,axle}=profile
      const {length:L,width:W,wheelRadius:r}=carriage,v=s*1.36
      for(const j of [-1,0,1]){
        const u=j*spacing,p=at(u,v)
        // 车体端面倒圆，色带绕至两端驾驶室。
        const shape=new T.Shape(),w=W/2-.055,lo=.45,hi=2.81
        shape.moveTo(-w,lo)
        shape.lineTo(w,lo);shape.lineTo(w,hi-.32)
        shape.quadraticCurveTo(w,hi,w-.32,hi)
        shape.lineTo(-w+.32,hi);shape.quadraticCurveTo(-w,hi,-w,hi-.32)
        shape.closePath()
        const shell=new T.ExtrudeGeometry(shape,{depth:L-.11,bevelSize:.055,bevelThickness:.055,
          bevelSegments:2,curveSegments:4}).translate(0,0,-(L-.11)/2).rotateY(Math.PI/2)
        mesh(shell,'fff9e8',p.x,B,p.z,angle(p))
        part(ink,u,B+.33,v,L-.4,.24,1.55)
        part('bac6bf',u,B+2.931,v,3.72,.16,1.35)
        for(let i=-4;i<=4;i++)part(slate,u+i*.36,B+3.02,v,.072,.025,1.08)
        for(const k of sides){
          const d=v+k*W/2
          part(accent,u,B+1.1,d,L-.075,.32,.032)
          part(window,u,B+1.916,d,L-.15,.91,.046)
          for(const i of [-2.35,2.35])part(ivory,u+i,B+1.9,d,.083,.955,.054)
          part(accent,u,B+1.56,d,1.44,2.1,.067)
          part(ink,u,B+1.57,d+k*.035,.033,2.02,.026)
          for(const i of sides){
            part(window,u+i*.356,B+1.916,d+k*.035,.527,.95,.021)
            for(const q of sides){
              const wheel=new T.CylinderGeometry(r,r,.125,12).rotateX(Math.PI/2)
              const point=at(u+i*bogie+q*axle,v+k*profile.halfGauge)
              mesh(wheel,ink,point.x,B+railTop+r,point.z,angle(point))
            }
          }
        }
        if(j){
          const nose=u+j*L/2
          part(window,nose,B+1.89,v,.05,1.12,1.875)
          part(accent,nose,B+1.095,v,.052,.33,2.01)
          part(ink,nose,B+.792,v,.077,.18,1.83)
          for(const k of sides)part(j===s?'fff9c7':'f2663f',nose+j*.045,B+.8,v+k*.69,.048,.095,.28)
          part(ink,u-j*spacing/2,B+1.48,v,spacing-L+.025,1.94,1.65)
        }
      }
    }
    function stairs(s){
      const v=s*stairV,n=28,run=(end-start)/n,dy=(H-P)/n
      for(let i=0;i<n;i++){
        const y=H-i*dy,u=start+i*run
        part(i%2?sand:'dfcfb2',u+run/2,y-.145,v,run+.009,.29,2.48)
        part(brass,u+run-.026,y+.011,v,.052,.022,2.45)
      }
      for(const k of sides){
        const d=v+k*stringer
        for(const [offset,c,w] of [[-.255,ink,.21],[.52,edge,.045],[1.025,brass,.087]]){
          for(let i=0;i<7;i++){
            const q=j=>pt(start+4*j*run,H+offset-4*j*dy,d)
            beam(c,q(i),q(i+1),w)
          }
        }
        for(let i=0;i<=n;i+=4)part(ink,start+i*run,H-i*dy+.38,d,.062,1.32,.062)
      }
      label('↑ 站厅  ·  换乘',end,P+2.43,v,2.36,.58,Math.PI/2)
      part(ink,end-.059,P+2.43,v,.105,.62,2.4)
      for(const k of sides)part(ink,end,P+1.4,v+k*1.24,.069,2.8,.069)
      part(ink,end,P+2.76,v,.085,.083,2.54)
    }
    function platform(s){
      const wall=7.69,edgeV=2.585,outer=7.775
      const slab=(a,b,inside)=>{
        strip(sand,a,b,P-.4,s*(outer+inside)/2,.8,outer-inside)
        strip(warning,a,b,P+.023,s*(inside+.2),.039,.205)
      }
      let a=-half
      for(const u of recesses){
        slab(a,u-1,edgeV)
        slab(u-1,u+1,3.83)
        for(let i=0;i<profile.steps;i++){
          const v=2.51+(i+.5)*1.36/profile.steps
          part(slate,u,B+stepTop(i+1)-.083,s*v,1.99,.166,.278)
        }
        a=u+1
      }
      slab(a,half,edgeV)
      strip(ink,-half,half,B+.21,s*7.76,.45,.102)
      strip(accent,-half,half,B+.484,s*7.79,.132,.083)
      strip(glass,-half,half,P+.53,s*wall,1.06,.06)
      strip(ink,-half,half,P+1.1,s*wall,.081,.1)
      for(let u=-half;u<=half;u+=2)part(tile,u,P+.55,s*wall,.08,1.1,.078)
      for(const k of sides){
        for(const y of [.24,.68,1.1])part(tile,k*half,P+y,s*5.2,.09,.093,5.05)
        for(const v of [2.71,5.2,7.69])part(ink,k*half,P+.57,s*v,.09,1.14,.085)
      }
      for(const u of [-profile.spacing,0,profile.spacing]){
        part(accent,u,P+.027,s*3.4,1.88,.034,.21)
        for(const k of sides)part(accent,u+k*.91,P+.025,s*3.77,.067,.031,.74)
      }
      for(const u of [-16,-9]){
        part(oak,u,P+.43,s*6.03,2,.1,.48)
        for(const k of sides)part(ink,u+k*.77,P+.204,s*6.03,.11,.41,.4)
        part(oak,u,P+.698,s*6.25,2,.42,.072)
      }
      for(const u of [-14.25,-9.75])part(ink,u,P+1.38,s*7.23,.12,2.76,.12)
      part(ink,-12,P+2.1,s*7.23,5.25,1.045,.136)
      for(const k of sides)label(st.code+'   西 关 站',-12,P+2.1,s*7.23+k*.074,5.19,1,k>0?0:Math.PI,accent)
      for(const u of [left+.15,start-.15])part(tile,u,(P+H)/2,s*7.47,.24,H-P,.24)
      person(...pt(s>0?-3.63:1.45,P,s*4.65),s>0?'b3623c':'426678',angle(at(0)))
      person(...pt(s>0?-2.4:-7.88,P,s*3.88),'cb994a',angle(at(0))+.45)
      stairs(s)
    }
    function hall(){
      const west=upper?7.83:st.x-(hub.shaft.x+1.37)
      const low=-7.83,high=west
      part(sand,mid,H-.21,(low+high)/2,span,.42,high-low)
      for(const s of sides){
        const rail=(a,b)=>{
          if(b<=a)return
          const v=s*(s>0?high-.14:7.69)
          part(glass,(a+b)/2,H+.535,v,b-a,1.07,.084)
          part(brass,(a+b)/2,H+1.08,v,b-a,.08,.106)
          part(accent,(a+b)/2,H+.24,v,b-a,.115,.11)
          const n=Math.ceil((b-a)/1.35)
          for(let i=0;i<=n;i++)part(ink,a+(b-a)*i/n,H+.54,v,.061,1.08,.11)
        }
        if(s===st.side){rail(left,link.lo);rail(link.hi,start)}
        else rail(left,start)
        part(accent,mid,H+.014,s*stairV,span,.027,.16)
        part(accent,1.22,H+.015,s*3.04,.155,.03,6.08)
        for(const u of [left+.18,start-.18])part(tile,u,H+1.97,s*7.46,.21,3.94,.21)
        const towards=s>0?line.stations.at(-1):line.stations[0]
        part(ink,start,H+2.54,s*stairV,.15,.76,2.91)
        for(const k of sides)part(ink,start,H+3.38,s*stairV+k*1.08,.055,1.12,.055)
        label((s>0?'1':'2')+'  ↓  '+towards.name+'方向',start-.09,H+2.54,s*stairV,2.85,.71,-Math.PI/2,accent)
      }
      for(const u of [left,start]){
        const d=u===left?7.68:4.68
        part(glass,u,H+.53,0,.08,1.06,d*2)
        part(ink,u,H+1.085,0,.08,.087,d*2)
      }
      for(const u of [-4.1,-1.38,1.38,4.1]){
        part('91a79c',u,H+.51,-3.28,.32,1.02,1.4)
        part(ink,u,H+1.045,-3.28,.32,.055,1.4)
        part('7be7b6',u,H+1.08,-3.78,.198,.02,.16)
      }
      part(tile,left+.48,H+1.13,3.77,.91,2.26,1.5)
      part('9ecebe',left+.95,H+1.41,3.77,.035,1.03,1.24)
      for(let i=0;i<4;i++)part(ink,left+.97,H+1+i*.28,3.77,.04,.05,1.22)
      const rear=st.side===1?Math.PI:0
      part(ink,st.exitOffset,H+2.59,st.side*7.46,3.19,.76,.14)
      for(const k of sides)part(ink,st.exitOffset+k*1.17,H+3.42,st.side*7.46,.055,1.04,.055)
      label(upper?'换乘  G  ↓  ·  出口':'换乘  R  ↑  ·  出口',st.exitOffset,H+2.59,st.side*7.37,3.14,.72,rear)
      part(brass,st.exitOffset,H+.025,st.side*6.84,.156,.04,1.58)
      person(...pt(-2.8,H,1.75),'b55d44',angle(at(0)))
      person(...pt(3.8,H,4.7),'3a7687',angle(at(0))+.62)
      if(!link.connected){
        // 北侧桥接至轿厢与楼梯的共用转角。绿线厅直接贴接转角平台。
        const a=7.79,b=st.exitDistance-3.18,v=st.side*(a+b)/2
        part(sand,st.exitOffset,H-.165,v,link.hi-link.lo,.33,b-a)
        part(brass,st.exitOffset,H+.024,v,.156,.04,b-a)
        for(const u of [link.lo,link.hi]){
          part(ink,u,H-.26,v,.14,.32,b-a)
          part(glass,u,H+.55,v,.073,1.1,b-a)
          part(brass,u,H+1.11,v,.087,.085,b-a)
          for(let i=0;i<=6;i++)part(ink,u,H+.55,st.side*(a+(b-a)*i/6),.07,1.1,.07)
        }
      }
    }
    layer(id+'p')
    track()
    train(upper?-1:1)
    for(const s of sides)platform(s)
    layer(id+'h')
    hall()
  }
}
