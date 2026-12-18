extends "res://ui/journal.gd"

const CLAIM_TABS=["定损明细","行为统计","现场观察","事故记录","历史案件"]
const STAMP_DROP=.24
var stamp_case=-1
var stamp_at=0
var stamp_heard=false

func pages(total: int,per_page: int) -> int:
	claim_limit=maxi(0,ceili(float(total)/per_page)-1)
	claim_offset=clampi(claim_offset,0,claim_limit)
	if claim_limit:
		for i in 2:
			var x=1193+i*173
			var r=Rect2(x,669,52,44)
			var available=claim_offset>0 if i==0 else claim_offset<claim_limit
			var cmd=["scroll",i*2-1]
			var foc=available and focused(cmd)
			var c=INK if available else EDGE
			if foc:
				box(Rect2(r.position+Vector2(2.,3.),r.size),INK,3)
				box(Rect2(r.position+Vector2(0.,-2.),r.size),GOLD,3,INK,2)
				icon("back" if i==0 else "arrow",x+13,676,26,INK)
			else:
				box(r,GOLD if hovered(r) and available else CLEAR,3,c,2)
				icon("back" if i==0 else "arrow",x+13,678,26,c)
			if available:
				register(r,cmd)
		center("%d / %d"%[claim_offset+1,claim_limit+1],Rect2(1247,669,116,44),21,INK,3)
	return claim_offset*per_page

func separator(x: float,y: float,w: float) -> void:
	draw_dashed_line(Vector2(x,y),Vector2(x+w,y),EDGE,1.5,5)

func outcome_art(cause: String,rect: Rect2) -> void:
	if cause=="shipwreck":
		var p=rect.get_center()
		var s=rect.size.x/112.
		draw_circle(p,50*s,SEA)
		var tilt=Transform2D(.38,p+Vector2(2,-4)*s).scaled_local(Vector2(s,s))
		draw_colored_polygon(tilt*PackedVector2Array([Vector2(-35,0),Vector2(37,0),Vector2(25,17),Vector2(-25,17)]),TEXT)
		draw_colored_polygon(tilt*PackedVector2Array([Vector2(-22,-20),Vector2(13,-20),Vector2(19,-5),Vector2(-22,-5)]),TEXT)
		for i in 3:
			draw_circle(tilt*Vector2(-15+i*11,-12),3.3*s,SEA)
		for row in 2:
			var line=PackedVector2Array()
			for j in 41:
				line.append(p+Vector2((j-20)*1.56,17+10*row+sin(j*.47)*2.6)*s)
			draw_polyline(line,SEA,9*s,true)
			draw_polyline(line,GOLD,4*s,true)
		return
	var illustration={"airportStaff":"agent","engine":"explosion","airCrash":"explosion","nuclear":"explosion","tank":"explosion","swarm":"cat"}.get(cause,cause)
	art("end_"+illustration,rect)

func stamp_motion(case_date: int) -> float:
	var now=Time.get_ticks_msec()
	if stamp_case!=case_date:
		stamp_case=case_date
		stamp_at=now
		stamp_heard=false
	var elapsed=(now-stamp_at)*.001
	var reduced=game.stage and game.stage.reduced_motion
	if reduced:
		elapsed=1.
	if elapsed>=STAMP_DROP and not stamp_heard:
		stamp_heard=true
		game.enqueue(["stamp"])
	var t=elapsed-STAMP_DROP
	if t>=0. and t<.28:
		# Only the report flutters. The desk and the player camera stay still.
		var amplitude=pow(1.-t/.28,2.)
		var offset=Vector2(3.*sin(t*92.),7.*cos(t*72.))*amplitude
		plane(ui_origin+offset*factor,factor)
	return elapsed

