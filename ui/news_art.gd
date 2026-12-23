extends Node2D
# Original editorial broadcast illustrations, drawn live for both indoor TVs
# and the 12-metre downtown Tide Bay News screen.
const INK=Color("#10263b")
const DEEP=Color("#122236")
const SKY=Color("#2a6a8f")
const BLUE=Color("#5bc7d0")
const PAPER=Color("#fff6de")
const GOLD=Color("#ffca4d")
const ORANGE=Color("#ff8438")
const RED=Color("#f04e3e")
const GREEN=Color("#4bd18c")
const NEON=Color("#7dff6b")
const GREY=Color("#8fa4b5")
const DARK=Color("#0a1522")
const WHITE=Color("#ffffff")

var story: Dictionary={}
var clock=""
var reduced=false
var face: Font

func _ready() -> void:
	var base=SystemFont.new()
	base.font_names=PackedStringArray(["PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei"])
	base.font_weight=800
	base.subpixel_positioning=TextServer.SUBPIXEL_POSITIONING_AUTO
	base.allow_system_fallback=true
	var v=FontVariation.new()
	v.base_font=base
	v.variation_embolden=0.14
	face=v

func panel(x: float,y: float,w: float,h: float,tint: Color) -> void:
	draw_rect(Rect2(x,y,w,h),tint)

func frame_box(x: float,y: float,w: float,h: float,tint: Color,thick: float=4.) -> void:
	draw_rect(Rect2(x,y,w,h),tint,false,thick)

func letter(text: String,pos: Vector2,limit: float,px: int,tint: Color,align:=HORIZONTAL_ALIGNMENT_LEFT,shadow:=false) -> void:
	while px>18 and face.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x>limit:
		px-=2
	if shadow:
		draw_string(face,pos+Vector2(2.5,2.5),text,align,limit,px,Color(0.03,0.06,0.10,0.85))
	draw_string(face,pos,text,align,limit,px,tint)

func shape(points: Array,tint: Color) -> void:
	draw_colored_polygon(PackedVector2Array(points),tint)

func disc(x: float,y: float,r: float,c: Color) -> void:
	draw_circle(Vector2(x,y),r,c,true,-1,true)

func pill(x: float,y: float,w: float,h: float,c: Color) -> void:
	var r=minf(w,h)*.5
	panel(x+r,y,maxf(0.,w-2.*r),h,c)
	disc(x+r,y+r,r,c)
	disc(x+w-r,y+r,r,c)

func star_burst(cx: float,cy: float,outer_r: float,inner_r: float,points_n: int,rot: float,c: Color) -> void:
	var pts: Array=[]
	for i in range(points_n*2):
		var a=rot+float(i)*PI/float(points_n)
		var r=outer_r if i%2==0 else inner_r
		pts.append(Vector2(cx+cos(a)*r,cy+sin(a)*r))
	shape(pts,c)

func draw_cat_head(cx: float,cy: float,r: float,body_col: Color,t: float,grumpy: bool=false) -> void:
	shape([Vector2(cx-r*.92,cy-r*.1),Vector2(cx-r*.85,cy-r*1.18),Vector2(cx-r*.12,cy-r*.55)],body_col)
	shape([Vector2(cx+r*.92,cy-r*.1),Vector2(cx+r*.85,cy-r*1.18),Vector2(cx+r*.12,cy-r*.55)],body_col)
	shape([Vector2(cx-r*.72,cy-r*.28),Vector2(cx-r*.68,cy-r*.92),Vector2(cx-r*.25,cy-r*.52)],RED)
	shape([Vector2(cx+r*.72,cy-r*.28),Vector2(cx+r*.68,cy-r*.92),Vector2(cx+r*.25,cy-r*.52)],RED)
	disc(cx,cy,r,body_col)
	# Stripes
	for i in range(-1,2):
		panel(cx+i*r*.22-r*.05,cy-r*.92,r*.10,r*.32,ORANGE if body_col==GOLD else DEEP)
	for side in [-1.,1.]:
		disc(cx+side*r*.38,cy-r*.08,r*.15,DEEP)
		disc(cx+side*r*.38-r*.04,cy-r*.12,r*.05,WHITE)
		if grumpy:
			draw_line(Vector2(cx+side*r*.16,cy-r*.18),Vector2(cx+side*r*.58,cy-r*.30),DEEP,6.,true)
		for wy in [0.12,0.28]:
			draw_line(Vector2(cx+side*r*.48,cy+r*wy),Vector2(cx+side*r*1.15,cy+r*(wy+.08)),INK,4.,true)
	disc(cx,cy+r*.16,r*.10,RED)
	if grumpy:
		draw_line(Vector2(cx-r*.22,cy+r*.42),Vector2(cx+r*.22,cy+r*.42),INK,5.,true)
	else:
		draw_arc(Vector2(cx-r*.12,cy+r*.32),r*.13,.1,PI-.1,12,INK,4.,true)
		draw_arc(Vector2(cx+r*.12,cy+r*.32),r*.13,.1,PI-.1,12,INK,4.,true)

func draw_mouse_silhouette(cx: float,cy: float,s: float,tint: Color) -> void:
	disc(cx,cy,26.*s,tint)
	disc(cx-24.*s,cy-18.*s,15.*s,tint)
	disc(cx+10.*s,cy-22.*s,14.*s,tint)
	disc(cx+26.*s,cy+2.*s,14.*s,tint)
	disc(cx+38.*s,cy+2.*s,5.*s,RED)
	disc(cx+18.*s,cy-5.*s,4.*s,WHITE)
	draw_arc(Vector2(cx-34.*s,cy+8.*s),20.*s,-PI*.3,PI*.7,14,tint,5.*s,true)

