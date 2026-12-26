extends RefCounted
# Executed inside the isolated gameplay checks with the regular Metal renderer.
var game
var start_ms
var sampled_ms
var frames=0
var lap=0
var records

func measure(label):
	var now=Time.get_ticks_msec()
	var data=game.runtime.metrics()
	data.merge({
		"pid":OS.get_process_id(),"ms":now-start_ms,"unix":Time.get_unix_time_from_system(),"frame":frames,"lap":lap,"phase":label,
		"static":OS.get_static_memory_usage(),"objects":Performance.get_monitor(Performance.OBJECT_COUNT),
		"resources":Performance.get_monitor(Performance.OBJECT_RESOURCE_COUNT),
		"orphans":Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT),
		"video":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED),
		"texture":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED),
		"buffer":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_BUFFER_MEM_USED),
		"draws":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),
		"check":game.info.check
	})
	records.store_line(JSON.stringify(data))
	records.flush()
	sampled_ms=now
	if label!="sample":
		print("[SOAK] ",label," lap=",lap," frames=",frames," elapsed=",int(data.ms/1000.)," s video=",snappedf(data.video/1048576.,.1)," MiB meshes=",data.meshes," textures=",data.textures)

func play(events,count):
	for i in count:
		if game.halted or game.failures:
			return
		game.tick(events if i==0 else [])
		frames+=1
		await RenderingServer.frame_post_draw
		if Time.get_ticks_msec()-sampled_ms>=5000:
			measure("sample")
		if game.info.mode!="play":
			game.expect(false,"unexpected end in lap %d frame %d"%[lap,frames])
			return

func run(host,seconds):
	game=host
	game.frame_time=1./30.
	records=FileAccess.open(game.capture.path_join("godot.jsonl"),FileAccess.WRITE)
	start_ms=Time.get_ticks_msec()
	sampled_ms=start_ms
	await play([["start","home"]],60)
	measure("start")
	while not game.failures and (lap<6 or Time.get_ticks_msec()-start_ms<seconds*1000):
		lap+=1
		for area in 8:
			await play([["inspect","area",area],["key","KeyW",true]],16)
			await play([["key","KeyW",false]],40)
			await play([["inspect","fire"]],64)
			for j in 3:
				await play([["inspect","room",3*area+j]],20)
				await play([["inspect","exit"]],10)
			if game.failures:
				break
		if game.failures:
			break
		await play([["inspect","home"]],100)
		game.expect(game.info.check.visits==24*lap,"room entry count")
		measure("home")
		if lap%4==0:
			await restart()
	if not game.failures and lap%4!=0:
		await restart()
	if not game.failures:
		await play([],360)
		measure("end")
	records.close()
	await game.finish_checks(0)

func restart():
	game.tick([["inspect","settle"]])
	await RenderingServer.frame_post_draw
	game.expect(game.info.mode=="over","round settlement")
	await play([["again",false]],100)
	game.expect(game.info.check.fireCount==0 and game.info.hud.loss==0,"clean restart")
	measure("restart")
