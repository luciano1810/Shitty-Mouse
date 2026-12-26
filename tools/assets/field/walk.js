// views screenwalk-chapter=9200
// Native play from the east plaza hand-off. Setting up chapter 1 only uses
// the same two street shortcuts as story_checks. After that, no placement,
// jump pose, forced story variables or chapter methods.
{
  routes.screenwalk=()=>{
    const game=Chapter2Arcade,opening=OpeningScene,cinema=StoryRoutes.starlight;
    const b=CITY3D.getBuilding(cinema.id),openingDoor=BuildingDoors.threshold(b);
    const key=k=>{Tide.command(['key',k,true]);Tide.command(['key',k,false]);};
    const px=()=>rat.x/TILE,pz=()=>rat.y/TILE;
    const near=(x,z)=>Math.hypot(px()-x,pz()-z);
    const focus=()=>Interactions.scan();
    function move(x=0,z=0,fast=false){
      const f=C3.forward(),r=C3.right(),l=Math.max(.19,Math.hypot(x,z));
      Tide.command(['pad',(r.x*x+r.z*z)/l,-(f.x*x+f.z*z)/l,0,0,1/60,fast]);
    }
    let mark='',since=0,reached=false,airborne=0,jump=0,path=[],dist=0,lastX=0,lastZ=0,locked=false;
    const status=()=>[frames,mark,+G.t.toFixed(2),TideStory.chapter,game.stage,
      +px().toFixed(2),+pz().toFixed(2),G.inBuilding?.level,focus()?.t?.kind,+rat.jumpY.toFixed(2),path.length,!!I3.busy()];
    const picture=name=>{Tide.fieldShot='screenwalk-'+name;note('take '+name,status());};
    function set(id){
      mark=id;since=frames;path=[];locked=false;
      note('visit',status());
    }
    const visit=(site,kind)=>{
      for(const side of [0,1,-1,2,-2,3,-3,4])for(const r of [1.45,1.26,.98]){
        const a=Math.PI/4*side,x=site.x+Math.sin(a)*r,z=site.z+Math.cos(a)*r;
        CITYGAME.goto(x-.5,z-.5);rat.ang=-Math.PI/2-a;
        const q=focus();
        if(q?.reach&&q.t.kind===kind){key('KeyE');return true;}
      }
      return false;
    };
    function seek(x,z,reach=.34){
      if(near(x,z)<reach){move();return true;}
      if(!path.length){
        const raw=findPath(rat.x,rat.y,x*TILE,z*TILE,0,false,null,62000);
        path=raw?.map(q=>[q.x/TILE,q.y/TILE])||[];
        if(path.length&&near(x,z)<1.34)path=[];
        if(!path.length||Math.hypot(path.at(-1)[0]-x,path.at(-1)[1]-z)<1.36)path.push([x,z]);
      }
      while(path.length>1&&near(...path[0])<.302)path.shift();
      const run=near(x,z)>2.65&&!G.inBuilding;
      const goal=path[0];
      if(frames%54===0){
        if(near(lastX,lastZ)<.244){
          note('obstruction',[...status(),goal,rat.dazed,Capture.active()?.kind]);
          key('Space');
          if(path.length>1)path.shift();
          else path=[];
        }
        lastX=px();lastZ=pz();
      }
      move(goal[0]-px(),goal[1]-pz(),run);
      return false;
    }
    function offer(kind){
      const focusNow=focus();
      if(!focusNow?.reach||focusNow.t.kind!==kind)return false;
      move();key('KeyE');picture(kind);return true;
    }
    function shot(e,c,fov=59){look(e,c,fov);}
    function halt(reason){
      move();note('stopped',[...status(),reason,openingDoor]);
      check(!reason,'journey '+reason);
      Tide.fieldDone=true;
    }
    let takeoff=0,vanAt=null,cinAt=null,screenAt=null,projector,film=false;
    note('threshold',{openingDoor,cinema:cinema.id,hall:cinema.hall});
    set('home');
    drive=()=>{
      Tide.fieldShot='';
      if(Tide.fieldDone)return;
      rat.inv=200;
      if(Capture.active())key('Space');
      const f=frames-since,x=px(),z=pz(),y=G.inBuilding?CITYGAME.floorBaseY():0;
      const hall=cinema.hall;
      const {cx,cz,nx,nz}=openingDoor;
      const eye=[x+1.19,y+1.56,z+2.97],aim=[x,y+.419,z];
      shot(eye,aim);
      if(frames%145===0)note('progress',[...status(),path[0],game.van?.x/TILE,game.van?.y/TILE]);
      if(f>900&&!['chase','city'].includes(mark)||f>4900)return halt('timeout '+mark);
      if(mark==='home'){
        if(G.t>=1.19&&doPoop(0))set('booth');
      }else if(mark==='booth'){
        if((opening.home.ownerStormed||opening.home.ownerInRoom)&&visit(opening.BOOTH,'openingBooth'))set('square');
      }else if(mark==='square'){
        if(f>17&&!I3.busy()&&visit(opening.EAST_PLAZA,'openingPlaza'))set('start');
      }else if(mark==='start'){
        if(TideStory.chapter===2){
          picture('east');
          set('chase');
        }
      }else if(mark==='chase'){
        if(f===279||f===873)picture('run'+f);
        if(offer('ch2Tea'))return set('food');
        if(near(191.5,40.5)>2.29)seek(191.5,39.07);
        else move(191.5-x,40.5-z);
      }else if(mark==='food'){
        if(!game.van&&!I3.busy()&&!locked&&doPoop(0))locked=true;
        if(game.van){picture('broadcast');set('waitvan');}
      }else if(mark==='waitvan'){
        if(offer('ch2Van')||game.vanDone)return set('crash');
        const c=game.van;
        if(c&&near(c.x/TILE,c.y/TILE)<9){
          const vx=c.x/TILE,vz=c.y/TILE;
          shot([vx+4.86,.87,vz+3.14],[vx,1.46,vz]);
          if(!vanAt){vanAt=G.t;picture('rolling');}
          move(vx-x,vz-z);
        }else seek(180.87,36.21,.32);
      }else if(mark==='crash'){
        if(f===28)picture('truck');
        if(f>38&&game.vanDone&&!I3.busy())set('city');
      }else if(mark==='city'){
        if(f===571||f===1403)picture('runb'+f);
        if(seek(cx+nx*1.16,cz+nz*1.16,.354))set('entry');
      }else if(mark==='entry'){
        if(f===10)picture('entry');
        if(G.inBuilding){set('lobby');return;}
        const h=focus()?.t;
        if(h?.kind==='building'&&h.verb==='开门'&&!I3.busy())offer('building');
        if(f>28||!h)move(cx-x-nx*.878,cz-z-nz*.878);
      }else if(mark==='lobby'){
        const s=CITYGAME.current().plan.flight;
        if(f===22){note('stairs',s);picture('lobby');}
        if(seek(s.x-s.mid,s.front+.39,.176))set('climb');
      }else if(mark==='climb'){
        const s=CITYGAME.current().plan.flight;
        if(G.inBuilding.level>=hall.level){move();set('hall');return;}
        if(f===39)picture('steps');
        if(!CITYGAME.onStairs()||z>s.turn-.215&&!locked)move(s.x-s.mid-x,-1);
        else if(x<s.x+s.mid-.061){locked=true;move(1,0);}
        else move(s.x+s.mid-x,1);
      }else if(mark==='hall'){
        if(f===22)picture('hall');
        if(seek(hall.projX,hall.projZ+1.684,.266))set('machine');
      }else if(mark==='machine'||mark==='show'){
        const {projX:u,projZ:v,screenX:a,screenZ:c}=hall;
        projector=R3.scene.getObjectByName('story:exhibit:projector');
        const beam=R3.scene.getObjectByName('cinema:projection');
        if(!projector||!beam?.visible)return halt('no projected light');
        if(mark==='machine'){
          shot([u-1.09,y+1.61,v+.958],[u-.104,y+1.32,v+.057],46);
          if(f===6||f===34)picture('reel'+f);
          if(f===30)cinAt=projector.joints.reel1.rotation.x;
          if(f===42){move();key('Space');takeoff=G.t;set('show');}
          return;
        }
        if(rat.jumpY>airborne)airborne=rat.jumpY;
        if(rat.jumpY>=.20)jump++;
        if(f<26)shot([u+2.406,y+1.534,v-1.158],[x,y+1.03,z],62);
        else if(f<76)shot([u-1.082,y+1.71,v+.981],[u-.122,y+1.31,v+.073],45);
        else shot([a,y+1.422,c-4.24],[a,y+1.38,c],55);
        if([2,11,20,41,84,149,254,363].includes(f))picture('light'+f);
        if(f===43)film=projector.joints.reel1.rotation.x>cinAt;
        if(f>385&&TideStory.chapter>=3){
          reached=game.cinDone&&jump>4&&film;
          note('chapter3',{reached,airborne,jump,film,chapter:TideStory.chapter,elapsed:G.t-takeoff});
          halt(reached?'':'missing premiere');
        }
      }
    };
    report=()=>check(reached,'did not complete chapter 2');
  };
}
