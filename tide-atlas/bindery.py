"""书芯开本、页边与中文折行。尺寸以四分之一毫米为单位。"""
import re,math,functools
PT=72/25.4/4
BLEED=12
MEDIA=((960+BLEED*2)*PT,(680+BLEED*2)*PT)
CROP=(BLEED*PT,BLEED*PT,(BLEED+960)*PT,(BLEED+680)*PT)
BLEEDBOX=(0,0,*MEDIA)
def extend(x,y,w,h):
 # 只把贴边的版面延伸至出血区；不裁切文字与图例。
 l=BLEED+.25 if abs(x)<.01 else 0
 u=BLEED+.25 if abs(y)<.01 else 0
 r=BLEED+.25 if abs(x+w-960)<.01 else 0
 d=BLEED+.25 if abs(y+h-680)<.01 else 0
 return x-l,y-u,w+l+r,h+u+d
leading=set('“‘「『（〔【《〈')
trailing=set('，。、？！；：）〕】〉》」』％℃…°”’·,.!?)]%>—')
# 车次、小时、里程、人名与全角标点作为整体参与分行
splits=re.compile(r'(?:(?:[0-9A-Z]{1,5})(?:[./∶:][0-9]+)*(?: ?[km²m]+| ?[号次路席米层座点号楼组排间扇台])?|[a-zA-Z]+(?:[- ][a-zA-Z]+)*| +|.)')
def segment(t):
 parts=[]
 for k in splits.findall(t):
  if k==' ':
   if parts:parts[-1]+=k
  elif parts and (k[0] in trailing or parts[-1].rstrip()[-1]in leading):parts[-1]+=k
  else:parts.append(k)
 return parts
def compose(t,measure,n,w):
 # 对整段求断行代价，尽量在句读处换行，避免最后一行只剩一两个字。
 units=segment(t.strip())
 if not units:return []
 count=len(units);widths=[measure(u)for u in units]
 costs=[1e10]*count+[0];nxt=[0]*count
 for i in range(count-1,-1,-1):
  taken=0
  for j in range(i,count):
   taken+=widths[j];extra=measure(' ')*(len(units[j])-len(units[j].rstrip()))if units[j].endswith(' ')else 0
   gap=(w-taken+extra)/n
   if gap<-.016 and j!=i:break
   z=units[j].rstrip()[-1]
   if j==count-1:
    m=(taken-extra)/n
    penalty=0 if not i else (max(0,5.2-m)**2*3.8+max(0,3-m)**2*36)
   else:
    penalty=1+1.26*gap**2+(0 if z in '。，？！」》' else .45)
    if z in '了的与是把离在从和到往沿则共约':penalty+=.18
   cost=penalty+costs[j+1]+30
   if cost<=costs[i]:costs[i]=cost;nxt[i]=j+1
 out=[];i=0
 while i<count:
  j=nxt[i] or i+1;out.append(''.join(units[i:j]).strip());i=j
 return out
