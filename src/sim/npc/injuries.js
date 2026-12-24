// 进入死亡状态后退出抛飞、燃烧和步行，具体复岗与回收时间由角色决定。
function fatalInjury(n,cause,deadT,angle){
  n.dead=true;
  n.deadT=deadT;
  n.state='dead';
  n.deathKind=cause;
  n.deathAng=angle;
  n.vx=n.vy=n.t=0;
  n.onFire=n.launched=null;
  n.burning=n.burnT=0;
  n.charred=cause==='fire'||cause==='lightning'||n.charred===true;
}

function injuryResponse({policeTargets,disengage,wetness,light,localFire,touchingLevel,sound,casualty}){
  function burning(lists){
    let count=0;
    for(const list of lists)for(const e of list)if(e.onFire)count++;
    return count;
  }
  function ignite(ent, opts){
    if (!ent || ent.dead || ent.charred) return false;
    if (ent.onFire) return false;
    opts = opts || {};
    /* 雨里仍有概率点不着，但不再压制大半起火 */
    const wet = wetness(ent);
    if (wet > 0.55 && (opts.src || 'fire') !== 'blast' && Math.random() < wet * 0.35) {
      addText(ent.x, ent.y - 40, pick(['太湿了点不着', '嗤……', '雨太大了']), '#a8c8d8', 11);
      return false;
    }
    // 触火与爆炸使用原有的两种点燃条件。
    if((opts.src||'fire')==='fire'&&burning([G.npcs,G.cats,G.owners,policeTargets()])>=14)return false;
    const dur = opts.dur || rnd(2.6, 4.6);
    ent.onFire = { t: 0, dur: dur, max: dur, src: opts.src || 'fire', power: opts.power || 1 };
    ent.burnT = 0;
    ent.charred = false;
    ent.scorch = true;
    if(ent.role==='police')disengage(ent);
    /* 情绪与姿态：具体动画由 npc / rig-human / rig-cat 读 onFire 决定 */
    if (ent.state !== undefined && !ent.launched){
      if (ent.state !== 'burn' && ent.state !== 'dead') ent.state = 'burn';
      ent.t = 0;
    }
    if (ent.fear !== undefined) ent.fear = Math.max(ent.fear || 0, 2.6);
    if (ent.mood !== undefined) ent.mood = 3;
    if (ent.path) ent.path = [];
    if (ent.pathT !== undefined) ent.pathT = 0;

    light(ent,rnd(-5,5),rnd(-5,5),rnd(9,14));
    addText(ent.x, ent.y - 44, pick(['着火了！', '救命！', '啊啊啊——', '烫烫烫']), '#ffb060', 12);
    sound('ignite', { x: ent.x, y: ent.y, floor: ent.floor || 0 });
    return true;
  }
  function killEnt(ent,cause,opts={}){
    if(ent.dead)return false;
    const wasCat = !!(ent.def && ent.id);
    /* 主人有 houseId / box；NPC 也有 name/home/state，不能只靠 name 判断 */
    const wasOwner = !!(ent.houseId !== undefined || ent.box) && ent.kind === undefined && !ent.def;
    const respawn = (typeof opts.respawn === 'number')
      ? opts.respawn
      : (wasCat ? 16 : (wasOwner ? 999 : 13));
    fatalInjury(ent,cause,respawn,ent.deathAng||rnd(0,TAU));
    if(ent.role==='police')disengage(ent);
    casualty(ent,cause,wasCat,opts.quiet);
    return true;
  }
  function update(dt){
    G.fireContactT-=dt;
    const contact=G.fireContactT<=0;
    if(contact)G.fireContactT=.12;
    const policeList=policeTargets();
    const lists=[G.npcs,G.cats,G.owners,policeList];
    if(contact){
      const people=policeList.length?G.npcs.concat(policeList):G.npcs;
      const spreadGroups=[people,G.cats,G.owners];
      for (const list of spreadGroups){
        for (const src of list){
          if (!src.onFire || src.dead) continue;
          for (const dst of list){
            if (dst === src || dst.dead || dst.onFire || dst.charred) continue;
            if (Math.abs(dst.x - src.x) + Math.abs(dst.y - src.y) > 26 || !touchingLevel(src,dst)) continue;
            if (Math.random() < 0.16) ignite(dst, { src: 'fire' });
          }
        }
      }
    }
    if (contact && G.fires.length){
      for (const f of G.fires){
        if(f.sceneryOnly||f.life<=0)continue;
        const rad = (f.r || 18) * 1.7 + 12;
        for (const list of lists){
          for (const e of list){
            if (e.dead || e.onFire || e.charred) continue;
            if (dist(e.x,e.y,f.x,f.y)>rad || !localFire(e,f)) continue;
            if (Math.random() < 0.34) ignite(e, { src: 'fire' });
          }
        }
      }
    }

    for (const list of lists){
      for (const e of list){
        if (e.onFire && !e.dead){
          const f = e.onFire;
          /* 大雨能把人身上的火浇灭：烧到一半被雨救下来，只会熏黑 */
          const ew = wetness(e);
          if (ew > 0.52 && Math.random() < dt * ew * 1.25){
            e.onFire = null;
            e.burnT = 0;
            e.charred = false;
            if (e.state === 'burn'){ e.state = 'flee'; e.t = 0; }
            addText(e.x, e.y - 42, pick(['火被雨浇灭了', '嗤——', '命大']), '#cfe0ea', 11);
            burst(e.x, e.y, 10, '#e8f0f6', 120);
            sound('steam', { x: e.x, y: e.y });
            continue;
          }
          f.t += dt;
          e.burnT = f.t;
          /* 每 0.12s 在身上补一小团火；上限由 addFire 自己控制 */
          if (contact && Math.random() < 0.75){
            light(e,rnd(-7,7),rnd(-7,7),rnd(8,13));
          }
          if (f.t >= f.dur){
            killEnt(e, f.src === 'lightning' ? 'lightning' : 'fire', { quiet: false });
          }
        }
        /* 被烧死重生后清掉残留 */
        if (!e.dead && e.charred && !e.onFire){
          e.charred = false;
          e.deathKind = '';
          e.burnT = 0;
        }
        if(e.launched&&!e.dead&&!e.railFall)landActor(e,dt);
      }
    }
    return burning(lists);
  }
  return {ignite,killEnt,update};
}