func draw_scene(scene_id: String,kind: String,t: float,breaking: bool) -> void:
	# Framed live broadcast footage window on the right side (484x392)
	var vx=762.0
	var vy=148.0
	var vw=482.0
	var vh=392.0
	var cx=vx+vw*.5
	var cy=vy+vh*.5
	var bob=sin(t*TAU*2.)
	var pulse=.5+.5*sin(t*TAU*4.)
	var sway=sin(t*TAU)

	# Outer monitor housing & backdrop
	var bg_top=Color("#3a1216") if breaking else Color("#183c59")
	var bg_bot=Color("#1c0c14") if breaking else Color("#0f273c")
	panel(vx,vy,vw,vh,bg_bot)
	panel(vx,vy,vw,vh*.62,bg_top)
	# Subtle studio grid lines
	for gx in range(1,6):
		panel(vx+gx*(vw/6.),vy,1.5,vh,Color(WHITE,.05))
	for gy in range(1,5):
		panel(vx,vy+gy*(vh/5.),vw,1.5,Color(WHITE,.05))

	# Draw custom animated illustration centered at (cx, cy)
	draw_set_transform(Vector2(cx,cy),0.)
	match scene_id:
		"pigeon_mayor":
			# Commuter podium + deadpan pigeon with necktie & briefcase & stolen croissant
			panel(-220,90,440,95,Color("#1c4d6e"))
			panel(-115,65,230,115,GOLD)
			panel(-98,84,196,76,DEEP)
			letter("08:00 准点",Vector2(-86,136),176,34,GOLD)
			# Pigeon body
			draw_set_transform(Vector2(cx,cy+bob*8.),bob*.04)
			disc(-8,12,56,GREY)
			disc(-24,-55,34,GREY)
			shape([Vector2(30,-5),Vector2(98,-32),Vector2(86,25),Vector2(28,36)],Color("#6c8194"))
			# Beak holding golden croissant
			shape([Vector2(-54,-56),Vector2(-95,-46),Vector2(-52,-38)],ORANGE)
			draw_arc(Vector2(-105,-34),24.,PI*.1,PI*1.1,16,GOLD,15.,true)
			# Deadpan eye
			disc(-34,-60,11,WHITE)
			disc(-37,-60,5,DARK)
			panel(-46,-73,24,8,GREY)
			# Red necktie
			shape([Vector2(-24,-22),Vector2(-10,-22),Vector2(-4,32),Vector2(-17,48),Vector2(-30,32)],RED)
			# Briefcase
			panel(42,16,74,52,Color("#5c3a21"))
			frame_box(42,16,74,52,GOLD,4.)
			panel(64,6,30,12,GOLD)
			# Medal ribbon
			disc(-84,-105,28,RED)
			disc(-84,-105,19,GOLD)
			letter("★",Vector2(-97,-94),30,28,RED)
		"cat_council":
			# Official wooden desk + chubby orange tabby behind desk + red stamp
			panel(-225,52,450,130,Color("#6b4428"))
			panel(-225,42,450,20,Color("#96643c"))
			draw_set_transform(Vector2(cx,cy-18.+bob*6.),bob*.03)
			draw_cat_head(0,0,76,GOLD,t,false)
			# Glasses
			frame_box(-52,-24,44,32,DEEP,5.)
			frame_box(8,-24,44,32,DEEP,5.)
			draw_line(Vector2(-8,-8),Vector2(8,-8),DEEP,5.)
			draw_set_transform(Vector2(cx,cy),0.)
			# Nameplate
			panel(-90,78,180,54,PAPER)
			frame_box(-90,78,180,54,RED,4.)
			letter("居委会主任",Vector2(-80,117),160,32,DEEP)
			# Slamming red stamp on right
			var sy=18.-absf(sin(t*TAU*2.))*32.
			panel(120,sy,58,28,RED)
			disc(149,sy-16,18,Color("#5c3a21"))
			panel(112,42,74,10,RED)
		"air_luggage":
			# Airport terminal window + plane + conveyor belt + sunglasses suitcase
			panel(-220,-150,440,165,Color("#1f5a7e"))
			# Tiny airplane gliding in background
			var px=fmod(t*420.,460.)-230.
			shape([Vector2(px-36,-98),Vector2(px+32,-108),Vector2(px+44,-98),Vector2(px+26,-88),Vector2(px-36,-88)],PAPER)
			shape([Vector2(px-8,-98),Vector2(px-22,-130),Vector2(px+4,-98)],GOLD)
			# Conveyor belt
			pill(-215,58,430,68,DARK)
			pill(-195,70,390,44,Color("#2c3e50"))
			for i in range(8):
				var rx=fmod(float(i)*54.+t*180.,420.)-210.
				panel(rx,72,22,40,GREY)
			# Suitcase with sunglasses
			var sx=sway*65.
			draw_set_transform(Vector2(cx+sx,cy+4.+bob*5.),sway*.06)
			panel(-18,-98,36,36,GREY)
			panel(-10,-90,20,26,Color("#1f5a7e"))
			panel(-68,-64,136,118,ORANGE)
			frame_box(-68,-64,136,118,PAPER,5.)
			panel(-46,-64,14,118,GOLD)
			panel(32,-64,14,118,GOLD)
			# Cool sunglasses
			panel(-44,-26,38,24,DARK)
			panel(6,-26,38,24,DARK)
			panel(-6,-18,12,7,DARK)
			panel(-38,-20,14,5,BLUE)
			panel(12,-20,14,5,BLUE)
			# Flight ticket sticking out
			shape([Vector2(45,-72),Vector2(98,-92),Vector2(108,-60),Vector2(54,-42)],PAPER)
			letter("VIP",Vector2(58,-62),42,20,RED)
		"rail_nap":
			# Night skyline + sleek metro train + floating Zzz + moon
			panel(-225,-165,450,245,Color("#112138"))
			disc(145,-105,36,GOLD)
			disc(160,-113,32,Color("#112138"))
			# Track bed
			panel(-225,86,450,22,GREY)
			for i in range(10):
				var tx=fmod(float(i)*52.-t*220.+520.,520.)-260.
				panel(tx,104,24,18,Color("#5a4434"))
			# Metro car bobbing gently
			draw_set_transform(Vector2(cx,cy+18.+bob*5.),bob*.02)
			panel(-168,-72,336,126,PAPER)
			panel(-168,14,336,22,BLUE)
			for i in range(4):
				panel(-142+i*76,-52,58,54,Color("#244b6d"))
				disc(-113+i*76,-16,14,GOLD)
			for wx in [-115,-45,45,115]:
				disc(wx,56,20,DARK)
				disc(wx,56,9,GREY)
			# Floating Zzz bubbles
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(3):
				var zt=fmod(t+float(i)*.33,1.)
				var zx=-70.+float(i)*75.+sin(zt*TAU)*14.
				var zy=-55.-zt*85.
				letter("Z",Vector2(zx,zy),40,26+i*10,Color(GOLD,1.-zt*.7))
		"food_queue":
			# Giant glowing milk tea cup + zigzag queue of tiny people
			disc(0,-42,102,Color(GOLD,.18))
			# Milk tea cup
			shape([Vector2(-52,-115),Vector2(52,-115),Vector2(38,10),Vector2(-38,10)],Color("#f4cfa0"))
			panel(-58,-126,116,16,PAPER)
			panel(-8,-168,16,55,RED)
			# Boba pearls
			for i in range(6):
				disc(-24+float(i%3)*24.,-6.-float(int(i/3))*18.,9.,DARK)
			# Label
			panel(-34,-76,68,36,RED)
			letter("网红",Vector2(-28,-48),60,26,PAPER)
			# Winding queue path below
			draw_line(Vector2(-205,54),Vector2(195,54),BLUE,8.,true)
			draw_line(Vector2(195,54),Vector2(195,116),BLUE,8.,true)
			draw_line(Vector2(195,116),Vector2(-195,116),BLUE,8.,true)
			for i in range(11):
				var px=-185.+float(i)*36.
				var py=50.+sin(t*TAU*2.+float(i)*.8)*4.
				disc(px,py-16.,9.,PAPER)
				panel(px-6.,py-6.,12.,22.,GOLD if i%2==0 else BLUE)
				var px2=175.-float(i)*36.
				var py2=112.+cos(t*TAU*2.+float(i)*.8)*4.
				disc(px2,py2-16.,9.,PAPER)
				panel(px2-6.,py2-6.,12.,22.,ORANGE if i%2==0 else GREEN)
			letter("?",Vector2(-200,82+bob*6.),40,42,GOLD)
		"car_gps":
			# Yellow taxi + giant sad GPS bubble telling driver to U-turn home
			panel(-225,84,450,90,Color("#243240"))
			for i in range(5):
				panel(-200+i*95,124,52,10,GOLD)
			# Taxi
			draw_set_transform(Vector2(cx-58,cy+52.+bob*4.),0.)
			shape([Vector2(-82,0),Vector2(-48,-46),Vector2(38,-46),Vector2(72,0)],GOLD)
			shape([Vector2(-64,-4),Vector2(-38,-36),Vector2(28,-36),Vector2(54,-4)],INK)
			panel(-98,0,196,44,GOLD)
			panel(-22,-60,44,16,PAPER)
			for wx in [-56,56]:
				disc(wx,44,24,DARK)
				disc(wx,44,11,PAPER)
			# Giant GPS speech bubble
			draw_set_transform(Vector2(cx+68,cy-62.+bob*5.),0.)
			panel(-128,-82,256,136,DEEP)
			frame_box(-128,-82,256,136,BLUE,5.)
			shape([Vector2(-48,54),Vector2(-72,92),Vector2(-18,54)],DEEP)
			# U-turn arrow
			draw_arc(Vector2(-22,-18),34.,PI,TAU,20,GOLD,12.,true)
			draw_line(Vector2(-56,-18),Vector2(-56,28),GOLD,12.,true)
			draw_line(Vector2(12,-18),Vector2(12,18),GOLD,12.,true)
			shape([Vector2(-74,16),Vector2(-38,16),Vector2(-56,42)],GOLD)
			# Cozy home icon + teardrop
			shape([Vector2(42,-20),Vector2(76,-52),Vector2(110,-20)],RED)
			panel(50,-20,52,44,PAPER)
			letter("回家躺",Vector2(-115,-52),140,26,BLUE)
			# Animated tear
			var ty=-42.+fmod(t*90.,45.)
			disc(104,ty,8,BLUE)
		"goose_marathon":
			# Track lanes + panicking runner + furious white goose chasing
			panel(-225,76,450,95,Color("#9e3e34"))
			for ly in [98,128,156]:
				panel(-225,ly,450,5,Color(PAPER,.55))
			# Panicking sprinter on right
			draw_set_transform(Vector2(cx+88+sway*14.,cy+10.+bob*7.),.18)
			disc(0,-84,26,PAPER)
			panel(-16,-54,32,68,BLUE)
			draw_line(Vector2(0,-38),Vector2(46,-68+bob*24.),PAPER,12.,true)
			draw_line(Vector2(0,-38),Vector2(-42,-14-bob*24.),PAPER,12.,true)
			draw_line(Vector2(0,14),Vector2(38+bob*28.,72),PAPER,14.,true)
			draw_line(Vector2(0,14),Vector2(-44-bob*28.,66),PAPER,14.,true)
			# Furious white goose on left
			draw_set_transform(Vector2(cx-68+sway*14.,cy+18.-bob*6.),0.)
			disc(-24,18,46,WHITE)
			# Flapping wings
			shape([Vector2(-36,0),Vector2(-116,-68+bob*44.),Vector2(-18,-36)],Color("#e8f2f8"))
			# Long outstretched neck + head + snapping orange beak
			draw_line(Vector2(10,6),Vector2(72,-54),WHITE,22.,true)
			disc(78,-62,22,WHITE)
			disc(84,-68,5,DARK)
			draw_line(Vector2(68,-78),Vector2(92,-72),RED,5.)
			shape([Vector2(96,-68),Vector2(138,-78+bob*10.),Vector2(96,-58)],ORANGE)
			shape([Vector2(96,-58),Vector2(132,-44-bob*10.),Vector2(96,-48)],ORANGE)
			draw_line(Vector2(-22,60),Vector2(-10+bob*18.,92),ORANGE,8.,true)
			draw_line(Vector2(-38,60),Vector2(-52-bob*18.,92),ORANGE,8.,true)
		"stock_chart":
			# Bull market chart blasting through the ceiling + coins + arrow
			for i in range(6):
				var bx=-185.+float(i)*68.
				var bh=36.+float(i)*34.+sin(t*TAU*2.+float(i))*12.
				panel(bx,128.-bh,42,bh,RED if i>=3 else GREEN)
				panel(bx+18.,128.-bh-24.,6,24,PAPER)
			# Soaring zigzag line
			var pts=PackedVector2Array([Vector2(-185,112),Vector2(-110,78),Vector2(-40,92),Vector2(35,14),Vector2(115,-56),Vector2(182,-136)])
			draw_polyline(pts,GOLD,11.,true)
			shape([Vector2(148,-132),Vector2(198,-154),Vector2(192,-100)],GOLD)
			# Flying gold coins
			for i in range(4):
				var ct=fmod(t+float(i)*.25,1.)
				disc(-110.+float(i)*88.,-30.-ct*110.,18.,GOLD)
				letter("¥",Vector2(-119.+float(i)*88.,-21.-ct*110.),24,24,DEEP)
			panel(-195,-148,162,48,RED)
			letter("+10.0% 涨停",Vector2(-184,-114),142,28,WHITE)
		"cat_rent":
			# Grumpy tuxedo cat + bobbing protest picket sign + paw contract
			draw_set_transform(Vector2(cx-58,cy+30.+bob*5.),0.)
			draw_cat_head(0,0,74,Color("#2d3c4d"),t,true)
			# Protest sign on stick
			draw_set_transform(Vector2(cx+96,cy-20.+bob*14.),sway*.10)
			panel(-6,10,12,155,Color("#a67c52"))
			panel(-92,-96,184,114,PAPER)
			frame_box(-92,-96,184,114,RED,7.)
			letter("拒签!",Vector2(-76,-28),152,54,RED)
			letter("先结猫条",Vector2(-68,6),140,28,DEEP)
		"ufo_balloon":
			# Night sky + lighthouse beam + glowing saucer balloon with BBQ banner
			panel(-225,-175,450,350,Color("#0b1829"))
			for i in range(14):
				disc(-195.+fmod(float(i)*97.,390.),-155.+fmod(float(i)*63.,160.),3.+pulse*1.5,PAPER)
			# Lighthouse at bottom left
			shape([Vector2(-175,165),Vector2(-156,55),Vector2(-132,55),Vector2(-114,165)],PAPER)
			panel(-162,92,40,22,RED)
			# Searchlight beam sweeping onto saucer
			shape([Vector2(-144,55),Vector2(-45,-135),Vector2(135,-38)],Color(GOLD,.18+.08*pulse))
			# Glowing saucer balloon
			draw_set_transform(Vector2(cx+34,cy-52.+bob*14.),sway*.08)
			disc(0,-18,46,Color(NEON,.35+.2*pulse))
			disc(0,-18,32,BLUE)
			pill(-88,-16,176,36,GOLD)
			for i in range(5):
				disc(-56+i*28.,2,7,RED if (i+int(t*6.))%2==0 else WHITE)
			# Dangling banner
			draw_line(Vector2(-42,20),Vector2(-42,60),PAPER,3.)
			draw_line(Vector2(42,20),Vector2(42,60),PAPER,3.)
			panel(-68,58,136,52,RED)
			letter("烤冷面",Vector2(-54,96),112,34,GOLD)
		"ferry_duck":
			# Blue sea + gigantic smiling yellow rubber duck + tiny panicked ferry
			panel(-225,42,450,135,Color("#155980"))
			for i in range(6):
				var wx=-210.+float(i)*84.+sway*14.
				draw_arc(Vector2(wx,56),36.,PI,TAU,14,BLUE,6.,true)
			# Giant yellow rubber duck on right
			draw_set_transform(Vector2(cx+52,cy+10.+bob*10.),bob*.05)
			disc(0,22,82,GOLD)
			shape([Vector2(66,-4),Vector2(118,-26),Vector2(92,38)],GOLD)
			disc(-38,-68,56,GOLD)
			shape([Vector2(-86,-72),Vector2(-134,-62),Vector2(-86,-46)],ORANGE)
			disc(-54,-80,10,DARK)
			disc(-57,-83,3,WHITE)
			# Tiny ferry fleeing on left
			draw_set_transform(Vector2(cx-132,cy+44.-bob*6.),-.12)
			shape([Vector2(-52,0),Vector2(56,0),Vector2(40,26),Vector2(-40,26)],PAPER)
			panel(-26,-26,52,26,RED)
			panel(-12,-46,16,20,DARK)
			letter("!",Vector2(-6,-60),30,36,RED)
		"fish_union":
			# Dock planks + smug giant king crab snipping rope + fleeing lobster
			panel(-225,68,450,105,Color("#5c3d28"))
			# Snapped rope
			draw_line(Vector2(-190,104),Vector2(-32,104),GOLD,8.,true)
			draw_line(Vector2(34,104),Vector2(190,104),GOLD,8.,true)
			# King crab center
			draw_set_transform(Vector2(cx-24+sway*18.,cy+6.+bob*6.),0.)
			pill(-72,-28,144,82,RED)
			for side in [-1.,1.]:
				disc(side*24.,-38,14,WHITE)
				disc(side*24.,-38,6,DARK)
				# Giant animated snapping claws
				var snap=.28+.22*sin(t*TAU*4.)
				draw_line(Vector2(side*60.,-6),Vector2(side*105.,-68),RED,14.,true)
				draw_arc(Vector2(side*112.,-82),30.,snap,TAU-snap,18,ORANGE,14.,true)
				for leg in range(3):
					draw_line(Vector2(side*58.,14.+leg*16.),Vector2(side*106.,34.+leg*18.),RED,8.,true)
			# Escaping lobster on right
			draw_set_transform(Vector2(cx+145+sway*14.,cy+52.),0.)
			pill(-34,-12,68,26,ORANGE)
			shape([Vector2(-34,-8),Vector2(-58,-22),Vector2(-58,14)],ORANGE)
			letter(">>>",Vector2(-24,-34),80,28,GOLD)
		"parking_legend":
			# Top-down parking spot + crooked diagonal car + red NO PARKING sign + confetti
			panel(-225,-170,450,340,Color("#24313d"))
			# Parking lines
			panel(-150,-110,12,220,PAPER)
			panel(42,-110,12,220,PAPER)
			# Crooked yellow car wedged at 42 degrees
			draw_set_transform(Vector2(cx-48,cy+6.),.72+sway*.06)
			panel(-52,-94,104,188,GOLD)
			panel(-38,-56,76,42,INK)
			panel(-38,24,76,34,INK)
			panel(-46,-98,26,10,WHITE)
			panel(20,-98,26,10,WHITE)
			# Big red NO PARKING sign on right
			draw_set_transform(Vector2(cx+138,cy-36.),0.)
			disc(0,0,64,RED)
			disc(0,0,46,PAPER)
			letter("禁停",Vector2(-36,14),76,36,RED)
			draw_line(Vector2(-36,-36),Vector2(36,36),RED,10.)
			# Confetti pops
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(10):
				var a=float(i)*TAU/10.+t*1.5
				var r=105.+fmod(t*90.+float(i)*19.,70.)
				panel(cos(a)*r-6,sin(a)*r-6,12,12,[GOLD,BLUE,GREEN,RED][i%4])
		"grandma_dj":
			# Giant subwoofer speaker blasting concentric sound waves + bouncing silhouettes
			for i in range(4):
				var r=62.+fmod(t*180.+float(i)*55.,220.)
				draw_arc(Vector2(-68,0),r,-PI*.42,PI*.42,24,Color([GOLD,BLUE,RED,GREEN][i%4],1.-r/290.),9.,true)
			# Giant speaker cabinet
			var thump=1.+.06*sin(t*TAU*6.)
			draw_set_transform(Vector2(cx-95,cy),0.,Vector2(thump,thump))
			panel(-78,-128,156,256,DARK)
			frame_box(-78,-128,156,256,GOLD,6.)
			disc(0,-52,38,GREY)
			disc(0,-52,16,DARK)
			disc(0,56,56,GREY)
			disc(0,56,24,RED)
			# Bouncing dog & dancer silhouettes on right
			draw_set_transform(Vector2(cx+115,cy+44.-absf(sin(t*TAU*4.))*26.),0.)
			disc(0,-72,22,PAPER)
			panel(-14,-46,28,58,ORANGE)
			draw_line(Vector2(0,-30),Vector2(-40,-68),PAPER,10.,true)
			draw_line(Vector2(0,-30),Vector2(40,-68),PAPER,10.,true)
			letter("♪",Vector2(-48,-120+bob*10.),40,42,GOLD)
			letter("♫",Vector2(28,-105-bob*10.),40,42,BLUE)
		"robot_strike":
			# Romantic sunset sky + sea + 3 robot vacuums watching sunset from pier
			panel(-225,-175,450,210,Color("#c94b3b"))
			panel(-225,-80,450,120,ORANGE)
			disc(0,18,74,GOLD)
			panel(-225,24,450,150,Color("#14486b"))
			for i in range(5):
				panel(-46+float(i)*8.+sway*6.,42+float(i)*18.,92-float(i)*16.,7,Color(GOLD,.65))
			# Wooden pier edge
			panel(-225,108,450,70,Color("#3b281c"))
			# Three round robot vacuums silhouetted facing the sunset
			for i in range(3):
				var rx=-115.+float(i)*115.
				var ry=104.+sin(t*TAU*2.+float(i))*4.
				pill(rx-44.,ry-20.,88.,34.,PAPER)
				panel(rx-32.,ry-26.,64.,10.,DARK)
				disc(rx,ry-10.,6.,GREEN if pulse>.4 else BLUE)
		"weather_absurd":
			# Bright sunny left half + grumpy dark cloud pouring ONLY on bus stop on right
			panel(-225,-175,225,350,Color("#2c8bc2"))
			# Bright beaming sun on left
			draw_set_transform(Vector2(cx-120,cy-72.),t*1.2)
			star_burst(0,0,72,50,10,0.,GOLD)
			disc(0,0,46,Color("#ffe680"))
			draw_set_transform(Vector2(cx,cy),0.)
			# Grumpy raincloud exclusively on right
			disc(88,-102,42,Color("#394b5c"))
			disc(132,-106,48,Color("#394b5c"))
			disc(172,-96,36,Color("#394b5c"))
			# Grumpy eyes on cloud
			draw_line(Vector2(105,-112),Vector2(124,-104),WHITE,5.)
			draw_line(Vector2(158,-112),Vector2(138,-104),WHITE,5.)
			# Concentrated vertical rain column
			for i in range(8):
				var rx=78.+float(i)*14.
				var ry=-50.+fmod(t*280.+float(i)*31.,190.)
				draw_line(Vector2(rx,ry),Vector2(rx,ry+24.),BLUE,4.,true)
			# Bus stop sign & drenched commuter
			panel(48,40,148,14,RED)
			panel(58,54,10,108,GREY)
			panel(176,54,10,108,GREY)
			letter("3号站台",Vector2(62,32),124,26,PAPER)
			disc(122,94,18,PAPER)
			panel(108,114,28,46,GOLD)
		"seagull_vip":
			# Lounge backdrop + smug seagull wearing gold VIP badge + tall orange juice
			panel(-225,-175,450,350,Color("#1a2f4a"))
			panel(-225,84,450,90,Color("#5c3a21"))
			# Tall orange juice glass with straw
			shape([Vector2(66,-36),Vector2(142,-36),Vector2(128,94),Vector2(80,94)],Color(WHITE,.28))
			shape([Vector2(72,-8),Vector2(136,-8),Vector2(126,88),Vector2(82,88)],ORANGE)
			draw_line(Vector2(114,-82),Vector2(104,42),RED,8.,true)
			disc(138,-36,20,GOLD)
			# Smug seagull on left
			draw_set_transform(Vector2(cx-58,cy+6.+bob*6.),bob*.03)
			disc(-18,46,66,WHITE)
			disc(-6,-52,44,WHITE)
			shape([Vector2(34,-58),Vector2(98,-46),Vector2(34,-34)],GOLD)
			disc(10,-62,8,DARK)
			panel(-6,-72,30,8,WHITE)
			# Gold VIP lanyard
			draw_line(Vector2(-32,-10),Vector2(-8,44),RED,6.)
			draw_line(Vector2(16,-10),Vector2(-8,44),RED,6.)
			panel(-38,40,62,42,GOLD)
			letter("VIP",Vector2(-30,71),52,26,DEEP)
		"modern_banana":
			# Gallery spotlight + ornate gold frame + silver duct tape + bite mark
			panel(-225,-175,450,350,Color("#242a34"))
			shape([Vector2(0,-185),Vector2(-175,180),Vector2(175,180)],Color(GOLD,.12))
			# Ornate gold frame
			panel(-132,-128,264,232,GOLD)
			panel(-110,-106,220,188,PAPER)
			# Silver duct tape across empty spot
			shape([Vector2(-74,-22),Vector2(78,-48),Vector2(86,-4),Vector2(-66,22)],Color("#a8b4be"))
			# Tiny leftover cheese/banana peel corner
			disc(32,26,18,GOLD)
			disc(42,18,12,PAPER)
			# Museum plaque underneath
			panel(-92,118,184,42,DEEP)
			frame_box(-92,118,184,42,GOLD,3.)
			letter("估值 ¥300万",Vector2(-80,148),164,26,GOLD)
		"traffic_light":
			# Huge traffic light pole with giant glowing yellow bulb + two polite cars
			panel(-46,-152,92,238,DARK)
			frame_box(-46,-152,92,238,GREY,5.)
			panel(-14,86,28,90,GREY)
			disc(0,-102,28,Color("#402222"))
			# Pulsing mega yellow light
			disc(0,-32,48+pulse*16.,Color(GOLD,.32))
			disc(0,-32,32,GOLD)
			disc(0,38,28,Color("#1c382c"))
			# Two tiny cars politely flashing headlights
			for side in [-1.,1.]:
				panel(side*142.-38.,104,76,34,BLUE if side<0 else ORANGE)
				disc(side*142.-20.,140,12,DARK)
				disc(side*142.+20.,140,12,DARK)
				letter("您先",Vector2(side*142.-28.,90+bob*5.),64,24,PAPER)
		"angler_empty":
			# Pier + calm fisherman hooking an old boot + laughing fish leaping behind
			panel(-225,54,450,125,Color("#15587c"))
			panel(-225,22,190,42,Color("#6b4428"))
			# Calm fisherman sitting
			disc(-135,-44,24,PAPER)
			panel(-154,-18,38,52,BLUE)
			# Fishing rod & line
			draw_line(Vector2(-118,-10),Vector2(48,-108),Color("#b88e58"),7.,true)
			draw_line(Vector2(48,-108),Vector2(48,22+bob*16.),PAPER,3.,true)
			# Old rubber boot on hook
			var by=26.+bob*16.
			panel(30,by,30,44,Color("#4c3a2d"))
			panel(30,by+28,50,18,Color("#4c3a2d"))
			# Leaping fish mocking him
			var fa=t*TAU
			var fx=132.+cos(fa)*42.
			var fy=-12.-absf(sin(fa))*78.
			disc(fx,fy,22,ORANGE)
			shape([Vector2(fx+16,fy),Vector2(fx+40,fy-16),Vector2(fx+40,fy+16)],ORANGE)
			disc(fx-8,fy-4,4,DARK)
			# Eco award ribbon
			panel(-205,-148,148,46,GREEN)
			letter("环保金奖",Vector2(-190,-115),124,28,DEEP)
		"tiny_apt":
			# Apartment window frame filled up close by huge deadpan seagull face + fry
			panel(-185,-145,370,290,Color("#62b8e0"))
			# Giant seagull face staring straight in
			draw_set_transform(Vector2(cx,cy+12.+bob*6.),0.)
			disc(0,22,118,WHITE)
			# Huge staring eyes
			disc(-44,-14,24,GOLD)
			disc(44,-14,24,GOLD)
			disc(-44,-14,10,DARK)
			disc(44,-14,10,DARK)
			# Massive beak holding a golden french fry
			shape([Vector2(-32,26),Vector2(32,26),Vector2(0,96)],ORANGE)
			panel(-96,46,192,18,GOLD)
			# Window muntins & sill over top
			draw_set_transform(Vector2(cx,cy),0.)
			frame_box(-185,-145,370,290,Color("#5c3a21"),16.)
			panel(-198,136,396,24,PAPER)
		"tea_thermos":
			# Glowing goji berry thermos blasting steam + 03:00 clock
			panel(-195,-142,140,56,DEEP)
			frame_box(-195,-142,140,56,RED,4.)
			letter("03:00",Vector2(-178,-101),112,38,RED)
			# Steam plume
			for i in range(4):
				var st=fmod(t+float(i)*.25,1.)
				disc(18.+sin(st*TAU+float(i))*22.,-52.-st*110.,18.+st*22.,Color(PAPER,.55-st*.45))
			# Red thermos body
			draw_set_transform(Vector2(cx+18,cy+44.),sway*.06)
			panel(-46,-88,92,162,RED)
			panel(-42,-112,84,26,GREY)
			panel(-46,-18,92,38,GOLD)
			letter("枸杞",Vector2(-34,11),72,30,DEEP)
			# Floating berries
			for i in range(4):
				disc(-120+float(i)*22.,72+sin(t*TAU*2.+float(i))*12.,10,RED)
		"vending_boss":
			# Vending machine dispensing giant glowing fortune paper slip
			panel(-145,-148,196,296,RED)
			frame_box(-145,-148,196,296,PAPER,6.)
			panel(-126,-126,118,162,Color("#183c59"))
			for row in range(3):
				for col in range(3):
					panel(-114+col*34.,-112+row*48.,22,32,[GOLD,BLUE,GREEN][(row+col)%3])
			panel(4,-102,32,68,DARK)
			panel(-120,68,146,56,DARK)
			# Fluttering wisdom scroll shooting out to right
			draw_set_transform(Vector2(cx+115,cy+18.+bob*12.),sway*.12)
			panel(-68,-88,136,162,PAPER)
			frame_box(-68,-88,136,162,GOLD,5.)
			letter("钱乃",Vector2(-42,-28),92,38,DEEP)
			letter("身外物",Vector2(-52,24),112,36,RED)
		"nuclear_coffee":
			# Cooling tower silhouette + violently vibrating neon-green glowing coffee mug
			shape([Vector2(-195,155),Vector2(-150,-92),Vector2(-45,-92),Vector2(0,155)],Color("#26394a"))
			disc(-98,-122,42,Color(NEON,.28+.15*pulse))
			# Neon glow rings around coffee mug
			var vib=sin(t*TAU*14.)*5.
			draw_set_transform(Vector2(cx+64+vib,cy+34.),vib*.015)
			disc(0,0,98+pulse*14.,Color(NEON,.24))
			draw_arc(Vector2(54,4),34.,-PI*.5,PI*.5,16,PAPER,14.,true)
			panel(-56,-56,112,126,PAPER)
			panel(-46,-46,92,28,NEON)
			letter("⚡",Vector2(-24,38),56,52,DEEP)
		"ins_microscope":
			# Giant contract with microscopic fine print + hovering microscope + giant red 拒赔 stamp
			panel(-150,-142,240,284,PAPER)
			frame_box(-150,-142,240,284,DEEP,5.)
			panel(-128,-118,196,26,INK)
			letter("潮湾保险条款",Vector2(-118,-98),176,22,GOLD)
			for i in range(9):
				panel(-126,-76+float(i)*22.,186 if i%3 else 120,4,Color(DEEP,.35))
			# Tiny unreadable fine print dots at bottom
			for i in range(14):
				panel(-124+float(i)*13.,116,7,2,RED)
			# Giant hovering magnifying lens inspecting microscopic line
			draw_set_transform(Vector2(cx+68+sway*14.,cy+52.+bob*8.),0.)
			draw_line(Vector2(34,34),Vector2(88,88),Color("#5c3a21"),16.,true)
			disc(0,0,58,Color(BLUE,.26))
			draw_arc(Vector2.ZERO,58.,0.,TAU,28,GOLD,10.,true)
			letter("0.1mm",Vector2(-44,10),88,26,RED)
			# Hovering red 拒赔 stamp in top right
			draw_set_transform(Vector2(cx+118,cy-72.),-.2+bob*.06)
			panel(-68,-34,136,68,Color(RED,.92))
			frame_box(-60,-26,120,52,PAPER,4.)
			letter("不在保内",Vector2(-52,12),108,26,PAPER)
		"ins_tiles":
			# Sparkling ultra-slippery sponsored floor tiles + Tide Bay Insurance banner
			panel(-218,-118,436,52,DEEP)
			frame_box(-218,-118,436,52,GOLD,4.)
			letter("潮湾保险爱心捐赠防滑(伪)地砖",Vector2(-202,-83),404,25,GOLD)
			# Perspective gleaming tile grid strictly inside monitor frame
			panel(-218,-48,436,216,Color("#2f7ba1"))
			for i in range(5):
				panel(-218+float(i)*87.2,-48,43.6,216,Color("#4ea5cc"))
			for j in range(4):
				panel(-218,-48+float(j)*54.,436,4,PAPER)
			# Animated sparkle glints across the mirror-slick floor
			for i in range(5):
				var sx=-160.+float(i)*80.
				var sy=-4.+float(i%2)*84.
				var sr=14.+10.*sin(t*TAU*3.+float(i)*1.4)
				star_burst(sx,sy,sr,sr*.35,4,t*1.2,WHITE)
			# Sliding yellow caution cone zipping across
			draw_set_transform(Vector2(cx+sway*110.,cy+84.),sway*.35)
			shape([Vector2(-26,34),Vector2(0,-38),Vector2(26,34)],ORANGE)
			panel(-14,-6,28,12,WHITE)
		"ins_yacht":
			# Luxury golden yacht labeled 潮湾保险 cruising over floating claim papers
			panel(-218,52,436,124,Color("#14587e"))
			for i in range(5):
				draw_arc(Vector2(-168.+float(i)*84.+sway*10.,66),34.,PI,TAU,14,BLUE,6.,true)
			# Floating rejected claim forms bobbing in waves
			for i in range(3):
				var fx=-175.+float(i)*165.
				var fy=112.+sin(t*TAU*2.+float(i))*10.
				panel(fx-26.,fy-16.,52,32,PAPER)
				panel(fx-16.,fy-6.,32,8,RED)
			# Golden luxury yacht
			draw_set_transform(Vector2(cx+sway*16.,cy+4.+bob*8.),bob*.03)
			shape([Vector2(-156,52),Vector2(178,52),Vector2(142,96),Vector2(-132,96)],PAPER)
			panel(-132,52,292,14,GOLD)
			shape([Vector2(-98,52),Vector2(-68,-18),Vector2(86,-18),Vector2(118,52)],WHITE)
			panel(-52,-4,120,28,INK)
			panel(-46,-54,96,36,GOLD)
			letter("潮湾保险号",Vector2(-78,86),164,24,DEEP)
			# Executive waving champagne glass on top deck
			disc(10,-78,16,PAPER)
			panel(-4,-60,28,36,DEEP)
			draw_line(Vector2(20,-48),Vector2(56,-84+bob*10.),PAPER,8.,true)
			disc(62,-92+bob*10.,10,GOLD)
		"ins_robot":
			# High-speed AI auto-denial machine blasting a stream of red 驳回 stamps
			panel(-188,-126,184,232,Color("#24374a"))
			frame_box(-188,-126,184,232,BLUE,6.)
			panel(-166,-102,140,88,DARK)
			letter("AI 极速",Vector2(-148,-62),112,26,NEON)
			letter("0.01ms",Vector2(-148,-28),112,26,GOLD)
			# Blinking status LEDs
			for i in range(4):
				disc(-150.+float(i)*36.,26,10,RED if (i+int(t*8.))%2==0 else GOLD)
			panel(-154,58,116,24,DARK)
			# Machine-gun stream of red 驳回 cards shooting out right (strictly inside frame)
			for i in range(4):
				var ft=fmod(t*2.4+float(i)*.25,1.)
				var fx=-18.+ft*164.
				var fy=-30.+sin(ft*TAU)*22.+float(i%2)*44.
				panel(fx,fy,76,44,RED)
				frame_box(fx+5.,fy+5.,66,34,PAPER,3.)
				letter("驳回",Vector2(fx+14.,fy+31.),50,25,WHITE)
		"ins_phone":
			# Endless customer-service hotline queue + spinning wait wheel + 9999 queue
			panel(-186,-132,372,118,DARK)
			frame_box(-186,-132,372,118,GOLD,5.)
			letter("理赔专线排队中",Vector2(-152,-86),310,34,PAPER)
			letter("前方还有 9999 人",Vector2(-156,-34),316,36,RED if pulse>.4 else GOLD)
			# Spinning loading arc
			draw_set_transform(Vector2(cx-88,cy+84.),0.)
			draw_arc(Vector2.ZERO,46.,0.,TAU,32,Color(GREY,.3),12.,true)
			draw_arc(Vector2.ZERO,46.,t*TAU*2.,t*TAU*2.+PI*1.1,24,BLUE,12.,true)
			# Bouncing hold-music phone handset on right
			draw_set_transform(Vector2(cx+88,cy+84.+bob*8.),sway*.18)
			draw_arc(Vector2(0,18),58.,PI*1.15,PI*1.85,20,GOLD,24.,true)
			disc(-50,12,18,GOLD)
			disc(50,12,18,GOLD)
			letter("♪",Vector2(-12,-58+bob*10.),36,38,GREEN)
		"ins_umbrella":
			# Comically tiny cocktail umbrella labeled 全额保障 under giant falling meteor/storm
			# Giant looming boulder/storm cloud overhead
			disc(0,-94+bob*12.,78,Color("#475566"))
			disc(-62,-74+bob*12.,48,Color("#475566"))
			disc(66,-72+bob*12.,52,Color("#475566"))
			for i in range(6):
				var ry=-20.+fmod(t*260.+float(i)*34.,185.)
				draw_line(Vector2(-130.+float(i)*52.,ry),Vector2(-136.+float(i)*52.,ry+26.),BLUE,5.,true)
			# Tiny citizen clutching microscopic pink/gold cocktail umbrella
			disc(0,92,20,PAPER)
			panel(-14,114,28,50,BLUE)
			# Microscopic umbrella
			draw_line(Vector2(18,128),Vector2(18,52),PAPER,4.)
			shape([Vector2(-24,56),Vector2(18,32),Vector2(60,56)],RED)
			panel(-180,108,144,44,GOLD)
			letter("全额保障*",Vector2(-168,140),124,26,DEEP)
		"ins_trophy":
			# Golden "年度拒赔王" trophy on corporate stage with popping confetti
			panel(-150,102,300,72,Color("#243b54"))
			panel(-116,118,232,42,DEEP)
			letter("年度拒赔冠军",Vector2(-100,148),204,30,GOLD)
			# Giant golden trophy
			draw_set_transform(Vector2(cx,cy-10.+bob*6.),bob*.03)
			panel(-52,86,104,24,GOLD)
			panel(-18,36,36,54,GOLD)
			draw_arc(Vector2(-68,-34),32.,PI*.5,PI*1.5,16,GOLD,12.,true)
			draw_arc(Vector2(68,-34),32.,-PI*.5,PI*.5,16,GOLD,12.,true)
			shape([Vector2(-74,-92),Vector2(74,-92),Vector2(52,38),Vector2(-52,38)],GOLD)
			letter("¥0",Vector2(-32,-14),70,48,RED)
			# Confetti
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(10):
				var a=float(i)*TAU/10.+t*1.4
				var r=112.+fmod(t*70.+float(i)*23.,64.)
				panel(cos(a)*r-6.,sin(a)*r-6.,12,12,[GOLD,RED,BLUE,WHITE][i%4])
		"ins_safe":
			# Huge overflowing 保费 gold vault on left vs tiny padlocked 理赔口 slot on right
			panel(-205,-124,226,264,Color("#2b3f52"))
			frame_box(-205,-124,226,264,GOLD,7.)
			disc(-92,-4,62,GREY)
			disc(-92,-4,44,DARK)
			for i in range(4):
				var a=t*TAU+float(i)*PI*.5
				draw_line(Vector2(-92,-4),Vector2(-92+cos(a)*46.,-4+sin(a)*46.),GOLD,9.,true)
			panel(-182,-110,180,44,GOLD)
			letter("保费金库",Vector2(-156,-77),140,30,DEEP)
			# Coins pouring into top of vault
			for i in range(3):
				var ct=fmod(t*2.+float(i)*.33,1.)
				disc(-130.+float(i)*38.,-166.+ct*50.,14,GOLD)
			# Tiny padlocked payout window on right
			panel(62,-44,142,184,Color("#192634"))
			frame_box(62,-44,142,184,GREY,5.)
			panel(76,-30,114,34,RED)
			letter("理赔口",Vector2(92,-4),88,26,WHITE)
			# Giant padlock shutting the tiny slot
			draw_arc(Vector2(133,56),26.,PI,TAU,16,GREY,10.,true)
			panel(98,54,70,58,GOLD)
			disc(133,82,9,DARK)
		"explosion":
			# Dramatic comic multi-layer explosion starburst + smoke + debris
			for i in range(6):
				var a=float(i)*TAU/6.+t*.8
				var r=112.+pulse*24.
				disc(cos(a)*r,sin(a)*r,42.,Color("#4a3a3a",.75))
			star_burst(0,0,168.+pulse*22.,86.,12,t*.6,RED)
			star_burst(0,0,126.+pulse*16.,62.,10,-t*.9,ORANGE)
			star_burst(0,0,82.+pulse*10.,38.,8,t*1.2,GOLD)
			disc(0,0,38.+pulse*8.,WHITE)
			# Flying debris shards
			for i in range(8):
				var a=float(i)*TAU/8.+.3
				var d=95.+fmod(t*240.+float(i)*29.,110.)
				panel(cos(a)*d-8.,sin(a)*d-8.,16,16,DARK if i%2==0 else GOLD)
		"collapse":
			# Tilting cracking skyscraper + dust cloud + falling rubble
			for i in range(5):
				disc(-160.+float(i)*80.,132.+sin(t*TAU*2.+float(i))*8.,48.+pulse*10.,Color(GREY,.78))
			draw_set_transform(Vector2(cx-24,cy+20.),.26+sin(t*TAU*3.)*.05)
			panel(-78,-148,156,272,Color("#5c748a"))
			for r in range(5):
				for c in range(3):
					panel(-58+c*44.,-128+r*46.,28,28,GOLD if (r+c)%2==0 else INK)
			# Jagged crack down building
			draw_polyline(PackedVector2Array([Vector2(-12,-148),Vector2(22,-84),Vector2(-24,-22),Vector2(30,42),Vector2(-18,118)]),DARK,10.,true)
			# Falling rubble blocks
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(6):
				var fy=-120.+fmod(t*240.+float(i)*48.,250.)
				panel(65.+float(i%3)*46.,fy,24,20,Color("#8fa4b5"))
		"blaze":
			# Roaring flames across dark skyline + red/blue emergency flash
			for i in range(5):
				var bh=[130,210,175,235,145][i]
				panel(-205+i*84.,158.-bh,72,bh,Color("#192736"))
			# Animated multi-layer flames
			for i in range(7):
				var fx=-180.+float(i)*60.
				var fh=130.+sin(t*TAU*4.+float(i)*1.3)*36.
				shape([Vector2(fx-44.,165.),Vector2(fx,165.-fh),Vector2(fx+44.,165.)],RED)
				shape([Vector2(fx-28.,165.),Vector2(fx+4.,165.-fh*.72),Vector2(fx+28.,165.)],ORANGE)
				shape([Vector2(fx-14.,165.),Vector2(fx,165.-fh*.42),Vector2(fx+14.,165.)],GOLD)
			# Flashing police/fire siren bar at top
			disc(-120,-122,30+pulse*10.,Color(RED,.85 if pulse>.5 else .25))
			disc(120,-122,30+(1.-pulse)*10.,Color(BLUE,.85 if pulse<=.5 else .25))
		"tank":
			# Cartoon main battle tank firing left + tiny calm mouse unfazed
			panel(-225,112,450,65,Color("#24313d"))
			# Tank body on right
			draw_set_transform(Vector2(cx+62+pulse*6.,cy+52.),0.)
			pill(-96,22,192,44,DARK)
			for wx in [-68,-34,0,34,68]:
				disc(wx,44,16,GREY)
			shape([Vector2(-88,24),Vector2(-68,-20),Vector2(74,-20),Vector2(92,24)],Color("#4c6945"))
			panel(-46,-62,92,44,Color("#5c7d52"))
			# Long cannon barrel aiming left
			panel(-182,-48,138,16,Color("#3b5235"))
			# Muzzle flash
			star_burst(-198,-40,46+pulse*18.,22.,8,t*2.,GOLD)
			disc(-198,-40,18,WHITE)
			# Tiny calm 15cm mouse on far left
			draw_set_transform(Vector2(cx-155,cy+92.),0.)
			draw_mouse_silhouette(0,0,.68,PAPER)
		"derail":
			# Broken track + tilted derailed metro car + yellow sparks
			panel(-225,108,450,18,GREY)
			shape([Vector2(-40,108),Vector2(18,74),Vector2(28,88),Vector2(-24,122)],ORANGE)
			draw_set_transform(Vector2(cx+10,cy+8.+bob*6.),-.34)
			panel(-152,-68,304,116,PAPER)
			panel(-152,12,304,22,RED)
			for i in range(3):
				panel(-128+i*94.,-48,74,48,INK)
			for wx in [-98,98]:
				disc(wx,52,22,DARK)
				disc(wx,52,10,PAPER)
			# Sparks
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(6):
				var a=float(i)*TAU/6.+t*3.
				draw_line(Vector2(-72,96),Vector2(-72+cos(a)*56.,96+sin(a)*56.),GOLD,5.,true)
		"crash":
			# Upside-down yellow taxi + rising smoke puffs + spinning wheel + comic stars
			panel(-225,96,450,76,Color("#24313d"))
			# Rising smoke puffs
			for i in range(4):
				var st=fmod(t+float(i)*.25,1.)
				disc(-30.+float(i)*22.,30.-st*145.,24.+st*22.,Color(GREY,.7-st*.6))
			# Upside-down car
			draw_set_transform(Vector2(cx,cy+52.),PI+.12)
			shape([Vector2(-86,0),Vector2(-52,-48),Vector2(42,-48),Vector2(76,0)],GOLD)
			panel(-106,0,212,48,GOLD)
			for wx in [-62,62]:
				disc(wx,48,26,DARK)
				disc(wx,48,12,PAPER)
			# Orbiting comic stars
			draw_set_transform(Vector2(cx,cy),0.)
			for i in range(3):
				var a=t*TAU*2.+float(i)*TAU/3.
				star_burst(cos(a)*118.,-48.+sin(a)*34.,22,10,5,a,GOLD)
		"nuclear":
			# Glowing green radiation backdrop + 0000-day safety counter reset
			disc(0,-10,152+pulse*18.,Color(NEON,.22))
			panel(-172,-112,344,182,DARK)
			frame_box(-172,-112,344,182,GOLD,6.)
			panel(-172,-112,344,44,GOLD)
			letter("安全生产天数",Vector2(-110,-80),230,30,DARK)
			for i in range(4):
				panel(-148+i*76.,-48,64,96,Color("#1a2632"))
				letter("0",Vector2(-132+i*76.,26),48,68,RED if pulse>.4 else GOLD)
			panel(-140,86,280,46,RED)
			letter("已清零!",Vector2(-68,121),150,34,WHITE)
		"wreck":
			# Snapped yellow tower crane / heavy wreck + giant red 定损 stamp
			panel(-225,112,450,62,Color("#2a3542"))
			# Broken crane tower & snapped boom
			panel(-120,-86,34,202,GOLD)
			draw_set_transform(Vector2(cx-88,cy-68.),.46+bob*.04)
			panel(0,-14,235,28,GOLD)
			panel(190,14,10,96,GREY)
			panel(160,108,70,42,RED)
			# Giant red stamp slamming down
			draw_set_transform(Vector2(cx+40,cy+18.),-.22)
			var sc=1.+.07*pulse
			draw_set_transform(Vector2(cx+30,cy+22.),-.18,Vector2(sc,sc))
			panel(-136,-54,272,108,Color(RED,.92))
			frame_box(-126,-44,252,88,PAPER,5.)
			letter("巨额定损",Vector2(-106,22),220,52,PAPER)
		"live_hijack":
			# Broadcast camera + giant cheeky mouse photobombing right in front of lens
			panel(-215,-160,430,320,Color("#173652"))
			# Viewfinder corner brackets
			for sx in [-1.,1.]:
				for sy in [-1.,1.]:
					draw_line(Vector2(sx*180.,sy*130.),Vector2(sx*140.,sy*130.),WHITE,6.)
					draw_line(Vector2(sx*180.,sy*130.),Vector2(sx*180.,sy*95.),WHITE,6.)
			letter("REC ●",Vector2(-168,-92),120,30,RED)
			# Giant cheeky mouse filling the lens
			draw_set_transform(Vector2(cx,cy+26.+bob*14.),bob*.12)
			draw_mouse_silhouette(0,0,2.8,GOLD)
		"serial":
			# Magnifying glass over mysterious brown swirl + caution tape
			panel(-225,92,450,34,GOLD)
			for i in range(9):
				shape([Vector2(-215+i*54.,92),Vector2(-190+i*54.,92),Vector2(-210+i*54.,126),Vector2(-235+i*54.,126)],DARK)
			# Brown swirl
			for i in range(3):
				var w=58.-float(i)*16.
				pill(-w,38.-float(i)*26.,w*2.,30.,Color("#754c29"))
			# Magnifying glass hovering
			draw_set_transform(Vector2(cx+32+sway*18.,cy-22.+bob*10.),0.)
			draw_line(Vector2(44,44),Vector2(106,106),Color("#5c3a21"),18.,true)
			disc(0,0,66,Color(BLUE,.28))
			draw_arc(Vector2.ZERO,66.,0.,TAU,32,PAPER,12.,true)
			letter("?!?",Vector2(-44,18),96,48,RED)
		_:
			# Fallback by broad kind (keeps full compatibility with any future topic)
			match kind:
				"cat":
					draw_cat_head(0,0,86,GOLD,t,false)
				"car","rail":
					panel(-120,-42,240,86,GOLD if kind=="car" else PAPER)
					panel(-120,10,240,22,RED)
					disc(-68,48,26,DARK)
					disc(68,48,26,DARK)
				"air":
					shape([Vector2(-115,-22),Vector2(105,-58),Vector2(132,-42),Vector2(-88,24)],PAPER)
					shape([Vector2(-15,-12),Vector2(-44,72),Vector2(-8,64),Vector2(48,-24)],GOLD)
				_:
					for i in range(4):
						var h=[92,188,148,112][i]
						panel(-110+i*58.,110.-h,50,h,PAPER if i%2 else GOLD)

	# Reset transform and draw monitor bezel + LIVE badge
	draw_set_transform(Vector2.ZERO,0.)
	frame_box(vx,vy,vw,vh,RED if breaking else BLUE,6.)
	var badge_w=172. if breaking else 132.
	panel(vx+14.,vy+14.,badge_w,40.,RED if breaking else DEEP)
	disc(vx+34.,vy+34.,8.+2.*pulse,WHITE if breaking else RED)
	letter("突发直播" if breaking else "现场画面",Vector2(vx+50.,vy+43.),badge_w-56.,24,WHITE)

