extends RefCounted
## 任务的交通提示只画导乘系统已选中的行程段。换乘和停运后直接用新的行程。
const NAMES=["默认","地铁","公交","卫星"]
var sections: Dictionary={}

func index(line,rail: PackedVector2Array) -> void:
	var indices={}
	var i=0
	for stop in line.hubs:
		var at=Vector2(stop[1],stop[2])
		while i+1<rail.size() and at.distance_squared_to(rail[i+1])<=at.distance_squared_to(rail[i]):
			i+=1
		indices[stop[0]]=i
	sections[line.id]=[rail,indices]

func trip(atlas,taken: Array,small: bool) -> void:
	var ui=atlas.ui
	var story=ui.data.hud.get("storyMap")
	if not story or not story.get("routes"):
		return
	var crop=atlas.region.grow(-7)
	var clip=PackedVector2Array([crop.position,Vector2(crop.end.x,crop.position.y),crop.end,Vector2(crop.position.x,crop.end.y)])
	var view=Transform2D(0.,Vector2.ONE*atlas.ratio,0.,atlas.project(Vector2.ZERO))
	var width=3. if small else 5.
	for leg in story.routes:
		var rail=sections[leg[0]]
		var a=rail[1][leg[1]]
		var b=rail[1][leg[2]]
		var path=view*rail[0].slice(mini(a,b),maxi(a,b)+1)
		if a>b:
			path.reverse()
		if path.size()<2:
			continue
		var tint=atlas.lines[leg[0]]
		for poly in Geometry2D.intersect_polyline_with_polygon(path,clip):
			if poly.size()>1:
				ui.draw_polyline(poly,atlas.WHITE,width+3.,true)
				ui.draw_polyline(poly,tint,width,true)
		for p in [path[0],path[-1]]:
			if crop.has_point(p):
				ui.draw_circle(p,width+1.5,atlas.TRIM,true,-1,true)
				ui.draw_circle(p,width,atlas.WHITE,true,-1,true)
				if not small:
					atlas._tag(atlas.line_codes[leg[0]]+" 线",p+Vector2(0,22),tint,16,taken)

func tabs(atlas,y: float) -> void:
	var ui=atlas.ui
	var group=Rect2(464,y,500,56)
	ui.box(group,atlas.WHITE,6,atlas.TRIM,2)
	for i in NAMES.size():
		var area=Rect2(group.position+Vector2(4+i*123,4),Vector2(123,48))
		var selected=i==atlas.map_layer
		if selected or ui.hovered(area):
			ui.box(area,atlas.TRIM if selected else atlas.GOLD,4)
		ui.center(NAMES[i],area,22,atlas.GOLD if selected else atlas.TRIM,1)
		ui.register(area,["map_layer",i])

func task_spot(hud: Dictionary) -> Array:
	var story=hud.get("storyMap")
	var spot=story.get("spot") if story is Dictionary else null
	if spot is Array and spot.size()>=3:
		return spot
	var marker=hud.get("storyMarker")
	if marker is Dictionary and marker.has("x") and marker.has("z"):
		return [marker.x,marker.z,marker.get("label","当前任务")]
	return []

func legend(atlas) -> void:
	var ui=atlas.ui
	var r=Rect2(atlas.region.position.x+15,atlas.region.end.y-68,0,51)
	match atlas.map_layer:
		1:
			var width=0.
			for route in atlas.atlas.lines:
				width+=ui.tw(route.name+(" 停运" if route.id in ui.data.city.down else ""),19,1)+68
			r.size.x=width+10.
			ui.register(r,["legend"])
			ui.box(r,atlas.WHITE,4,atlas.TRIM,2)
			var sx=r.position.x+14
			for route in atlas.atlas.lines:
				var down=route.id in ui.data.city.down
				var at=Vector2(sx+15,r.get_center().y)
				var label=route.name+(" 停运" if down else "")
				ui.draw_circle(at,16.,ui.QUIET if down else atlas.lines[route.id],true,-1,true)
				ui.center(route.code,Rect2(at-Vector2(16,16),Vector2(32,32)),18,atlas.WHITE,3)
				ui.ink(label,sx+40,at.y+7,19,atlas.TRIM,1)
				sx+=ui.tw(label,19,1)+68
		3:
			r.size.x=158.
			ui.register(r,["landmarks"])
			ui.box(r,atlas.GOLD if ui.hovered(r) else atlas.WHITE,4,atlas.TRIM,2)
			ui.center("隐藏地标" if atlas.details else "显示地标",r,20,atlas.TRIM)
		0:
			var spot=task_spot(ui.data.hud)
			if not spot.is_empty():
				var pt=atlas.project(Vector2(float(spot[0]),float(spot[1])))
				if atlas.region.grow(-24).has_point(pt):
					ui.draw_arc(pt,18.,0.,TAU,32,ui.RED,2.6,true)
					ui.draw_arc(pt,12.,0.,TAU,24,Color(ui.RED,.45),1.5,true)
					atlas._tag(str(spot[2]),pt+Vector2(0,-26),ui.RED,16,[])
				r.size.x=clampf(ui.tw(spot[2],19,1)+130.,234.,505.)
				ui.box(r,atlas.WHITE,4,atlas.TRIM,2)
				ui.ink("任务",r.position.x+17,r.position.y+33,19,ui.RED,1)
				ui.ink(spot[2],r.position.x+76,r.position.y+33,19,atlas.TRIM,1,r.size.x-90)
				ui.register(r,["map_task",spot[0],spot[1]])
