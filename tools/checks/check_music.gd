extends SceneTree
# python3 tools/checks/check_music.py [--record output/music-preview] [--full-loop]
const Music = preload("res://runtime/music.gd")
var game
var player: Music
var original: AudioStreamPlayback
var errors := 0
var skips := 0
var marks := {}
var master := AudioEffectRecord.new()
var effects := AudioEffectRecord.new()
var wav_dir := ""

func _initialize() -> void:
	call_deferred("run")

func expect(ok: bool, label: String) -> void:
	if not ok:
		errors += 1
		push_error("[FAIL] " + label)

func hold(seconds: float) -> void:
	var start := Time.get_ticks_msec()
	while Time.get_ticks_msec() - start < seconds * 1000:
		await process_frame

func mark(label: String) -> void:
	var total: int = game.playback.get_skips()
	var pos := player.get_playback_position()
	var theme := db_to_linear(player.tracks.get_sync_stream_volume(Music.Stem.THEME))
	var soft := db_to_linear(player.tracks.get_sync_stream_volume(Music.Stem.SNEAK))
	var share := theme / (theme + soft)
	marks[label] = pos
	print("[Music] ", label, " at %.3f s, gain %.4f, theme %.3f, skips "%[pos,player.volume_linear,share],total-skips,
		" mode ",game.snapshot.mode," mix ",game.snapshot.get("music",{}))
	expect(theme + soft >= .909 and theme + soft <= 1.001, "bass retained during " + label)
	match label:
		"title", "return": expect(absf(share - .75) < .025, "menu blend during " + label)
		"movement": expect(share <= .52, "lead recedes in play")
		"chase": expect(share > .38 and share < .46, "chase keeps the lead behind the rhythm")
		"hide": expect(share < .02, "soft arrangement while hidden")
	expect(total == skips, "audio starvation during " + label)
	expect(player.playing and player.get_stream_playback() == original, "continuous playback during " + label)
	expect(player.pitch_scale == 1.0, "steady pitch during " + label)
	expect(game.tv_player.volume_linear <= .21, "broadcast level during " + label)
	skips = total