func _draw() -> void:
	if story.is_empty():
		return
	var t=0.0 if reduced else float(story.get("progress",0.0))
	var breaking=bool(story.get("breaking",false))
	var accent=RED if breaking else BLUE
	var bg_col=Color("#21121d") if breaking else INK
	panel(0,0,1280,720,bg_col)
	# Subtle scrolling studio skyline behind left copy
	for i in range(36):
		var h=44+(i*119)%132
		panel(i*39-fmod(t*64.,39.),566-h,35,h,Color("#341825") if breaking else Color("#183b56"))

	# Top broadcast header bar
	panel(0,0,1280,114,DEEP)
	shape([Vector2.ZERO,Vector2(416,0),Vector2(364,114),Vector2(0,114)],accent)
	for i in range(3):
		draw_line(Vector2(26+i*20,84),Vector2(50+i*20,30),PAPER,12,true)
	letter("突发新闻" if breaking else "潮湾新闻",Vector2(108,81),260,58,PAPER if breaking else DEEP)
	letter("TIDE BAY TV   ·   CH 01",Vector2(444,74),460,36,GOLD if breaking else BLUE)
	disc(1054,58,12+2.5*sin(t*TAU*3.),RED)
	letter(clock,Vector2(1086,75),165,46,PAPER)

	# Right-side animated picture-in-picture TV visual
	var scene_id=String(story.get("scene",story.get("kind","city")))
	var kind_id=String(story.get("kind","city"))
	draw_scene(scene_id,kind_id,t,breaking)

	# Left-side category tag, place & bold headline
	panel(42,162,12,56,accent)
	var tag_text=String(story.get("tag","潮湾新闻"))
	var place_text=String(story.get("place","潮湾市"))
	letter(tag_text,Vector2(70,208),210,44,GOLD)
	letter(place_text,Vector2(288,206),430,36,PAPER)

	var lines=String(story.get("headline","")).split("\n")
	var y=372 if lines.size()==1 else 326
	var px=80 if lines.size()==1 else 70
	for line in lines:
		letter(line,Vector2(42,y),694,px,WHITE,HORIZONTAL_ALIGNMENT_LEFT,true)
		y+=96

	# Bottom chyron / news ticker
	panel(0,566,1280,142,Color("#fffdf6"))
	panel(0,566,34,142,accent)
	letter(String(story.get("detail","")),Vector2(62,656),1176,54,Color("#0b1928"))
	panel(0,708,1280,12,SKY)
	panel(0,708,1280 if reduced else 1280*t,12,RED if breaking else GOLD)
