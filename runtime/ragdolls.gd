extends Node3D
## Bodies and joints live in the same Jolt space as the street, furniture and cargo.
## One island per actor. Body origins are centres of mass, joint anchors are pivots.
var islands: Dictionary = {}
var paused := false
var surface := PhysicsMaterial.new()
var heel := PhysicsMaterial.new()

func _init() -> void:
	surface.friction = .56
	surface.bounce = .08
	heel.friction = .07

func _discard(id: int) -> void:
	var island = islands[id]
	islands.erase(id)
	remove_child(island.root)
	island.root.queue_free()

func clear() -> void:
	for id in islands.keys():
		_discard(id)

func suspend(on: bool) -> void:
	if paused == on:
		return
	paused = on
	# Keep velocities and joint state through hit-stop. Static frozen bodies would
	# continue to collide, and rebuilding all the joints on resume loses momentum.
	for island in islands.values():
		for body: RigidBody3D in island.bodies:
			if on:
				island.motion.append([body.linear_velocity,body.angular_velocity,body.sleeping])
				body.sleeping = true
			else:
				var motion: Array = island.motion.pop_front()
				body.sleeping = motion[2]
				body.linear_velocity = motion[0]
				body.angular_velocity = motion[1]

func _shape(size: Vector3) -> CollisionShape3D:
	var col := CollisionShape3D.new()
	var long_axis := size.max_axis_index()
	var length: float = size[long_axis]
	var across := maxf(size[(long_axis+1)%3],size[(long_axis+2)%3])
	if length > across*1.12 and across < size[size.min_axis_index()]*1.42:
		var cap := CapsuleShape3D.new()
		cap.radius = across*.5
		cap.height = length
		col.shape = cap
		if long_axis == 2:
			col.rotation.x = PI*.5
		elif long_axis == 0:
			col.rotation.z = PI*.5
	else:
		var box := BoxShape3D.new()
		box.size = size
		box.margin = minf(.006,size[size.min_axis_index()]*.12)
		col.shape = box
	return col

func _joint(parent: RigidBody3D, child: RigidBody3D, pivot: Vector3, basis_at: Basis, part: Array) -> void:
	var joint: Joint3D
	var axis := int(part[11])
	if axis == 0:
		# 关节角按 A 相对 B 计，模型按子骨 B 相对父骨 A 计。
		# 把铰链 Z 指向模型 -X，才能让正屈膝、负屈肘的限位与蒙皮一致。
		var hinge := HingeJoint3D.new()
		hinge.set_param(HingeJoint3D.PARAM_LIMIT_LOWER,part[12])
		hinge.set_param(HingeJoint3D.PARAM_LIMIT_UPPER,part[13])
		hinge.set_flag(HingeJoint3D.FLAG_USE_LIMIT,true)
		joint = hinge
		basis_at *= Basis(Vector3.UP,-PI*.5)
	else:
		# The twist axis of a cone joint is its local X axis.
		var cone := ConeTwistJoint3D.new()
		cone.set_param(ConeTwistJoint3D.PARAM_SWING_SPAN,part[12])
		cone.set_param(ConeTwistJoint3D.PARAM_TWIST_SPAN,part[13])
		joint = cone
		basis_at *= Basis(Vector3.BACK,PI*.5) if axis==1 else Basis(Vector3.UP,-PI*.5)
	joint.transform = Transform3D(basis_at,pivot)
	joint.exclude_nodes_from_collision = true
	parent.get_parent().add_child(joint)
	joint.node_a = joint.get_path_to(parent)
	joint.node_b = joint.get_path_to(child)

