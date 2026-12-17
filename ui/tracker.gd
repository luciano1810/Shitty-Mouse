extends "res://ui/claims.gd"

const METER_ART={
	"gut":preload("res://ui/art/ic_gut.svg"),
	"lock":preload("res://ui/art/ic_lock.svg"),
	"bolt":preload("res://ui/art/ic_bolt.svg")
}
var hud_size = Vector2.ZERO
var last_picker = ""
var pick_count = 0
var last_selection = -1
var last_cash = 0
var cash_time = -10.
var cash_big = false
var above = 10.
var journal_edge = 190.
var right_edge = 245.
var jet_phase = 0.
var jet_last_time = -1.

func meter(y: float,symbol: String,title: String,label: String,t: float,tone: Color) -> void:
	# A solid badge with a dark pictogram stays legible over any backdrop.
	var pos=Vector2(67,y+20)
	draw_circle(pos,20,Color(tone,.18),true,-1,true)
	draw_circle(pos,17,tone,true,-1,true)
	draw_texture_rect(METER_ART[symbol],Rect2(pos-Vector2(14,14),Vector2(28,28)),false,INK)
	ink(title,98,y+21,21,TEXT,1)
	ink(label,230,y+21,21,tone,1,106,R)
	box(Rect2(99,y+34,237,8),Color("#536760"),2)
	box(Rect2(99,y+34,237*clampf(t,0,1),8),tone,2)

func gut_percent(value: float) -> String:
	return "<1%" if value>0. and value<.01 else "%d%%"%floori(value*100.+.00001)

func gut_meter(h: Dictionary,y: float) -> void:
	var b=h.budget
	var title="肚子里的料"
	var label="空了" if h.empty else "只够挣脱" if h.gut<h.minGut else gut_percent(h.gut)
	var tone=VERMILION if h.gut<h.minGut else GOLD
	if b:
		title="消耗 "+gut_percent(b.cost)
		label="余 "+gut_percent(b.remaining)
		if b.reload:
			label="补至 "+gut_percent(b.remaining)
		elif b.remaining<h.minGut:
			tone=VERMILION
			label="仅能挣脱" if b.remaining>0. else "无法挣脱"
	meter(y,"gut",title,label,h.gut,tone)
	# 深色部分会在这一发扣掉。刻度以下必须留给挣脱。
	if b:
		box(Rect2(99+237*maxf(0.,h.gut-b.cost),y+34,237*b.cost,8),Color(INK,.57),2)
	draw_rect(Rect2(98+237*h.minGut,y+31,2,14),TEXT)
	meter(y+61,"lock","括约肌松紧",h.slackLabel,h.slack,VERMILION if h.slack>h.leakAt else MINT)
	draw_rect(Rect2(98+237*h.leakAt,y+92,2,14),TEXT)

func charge_dial(h: Dictionary) -> void:
	var b=h.budget
	var pos=Vector2(hud_size.x*.5,hud_size.y*.726)
	var full=h.charge>=1.
	var capped=b.limit<1.
	var tint=VERMILION if b.over>.52 else GOLD if full else MINT
	if h.effect and h.effect.burst and not capped and not game.stage.reduced_motion:
		var t=fposmod(data.time*1.5,1.)
		draw_arc(pos,32+18*t,0,TAU,64,Color(GOLD,1.-t),4,true)
	draw_circle(pos,31,HUD,true,-1,true)
	draw_arc(pos,26,0,TAU,64,QUIET,4,true)
	var top=-PI*.5
	if capped:
		draw_arc(pos,26,top+TAU*b.limit,top+TAU,64,Color(VERMILION,.65),4,true)
	if h.charge>0.:
		draw_arc(pos,26,top,top+TAU*h.charge,64,tint,4,true)
	if b.over>0.:
		draw_arc(pos,34,top,top+TAU*b.over,64,VERMILION,5,true)
	center("%d%%"%floori(h.charge*100.),Rect2(pos-Vector2(25,12),Vector2(50,24)),16,tint,2)
	if full or capped:
		var hint="松手原地释放" if b.blocked else "松手向前喷射"
		if capped:
			hint="料不足，最多蓄到 %d%%"%floori(b.limit*100.)
		if b.over>.52:
			hint="快松手！即将失控"
		var chip=Rect2(pos.x-114,pos.y+43,228,37)
		box(chip,HUD,5)
		center(hint,chip,18,VERMILION if capped or b.over>.52 else GOLD)

