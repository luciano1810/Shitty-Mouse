// Source artwork for the textures in ui/art. Layout and input live in Godot.
'use strict'
const fs=require('node:fs'),nodePath=require('node:path')
const palette={ink:'#172F2B',deep:'#0F322F',desk:'#16413C',sea:'#286558',mint:'#A8D3B6',paper:'#F7ECCA',pale:'#FFF6DA',kraft:'#D8B879',gold:'#FFCA46',red:'#B93425',tomato:'#FF664F',muted:'#52665B',line:'#B8B598',dark:'#102723'}
const {ink,deep,desk,sea,mint,paper,pale,kraft,gold,red,tomato,muted,line,dark}=palette
const CN="PingFang SC, Microsoft YaHei, Noto Sans CJK SC, Hiragino Sans GB, sans-serif", mono="Menlo, Consolas, monospace", heavy="Impact, DIN Condensed, Arial Black, sans-serif"
const heroes=['rat','capybara','hamster']
let count=0,extra=0
const rep=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function group(name,content,attrs=''){return `<g id="L${++count}-${esc(name.replaceAll(' ','-'))}" data-layer="${esc(name)}" ${attrs}>${content}</g>`}
const tr=(value,content)=>`<g transform="${value}">${content}</g>`
const at=(x,y,content)=>tr(`translate(${x} ${y})`,content)
const angle=(deg,x,y,content)=>tr(`rotate(${deg} ${x} ${y})`,content)
const rect=(x,y,w,h,c,r=0,edge='none',sw=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${edge}" stroke-width="${sw}" ${extra}/>`
const path=(d,c='none',edge='none',sw=0,extra='')=>`<path d="${d}" fill="${c}" stroke="${edge}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`
const ln=(x,y,X,Y,c,w=2,dash='')=>path(`M${x} ${y}L${X} ${Y}`,'none',c,w,dash?`stroke-dasharray="${dash}"`:'')
const circ=(x,y,r,c,e='none',w=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${e}" stroke-width="${w}"/>`
const oval=(x,y,rx,ry,c,e='none',w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${e}" stroke-width="${w}"/>`
const tx=(x,y,str,size=24,c=ink,weight=600,align='start',font=CN,spacing=0,extra='')=>`<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${c}" font-weight="${weight}" text-anchor="${align}" letter-spacing="${spacing}" ${extra}>${esc(str)}</text>`
const num=(x,y,s,size=20,c=ink,a='start',sp=0)=>tx(x,y,s,size,c,700,a,mono,sp)
const fat=(x,y,s,size=32,c=ink,a='start',sp=0)=>tx(x,y,s,size,c,900,a,CN,sp,`stroke="${c}" stroke-width="${size*.042}" paint-order="stroke"`)
const label=(x,y,s,size=20,c=ink,a='start',sp=1)=>tx(x,y,s,size,c,400,a,heavy,sp)
const img=(key,x,y,w,h=w*488/992,extra='')=>`<use xlink:href="#${key}" transform="translate(${x} ${y}) scale(${w/992} ${h/488})" ${extra}/>`
const fade=(v,content)=>`<g opacity="${v}">${content}</g>`
const hot=(name,act,x,y,w,h,content,attrs='')=>group(name,rect(x,y,w,h,'transparent')+content+rect(x,y,w,h,'none',3,'#60BDF4',4,'class="focus" opacity="0"'),`data-do="${act}" role="${act.startsWith('slide:')?'slider':'button'}" tabindex="0" aria-label="${name}" ${attrs}`)
const paths={
 arrow:'M3 12h18m-8-8 8 8-8 8',back:'M21 12H3m8-8-8 8 8 8',x:'M5 5l14 14M19 5 5 19',check:'M3 12l6 6L21 5',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 play:'M6 3l14 9-14 9Z',pause:'M6 4v16M17 4v16',add:'M4 12h16M12 4v16',minus:'M4 12h16',
 book:'M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14M5 9h3m-3 4h3m8-4h3m-3 4h3',
 gear:'M10 2h4l.7 2.9 2.1.9 2.7-1.4 2.1 3.5-2.2 2v4.2l2.2 2-2.1 3.5-2.7-1.4-2.1.9L14 22h-4l-.7-2.9-2.1-.9-2.7 1.4-2.1-3.5 2.2-2V9.9l-2.2-2 2.1-3.5 2.7 1.4 2.1-.9Z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 3',
 wind:'M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M2 16h10a3 3 0 1 1-3 3',
 map:'M2 5l7-3 7 3 6-3v17l-6 3-7-3-7 3ZM9 2v17m7-14v17',
 pin:'M12 22C10 20 4 14 4 9a8 8 0 0 1 16 0q0 5-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 alert:'M12 2 1 21h22ZM12 9v4m0 4v.1',bolt:'M14 1 4 14h7l-1 9 10-13h-7Z',
 heart:'M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6Z',
 bell:'M3 10v5h4l13 6V4L7 10H3M7 10v5m0 1 2 5h4l-1-3',
 cheese:'M2 12 13 4q6 1 9 8v8H2ZM2 12h20M14 9h1m-8 7h1m9 0h1',
 gut:'M8 2v5c0 4 3 3 4 0C14 1 22 4 21 12c-.4 5-6 10-11 7q-6-3-5 3H2c0-7 2-8 6-8Q4 11 5 2Z',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 sound:'M3 9h5l5-5v16l-5-5H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
 screen:'M2 3h20v14H2Zm10 14v4m-5 0h10',cam:'M2 6h13v12H2Zm13 4 7-4v12l-7-4Z',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5',
 stamp:'M3 21h18M4 17v-4h6C10 10 6 3 12 3s2 7 2 10h6v4Z',repeat:'M20 9A9 9 0 1 0 20 16M20 2v7h-7',
}
function ico(k,x,y,s,c=ink,w=2.1){
 let p=k==='paw'?oval(5,9,2.4,3.5,c)+oval(10,5,2.3,3.4,c)+oval(16,5.3,2.3,3.4,c)+oval(20.5,10.3,2.2,3.3,c)+path('M5 18Q12 4 19 18Q21 24 14 21Q12 20 9 21Q3 23 5 18Z',c):path(paths[k],['heart','bolt','play'].includes(k)?c:'none',c,w)
 return tr(`translate(${x} ${y}) scale(${s/24})`,p)
}
function defs(body,assets){
 let seed=85;const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 let flakes=rep(115,i=>`M${Math.floor(rand()*90)} ${Math.floor(rand()*90)}l${(rand()*1.6+.3).toFixed(1)} -.35`)
 const pat=(i,w,c)=>`<pattern id="${i}" width="${w}" height="${w}" patternUnits="userSpaceOnUse">${c}</pattern>`
 return `<defs>${Object.entries(assets).filter(([k])=>body.includes('href="#'+k+'"')).map(([key,val])=>`<image id="${key}" width="992" height="488" xlink:href="${val}"/>`).join('')}
 ${pat('deskgrid',54,path('M0 54V0H54','none','#6FA28E',1))}
 ${pat('grid',32,path('M0 32V0H32','none','#9EAD90',1))}
 ${pat('dust',90,fade(.19,path(flakes,'none','#725433',.9))+fade(.16,at(5,12,path(flakes,'none',pale,1))))}
 ${pat('dots',8,circ(2,2,1.55,ink)+circ(6,6,1.55,ink))}
 ${pat('cut',12,path('M-2 2 2-2M0 12 12 0M10 14 14 10','none',ink,3))}
 <filter id="sticker" x="-.2" y="-.2" width="1.4" height="1.4" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="erode" radius="1.6" result="clean"/><feMorphology in="clean" operator="dilate" radius="8" result="edge"/><feFlood flood-color="${pale}" result="white"/><feComposite in="white" in2="edge" operator="in" result="outline"/><feOffset in="outline" dy="5" dx="2" result="e"/><feMerge><feMergeNode in="e"/><feMergeNode in="outline"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 </defs>`
}
function brand(x,y,c=pale,s=1){
 return group('潮湾保险',tr(`translate(${x} ${y}) scale(${s})`,path('M26 2 49 10 47 33Q44 46 26 55Q8 47 5 33L3 10Z','none',c,4)+path('M5 26q8-7 21 0t21 0M7 35q8-7 19 0t18 0','none',c,3.4)+circ(26,15,4.5,c)+fat(66,27,'潮湾保险',28,c,'start',4)+num(67,48,'TIDE BAY INSURANCE',13,c)))
}
function seal(x,y,str,s=1,deg=-11,c=red){
 return group(str+' 印章',tr(`translate(${x} ${y}) scale(${s}) rotate(${deg})`,rect(-84,-34,168,68,'none',5,c,5)+rect(-77,-27,154,54,'none',2,c,1.8)+fat(2,str.length>3?11:13,str,str.length>3?31:37,c,'middle',str.length>3?3:6)+fade(.62,rect(-84,-34,168,68,'url(#dust)'))))
}
function quiet(x,y,w,title,act,k='back'){
 return hot(title,act,x,y,w,56,rect(x,y,w,56,paper,3,ink,2.5)+ico(k,x+18,y+15,26)+tx(x+56,y+36,title,22))
}
function clipWire(x,y){
 const d='M12 75V7C12-12 41-12 41 7v67c0 25-42 25-42 1V18C-1 5 19 5 19 18v50'
 return at(x,y,angle(7,18,36,at(2,3,path(d,'none','#4C4939',7))+path(d,'none','#BAAD90',5)+path(d,'none','#FFFBEC',1.8)))
}
function binder(x,y,n=7){
 return rep(n,i=>at(x,y+i*95,circ(0,0,9,ink)+ln(-46,3,0,3,'#81785D',9)+ln(-46,0,0,0,kraft,8)+ln(-46,-2,0,-2,pale,2)))
}


// 02  桌面、标题、选角
const points=a=>'M'+a.map(p=>p.join(' ')).join('L')
let deskMap=''
function surroundings(){
 if(!deskMap){
 let outline=CITY.land.map(a=>points(a)+'Z').join('')
 let roads=CITY.roads.filter(r=>r[0]&&r[1].length).map(r=>points(r[1])).join('')
 let viaduct=CITY.decks.filter(a=>a.length).map(points).join('')
 deskMap=tr('translate(-170 -154) rotate(-14 748 440) scale(1.62)',path(outline,'#1C4C44','#4A7760',3)+path(roads,'none','#356457',4)+path(viaduct,'none','#507464',2)+path(viaduct,'none',deep,1,'stroke-dasharray="8 7"'))
 }
 return group('底图 潮湾市印刷地图',rect(0,-extra,1600,900+2*extra,deep)+fade(.56,deskMap)+fade(.26,rect(0,-extra,1600,900+2*extra,'url(#deskgrid)'))+fade(.53,rect(0,-extra,1600,900+2*extra,'url(#dust)'))+rep(4,i=>at(i%2?1562:38,i>1?862:38,ln(-9,0,9,0,mint,1.8)+ln(0,-9,0,9,mint,1.8))))
}
function logo(compact=false){
 const chars=[...'鼠害理赔案']
 let shadow=(dx,dy,c,b)=>at(dx,dy,chars.map((v,i)=>angle([-5,3,-4,3,-3][i],68+126*i,75,tx(64+126*i,122+[0,-6,3,-4,0][i],v,124,c,800,'middle',CN,0,`stroke="${c}" stroke-width="${b}" stroke-linejoin="bevel" paint-order="stroke"`))).join(''))
 if(compact) return tr('rotate(-4 320 80) skewX(-5)',shadow(2,4,dark,17)+shadow(3,7,red,3)+shadow(0,0,pale,1.1))
 const tail=path('M7 106C-27 93-52 135-24 159S70 162 88 177C106 193 79 211 68 194','none',tomato,6)
 return group('鼠害理赔案 游戏标志',tr('translate(95 186) rotate(-4 320 80) skewX(-5)',tail+shadow(6,12,dark,6)+shadow(3,7,red,2.7)+shadow(0,0,pale,1.1)+path('M637 45l36-14-27 25M640 68l38 6-36 5M633 34l12-31-22 22',gold)+at(116,152,path('M-12 7 324 0l-7 51-332 4 8-20-11-6Z',gold)+label(154,43,'SHITTY MOUSE',43,ink,'middle',3)+rect(-2,7,316,42,'url(#dust)'))+angle(-5,545,170,seal(549,176,'待定损',.81,-2,tomato))))
}
function portrait(i){
 const k=heroes[i]
 const w=[555,590,555][i],x=[41,16,26][i],y=[103,77,86][i]
 let backdrop=rect(0,0,558,314,'#33756B')+fade(.34,rect(0,0,558,314,'url(#grid)'))+
 rep(11,j=>ln(0,10+j*30,j%2?20:35,10+j*30,mint,2))+
 rep(11,j=>ln(558,10+j*30,j%2?538:523,10+j*30,mint,2))+
 circ(294,151,133,'#F5B843')+fade(.20,circ(294,151,133,'url(#dots)'))+
 fade(.6,rep(5,j=>ln(36,38+60*j,522,38+60*j,mint,1,'5 9')))+
 num(45,32,'TB / 0'+(i+1),16,pale)+ico('paw',482,24,38,pale)
 let photo=at(38,99,backdrop+oval(289,258,[187,169,151][i],17,'#225449')+rect(0,0,558,314,'url(#dust)')+rect(0,0,558,314,'none',1,ink,3))
 let art=img(k,x,y,w,w*488/992,'filter="url(#sticker)"')
 let stamp=at(473,374,angle(-11,0,0,rect(-105,-27,210,54,pale,2,ink,3)+ico('paw',-88,-18,36,red)+fat(-34,10,'重点关注',28,red,'start',3)))
 return photo+art+stamp
}
const lineColors=['#B73726','#127A49','#245799','#72439A']
const mapNames=['主城','白帆岛','青岬岛']
const stopName=(x,y,n,anchor='middle')=>tx(x,y,n,26,ink,700,anchor,CN,0,`stroke="${pale}" stroke-width="8" paint-order="stroke"`)
const mapHeading=()=>fat(0,48,'潮湾市',44)+num(181,43,'TIDE BAY',21,muted)
const routeLegend=()=>rect(0,0,590,51,pale,3,ink,2)+CITY.rails.map(([code,n],i)=>at(13+i*142,10,circ(15,15,16,lineColors[i])+num(15,22,code,18,pale,'middle')+tx(43,22,n,20))).join('')
function causeMark(kind,x=705,y=155){
 const rim=circ(0,0,53,gold,ink,3)+circ(0,0,46,'none',ink,1.5)
 const feline=path('M-34-3L-33-35-14-21Q0-26 14-21L33-35 34-3C48 36-45 37-34-3Z',pale,ink,4)+
  path('M-28-25l10 9-10 4ZM28-25l-10 9 10 4Z',tomato)+
  path('M-21-6l12 3M21-6 9-3M0 6q-5 7-10 1M0 6q5 7 10 1','none',ink,3.5)+path('M-4 1H4L0 6Z',ink,ink,2)+
  path('M-25 3-44 0M-25 8l-18 6M25 3 44 0M25 8l18 6','none',ink,2.8)+
  path('M-13 19Q-6 26-10 36Q-15 46-27 36Q-32 31-27 29','none',red,3.5)
 const broom=angle(34,0,0,rect(-4,-40,8,52,kraft,3,ink,3)+path('M-15 0H15Q15 18 26 32L-26 32Q-15 17-15 0Z',pale,ink,3.5)+
  rect(-17,-3,34,12,red,3,ink,3)+path('M-12 32l4-14M0 32V21M12 32l-4-14','none',ink,2.5))+
  path('M-35-24l10 9M-18-34l1 13M-40-5l11 1','none',ink,3)
 const plate=d=>path(d,pale,ink,3.6),linework=d=>path(d,'none',ink,3),accent=d=>path(d,tomato,ink,3)
 const badges={
  cat:feline,broom,
  owner:angle(18,0,0,plate('M-22 30L-32-2Q-32-12-25-8L-17 1V-23Q-13-32-7-23V-5-32Q-2-40 4-32V-7-26Q9-33 14-25V-4-17Q20-23 24-15L22 11 13 30Z')+linework('M-17 1Q-3-1 2 12M-7-15V-6M4-16V-7M14-13V-4')+rect(-20,22,36,11,red,2,ink,3)),
  npc:angle(-19,0,0,plate('M-24-29H7V-2L29 8Q36 12 34 23H-26Z')+accent('M-26 15H34V24H-26Z')+linework('M-23-18H6M3 3L10-4M11 7L17 0M18 10L24 4M-37 30H34')),
  car:rect(-29,4,10,21,ink,3)+rect(19,4,10,21,ink,3)+plate('M-33 12V-4L-24-12-18-27H18L24-12 33-4V12Z')+accent('M-29-5H29V12H-29Z')+circ(-19,3,5,pale,ink,2)+circ(19,3,5,pale,ink,2)+linework('M-9 4H9M-24-12H24M-32-14H-24M32-14H24'),
  train:linework('M-14 15L-31 35M14 15L31 35M-23 28H23')+rect(-24,-34,48,54,pale,9,ink,4)+rect(-18,-21,36,20,sea,4,ink,3)+linework('M-7-28H7M0-20V-1')+circ(-13,10,5,tomato,ink,2)+circ(13,10,5,tomato,ink,2),
  explosion:accent('M-35 8L-16-5-30-29-5-19 10-40 15-15 39-19 25 4 39 14 11 18 3 39-8 19-32 29-22 11Z')+plate('M-13 5L-4-15 3-5 13-13 9 1 19 9-3 14Z'),
  lightning:plate('M-23-1C-41-1-39-26-21-23C-18-41 8-41 12-25C31-34 41-5 23-1Z')+accent('M-4-13H16L4 5H17L-14 39-6 15H-20Z'),
  vacuum:linework('M-15 0C-38-8-30-32-8-32S25-20 19-6L13 17')+rect(-34,-4,33,28,tomato,9,ink,3)+circ(-22,20,10,pale,ink,3)+circ(-22,20,4,ink)+plate('M18-15L26-12 16 17 27 21 28 28H-3L0 19 8 16Z'),
  agent:angle(38,0,0,rect(-4,3,8,39,red,3,ink,3)+oval(0,-13,24,25,pale,ink,4)+linework('M-20-25L12 7M-23-13L-3 9M-8-35L22-5M6-35L23-18M-23-10L2-35M-19 0L14-32M-12 7L20-25M0 10L23-13')),
  army:linework('M-10-24Q0-44 10-24')+rect(-30,-22,60,46,pale,3,ink,4)+linework('M-18-21V23M-6-21V23M6-21V23M18-21V23M-28 0H28')+rect(-10,-6,20,16,tomato,3,ink,3)+circ(0,2,3,ink),
  thrower:angle(23,0,0,linework('M0 3V-21M-39-8L-21 13M-40 6L-31 17')+path('M0-12Q-23-8-22-30Q-3-32 0-12Q-2-31 21-33Q24-13 0-12Z',mint,ink,3)+accent('M-23 0H23L16 31H-16Z')+rect(-27,-6,54,12,pale,2,ink,3)),
  time:circ(0,6,19,tomato,ink,3)+linework('M-38 8H38M-29 18H29M-15 28H15M0-22V-37M-19-13L-29-24M19-13L29-24M-24-3H-38M24-3H38')+rect(-19,10,38,6,gold)+rect(-11,20,22,6,gold),
  unknown:ico('alert',-30,-32,60)
 }
 return group(kind,at(x,y,rim+(badges[kind]||badges.unknown)))
}
const endings={owner:'被住户逮住',cat:'被家猫叼走',broom:'被扫把逮住',thrower:'被投掷者抓住',npc:'被路人踩扁',car:'被车碾过',train:'被列车撞倒',explosion:'卷入爆炸',lightning:'遭遇雷击',vacuum:'被吸尘器收走',agent:'被理赔员抓获',army:'被围捕归案',time:'天亮了'}
function library(assets){
 extra=0
 const wrap=(w,h,body,bg='')=>`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs(body,assets)}${bg?rect(0,0,w,h,bg):''}${body}</svg>`
 const result={
  'title':wrap(765,290,at(-36,-141,logo())),
  'stamp-closed':wrap(200,106,seal(100,53,'已理赔',1,-11,sea)),
  'stamp-denied':wrap(200,106,seal(100,53,'不予理赔')),
  'paper-clip':wrap(74,120,clipWire(13,12)),
 }
  extra=50
  const textures={title:result.title,paid:result['stamp-closed'],denied:result['stamp-denied'],clip:result['paper-clip'],
   brand:wrap(210,62,brand(3,3,'white')),desk:wrap(1600,1000,at(0,50,surroundings())),
   paper:wrap(180,180,rect(0,0,180,180,'url(#dust)')),
   rings:wrap(110,680,at(-120,-110,binder(183,154))),
   progress:wrap(200,106,seal(100,53,'受理中',1,-11,sea)),
   out:wrap(184,104,at(92,52,angle(-7,0,0,rect(-74,-29,148,58,'none',3,red,3.5)+rect(-68,-23,136,46,'none',2,red,1.4)+ico('paw',-55,-17,34,red)+fat(24,11,'出局',30,red,'middle',4))))}
  heroes.forEach((k,i)=>textures['photo_'+k]=wrap(634,356,at(0,-80,portrait(i))))
  for(const k of [...Object.keys(endings),'unknown'])textures['end_'+k]=wrap(112,112,causeMark(k,56,56))
  for(const k of [...Object.keys(paths),'paw'])textures['ic_'+k]=wrap(28,28,ico(k,2,2,24,'white'))
  // Transparent type sprites only. Godot places the labels on live station coordinates.
  const words=CITY.plates
  textures.map_type=wrap(720,Math.ceil(words.length/4)*52,words.map((n,i)=>at(i%4*180+90,Math.floor(i/4)*52+26,
    mapNames.includes(n)?fat(0,11,n,32,sea,'middle',4):n===words.at(-1)?label(0,10,n,28,deep,'middle',3):stopName(0,8,n))).join(''))
  textures.map_heading=wrap(350,64,at(4,0,mapHeading()))
  textures.map_legend=wrap(596,57,at(3,3,routeLegend()))
  textures.map_close=wrap(248,62,quiet(3,3,242,'关闭   M / Esc','back','x'))
  return textures
}

const loading=process.argv.includes('--loading')
const CITY=loading?null:require('./city.cjs')
if(loading){
  process.stdout.write(require('./loading-art.cjs')({palette,logo}))
}else{
  const assets={}
  for(const k of heroes){
    const image=fs.readFileSync(nodePath.join(__dirname,'../../ui',k+'.png'))
    assets[k]='data:image/png;base64,'+image.toString('base64')
  }
  process.stdout.write(JSON.stringify(library(assets)))
}