# 先在中立位建关节，再按动画局部旋转逐级摆放。否则屈膝会被当作关节的零角。
func _start_trip(island: Dictionary, packet: Dictionary, origin: Vector3, facing: Basis) -> void:
	var pose: Array = packet.trip
	var pivots: Array[Vector3] = []
	var start := origin + facing*Vector3(pose[0],pose[1],pose[2])
	for i: int in island.bodies.size():
		var part: Array = packet.parts[i]
		var body: RigidBody3D = island.bodies[i]
		var parent := int(part[0])
		var base: Basis = facing if parent<0 else island.bodies[parent].basis
		var pivot := (start if parent<0 else pivots[parent])+base*Vector3(part[1],part[2],part[3])
		pivots.append(pivot)
		var j := 3+i*4
		var orientation := base*Basis(Quaternion(pose[j],pose[j+1],pose[j+2],pose[j+3]).normalized())
		body.transform = Transform3D(orientation,pivot+orientation*Vector3(part[4],part[5],part[6]))
		body.gravity_scale = 1.
		body.angular_damp = 2.8

	# 髋继续前移下沉，肩膀滞后，支撑脚留地。只给被拉的腿向前的初速。
	var hip: RigidBody3D = island.bodies[0]
	var foot := int(packet.grab[0])
	var shin := int(packet.parts[foot][0])
	var thigh := int(packet.parts[shin][0])
	var side := signf(packet.parts[thigh][1])
	var forward := Vector3(packet.velocity[0],0,packet.velocity[2])
	var direction := forward.normalized() if forward.length_squared()>.01 else facing.z
	var tip := direction.cross(Vector3.UP)
	var speed := clampf(Vector2(packet.grab[4],packet.grab[5]).length(),.6,2.)
	# 以失衡瞬间的脚底和朝向为参照。手脚按骨架的左右分支配对。
	var support := 15 if side<0 else 12
	var sole: RigidBody3D = island.bodies[support]
	island.brace = {"time":0., "size":packet.parts[0][5]/.84, "floor":packet.origin[1],
		"plant":sole.position, "boot":support, "palm":9 if side<0 else 6,
		"reach":6 if side<0 else 9, "front":facing.z, "out":-side*facing.x}
	forward *= .36
	for i: int in island.bodies.size():
		var body: RigidBody3D = island.bodies[i]
		var offset := body.position-hip.position
		if i==foot or i==shin or i==thigh:
			body.linear_velocity = forward.lerp(direction*speed,.5 if i==thigh else 1.)
			body.angular_velocity = tip*speed
		elif offset.y<-.05:
			body.linear_velocity = forward*clampf(1.+offset.y/.48,0.,1.)
		else:
			var spin := tip*(.75+.26*speed)+direction*(side*.42)
			body.angular_velocity = spin
			body.linear_velocity = forward+spin.cross(offset)-Vector3.UP*.31
	island.version = packet.version

# 短时肌力只施加有上限的冲量，落地、受阻和关节限位仍由刚体求解。
func _reach(limb: RigidBody3D, goal: Vector3, velocity: Vector3, dt: float) -> void:
	var accel := (goal-limb.position)*540.+(velocity-limb.linear_velocity)*31.
	limb.apply_central_impulse(accel.limit_length(100.)*limb.mass*dt)