func tracker(h: Dictionary) -> void:
	if last_cash!=h.loss:
		var delta=h.loss-last_cash
		cash_big=delta>=2000 or h.get("chain")!=null
		cash_time=data.time
		last_cash=h.loss
	paper(Rect2(35,35,317,136),TEXT)
	for i in 23:
		var edge=Vector2(37+i*13.6,167)
		draw_colored_polygon(PackedVector2Array([edge,edge+Vector2(13.6,0),edge+Vector2(6.8,11)]),TEXT)
	ink("累计损失",55,65,19,QUIET,1)
	icon("heart",301,50,28,RED if h.lives else EDGE)
	var cash_age=data.time-cash_time
	var cash_pop=0.
	if cash_age>=0. and cash_age<.46 and not game.stage.reduced_motion:
		var u=cash_age/.46
		cash_pop=sin(PI*minf(1.,u*1.75))*pow(1.-u,1.25)*(1. if cash_big else .35)
	var cash_pt=54+roundi(cash_pop*(9. if cash_big else 3.))
	var cash_y=118.-cash_pop*(6. if cash_big else 2.)
	var cash_tint=VERMILION if (cash_big and cash_age<.52) else RED if cash_age<.37 else INK
	amount_label(h.loss,53,cash_y,276,cash_pt,cash_tint)
	separator(53,129,279)
	ink("追击 %d 级"%h.level,55,158,20,INK,1)
	level_marks(164,140,h.level,28)
	var y=hud_size.y-237
	box(Rect2(36,y,321,200),HUD,5,TEXT,2)
	gut_meter(h,y+17)
	meter(y+139,"bolt","体力","%d%%"%roundi(h.stamina*100),h.stamina,VERMILION if h.stamina<.2 else Color("#a9d3ff"))
	if h.type or h.noise or h.pouch>0:
		var txt="动静   "+h.noise if h.noise else ""
		if h.pouch>0:
			txt+=("    ·    " if txt else "")+"存粮 1"
		if h.type:
			txt+=("    ·    " if txt else "")+h.type
		var chip=Rect2(36,y-52,minf(tw(txt,19,1)+36,321),42)
		box(chip,HUD,7)
		center(txt,chip,19,GOLD)
	if h.budget:
		charge_dial(h)
	if h.pulse in ["hurt","bad","hit","damage","dash"]:
		var tint=Color(1.,.29,.17,.042) if h.pulse!="dash" else Color(.48,.98,.93,.015)
		for i in 7:
			draw_rect(Rect2(Vector2.ZERO,hud_size).grow(-i*3.),tint,false,6.,true)
	var x=hud_size.x-275
	var sheet_rect=Rect2(x,36,238,156)
	paper(sheet_rect)
	atlas.local(Rect2(x+8,44,222,140))
	register(sheet_rect,["map"])
	if touching or DisplayServer.is_touchscreen_available():
		button(Rect2(x-60,36,44,44),"Ⅱ",["pause",true],false,21)
	# Keep the area under the map free. The sheet itself opens M.
	right_edge=sheet_rect.end.y+12.
	task_updates(h)

