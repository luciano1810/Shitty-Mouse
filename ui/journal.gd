extends "res://ui/achievements.gd"

const JOURNAL_TABS=["主线任务","短任务","地区挑战","事故连锁","个人纪录","食物图鉴"]
const JOURNAL_SYMBOLS=["target","book","pin","alert","stamp","paw"]
var journal_tab=0
var journal_page=0
var journal_limit=0
var journal_pending=""
var journal_quick=false
var journal_catalog=false
var journal_marked=""

func show_journal(tab_index: int) -> void:
	panel="journal"
	journal_tab=posmod(tab_index,JOURNAL_TABS.size())
	journal_page=0
	journal_limit=0
	journal_catalog=data.mode=="title"
	journal_marked=""

func journal_pages(count: int) -> void:
	journal_limit=maxi(0,count-1)
	journal_page=clampi(journal_page,0,journal_limit)
	if journal_limit>0:
		if journal_page>0:
			button(Rect2(1022,735,118,51),"上一页",["book_scroll",-1],false,21)
		center("%d / %d"%[journal_page+1,count],Rect2(1144,735,120,51),22,INK,3)
		if journal_page<journal_limit:
			button(Rect2(1271,735,118,51),"下一页",["book_scroll",1],false,21)

func journal() -> void:
	desktop()
	page_board(Rect2(117,71,1366,754),320)
	art("clip",Rect2(1254,39,72,118))
	art("rings",Rect2(67,114,110,680))
	brand(184,120,INK,.96)
	hr(179,193,218,INK)
	for i in JOURNAL_TABS.size():
		var r=Rect2(167,212+i*74,235,55)
		var selected=i==journal_tab
		var foc=focused(["book_tab",i])
		if selected or hovered(r) or foc:
			var y=r.position.y-(2. if foc else 0.)
			if foc:
				draw_colored_polygon(PackedVector2Array([Vector2(170,y+4),Vector2(405,y+4),Vector2(420,y+31.5),Vector2(405,y+59),Vector2(170,y+59)]),GOLD if selected else INK)
			draw_colored_polygon(PackedVector2Array([Vector2(167,y),Vector2(402,y),Vector2(417,y+27.5),Vector2(402,y+55),Vector2(167,y+55)]),INK if selected else GOLD)
		icon(JOURNAL_SYMBOLS[i],187,r.position.y+14-(2. if foc else 0.),27,GOLD if selected else INK)
		ink(JOURNAL_TABS[i],234,r.position.y+36-(2. if foc else 0.),24,GOLD if (selected and foc) else TEXT if selected else INK,2)
		register(r,["book_tab",i])
	var b=data.book
	hr(179,677,218,INK)
	ink("累计印章",180,717,20,QUIET,1)
	ink("%d"%int(b.history.stamps),277,719,27,RED,3,116,R)
	button(Rect2(167,744,235,52),"返回",["panel",""],false,23)
	ink(JOURNAL_TABS[journal_tab],490,164,41,INK,2)
	ink("%02d / %02d"%[journal_tab+1,JOURNAL_TABS.size()],1235,164,22,QUIET,3,166,R)
	draw_rect(Rect2(490,187,918,3),INK)
	hr(490,710,918,INK)
	if pad_active():
		ink(pad.label("LB")+" / "+pad.label("RB")+"  切换",492,768,20,QUIET,1,210)
	match journal_tab:
		0: story_page(b)
		1:
			if journal_catalog:
				task_catalog(b)
			else:
				assignment_page(b)
		2: regions_page(b)
		3: evidence_page(b)
		4: records_page(b)
		5: flavors_page()

func wrap_story_lines(txt: String, pt: int, max_w: float) -> Array[String]:
	var lines: Array[String] = []
	var cur := ""
	for i in txt.length():
		var ch := txt.substr(i, 1)
		if ch == "\n":
			lines.append(cur)
			cur = ""
			continue
		if not cur.is_empty() and tw(cur + ch, pt, 1) > max_w:
			lines.append(cur)
			cur = ch
		else:
			cur += ch
	if not cur.is_empty():
		lines.append(cur)
	return lines

