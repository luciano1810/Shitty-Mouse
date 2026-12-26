extends RefCounted
## 正射俯视图与街道图共用世界坐标、地块、建筑轮廓和机场状态。仅在视口底图失效时重绘。
const SHADOW=Color("#102B37A6")
const ROAD=Color("#596061")
const ROOFS=[Color("#ACA897"),Color("#CAC3AE"),Color("#9C9D91"),Color("#AC9A80"),Color("#B0B5AD")]
const TILE=[Color("#A65941"),Color("#B77756"),Color("#97715E"),Color("#A76949"),Color("#B8916E")]

static func _roof(layer,b) -> void:
	var bar=Rect2(b[0],b[1],b[2],b[3])
	var seed_value=posmod(int(b[0]*43+b[1]*17),5)
	var factory=b[12]=="industrial"
	var pitched=b[9] in ["house","shop","dorm"] or b[12] in ["commercial","oldtown"] and b[11]<5.
	var roof=Color("#758D92") if factory else (TILE[seed_value] if pitched else ROOFS[seed_value])
	layer.draw_rect(bar,Color("#645E54"))
	var inset=minf(.41,minf(bar.size.x,bar.size.y)*.12)
	var r=bar.grow(-inset)
	layer.draw_rect(r,roof)
	if pitched or factory:
		var along=r.size.x>r.size.y
		var lit=Rect2(r.position,r.size*Vector2(1.,.47)) if along else Rect2(r.position,r.size*Vector2(.47,1.))
		layer.draw_rect(lit,roof.lightened(.18))
		var ridge=Vector2.RIGHT*r.size.x if along else Vector2.DOWN*r.size.y
		layer.draw_line(lit.end-ridge,lit.end,roof.darkened(.25),.36)
	elif minf(r.size.x,r.size.y)>5.:
		if b[11]>7:
			layer.draw_rect(r.grow(-.96),roof.darkened(.21))
			layer.draw_rect(r.grow(-1.31),roof.lightened(.03))
		var well=Rect2(r.get_center()-r.size*.13,r.size*.26)
		layer.draw_rect(Rect2(well.position+Vector2(.55,.54),well.size),SHADOW)
		layer.draw_rect(well,roof.lightened(.28))
		if r.size.x>9.:
			for i in mini(5,floori(r.size.x*.32)):
				var at=r.position+Vector2(1.55+i*1.35,1.42)
				layer.draw_rect(Rect2(at,Vector2(1.,.81)),Color("#E5DCC2"))
				layer.draw_circle(at+Vector2(.5,.405),.28,Color("#626965"))

static func _streets(layer) -> void:
	var roads=[]
	for road in layer.carto.road:
		var pts=layer.line_coords(road[2])
		if pts.size()<2:
			continue
		var width=maxf(1.55,float(road[0]))
		layer.draw_polyline(pts,Color("#C3B899"),width+1.91,layer.smooth_strokes)
		roads.append([pts,width])
	for r in roads:
		layer.draw_polyline(r[0],ROAD,r[1],layer.smooth_strokes)
	for r in roads:
		if r[1]>4.8:
			layer.draw_polyline(r[0],Color("#C7B388"),.21,layer.smooth_strokes)
	for deck in layer.carto.deck:
		var pts=layer.line_coords(deck[2])
		if pts.size()>=2:
			var width=maxf(2.4,float(deck[0]))
			layer.draw_polyline(Transform2D(0.,Vector2(1.48,1.65))*pts,SHADOW,width+1.,layer.smooth_strokes)
			layer.draw_polyline(pts,Color("#CDC4A6"),width+.53,layer.smooth_strokes)
			layer.draw_polyline(pts,Color("#717676"),width-.37,layer.smooth_strokes)

static func draw(layer) -> void:
	var city=layer.carto
	layer.land(city.coast,Color("#9F9E7C"),Color("#74A99B"))
	layer.land(city.lakes,Color("#3D797A"),Color("#718F6B"))
	if city.has("airport"):
		layer._airport(city.airport)
	layer._draw_plots()
	for j in city.old.size():
		var row=city.old[j]
		for i in row.length():
			if row[i]=="=":
				layer.draw_rect(Rect2(i,j,1.04,1.04),ROAD)
			elif row[i]=="#":
				layer.draw_rect(Rect2(i,j,1.04,1.04),Color("#896453"))
	_streets(layer)
	for route in city.lines:
		var pts=layer.line_coords(route.path)
		var k=roundi(route.tunnel*(pts.size()-1))
		if k<pts.size()-1:
			var exposed=pts.slice(k)
			layer.draw_polyline(exposed,Color("#394343"),3.51,layer.smooth_strokes)
			layer.draw_polyline(exposed,Color("#918575"),2.41,layer.smooth_strokes)
			layer.draw_polyline(exposed,Color("#434B48"),.79,layer.smooth_strokes)
	for b in city.buildings:
		if city.has("jinghu") and b[8]==city.jinghu.id:
			continue
		if layer.carto.get("lost",{}).has(b[8]):
			continue
		var shift=clampf(b[11]*.63,.75,11.)
		layer.draw_rect(Rect2(b[0]+shift,b[1]+shift*1.14,b[2],b[3]),SHADOW)
	for b in city.buildings:
		if city.has("jinghu") and b[8]==city.jinghu.id:
			continue
		if not layer.carto.get("lost",{}).has(b[8]):
			_roof(layer,b)
	if city.has("jinghu"):
		layer._jinghu(city.jinghu,true)
	if city.has("wanxinli"):
		layer._wanxinli(city.wanxinli)
	if city.has("isles"):
		layer._islands(city.isles)
	if city.has("newBay"):
		layer._new_bay(city.newBay)
	if city.has("marina"):
		layer._marina(city.marina)
	for trail in city.shorePaths:
		layer.draw_polyline(layer.line_coords(trail[1]),Color("#BEAA86"),trail[0],layer.smooth_strokes)
	for p in city.piers:
		layer.draw_rect(Rect2(p[0],p[1],p[2],p[3]),Color("#966E4B"))
	for tree in city.trees:
		var at=Vector2(tree[0],tree[1])
		var r=1.28+fposmod(at.x*6.1+at.y,1.)*.69
		layer.draw_circle(at+Vector2(.96,.92),r,SHADOW)
		layer.draw_circle(at,r,Color("#395839"))
		layer.draw_circle(at-Vector2(.22,.26),r*.8,Color("#5F824A"))
