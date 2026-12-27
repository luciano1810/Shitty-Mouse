extends RefCounted
## 站台 id 与停靠次序来自车辆使用的行车道，选线与查站使用同一个方向索引。
const INK=Color("#153732")
const PAPER=Color("#FFF7DF")
const MUTED=Color("#42665D")
const GOLD=Color("#FFCC4E")
const DOWN=Color("#696969")
const BROKEN=Color("#8C4036")
const PALE=Color("#EAE7CB")
const PAGE=9
var lines: Dictionary={}
var stops: Dictionary={}
var names: Dictionary={}
var runs: Array=[]
var route_view: Array=[]
var live: Dictionary={}
var selected=-1
var platform=""
var page=0
var labels: Array=[]
var box=Rect2()
var ui

func build(screen,data: Dictionary,layer) -> void:
	ui=screen
	for line in data.lines:
		line.tint=Color(line.color)
		line.runs=[]
		lines[line.id]=line
	for stop in data.stops:
		stop.point=Vector2(stop.x,stop.z)
		stop.calls=[]
		stops[stop.id]=stop
		if not names.has(stop.name):
			names[stop.name]=[]
		names[stop.name].append(stop)
	for lane in data.lanes:
		lane.points=layer.line_coords(lane.path)
		lane.erase("path")
	for run in data.runs:
		run.id=runs.size()
		runs.append(run)
		lines[run.line].runs.append(run.id)
		var points=PackedVector2Array()
		var shared=PackedFloat32Array()
		var offset=PackedFloat32Array()
		for index in run.sections:
			var lane=data.lanes[int(index)]
			var order=lane.lines.find(run.line)
			for point in lane.points:
				if points.is_empty() or points[-1].distance_squared_to(point)>.0001:
					points.append(point)
					shared.append(order)
					offset.append(lane.offset)
		points.append(points[0])
		offset.append(offset[0])
		shared.append(shared[0])
		run.points=points
		run.offset=offset
		run.shared=shared
		var normal=PackedVector2Array()
		var extent=Rect2(points[0],Vector2.ZERO)
		for i in points.size():
			var tangent: Vector2=points[(i+1)%(points.size()-1)]-points[posmod(i-1,points.size()-1)]
			normal.append(Vector2(-tangent.y,tangent.x).normalized())
			extent=extent.expand(points[i])
		run.normal=normal
		run.bounds=extent
		for i in run.stops.size():
			stops[run.stops[i]].calls.append([run.id,i])

func _closed(id: String) -> bool:
	return id in live.get("down",[])

func _color(id: String) -> Color:
	return DOWN if _closed(id) else lines[id].tint

func _contains(stop) -> bool:
	return selected<0 or stop.id in runs[selected].stops

func _choose(atlas,id: String,zoom_in: bool) -> void:
	platform=id
	page=0
	if not _contains(stops[id]):
		selected=-1
	if zoom_in:
		atlas.zoom=maxf(atlas.zoom,6.)
		atlas.focus=stops[id].point
	ui.queue_redraw()

func _run(atlas,index: int) -> void:
	selected=index
	platform=""
	page=0
	var bounds: Rect2=runs[index].bounds
	atlas.focus=bounds.get_center()
	var world=Vector2(atlas.atlas.cols,atlas.atlas.rows)+atlas.Layer.OFFSET
	var fit=minf((atlas.region.size.x-140)/world.x,(atlas.region.size.y-42)/world.y)
	atlas.zoom=clampf(minf((atlas.region.size.x-165)/bounds.size.x,(atlas.region.size.y-112)/bounds.size.y)/fit,1.,11.)

func action(atlas,command: Array) -> void:
	match command[1]:
		"all":
			selected=-1
			platform=""
			page=0
			atlas.overview()
		"run": _run(atlas,int(command[2]))
		"stop": _choose(atlas,command[2],true)
		"page": page=command[2]
		"back":
			platform=""
			if selected>=0:
				_run(atlas,selected)
		"mark":
			var st=stops[platform]
			ui.game.enqueue(["waypoint",st.x,st.z,st.name+" · "+st.id,null,null])
		"metro":
			var st=stops[platform]
			atlas.set_layer(1)
			atlas.focus=st.point
			atlas.zoom=maxf(atlas.zoom,6.)
	ui.queue_redraw()

