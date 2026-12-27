// 民用时间由游戏步长推进。固定时刻仍累计 elapsed，运营系统沿用各自的时间源。
function createCityClock(settings){
  let hour=settings.start,seconds=0,days=0,revision=0;
  const secondsPerMinute=()=>settings.cycle/24;
  function advance(dt){
    if(!Number.isFinite(dt)||dt<=0)return false;
    seconds+=dt;
    if(!settings.cycle)return false;
    hour+=dt/(secondsPerMinute()*60);
    days+=Math.floor(hour/24);
    hour%=24;
    return true;
  }
  // 订阅日程的系统只需区分主动调时和自然跨日，无须各自推测时钟是否跳变。
  function setHour(h){hour=((h%24)+24)%24;revision++;}
  function reset(){
    days=seconds=0;
    setHour(settings.start);
  }
  const minute=(h=hour)=>Math.floor(h*60+1e-7)%1440;
  function clock(h=hour){
    const n=minute(h);
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  }
  function phase(h=hour){
    return h<5?'深夜':h<7?'日出':h<11?'上午':h<14?'正午':h<17?'午后':h<19?'日落':h<22?'夜晚':'深夜';
  }
  return {advance,setHour,reset,minute,clock,phase,settings,
    get revision(){return revision;},get secondsPerMinute(){return secondsPerMinute();},
    get hour(){return hour;},get elapsed(){return seconds;},get days(){return days;}};
}

const CityTime=createCityClock({start:9,cycle:12});
