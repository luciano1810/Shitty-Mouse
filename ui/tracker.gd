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
	# Compact, legible vitals row.
	var pos=Vector2(61,y+16)
	draw_circle(pos,15,Color(tone,.18),true,-1,true)
	draw_circle(pos,13,tone,true,-1,true)
	draw_texture_rect(METER_ART[symbol],Rect2(pos-Vector2(10,10),Vector2(20,20)),false,INK)
	ink(title,85,y+17,17,TEXT,1)
	ink(label,198,y+17,17,tone,1,104,R)
	box(Rect2(86,y+26,216,6),Color("#536760"),2)
	box(Rect2(86,y+26,216*clampf(t,0,1),6),tone,2)

func gut_percent(value: float) -> String:
	return "<1%" if value>0. and value<.01 else "%d%%"%floori(value*100.+.00001)

func gut_meter(h: Dictionary,y: float) -> void:
	var b=h.budget
	var title="料"
	var label="空了" if h.empty else "只够挣脱" if h.gut<h.minGut else gut_percent(h.gut)
	var tone=VERMILION if h.gut<h.minGut else GOLD
	if b:
		title="耗 "+gut_percent(b.cost)
		label="余 "+gut_percent(b.remaining)
		if b.reload:
			label="补 "+gut_percent(b.remaining)
		elif b.remaining<h.minGut:
			tone=VERMILION
			label="仅能挣脱" if b.remaining>0. else "无法挣脱"
	meter(y,"gut",title,label,h.gut,tone)
	if b:
		box(Rect2(86+216*maxf(0.,h.gut-b.cost),y+26,216*b.cost,6),Color(INK,.57),2)
	draw_rect(Rect2(85+216*h.minGut,y+23,2,12),TEXT)
	meter(y+47,"lock","括约肌",h.slackLabel,h.slack,VERMILION if h.slack>h.leakAt else MINT)
	draw_rect(Rect2(85+216*h.leakAt,y+70,2,12),TEXT)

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
	paper(Rect2(32,32,286,120),TEXT)
	for i in 21:
		var edge=Vector2(34+i*13.4,148)
		draw_colored_polygon(PackedVector2Array([edge,edge+Vector2(13.4,0),edge+Vector2(6.7,9)]),TEXT)
	ink("累计损失",50,58,16,QUIET,1)
	icon("heart",274,44,24,RED if h.lives else EDGE)
	var cash_age=data.time-cash_time
	var cash_pop=0.
	if cash_age>=0. and cash_age<.46 and not game.stage.reduced_motion:
		var u=cash_age/.46
		cash_pop=sin(PI*minf(1.,u*1.75))*pow(1.-u,1.25)*(1. if cash_big else .35)
	var cash_pt=46+roundi(cash_pop*(8. if cash_big else 3.))
	var cash_y=104.-cash_pop*(5. if cash_big else 2.)
	var cash_tint=VERMILION if (cash_big and cash_age<.52) else RED if cash_age<.37 else INK
	amount_label(h.loss,48,cash_y,252,cash_pt,cash_tint)
	separator(48,114,252)
	ink("追击 %d 级"%h.level,50,141,17,INK,1)
	level_marks(144,125,h.level,24)
	var y=hud_size.y-184
	box(Rect2(32,y,286,154),HUD,5,TEXT,2)
	gut_meter(h,y+12)
	meter(y+106,"bolt","体力","%d%%"%roundi(h.stamina*100),h.stamina,VERMILION if h.stamina<.2 else Color("#a9d3ff"))
	var loud_noise=h.noise and not (str(h.noise) in ["安静","轻微"])
	if h.type or loud_noise or h.pouch>0:
		var txt="动静 "+str(h.noise) if loud_noise else ""
		if h.pouch>0:
			txt+=("  ·  " if txt else "")+"存粮 1"
		if h.type:
			txt+=("  ·  " if txt else "")+str(h.type)
		var chip=Rect2(32,y-42,minf(tw(txt,17,1)+30,286),34)
		box(chip,HUD,6)
		center(txt,chip,17,GOLD)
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
	var y=166.
	var hint=pad.label("Start") if pad_active() else "J"
	var has_story=h.get("storyMarker")!=null
	var q=null if has_story else h.task
	var extra=h.banner
	if h["catch"]:
		journal_edge=y
		return
	var feed=h.get("recent",[])
	var shown_feed=0
	if feed is Array and not feed.is_empty():
		for item in feed:
			if shown_feed>=2:
				break
			var age=float(item.get("age",0.))
			var fade=clampf((2.9-age)/.65,0.,1.)
			if fade<=.02:
				continue
			shown_feed+=1
			var big=bool(item.get("big",false))
			var chain_n=int(item.get("chain",1))
			var pop=0.
			if age<.26 and not game.stage.reduced_motion:
				var u=age/.26
				pop=sin(PI*u)*(1.-u*.45)*(1. if big else .45)
			var slide=0. if game.stage.reduced_motion else (1.-minf(1.,age/.14))*12.
			var row_h=34. if big else 30.
			var r=Rect2(32.-slide,y-pop*(3. if big else 1.),286.,row_h)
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
			var amt_pt=(19 if big else 16)+roundi(pop*(3. if big else 1.))
			while amt_pt>13 and tw(amt,amt_pt,3)>126.:
				amt_pt-=1
			var amt_col=Color(VERMILION if (big and age<.35) else GOLD if big else TEXT,fade)
			ink(lbl,r.position.x+12,r.position.y+row_h*.5+5,15,Color(TEXT,fade),1,138)
			ink(amt,r.position.x+150,r.position.y+row_h*.5+5,amt_pt,amt_col,3,126,R)
			y+=row_h+4.
		if shown_feed>0:
			y+=4.
	if q or extra:
		var done=q and q.done
		var color=GOLD if done else MINT
		var head=extra.title if extra else ("已完成   " if done else "")+q.name
		var note=extra.text if extra else q.text
		if done and not extra:
			note="印章 +%d"%q.reward
		elif q and not extra and q.steps>1:
			head+="   %d/%d"%[q.step,q.steps]
		var pt=17
		var split=note.length()
		while split>1 and tw(note.left(split),pt,1)>256:
			split-=1
		var tall=split<note.length()
		var r=Rect2(32,y,286,96 if tall else 76)
		box(r,HUD,4)
		draw_rect(Rect2(32,y+6,4,r.size.y-12),color)
		var width=196 if pad_active() else 222
		var count=q and not extra and not done and q.need>1
		ink(head,48,y+26,18,color,2,width-72 if count else width)
		var cap=Rect2(r.end.x-(68 if pad_active() else 40),y+8,56 if pad_active() else 28,22)
		box(cap,color,2)
		center(hint,cap,14,INK,2)
		ink(note.left(split),48,y+52,pt,TEXT,1,260)
		if tall:
			ink(note.substr(split),48,y+73,pt,TEXT,1,260)
		if q and not extra and not done:
			var track=Rect2(48,r.end.y-14,254,4)
			box(track,QUIET,2)
			var progress=(q.step-1+float(q.progress)/maxf(1,q.need))/q.steps
			if progress>0:
				box(Rect2(track.position,Vector2(track.size.x*progress,4)),GOLD,2)
			if q.need>1:
				ink("%d / %d"%[q.progress,q.need],178,y+26,15,GOLD,3,96 if not pad_active() else 70,R)
		register(r,["panel","journal"])
		y=r.end.y+6
	elif h.chain and shown_feed==0:
		var band=Rect2(32,y,286,56)
		box(band,HUD,4)
		ink(h.chain[0],46,y+23,16,MINT,1,256)
		ink("连锁  ×%d"%h.chain[1],46,y+44,16,TEXT,1,130)
		ink(money(h.chain[2]),176,y+44,18,GOLD,3,130,R)
		y+=62
	if h.get("medal"):
		var award=Rect2(32,y,286,38)
		box(award,HUD,4)
		icon("stamp",46,y+9,20,GOLD)
		ink("新成就  "+h.medal,76,y+25,17,GOLD,1,232)
		register(award,["panel","badges"])
		y+=44
	var event=h.effect and h.effect.show
	var chasing=str(h.senses).begins_with("追逐")
	var txt=h.effect.text if event else (h.senses if chasing else "")
	if txt:
		var tag=Rect2(32,y,minf(286,tw(txt,17,1)+36+(26 if event else 0)),34)
		box(tag,HUD,4)
		if event:
			icon("bolt",44,y+8,18,GOLD)
		ink(txt,70 if event else 48,y+23,17,VERMILION if chasing else GOLD,1,236 if event else 252)
		y+=40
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