func story_page(b: Dictionary) -> void:
	journal_pages(1)
	var sj = b.get("storyJournal")
	var live: bool = data.mode == "pause"
	var ch_title := str(sj.get("title", "第 1 章 · 七年零鼠患")) if sj is Dictionary else "第 1 章 · 七年零鼠患"
	var story_txt := str(sj.get("story", "")) if sj is Dictionary else ""
	var recap_txt := str(sj.get("recap", "")) if sj is Dictionary else ""
	var rows: Array = sj.get("quests", []) if sj is Dictionary else b.get("story", [])
	var pinned_id := str(sj.get("pinned", b.get("pinnedStory", ""))) if sj is Dictionary else str(b.get("pinnedStory", ""))

	# 顶部：沉浸式当前章节故事卷宗卡片（讲故事，绝不提前剧透后面章节）
	var story_box := Rect2(490.0, 210.0, 912.0, 176.0)
	box(story_box, INK, 6)
	draw_rect(Rect2(490.0, 210.0, 8.0, 176.0), GOLD)
	ink(ch_title, 518.0, 250.0, 28, GOLD, 2, 680.0)
	ink("正在进行", 1246.0, 246.0, 18, MINT, 2, 136.0, R)
	var slines := wrap_story_lines(story_txt, 19, 858.0)
	for li in mini(4, slines.size()):
		ink(slines[li], 518.0, 286.0 + float(li) * 28.0, 19, TEXT, 1, 862.0)

	# 中部：仅显示当前活跃目标（点击任意卡片即可锁定 / 取消 3D 方向标记）
	ink("当前目标", 494.0, 424.0, 23, INK, 2)
	var pinned_label := ""
	for item in rows:
		if item is Dictionary and str(item.get("id", "")) == pinned_id:
			pinned_label = str(item.get("label", item.get("title", "")))
	if not pinned_label.is_empty():
		ink("已锁定 3D 标记：" + pinned_label, 960.0, 424.0, 19, RED, 2, 442.0, R)
	else:
		ink("点击下方任务即可锁定 / 取消 3D 方向标记", 940.0, 424.0, 18, QUIET, 1, 462.0, R)
	hr(492.0, 438.0, 908.0)

	if rows.is_empty():
		ink("先在眼前探索看看，最新线索会自动记入卷宗。", 496.0, 494.0, 21, QUIET, 1, 880.0)
	else:
		var count: int = mini(3, rows.size())
		for slot in count:
			var q: Dictionary = rows[slot]
			var qid := str(q.get("id", ""))
			var pinned: bool = (qid == pinned_id) or bool(q.get("pinned", false))
			var y := 454.0 + float(slot) * 80.0
			var row_rect := Rect2(490.0, y, 912.0, 70.0)
			var cmd := ["story_pin", qid]
			var is_hot: bool = live and (hovered(row_rect) or focused(cmd))
			if pinned:
				box(row_rect, INK, 5, GOLD, 2.0)
			elif is_hot:
				box(row_rect, CARD_FOCUS, 5, INK, 1.5)
			else:
				box(row_rect, Color(PARCH.r, PARCH.g, PARCH.b, 0.78), 5)
			icon("target" if pinned else "pin", 508.0, y + 22.0, 26.0, GOLD if pinned else RED)
			ink(str(q.get("title", "")), 546.0, y + 31.0, 22, GOLD if pinned else INK, 2, 666.0)
			ink(str(q.get("desc", "")), 546.0, y + 57.0, 17, TEXT if pinned else QUIET, 1, 676.0)
			if live:
				var badge_rect := Rect2(1240.0, y + 14.0, 146.0, 42.0)
				box(badge_rect, GOLD if pinned else PAPER, 4, INK if pinned else EDGE, 1.5)
				center("已锁定" if pinned else "锁定标记", badge_rect, 18, INK, 2)
				register(row_rect, cmd)
			else:
				ink("当前目标", 1238.0, y + 42.0, 19, QUIET, 1, 148.0, R)

	if not recap_txt.is_empty():
		ink(recap_txt, 494.0, 756.0 if pinned_id.is_empty() else 698.0, 18, QUIET, 1, 900.0)
	if live and not pinned_id.is_empty():
		button(Rect2(491, 735, 192, 51), "取消锁定标记", ["story_pin", ""], false, 20)

func task_catalog(b: Dictionary) -> void:
	var rows=b.catalog
	journal_pages(ceili(rows.size()/6.))
	ink("已完成   %d / %d"%[b.history.known.size(),b.total],491,232,23,SEA,1)
	if data.mode!="title":
		button(Rect2(1197,198,207,45),"本案任务",["book_catalog"],false,20)
	for i in mini(6,rows.size()-journal_page*6):
		var entry=rows[journal_page*6+i]
		var y=277+i*75
		if entry[4]:
			icon("check",496,y-20,25,SEA)
		else:
			draw_circle(Vector2(508,y-9),9,EDGE,false,2,true)
		ink(entry[0]+"  /  "+entry[1],543,y,23,INK,2,666)
		ink("+%d 印章"%entry[3],1210,y,19,RED,1,187,R)
		ink(entry[2],543,y+30,20,QUIET,1,849)
		hr(494,y+44,902)

