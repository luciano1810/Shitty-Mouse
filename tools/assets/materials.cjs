// Read the shipping vertex stream and paired PNGs. No renderer or generated samples.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {PNG}=require('pngjs');
const root=path.resolve(__dirname,'../..');
const source=path.join(root,'assets/source');
const weights=[[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]];
const linear=Array.from({length:256},(_,i)=>{
  const s=i/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
const channels=[.2126,.7152,.0722];

function materialRows(name){
  const asset=fs.readFileSync(path.join(root,'src/render/data',name+'.js'),'utf8');
  const page=JSON.parse(asset.slice(asset.indexOf('=')+1,asset.lastIndexOf(';')));
  const {width,height,slots}=page;
  const read=key=>PNG.sync.read(Buffer.from(page[key],'base64')).data;
  const color=read('color'),surface=read('surface');
  const sums=slots.map(()=>({area:0,mapped:0,texels:0,lum:0,normal:0,rough:0,ao:0,count:0}));
  for(const model of Object.values(page.models)){
    const {vertices,groups,data}=model.levels[0],raw=Buffer.from(data,'base64');
    const vertex=Array.from({length:vertices},(_,j)=>{
      const i=j*20;
      return [raw.readInt16LE(i)/4096,raw.readInt16LE(i+2)/4096,raw.readInt16LE(i+4)/4096,
        raw.readUInt16LE(i+13)/65535,raw.readUInt16LE(i+15)/65535,raw[i+17]/255,raw[i+18]/255,raw[i+19]/255];
    });
    const at=j=>vertex[raw.readUInt16LE(vertices*20+2*j)];
    for(const [slot,start,count] of groups){
      const m=slots[slot],r=sums[slot];
      for(let j=start;j<start+count;j+=3){
        const a=at(j),b=at(j+1),c=at(j+2);
        const cross=(u,v)=>(b[u]-a[u])*(c[v]-a[v])-(b[v]-a[v])*(c[u]-a[u]);
        const area=.5*Math.hypot(cross(0,1),cross(1,2),cross(2,0));
        if(area===0)continue;
        const texels=.5*Math.abs(cross(3,4))*width*height;
        r.area+=area;
        r.count++;
        if(texels>0){r.texels+=texels;r.mapped+=area;}
        for(const [s,t,u] of weights){
          const value=k=>a[k]*s+b[k]*t+c[k]*u;
          const x=Math.min(width-1,Math.floor(value(3)*width));
          const y=Math.min(height-1,Math.floor(value(4)*height));
          const i=(y*width+x)*4,q=area/weights.length;
          for(let k=0;k<3;k++)r.lum+=q*channels[k]*linear[color[i+k]]*m.color[k]*value(5+k);
          r.normal+=q*m.normal*Math.hypot(surface[i]/127.5-1,surface[i+1]/127.5-1);
          r.rough+=q*Math.max(.085,Math.min(.98,m.rough*surface[i+2]/255));
          r.ao+=q*(1-m.ao*(1-surface[i+3]/255));
        }
      }
    }
  }
  return sums.map((r,i)=>{
    const m=slots[i],mean=k=>r.area?(r[k]/r.area).toFixed(3):'—';
    const density=r.mapped?Math.round(Math.sqrt(r.texels/r.mapped)):'—';
    return [name+' / '+m.name,m.finish,r.count,density,mean('lum'),mean('normal'),mean('rough'),mean('ao'),
      m.metal,m.glow?.join(' / ')||'—'];
  });
}

const rows=fs.readdirSync(source).filter(f=>f.endsWith('.glb')).sort().flatMap(f=>materialRows(f.slice(0,-4)));
const result=[
  '# 共享材质通道与尺度', '',
  '第 73 项。由 `node tools/assets/materials.cjs` 从随游戏发布的 LOD0 三角面、底色图和线性表面图计算。'
  +'每个非退化三角形在重心和三个 0.6 / 0.2 / 0.2 重心坐标处取样，以三维面积加权。'
  +'密度为非零 UV 的总纹理面积除以对应模型平方米数后开方，单位为纹素/米。跨 UV 岛、重复贴图均按表面实际展开计入。', '',
  'Y 为 sRGB 线性化后乘顶点色与材质基色的相对亮度。N 为乘强度后的切线空间法线 XY 长度。'
  +'R 为干态粗糙度。AO 为施加强度后的遮蔽系数，越接近 1 越亮。M 和自发光来自材质槽。'
  +'本表使用原始尺寸和最高细节图的最近纹素，未叠加场景缩放、角色染色、灯光、雾、描边或远处的法线方差。', '',
  '|图集与材质槽|材质|面数|纹素/米|Y|N|R|AO|M|自发光 RGB|',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---|',
  ...rows.map(row=>'|'+row.join('|')+'|'), '',
  '轮组采用一张图集与原有实例批。轮毂取样粗糙度落在 66–104/255，胎壁与胎面为 186–224/255。'
  +'上表 wheels 的 M 是轮毂的上限，橡胶区通过线性表面页的 B 通道将金属度平滑减至 0。印刷品、灯罩和表盘的基色与发光分开。', '',
  '## 程序模型的同类表面', '',
  '下表对照 [共享纹理](../src/render/surfaces.js)、[材质提交](../src/render/submit/materials.js) 和 [场景着色](../shaders/surface.txt)。'
  +'程序表面以米为单位取样，移动件用局部坐标。底色来自顶点色和原有贴图，尺度对应标准比例。'
  +'表中的粗糙度为干态分支的设定值或范围，实际值继续受污迹、损伤、积水和高光抗锯齿影响。', '',
  '|材料|尺度与表面处理|粗糙度|对应实景|',
  '|---|---|---|---|',
  '|木材|256 纹素木纹页的绿通道，板缝每 0.22 米。图集木椅沿原 UV 纤维走向，不叠地板接缝|0.34–0.78|[柜体与书脊](art-review/people-books.jpg)|',
  '|金属|拉丝通道沿反向两轴重复 2.6 与 0.64 次/米，靠地面叠氧化斑和褪色|0.16–0.40，锈斑增粗|[设备近景](art-review/close-finishes.jpg)|',
  '|玻璃|按掠射角和天空方向反射，窗后空间、框边和遮挡由实物提供|0.09–0.18|[斜视](art-review/close-slanted.jpg)|',
  '|砖石|0.72 × 0.34 米错缝，依据视距过滤凹缝和阴面|0.50–0.94|[洞口和切面](art-review/close-structure.jpg)|',
  '|抹灰、混凝土|外墙 2.35 × 1.18 米，铺面 1.5 米，雨脚、板缝与墙脚分别计算遮蔽|0.50–0.94|[雨水](art-review/close-drop.jpg)|',
  '|塑料|共享微粒红通道，微浮雕约 0.56 毫米乘纹理偏差|0.56 ± 0.055|[清扫机外壳](art-review/close-fleet.jpg)|',
  '|橡胶|弱反光和细孔，潮湿时加深|0.76，湿时降至 0.54|[车轮](art-review/transport-saloon.jpg)|',
  '|布料|织纹通道沿经纬方向重复 3.7 与 3.4 次/米，绒向随观察角度变化，细节按像素覆盖衰减|干态基准 0.872|[沙发布面](art-review/close-velvet.jpg)|',
  '|陶瓷|低幅细孔、瓷胎和薄釉分离，随表面角度出现边光|0.19 ± 0.026|[厨卫](art-review/close-bath.jpg)|','',
  '图集每库共用一张 sRGB 底色和一张线性表面页。RG 储存法线，B 储存粗糙度，A 储存 AO。'
  +'金属度和自发光留在材质槽，三通道发光可独立染色。几何变形及换档保留材质编号。共享模型的接缝遮蔽在烘焙时写入顶点色，计入表中 Y，AO 列只计算图集通道。'
  +'程序做旧以区域为单位，靠墙遮蔽、受热变色与路面积水使用不同来源。见 [第 74–76 项](ART_PROGRESS.md) 和 [模型引用及复用](ART_INVENTORY.md)。',''
];
fs.writeFileSync(path.join(root,'docs/ART_MATERIALS.md'),result.join('\n'));
