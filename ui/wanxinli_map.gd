extends RefCounted
## 湾心里与西关站共用的地图图案。沿街收进屋檐，只有廊桥跨过路缘。
const INK=Color("#1E5047")
const JADE=Color("#488A75")
const LIT=Color("#7CB29A")
const SHADE=Color("#316C60")
const IVORY=Color("#FFF1CE")
const BRASS=Color("#C28A46")
const GOLD=Color("#F3C569")
const CLAY=Color("#C36645")
const SHADOW=Color("#3A3A244D")
var canvas: Node2D
var detail: bool

func draw(target: Node2D,hub: Dictionary,lot: Rect2,close_up: bool) -> void:
	canvas=target
	detail=close_up
	if hub.get("ruined",false):
		canvas.draw_rect(lot,Color("#74554A"))
		canvas.draw_line(lot.position,lot.end,Color("#CE7455"),.7,not detail)
		return
	# 中街两侧各退 4.1 米，东翼与钟楼都在 G02 西侧站台边线 x=227 处收口。
	var west=Rect2(205.,98.,7.4,19.2)
	var east=Rect2(220.6,98.,6.4,19.2)
	var t=hub.tower
	var left=maxf(t[0],east.position.x)
	var clock=Rect2(left,lot.position.y,minf(t[0]+t[2],east.end.x)-left,7.8)
	var crossing=Vector2(lot.end.x,clock.get_center().y)
	_bridge(crossing,Vector2(clock.position.x,crossing.y))
	var link=Vector2(lot.end.x-1.85,lot.end.y)
	_bridge(link,Vector2(link.x,west.position.y))
	_terrace(Rect2(clock.end.x,clock.position.y,243.-clock.end.x,8.63))
	_terrace(Rect2(clock.position,Vector2(clock.size.x,lot.end.y-clock.position.y)))
	for wing in [west,east]:
		_terrace(wing)
		if detail:
			var garden=Vector2(wing.get_center().x,wing.position.y+1.9)
			for side in [-1.,1.]:
				_tree(garden+Vector2(side*1.78,0))
			_awning(Rect2(wing.position+Vector2(.7,3.58),Vector2(wing.size.x-1.4,1.46)))
	# 保留四楼实际店铺的朝向和开间，北翼遮阳篷朝向站厅。
	for shop in hub.get("retail",[]):
		var size=Vector2(shop[2],shop[3])
		var unit=Rect2(Vector2(shop[0],shop[1])-size*.5,size)
		_roof(unit)
		if detail and unit.size.x>unit.size.y:
			_awning(Rect2(unit.position.x,unit.end.y,unit.size.x,1.55))
	_arcade(lot,hub.north[0])
	_clock(clock)

func _terrace(r: Rect2) -> void:
	canvas.draw_rect(Rect2(r.position+Vector2(.28,.32),r.size),SHADOW)
	canvas.draw_rect(r,Color("#BEA16D"))
	canvas.draw_rect(r.grow(-.31),IVORY)

# 廊桥两端收进屋檐，透过玻璃仍能看见桥下的道路和路缘。
func _bridge(a: Vector2,b: Vector2) -> void:
	var side=a.direction_to(b).orthogonal()
	var shift=Vector2(.31,.5)
	canvas.draw_line(a+shift,b+shift,SHADOW,3.1)
	canvas.draw_line(a,b,Color("#B4DDD391"),2.85)
	for sign_side in [-1.,1.]:
		var offset=side*sign_side*1.36
		canvas.draw_line(a+offset,b+offset,INK,.48)
		canvas.draw_line(a+offset*.8,b+offset*.8,GOLD,.22)
	if detail:
		var panes=roundi(a.distance_to(b)/1.85)
		for i in range(1,panes):
			var p=a.lerp(b,float(i)/panes)
			canvas.draw_line(p-side,p+side,IVORY,.23)

# 四坡瓦顶，屋脊顺着店铺的长边。
func _roof(r: Rect2) -> void:
	canvas.draw_rect(r,INK)
	var tile=r.grow(-.32)
	canvas.draw_rect(tile,JADE)
	if not detail:
		return
	var a=tile.position
	var b=Vector2(tile.end.x,a.y)
	var c=tile.end
	var d=Vector2(a.x,c.y)
	var wide=tile.size.x>tile.size.y
	var axis=Vector2.RIGHT if wide else Vector2.DOWN
	var ridge=axis*maxf(absf(tile.size.x-tile.size.y)*.5,tile.size.dot(axis)*.2)
	var u=tile.get_center()-ridge
	var v=tile.get_center()+ridge
	canvas.draw_colored_polygon(PackedVector2Array([a,b,v,u] if wide else [a,b,u]),LIT)
	canvas.draw_colored_polygon(PackedVector2Array([b,c,v] if wide else [b,c,v,u]),SHADE)
	canvas.draw_colored_polygon(PackedVector2Array([d,c,v,u] if wide else [d,c,v]),Color("#387969"))
	canvas.draw_line(u,v,INK,.38)
	canvas.draw_line(u-Vector2(.08,.08),v-Vector2(.08,.08),GOLD,.21)