func task_updates(h: Dictionary) -> void:
	var y=188.
	var hint=pad.label("Start") if pad_active() else "J"
	var q=h.task
	var extra=h.banner
	if h["catch"]:
		journal_edge=y
		return
	var feed=h.get("recent",[])
	if feed is Array and not feed.is_empty():
		for item in feed:
			var age=float(item.get("age",0.))
			var fade=clampf((4.2-age)/.85,0.,1.)
			if fade<=.02:
				continue
			var big=bool(item.get("big",false))
			var chain_n=int(item.get("chain",1))
			var pop=0.
			if age<.30 and not game.stage.reduced_motion:
				var u=age/.30
				pop=sin(PI*u)*(1.-u*.45)*(1. if big else .45)
			var slide=0. if game.stage.reduced_motion else (1.-minf(1.,age/.16))*14.
			var row_h=38. if big else 34.
			var r=Rect2(36.-slide,y-pop*(3.5 if big else 1.2),321.,row_h)
			var stripe=VERMILION if (big and chain_n>=2) else GOLD if big else MINT
			box(r,Color(HUD.r,HUD.g,HUD.b,HUD.a*fade),4)
			draw_rect(Rect2(r.position.x,r.position.y+4,4,row_h-8),Color(stripe,fade))
			var lbl=str(item.get("label",""))
			var cnt=int(item.get("count",1))
			if cnt>=2:
				lbl+=" ×%d"%cnt
			elif chain_n>=2 and big:
				lbl+=" · ×%d"%chain_n
			var amt="+"+money(item.get("amount",0))
			var amt_pt=(21 if big else 18)+roundi(pop*(4. if big else 1.5))
			while amt_pt>14 and tw(amt,amt_pt,3)>146.:
				amt_pt-=1
			var amt_col=Color(VERMILION if (big and age<.35) else GOLD if big else TEXT,fade)
			ink(lbl,r.position.x+14,r.position.y+row_h*.5+6,17,Color(TEXT,fade),1,150)
			ink(amt,r.position.x+164,r.position.y+row_h*.5+6,amt_pt,amt_col,3,146,R)
			y+=row_h+5.
		y+=4.
	else:
		y=196.
	if q or extra:
		var done=q and q.done
		var color=GOLD if done else MINT
		var head=extra.title if extra else ("已完成   " if done else "")+q.name
		var note=extra.text if extra else q.text
		if done and not extra:
			note="印章 +%d"%q.reward
		elif q and not extra and q.steps>1:
			head+="   %d/%d"%[q.step,q.steps]
		var pt=19
		var split=note.length()
		while split>1 and tw(note.left(split),pt,1)>290:
			split-=1
		var tall=split<note.length()
		var r=Rect2(36,y,321,111 if tall else 88)
		box(r,HUD,4)
		draw_rect(Rect2(36,y+6,4,r.size.y-12),color)
		var width=222 if pad_active() else 251
		var count=q and not extra and not done and q.need>1
		ink(head,53,y+30,20,color,2,width-80 if count else width)
		var cap=Rect2(r.end.x-(74 if pad_active() else 44),y+10,62 if pad_active() else 30,25)
		box(cap,color,2)
		center(hint,cap,15,INK,2)
		ink(note.left(split),53,y+59,pt,TEXT,1,293)
		if tall:
			ink(note.substr(split),53,y+83,pt,TEXT,1,293)
		if q and not extra and not done:
			var track=Rect2(53,r.end.y-16,286,5)
			box(track,QUIET,2)
			var progress=(q.step-1+float(q.progress)/maxf(1,q.need))/q.steps
			if progress>0:
				box(Rect2(track.position,Vector2(track.size.x*progress,5)),GOLD,2)
			if q.need>1:
				ink("%d / %d"%[q.progress,q.need],204,y+30,17,GOLD,3,106 if not pad_active() else 76,R)
		register(r,["panel","journal"])
		y=r.end.y+8
	elif h.chain:
		var band=Rect2(36,y,321,66)
		box(band,HUD,4)
		ink(h.chain[0],52,y+26,18,MINT,1,287)
		ink("连锁  ×%d"%h.chain[1],52,y+51,18,TEXT,1,145)
		ink(money(h.chain[2]),197,y+51,20,GOLD,3,142,R)
		y+=74
	if h.get("medal"):
		var award=Rect2(36,y,321,43)
		box(award,HUD,4)
		icon("stamp",51,y+10,23,GOLD)
		ink("新成就   "+h.medal,85,y+29,19,GOLD,1,261)
		register(award,["panel","badges"])
		y+=50
	var event=h.effect and h.effect.show
	var txt=h.effect.text if event else h.senses
	if txt:
		var tag=Rect2(36,y,minf(321,tw(txt,19,1)+40+(29 if event else 0)),40)
		box(tag,HUD,4)
		if event:
			icon("bolt",50,y+10,21,GOLD)
		ink(txt,80 if event else 55,y+27,19,VERMILION if txt.begins_with("追逐") else GOLD,1,262 if event else 280)
		y+=46
	journal_edge=y

