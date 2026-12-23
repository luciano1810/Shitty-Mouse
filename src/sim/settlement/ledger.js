// 每局只建立一次。资产按实例抵扣，行为按类别归档，明细按名称汇总。
const Ledger=(()=>{
  function create(){
    return {recent:[],recentSeq:0,loss:0,latest:null,ledger:Object.create(null),paid:new WeakMap()};
  }

  function charge(p,key,kind,asset,price,label){
    // 连带物损不打折，按全额入账；同一辆车报废或同一栋楼坍塌时，抵扣已入账的打滑或破墙费用。
    const paid = asset ? p.paid.get(asset) || 0 : 0;
    const totalLoss = key==='carCrashes' || (key==='broken' && (kind==='building'||kind==='section'));
    const amount = Math.round(price) - (totalLoss ? paid : 0);
    if (amount<=0) return 0;
    if (asset) p.paid.set(asset,paid+amount);
    const item = p.ledger[key] ??= {count:0, amount:0, lines:Object.create(null)};
    item.count++;
    item.amount += amount;
    // 行为统计按事件累计，明细按物品列出。单价只在本行每笔实收都相同时显示。
    const line = item.lines[label] ??= {key,label,count:0,amount:0,unit:amount};
    if(line.unit!==amount)line.unit=null;
    line.count++;
    line.amount+=amount;
    return amount;
  }

  function recent(p,amount,label,indirect,chainN,now,livedTime){
    const entryLabel = (indirect?'连带':'')+label;
    p.latest = {amount, label:entryLabel, t:now};
    const topRecent = p.recent[0];
    if(topRecent && topRecent.label===entryLabel && topRecent.at!=null && now-topRecent.at<1.5){
      topRecent.amount += amount;
      topRecent.count = (topRecent.count || 1) + 1;
      topRecent.t = livedTime;
      topRecent.at = now;
      topRecent.big = true;
      topRecent.chain = Math.max(topRecent.chain || 1, chainN);
    }else{
      p.recent.unshift({
        ...p.latest, t:livedTime, at:now, id:++p.recentSeq, count:1,
        big:amount>=2000 || chainN>=2, chain:chainN
      });
      if(p.recent.length>4)p.recent.pop();
    }
  }
  return {create,charge,recent};
})();