func _brace(island: Dictionary, dt: float) -> void:
	var b: Dictionary = island.brace
	b.time+=dt
	var t: float = b.time
	if t>=.88:
		island.erase("brace")
		return
	var hip: RigidBody3D = island.bodies[0]
	var chest: RigidBody3D = island.bodies[1]
	var head: RigidBody3D = island.bodies[2]
	var sole: RigidBody3D = island.bodies[b.boot]
	var palm: RigidBody3D = island.bodies[b.palm]
	var reach: RigidBody3D = island.bodies[b.reach]
	var size: float = b.size
	var front: Vector3 = b.front
	var lateral: Vector3 = b.out
	var up := Vector3.UP
	var height := (hip.position.y-float(b.floor))/size
	var sink := 1.-smoothstep(.14,.66,height)
	var relax := 1.-smoothstep(.49,.88,t)

	# 支撑腿先屈膝卸力，脚跟贴地向前滑。离地后失去蹬地的反作用力。
	var support := (1.-smoothstep(.12,.26,t))*smoothstep(.18,.43,height)
	if support>0.:
		var contact := 1.-smoothstep(.08,.16,(sole.position.y-float(b.floor))/size)
		var push := up*hip.mass*27.*support*contact*dt
		hip.apply_central_impulse(push)
		sole.apply_central_impulse(-push)
	if t<.55:
		# 卸重后脚跟也要移出臀下，否则屈膝限位会架住骨盆。
		if t>.18 and sole.physics_material_override!=heel:
			sole.physics_material_override=heel
		var slide := smoothstep(.10,.36,t)
		var boot_goal: Vector3 = b.plant+(front*.35+lateral*.15)*slide*size
		var glide := (front*1.55+lateral*.64)*sin(PI*slide)*size
		_reach(sole,boot_goal,glide,dt*(1.-smoothstep(.37,.55,t)))
	elif sole.physics_material_override==heel:
		sole.physics_material_override=surface

	# 先向后伸手接地，再屈肘缓冲。另一手护在胸前，随身体卷起。
	var shoulder := chest.position+chest.basis.y*.20*size
	var hand := shoulder+(lateral*.33-front*(.24-.16*sink)-up*.54)*size
	hand.y=maxf(hand.y,float(b.floor)+.038*size)
	var carry := chest.linear_velocity
	carry.y=minf(0.,carry.y)
	_reach(palm,hand,carry*(1.-sink),dt*relax)
	_reach(island.bodies[b.palm-1],hand+(up*.16-front*.055)*size,carry,dt*relax*.70)
	var guard := shoulder+(-lateral*.16+front*(.43-.19*sink)-up*(.19-.34*sink))*size
	_reach(reach,guard,carry,dt*relax)
	_reach(island.bodies[b.reach-1],guard+(-lateral*.10-up*.095)*size,carry,dt*relax*.62)

	# 收下巴、收腹，不让肩背随髋同步砸地。按实际髋高让躯干倾倒，
	# 臀部接触地面后再松力，横向碰撞仍能打断支撑。
	var tilt := .20+.52*sink+.57*smoothstep(.39,.73,t)
	var axis := front.cross(up)
	var pitch := atan2(-chest.basis.y.dot(front),chest.basis.y.y)
	var bend := angle_difference(pitch,tilt)
	var rate := chest.angular_velocity.dot(axis)
	var torque := clampf(110.*bend-17.*rate,-22.,22.)*chest.mass*size*size*.21
	chest.apply_torque_impulse(axis*torque*dt*relax)
	var chin := chest.basis.y.rotated(chest.basis.x,.39+.18*sink)
	var neck := head.basis.y.cross(chin)*180.+(chest.angular_velocity-head.angular_velocity)*20.
	head.apply_torque_impulse(neck.limit_length(80.)*head.mass*size*size*.012*dt*relax)

func _kick(island: Dictionary, packet: Dictionary) -> void:
	island.erase("brace")
	var v := Vector3(packet.velocity[0],packet.velocity[1],packet.velocity[2]).limit_length(24.)
	var core: RigidBody3D = island.bodies[0]
	var direction := Vector3(v.x,0,v.z)
	if direction.length_squared()<.04:
		direction = -core.basis.z
	var spin := Vector3.UP.cross(direction.normalized())
	var rate := 10.5 if packet.hero else clampf(packet.spin,3.8,8.5)
	spin = spin*rate + core.basis.z*(3.8 if packet.hero else .65)
	for body: RigidBody3D in island.bodies:
		body.sleeping = false
		body.physics_material_override = surface
		body.linear_velocity = v+spin.cross(body.position-core.position)
		body.angular_velocity = spin
	island.version = packet.version

func _create(packet: Dictionary) -> Dictionary:
	var origin := Vector3(packet.origin[0],packet.origin[1]+.009,packet.origin[2])
	var facing := Basis(Vector3.UP,packet.yaw)
	var root := Node3D.new()
	add_child(root)
	var bones: Array[RigidBody3D] = []
	var anchors: Array[Vector3] = []
	var island := {"root":root,"bodies":bones,"version":-1,"packet":packet,"motion":[],
		"parts":packet.parts,"held":-1}
	for part in packet.parts:
		var parent := int(part[0])
		var pivot := (origin if parent<0 else anchors[parent])+facing*Vector3(part[1],part[2],part[3])
		anchors.append(pivot)
		var center := pivot+facing*Vector3(part[4],part[5],part[6])
		var body := RigidBody3D.new()
		body.transform = Transform3D(facing,center)
		body.mass = maxf(.012,part[10])
		body.gravity_scale = 1.78
		body.linear_damp = .29
		body.angular_damp = 1.32
		body.continuous_cd = true
		body.physics_material_override = surface
		body.collision_layer = 8
		body.collision_mask = 1|2|8 if packet.hero else 1|2|4|8
		body.add_child(_shape(Vector3(part[7],part[8],part[9])))
		root.add_child(body)
		bones.append(body)
		if parent>=0:
			_joint(bones[parent],body,pivot,facing,part)
			# Small paws and jaws overlap the trunk at rest. Keep distant limbs,
			# opposite sides and other actors colliding with each other.
			var grand := int(packet.parts[parent][0])
			if grand>=0 and (body.mass<.15 or packet.hero):
				body.add_collision_exception_with(bones[grand])
	if packet.has("trip") and packet.has("grab"):
		_start_trip(island,packet,origin,facing)
	islands[int(packet.id)] = island
	return island