# 四边按顺时针绘制。边角向内压，气流沿屏幕边缘朝进气口加速。
func jet_edge(a: Vector2,b: Vector2,direction: Vector2,strength: float,pulse: float,tone: Color) -> void:
	var along=a.direction_to(b)
	var inward=Vector2(-along.y,along.x)
	var facing=-inward.dot(direction)
	var pressure=strength*(.65+.35*pulse)
	var rim=inward*(4.+pressure*8.+maxf(0.,facing)*5.)
	var shade=inward*(22.+pressure*65.)
	var glow=Color(tone,.09+.2*pressure)
	draw_polygon(PackedVector2Array([a,b,b+shade,a+shade]),PackedColorArray([glow,glow,Color(tone,0.),Color(tone,0.)]))
	draw_colored_polygon(PackedVector2Array([a,b,b+rim,a+rim]),tone)
	if along.y==0.:
		# 斜切的角沿上下边伸展，留下中间的通透视野。
		var span=along*hud_size.x*(.16+.12*pressure+.045*pulse)
		var depth=inward*(13.+52.*pressure+12.*pulse)
		var fill=Color("#D98913").lerp(RED,smoothstep(.2,.62,strength))
		for side in [1,-1]:
			var corner=a if side==1 else b
			var tip=corner+span*side
			draw_colored_polygon(PackedVector2Array([corner,tip,corner+depth+rim]),fill)
			draw_line(corner+depth+rim,tip,tone,2.5,true)
	if game.stage.reduced_motion:
		return
	# 每束风线错开相位，在两端淡出。只在边缘绘制，避开角色和场景中心。
	var count=9 if along.y==0. else 6
	for i in count:
		var seed=i*.618+along.x*.31+along.y*.73
		var t=fposmod(jet_phase*(1.1+.38*fposmod(seed,1.))+seed,1.)
		var start=a.lerp(b,(i+.5+.25*sin(seed*12.))/count)
		var drift=(hud_size*.5-start).normalized()+along*along.dot(direction)*.8
		var progress=1.-t if facing>.5 else t
		var length_scale=(55.+pressure*125.)*(.78+.22*cos(seed*21.))
		var head=start+rim+drift*length_scale*progress
		var tail=head+drift*length_scale*(.55 if facing>.5 else -.55)
		var width=along*(1.3+strength*2.2)
		var hot=Color(tone.lerp(TEXT,.48),sin(PI*t)*(.35+strength*.6))
		draw_polygon(PackedVector2Array([head-width,head+width,tail]),PackedColorArray([hot,hot,Color(tone,0.)]))

func jet_warning(jet: Dictionary,player: Array) -> void:
	var strength=clampf(jet.danger,0.,1.)
	# 累积游戏时间，改变吸力时不跳帧，暂停时不继续闪动。
	var dt=data.time-jet_last_time
	jet_last_time=data.time
	if dt<0. or dt>.25:
		jet_phase=0.
	elif not game.stage.reduced_motion:
		jet_phase+=dt*(.62+1.55*strength)
	var pulse=.5-.5*cos(TAU*jet_phase)
	var tone=GOLD.lerp(VERMILION,smoothstep(.18,.54,strength))
	var direction=Vector2(jet.x-player[0],jet.z-player[1]).rotated(player[3]).normalized()
	var corners=[Vector2.ZERO,Vector2(hud_size.x,0),hud_size,Vector2(0,hud_size.y)]
	for i in 4:
		jet_edge(corners[i],corners[(i+1)%4],direction,strength,pulse,tone)
	if jet.distance<=0.:
		return
	# 弧线标出吸力来源，真正开始拉扯时才显示两侧的逃生方向。
	var pivot=Vector2(hud_size.x*.5,hud_size.y*.55)
	var bearing=direction.angle()
	for i in 3:
		var t=fposmod(jet_phase+i/3.,1.)
		var radius=77.+t*50.
		var alpha=sin(PI*t)
		draw_arc(pivot,radius,bearing-.37,bearing+.37,24,Color(INK,.56*alpha),8.,true)
		draw_arc(pivot,radius,bearing-.37,bearing+.37,24,Color(tone,alpha),5.,true)
	if jet.pulling:
		for side in [-1,1]:
			var escape=direction.orthogonal()*side
			for i in 2:
				var tip=pivot+escape*(94.+pulse*16.+i*18.)
				var base=tip-escape*12.
				var arrow=PackedVector2Array([base-direction*13.,tip,base+direction*13.])
				draw_polyline(arrow,INK,10.,true)
				draw_polyline(arrow,TEXT,5.,true)