func threat_arrows(threats: Array,player: Array) -> void:
	if threats.is_empty() or player.size()<4:
		return
	var center_pt=Vector2(hud_size.x*.5,hud_size.y*.52)
	var rx=hud_size.x*.37
	var ry=hud_size.y*.36
	var pulse=.5+.5*sin(data.time*11.) if not game.stage.reduced_motion else .5
	for item in threats:
		if not (item is Array) or item.size()<4:
			continue
		var dir=Vector2(float(item[0])-float(player[0]),float(item[1])-float(player[1])).rotated(float(player[3]))
		if dir.length_squared()<.0001:
			continue
		dir=dir.normalized()
		var kind=str(item[2])
		var urg=clampf(float(item[3]),0.,1.)
		# 正前方视野内的低危目标不遮挡画面，仅提示侧方/后方或高危逼近目标
		if dir.y<-.55 and urg<.72 and kind!="tank":
			continue
		var pos=center_pt+Vector2(dir.x*rx,dir.y*ry)
		var tone=VERMILION if (kind=="tank" or urg>.72) else RED if (kind=="unit" or kind=="cat") else GOLD
		var alpha=clampf(.45+urg*.55,0.,1.)
		var sc=1.+pulse*.16*urg
		var tip=pos+dir*(18.*sc)
		var back=pos-dir*(8.*sc)
		var perp=dir.orthogonal()*(13.*sc)
		var poly=PackedVector2Array([tip,back+perp,pos-dir*(2.*sc),back-perp])
		draw_colored_polygon(poly,Color(INK,alpha*.92))
		var inner=PackedVector2Array([pos+dir*(14.*sc),back+perp*.74,pos-dir*(1.*sc),back-perp*.74])
		draw_colored_polygon(inner,Color(tone,alpha))
		var badge="坦" if kind=="tank" else "猫" if kind=="cat" else "车" if kind=="car" else "!"
		var lbl_pos=pos-dir*(24.*sc)
		draw_circle(lbl_pos,12.,Color(INK,alpha*.88))
		draw_circle(lbl_pos,9.5,Color(tone,alpha*.95))
		center(badge,Rect2(lbl_pos-Vector2(11.,11.),Vector2(22.,22.)),13,TEXT if tone!=GOLD else INK,2)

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
		var w=clampf(maxf(tw(headline,22,2),tw(sub,17,0) if sub else 0)+168,460,hud_size.x-720)
		var x=mid-w*.5
		var card=Rect2(x,32,w,74)
		var follow_news=not danger and not quick and story != null and story.size() >= 6 and bool(story[5])
		box(card,Color("#4D1F18") if danger else HUD,4,GOLD if follow_news else TEXT,2,true)
		if follow_news:
			register(card,["follow"])
		box(Rect2(x+5,37,124,64),tint,2)
		icon("alert" if danger else "stamp" if quick else "bell",x+12,57,24)
		ink(label,x+41,76,19,INK,2)
		var headline_size=22
		while headline_size>14 and tw(headline,headline_size,2)>w-160:
			headline_size-=1
		ink(headline,x+146,64 if sub else 76,headline_size,TEXT,2,w-160)
		if sub:
			ink(sub,x+146,91,17,TEXT,0,w-160)
		above=116.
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
	var foot=hud_size.y-52
	# 底部居中只留 1 条清晰提示栏（临时反馈优先，消失后无缝接回情境玩法提示，绝不上下叠两条黑框）
	if data.note:
		var msg=control_hint(data.note[0])
		var width=minf(tw(msg,19,1)+48.,hud_size.x-680)
		var row=Rect2(mid-width*.5,foot-24,width,48)
		box(row,HUD,7,EDGE if data.note[3] else CLEAR)
		center(msg,row,19,GOLD if data.note[1] in ["warn","bad"] else MINT if data.note[1]=="good" else TEXT)
		if data.note[3]:
			register(row,["follow"])
		foot-=58
	elif h.prompt and not h["catch"]:
		var hint=control_hint(h.prompt)
		var w=minf(tw(hint,19,1)+48,hud_size.x-680)
		var r=Rect2(mid-w*.5,foot-24,w,48)
		box(r,HUD,7,Color(GOLD,.38),1)
		center(hint,r,19,TEXT)
		foot-=58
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

