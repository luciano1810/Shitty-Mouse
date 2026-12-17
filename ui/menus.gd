extends "res://ui/settings.gd"

var airport_start = false
const NOTES = ["尾巴露在外面，也算藏好了。","能挤进去的门，才是好门。","腮帮子够大，缝隙够小。"]

func duration(seconds) -> String:
	var n=int(seconds)
	return "%02d:%02d"%[int(n/60),n%60]

func menu_links(y: float) -> void:
	var main=data.mode=="title"
	var labels=["操作手册","游戏设置","成就册","退出游戏"] if main else ["操作手册","游戏设置","任务档案"]
	var cmds=[["panel","manual"],["panel","settings"],["panel","badges"],["confirm","quit"]] if main else [["panel","manual"],["panel","settings"],["panel","journal"]]
	var icons=["book","gear","stamp","exit"] if main else ["book","gear","stamp"]
	var count=labels.size()
	var cell=170 if main else 204
	var x0=68 if main else 64
	var pt=23 if main else 25
	var glyph=27 if main else 31
	for i in count:
		var r=Rect2(x0+i*cell,y,cell,62)
		var cmd=cmds[i]
		var danger=main and i==3
		var foc=focused(cmd)
		var hot=hovered(r)
		var card=Rect2(r.position+Vector2(4.,3.),r.size-Vector2(8.,6.))
		desk_tab_bg(card,foc,danger)
		var col=TEXT if (foc and danger) else INK if foc else (VERMILION if danger else GOLD) if hot else TEXT
		var tx=roundf(r.get_center().x-(glyph+12+tw(labels[i],pt,2))*.5)
		var ty=r.get_center().y-(2. if foc else 0.)
		icon(icons[i],tx,ty-glyph*.5,glyph,col)
		ink(labels[i],tx+glyph+12,ty+pt*.355,pt,col,2)
		register(r,cmd)
		if i<count-1 and not foc and not focused(cmds[i+1]):
			draw_line(Vector2(r.end.x,y+15),Vector2(r.end.x,y+47),Color(MINT,.45),2.)

func title_screen() -> void:
	desktop()
	if panel:
		notebook()
		return
	brand(95,80,TEXT,.94)
	art("title",Rect2(36,177,765,290))
	for step in 7:
		var toe=Vector2(730+32*(step%2)+step*4,766-57*step)
		tilt(toe,step*11-25)
		icon("paw",0,0,29,Color(MINT,.32))
	tilt(Vector2.ZERO)
	heroes()
	if game.requested_start:
		paper(Rect2(94,549,530,88))
		ink("准备进城",124,597,33,INK,2)
		ink("%d%%"%game.load_progress,458,597,32,RED,3,132,R)
		draw_rect(Rect2(121,612,470,9),EDGE)
		draw_rect(Rect2(121,612,470*game.load_progress*.01,9),RED)
		ink("案卷已递交，正在等潮湾市开门。",94,725,26,TEXT,1)
		return
	var launch=Rect2(90,538,552,96)
	var launch_foc=focused(["start"])
	var active=hovered(launch) or launch_foc
	tilt(Vector2(0,-5 if launch_foc else (-4 if active else 0)),-1,launch.get_center())
	box(Rect2(101 if launch_foc else 99,550 if launch_foc else 547,549,96),Color("#091D1A" if launch_foc else "#102723"),4)
	var shape=PackedVector2Array([Vector2(93,538),Vector2(643,538),Vector2(633,632),Vector2(86,632),Vector2(93,538)])
	draw_colored_polygon(shape.slice(0,4),GOLD_LIT if active else GOLD)
	draw_polyline(shape,INK,3,true)
	grain(launch.grow(-11))
	icon("play",122,563,44)
	ink("开始闯祸",193,601,44,INK,2)
	draw_dashed_line(Vector2(470,553),Vector2(470,618),INK,2,6)
	center(pad.label("A") if pad_active() else "ENTER",Rect2(490,552,112,64),23,INK,3)
	icon("arrow",596,571,26)
	tilt(Vector2.ZERO)
	register(launch,["start"])
	var spawn=Rect2(90,664,554,56)
	var spawn_cmd=["spawn",not airport_start]
	var spawn_foc=focused(spawn_cmd)
	desk_tab_bg(spawn,spawn_foc,false)
	var sy_off=-2. if spawn_foc else 0.
	var col=INK if spawn_foc else GOLD if hovered(spawn) else MINT
	icon("pin",106 if spawn_foc else 97,675+sy_off,30,col)
	ink("白帆机场 · T1" if airport_start else "老城 · 家中",150 if spawn_foc else 145,700+sy_off,24,INK if spawn_foc else TEXT,2 if spawn_foc else 1)
	keycap(Rect2(498,674+sy_off,58,34),pad.label("X") if pad_active() else "Tab",not spawn_foc)
	ink("切换",573,699+sy_off,21,col,2 if spawn_foc else 1)
	register(spawn,spawn_cmd)
	menu_links(754)
	if pad_active():
		footer_hints(
			[[pad.label("A"),"确认"]],
			[[pad.label("LB")+"/"+pad.label("RB"),"切主角"],[pad.label("X"),"出生点"],[pad.label("Y"),"成就册"],[pad.label("B"),"退出游戏"]],
			846.)