func bulletin(h: Dictionary) -> void:
	var mid = hud_size.x*.5
	above=35.
	if h.get("jet"):
		return
	var danger=h.notice
	var story=h.news
	var quick=h.get("flash")
	if danger or story or quick:
		var headline = danger[0] if danger else quick[0] if quick else story[0]
		var sub = danger[1] if danger else quick[1] if quick else story[1]
		var breaking_news = not danger and not quick and story != null and story.size() >= 4 and str(story[3]) != "daily"
		var label="追捕预警" if danger else "报案快讯" if quick else ("突发新闻" if breaking_news else "潮湾新闻")
		var tint=VERMILION if danger else GOLD if quick else (Color("#FF7A5A") if breaking_news else MINT)
		var w=clampf(maxf(tw(headline,26,2),tw(sub,21,0) if sub else 0)+209,565,hud_size.x-770)
		var x=mid-w*.5
		var card=Rect2(x,38,w,94)
		var follow_news=not danger and not quick and story != null and story.size() >= 6 and bool(story[5])
		box(card,Color("#4D1F18") if danger else HUD,4,GOLD if follow_news else TEXT,2,true)
		if follow_news:
			register(card,["follow"])
		box(Rect2(x+6,44,155,82),tint,2)
		icon("alert" if danger else "stamp" if quick else "bell",x+15,70,29)
		ink(label,x+51,93,23,INK,2)
		var headline_size=26
		while headline_size>15 and tw(headline,headline_size,2)>w-201:
			headline_size-=1
		ink(headline,x+183,77 if sub else 94,headline_size,TEXT,2,w-201)
		if sub:
			ink(sub,x+183,111,21,TEXT,0,w-201)
		above=144.
	if data.city.banner and not danger:
		var title=data.city.banner[0]
		var width=minf(tw(title,22,1)+42,hud_size.x-760)
		var bar=Rect2(mid-width*.5,above,width,44)
		box(bar,HUD,6)
		center(title,bar,22,MINT)
		above+=52

