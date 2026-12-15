extends Node2D
# Original two-colour broadcast illustrations, drawn into the in-world TV.
const INK=Color("#112d46")
const DEEP=Color("#142439")
const SKY=Color("#2f7197")
const BLUE=Color("#5bc7d0")
const PAPER=Color("#fff6de")
const GOLD=Color("#ffca4d")
const RED=Color("#f45744")
var story: Dictionary={}
var clock=""
var reduced=false
var face=SystemFont.new()

func _ready() -> void:
	face.font_names=PackedStringArray(["PingFang SC","Noto Sans CJK SC","Microsoft YaHei","Hiragino Sans GB"])
	face.font_weight=800
	face.allow_system_fallback=true

func panel(x: float,y: float,w: float,h: float,tint: Color) -> void:
	draw_rect(Rect2(x,y,w,h),tint)

func letter(text: String,pos: Vector2,limit: float,px: int,tint: Color,align:=HORIZONTAL_ALIGNMENT_LEFT) -> void:
	while px>24 and face.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x>limit:
		px-=2
	draw_string(face,pos,text,align,limit,px,tint)

func shape(points: Array,tint: Color) -> void:
	draw_colored_polygon(PackedVector2Array(points),tint)

func disc(x: float,y: float,r: float,c: Color) -> void:
	draw_circle(Vector2(x,y),r,c,true,-1,true)

func illustration(kind: String,t: float) -> void:
	var bob=sin(t*TAU*2.)
	var angle=bob*.08
	draw_set_transform(Vector2(1076,345),0.)
	disc(0,0,150,SKY)
	draw_arc(Vector2.ZERO,157,t*TAU,t*TAU+PI*.84,48,BLUE,7.,true)
	for i in range(3):
		panel(-154-i*9,-28+i*31,72+i*7,7,BLUE)
	draw_set_transform(Vector2(1076+12*bob,345+8*bob),angle)
	match kind:
		"car","rail":
			if kind=="rail":
				panel(-101,-92,210,153,PAPER)
				panel(-99,10,205,23,RED)
				for i in range(3):
					panel(-88+65*i,-71,52,58,INK)
				panel(96,28,16,14,GOLD)
			else:
				shape([Vector2(-109,6),Vector2(-60,-58),Vector2(34,-58),Vector2(91,6)],GOLD)
				shape([Vector2(-84,2),Vector2(-50,-46),Vector2(25,-46),Vector2(67,2)],INK)
				panel(-123,0,247,58,GOLD)
				panel(-29,-78,51,21,PAPER)
				panel(-16,-48,9,50,GOLD)
				panel(97,10,27,17,PAPER)
			for x in [-71,71]:
				disc(x,62,31,DEEP)
				disc(x,62,14,PAPER)
		"air":
			shape([Vector2(-124,-50),Vector2(-99,-54),Vector2(-60,-29),Vector2(107,-66),Vector2(140,-55),Vector2(112,-34),Vector2(-91,9)],PAPER)
			shape([Vector2(-19,-17),Vector2(-48,75),Vector2(-12,68),Vector2(50,-32)],GOLD)
			disc(96,-48,7,INK)
		"person":
			draw_set_transform(Vector2(1076,345+8*bob),-.62-angle)
			disc(-8,-84,35,PAPER)
			panel(-39,-43,61,88,GOLD)
			for side in [-1.,1.]:
				draw_line(Vector2(5,-13),Vector2(side*110,-65+side*bob*40),PAPER,18,true)
				draw_line(Vector2(-9,34),Vector2(side*70,112),PAPER,23,true)
			panel(95,-99+bob*40,36,50,DEEP)
			disc(116,-88+bob*40,6,BLUE)
		"cat":
			shape([Vector2(-103,-7),Vector2(-93,-126),Vector2(0,-50),Vector2(94,-126),Vector2(103,-7)],GOLD)
			disc(0,2,102,GOLD)
			for side in [-1.,1.]:
				disc(side*43,-10,17,DEEP)
				disc(side*43-4,-15,6,PAPER)
				for y in [15,34]:
					draw_line(Vector2(side*49,y),Vector2(side*132,2*y-14),INK,7,true)
			disc(0,21,13,RED)
			disc(0,55,12,INK)
		"food":
			for i in range(3):
				var y=44-57*i
				var w=83-23*i
				panel(-w,y-31,w*2,62,GOLD)
				disc(-w,y,31,GOLD)
				disc(w,y,31,GOLD)
			disc(-26,-71,33,GOLD)
			disc(22,-94,19,GOLD)
			for side in [-1,1]:
				disc(side*31,-5,9,INK)
			draw_arc(Vector2(0,6),23,.1,PI-.1,20,INK,7,true)
		_:
			for i in range(4):
				var h=[93,194,151,108][i]
				panel(-106+i*55,86-h,50,h,PAPER if i%2 else GOLD)
				for j in range(3):
					panel(-98+i*55,95-h+j*24,34,11,SKY)
			panel(-127,82,255,10,BLUE)
	draw_set_transform(Vector2.ZERO,0.)

func _draw() -> void:
	if story.is_empty():
		return
	var t=0.0 if reduced else float(story.progress)
	var accent=RED if story.breaking else BLUE
	panel(0,0,1280,720,INK)
	for i in range(36):
		var h=45+(i*119)%139
		panel(i*39-fmod(t*78.,39.),589-h,35,h,Color("#1b405c"))
	panel(0,0,1280,122,DEEP)
	shape([Vector2.ZERO,Vector2(428,0),Vector2(375,122),Vector2(0,122)],accent)
	for i in range(3):
		draw_line(Vector2(28+i*21,90),Vector2(53+i*21,33),PAPER,13,true)
	letter("潮湾新闻",Vector2(114,86),265,62,PAPER if story.breaking else DEEP)
	letter("TIDE  BAY     /     01",Vector2(461,79),389,41,BLUE)
	disc(1057,62,12+2*sin(t*TAU*3.),RED)
	letter(clock,Vector2(1090,80),160,50,PAPER)
	illustration(story.kind,t)
	panel(48,180,12,59,accent)
	letter(story.tag,Vector2(83,227),202,46,GOLD)
	letter(story.place,Vector2(307,225),538,40,PAPER)
	var lines=String(story.headline).split("\n")
	var y=398 if lines.size()==1 else 355
	for line in lines:
		letter(line,Vector2(46,y),836,82 if lines.size()==1 else 73,PAPER)
		y+=91
	panel(0,566,1280,143,PAPER)
	panel(0,566,36,143,accent)
	letter(story.detail,Vector2(65,655),1164,55,DEEP)
	panel(0,709,1280,11,SKY)
	panel(0,709,1280 if reduced else 1280*t,11,GOLD)