func assignment_page(b: Dictionary) -> void:
	var q=b.task
	journal_pages(ceili(b.log.size()/4.))
	var live=data.mode=="pause"
	var total=b.stamps+b.completed*3
	var title="短任务  %d     ·     地区挑战  %d     ·     印章  +%d"%[b.count,b.completed,total]
	ink(title,494,230,22,SEA,1,699)
	button(Rect2(1197,198,207,45),"任务图鉴",["book_catalog"],false,20)
	if q:
		box(Rect2(490,257,914,150),INK,4)
		var head=("已完成" if q.done else "进行中" if live else "结案时")+"  /  "+q.name
		ink(head,514,302,30,GOLD if q.done else TEXT,2,622)
		ink("印章 +%d"%q.reward,1173,299,23,GOLD,2,206,R)
		ink(q.text,515,344,24,TEXT,1,712)
		ink("%d / %d"%[q.progress,q.need],1231,344,22,MINT,3,147,R)
		box(Rect2(515,370,629,9),QUIET,3)
		var fraction=(q.step-1+float(q.progress)/maxf(q.need,1))/q.steps
		if fraction>0:
			box(Rect2(515,370,629*fraction,9),MINT,3)
		if q.steps>1:
			ink("第 %d / %d 步"%[q.step,q.steps],1156,383,18,MINT,1,220,R)
	if q and live:
		button(Rect2(491,425,188,53),"更换任务" if pad_active() else "R  更换任务",["task","swap"],false,21)
		var toggle="显示提示" if q.hidden else "隐藏提示"
		button(Rect2(692,425,211,53),toggle if pad_active() else "H  "+toggle,["task","hide"],false,21)
	elif b.newBest:
		ink("本案纪录  "+"、".join(b.newBest),495,457,22,SEA,1,900)
	ink("本案已完成",494,525,24,INK,2)
	hr(493,542,903)
	if not b.log:
		ink("暂无记录",493,607,23,QUIET,1)
	for i in mini(4,b.log.size()-journal_page*4):
		var entry=b.log[journal_page*4+i]
		var y=576+i*39
		ink(duration(entry[2]),496,y,20,QUIET,3)
		ink(entry[0],631,y,22,INK,1)
		ink("印章 +%d"%entry[1],1114,y,21,SEA,1,279,R)

func regions_page(b: Dictionary) -> void:
	var total_pages=maxi(1,ceili(b.challenges.size()/8.))
	journal_pages(total_pages)
	var start=journal_page*8
	var end=mini(b.challenges.size(),start+8)
	var live=data.mode=="pause"
	var count=b.history.districts.size() if data.mode=="title" else b.completed
	ink("已完成   %d / %d"%[count,b.challenges.size()],491,230,22,SEA,1)
	ink("每项  +3 印章",1122,230,21,RED,1,275,R)
	for slot in end-start:
		var i=start+slot
		var row=b.challenges[i]
		var y=265+58*slot
		var done=row[3] if data.mode!="title" else row[4]
		if done:
			icon("check",495,y-20,26,SEA)
		elif row[0]==b.region:
			icon("pin",495,y-20,26,RED)
		else:
			draw_circle(Vector2(507,y-9),9,EDGE,false,2,true)
		ink(row[1],539,y,23,INK,2,410)
		var status="已完成" if done else "未收集" if data.mode=="title" else row[5]
		if row[4] and not done:
			status+="  ·  曾完成"
		ink(status,921,y,20,SEA if done else QUIET,1,319,R)
		ink(row[2],539,y+23,19,QUIET,1,696)
		if live and not done:
			var pinned=journal_marked==row[0] and data.city.waypoint!=null
			button(Rect2(1251,y-22,145,50),"已标记" if pinned else "地图标记",["task_pin",row[0]],pinned,20)
		if slot+1<end-start:
			hr(491,y+31,904)
	if journal_marked and live:
		ink("目的地  "+data.city.waypoint.name if data.city.waypoint else "暂无可标记的地点",971,768,20,SEA,1,433,R)