# The large file photo and the three thumbnail crops share the actual rig
# portrait. Keep the ink and the stamp separate from the animal render.
func evidence_photo(page: Transform2D,id: String,index: int) -> void:
	var bounds=Rect2(38,99,558,314)
	draw_rect(bounds,Color("#32766d"))
	var grid=Color("#a8d3b625")
	for i in range(1,16):
		var x=38+i*35
		draw_line(Vector2(x,99),Vector2(x,413),grid,1.)
	for i in range(1,9):
		var y=99+i*35
		draw_line(Vector2(38,y),Vector2(596,y),grid,1.)
	draw_circle(Vector2(332,250),133,Color("#f6b949"),true,-1,true)
	grain(bounds)
	for i in 11:
		var y=109+i*29
		var size=34 if i%2==0 else 19
		draw_line(Vector2(38,y),Vector2(38+size,y),MINT,2.)
		draw_line(Vector2(596,y),Vector2(596-size,y),MINT,2.)
	draw_rect(bounds,INK,false,3.)
	ink("TB / 0%d"%(index+1),83,131,17,TEXT,3)
	icon("paw",524,123,35,TEXT)
	draw_texture_rect(pictures[id],Rect2(57,119,534,263),false,Color("#0d39344c"))
	draw_texture_rect(pictures[id],Rect2(51,110,534,263),false)
	tilt(page*Vector2(473,374),-8.2)
	box(Rect2(-105,-27,210,54),TEXT,2,INK,3)
	icon("paw",-87,-18,36,RED)
	ink("重点关注",-34,10,29,RED,2)
	tilt(page.origin,rad_to_deg(page.get_rotation()))

func heroes() -> void:
	var roster=options.heroes
	var idx=0
	for j in roster.size():
		if roster[j][0]==data.hero:
			idx=j
	var h=roster[idx]
	var pivot=Vector2(315,350)
	var at=Vector2(845,105)
	tilt(at,-5.2,pivot)
	box(Rect2(-12,12,656,708),Color("#092B25"),6)
	box(Rect2(-16,-15,648,710),KRAFT,7,INK,3)
	ink("T B   /   2 6",6,14,18,INK,3)
	tilt(at,5.8,pivot)
	box(Rect2(-1,4,638,685),Color("#C29D60"),4,INK,3)
	var transform_on_page=tilt(at,2.8,pivot)
	paper(Rect2(0,0,634,684))
	icon("stamp",38,32,37)
	ink("选择主角",90,63,35,INK,2)
	if pad_active():
		keycap(Rect2(252,35,38,28),pad.label("LB"),false,14)
		keycap(Rect2(298,35,38,28),pad.label("RB"),false,14)
	ink("0%d / 03"%(idx+1),430,58,22,QUIET,3,148,R)
	draw_rect(Rect2(38,80,557,3),INK)
	evidence_photo(transform_on_page,h[0],idx)
	art("clip",Rect2(406,-31,74,120))
	ink(h[1],39,473,39,INK,2)
	var tag=Rect2(49+h[1].length()*42,439,128,41)
	box(tag,SEA,2)
	center(h[2],tag,22,TEXT)
	ink(NOTES[idx],40,511,22,QUIET,1)
	draw_dashed_line(Vector2(40,530),Vector2(594,530),QUIET,1.6,6)
	for i in roster.size():
		var entry=roster[i]
		var x=38+i*191
		var base_r=Rect2(x,545,177,121)
		var hit=transform_on_page*base_r
		var chosen=i==idx
		var foc=not game.requested_start and focused(["hero",entry[0]])
		var hot=hovered(hit)
		var lift=Vector2(0.,-5.) if foc else Vector2.ZERO
		var r=Rect2(base_r.position+lift,base_r.size)
		if foc:
			box(Rect2(x+4,551,177,121),GOLD,3)
		else:
			box(Rect2(x+2,549,177,121),INK if chosen else Color("#BDAE87"),2)
		box(r,INK if chosen else GOLD if (hot or foc) else Color("#E5D9B6"),3 if foc else 2,INK if (hot or chosen or foc) else Color("#A59D7E"),3 if foc else 2)
		var thumb: Texture2D=pictures[entry[0]]
		var scale_down=thumb.get_width()/float([260,218,198][i])
		var src=Rect2([63,16,0][i]*scale_down,[32,11,12][i]*scale_down,173*scale_down,79*scale_down)
		draw_texture_rect_region(thumb,Rect2(r.position.x+2,r.position.y+2,173,79),src)
		var caption=Rect2(r.position.x+2,r.position.y+80,173,39)
		draw_rect(caption,INK if chosen else CARD_FOCUS if foc else PAPER)
		center(("▸ "+entry[1]) if foc else entry[1],caption,23,GOLD if (chosen and foc) else TEXT if chosen else INK,2)
		var key=Rect2(r.position.x+8,r.position.y+8,28,28)
		box(key,GOLD if (chosen or foc) else TEXT,2)
		center(i+1,key,19,INK,3)
		if chosen:
			draw_circle(Vector2(r.position.x+155,r.position.y+20),20,INK,true,-1,true)
			draw_circle(Vector2(r.position.x+155,r.position.y+20),18,GOLD,true,-1,true)
			icon("check",r.position.x+143,r.position.y+8,24)
		if not game.requested_start:
			register(hit,["hero",entry[0]])
	tilt(Vector2.ZERO)

