extends RigidBody3D
## Actual collisions are reported only once per contact onset. A stationary
## stack should not make sounds or add claims while gravity is holding it up.
var token = 0
var kind = ""
var owner_world
var recent: Dictionary = {}
var prior_velocity = Vector3.ZERO
var next_sync = 0
var previous = Transform3D.IDENTITY
var last_sleeping = false
var local_life = 0.0

func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
	local_life += state.step
	var frame = Engine.get_physics_frames()
	var n = state.get_contact_count()
	for i in n:
		var other = state.get_contact_collider_object(i)
		if other == null or other == owner_world.player:
			continue
		var key = int(other.get_meta("tide_id",0))
		if other == owner_world.structure:
			key = owner_world.asset_at(state.get_contact_collider_shape(i),state.get_contact_collider_position(i))
		if recent.get(key,-100) > frame-11:
			continue
		var rel = prior_velocity-state.get_contact_collider_velocity_at_position(i)
		var projected = absf(rel.dot(state.get_contact_local_normal(i)))
		var speed = maxf(projected,state.get_contact_impulse(i).length()/maxf(mass,.035))
		# Spawned stacks need a settling interval. Already flying debris can
		# hit a nearby wall on its first step and should still register.
		if speed < 1.15 or (local_life < .078 and prior_velocity.length_squared() < 4.):
			continue
		var p = state.get_contact_collider_position(i)
		recent[key] = frame
		owner_world.impact(token,key,minf(speed,16.),p)
	prior_velocity = state.linear_velocity