func choose(atlas,pixel: Vector2) -> bool:
	for hit in labels:
		if hit[0].has_point(pixel):
			action(atlas,hit[1])
			return true
	var distance=14.
	var best=""
	for st in stops.values():
		if not _contains(st):
			continue
		var d=pixel.distance_to(atlas.project(st.point))
		if d<distance:
			distance=d
			best=st.id
	if best:
		_choose(atlas,best,true)
		return true
	if selected<0:
		for run in runs:
			for seg in run.get("drawn",[]):
				for i in range(1,seg.size()):
					if pixel.distance_to(Geometry2D.get_closest_point_to_segment(pixel,seg[i-1],seg[i]))<5.:
						_run(atlas,run.id)
						ui.queue_redraw()
						return true
	return false

func _arrow(at: Vector2,d: Vector2,length: float,color: Color) -> void:
	var tail=at-d*length*.64
	var side=d.orthogonal()*length*.6
	ui.draw_colored_polygon(PackedVector2Array([at+d*length,tail+side,tail+d*length*.42,tail-side]),color)

func _label(atlas,st,taken: Array,placed: Dictionary) -> void:
	var title: String=st.name
	if atlas.ratio>=3. and names[title].size()>1:
		title+=" · "+st.id
	if placed.has(title):
		return
	var pos: Vector2=atlas.project(st.point)
	var size=18 if st.id==platform else 16
	var side=ui.tw(title,size,1)*.5+14.
	for delta in [Vector2.UP*21,Vector2.DOWN*21,Vector2(side,0),Vector2(-side,0)]:
		var count=taken.size()
		atlas._tag(title,pos+delta,INK,size,taken)
		if taken.size()>count:
			placed[title]=true
			labels.append([taken[-1],["bus","stop",st.id]])
			return

func _route(atlas,run,clip: PackedVector2Array,width: float,overview: bool) -> Array:
	var view=Transform2D(0.,Vector2.ONE*atlas.ratio,0.,atlas.project(Vector2.ZERO))
	var pts: PackedVector2Array=view*run.points
	if overview:
		for i in pts.size():
			pts[i]+=run.normal[i]*(maxf(0.,width*.54-run.offset[i]*atlas.ratio)+run.shared[i]*(width+.5))
	return Geometry2D.intersect_polyline_with_polygon(pts,clip)

func draw(atlas,taken: Array,mini: bool) -> void:
	var frame=atlas.region.grow(-6)
	var clip=PackedVector2Array([frame.position,Vector2(frame.end.x,frame.position.y),frame.end,Vector2(frame.position.x,frame.end.y)])
	var width=3.1 if mini else (5.4 if selected>=0 else clampf(2.4+atlas.ratio*.68,2.8,4.3))
	var bounds=Rect2(atlas.world(frame.position),frame.size/atlas.ratio).grow(32.)
	# Reuse exactly the paths used for picking. Vehicle positions, labels and
	# service colours stay live even when the camera hasn't moved.
	var view=[frame,atlas.focus,atlas.ratio,selected,mini]
	var changed=view!=route_view
	route_view=view
	var active=[]
	labels.clear()
	if not mini:
		taken.append(Rect2(atlas.region.end.x-90,atlas.region.position.y+12,76,233))
		taken.append(Rect2(atlas.project(atlas.player)-Vector2(20,20),Vector2(40,40)))
	for run in runs:
		if changed:
			if selected>=0 and run.id!=selected or not bounds.intersects(run.bounds):
				run.drawn=[]
			else:
				run.drawn=_route(atlas,run,clip,width,selected<0 and not mini)
		if run.drawn.is_empty():
			continue
		active.append(run)
		for seg in run.drawn:
			if seg.size()>1:
				ui.draw_polyline(seg,PAPER,width+1.75,true)
	for run in active:
		var tint=_color(run.line)
		for seg in run.drawn:
			if seg.size()<2:
				continue
			ui.draw_polyline(seg,tint,width,true)
			if selected>=0 and not mini:
				var step=45.
				for i in range(1,seg.size()):
					var v: Vector2=seg[i]-seg[i-1]
					while step<v.length():
						_arrow(seg[i-1]+v.normalized()*step,v.normalized(),5.,PAPER)
						step+=103.
					step-=v.length()
	var visible=[]
	for st in stops.values():
		if not _contains(st):
			continue
		var p=atlas.project(st.point)
		if not frame.grow(-4).has_point(p):
			continue
		if selected<0 and atlas.ratio<2. and st.calls.size()==1 and st.metro==null and st.id!=platform:
			continue
		var big=st.id==platform
		var r=7. if big else (5. if selected>=0 or st.metro!=null else 3.2)
		if big:
			ui.draw_circle(p,r+3.,GOLD,true,-1,true)
		ui.draw_circle(p,r,INK,true,-1,true)
		ui.draw_circle(p,r-1.6,BROKEN if st.id in live.get("broken",[]) else (GOLD if big else PAPER),true,-1,true)
		if st.metro!=null:
			ui.draw_circle(p,1.65,INK,true,-1,true)
		taken.append(Rect2(p-Vector2(r,r),Vector2.ONE*r*2))
		visible.append(st)
	for v in live.get("vehicles",[]):
		if selected>=0 and v[0]!=selected or selected<0 and atlas.ratio<2.5 and not v[4]:
			continue
		var at=atlas.project(Vector2(v[1],v[2]))
		if frame.grow(-6).has_point(at):
			ui.draw_circle(at,9.,INK,true,-1,true)
			_arrow(at,Vector2(sin(v[3]),cos(v[3])),7.,GOLD if v[4] else PAPER)
			taken.append(Rect2(at-Vector2(10,10),Vector2(20,20)))
	if mini:
		return
	var placed={}
	if platform:
		_label(atlas,stops[platform],taken,placed)
	for st in visible:
		if st.id==platform or selected<0 and atlas.ratio<2. and st.metro==null:
			continue
		_label(atlas,st,taken,placed)
	if selected<0:
		var tagged={}
		for run in active:
			if tagged.has(run.line):
				continue
			for seg in run.drawn:
				if _badge(run,seg,frame,taken):
					tagged[run.line]=true
					break

