// 无归因的事故不计赔，浮字使用抵扣后的金额。
function bookIncident(key, kind, options){
  const amount = key && Claims.record(key, kind, options);
  return amount ? '+¥' + amount.toLocaleString('zh-CN') : '';
}
