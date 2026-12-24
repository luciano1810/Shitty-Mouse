// 烘焙网格和图集在两个脚本宿主间共用同一种字节表示。
function decodeBase64(b64){
  const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let pad=0;
  if(b64.endsWith('=='))pad=2;else if(b64.endsWith('='))pad=1;
  const len=(b64.length*3>>2)-pad;
  const bytes=new Uint8Array(len);
  const lut=new Uint8Array(128);
  for(let i=0;i<64;i++)lut[alpha.charCodeAt(i)]=i;
  for(let i=0,j=0;i<b64.length;i+=4){
    const a=lut[b64.charCodeAt(i)],b=lut[b64.charCodeAt(i+1)];
    const c=lut[b64.charCodeAt(i+2)],d=lut[b64.charCodeAt(i+3)];
    const n=(a<<18)|(b<<12)|(c<<6)|d;
    if(j<len)bytes[j++]=(n>>16)&255;
    if(j<len)bytes[j++]=(n>>8)&255;
    if(j<len)bytes[j++]=n&255;
  }
  return bytes;
}