func _badge(run,seg: PackedVector2Array,frame: Rect2,taken: Array) -> bool:
	# 弯道和匝道的采样点很密，沿整条线找空位。
	var step=22.
	for i in range(1,seg.size()):
		var length=seg[i].distance_to(seg[i-1])
		while step<length:
			var pos=seg[i-1].lerp(seg[i],step/length)
			step+=32.
			var rect=Rect2(pos-Vector2(17,11),Vector2(34,22))
			var pad=rect.grow(4)
			if not frame.encloses(rect) or taken.any(func(r):return pad.intersects(r)):
				continue
			ui.box(rect,_color(run.line),4,PAPER,1)
			ui.center(run.line,rect,15,PAPER,3)
			labels.append([rect,["bus","run",run.id]])
			taken.append(rect)
			return true
		step-=length
	return false

func _button(r: Rect2,label: String,cmd: Array,on: bool=false,pt: int=17) -> void:
	var hovered=ui.hovered(r)
	ui.box(r,GOLD if hovered else (INK if on else PAPER),4,INK,1)
	ui.center(label,r,pt,PAPER if on and not hovered else INK,1)
	ui.register(r,["bus"]+cmd)

func _chip(id: String,x: float,y: float) -> void:
	var r=Rect2(x,y,44,30)
	ui.box(r,_color(id),5)
	ui.center(id,r,19,PAPER,3)