func evidence_page(b: Dictionary) -> void:
	var report=b.report
	var spreads=[]
	for chain in report.chains:
		for i in ceili(chain.steps.size()/7.):
			spreads.append([chain,i*7])
	journal_pages(spreads.size())
	if not spreads:
		icon("alert",903,320,64,SEA)
		center("暂无连锁记录",Rect2(491,404,907,61),32,INK,2)
		return
	var evidence=spreads[journal_page][0]
	var start=int(spreads[journal_page][1])
	var lead=report.best and evidence.id==report.best.id
	var drop=report.bestDrop and evidence.id==report.bestDrop.id
	var label="最大连锁" if lead else "连锁记录"
	if drop:
		label="最大连锁   /   最贵的一坨" if lead else "最贵的一坨"
	ink(label,492,232,24,SEA,2)
	ink(evidence.title,492,286,32,INK,2,550)
	ink(money(evidence.total),1025,287,36,RED,3,372,R)
	ink(duration(evidence.time)+"    "+evidence.where,493,323,21,QUIET,1,695)
	ink("共 %d 笔"%evidence.count,1188,323,21,QUIET,1,208,R)
	hr(492,345,906,INK)
	for i in mini(7,evidence.steps.size()-start):
		var item=evidence.steps[start+i]
		var y=385+i*47
		draw_circle(Vector2(506,y-8),6,SEA,true,-1,true)
		if i<6 and start+i+1<evidence.steps.size():
			draw_line(Vector2(506,y-1),Vector2(506,y+33),EDGE,2)
		ink(duration(item.time),535,y,19,QUIET,3)
		ink(item.label+(" ×%d"%item.n if item.n>1 else ""),658,y,23,INK,1,490)
		ink(money(item.amount) if item.amount else "—",1133,y,22,RED if item.amount else QUIET,3 if item.amount else 1,259,R)
		hr(534,y+13,867)

func records_page(b: Dictionary) -> void:
	journal_pages(1)
	var rows=[["loss","最高定损"],["chain","最大连锁"],["drop","最贵的一坨"],["longest","最长连锁"],["escape","脱身次数"],["paid","最高实赔"]]
	ink("结案  %d    ·    完成任务  %d    ·    收集  %d / %d"%[b.history.rounds,b.history.tasks,b.history.known.size(),b.total],493,234,22,SEA,1,542)
	var slam_record="连弹   本局 ×%d    纪录 ×%d"%[b.slam,b.history.best.slam.value]
	ink(slam_record,1044,234,21,RED if "最长连弹" in b.newBest else SEA,2,346,R)
	for i in rows.size():
		var row=rows[i]
		var entry=b.history.best[row[0]]
		var x=492+i%2*459
		var y=261+int(i/2)*145
		var fresh=row[1] in b.newBest
		box(Rect2(x,y,437,131),GOLD if fresh else PARCH,3)
		ink(row[1],x+18,y+36,22,INK,2)
		if fresh:
			ink("新纪录",x+298,y+35,19,RED,2,120,R)
		var value=money(entry.value) if i not in [3,4] else "%d "%entry.value+("笔" if i==3 else "次")
		ink(value if entry.value else "—",x+18,y+81,33,RED,3,400)
		ink(entry.note if entry.value else "",x+19,y+114,19,QUIET,1,397)

func flavors_page() -> void:
	var rows=data.book.food
	journal_pages(ceili(rows.size()/6.))
	var labels=["食材","口味","气味","范围","湿滑时间","效果"]
	var xs=[493,696,843,976,1109,1272]
	for i in labels.size():
		ink(labels[i],xs[i],252,22,QUIET,1)
	draw_rect(Rect2(492,270,906,2),INK)
	for i in mini(6,rows.size()-journal_page*6):
		var row=rows[journal_page*6+i]
		var y=317+i*69
		ink(row[0],xs[0],y,22,INK,1,200)
		ink(row[1],xs[1],y,23,SEA,2,130)
		for j in 3:
			# Durian reaches five scent marks. Keep the same scale for other recipes.
			for k in (5 if j==0 else 4):
				var on=k<row[j+2]
				draw_circle(Vector2(xs[j+2]+8+k*21,y-9),6,SEA if on else EDGE,true,-1,true)
		ink(row[5],xs[5],y,21,RED if row[5]!="—" else QUIET,1,137)
		hr(493,y+24,902)
	if data.mode=="pause" and data.hud.effect:
		icon("bolt",493,746,25,RED)
		ink(data.hud.effect.text,533,768,22,INK,1,436)