func _grip(island: Dictionary, foot: int) -> void:
	# 嘴部在玩家的球形碰撞体内。仅裤脚豁免碰撞，鞋底仍需绕开鼻端。
	if island.held==foot:
		return
	if island.held>=0:
		island.calf.set_collision_mask_value(3,true)
	island.held = foot
	if foot>=0:
		var ankle: Array = island.parts[foot]
		var shin := int(ankle[0])
		var calf: Array = island.parts[shin]
		island.calf = island.bodies[shin]
		island.calf.set_collision_mask_value(3,false)
		# 沿小腿取鞋口上方的裤脚，保留脚踝自由转动。
		island.cuff = Vector3(ankle[1],ankle[2],ankle[3])*.95-Vector3(calf[4],calf[5],calf[6])
		island.radius = calf[7]*.5

func sync(packets: Array) -> void:
	var live := {}
	for packet in packets:
		var id := int(packet.id)
		var island = islands.get(id)
		if not island:
			if not packet.has("parts"):
				continue
			island = _create(packet)
		live[id] = true
		island.packet = packet
		_grip(island,int(packet.grab[0]) if packet.has("grab") else -1)
		if packet.version != island.version:
			_kick(island,packet)
	for id in islands.keys():
		if not live.has(id):
			_discard(id)

func step(dt: float) -> void:
	if paused:
		return
	for island in islands.values():
		var packet = island.packet
		var core: RigidBody3D = island.bodies[0]
		if island.has("brace"):
			_brace(island,dt)
		if packet.has("grab"):
			var grip: Array = packet.grab
			var calf: RigidBody3D = island.calf
			var arm: Vector3 = calf.basis*island.cuff
			var pull := Vector3(grip[1],grip[2],grip[3])-calf.position-arm
			if pull.length_squared()<1.45*1.45:
				# 牙齿咬住的是裤管表面。把小腿轴心拉到嘴里会挤开鞋底。
				pull-=pull.limit_length(island.radius)
				var relative := Vector3(grip[4],0,grip[5])-calf.linear_velocity-calf.angular_velocity.cross(arm)
				var accel := pull*1750.+relative*51.+Vector3.UP*11.
				calf.apply_impulse(accel.limit_length(155.)*calf.mass*dt,arm)
		else:
			# The gameplay mover still checks walls and passages. A damped,
			# bounded impulse follows its horizontal path, leaving Y and spin free.
			var offset := Vector3(packet.origin[0]-core.position.x,0.,packet.origin[2]-core.position.z)
			var velocity := Vector3(packet.velocity[0],0.,packet.velocity[2])
			var relative := velocity-Vector3(core.linear_velocity.x,0,core.linear_velocity.z)
			if velocity.length_squared()>.16 or offset.length_squared()>.0625:
				var accel := (offset*62.+relative*10.).limit_length(30.)
				core.apply_central_impulse(accel*dt*core.mass)

func feedback() -> Array:
	var rows := []
	for id in islands:
		var island = islands[id]
		var core: RigidBody3D = island.bodies[0]
		var p := core.position
		var data := [p.x,p.y,p.z]
		for body: RigidBody3D in island.bodies:
			var q := body.basis.get_rotation_quaternion()
			if not q.is_finite() or not body.position.is_finite():
				data.clear()
				break
			data.append_array([q.x,q.y,q.z,q.w])
		rows.append([id,data])
	return rows
