"""《潮湾市 · 城市与建筑》全册。"""
from pagination import compile_,P,wd
def edition():
 (wd/'proof').mkdir(exist_ok=True)
 compile_()
 P.render(wd/'proof'/'final.pdf')
if __name__=='__main__':edition()
