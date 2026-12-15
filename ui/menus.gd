extends "res://ui/settings.gd"

var airport_start = false
const NOTES = ["尾巴露在外面，也算藏好了。","能挤进去的门，才是好门。","腮帮子够大，缝隙够小。"]

func duration(seconds) -> String:
	var n=int(seconds)
	return "%02d:%02d"%[int(n/60),n%60]

func menu_links(y: float) -> void:
	var main=data.mode=="title"
	var labels=["操作手册","游戏设置","成就册" if main else "任务档案"]
	var panels=["manual","settings","badges" if main else "journal"]
	var cell=222 if main else 204
	var pt=28 if main else 25
	var glyph=34 if main else 31
	for i in 3:
		var r=Rect2((79 if main else 64)+i*cell,y,cell,66)
		var x=roundf(r.get_center().x-(glyph+17+tw(labels[i],pt,2))*.5)
		var col=GOLD if hovered(r) else TEXT
		icon(["book","gear","stamp"][i],x,r.get_center().y-glyph*.5,glyph,col)
		ink(labels[i],x+glyph+17,r.get_center().y+pt*.355,pt,col,2)
		register(r,["panel",panels[i]])
		if i<2:
			draw_line(Vector2(r.end.x,y+14),Vector2(r.end.x,y+52),MINT,2.)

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
	var active=hovered(launch)
	tilt(Vector2(0,-4 if active else 0),-1,launch.get_center())
	box(Rect2(99,547,549,96),Color("#102723"),4)
	var shape=PackedVector2Array([Vector2(93,538),Vector2(643,538),Vector2(633,632),Vector2(86,632),Vector2(93,538)])
	draw_colored_polygon(shape.slice(0,4),Color("#FFDE81") if active else GOLD)
	draw_polyline(shape,INK,3,true)
	grain(launch.grow(-11))
	icon("play",122,563,44)
	ink("开始闯祸",193,601,44,INK,2)
	draw_dashed_line(Vector2(470,553),Vector2(470,618),INK,2,6)
	center(pad.label("Start") if pad_active() else "ENTER",Rect2(490,552,112,64),23,INK,3)
	icon("arrow",596,571,26)
	tilt(Vector2.ZERO)
	register(launch,["start"])
	var spawn=Rect2(94,664,550,55)
	var col=GOLD if hovered(spawn) else MINT
	icon("pin",97,675,30,col)
	ink("白帆机场 · T1" if airport_start else "老城 · 家中",145,700,24,TEXT,1)
	keycap(Rect2(502,674,58,34),pad.label("X") if pad_active() else "Tab",true)
	ink("切换",577,699,21,col,1)
	register(spawn,["spawn",not airport_start])
	menu_links(761)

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
		var r=Rect2(x,545,177,121)
		var hit=transform_on_page*r
		var chosen=i==idx
		var hot=hovered(hit)
		box(Rect2(x+2,549,177,121),INK if chosen else Color("#BDAE87"),2)
		box(r,INK if chosen else GOLD if hot else Color("#E5D9B6"),2,INK if hot or chosen else Color("#A59D7E"),2)
		var thumb: Texture2D=pictures[entry[0]]
		var scale_down=thumb.get_width()/float([260,218,198][i])
		var src=Rect2([63,16,0][i]*scale_down,[32,11,12][i]*scale_down,173*scale_down,79*scale_down)
		draw_texture_rect_region(thumb,Rect2(x+2,547,173,79),src)
		var caption=Rect2(x+2,625,173,39)
		draw_rect(caption,INK if chosen else PAPER)
		center(entry[1],caption,23,TEXT if chosen else INK,2)
		var key=Rect2(x+8,553,28,28)
		box(key,GOLD if chosen else TEXT,2)
		center(i+1,key,19,INK,3)
		if chosen:
			draw_circle(Vector2(x+155,565),20,INK,true,-1,true)
			draw_circle(Vector2(x+155,565),18,GOLD,true,-1,true)
			icon("check",x+143,553,24)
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
	action(Rect2(104,535,558,86),"继续闯祸",["pause",false],"play")
	menu_links(653)
	var task=data.book.task
	if task and not task.hidden:
		var hint=pad.label("Y") if pad_active() else "J"
		keycap(Rect2(105,743,43,35),hint,true)
		ink(task.name+"    "+("已完成" if task.done else "%d / %d"%[task.progress,task.need]),170,769,23,GOLD,1,486)
		ink(task.text,105,815,21,TEXT,1,574)
		register(Rect2(100,734,590,94),["panel","journal"])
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
