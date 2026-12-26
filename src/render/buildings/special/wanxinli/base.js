// 南门街以南的骑楼。两排店铺夹着中街，三楼起连成一体。
function wanxinliSouth({T,layer,box,mesh,p,live=false}){
  layer('base')
  const {ivory,pine,jade,ink,brass,gold,wood,deep,light,glass,stone}=p
  const north=97.6,south=117.2,mid=(north+south)/2,depth=south-north
  const west=205,east=226.6,pi=Math.PI
  const street=.13,second=3.33,third=6.53,hall=10.35,top=14.9
  const pane=i=>i%3===1?'95aaa0':'86a297'

  // 每片立面用同一组局部尺寸，u 沿立面，v 朝室外。拱肩有真实进深，
  // 可以从骑楼内向外看，也能从东侧的长拱窗看到南北线站台。
  function face(x,z,angle,length,count){
    const cs=Math.cos(angle),sn=Math.sin(angle),bay=length/count
    const at=(u,y,v)=>[x+cs*u+sn*v,y,z-sn*u+cs*v]
    const part=(c,u,y,v,w,h,t)=>box(c,...at(u,y,v),w,h,t,angle)
    function arch(u,y,w,rise,thickness,post=.29){
      const s=new T.Shape(),r=(w-post)/2
      s.moveTo(-w/2,0);s.lineTo(-r,0)
      s.bezierCurveTo(-r,1.25*rise,r,1.25*rise,r,0)
      s.lineTo(w/2,0);s.lineTo(w/2,rise+.12);s.lineTo(-w/2,rise+.12)
      s.closePath()
      const g=new T.ExtrudeGeometry(s,{depth:thickness,curveSegments:10,bevelEnabled:false})
      mesh(g.translate(0,0,-thickness/2),ivory,...at(u,y,0),angle)
    }
    function arcade(corners){
      for(let i=0;i<=count;i++){
        const u=i*bay-length/2
        if(corners||i>0&&i<count){
          part(ivory,u,1.63,0,.308,3.02,.31)
          part(pine,u,.36,0,.445,.52,.45)
          part(gold,u,.655,0,.416,.07,.42)
          part(ivory,u,2.223,0,.421,.182,.398)
        }
        if(i<count){
          arch(u+bay/2,2.258,bay,.738,.283)
          part(brass,u+bay/2,2.969,.138,.192,.279,.087)
        }
      }
    }
    function shopfront(){
      part(pine,0,.39,0,length,.53,.154)
      part(wood,0,2.795,0,length,.6,.16)
      for(let i=0;i<count;i++){
        const u=bay*(i+.5)-length/2
        part(pane(i),u,1.585,.032,bay-.116,1.855,.069)
        part(wood,u,1.594,.092,.075,1.9,.09)
        part(brass,u,2.15,.106,bay-.097,.062,.052)
        part(light,u,2.635,.09,bay*.67,.104,.055)
      }
    }
    function windows(y,h,high){
      const bottom=y+.45,ceiling=y+h-.275
      part(jade,0,y+.256,-.067,length,.356,.17)
      part(brass,0,y+.452,.009,length,.07,.157)
      for(let i=0;i<count;i++){
        const u=bay*(i+.5)-length/2
        part(pane(i),u,(bottom+ceiling)/2,-.142,bay-.165,ceiling-bottom,.066)
        part(pine,u,(bottom+ceiling)/2,-.066,.075,ceiling-bottom,.093)
        part(wood,u,ceiling-(high?1.015:.565),-.056,bay-.16,.077,.083)
        if(high)arch(u,ceiling-1.037,bay,.935,.168)
        // 两侧窄木格扇，中间保留通透的大窗。
        for(const s of [-1,1]){
          const dx=bay/2-.385
          part(deep,u+dx*s,(bottom+ceiling)/2,-.069,.426,ceiling-bottom,.105)
          for(const k of [-1,1])
            part(i%2?brass:wood,u+dx*s+k*.108,(bottom+ceiling)/2,.02,.076,ceiling-bottom,.119)
        }
      }
    }
    function piers(y,h,corners){
      for(let i=corners?0:1;i<=(corners?count:count-1);i++)
        part(ivory,i*bay-length/2,y+h/2,.025,.268,h,.29)
    }
    return {arcade,shopfront,windows,piers,arch,part,bay}
  }

  function perimeter(l,r,callback){
    const x=(l+r)/2,n=r-l>10?7:r-l>8?3:2
    for(const s of [-1,1]){
      callback(face(x,mid+s*(depth/2-.28),s<0?pi:0,r-l-.56,n),true)
      callback(face(x+s*((r-l)/2-.28),mid,s*pi/2,depth-.56,6),false)
    }
  }
  function band(l,r,y){
    const x=(l+r)/2,w=r-l
    box(y===second?pine:jade,x,y-.162,mid,w-.15,.198,depth-.15)
    box(gold,x,y-.047,mid,w-.04,.055,depth-.04)
    box(pine,x,y-.014,mid,w-.23,.025,depth-.23)
  }
  for(const [l,r] of [[west,213.2],[219.8,east]]){
    const x=(l+r)/2,w=r-l
    box(stone,x,street/2,mid,w,street,depth)
    box(ivory,x,3.028,mid,w-.21,.119,depth-.21)
    // 东排店面退至红线桥墩后，墩脚留在敞开的廊下。
    const a=l+(l===west?1.68:2.57),b=r-1.66
    box(deep,(a+b)/2,1.55,mid,b-a,2.86,depth-3.26)
    for(const s of [-1,1]){
      face((a+b)/2,mid+s*(depth/2-1.63),s<0?pi:0,b-a,2).shopfront()
      face(s<0?a:b,mid,s*pi/2,depth-3.26,6).shopfront()
    }
    band(l,r,second)
    box(ivory,x,(second+third)/2,mid,w-.96,third-second,depth-.96)
    perimeter(l,r,(f,front)=>{
      f.arcade(front)
      f.windows(second,third-second,false)
      f.piers(second,third-second,front)
    })
    band(l,r,third)
  }

  // 中街车洞全长净空 6.53 m。灯带齐平嵌在两侧，车道中间不落柱。
  const x=(west+east)/2,w=east-west
  box(ink,x,third+.144,mid,w-.23,.16,depth-.23)
  for(const side of [-1,1])box(light,216.5+side*2.64,third+.039,mid,.12,.078,depth-.09)
  for(const [lo,hi] of [[third,hall],[hall,top]]){
    if(!live||lo!==hall)box(ivory,x,(lo+hi)/2+.064,mid,w-.96,hi-lo-.166,depth-.96)
    else{
      // 上层北接过街廊，东接南北线站厅。两面墙都照实际通行宽度断开。
      const edge=StationEntry.wanxinli.greenWest
      for(const [x0,x1] of [[west,211],[217,east]]){
        const f=face((x0+x1)/2,north+.28,pi,x1-x0,Math.round((x1-x0)/3))
        f.windows(lo,hi-lo,true);f.piers(lo,hi-lo,true)
      }
      const windows=[
        face(east-.28,(edge.z1+south)/2,pi/2,south-edge.z1,5),
        face(west+.28,mid,-pi/2,depth-.56,6),
        face(x,south-.28,0,w-.56,7)
      ]
      for(const f of windows){f.windows(lo,hi-lo,true);f.piers(lo,hi-lo,true)}
      band(west,east,hi)
      continue
    }
    perimeter(west,east,(f,front)=>{
      f.windows(lo,hi-lo,lo===hall)
      f.piers(lo,hi-lo-.096,front)
    })
    band(west,east,hi)
  }

  // 东面红线墩中心约 (243.26,111.12)，拆分拱廊和窗台避开直径 1.66 m 的墩座。
  for(const [z0,z1,n] of [[north,110.18,4],[112.05,south,2]]){
    const f=face(243.3,(z0+z1)/2,pi/2,z1-z0-.46,n),len=z1-z0-.035
    f.part(stone,0,street/2,0,len,street,.486)
    f.arcade(true)
    f.part(pine,0,3.19,0,len,.208,.407)
    f.part(gold,0,3.335,0,len,.076,.444)
    f.part(ink,0,4.107,-.132,len,1.496,.117)
    f.part(jade,0,4.994,0,len,.305,.415)
    f.part(brass,0,5.172,0,len,.081,.458)
    f.piers(3.35,11.32,true)
    for(let i=0;i<n;i++){
      const u=(i+.5-n/2)*f.bay
      f.part(glass,u,9.91,-.128,f.bay-.27,9.4,.05)
      f.part(pine,u,9.8,-.04,.079,9.25,.104)
      f.arch(u,13.29,f.bay,1.239,.243)
      for(const k of [-2,-1,0,1,2])f.part(wood,u+.158*f.bay*k,4.115,.003,.081,1.51,.161)
    }
    f.part(jade,0,hall-.101,0,len,.217,.314)
    f.part(gold,0,hall+.036,0,len,.065,.353)
    f.part(pine,0,14.724,0,len,.237,.424)
    f.part(gold,0,14.862,0,len,.063,.482)
  }

  // 南面整跨门楣只在站厅之上收边，桥下保留南北线的进出与视线。
  const portal=face((east+243.05)/2,117.012,0,243.05-east,1)
  portal.arch(0,hall+.051,portal.bay,4.097,.28,.48)
  portal.part(pine,0,14.734,0,portal.bay,.248,.349)
  portal.part(gold,0,14.862,0,portal.bay,.067,.37)
  for(const s of [-1,1])portal.part(jade,s*7.34,13.486,.145,.126,2.173,.083)
}

if(typeof module!=='undefined')module.exports=wanxinliSouth;
