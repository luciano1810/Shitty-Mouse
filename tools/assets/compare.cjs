// Compare one-channel changes against a repeated render of the unchanged view.
const {PNG}=require('pngjs');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const read=shot=>PNG.sync.read(readFileSync(path.join(process.argv[2],shot+'.png')));
const reference=read('detail');
function delta(shot,base=reference){
  const {data}=read(shot);
  let pixels=0,energy=0;
  for(let i=0;i<data.length;i+=4){
    const change=Math.max(Math.abs(base.data[i]-data[i]),Math.abs(base.data[i+1]-data[i+1]),
      Math.abs(base.data[i+2]-data[i+2]));
    if(change>8)pixels++;
    energy+=change*change;
  }
  const rms=Math.sqrt(energy/(data.length/4));
  console.log(shot,pixels,'changed pixels, rms',rms.toFixed(3));
  return {pixels,rms};
}
const control=delta('detail-again');
for(const channel of ['color','normal','roughness','ao']){
  const {pixels,rms}=delta('detail-no-'+channel);
  if(pixels<=control.pixels+80||rms<=control.rms)throw Error('No visible '+channel+' response above noise');
}

// 浮点变换的投影只应在像素边界上产生小量差异。两条路径都不出图也不能算通过。
const axle=read('axles-direct');
const diff=delta('axles-batch',axle);
let rubber=0;
for(let i=0;i<axle.data.length;i+=4)if(axle.data[i]<75&&axle.data[i+1]<75)rubber++;
if(rubber<3000||diff.pixels>rubber*.012)throw Error('Road and standalone wheel transforms disagree or are missing');