func record(enabled: bool) -> void:
	for bus in [0,AudioServer.get_bus_index("TideMix")]:
		var recorder := master if bus == 0 else effects
		if enabled:
			AudioServer.add_bus_effect(bus,recorder)
		recorder.set_recording_active(enabled)
		if not enabled:
			var clip := recorder.get_recording()
			expect(clip != null and clip.get_length() > 10, "recorded audio")
			if clip and wav_dir:
				var file := "full.wav" if bus == 0 else "fx.wav"
				expect(clip.save_to_wav(wav_dir.path_join(file)) == OK, "save " + file)
			AudioServer.remove_bus_effect(bus,AudioServer.get_bus_effect_count(bus)-1)
	if not enabled and wav_dir:
		var log := FileAccess.open(wav_dir.path_join("marks.json"),FileAccess.WRITE)
		log.store_string(JSON.stringify(marks,"  "))

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.has("--record"):
		wav_dir = args[args.find("--record")+1]
	game = load("res://main.tscn").instantiate()
	root.add_child(game)
	while game.loading and not game.halted:
		await process_frame
	if game.halted:
		quit(1)
		return
	player = game.music_player
	for i in range(4):
		var track := player.tracks.get_sync_stream(i) as AudioStreamOggVorbis
		expect(track.loop and track.loop_offset == 0, "loop from zero")
		expect(absf(track.get_length() - (19.2 if i == Music.Stem.SHUFFLE else 76.8)) < .001, "loop duration")
	print("[Music] buffer ",game.audio_capacity," frames at ",game.EFFECT_RATE," Hz")
	# Ignore initial priming only, then count actual native underruns, even
	# during preparation, a blocked frame, pause and title-screen idling.
	await hold(.4)
	skips = game.playback.get_skips()
	while game.preparing and not game.halted:
		await process_frame
	if game.halted:
		quit(1)
		return
	if game.splash:
		game.splash._finish()
	print("[Music] ready at frame ",Engine.get_process_frames())
	record(true)
	await hold(2.45)
	original = player.get_stream_playback()
	mark("title")
	expect(absf(player.volume_linear-.2475) < .001, "default menu level")
	game.enqueue(["start","home"])
	expect(game.launch_player.playing, "immediate launch cue")
	while game.launch_active() and not game.halted:
		if game.launch_blocking():
			expect(player.volume_linear > .246, "menu level during loading")
		await process_frame
	mark("playing")
	expect(game.snapshot.mode=="play" and player.volume_linear>.219,"gentle start")
	await hold(1.2)
	mark("idle")
	game.enqueue(["key","KeyW",true])
	await hold(2.1)
	game.enqueue(["key","KeyW",false])
	mark("movement")
	expect(absf(player.volume_linear-.1845)<.002,"in-game level after one bar")
	game.enqueue(["sound_check","pickup"])
	await hold(.65)
	game.enqueue(["sound_check","combo",3])
	await hold(.52)
	game.enqueue(["sound_check","combo",5])
	await hold(.78)
	mark("combo")
	expect(player.shuffle.value>.55, "brushes on combo")
	game.enqueue(["sound_check","chase"])
	await hold(3.6)
	mark("chase")
	expect(player.chase.value>.93 and player.sneak.value<.05,"chase counterline")
	game.enqueue(["sound_check","impact"])
	game.enqueue(["weather","storm"])
	await hold(1.3)
	mark("storm")
	OS.delay_msec(160)
	await hold(.7)
	mark("160ms_stall")
	game.enqueue(["sound_check","caught"])
	await hold(2.1)
	mark("caught")
	game.enqueue(["sound_check","hide"])
	await hold(4.2)
	mark("hide")
	expect(player.chase.value<.02 and player.sneak.value>.96,"hide releases the chase")
	game.enqueue(["weather","clear"])
	game.enqueue(["sound_check","safe"])
	await hold(2.45)
	mark("safe")
	game.enqueue(["pause",true])
	await hold(.9)
	mark("pause")
	expect(player.volume_linear>.061 and player.volume_linear<.071,"pause attenuation")
	game.enqueue(["pause",false])
	await hold(1.3)
	mark("resume")
	game.enqueue(["to_title"])
	# Resetting the world can take appreciable wall time before the
	# title is even visible. Measure the fade from that actual transition.
	while game.snapshot.mode != "title" and not game.halted:
		await process_frame
	await hold(3.4)
	mark("return")
	expect(game.snapshot.mode=="title" and absf(player.volume_linear-.2475)<.001,"return to menu")
	record(false)

	game.enqueue(["volume","muted",true])
	await hold(.3)
	mark("mute")
	expect(player.volume_linear<.0001,"mute without rewind")
	game.enqueue(["volume","muted",false])
	game.enqueue(["volume","music",.35])
	await hold(.32)
	expect(absf(player.volume_linear-.17325)<.001,"music slider")
	game.enqueue(["start","home"])
	while game.launch_active() and not game.halted:
		await process_frame
	game.enqueue(["sound_check","over"])
	await hold(2.6)
	mark("settlement")
	expect(player.volume_linear<.001,"settlement fades out")
	game.enqueue(["again",false])
	await hold(2.8)
	mark("retry")
	expect(game.snapshot.mode=="play" and player.volume_linear>.08,"retry fades back in")
	game.enqueue(["to_title"])
	await hold(1.5)
	if args.has("--full-loop"):
		var until := Time.get_ticks_msec()+88000
		var previous := player.get_playback_position()
		while Time.get_ticks_msec()<until:
			await process_frame
			var current := player.get_playback_position()
			if previous>76.5 and current<.3:
				break
			previous = current
		expect(Time.get_ticks_msec()<until,"natural 32-bar loop")
		await hold(.5)
		mark("loop")
	original = null
	game.queue_free()
	await hold(.45)
	print("[Music] ", "FAIL" if errors else "PASS", " (",errors," errors)")
	quit(1 if errors else 0)