func story_marker(m: Dictionary) -> void:
	if not m or m.get("sx")==null or m.get("sy")==null:
		return
	var p=Vector2(float(m.sx),float(m.sy))/factor
	var behind=bool(m.get("behind",false))
	var dist_m=int(m.get("dist",0))
	var label=str(m.get("label","目标"))
	var safe=Rect2(72.,above+28.,hud_size.x-144.,hud_size.y-above-138.)
	var offscreen=behind or not safe.has_point(p)
	var pulse=.5+.5*sin(data.time*5.5) if not game.stage.reduced_motion else .5
	var pos=p
	var dir=Vector2.ZERO
	if offscreen:
		var mid_pt=safe.get_center()
		var d=p-mid_pt
		if d.length_squared()<.01:
			d=Vector2(0.,1.)
		dir=d.normalized()
		var tx=(safe.size.x*.5)/maxf(.0001,absf(dir.x))
		var ty=(safe.size.y*.5)/maxf(.0001,absf(dir.y))
		pos=mid_pt+dir*minf(tx,ty)
	else:
		pos.y-=pulse*4.
	# 克制的金色菱形任务标点
	var r_out=12.5+pulse*1.5
	var r_in=8.5+pulse*1.0
	var outer=PackedVector2Array([pos+Vector2(0,-r_out),pos+Vector2(r_out,0),pos+Vector2(0,r_out),pos+Vector2(-r_out,0)])
	var inner=PackedVector2Array([pos+Vector2(0,-r_in),pos+Vector2(r_in,0),pos+Vector2(0,r_in),pos+Vector2(-r_in,0)])
	draw_colored_polygon(outer,Color(INK,.92))
	draw_colored_polygon(inner,GOLD)
	draw_circle(pos,2.6,TEXT,true,-1,true)
	if offscreen and dir.length_squared()>.01:
		var tip=pos+dir*20.
		var base=pos+dir*11.
		var side=dir.orthogonal()*7.5
		draw_colored_polygon(PackedVector2Array([tip,base+side,base-side]),GOLD)
	# 离得极近(<4m)且在画面内时让位给 [E] 交互卡，不叠字；在画面内时标签放在菱形上方，绝不遮挡人物头顶对话框！
	if offscreen or dist_m>=4:
		var tag="%s · %dm"%[label,dist_m]
		var tw_w=tw(tag,15,1)+20.
		var pill_pos=pos+Vector2(-tw_w*.5,-44.)
		if offscreen:
			pill_pos=pos-dir*28.-Vector2(tw_w*.5,13.)
		pill_pos.x=clampf(pill_pos.x,24.,hud_size.x-tw_w-24.)
		pill_pos.y=clampf(pill_pos.y,above+8.,hud_size.y-102.)
		var pill=Rect2(pill_pos,Vector2(tw_w,26.))
		box(pill,Color(HUD.r,HUD.g,HUD.b,.84),6,Color(GOLD,.55),1)
		center(tag,pill,15,GOLD,1)