func interaction(h: Dictionary) -> void:
	var focus=h.focus
	var mid=hud_size.x/2
	var foot=hud_size.y-64
	if data.note:
		var msg=control_hint(data.note[0])
		var width=minf(tw(msg,20,1)+54.,hud_size.x-764)
		var row=Rect2(mid-width*.5,foot-27,width,54)
		box(row,HUD,8,EDGE if data.note[3] else CLEAR)
		center(msg,row,20,GOLD if data.note[1] in ["warn","bad"] else MINT if data.note[1]=="good" else TEXT)
		if data.note[3]:
			register(row,["follow"])
		foot-=64
	if h.prompt and not h["catch"]:
		var hint=control_hint(h.prompt)
		var w=minf(tw(hint,20,1)+54,hud_size.x-764)
		var r=Rect2(mid-w*.5,foot-27,w,54)
		box(r,HUD)
		center(hint,r,20,TEXT)
		foot-=64
	if h["catch"]:
		var bar=Rect2(mid-265,hud_size.y*.68,530,118)
		box(bar,Color("#48231EF8"),5,TEXT,2,true)
		icon("alert",bar.position.x+22,bar.position.y+28,42,GOLD)
		if h.struggle:
			ink(control_hint(h.struggle[0]),bar.position.x+88,bar.position.y+42,27,GOLD,2,422)
			ink(control_hint(h.struggle[1]),bar.position.x+88,bar.position.y+78,22,TEXT,1,422)
		var fill=clampf(1.-h["catch"].t/.9,0,1)
		box(Rect2(bar.position.x+20,bar.position.y+94,490*fill,8),VERMILION,3)
		register(bar,["rebel"])
		return
	if not focus or not focus.screen:
		return
	var label=control_hint(focus.label)
	var p=Vector2(focus.screen.x,focus.screen.y)/factor
	var w=minf(tw(label,21,1)+84,440)
	var card_h=62 if touching else 55
	var x=clampf(p.x-w*.5,18,hud_size.x-w-18)
	var limit=above+4
	if x<370 or x+w>hud_size.x-290:
		limit=maxf(limit,right_edge if x+w>hud_size.x-290 else journal_edge)
	var low=minf(foot-card_h-10,hud_size.y-298 if x<370 else hud_size.y-96)
	if h.budget and x<mid+122 and x+w>mid-122:
		low=minf(low,hud_size.y*.726-card_h-51)
	var target=p.y-minf(76.,focus.screen.get("ry",26)*.57/factor)-card_h-10.
	var y=clampf(target,limit,low)
	if target<limit and p.y+35.<low:
		y=p.y+33.
	var rect=Rect2(x,y,w,card_h)
	var hot=hovered(rect)
	box(rect,HUD,4,GOLD if hot else TEXT,2,true)
	var cap=Rect2(x+8,y+(card_h-35)/2.,38,35)
	box(cap,GOLD,3)
	center(pad.label("X") if pad_active() else focus.button,cap,20,INK,2)
	ink(label,x+60,y+card_h*.5+7,21,TEXT,1,w-70)
	if focus.busy:
		box(Rect2(x+8,y+card_h-4,(w-16)*clampf(focus.progress,0,1),3),MINT,3)
	if not focus.busy:
		register(rect,["interact"])

func picker_panel(p: Dictionary) -> void:
	var count=p.floors.size()
	if count<1:
		return
	var rows=mini(count,8)
	pick_count=rows
	var height=164+rows*48
	var width=535
	var x=(hud_size.x-width)*.5
	var y=(hud_size.y-height)*.5
	draw_rect(Rect2(Vector2.ZERO,hud_size),Color("#0009178c"))
	paper(Rect2(x,y,width,height))
	ink(p.name,x+26,y+42,21,INK,2,width-147)
	button(Rect2(x+width-109,y+20,82,30),"取消",["choose",-1],false,13)
	ink("选择站层" if p.get("rail") else "请选择楼层",x+26,y+73,13,SEA,1)
	if p.name!=last_picker or p.index!=last_selection:
		picker_start=clampi(int(p.index)-int(rows/2),0,count-rows)
	last_picker=p.name
	last_selection=int(p.index)
	picker_start=clampi(picker_start,0,count-rows)
	if rows<count:
		button(Rect2(x+width-179,y+57,70,25),"上翻",["move_picker",-rows],false,11)
		button(Rect2(x+width-97,y+57,70,25),"下翻",["move_picker",rows],false,11)
	for i in rows:
		var id=picker_start+i
		var f=p.floors[id]
		var selected=id==p.index
		var r=Rect2(x+22,y+92+i*48,width-44,42)
		var tint=TEXT if selected else INK if f[4] else QUIET
		box(r,INK if selected else GOLD if hovered(r) else SOFT,3)
		ink(f[1],x+37,r.position.y+27,15,tint,2,60)
		ink(f[2],x+103,r.position.y+27,15,tint,1,365 if p.get("rail") else 136)
		if not p.get("rail"):
			ink(f[3],x+234,r.position.y+27,13,tint,0,198)
		if f[0]==p.level or not f[4]:
			ink("当前" if f[0]==p.level else "关闭",x+440,r.position.y+26,12,tint,1,56,R)
		if f[4]:
			register(r,["choose",id])
	var legend="W / S 选择    ·    E 确认    ·    Esc 取消"
	if pad_active():
		legend="↑ / ↓ 选择    ·    %s 确认    ·    %s 取消"%[pad.label("A"),pad.label("B")]
	ink(legend,x+26,y+height-24,13,SEA,1)
	ink("%d / %d"%[int(p.index)+1,count],x+347,y+height-24,13,QUIET,3,156,R)

