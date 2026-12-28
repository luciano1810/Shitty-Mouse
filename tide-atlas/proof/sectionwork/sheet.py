from pathlib import Path
from PIL import Image,ImageDraw
import os,sys,subprocess as sp,concurrent.futures as ft,io
here=Path(__file__).resolve().parent
out=here/sys.argv[1];out.mkdir(parents=True,exist_ok=True)
pages=[]
for line in sys.argv[2].split(','):
 L=list(map(int,line.split('-')));pages+=list(range(L[0],L[-1]+1))
w,n,r=map(int,sys.argv[3:6]);h=round(w*170/240);pdf=here/sys.argv[6]
if not pdf.exists()and pdf.name=='baseline.pdf':pdf=here.parents[2]/'output/pdf/潮湾市城市设计图册.pdf'
def render(i):
 b=sp.check_output(['pdftoppm','-f',str(i),'-l',str(i),'-singlefile','-cropbox','-scale-to',str(w),str(pdf)])
 im=Image.open(io.BytesIO(b));im.load()
 return im
with ft.ThreadPoolExecutor(5)as pool:
 for offset in range(0,len(pages),n*r):
  group=pages[offset:offset+n*r]
  canvas=Image.new('RGB',(n*(w+4),((len(group)+n-1)//n)*(h+5)),'#19353b')
  for j,im in enumerate(pool.map(render,group)):
   x=j%n*(w+4);y=j//n*(h+5)
   canvas.paste(im,(x+2,y+2))
  dest=out/('s'+str(group[0])+'.jpg');canvas.save(dest,quality=92);print(dest.name)