func panel(atlas,rect: Rect2) -> void:
	box=rect
	ui.box(rect,PAPER,2,INK,2)
	ui.register(rect,["legend"])
	var x=rect.position.x+16
	var y=rect.position.y+13
	var width=rect.size.x-32
	var bottom=rect.end.y-57
	if platform:
		var stop=stops[platform]
		ui.ink(stop.name,x,y+30,27,INK,1,width-92)
		_button(Rect2(x+width-82,y,82,37),"全线",["all"])
		ui.ink("切换站台",x,y+77,16,MUTED,1)
		var stride=minf(58.,(width-78.)/names[stop.name].size())
		for i in names[stop.name].size():
			var other=names[stop.name][i]
			_button(Rect2(x+78+i*stride,y+49,stride-3,40),other.id,["stop",other.id],platform==other.id,15)
		ui.hr(x,y+104,width,MUTED)
		ui.ink("线路       行驶方向",x,y+134,16,MUTED,1)
		for i in stop.calls.size():
			var call=stop.calls[i]
			var run=runs[call[0]]
			var next=stops[run.stops[(call[1]+1)%run.stops.size()]]
			var row=Rect2(x-4,y+148+58*i,width+8,54)
			if ui.hovered(row) or run.id==selected:
				ui.box(row,PALE,4)
			_chip(run.line,x,row.position.y+12)
			var destination=live.get("diversions",{}).get("%d_%d" % [run.id,call[1]],next.name)
			ui.ink(destination,x+57,row.position.y+34,18,DOWN if _closed(run.line) else INK,1,width-57)
			ui.register(row,["bus","run",run.id])
		if stop.metro!=null:
			var metro=atlas.atlas.stations[int(stop.metro)]
			var active=[]
			for id in metro[3]:
				if id not in ui.data.city.down:
					active.append(atlas.line_codes[id])
			var codes=" / ".join(active) if active else "停运"
			_button(Rect2(x,y+401,width,46),"地铁  "+metro[2]+"   "+codes,["metro"])
		var is_broken=platform in live.get("broken",[])
		if is_broken:
			ui.ink("站牌损毁，公交车跳过本站",x,bottom-53,17,BROKEN,1)
		_button(Rect2(x,bottom,97,41),"返回",["back" if selected>=0 else "all"])
		_button(Rect2(x+108,bottom,width-108,41),"标记此站台",["mark"],true)
	elif selected>=0:
		var run=runs[selected]
		var line=lines[run.line]
		_chip(line.id,x,y+4)
		ui.ink(line.name,x+55,y+29,22,DOWN if _closed(line.id) else INK,1,width-130)
		_button(Rect2(x+width-69,y,69,37),"全线",["all"])
		ui.ink(line.via,x,y+72,18,MUTED,1,width)
		if line.runs.size()>1:
			for i in line.runs.size():
				var w=(width-10)*.5
				var target=runs[line.runs[i]]
				_button(Rect2(x+(w+10)*i,y+92,w,42),"经 "+stops[target.stops[1]].name,["run",target.id],selected==target.id,16)
		elif not _closed(line.id):
			var count=0
			for car in live.get("vehicles",[]):
				if car[0]==selected:
					count+=1
			ui.ink("运营中   "+str(count)+" 辆车" if count else "等待发车",x,y+117,18,INK,1)
		else:
			y-=48.
		ui.hr(x,y+144,width,MUTED)
		ui.ink("行车顺序   "+str(run.stops.size())+" 站",x,y+173,16,MUTED,1)
		var step=(bottom-y-203.)/PAGE
		for i in range(page*PAGE,mini((page+1)*PAGE,run.stops.size())):
			var st=stops[run.stops[i]]
			var row=Rect2(x-4,y+187+step*(i%PAGE),width+8,step)
			if ui.hovered(row) or i%2==0:
				ui.box(row,GOLD if ui.hovered(row) else PALE,4)
			var baseline=row.get_center().y+6.
			ui.ink("%02d"%(i+1),x+3,baseline,16,_color(line.id),3)
			ui.ink(st.name,x+37,baseline,17,DOWN if _closed(line.id) else INK,1,width-37)
			ui.register(row,["bus","stop",st.id])
		var pages=ceili(float(run.stops.size())/PAGE)
		if pages>1:
			_button(Rect2(x,bottom,86,41),"上一页",["page",posmod(page-1,pages)])
			ui.center("%d / %d"%[page+1,pages],Rect2(x+88,bottom,width-176,41),18,INK,3)
			_button(Rect2(x+width-86,bottom,86,41),"下一页",["page",(page+1)%pages])
		else:
			_button(Rect2(x,bottom,width,41),"返回公交线网",["all"])
	else:
		ui.ink("潮湾公交",x,y+31,28,INK,1)
		ui.ink(str(lines.size())+" 条线路",x+width-100,y+29,19,MUTED,1,100,HORIZONTAL_ALIGNMENT_RIGHT)
		ui.ink("%d 个站名    %d 个站台"%[names.size(),stops.size()],x,y+66,17,MUTED,1)
		var step=(rect.end.y-y-99.)/ceili(lines.size()*.5)
		var col=(width-8)*.5
		var i=0
		for line in lines.values():
			var row=Rect2(x+(col+8)*(i%2)-3,y+89+floorf(i*.5)*step,col+5,step-6)
			ui.box(row,GOLD if ui.hovered(row) else PALE,4)
			_chip(line.id,row.position.x+5,row.get_center().y-15)
			var desc=line.name.replace("中心环线 · ","")
			ui.ink(desc,row.position.x+55,row.get_center().y+6,16,DOWN if _closed(line.id) else INK,1,col-53)
			ui.register(row,["bus","run",line.runs[0]])
			i+=1
