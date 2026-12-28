// Six original desktop pages share one atlas in every building. Mounted screen faces are
// bound to the physical display, so a broken monitor never leaves its picture suspended.
const skylineScreens=(()=>{
  const W=576,H=320;
  let shared;
  function desktop(){
    if(shared)return shared;
    const cv=inkCanvas(3*W,2*H),ink=cv.getContext('2d');
    const teal='#246c70',blue='#37689d',navy='#162d41',amber='#db9959',white='#f5f9f7';
    const rect=(color,x,y,w,h)=>{ink.fillStyle=color;ink.fillRect(x,y,w,h);};
    const label=(t,x,y,sz,color,weight=500)=>{
      ink.fillStyle=color;ink.font=weight+' '+sz+'px "PingFang SC",sans-serif';ink.fillText(t,x,y);
    };
    const dot=(col,x,y,r)=>{ink.fillStyle=col;ink.beginPath();ink.arc(x,y,r,0,Math.PI*2);ink.fill();};
    const line=(c,v,width=2)=>{
      ink.beginPath();ink.moveTo(...v[0]);for(const p of v.slice(1))ink.lineTo(...p);
      ink.strokeStyle=c;ink.lineWidth=width;ink.stroke();
    };
    const ring=(x,y,r,w,colors)=>{
      for(const [j,[a,b]] of [[0,.4],[.4,.7],[.7,.88],[.88,1]].entries()){
        ink.beginPath();ink.arc(x,y,r,a*6.283-1.55,b*6.283-1.589);
        ink.strokeStyle=colors[j];ink.lineWidth=w;ink.stroke();
      }
    };
    for(let i=0;i<6;i++){
      ink.save();ink.translate((i%3)*W,Math.floor(i/3)*H);
      const night=i===5,paper=night?'#172c3a':'#f0f5f6',fg=night?white:navy,
        sub=night?'#91b3c2':'#577081',grid=night?'#314856':'#ccdadd',mint=night?'#5addb2':teal;
      const names=['项目排期','季度简报','收件箱','业务台账','工作日历','运营概览'];
      const sections=['进度','文档','邮件','数据','日程','分析'];
      rect(paper,0,0,W,H);rect(navy,0,0,W,37);
      rect('#e4b575',16,11,6,15);rect('#83cfbf',25,6,6,20);rect('#f8f0df',34,15,6,11);
      label('潮湾办公',49,25,17,white,600);label(names[i],155,25,16,'#bed7dd');
      for(let j=0;j<3;j++)dot(['#68a0b2','#ffc677','#72c798'][j],519+j*17,18,4.4);
      const left=i===1||i===5?0:104;
      if(left){
        rect('#d6e3e8',0,37,left,H-37);
        for(let j=0;j<6;j++){
          const y=53+j*36;
          if(j===i)rect(teal,8,y-3,88,29);
          rect(j===i?white:'#71909d',18,y+6,9,9);
          label(sections[j],37,y+16,15,j===i?white:navy,600);
        }
      }
      if(i===0){
        label('项目排期',123,74,21,navy,600);
        for(let j=0;j<6;j++){
          const x=235+54*j,y=108+31*j;
          rect(grid,x,94,1,209);rect(grid,125,y,432,1);
          label('W'+(j+1),x+9,101,12,sub);
          label(['现场调研','资料整理','方案讨论','预算确认','内部评审','归档'][j],126,y+21,14,navy);
          rect([teal,blue,amber][j%3],x+5,y+9,[84,112,66,97,79,42][j],13);
        }
      }else if(i===1){
        rect('#d9e5e7',0,37,129,283);
        for(let j=0;j<3;j++){
          rect(j===0?teal:'#b4c5ca',12,52+j*85,104,67);rect(white,15,55+j*85,98,61);
          rect(j===1?blue:teal,23,65+j*85,52,6);
          for(let k=0;k<3;k++)rect('#b1c4ca',23,82+j*85+k*9,77-k*8,3);
        }
        rect('#ffffff',147,64,411,225);rect(teal,147,64,10,225);
        label('季度业务回顾',179,110,25,navy,650);label('经营简报    /    03',180,134,14,sub);
        ring(464,180,55,25,[teal,amber,blue,'#acd4c6']);
        label('100%',443,186,18,teal,600);
        for(let j=0;j<6;j++)rect(j===0?teal:'#adc3c9',181,166+j*14,172-(j%3)*25,5);
        rect(amber,180,264,48,4);label('03',519,273,13,teal);
      }else if(i===2){
        label('收件箱    8',124,75,20,navy,600);
        const rows=['本周项目进度','会议纪要','报表已更新','场地预约','部门排班','材料清单','下周计划'];
        for(const [j,title] of rows.entries()){
          const y=93+j*30;
          if(j===1)rect('#cde3de',115,y,450,30);
          dot([blue,teal,amber][j%3],137,y+15,7);
          label(title,158,y+20,14,navy);rect('#9aadb8',302,y+12,104+j%3*30,5);
          label((16-j)+' 时',510,y+20,13,sub);
          rect(grid,122,y+30,435,1);
        }
      }else if(i===3){
        label('部门业务台账',124,72,20,navy,650);rect(teal,121,88,438,27);
        for(let j=0;j<5;j++)label(['项目','数量','累计','同比','进度'][j],135+j*87,108,14,white);
        for(let j=0;j<8;j++){
          const y=116+j*23;
          if(!(j%2))rect('#dcebed',121,y,438,23);
          label('TB 0'+(j+1),135,y+16,13,sub);
          for(let a=1;a<4;a++){
            rect('#d2dde0',121+a*87,y,1,23);
            const value=37+(a*173+j*233)%631;
            label(a===3?(j%2?'−':'+')+(value%27)+'.2%':String(value),135+a*87,y+16,14,
              a===3?(j%2?'#af6844':teal):navy);
          }
          rect('#bdcdd3',482,y+8,62,8);rect(j===3?amber:teal,482,y+8,22+j*5,8);
        }
      }else if(i===4){
        label('本周日程',124,74,22,navy,600);
        for(let j=0;j<5;j++){
          const x=123+j*87;rect(grid,x,115,1,180);
          label(['周一','周二','周三','周四','周五'][j],x+19,105,15,sub);
          for(let k=0;k<2;k++){
            const y=126+80*k+(3*j+1)%5*6;
            rect(['#90cfc1','#c2d4ee','#f1c598'][(k+j)%3],x+4,y,77,35+12*(j%2));
            label(['例会','培训','评审','调研','汇报'][(j+2*k)%5],x+13,y+23,14,navy);
          }
        }
      }else{
        label('运营概览',18,68,22,white,650);
        for(const [j,title] of ['本季完成','本月新增','同比增长'].entries()){
          const x=18+j*184;
          rect('#223d50',x,81,170,61);rect(j===1?amber:mint,x,81,4,61);
          label(title,x+14,102,14,sub);label(['86.4%','2,481','+12.7%'][j],x+14,130,24,white,600);
        }
        for(let j=0;j<6;j++)rect(grid,23,172+j*24,336,1);
        for(let j=0;j<8;j++)rect(grid,23+48*j,172,1,120);
        const points=[267,252,257,239,249,230,207,227,219,229,214,189,198,176,181,165];
        line(amber,points.map((v,j)=>[23+22*j,279-j*4+13*Math.sin(j)]),3);
        line(mint,points.map((v,j)=>[23+22*j,v]),4);
        dot(mint,353,165,5);
        for(let j=0;j<8;j++){
          const h=24+9*j+13*Math.sin(j*2);
          rect(j===7?amber:'#65a5ba',389+j*21,292-h,12,h);
        }
        label('月度趋势',388,176,14,sub);
      }
      ink.restore();
    }
    const map=new THREE.CanvasTexture(cv);
    map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    shared=new THREE.MeshBasicMaterial({map,toneMapped:false});
    shared.__keep=true;shared.name='潮湾办公终端';
    return shared;
  }
  return function(group,p,owned,displays,preview){
    const pos=[],uv=[],indices=[],tags=[];
    for(const [i,{owner,quad}] of displays.entries()){
      const o=p.slots[owner];
      if(o.broken)continue;
      const page=(p.level+i)%6,base=pos.length/3;
      for(const [j,[x,y,z]] of quad.entries()){
        pos.push(x+p.site.x,y,z+p.site.z);
        uv.push((page%3*W+(j===1||j===2?W-2:2))/(3*W),
          1-(Math.floor(page/3)*H+(j<2?H-2:2))/(2*H));
      }
      indices.push(base,base+1,base+2,base,base+2,base+3);
      tags.push([o,base*3]);
    }
    if(!pos.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
    const mesh=new THREE.Mesh(g,desktop());mesh.name='ci3:skyline-screens';group.add(mesh);
    owned.geos.push(g);
    if(!preview)for(const [o,start] of tags)PartIndex.bind(o,g.attributes.position,start,start+12);
  };
})();
