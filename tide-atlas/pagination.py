from folio import *
parts='front places streets coaches trains heritage stations skyline lake civiclife horizonsea walks indexcity'.split()
def compile_(parts=parts):
 import importlib
 for k in parts:
  mod=getattr(importlib.import_module(k),k)
  before=len(P.jobs);mod()
  print(k,before+1,len(P.jobs),len(P.jobs)-before,'总地标',len(P.fronts))
if __name__=='__main__':compile_(sys.argv[1:] or parts)
