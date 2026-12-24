// 行人、住户和猫共享冲击距离。汽水可击倒追兵，巨坨不打断已就座或滑倒的人。
function foodReactions({slide,dropFood,charge,floor,soda,sound}){
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function shock(p,fizz){
    const radius=TILE*(fizz?4:3.2);
    const units=fizz&&G.pursuit.map===MAP[G.floor]?G.pursuit.units:[];
    let count=0;
    for(const n of [...G.npcs,...G.owners,...units]){
      if(n.dead||n.floor!==G.floor||n.rail||n.altitude||n.role==='tank'||n.deckY!=null)continue;
      if(!fizz&&(n.seatMix||n.state==='slip'))continue;
      const d=distance(n,p);
      if(d>radius)continue;
      const a=Math.atan2(n.y-p.y,n.x-p.x),speed=fizz?clamp(420*(1-d/radius*.45),240,420):280;
      beginHumanSlip(n,fizz?2.1:1.7,Math.cos(a)*speed,Math.sin(a)*speed);
      n.ratIncidentUntil=G.t+(fizz?2.2:1.8);
      if(fizz){
        n.path=[];
        if(!n.role&&n.houseId===undefined)dropFood(n,12);
      }
      slide(n,p);count++;
    }
    for(const c of G.cats){
      if(c.dead||c.floor!==G.floor||c.rail||c.deckY!=null||!fizz&&c.slideT>0||distance(c,p)>radius)continue;
      beginCatSlide(c,fizz?.68:.55,Math.atan2(c.y-p.y,c.x-p.x),fizz?380:320);
      c.stun=fizz?1.6:1.4;c.ratIncidentUntil=G.t+(fizz?1.2:1);
      slide(c,p);count++;
    }
    return count;
  }
  function giant(p){
    const giantHits=shock(p,false);
    const fee=giantHits>0&&p.fromRat
      ? charge('foodGiantPoop',null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}})
      : '';
    addText(p.x,p.y-42,'核弹级超重巨坨！'+(fee?' '+fee:''),'#ffba42',22);
  }
  function flavor(s){
    if(G.t<s.nextSmell)return;
    s.nextSmell=G.t+.24;
    for(const p of G.poops){
      if(p.floor!==G.floor||p.deckY!=null||p.trail||p.grip<=0||distance(p,rat)>TILE*16)continue;
      if(p.type==='soda'&&!p.popped&&p.life>=1.2){
        p.popped=true;p.r*=1.65;p.smear=.75;
        burst(p.x,p.y,26,'#9cf4ff',240);
        ring(p.x,p.y,'#8cf0ff',10,145,.45);
        sound();
        soda(p);
        const launched=shock(p,true);
        const fee=launched>0&&p.fromRat
          ? charge('foodSodaBlast',null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}})
          : '';
        addText(p.x,p.y-42,launched>0?'汽水高压喷泉炸飞 '+launched+' 个！'+(fee?' '+fee:''):'汽水高压喷泉！','#8ef6ff',20);
      }
      if(p.type!=='durian')continue;
      const radius=TILE*Math.min(4.2,1.2+p.life*.95);
      if((p._gasFx||0)<=G.t){
        p._gasFx=G.t+.65;
        ring(p.x,p.y,'#90e848',10,radius,.52);
        burst(p.x,p.y,6,'#9ee858',85);
      }
      let gassed=0;
      for(const n of [...G.npcs,...G.owners]){
        if(!n||n.floor!==G.floor||n.dead||n.rail||n.airportStaff||n.seatMix||n.deckY!=null||
           distance(n,p)>radius||!lineOfSight(p.x,p.y,n.x,n.y))continue;
        n.stinkUntil=G.t+2.2;n.stinkFrom={x:p.x,y:p.y};
        n._durianHits=(n._durianHits||0)+1;
        gassed++;
        if(n.state!=='slip'&&n._durianHits>=2){
          // 毒气熏晕引发人群踩踏，胡乱冲撞摔倒！
          const a=Math.atan2(n.y-p.y,n.x-p.x)+(Math.random()-.5)*1.4;
          beginHumanSlip(n,2,Math.cos(a)*260,Math.sin(a)*260);n.path=[];
          n.ratIncidentUntil=G.t+2.1;n._durianHits=0;
          if(n.bubble===null||!n.bubble?.life)n.bubble={txt:pick(['谁带了榴莲？！好臭要晕了！','救命毒气弹！！','呕——腿软了！']),life:2.0,max:2.0};
          slide(n,p);
        }
      }
      for(const c of G.cats){
        if(c.dead||c.deckY!=null||c.rail||c.floor!==G.floor||distance(c,p)>radius||c.slideT>0)continue;
        const a=Math.atan2(c.y-p.y,c.x-p.x);
        beginCatSlide(c,.42,a,240);c.stun=1.1;
        gassed++;
      }
      if(gassed>=2&&!p._durianBilled&&p.fromRat){
        p._durianBilled=true;
        const fee=charge('foodDurianGas',null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}});
        addText(p.x,p.y-44,'榴莲毒气引发踩踏！'+(fee?' '+fee:''),'#a6f558',20);
      }
    }
  }
  return {giant,flavor};
}

function sizeStain(p,escaping,ground){
  // 满蓄且余料充沛时触发巨坨；轻点/低力度不再随机放大，保证大小与力度成正比。
  const fullCharge = !escaping && !p.pellet && p.runny >= .95 && rat.gut >= CFG.gutMax * .48;
  p.giant = fullCharge && ground && !G.inHole;
  if(p.giant)p.r*=1.45;
}
