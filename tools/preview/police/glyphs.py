"""Outline the two permanent fascia signs. Small replaceable signs stay in the viewer."""
import json
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

class Outline(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.paths = []
    def _moveTo(self,p):
        self.paths.append([p])
    def _lineTo(self,p):
        self.paths[-1].append(p)
    def _qCurveToOne(self,p1,p2):
        x,y=self.paths[-1][-1]
        for t in (.25,.5,.75,1):
            self._lineTo(tuple((1-t)**2*a+2*t*(1-t)*b+t*t*c for a,b,c in zip((x,y),p1,p2)))

result={}
for name,idx,chars in [('STHeiti Medium',1,'清岬警察局'),('Avenir Next',2,'POLICE')]:
    font=TTFont('/System/Library/Fonts/'+name+'.ttc',fontNumber=idx)
    glyphs=font.getGlyphSet()
    for char in chars:
        pen=Outline(glyphs)
        glyphs[font.getBestCmap()[ord(char)]].draw(pen)
        result[char]=pen.paths
print(json.dumps(result))