func cascade_tracker(event: Dictionary) -> void:
	# Keep the whole skyline free throughout the wide shot.
	var width=minf(740.,hud_size.x-80.)
	var x=(hud_size.x-width)*.5
	var y=hud_size.y-93.
	box(Rect2(x,y,width,61),HUD,5)
	ink(event.title,x+21,y+32,23,GOLD,2,142)
	if event.fatal:
		box(Rect2(x+166,y+10,83,29),RED,3)
		center("已遇难",Rect2(x+166,y+10,83,29),18,TEXT,2)
	ink(event.text,x+254,y+32,19,TEXT,3,width-344.,R)
	var key=pad.label("Y") if pad_active() else "M"
	ink(key+" 地图",x+width-84,y+32,16,MINT,1,70,R)
	register(Rect2(x+width-88,y,88,58),["map"])
	var total=maxi(1,int(event.regions))
	for i in total:
		var segment=(width-42.)/total
		var left=x+21.+i*segment
		var fill=clampf(event.progress*total-i,0.,1.)
		box(Rect2(left,y+45,segment-3.,5.),QUIET,1)
		if fill>0.:
			box(Rect2(left,y+45,(segment-3.)*fill,5.),GOLD,1)
	if touching or DisplayServer.is_touchscreen_available():
		button(Rect2(hud_size.x-80,36,44,44),"Ⅱ",["pause",true],false,21)

# Each loose sheet explains one switch. Re-open just the pages this mouse found.
const CAPS = [Color("#5dcec1"),Color("#f9c267"),Color("#fe896d"),Color("#a3bff5")]

func flight_pages(deck: Dictionary,air: bool) -> void:
	if not air and not deck.get("missing") and not deck.get("note"):
		return
	var y=35. if air else 106.
	var x=hud_size.x-335. if air else (hud_size.x-298.)*.5+54.
	var header=Rect2(x,y,298,44)
	if deck.count>0:
		box(header,HUD,5)
		ink("飞行笔记   %d / 4"%int(deck.count),x+16,y+29,18,TEXT,1)
		ink("↑  翻页" if deck.get("note") else "↑  查看",x+196,y+29,17,GOLD,1,86,R)
		register(header,["deckkey","ArrowUp"])
		y+=49
	if deck.get("missing"):
		var missing=deck.missing
		paper(Rect2(x,y,298,75+missing.size()*26))
		ink("还没找到的纸页",x+18,y+32,20,INK,2)
		for i in missing.size():
			ink("·   "+missing[i],x+20,y+65+i*26,18,QUIET,1)
		return
	if not deck.get("note"):
		return
	var n=deck.note
	x-=109.
	var r=Rect2(x,y,407,180)
	paper(r)
	draw_rect(Rect2(x+9,y+8,5,164),GOLD)
	ink(n[1],x+27,y+30,17,QUIET,1)
	ink("↓  收起",x+293,y+30,16,SEA,1,93,R)
	separator(x+27,y+42,358)
	box(Rect2(x+27,y+55,72,38),INK,4)
	center(n[0],Rect2(x+27,y+53,72,38),24,GOLD,3)
	ink(n[2],x+111,y+82,25,INK,2)
	ink("%02d / %02d"%[int(n[5]),int(deck.count)],x+289,y+81,17,QUIET,3,96,R)
	ink(n[3],x+27,y+122,19,INK,1,359)
	var line=n[4]
	if pad_active():
		line=line.replace("W 前进，S 刹车。弯道用 A / D。","左摇杆前推加速，后拉刹车，左右转向。")
	ink(line,x+27,y+152,19,INK,1,359)
	register(r,["deckkey","ArrowDown"])