func claim_stamp(paid: bool,elapsed: float) -> void:
	var flight=clampf(elapsed/STAMP_DROP,0.,1.)
	var lift=1.-flight*flight
	var t=elapsed-STAMP_DROP
	var squash=sin(PI*t/.11) if t>0. and t<.11 else 0.
	var dimensions=Vector2(192,102)*(1.+lift*.42)*Vector2(1.+.06*squash,1.-.13*squash)
	var middle=Vector2(464,142)+Vector2(34,-74.)*lift
	tilt(Vector2.ZERO,10*lift,middle)
	art("paid" if paid else "denied",Rect2(middle-dimensions*.5,dimensions))
	tilt(Vector2.ZERO)

func denial_note(message: String) -> void:
	var split=message.length()
	while split>1 and tw(message.left(split),18,1)>382:
		split-=1
	if split<message.length():
		ink(message.left(split),155,456,18,RED,1,382)
		ink(message.substr(split),155,477,18,RED,1,382)
	else:
		ink(message,155,468,18,RED,1,382)

func report_sheet() -> void:
	desktop()
	var result=data.result
	var report=result.report
	var entry=result.entry
	var paid=entry.rate>0
	var clr=SEA if paid else RED
	var elapsed=stamp_motion(int(entry.d))
	page_board(Rect2(110,64,1380,772),476)
	brand(153,111,INK,.84)
	claim_stamp(paid,elapsed)
	ink(report.number,155,202,18,QUIET,3)
	draw_rect(Rect2(155,224,382,3),INK)
	ink("定损总额",155,270,24,INK,1)
	amount_label(report.damage,152,351,382,76,INK)
	box(Rect2(153,377,385,61),clr,3)
	ink("实际赔付",172,416,22,TEXT,1)
	if paid and report.damage > 0:
		var rate=Rect2(277,391,60,33)
		box(rate,TEXT,3)
		center("%d%%"%entry.rate,rate,21,SEA,3)
	ink(money(entry.payout),342,417,27,TEXT,3,177,R)
	if not paid:
		denial_note(entry.get("denial",""))
	ink(result.rank,155,505 if paid else 522,40,INK,2,380)
	ink(result.slogan,155,545 if paid else 554,22,INK,1,380)
	box(Rect2(155,573,380,9),Color("#CCBA93"),3)
	box(Rect2(155,573,380*clampf(result.progress,0,1),9),SEA,3)
	var next=result.next
	ink(next,155,615,mini(20,floori(20*382/maxf(1,tw(next,20,0)))),QUIET)
	separator(155,651,382)
	ink("存活  "+duration(report.lived),155,699,22,INK,1)
	ink("追击  %d 级"%report.level,346,699,22,INK,1,191,R)
	button(Rect2(156,748,234,58),"重新选角",["again",true],false,23)
	if entry.k in ["airCrash","nuclear","shipwreck"]:
		button(Rect2(404,748,132,58),"看现场",["panel","aftermath"],false,22)
	outcome_art(entry.k,Rect2(649,99,112,112))
	var story=result.get("story")
	var main_title=result.title
	if story is Dictionary:
		var sid=str(story.get("id",""))
		var badge=str(story.get("badge",""))
		var end_tag="结局 %d/%d"%[int(story.get("endingsCount",0)),int(story.get("endingsTotal",3))]
		if sid in ["shipwreck","airCrash","nuclear","speedrun"]:
			main_title=str(story.get("title",result.title))
		ink(badge+"   ·   "+end_tag,789,112,17,RED if sid in ["shipwreck","airCrash","nuclear","speedrun"] else SEA,2,450)
	ink(main_title,787,156,42,INK,2,449)
	ink(result.reason,789,196,mini(23,floori(23*456/maxf(1,tw(result.reason,23,1)))),QUIET,1)
	art("out",Rect2(1243,102,184,104))
	for i in 5:
		button(Rect2(648+i*156,235,150,56),CLAIM_TABS[i],["report_tab",i],claim_tab==i,23)
	match claim_tab:
		0: losses(report.items,report.get("requests",[]))
		1: behavior(report.stats.groups)
		2: observations(report.stats.scene)
		3: incidents(report)
		4: history(result.result.list,entry.d)
	draw_rect(Rect2(650,729,767,2),INK)
	if data.book.newBadges:
		button(Rect2(650,750,176,58),"新成就  +%d"%data.book.newBadges.size(),["panel","badges"],false,22)
	else:
		ink("鼠害理赔单",651,789,30,INK,2)
	button(Rect2(845,750,237,58),"任务档案" if pad_active() else "J   任务档案",["panel","journal"],false,22)
	action(Rect2(1118,747,294,63),"再来一局",["again",false],"repeat")
	if pad_active():
		footer_hints(
			[[pad.label("A"),"确认"]],
			[[pad.label("LB")+"/"+pad.label("RB"),"切页签"],[pad.label("Start"),"再来一局"],[pad.label("B"),"重新选角"]],
			848.)

