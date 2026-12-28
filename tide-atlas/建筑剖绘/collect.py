"""从九座楼的楼板、住所和街道数据提取供排版使用的平面与投影尺寸。"""
from model import *
import sys
def get(path):return json.loads((INTER/(path+'.json')).read_text())
def persist(name,obj):
 (BOOK/'data'/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
db=get('nine')
ws=read('world')
records={b['id']:b for b in ws['bs']}
allkeys=set()
for k,b in db.items():
 levels=b['levels']
 b['roof']=b.pop('h')
 b['top']=float(round(float(bounds(custom('sky_'+k))[4]),2))
 for q in levels:
  q['title']=q['title'].replace('最终董事会 · ','').replace('婚宴厅 · 铁板工坊','铁板餐厅与宴会厅')
  for e in q['zones']:e['name']=e.get('name','').replace('最终董事会','会议室')
 for j in ['rise','open']:
  pose=get('art/'+j+'_'+k)
  b[j]={w:pose[w]for w in ['origin','axis','span','ratio']}
 a=records[b['id']];allkeys.add(a['id'])
 a.update(production='special',design='skyline',skyline=k,height=b['roof'],levels=[f['tag']for f in levels])
 a['boundary']=[[round(b['x']+x,4),round(b['z']+z,4)]for x,z in levels[0]['outlines'][0]]
persist('nine',db)
persist('world',ws)
persist('sky',[a for a in read('sky')if a['id']not in allkeys])