func _tree(p: Vector2) -> void:
	canvas.draw_circle(p+Vector2(.22,.27),1.04,SHADOW)
	canvas.draw_circle(p,.99,Color("#567A49"))
	canvas.draw_circle(p-Vector2(.09,.13),.79,Color("#96B65C"))
	canvas.draw_circle(p-Vector2(.31,.38),.42,Color("#CBDA7E"))

func _awning(r: Rect2) -> void:
	canvas.draw_rect(Rect2(r.position+Vector2(0,.28),r.size),SHADOW)
	canvas.draw_rect(r,IVORY)
	var stripes=2*roundi(r.size.x*.69)+1
	var w=r.size.x/stripes
	for i in range(0,stripes,2):
		canvas.draw_rect(Rect2(r.position+Vector2(i*w,0),Vector2(w,r.size.y)),CLAY)
	canvas.draw_rect(Rect2(r.position,Vector2(r.size.x,.23)),BRASS)

func _arcade(lot: Rect2,door_x: float) -> void:
	_terrace(lot)
	var roof=lot.grow(-.52).grow_side(SIDE_TOP,-1.5)
	_roof(roof)
	var bay=lot.size.x/5.
	canvas.draw_rect(Rect2(door_x-bay*.5,lot.position.y,bay,1.92),GOLD)
	if not detail:
		return
	for side in [-1.,1.]:
		var centre=Vector2(door_x+side*1.5*bay,lot.position.y+1.08)
		_awning(Rect2(centre-Vector2(bay-.24,.81),Vector2(2.*bay-.48,1.62)))
		for z in [roof.position.y+1.41,roof.end.y-1.41]:
			_tree(Vector2(door_x+side*5.5,z))
	# 北门正对中庭天窗，屋脊留在窗框两侧。
	var light=Rect2(roof.get_center()-Vector2(3.35,1.78),Vector2(6.7,3.56))
	canvas.draw_rect(Rect2(light.position+Vector2(.25,.41),light.size),INK)
	canvas.draw_rect(light,IVORY)
	canvas.draw_rect(light.grow(-.34),Color("#88BEBB"))
	canvas.draw_rect(Rect2(light.position+Vector2(.34,.34),Vector2(light.size.x-.68,1.39)),Color("#CDF0DC"))
	for i in range(1,4):
		var p=light.position+Vector2(light.size.x*i/4.,0)
		canvas.draw_line(p,p+Vector2.DOWN*light.size.y,IVORY,.22)

func _clock(r: Rect2) -> void:
	var p=r.get_center()
	_roof(r)
	if detail:
		for side in [-1.,1.]:
			_tree(p+Vector2(side*1.88,5.94))
		for i in 3:
			canvas.draw_rect(Rect2(p.x-.76,r.end.y+1.2+i*.65,1.52,.3),BRASS)
	var radius=r.size.x*.47
	canvas.draw_circle(p+Vector2(.12,.26),radius,SHADOW)
	canvas.draw_circle(p,radius,INK,true,-1,not detail)
	# 实景钟面有八角铜框，远景只保留表盘和指针。
	if detail:
		var bezel=PackedVector2Array()
		for i in 8:
			bezel.append(p+Vector2.UP.rotated(TAU*(i+.5)/8.)*radius*.97)
		canvas.draw_colored_polygon(bezel,GOLD)
		canvas.draw_circle(p,radius*.84,INK)
	canvas.draw_circle(p,radius*.79,IVORY,true,-1,not detail)
	if detail:
		for i in 12:
			var ray=Vector2.UP.rotated(TAU*i/12.)*radius
			var major=i%3==0
			canvas.draw_line(p+ray*(.57 if major else .64),p+ray*.73,INK if major else BRASS,.29 if major else .2)
	var hands=PackedVector2Array([p+Vector2(-.36,-.25)*radius,p,p+Vector2(.41,-.38)*radius])
	canvas.draw_polyline(hands,INK,.39 if detail else .8,not detail)
	if detail:
		canvas.draw_circle(p,.39,INK)
		canvas.draw_circle(p,.22,CLAY)
