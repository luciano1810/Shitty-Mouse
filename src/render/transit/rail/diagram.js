// The schematic fixes label positions only. Service order and interchanges come from the city.
const StationDiagram=(()=>{
  const cache=new WeakMap();
  function network(index){
    if(!cache.has(index))cache.set(index,Array.from(index.lines.values(),line=>({
      code:line.code,name:line.name,color:line.color,
      stops:line.stations.map(s=>({id:s.hubId,name:s.name,code:s.code}))
    })));
    return cache.get(index);
  }
  // [x, y, label offset x/y, alignment]. Coordinates are in the printed 5:4 panel.
  const layout={
    old:[83,324,0,-56],west:[235,324,40,46,'left'],central:[490,324,40,46,'left'],
    docks:[659,324,0,-56],'sail-west':[827,324,0,-56],sail:[940,437,41,0,'left'],
    marina:[940,535,41,0,'left'],tide:[705,770,43,0,'left'],
    market:[235,185,-42,0,'right'],banyan:[235,474,-42,0,'right'],
    harbor:[235,620,-42,0,'right'],village:[385,770,0,53],
    north:[490,185,42,0,'left'],mirror:[490,450,-42,0,'right'],
    bay:[705,665,-42,0,'right'],cape:[705,853,43,0,'left'],
    airport:[1060,655,0,56]
  };
  function paint(g,lines,here,w,h){
    const stations=new Map();
    for(const line of lines)for(const {id,name,code} of line.stops){
      if(!stations.has(id))stations.set(id,{name,codes:[]});
      stations.get(id).codes.push(code);
    }
    const current=stations.get(here),ink='#122f3c',paper='#fffef7',gold='#ffc744';
    const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args);};
    const disc=(color,x,y,r)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    };
    const text=(s,x,y,size,align='center',color=ink)=>{
      g.font='bold '+size+'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
      g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y);
    };
    g.save();g.scale(w/1200,h/960);g.textBaseline='middle';
    rect(paper,0,0,1200,960);
    rect(ink,0,0,1200,104);
    text('潮湾地铁',34,53,48,'left',paper);
    text('线路图',255,55,32,'left',paper);
    rect(gold,459,26,96,52);
    text('本站',507,53,32);
    text(current.name,577,53,43,'left',paper);
    text(current.codes.join(' / '),1163,54,34,'right',gold);
    g.lineWidth=17;g.lineJoin='round';g.lineCap='round';
    for(const {color,stops} of lines){
      g.beginPath();g.strokeStyle=color;
      stops.forEach(({id},i)=>{
        const [x,y]=layout[id];
        if(i)g.lineTo(x,y);else g.moveTo(x,y);
      });
      g.stroke();
    }
    const stop=(x,y,transfer,active)=>{
      if(active){disc(ink,x,y,35);disc(gold,x,y,31);}
      disc(ink,x,y,transfer?23:15);
      disc(paper,x,y,transfer?17:9);
      if(transfer)disc(ink,x,y,8);
    };
    for(const [id,{name,codes}] of stations){
      const [x,y,dx,dy,align]=layout[id];
      stop(x,y,codes.length>1,id===here);
      text(name,x+dx,y+dy,id===here?37:34,align);
    }
    stop(833,173,true,false);text('换乘站',873,174,29,'left');
    stop(1030,173,false,true);text('本站',1080,174,29,'left');
    rect('#e8eeec',0,895,1200,65);
    lines.forEach(({code,color,name},i)=>{
      const x=56+i*293;
      rect(color,x,904,55,46);text(code,x+27,929,33);
      text(name,x+71,930,32,'left');
    });
    g.restore();
  }
  return {network,paint};
})();
if(typeof module!=='undefined')module.exports=StationDiagram;
