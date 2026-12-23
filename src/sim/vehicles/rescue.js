// 救援任务只决定何时减速、施救和离开。车道跟随、碰撞、转向由驾驶模块执行。
function rescueService({clock, buildingAt, ruined, horn, addText, douse}){
  const {dist} = CityMath;
  function clearSight(ax, az, bx, bz){
    const steps = Math.max(2, Math.ceil(dist(ax, az, bx, bz) / 1.5));
    for (let k = 1; k < steps; k++){
      const u = k / steps;
      const b = buildingAt(Math.floor(ax + (bx - ax) * u), Math.floor(az + (bz - az) * u));
      if (b && !ruined(b.id)) return false;
    }
    return true;
  }

  return function service(car,dt){
    // 救护车调度状态：使用完全正常的道路车流逻辑行驶，到达同高且视线无遮挡的晕倒路人附近时平稳刹停施救，随后重新并入车流驶离。
    let emergencyStopping = false;
    if (car.ambJob){
      const job = car.ambJob;
      if (car.effect?.crashed){
        if (job.state !== 'crashed'){
          job.state = 'crashed';
          addText(car.x * 40, car.z * 40 - 64, '救护车出事故了！救不了人了！', '#ff8e66', 16);
        }
      } else if (job.state === 'enroute'){
        const dTo = dist(car.x, car.z, job.tx, job.tz);
        const sameLevel = Math.abs((car.y || 0) - (job.base || 0)) < 2.2;
        if (sameLevel && dTo < job.minD) job.minD = dTo;
        if (sameLevel && !car.effect?.slipT && (dTo < 7.5 || (job.minD < 11.5 && dTo > job.minD + 0.35)) &&
            clearSight(car.x, car.z, job.tx, job.tz)){
          job.state = 'treating';
          job.stopT = 0;
          horn();
          addText(car.x * 40, car.z * 40 - 52, '救护车到了，让一让！', '#9fd8ff', 15);
        } else if (clock() - job.born > 36){
          car.ambJob = null;
        }
      } else if (job.state === 'treating'){
        if (car.speed > 0.35){
          emergencyStopping = true;
        } else {
          car.speed = 0;
          job.stopT += dt;
          if (job.stopT >= 2.2 && !job.helped){
            job.helped = true;
            const v = job.victim;
            if (v && !v.dead && (v.state === 'poopFaint' || v.state === 'poopBuried')){
              v.poopCoat = 0; v.headBuried = false; v.poopHits = 0; v.headPoopHits = 0;
              v.poopWillFaint = false; v.state = 'walk'; v.t = 0; v.fear = 0.2;
              v.bubble = { txt: '谢谢医生，差点被熏死了……', life: 2.6, max: 2.6 };
              addText(v.x, v.y - 42, '急救醒过来了！', '#9cf0b8', 16);
            } else {
              addText(car.x * 40, car.z * 40 - 48, '人呢？白跑一趟！', '#d8d0b8', 13);
            }
          }
          if (job.stopT >= 4.2) car.ambJob = null;
          return 'parked';
        }
      }
    }

    // 消防车调度状态：完全复用普通道路车流逻辑，沿路网正向驶抵火场、平稳停靠后高压水炮灭火（不隔楼穿墙喷水），随后正向驶离或沿马路掉头并入车流。
    if (car.fireJob){
      const job = car.fireJob;
      if (car.effect?.crashed){
        if (job.state !== 'crashed'){
          job.state = 'crashed';
          job.spraying = false;
          if (job.onCrash) job.onCrash(car);
          addText(car.x * 40, car.z * 40 - 64, '消防车出事故了！没法灭火了！', '#ff8e66', 16);
        }
      } else if (job.state === 'enroute'){
        const dTo = dist(car.x, car.z, job.tx, job.tz);
        if (dTo < job.minD) job.minD = dTo;
        if (car.speed < 0.35) job.stuckT = (job.stuckT || 0) + dt;
        else job.stuckT = 0;
        const onTarget = car.edge === job.targetEdge;
        const passedClosest = job.minD < 12.5 && dTo > job.minD + 0.25;
        const closeEnough = dTo <= 7.8 || (onTarget && dTo <= 9.6) || (dTo <= 12.2 && (car.speed < 0.9 || passedClosest));
        if (!car.effect?.slipT && closeEnough && Math.abs(car.y - (job.base || 0)) < 3.2 &&
            clearSight(car.x, car.z, job.tx, job.tz)){
          job.state = 'spraying';
          job.sprayT = 0;
          job.spraying = false;
          horn();
          addText(car.x * 40, car.z * 40 - 52, '消防车到位，开始高压灭火！', '#8ee6ff', 15);
        } else if ((clock() - job.born > 42) || job.stuckT > 12){
          job.state = 'timeout';
          job.spraying = false;
          if (job.onCrash) job.onCrash(car);
          car.fireJob = null;
        }
      } else if (job.state === 'spraying'){
        if (car.effect?.slipT > 0){
          job.spraying = false;
          job.state = 'crashed';
          if (job.onCrash) job.onCrash(car);
        } else if (car.speed > 0.35 && job.sprayT === 0){
          emergencyStopping = true;
        } else {
          car.speed = 0;
          job.sprayT += dt;
          job.spraying = job.sprayT >= 0.25 && job.sprayT < 5.5;
          if (job.sprayT >= 1.3 && !job.wet){
            job.wet = true;
            douse(job.tx, job.base || 0, job.tz, 2.8, 'street');
          }
          if (job.sprayT >= 4.0 && !job.safe){
            job.safe = true;
            douse(job.tx, job.base || 0, job.tz, 5.4, 'street');
          }
          if (job.sprayT >= 5.5){
            job.spraying = false;
            job.state = 'done';
            if (job.onDone) job.onDone(car);
            car.fireJob = null;
            car.fireLeave = { tx: job.tx, tz: job.tz, until: clock() + 35 };
          } else {
            return 'parked';
          }
        }
      }
    }
    return emergencyStopping ? 'brake' : 'drive';
  };
}
