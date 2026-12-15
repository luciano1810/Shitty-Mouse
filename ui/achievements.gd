extends "res://ui/menus.gd"

const BADGE_LEFT=184.
const BADGE_RIGHT=881.
const BADGE_WIDTH=536.
const BADGE_SPREAD=8
const RUMORS={
	"alibi":"事发后，最好让现场少一位目击者。",
	"recursive":"保洁员也有清洁不到的盲区。",
	"late":"有些惊喜，经得起等待。",
	"parcel":"包裹会自己找路，还会喵。",
	"civil":"每条线路都值得留下纪念。",
	"review":"入住时床单明明是白的。",
	"salary":"在办公室也能创造可观的数字。",
	"equal":"不偏爱任何一种猫。",
	"whale":"百万大案，起因只有一个。",
	"calm":"有人忙着收拾残局，有人忙着嚼。",
	"witness":"多看一会儿，等最后一声响完。",
	"winter":"今天轮到谁给理赔员理赔？"
}
var badge_page=0
var badge_sheets=[]
var badge_tabs=[]

# The register is fixed while the title, pause or result screen is open.
# Build its pages once on entry. Each category starts on a new spread.
func show_badges(recent: bool=false) -> void:
	panel="badges"
	badge_page=0
	badge_sheets.clear()
	badge_tabs.clear()
	var b=data.book
	var groups={}
	for row in b.badges:
		if not groups.has(row.group):
			groups[row.group]=[]
		groups[row.group].append(row)
	for group in groups:
		var rows=groups[group]
		var count=rows.filter(func(row):return row.unlocked).size()
		badge_tabs.append([group+"  %d/%d"%[count,rows.size()],badge_sheets.size()])
		add_badge_pages(rows)
	if b.newBadges:
		var earned=b.badges.filter(func(row):return row.fresh)
		earned.sort_custom(func(a,z):return b.newBadges.find(a.name)>b.newBadges.find(z.name))
		if recent:
			badge_page=badge_sheets.size()
		add_badge_pages(earned)

func add_badge_pages(rows: Array) -> void:
	var first=badge_sheets.size()
	for start in range(0,rows.size(),BADGE_SPREAD):
		badge_sheets.append({"first":first,"rows":rows.slice(start,start+BADGE_SPREAD)})

func badge_book() -> void:
	desktop()
	open_spread()
	var b=data.book
	var sheet=badge_sheets[badge_page]
	var total=b.badges.size()
	var unlocked=b.history.unlocked.size()
	icon("stamp",BADGE_LEFT+1,122,49)
	ink("成就册",BADGE_LEFT+68,165,46,INK,2)
	ink("%d / %d"%[unlocked,total],BADGE_LEFT+292,148,26,RED,3,244,R)
	box(Rect2(BADGE_LEFT+292,163,244,7),PARCH,3)
	box(Rect2(BADGE_LEFT+292,163,244.*unlocked/total,7),RED,3)
	brand(BADGE_RIGHT,116,INK,.96)
	if b.newBadges:
		var first=badge_sheets.back().first
		button(Rect2(1251,119,166,53),"本案新增  %d"%b.newBadges.size(),["badge_group",first],sheet.first==first,20)
	for side in [BADGE_LEFT,BADGE_RIGHT]:
		draw_rect(Rect2(side,188,BADGE_WIDTH,3),INK)
		hr(side,701,BADGE_WIDTH,INK)
	for i in badge_tabs.size():
		var entry=badge_tabs[i]
		# Keep the left pair in place. The right page has three category tabs.
		var cols=2 if i<2 else badge_tabs.size()-2
		var width=(BADGE_WIDTH+10.)/cols-10.
		var x=(BADGE_LEFT if i<2 else BADGE_RIGHT)+(i if i<2 else i-2)*(width+10.)
		var pt=mini(22,floori(22*(width-12.)/maxf(1.,tw(entry[0],22,1))))
		button(Rect2(x,203,width,51),entry[0],["badge_group",entry[1]],sheet.first==entry[1],pt)
	for i in sheet.rows.size():
		badge_card(sheet.rows[i],BADGE_LEFT if i%2==0 else BADGE_RIGHT,269+int(i/2)*107)
	var n=badge_sheets.size()
	if badge_page>0:
		button(Rect2(BADGE_LEFT,724,152,52),"上一页",["badge_scroll",-1],false,22)
	center("%d / %d"%[badge_page+1,n],Rect2(BADGE_LEFT+152,724,232,52),22,INK,3)
	if badge_page+1<n:
		button(Rect2(BADGE_LEFT+384,724,152,52),"下一页",["badge_scroll",1],false,22)
	action(Rect2(1165,716,252,63),"返回",["panel",""],"back")

func badge_card(row: Dictionary,x: float,y: float) -> void:
	var earned=row.unlocked
	var color=RED if earned else SEA if row.value else QUIET
	var center_pt=Vector2(x+39,y+49)
	box(Rect2(x,y,BADGE_WIDTH,97),Color("#F8DE91") if row.fresh else PARCH if earned else Color("#F0E4C2"),4)
	draw_circle(center_pt,24,color if earned else EDGE,false,2,true)
	if earned:
		draw_circle(center_pt,21,color,false,1,true)
	elif row.value:
		draw_arc(center_pt,24,-PI*.5,TAU*row.value/row.goal-PI*.5,40,color,4,true)
	icon("stamp" if earned else "lock",x+25,y+35,28,color)
	var secret=not earned and RUMORS.has(row.id)
	ink("未证实的传闻" if secret else row.name,x+80,y+39,26,INK if earned else QUIET,2,280)
	if row.fresh:
		var tag=Rect2(x+462,y+13,52,31)
		box(tag,RED,2)
		center("新",tag,18,TEXT,2)
	elif data.mode=="pause" and row.has("pair") and row.pair.canAccept:
		button(Rect2(x+388,y+8,132,40),"接取任务",["badge_task",row.id],false,19)
	elif row.goal>1:
		ink("%d / %d"%[row.value,row.goal],x+360,y+37,21,color,3,154,R)
	if row.has("pair"):
		var p=row.pair
		badge_step(x+80,y+56,p.taskName,p.taskDone,p.active)
		badge_step(x+294,y+56,p.challengeName,p.challengeDone,false)
	else:
		var hint=RUMORS[row.id] if secret else row.hint
		var pt=mini(21,floori(21*435./maxf(1.,tw(hint,21,1))))
		ink(hint,x+80,y+75,pt,QUIET,1,436)

func badge_step(x: float,y: float,label: String,done: bool,active: bool) -> void:
	if done or active:
		icon("check" if done else "target",x,y,22,SEA if done else RED)
	else:
		draw_circle(Vector2(x+11,y+11),8,QUIET,false,1.6,true)
	ink(label,x+30,y+19,20,SEA if done else RED if active else QUIET,1,182)
