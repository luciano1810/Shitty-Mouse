"""从建筑模型读取三角面。平行投影由 cutprint.cpp 按实际几何逐像素求交。"""
import os,struct,json,math,subprocess as sp,collections,itertools,functools,csv
from pathlib import Path
import numpy as np
DIR=Path(__file__).resolve().parent
SOURCE=Path(os.environ.get('PROJECT',Path.cwd())).resolve()
BOOK=DIR.parent
INTER=Path(os.environ.get('TMPDIR_PRESS',BOOK/'proof'/'sectionwork')).resolve()
PLOTS=INTER/'art';PLOTS.mkdir(parents=True,exist_ok=True)
def read(name):return json.loads((BOOK/'data'/(name+'.json')).read_text())
def datafile(key):return INTER/(key+'.bin')
def rgb(c):
 if type(c)==str:return int(c.strip('#'),16)
 return c
def val(*a):return np.asarray(a,np.float32)
def unit(a):return a/max(1e-10,np.linalg.norm(a))
def camera(axis):
 n=unit(np.asarray(axis,np.float64))
 r=unit(np.cross([0,1,0],n));u=unit(np.cross(n,r))
 return np.array([r,u,n])
models={'new':'xinwancheng/xinwancheng','west':'wanxinli/wanxinli','jing':'jinghu/east/jinghu','museum':'museum/museum','hospital':'hospital/hospital','civic':'planning/gallery','police':'police/police','tower':'tvtower/tower'}
def load_glb(key):
 filename=SOURCE/'docs'/(models[key]+'.glb')
 with filename.open('rb')as f:
  assert f.read(4)==b'glTF';f.seek(12)
  size,what=struct.unpack('<II',f.read(8));doc=json.loads(f.read(size))
  size,what=struct.unpack('<II',f.read(8));raw=f.read(size)
 def array(i):
  q=doc['accessors'][i];v=doc['bufferViews'][q['bufferView']]
  tp={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[q['componentType']]
  m={'SCALAR':1,'VEC3':3,'VEC2':2}[q['type']]
  off=v.get('byteOffset',0)+q.get('byteOffset',0)
  return np.frombuffer(raw,tp,q['count']*m,offset=off).reshape(-1,m)
 def material(i):
  mat=doc['materials'][i];c=mat.get('name','').lstrip('#')
  col=mat['pbrMetallicRoughness'].get('baseColorFactor',[1]*4)
  try:
   if len(c)!=6:raise ValueError(c)
   code=int(c,16)
  except ValueError:
   def channel(x):return round(255*max(0,min(1,(1.055*x**(1/2.4)-.055 if x>.0031308 else 12.92*x))))
   code=(channel(col[0])<<16)+(channel(col[1])<<8)+channel(col[2])
  return code,0 if col[3]>=.96 else (2 if col[3]>.18 else 3)
 for i,node in enumerate(doc['nodes']):
  if 'mesh'not in node:continue
  name=node.get('name',str(i))
  if name in ('花枝鼠','机芯 · 扳手'):continue
  if any(k in node for k in ['translation','rotation','scale','matrix']):raise ValueError(name)
  chunks=[]
  for q in doc['meshes'][node['mesh']]['primitives']:
   verts=array(q['attributes']['POSITION'])
   tris=verts[array(q['indices']).reshape(-1,3)] if 'indices'in q else verts.reshape(-1,3,3)
   code,g=material(q['material'])
   chunks.append(make(tris,code,g))
  yield name,np.concatenate(chunks)
def make(triangles,col,finish=0):
 ar=np.empty((len(triangles),11),np.float32);ar[:,:9]=np.array(triangles).reshape(-1,9)
 ar[:,9]=rgb(col) if isinstance(col,(int,str))else col;ar[:,10]=finish
 return ar
def custom(file):
 assert datafile(file).exists(),f'请先导出 {file}'
 return np.fromfile(datafile(file),dtype='<f4').reshape(-1,11)
def load(key):
 if key in models:return dict(load_glb(key))
 src=custom(key)
 return {str(int(layer)):src[src[:,10]==layer]for layer in np.unique(src[:,10])}
def vtx(v):return v[:,:9].reshape(-1,3,3)
def xyz(v):return vtx(v).reshape(-1,3)
def bounds(v):
 vv=xyz(v)
 return np.r_[vv.min(0),vv.max(0)]
def info(name):
 a=load(name);print(name)
 for i,(k,t)in enumerate(a.items()):
  print(i,k,len(t),' '.join(f'{c:g}'for c in bounds(t).round(2)))
def join(*layers):
 return np.concatenate([v for v in layers if len(v)])
def choose(lib,group):
 keys=list(lib)
 return np.concatenate([lib[i if type(i)==str else keys[i]]for i in group])
def transform(ar,origin=(0,0,0),scale=(1,1,1),theta=0):
 pts=vtx(ar)
 pts*=np.array(scale,np.float32)
 if theta:
  c=math.cos(theta);s=math.sin(theta)
  pts[:]=(pts@val([c,0,-s],[0,1,0],[s,0,c]))
 pts+=np.array(origin,np.float32)
 return ar
if __name__=='__main__':
 import sys
 for name in sys.argv[1:]:info(name)


def cap(ts,n,color):
 """以剖平面内的两个坐标追踪被截断的闭合实体，并把其断面分解为梯形。
 无厚度的面（例如玻璃线和标示）不补虚构的实体。"""
 m=len(ts)
 if m==0:return []
 r=unit(np.cross(n,[0,1,0]if abs(n[1])<.85 else [0,0,1]))
 u=np.cross(n,r)
 pts=np.stack([ts@r,ts@u],axis=2)
 ks=np.rint(pts*5000).astype('int64')
 mkeys=ks[:,:,0]*10000000+ks[:,:,1]
 adjacency=collections.defaultdict(list);seen=set()
 for i,(a,b) in enumerate(mkeys.tolist()):
  if a==b:continue
  adjacency[a].append((b,i,False));adjacency[b].append((a,i,True))
 tris=[]
 for i,(a,b) in enumerate(mkeys.tolist()):
  if a==b or i in seen:continue
  starts=[ts[i,0]];seen.add(i);cur=b;prev=a
  while cur!=a:
   ways=[p for p in adjacency[cur]if p[1]not in seen]
   if not ways:break
   if len(ways)>1:ways.sort(key=lambda p:(p[0]==prev,abs(p[1]-i)))
   j,t,rev=ways[0];seen.add(t)
   starts.append(ts[t,int(rev)])
   prev,cur=cur,j
  if cur!=a or len(starts)<3:continue
  ring=np.array(starts,dtype='float64');coords=ring@u
  if len(coords)>850:continue
  ys=sorted(set(coords.round(5)))
  if len(ys)<2:continue
  cuts=[]
  prev=ring[-1];y0=round(float(coords[-1]),5)
  for p,y in zip(ring,coords):
   y=round(float(y),5)
   if abs(y-y0)>.000003:cuts.append((min(y,y0),max(y,y0),prev,(p-prev)/(y-y0),y0))
   prev=p;y0=y
  for low,high in zip(ys,ys[1:]):
   if high-low<.00003:continue
   mid=(low+high)*.5
   walls=[(p+(low-y)*d,p+(high-y)*d)for a,b,p,d,y in cuts if a<mid<b]
   if len(walls)%2:continue
   walls.sort(key=lambda i:(i[0]+i[1])@r)
   for (a,b),(c,d) in zip(walls[::2],walls[1::2]):
    tris.extend([(a,b,d),(a,c,d)])
 return make(tris,color,1) if tris else []
def split(ar,plane,color=0x183e44):
 """剖切平面 n·X = d。保留与法线方向相反的一侧。"""
 n0=val(*plane[:3]);n=unit(n0);offset=plane[3]/np.linalg.norm(n0)
 v=vtx(ar);dist=v@n-offset
 inside=dist<1e-6
 vcount=inside.sum(axis=1)
 out=[ar[vcount==3]];rings=[];clrs=[]
 for k in (1,2):
  mask=vcount==k
  if not np.any(mask):continue
  t=ar[mask];p=vtx(t)
  d=dist[mask];ix=np.argmax((inside[mask] if k==1 else ~inside[mask]),axis=1)
  I=np.arange(len(t))
  a=p[I,ix];b=p[I,(ix+1)%3];c=p[I,(ix+2)%3]
  def crossing(o,di):
   q=d[I,ix];return a+(o-a)*(q/(q-di))[:,None]
  B=crossing(b,d[I,(ix+1)%3]);C=crossing(c,d[I,(ix+2)%3])
  def form(i,j,k):return make(np.stack([i,j,k],axis=1),t[:,9],t[:,10])
  if k==1:out.append(form(a,B,C))
  else:out.extend([form(B,b,c),form(B,c,C)])
  if color is not None:
   keep=(t[:,10]!=2)&(t[:,10]!=3)
   rings.append(np.stack([B[keep],C[keep]],axis=1));clrs.append(t[keep,9])
 if color is not None and rings:
  line=np.concatenate(rings);codes=np.concatenate(clrs)
  for code in np.unique(codes):
   polys=cap(line[codes==code],n,color)
   if len(polys):out.append(polys)
 return np.concatenate(out)
def cut(ar,*planes,color=0x19393F):
 for cutplane in planes:ar=split(ar,cutplane,color)
 return ar
def trim(ar,*planes):
 return cut(ar,*planes,color=None)
def solid(ar,shades=None,alpha=None):
 if shades:
  for k,c in shades.items():ar[ar[:,9]==rgb(k),9]=rgb(c)
 if alpha:ar[np.isin(ar[:,9],[rgb(i)for i in alpha]),10]=2
 return ar
def image_data(geom,axis,ratio,margin=.046):
 mat=camera(axis)
 v=xyz(geom)@mat.T
 lo=v.min(axis=0);hi=v.max(axis=0);rect=hi-lo
 span=max(rect[0],rect[1]*ratio)/(1-2*margin)
 origin=(hi+lo)/2@mat
 return dict(origin=origin.tolist(),axis=mat[2].tolist(),span=float(span),ratio=ratio,items=len(geom),box=bounds(geom).tolist())
def plot(name,geom,axis,ratio=1.8,pixels=1180,margin=.04,shift=(0,0),zoom=1,ground=None,bg='F0F2E9',q=1,art=None):
 geom=geom[np.isfinite(geom).all(1)]
 info=image_data(geom,axis,ratio,margin)
 info['span']/=zoom
 info['origin']=(np.array(info['origin'])+np.array([shift[0],shift[1],0])@camera(axis)).tolist()
 pose=PLOTS/(name+'.json')
 pose.write_text(json.dumps(info,ensure_ascii=False,indent=1))
 if q<=0:return info
 fname=PLOTS/(name+'.tri')
 geom.astype('float32').tofile(fname)
 tool=INTER/'cutprint'
 ppm=PLOTS/(name+'.ppm')
 args=[tool,fname,ppm,pixels*q,round(pixels*q/ratio),info['span'],*info['origin'],*info['axis'],ground if ground is not None else -10000,bg]
 sp.run(list(map(str,args)),check=True)
 path=(BOOK/'plates'if art else PLOTS)/(name+'.jpg')
 sp.run(['magick',str(ppm),'-filter','Lanczos','-resize',str(pixels)+'x','-depth','8','-strip','-sampling-factor','4:4:4','-quality','96',str(path)],check=True)
 ppm.unlink();fname.unlink()
 print(name,len(geom),info['span'],path.name,flush=True)
 return info


def notch(m,face,cheek):
 """去除面向观察者的一角。两段剖切在折线相遇，后部不添隔墙。"""
 # Keep face<=0 or cheek<=0. Keep the cut caps only where both are absent.
 bottom=trim(split(m,face),tuple(-k for k in cheek))
 wing=split(m,cheek)
 return join(bottom,wing[wing[:,10]!=1],trim(wing[wing[:,10]==1],tuple(-k for k in face)))
def ensure(m,condition,draw):
 return join(m[~condition],draw(m[condition]))
