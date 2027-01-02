# Godot --headless --path . --script res://tools/checks/stunt_physics.gd
extends SceneTree

const Host = preload("res://runtime/main.gd")
const Interface = preload("res://ui/game_ui.gd")
const PhysicsWorld = preload("res://runtime/physics.gd")

func _initialize() -> void:
	call_deferred("_run")

func _trip(world, msg: Dictionary, packet: Dictionary) -> bool:
	# 从实际抵抗动作接管，卡皮巴拉沿 -X 后退，直到腿伸直或玩家停步。
	var grip: Array = packet.grab
	var foot := int(grip[0])
	var calf := int(packet.parts[foot][0])
	var support := 15 if foot==12 else 12
	msg.dynamic=[]
	msg.pushes=[]
	msg.player=[grip[1]-.445,0.,0.,.448,.167,.32,.199]
	# 上个道具用例结束时玩家还在原点。先完成换角色和就位，避免运动体
	# 一帧横穿新建的支撑腿；实际咬住时玩家已经在脚边持续拉扯。
	world.sync(msg,1,1./60)
	for i in 2:
		await physics_frame
	msg.dolls=[packet]
	world.sync(msg,1,1./60)
	var island: Dictionary = world.dolls.islands[int(packet.id)]
	var bones: Array = island.bodies
	var hip: RigidBody3D = bones[0]
	var head: RigidBody3D = bones[2]
	var palm: RigidBody3D = bones[9 if foot==12 else 6]
	var leg: RigidBody3D = bones[calf]
	if hip.position.y>=packet.parts[0][5] or bones[foot].position.y<=bones[support].position.y+.025:
		push_error("物理接手时丢失屈膝姿势")
		return false
	if leg.get_collision_mask_value(3) or not bones[foot].get_collision_mask_value(3) or not bones[support].get_collision_mask_value(3):
		push_error("咬住的裤脚和支撑脚没有区分主角碰撞")
		return false
	var start := hip.position
	var hip_hit := -1
	var hand_hit := -1
	var head_hit := -1
	var planted := 0
	var error := 0.
	var excess := 0.
	for i in 49:
		await physics_frame
		if OS.is_stdout_verbose():
			print("TRIP ",JSON.stringify([msg.player[0],world.dolls.feedback()[0][1]]))
		var cuff: Vector3 = leg.position+leg.basis*island.cuff
		# 用子骨相对父骨的实际弯曲角检查限位，不能只看质心有没有落地。
		for index: int in [5,8,11,14]:
			var part: Array = packet.parts[index]
			var relative: Basis = bones[int(part[0])].basis.inverse()*bones[index].basis
			var bend := atan2(relative.y.z,relative.y.y)
			excess=maxf(excess,absf(bend-clampf(bend,part[12],part[13])))
		if i>6:
			# 嘴接触裤管外缘，扣掉模型中小腿的半径。
			error=maxf(error,cuff.distance_to(Vector3(grip[1],grip[2],grip[3]))-packet.parts[calf][7]*.5)
		if hip.position.y<.24 and hip_hit<0:
			hip_hit=i
		if i<12 and bones[support].position.y<.13:
			planted+=1
		if palm.position.y<.12 and hand_hit<0:
			hand_hit=i
		if head.position.y<.36 and head_hit<0:
			head_hit=i
		if not head.position.is_finite() or head.position.y<.02 or hip.position.y>start.y+.06:
			push_error("倒地时异常弹跳或穿地")
			return false
		var dx := clampf(hip.position.x-.78-grip[1],-.95/60.,0.) if i<34 else 0.
		grip[1]+=dx
		grip[4]=dx*60.
		msg.player[0]=grip[1]-.445
		world.sync(msg,1,1./60)
	var motion := "支撑 %d 帧，髋、手、头接近地面 %d/%d/%d 帧，裤脚表面间距 %.3f 米，膝肘超限 %.3f 弧度"%[planted,hip_hit,hand_hit,head_hit,error,excess]
	if planted<7 or hip_hit<18 or hip_hit>32 or hand_hit<0 or hand_hit>hip_hit+7 or (head_hit>=0 and head_hit<hip_hit+6) or error>.11 or excess>.18:
		push_error("拽倒轨迹异常，"+motion)
		return false
	packet.erase("grab")
	packet.erase("trip")
	packet.velocity=[0.,0.,0.]
	packet.origin=[hip.position.x,0.,hip.position.z]
	world.sync(msg,1,1./60)
	for i in 10:
		await physics_frame
	if not leg.get_collision_mask_value(3) or hip.position.y>.32:
		push_error("松口未恢复碰撞或髋部弹起")
		return false
	print("[PASS] 拽倒、松口恢复碰撞，"+motion)
	msg.dolls=[]
	world.sync(msg,1,1./60)
	return true

