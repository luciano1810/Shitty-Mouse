# 摄影联样，按成书裁切框校读。
from pathlib import Path
import sys,json,os
from PIL import Image, ImageDraw, ImageFont
here=Path(__file__).resolve().parent
A=here.parents[1]
manifest=json.loads((A/'proof'/'manifest.json').read_text())
views=[(p['page'],k,crop)for p in manifest['menu']for k,x,y,w,h,dpi,crop in p['views']if not k.startswith(('rise_','open_','cut_'))]
out=here/'sight';out.mkdir(exist_ok=True)
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',13)
for off in range(0,len(views),20):
 group=views[off:off+20]
 proof=Image.new("RGB",(1160,955),'#0c2328');pen=ImageDraw.Draw(proof)
 for j,(n,k,(x,y,w,h))in enumerate(group):
  u=290*(j%4);v=191*(j//4)
  with Image.open(A/'plates'/(k+'.jpg'))as a:
   W,H=a.size
   b=a.crop((round(x*W),round(y*H),round((x+w)*W),round((y+h)*H)))
   b.thumbnail((286,167));proof.paste(b,(u+145-b.width//2,v+84-b.height//2))
   pen.text((u+4,v+170),str(n)+'  '+k,font=font,fill='#f6e6bc')
 proof.save(out/(str(off//20)+'.jpg'),quality=94)
