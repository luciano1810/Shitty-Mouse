// 组合家具只提交候选位置。整组通过占地和可达检查后才写入格子。
const RoomFurnishing = (() => {
  'use strict';
  const {clamp}=CityMath;
  // 按用途成组试放，位置用房间可用范围的相对坐标表示。组内要留空的部分
  // （电视和沙发之间、桌椅间、床边）不能跨过隔断或被后来的家具挤占。
  function furnishing(p,r,rng){
    const item=(kind,x=0,y=0,w=1,h=1,access,flip=false)=>({kind,x,y,w,h,access,extra:flip?{flip}:null});
    const north=[0,-1],south=[0,1],east=[1,0],west=[-1,0];
    const enclosed=!!(p._rooms?.includes(r)||p._featureRooms?.some(f=>f===r&&f.feature));
    function overlapsOtherRoom(x,y,rw,rh){
      if(enclosed)return false;
      if(p._featureRooms?.some(f=>f!==r&&f.feature&&x<f.x+f.w&&x+rw>f.x&&y<f.y+f.h&&y+rh>f.y))return true;
      if(p._rooms?.some(rm=>rm!==r&&x<rm.x+rm.w&&x+rw>rm.x&&y<rm.y+rm.h&&y+rh>rm.y))return true;
      return false;
    }
    function near(u,v,list,gap=false,limit=5){
      let rw=0,rh=0;
      for(const o of list){rw=Math.max(rw,o.x+o.w);rh=Math.max(rh,o.y+o.h);}
      if(rw>r.w||rh>r.h)return null;
      const x0=r.x+Math.round((r.w-rw)*u),y0=r.y+Math.round((r.h-rh)*v);
      // 从首选墙面向外逐圈找空位，不在整个楼层里随机散摆部件。
      for(let d=0;d<=limit;d++)for(let i=-d;i<=d;i++){
        const x=x0+i;
        if(x<r.x||x+rw>r.x+r.w)continue;
        const step=d-Math.abs(i);
        for(let j=-step;j<=step;j+=step*2||1){
          const y=y0+j;
          if(y<r.y||y+rh>r.y+r.h)continue;
          if(overlapsOtherRoom(x,y,rw,rh))continue;
          if(gap){
            let empty=true;
            for(let b=y;b<y+rh&&empty;b++)for(let a=x;a<x+rw;a++)
              if(p.grid[b][a]==='#'||p.grid[b][a]==='X'||(gap==='private' && p.lanes[b*p.w+a])){empty=false;break;}
            if(!empty)continue;
          }
          const result=p._group(list.map(o=>({...o,x:x+o.x,y:y+o.y})));
          if(!result)continue;
          if(gap)for(let b=y;b<y+rh;b++)for(let a=x;a<x+rw;a++)
            if(p.grid[b][a]!=='X')p.lanes[b*p.w+a]=1;
          return result;
        }
      }
      return null;
    }
    const put=(kind,u,v,w=1,h=1,access,flip=false)=>near(u,v,[item(kind,0,0,w,h,access,flip)])?.[0];
    function markFinish(added,finish){
      if(!added||!added.length)return;
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const o of added){
        x0=Math.min(x0,o.x-p.x0);y0=Math.min(y0,o.y-p.y0);
        x1=Math.max(x1,o.x-p.x0+o.w);y1=Math.max(y1,o.y-p.y0+o.h);
      }
      (p.finishes ||= []).push({x:x0,y:y0,w:x1-x0,h:y1-y0,finish});
    }
    function kitchen(u=0,v=0){
      const cook=[item('fridge',0,0,1,1,south),item('sink',1,0,1,1,south),
        item('counter',2,0,1,1,south),item('stove',3,0,1,1,south)];
      // If the door and lift share the first corner, try the opposite
      // wall before shortening the kitchen. Keep all work surfaces usable.
      let run;
      for(const line of [cook,[cook[0],cook[1],cook[3]],cook.slice(0,2)]){
        run=near(u,v,line)||near(1-u,v,line)||near(.5,.5,line,false,r.w+r.h);
        if(run)break;
      }
      if(run){
        const a=run[0];
        (p.finishes ||= []).push({x:a.x-p.x0,y:a.y-p.y0,w:run.length,h:2,finish:','});
        if(run.length===2)put('stove',1-u,0,1,1,south);
        if(run.length<4)put('counter',1-u,0,1,1,south);
      }
      return run;
    }
    function lounge(u,v,full=false){
      const size=full?3:2;
      for(const d of [4,3]){
        const pair=near(u,v,[item('tv',0,0,2,1,south),item('sofa',0,d,size,1,north,true),
          item('rug',0,1,size,d-1)],true);
        if(pair){markFinish(pair,'r');return pair;}
      }
      return put('sofa',u,v,size,1,v<.5?south:north,v>=.5)||
        put('sofa',u,v,2,1,v<.5?south:north,v>=.5)||
        near(.5,.5,[item('sofa',0,0,2,1,south)],false,r.w+r.h);
    }
    function table(u,v,large=false){
      if(large && near(u,v,[item('diningtable',0,0,2,2)],true))return true;
      return near(u,v,[item('chair'),item('table',0,1),item('chair',0,2,1,1,null,true)],true,3);
    }
    function desk(u,v,width=2){
      const pair=near(u,v,[item('desk',0,0,width),item('chair',0,1,1,1,null,true)],true,3);
      if(pair && width===2)pair[1].seatX=pair[0].x+1;
      return pair;
    }
    // 整组提交，组内的净空也不能跨过门、主通道或已有物件的操作面。
    function seating(u,v,large=false){
      const seats=large?[item('sofa',0,0,3,1,south),item('coffee',0,2,2),
        item('armchair',0,4,1,1,north,true),item('armchair',2,4,1,1,north,true),
        item('planter',2,2)]:[item('sofa',0,0,2,1,south),item('coffee',0,2),
        item('armchair',1,3,1,1,north,true)];
      return near(u,v,seats,'private',2);
    }
    function waiting(u,v,wide=false){
      const length=wide?3:2;
      return near(u,v,[item('bench',0,0,length,1,south),item('planter',length,0)],true,2);
    }
    function conference(u,v,board=true){
      const table=[item('meeting',0,1,3),item('chair',0,0,1,1,north),
        item('chair',2,0,1,1,north),item('chair',0,2,1,1,south,true),item('chair',2,2,1,1,south,true)];
      if(board)table.push(item('whiteboard',0,4,3,1,north,true));
      return near(u,v,table,'private',2);
    }
    function deskPair(u,v,reverse=false){
      const deskY=reverse?1:0;
      const desks=[0,2].map(x=>({...item('workstation',x,deskY,2),extra:{front:reverse?-1:1}}));
      const chairs=[0,2].map(x=>item('chair',x,1-deskY,1,1,reverse?north:south,!reverse));
      const pair=near(u,v,[...desks,...chairs],'private',1);
      if(pair)for(let i=0;i<2;i++)pair[i+2].seatX=pair[i].x+1;
      return pair;
    }
    function bedroom(hotel=false,medical=false){
      const style=(p.seed+r.x+3*r.y)%3;
      const quiet=r.doorX==null?(rng()<.5?0:1):r.doorX-r.x<r.w/2?1:0;
      const far=r.side==='N'?0:1;
      const bedSide=style===1 && r.w>=8 && !medical?1-quiet:quiet;
      const double=!medical&&r.w*r.h>=37;
      let bed;
      if(double && r.w*r.h>=52)bed=put('bed',bedSide,far,3,2);
      bed ||= put('bed',bedSide,far,2,double?2:1)||put('bed',bedSide,far,2,1);
      if(!bed)return;
      const bedX=bed.x-p.x0;
      const besideRight=r.x+r.w-bedX-bed.w < bedX-r.x;
      bed.flip=besideRight;
      const headX=bedX+(bed.flip?bed.w-1:0),bedY=bed.y-p.y0;
      const freeSide=bed.flip?0:1;
      if(!medical)put('wardrobe',freeSide,0,r.w>=8?2:1,1,south);
      if(!medical||p.kit!=='门诊部')for(const y of [bedY-1,bedY+bed.h]){
        if(y>=r.y&&y<r.y+r.h&&p._place('nightstand',headX,y,1,1))break;
      }
      if(medical){
        put('sink',1-quiet,0,1,1,south);
        if(p.kit==='门诊部'){
          desk(1-quiet,.5);put('armchair',quiet,1-far);put('files',1-quiet,1);
        }else{
          if(r.w>=10||p.use==='emergency')put('bed',quiet,1-far,2,1);
          desk(1-quiet,.7,1);
          put('shelf',1-quiet,1,2);
        }
        return;
      }
      if(hotel){
        // 电视对床，行李架与小冰箱靠入口成组。床侧没有净空就不加茶座。
        const tvX=clamp((bedX-r.x+(bed.w-2)/2)/Math.max(1,r.w-2),0,1);
        near(tvX,1-far,[item('tv',0,0,2,1,far?south:north,!far)],false,1);
        desk(freeSide,style===2?far:.65,1);
        near(freeSide,1-far,[item('minibar',0,0,1,1,far?south:north,!far),item('luggage',1,0)],true,2);
        if(r.w*r.h>=48)near(freeSide,far,[item('armchair',0,0,1,1,south),item('coffee',1,0)],true,2);
      }else if(r.w*r.h>=52)desk(freeSide,.5);
      put('rug',1-freeSide,.55,Math.min(3,r.w-2),2);
    }
    function bathroom(){
      const back=r.side==='N'?0:1;
      (p.finishes ||= []).push({x:r.x,y:r.y,w:r.w,h:r.h,finish:','});
      // Two fittings share the wet wall, facing the open turning space.
      // Keep the centre free all the way from the door to the tub.
      const front=back?north:south;
      put('toilet',0,back,1,1,front,!!back)||put('toilet',0,back);
      put('basin',1,back,1,1,front,!!back)||put('basin',1,back);
      const tub=put('tub',0,1-back,2,1,back?south:north,!back);
      if(r.h>=6)put('washer',1,.5,1,1,south);
      if(tub)p._place('bathmat',tub.x-p.x0,tub.y-p.y0+(back?1:-1),2,1,{decal:true});
    }
    function classroom(subject=p.kit){
      put('whiteboard',.5,0,3,1,south);
      if(subject==='美术教室'){
        put('sink',0,0);put('cabinet',1,0,2);
        for(const u of [0,.5,1])near(u,.68,[item('easel'),item('barstool',0,1)],true,2);
        put('counter',.5,1,3,1,north,true);
        return;
      }
      if(subject==='幼儿活动室'){
        put('bookshelf',0,0,2);put('rug',.5,.6,3,2);
        put('boxes',1,0);put('bench',0,1,2);put('plantlittle',1,1);
        return;
      }
      if(['实验教室','科学教室'].includes(subject)&&r.w>=6){
        put('sink',0,0,1,1,south);put('cabinet',1,0,2);
        for(let j=1;j<=r.h-2;j+=3)for(const u of r.w>=9?[.08,.92]:[.5]){
          near(u,j/(r.h-2),[item('counter',0,0,3),item('barstool',0,1),item('barstool',2,1)],true,2)
            ||desk(u,j/(r.h-2));
        }
        put('locker',1,1);
        return;
      }
      if(['自习室','阅览教室'].includes(subject))for(const u of [0,1])put('bookshelf',u,1,2,1,north,true);
      const paired=(p.seed+r.x)%2 && r.w>=8;
      for(let j=1;j<=r.h-2;j+=3){
        for(let i=1;i<r.w-1;i++){
          if(paired?(i-1)%4>=2:(i-1)%3!==0)continue;
          if(r.doorX!=null && i+r.x>=r.doorX && i+r.x<=r.doorX+1)continue;
          near(i/(r.w-1),j/(r.h-2),[item('desk'),item('chair',0,1,1,1,null,true)],true,0);
        }
      }
      put('bookshelf',0,0,2);put('locker',1,0);
    }
    function loungeIsland(u,v,large=true){
      const set=large?[
        item('sofa',0,0,3,1,south),item('rug',0,1,3,1),
        item('coffee',0,2,2,1),item('planter',2,2,1,1),item('rug',0,3,3,1),
        item('armchair',0,4,1,1,north,true),item('armchair',2,4,1,1,north,true)
      ]:[
        item('sofa',0,0,2,1,south),item('rug',0,1,2,1),
        item('coffee',0,2,1,1),item('planter',1,2,1,1),
        item('armchair',0,3,1,1,north,true)
      ];
      const res=near(u,v,set,'private',3);
      if(res)markFinish(res,'r');
      return res;
    }
    function twinLounge(u,v){
      const res=near(u,v,[
        item('sofa',0,0,3,1,south),item('rug',0,1,3,1),
        item('coffee',0,2,2,1),item('plantbig',2,2,1,1),item('rug',0,3,3,1),
        item('sofa',0,4,3,1,north,true)
      ],'private',3);
      if(res)markFinish(res,'r');
      return res;
    }
    function framedWaiting(u,v,wide=true,flip=false){
      const bw=wide?3:2,acc=flip?north:south;
      return near(u,v,[item('planter',0,0),item('bench',1,0,bw,1,acc,flip),item('planter',1+bw,0)],true,3)||
        near(u,v,[item('bench',0,0,bw,1,acc,flip),item('planter',bw,0)],true,2);
    }
    function wallConsole(u,v,kind='sideboard',w=2,flip=false){
      const acc=flip?north:south;
      return near(u,v,[item('plantbig',0,0),item(kind,1,0,w,1,acc,flip),item('plantbig',1+w,0)],false,2)||
        near(u,v,[item(kind,0,0,w,1,acc,flip),item('plantbig',w,0)],false,2);
    }
    function readingNook(u,v,flip=false){
      const set=flip?[
        item('armchair',0,0,1,1,south),item('coffee',1,0,1,1),item('rug',0,1,3,1),
        item('bookshelf',0,2,2,1,north,true),item('plantbig',2,2,1,1)
      ]:[
        item('bookshelf',0,0,2,1,south),item('plantbig',2,0,1,1),item('rug',0,1,3,1),
        item('armchair',0,2,1,1,north,true),item('coffee',1,2,1,1)
      ];
      const res=near(u,v,set,'private',3);
      if(res)markFinish(res,'r');
      return res;
    }
    function exhibitIsland(u,v,kind='displayCase',flip=false){
      const set=flip?[
        item('bench',0,0,2,1,south),item('rug',0,1,2,1),item(kind,0,2,2,1,north,true)
      ]:[
        item(kind,0,0,2,1,south),item('rug',0,1,2,1),item('bench',0,2,2,1,north,true)
      ];
      const res=near(u,v,set,'private',3);
      if(res)markFinish(res,'r');
      return res;
    }
    function foyerRun(u,v,flip=false){
      const acc=flip?north:south;
      const res=near(u,v,[item('shoerack',0,0,2,1,acc,flip),item('coatrack',2,0,1,1)],false,3)||
        near(u,v,[item('cabinet',0,0,2,1,acc,flip),item('coatrack',2,0,1,1)],false,3);
      if(res)markFinish(res,',');
      return res;
    }
    function sideRun(side,v,kind,len=3){
      const acc=side===0?east:west,flip=side===1;
      return near(side,v,[item(kind,0,0,1,len,acc,flip)],false,2);
    }
    function wallDevice(type,u,v,flip=false,theme){
      const w=type==='coffeeCounter'?2:1;
      return near(u,v,[{kind:type,x:0,y:0,w,h:1,access:[0,flip?-1:1],device:{type,theme,flip}}],false,1);
    }
    return {near,put,table,desk,bedroom,bathroom,lounge,kitchen,classroom,seating,waiting,conference,deskPair,
      loungeIsland,twinLounge,framedWaiting,wallConsole,readingNook,exhibitIsland,foyerRun,sideRun,wallDevice,markFinish};
  }
  function furnishFeatureRoom(p,r,rng){
    const f=furnishing(p,r,rng);
    const back=r.side==='N'?0:1,flip=!!back,acc=back?[0,-1]:[0,1],opp=back?[0,1]:[0,-1];
    switch(r.kind){
      case 'pharmacy':
        f.put('sink',0,back,1,1,acc,flip);
        f.put('counter',.5,back,3,1,acc,flip)||f.put('counter',.5,back,2,1,acc,flip);
        f.put('fridge',1,back,1,1,acc,flip);
        f.put('cabinet',0,1-back,2,1,opp,!flip);
        f.put('shelf',1,1-back,2,1,opp,!flip);
        break;
      case 'triage':case 'security':
        f.desk(.25,back,2)||f.desk(.5,back,1);
        f.put('files',1,back,2,1,acc,flip)||f.put('files',1,back,1,1,acc,flip);
        f.put('locker',0,1-back,2,1,opp,!flip);
        f.put('cabinet',1,1-back,1,1,opp,!flip);
        break;
      case 'mailroom':
        f.put('locker',0,back,2,1,acc,flip);f.put('locker',1,back,2,1,acc,flip);
        f.put('counter',.5,.5,2,1,acc,flip);
        f.put('shelf',0,1-back,2,1,opp,!flip);f.put('boxes',1,1-back);
        break;
      case 'luggageRoom':
        f.put('shelf',0,back,3,1,acc,flip)||f.put('shelf',0,back,2,1,acc,flip);
        f.put('locker',1,back,2,1,acc,flip);
        f.put('luggage',0,1-back);f.put('luggage',.5,1-back);
        f.put('counter',1,1-back,2,1,opp,!flip);
        break;
      case 'cloakroom':
        f.put('locker',0,back,3,1,acc,flip)||f.put('locker',0,back,2,1,acc,flip);
        f.put('coatrack',1,back);
        f.put('counter',.5,1-back,2,1,opp,!flip);
        break;
      case 'meeting':
        f.conference(.5,.5,false)||(f.table(.5,.5,true),f.put('bookshelf',0,back,2,1,acc,flip));
        f.put('plantbig',1,back);
        break;
      case 'readingRoom':
        f.put('bookshelf',0,back,2,1,acc,flip);f.put('bookshelf',1,back,2,1,acc,flip);
        f.table(.5,.6,true)||f.desk(.5,.6,2);f.put('plantbig',0,1-back);
        break;
      case 'stock':
        f.put('shelf',0,back,3,1,acc,flip)||f.put('shelf',0,back,2,1,acc,flip);
        f.put('boxes',1,back);f.put('crate',0,1-back);
        f.put('counter',1,1-back,2,1,opp,!flip);
        break;
      case 'kitchen':
        f.kitchen(.5,back);f.put('freezer',1,1-back);
        f.put('shelf',0,1-back,2,1,opp,!flip);
        break;
    }
  }
  function bayRect(area,i,j,cols,rows){
    const x=Math.floor(area.w*i/cols),y=Math.floor(area.h*j/rows);
    return {x:area.x+x,y:area.y+y,w:Math.floor(area.w*(i+1)/cols)-x,h:Math.floor(area.h*(j+1)/rows)-y};
  }

  return {furnishing, bayRect, furnishFeatureRoom};
})();
if (typeof module !== 'undefined') module.exports = RoomFurnishing;