func losses(items: Array,requests: Array) -> void:
	# Keep all unapproved quotes on their own sheets, outside the item subtotals.
	var rounded=maxi(1,ceili(items.size()/6.))*6
	var start=pages(rounded+requests.size(),6)
	if start>=rounded:
		quoted_items(requests,start-rounded)
		return
	ink("损失项目",655,335,22,QUIET,1)
	ink("次数",899,335,22,QUIET,1,109,R)
	ink("单价",1020,335,22,QUIET,1,170,R)
	ink("小计",1200,335,22,QUIET,1,216,R)
	draw_rect(Rect2(655,351,761,2),INK)
	for i in mini(6,items.size()-start):
		var item=items[start+i]
		var y=386+i*49
		ink(item.label,655,y,23,INK,1,237)
		ink(int(item.count),899,y,23,INK,3,109,R)
		ink(money(item.unit) if item.unit!=null else "多种单价",1020,y,23,QUIET,3,170,R)
		ink(money(item.amount),1200,y,24,INK,3,216,R)
		separator(655,y+15,761)
	var caption="共 %d 项"%items.size()
	if requests:
		caption+="    ·    后附 %d 笔未获批报价"%requests.size()
	ink(caption,655,699,21,QUIET,1)
	if items.is_empty():
		center("本案未产生损失",Rect2(655,362,761,300),28,QUIET)

func quoted_items(rows: Array,start: int) -> void:
	ink("索赔附单   /   未计入定损",655,335,22,RED,2)
	ink("申请金额",1200,335,22,QUIET,1,216,R)
	draw_rect(Rect2(655,351,761,2),INK)
	for i in mini(6,rows.size()-start):
		var row=rows[start+i]
		var y=386+i*49
		ink(row[0],655,y,23,INK,1,517)
		ink(money(row[1]),1200,y,24,QUIET,3,216,R)
		separator(655,y+15,761)
	ink("核赔部批注    以上项目，精神上支持。",655,699,21,RED,1,515)

func behavior(groups: Array) -> void:
	var start=pages(groups.size(),2)
	for i in mini(2,groups.size()-start):
		var group=groups[start+i]
		var x=655+409*i
		ink(group[0],x,348,28,SEA,2)
		draw_rect(Rect2(x,365,345,2),INK)
		for j in group[1].size():
			var v=group[1][j]
			var y=410+j*56
			ink(v[1],x,y,23,INK,1)
			ink("%d %s"%[v[2],v[3]],x+190,y,24,INK,1,154,R)
			if j<group[1].size()-1:
				separator(x,y+17,345)

func observations(rows: Array) -> void:
	claim_limit=0
	ink("现场情况不计入赔付",655,352,27,SEA,2)
	for i in rows.size():
		var x=655+410*(i%2)
		var y=438+int(i/2)*96
		var v=rows[i]
		ink(v[1],x,y,23,INK,1)
		ink("%d %s"%[v[2],v[3]],x+160,y,30,INK,2,190,R)
		hr(x,y+26,350)

