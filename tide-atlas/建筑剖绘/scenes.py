"""剖切、视向和取景。坐标依各场馆建模基准，视轴由建筑指向观察者。"""
from model import *
import sys
scope=sys.argv[1:]
mode='--print' in scope
def pick(name):return name in scope or 'all'in scope
def printview(name,a,normal,ratio,pixels=2680,**kwargs):
 plot('cut_'+name,a,normal,ratio,pixels if mode else max(860,int(596*ratio)),q=2 if mode else 1,art=mode,**kwargs)
def Z(z):return (0,0,1,z)
def X(x):return (1,0,0,x)
def Y(y):return (0,1,0,y)
def NZ(z):return (0,0,-1,-z)
def NX(x):return (-1,0,0,-x)
def NY(y):return (0,-1,0,-y)

if pick('museum'):
 lib=load('museum')
 # 长轴剖切通过中央展厅，悬鲸和化石保持完整，独立于剖切面。
 bldg=choose(lib,[*range(5,14),*range(15,21)])
 specimens=choose(lib,[*range(21,31)])
 scene=join(notch(bldg,NZ(-.7),X(-15.5)),specimens)
 printview('museum',scene,(.34,.23,-1),1.965,ground=0)
if pick('civic'):
 lib=load('civic')
 body=choose(lib,[1,2,4,6,8,10])
 scene=notch(body,Z(4.22),NX(5.47))
 printview('civic',scene,(-.37,.248,1),.979,1970,ground=0)
if pick('police'):
 lib=load('police')
 body=choose(lib,range(8,18))
 scene=notch(body,Z(-.6),NX(10.5))
 printview('police',scene,(-.43,.263,1),1.65,ground=0)
if pick('tower')or pick('foot'):
 lib=load('tower')
 if pick('tower'):
  m=choose(lib,[10,12,13,14,19,20,21])
  base=cut(choose(lib,[9]),NY(135.29))
  flue=cut(choose(lib,[11]),Y(151.12))
  scene=notch(join(m,base,flue),Z(3.13),NX(5))
  printview('tower',scene,(-.53,.335,1),1.105,2000)
 if pick('foot'):
  m=choose(lib,[5,6,7,8,15,16])
  scene=notch(m,NZ(-4.44),X(-6.61))
  printview('foot',scene,(.58,.376,-1),1.14,1990,ground=0)
if pick('west')or pick('clock'):
 lib=load('west')
 if pick('west'):
  a=choose(lib,range(2,32))
  a=cut(a,X(24.2),Z(21.7),NX(-30),NZ(-23))
  scene=notch(a,NZ(-13.99),NX(.94))
  printview('west',scene,(-.45,.245,-1),1.224,2170,ground=0)
 if pick('clock'):
  a=choose(lib,range(19,32))
  scene=notch(cut(a,NY(26.4)),NZ(-9.24),X(-6.64))
  printview('clock',scene,(.44,.328,-1),1.095,1700)

if pick('bay'):
 lib=load('new')
 # 车站按纵轴截去远端路轨。建筑剖面保留两线共用的竖向交通。
 shell=choose(lib,[3,4,5,7,8,9,12,13,16])
 rail=choose(lib,[0,1,6,10,11,17])
 underground=choose(lib,[14,15])
 scene=join(notch(shell,NZ(-2.37),X(-22)),cut(rail,NZ(-11.6),Z(21.5)),cut(underground,NZ(-2.37)))
 printview('bay',scene,(.413,.214,-1),1.84,2760)
if pick('ward'):
 lib=load('hospital')
 m=choose(lib,[*range(30,40),42,43,44,45,46])
 scene=notch(m,Z(9.53),NX(17.59))
 printview('ward',scene,(-.52,.38,1),1.205,1950)
if pick('music'):
 lib=load('jing')
 m=choose(lib,[22,23,24,25])
 scene=notch(m,Z(-35.13),NX(159.46))
 printview('music',scene,(-.46,.34,1),1.74,2700,ground=0)