func flight_console(deck: Dictionary) -> void:
	var f=deck.flight
	if f.hit:
		return
	var x=(hud_size.x-736.)*.5
	var y=hud_size.y-165.
	var alarm=f.wrong or f.stage=="fall"
	var state_color=VERMILION if alarm else MINT
	box(Rect2(x,y,736,132),Color("#102c30f5"),8,Color("#92b5ab"),2,true)
	draw_line(Vector2(x+206,y+15),Vector2(x+206,y+117),Color("#456863"),2)
	ink(f.name,x+19,y+32,18,SOFT,3)
	ink(f.state,x+19,y+71,27,state_color,2,179)
	ink(f.hint,x+19,y+106,18,GOLD if not alarm else VERMILION,1,175)
	var speed=clampf(f.speed/f.top,0.,1.)
	ink("速度",x+226,y+32,17,SOFT,1)
	ink("%02d"%roundi(f.speed),x+302,y+33,24,TEXT,3,66,R)
	box(Rect2(x+226,y+47,142,11),Color("#436269"),2)
	if f.stage=="runway":
		draw_rect(Rect2(x+226+142*f.green,y+45,142*(1.-f.green),15),Color("#328b63"))
	if speed>0.:
		box(Rect2(x+226,y+47,142*speed,11),MINT if speed>=f.green else GOLD,2)
	if f.stage=="runway":
		draw_line(Vector2(x+226+142*f.green,y+42),Vector2(x+226+142*f.green,y+63),TEXT,2)
	ink("高度",x+226,y+104,17,SOFT,1)
	ink("%d m"%int(f.alt),x+264,y+105,21,MINT if f.air else TEXT,3,104,R)
	for i in 4:
		var chosen=int(f.chosen)==i
		var tone=CAPS[i]
		var key=Rect2(x+394+82*i,y+20,72,59)
		var lowered=chosen and f.blink
		box(Rect2(key.position+Vector2(0,6),key.size),Color("#06181b"),6)
		if lowered:
			key.position.y+=5
		box(key,tone if chosen else Color("#26474a"),6,VERMILION if lowered and alarm else tone,3 if chosen else 1)
		center(f["keys"][i],key,25,INK if chosen else tone,3)
		draw_circle(key.position+Vector2(36,49),3.3,(INK if chosen else MINT) if int(f.lit)&(1<<i) else Color("#12282b80"))
		register(key,["switch",i])
	var press=pad.label("X") if pad_active() else "E"
	ink("←  →   选择       "+press+"   按下",x+396,y+112,17,TEXT,1,313)
	if f.exit:
		var exit_button=Rect2(35,35,200,45)
		box(exit_button,HUD,5)
		center((pad.label("B") if pad_active() else "Enter")+"   离开驾驶台",exit_button,18,TEXT)
		register(exit_button,["deckkey","Enter"])
	if touching or DisplayServer.is_touchscreen_available():
		button(Rect2(35,96,45,45),"Ⅱ",["pause",true],false,20)
	flight_pages(deck,true)

func playing() -> void:
	var scale_ui=minf(size.x/1600.,size.y/900.)
	if data.city.picker:
		scale_ui=minf(size.x/1152.,size.y/720.)
	plane(Vector2.ZERO,scale_ui)
	hud_size=size/factor
	var city=data.city
	var h=data.hud
	if city.map:
		atlas.full()
	elif city.picker:
		picker_panel(city.picker)
	elif h.get("isles") and h.isles.kind=="wave":
		cascade_tracker(h.isles)
	elif h.get("flightDeck") and h.flightDeck.get("flight"):
		flight_console(h.flightDeck)
	else:
		last_picker=""
		if h.get("jet"):
			jet_warning(h.jet,h.player)
		else:
			jet_last_time=-1.
		tracker(h)
		bulletin(h)
		interaction(h)
		if h.get("flightDeck") and not h["catch"]:
			flight_pages(h.flightDeck,false)