func incidents(report: Dictionary) -> void:
	var events=report.incidents
	var summary=data.book.report
	var cards=[summary.best,summary.bestDrop]
	for i in 2:
		var x=651+i*388
		var r=Rect2(x,311,374,80)
		var item=cards[i]
		var ccmd=["chain_page",item.id] if item else []
		var cfoc=item!=null and focused(ccmd)
		if cfoc:
			box(Rect2(r.position+Vector2(3.,4.),r.size),INK,3)
			box(Rect2(r.position+Vector2(0.,-2.),r.size),CARD_FOCUS,3,INK,2)
		else:
			box(r,GOLD if item and hovered(r) else PARCH,3)
		var dy=-2. if cfoc else 0.
		ink("最大连锁" if i==0 else "最贵的一坨",x+13,340+dy,20,SEA,2)
		ink(money(item.total) if item else "—",x+149,341+dy,22,RED,3,209,R)
		ink(item.title if item else "暂无记录",x+13,375+dy,20,INK,1,311)
		if item:
			icon("arrow",x+333,354+dy,22)
			register(r,ccmd)
	var start=pages(events.size()+1,3)
	for i in mini(3,events.size()+1-start):
		var idx=start+i
		var ev=events[events.size()-idx] if idx else {"text":data.result.title,"sub":data.result.reason,"time":report.lived}
		var y=430+i*85
		ink(duration(ev.time),655,y,23,RED,3)
		ink(ev.text,783,y,24,INK,2,624)
		ink(ev.get("sub",""),783,y+34,21,QUIET,0,624)
		hr(655,y+52,758)

func history(entries: Array,case_time: float) -> void:
	var start=pages(entries.size(),6)
	if not entries:
		icon("stamp",1006,392,62,QUIET)
		center("暂无历史案件",Rect2(655,466,761,65),32,INK,2)
		center("下一张结案单会排在这里。",Rect2(655,535,761,40),22,QUIET)
		return
	ink("日期 · 结案",655,333,21,QUIET,1)
	ink("称号",785,333,21,QUIET,1)
	ink("定损总额",965,333,21,QUIET,1,174,R)
	ink("实际赔付",1190,333,21,QUIET,1,225,R)
	draw_rect(Rect2(655,349,762,2),INK)
	for i in mini(6,entries.size()-start):
		var row=entries[start+i]
		var y=385+i*49
		var date=Time.get_date_dict_from_unix_time(int(row.get("d",0)*.001)+Time.get_time_zone_from_system().bias*60)
		if row.get("d")==case_time:
			box(Rect2(647,y-29,778,42),GOLD,2)
		ink("%02d / %02d"%[date.month,date.day],655,y,20,INK,3)
		if row.get("k") is String:
			outcome_art(row.k,Rect2(743,y-25,34,34))
		ink(row.r,785,y,22,INK,1,166)
		ink(money(row.s),953,y,22,INK,3,186,R)
		if not row.has("payout"):
			ink("—",1215,y,22,QUIET,1,200,R)
		elif row.rate:
			if row.get("s",0)>0:
				ink("%d%%"%row.rate,1154,y,19,SEA,3,66,R)
			ink(money(row.payout),1223,y,23,SEA,3,192,R)
		else:
			ink("不予理赔",1215,y,22,RED,1,200,R)
	var r=Rect2(655,664,173,49)
	var clr_foc=focused(["clear"])
	if clr_foc:
		box(Rect2(r.position+Vector2(3.,4.),r.size),GOLD,3)
		box(Rect2(r.position+Vector2(0.,-2.),r.size),RED,3,INK,2)
		center("▸ 清空记录",Rect2(r.position+Vector2(0.,-2.),r.size),21,TEXT,2)
	else:
		box(r,RED if hovered(r) else CLEAR,3,RED,2)
		center("清空记录",r,21,TEXT if hovered(r) else RED)
	register(r,["clear"])