func pause_screen() -> void:
	desktop(panel=="")
	if panel:
		notebook()
		return
	brand(104,96,TEXT)
	ink("游戏暂停",99,302,96,TEXT,2)
	ink("P A U S E D",108,358,25,GOLD,3)
	hr(105,405,554,MINT)
	icon("pin",105,437,32,MINT)
	ink(data.city.zone,150,463,26,TEXT,1,338)
	icon("clock",507,438,30,MINT)
	ink(data.clock,539,463,26,TEXT,3,118,R)
	action(Rect2(104,518,558,86),"继续闯祸",["pause",false],"play")
	menu_links(634)
	action(Rect2(104,728,268,64),"返回标题",["confirm","to_title"],"back",PAPER)
	action(Rect2(394,728,268,64),"退出游戏",["confirm","quit"],"exit",RED)
	if pad_active():
		footer_hints(
			[[pad.label("A"),"确认"]],
			[[pad.label("Y"),"任务档案"],[pad.label("B")+"/"+pad.label("Start"),"继续闯祸"]],
			846.)
	tilt(Vector2(800,108),-3,Vector2(337,337))
	box(Rect2(-6,-4,687,681),KRAFT,5,INK,3)
	tilt(Vector2(800,108),2,Vector2(337,337))
	paper(Rect2(0,0,675,674))
	art("clip",Rect2(532,-32,74,120))
	icon("stamp",46,43,35)
	ink("本案进展",99,73,34,INK,2)
	ink("TW / 026",310,69,19,QUIET,3,161,R)
	draw_rect(Rect2(46,104,581,3),INK)
	ink("累计损失",46,157,22,QUIET,1)
	amount_label(data.hud.loss,41,245,390,85,RED)
	art("progress",Rect2(436,151,188,100))
	draw_dashed_line(Vector2(46,276),Vector2(626,276),EDGE,2,6)
	ink("追击等级",46,325,21,QUIET,1)
	ink("%d 级"%data.hud.level,164,326,26,INK,2)
	level_marks(236,304,data.hud.level)
	ink(data.progress.pursuer,420,325,23,INK,1,206,R)
	box(Rect2(46,373,580,49),INK,1)
	ink("最近报案",65,406,22,TEXT,1)
	var recent=data.progress.recent
	ink("LOG / %02d"%recent.size(),436,405,17,GOLD,3,169,R)
	if not recent:
		center("尚未收到报案",Rect2(46,430,580,164),24,QUIET)
	for i in recent.size():
		var event=recent[i]
		var y=475+64*i
		ink(duration(event.t),49,y,21,QUIET,3)
		ink(event.label,175,y,23,INK,1,255)
		ink("+"+money(event.amount),432,y,23,RED,3,188,R)
		draw_dashed_line(Vector2(49,y+21),Vector2(623,y+21),EDGE,1.5,6)
	tilt(Vector2.ZERO)

func amount_label(n,x: float,y: float,width: float,pt: int,tint: Color) -> void:
	var title=money(n)
	var fit=mini(pt,floori(pt*width/maxf(1.,tw(title,pt,4))))
	ink(title,x,y,fit,tint,4)