func cinema_overlay(c: Dictionary) -> void:
	if not c:
		return
	var flash=clampf(float(c.get("flash",0.)),0.,1.)
	if flash>0.01:
		draw_rect(Rect2(Vector2.ZERO,hud_size),Color(1.,.99,.94,flash*.42))
	var title=str(c.get("title",""))
	var dur=maxf(0.1,float(c.get("duration",0.)))
	if title.is_empty():
		return
	var age=clampf(float(c.get("age",0.)),0.,dur)
	var fade_in=clampf(age/.42,0.,1.)
	var fade_out=clampf((dur-age)/.55,0.,1.)
	var alpha=minf(fade_in,fade_out)
	var bar_h=78.*alpha
	draw_rect(Rect2(0.,0.,hud_size.x,bar_h),Color(0.04,0.06,0.08,0.92*alpha))
	draw_rect(Rect2(0.,hud_size.y-bar_h,hud_size.x,bar_h),Color(0.04,0.06,0.08,0.92*alpha))
	var sub=str(c.get("sub",""))
	var text_a=clampf((age-.35)/.35,0.,1.)*fade_out
	if text_a>0.01:
		var ty=hud_size.y-bar_h-52.
		var bg=Rect2(hud_size.x*.5-390.,ty-44.,780.,96.)
		box(bg,Color(0.05,0.08,0.10,0.72*text_a),4)
		center(title,Rect2(bg.position.x,bg.position.y+4.,bg.size.x,56.),44,Color(GOLD.r,GOLD.g,GOLD.b,text_a),2)
		if not sub.is_empty():
			center(sub,Rect2(bg.position.x,bg.position.y+58.,bg.size.x,30.),18,Color(TEXT.r,TEXT.g,TEXT.b,0.9*text_a),1)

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
			if not h.get("catch") and h.has("threats"):
				threat_arrows(h.threats,h.player)
		tracker(h)
		bulletin(h)
		if h.get("storyMarker") and not h.get("catch"):
			story_marker(h.storyMarker)
		interaction(h)
		if h.get("flightDeck") and not h["catch"]:
			flight_pages(h.flightDeck,false)
		if h.get("cinema"):
			cinema_overlay(h.cinema)
		var sewer_fade=float(h.get("sewerFade",0.0))
		if sewer_fade>0.005:
			draw_rect(Rect2(Vector2.ZERO,hud_size),Color(0.03,0.05,0.055,clampf(sewer_fade,0.0,1.0)))