func _run() -> void:
	if Interface.CODES[KEY_E]!="KeyE" or Interface.CODES[KEY_Q]!="KeyQ":
		push_error("按键映射丢失")
		quit(1)
		return
	var host = Host.new()
	var initial = Engine.time_scale
	host._set_action_rate(.32)
	var slow := is_equal_approx(Engine.time_scale,initial*.32)
	host._set_action_rate(1.)
	host.free()
	if not slow or not is_equal_approx(Engine.time_scale,initial):
		push_error("事故后时间没有恢复")
		quit(1)
		return
	var world = PhysicsWorld.new()
	root.add_child(world)
	var msg = {"serial":1,"scope":"street","player":[0.,0.,0.,.24,.11,.248,.126],"base":0.,
		"dynamic":[[1,"ball",.87,.11,0.,.166,.166,.166,.095,0.,0.,0.,1.,0.,0.,0.,0.,0.,0.,false]],
		"wind":[0,0],"wet":0.,"effects":[],"fires":[],"pushes":[],"removed":[],"grip":[1,.5,.17,0.,0.,0.,.166,.166,.166]}
	world.sync(msg,1,1./60)
	for i in 25:
		await physics_frame
	var ball: RigidBody3D = world.bodies[1]
	var grip_point: Vector3 = ball.position+ball.basis*world.grip_local
	if grip_point.distance_to(Vector3(.5,.17,0.))>.06 or ball.position.x>.7:
		push_error("咬住后球没有跟上嘴部位置 %s"%ball.position)
		quit(1)
		return
	msg.erase("grip")
	msg.pushes=[[1,8.,3.,0.,5.]]
	world.sync(msg,1,1./60)
	for i in 8:
		await physics_frame
	if ball.position.x<1. or ball.position.y<.24 or not world.grip.is_empty():
		push_error("甩出后球仍受约束 %s"%ball.position)
		quit(1)
		return
	print("[PASS] 事故慢镜头恢复、表面咬点和松口抛射")
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		quit(0)
		return
	var packets = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	if not packets is Array or packets.size()!=7:
		push_error("需要七套实际角色骨架")
		quit(1)
		return
	if not await _trip(world,msg,packets[0].duplicate(true)):
		quit(1)
		return
	for i in packets.size():
		var packet = packets[i]
		packet.erase("grab")
		packet.erase("trip")
		packet.origin=[float(i-3)*2.5,.12,0.]
		packet.velocity=[0.,.22,4.2]
		packet.yaw=0.
	msg.dynamic=[]
	msg.pushes=[]
	msg.dolls=packets
	msg.heroDoll=true
	msg.solids=[[0.,1.5,1.10,20.,3.,.18,0.,0,0]]
	world.sync(msg,1,1./60)
	var bodies: Array[RigidBody3D]=[]
	for packet in packets:
		var island=world.dolls.islands[int(packet.id)]
		if island.bodies.size()!=packet.parts.size() or island.root.get_child_count()!=2*packet.parts.size()-1:
			push_error("缺少骨骼刚体或关节")
			quit(1)
			return
		for body: RigidBody3D in island.bodies:
			if body.get_child_count()!=1 or not body.get_child(0) is CollisionShape3D:
				push_error("缺少独立碰撞形状")
				quit(1)
				return
			body.max_contacts_reported=6
			body.contact_monitor=true
			bodies.append(body)
	var floor_hits := {}
	var wall_hits := {}
	for i in 68:
		await physics_frame
		for body in bodies:
			if not body.position.is_finite() or body.position.y<-.08 or body.position.z>1.18:
				push_error("骨骼越界 %s %s"%[body.name,body.position])
				quit(1)
				return
			for other in body.get_colliding_bodies():
				if other==world.terrain:
					floor_hits[body]=true
				if other==world.structure:
					wall_hits[body]=true
	var feedback: Array=world.feedback()
	if floor_hits.size()<7 or wall_hits.size()<2 or feedback.size()!=5 or feedback[4].size()!=7:
		push_error("落地 %d 撞墙 %d 或姿态回传异常"%[floor_hits.size(),wall_hits.size()])
		quit(1)
		return
	for pose in feedback[4]:
		if pose[1].size()!=3+4*world.dolls.islands[pose[0]].bodies.size():
			push_error("骨骼旋转回传不完整")
			quit(1)
			return
	msg.dolls=[]
	world.sync(msg,1,1./60)
	if not world.dolls.islands.is_empty():
		push_error("起身后关节没有移除")
		quit(1)
		return
	# 地面尚未跟随玩家的最后 2.9 米。距玩家 13.9 米的行人仍在求解范围内。
	var walker = packets[0]
	walker.origin=[17.8,0.,0.]
	walker.velocity=[0.,0.,0.]
	msg.solids=[]
	msg.player[0]=1.
	world.sync(msg,1,1./60)
	msg.player[0]=3.9
	msg.dolls=[walker]
	world.sync(msg,1,1./60)
	for i in 90:
		await physics_frame
		var hip: RigidBody3D = world.dolls.islands[int(walker.id)].bodies[0]
		if not hip.position.is_finite() or hip.position.y<0. or hip.position.y>1.5:
			push_error("物理范围边缘的行人失去地面支撑 %s"%hip.position)
			quit(1)
			return
	print("[PASS] 地面中心滞后 2.9 米时，边缘行人仍能落地")
	print("[PASS] 7 套骨架，%d 个独立刚体，%d 个触地，%d 个撞墙，姿态回传和回收"%[bodies.size(),floor_hits.size(),wall_hits.size()])
	quit(0)
