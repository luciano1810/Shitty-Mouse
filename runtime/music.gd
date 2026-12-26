extends AudioStreamPlayer

# The original recording never changes speed or restarts on a screen change.
# All four stems start at sample zero and run even when their faders are down.
const BEAT := 0.6
const BAR := BEAT * 4.0
const TITLE_GAIN := 0.55
const PLAY_GAIN := 0.41
# Share of the full recording in the two phase-aligned arrangements.
# The softer recording keeps the bass and leaves space for action cues.
const TITLE_THEME_SHARE := 0.75
const PLAY_THEME_SHARE := 0.50
const ACTION_THEME_SHARE := 0.42
enum Stem { THEME, SNEAK, SHUFFLE, CHASE }

# Two cascaded low-pass stages. The exact time step keeps a soft start and
# finish even when the target reverses halfway through a transition.
class Fade:
	var value: float
	var lead: float

	func _init(initial: float = 0.0) -> void:
		value = initial
		lead = initial

	func follow(target: float, dt: float, seconds: float) -> float:
		# Reach 95% of a step in the specified duration.
		var k := 4.744 * dt / seconds
		var decay := exp(-k)
		value = target + (value - target + k * (lead - target)) * decay
		lead = target + (lead - target) * decay
		if absf(value - target) < 0.00001 and absf(lead - target) < 0.00001:
			value = target
			lead = target
		return value

var tracks := AudioStreamSynchronized.new()
var entrance := Fade.new()
var focus := Fade.new()
var sneak := Fade.new()
var shuffle := Fade.new()
var chase := Fade.new()
var duck := Fade.new(1.0)
var last_beat := -1
var chase_target := 0.0

func _init() -> void:
	tracks.stream_count = Stem.size()
	tracks.set_sync_stream(Stem.THEME, preload("res://runtime/menu.ogg"))
	tracks.set_sync_stream(Stem.SNEAK, preload("res://runtime/sneak.ogg"))
	tracks.set_sync_stream(Stem.SHUFFLE, preload("res://runtime/shuffle.ogg"))
	tracks.set_sync_stream(Stem.CHASE, preload("res://runtime/chase.ogg"))
	_set_bed(TITLE_THEME_SHARE, 1.0)
	for stem in [Stem.SHUFFLE, Stem.CHASE]:
		tracks.set_sync_stream_volume(stem, -80.0)
	stream = tracks
	volume_linear = 0.0

func _set_stem(index: int, gain: float) -> void:
	var db := linear_to_db(maxf(0.0001, gain))
	if absf(tracks.get_sync_stream_volume(index) - db) > 0.001:
		tracks.set_sync_stream_volume(index, db)

func _set_bed(theme_share: float, headroom: float) -> void:
	# The recordings share a bass line, so keep their weights complementary.
	_set_stem(Stem.THEME, theme_share * headroom)
	_set_stem(Stem.SNEAK, (1.0 - theme_share) * headroom)

func update_mix(dt: float, info: Dictionary, levels: Dictionary, loading: bool = false) -> void:
	# Hold the menu blend through loading. Ease into the street or room only
	# when control returns to the player, including on a slow first frame.
	dt = minf(dt, 0.08)
	var title: bool = loading or info.mode == "title"
	var over: bool = info.mode == "over"
	var mix: Dictionary = {} if title else info.get("music", {})
	if not playing:
		play()

	var fade := entrance.follow(0.0 if over else 1.0, dt, 1.6 if over else 0.65)
	if not over:
		focus.follow(0.0 if title else 1.0, dt, BAR)
		var target := float(mix.get("duck", 1.0))
		var attack := 0.42 if info.mode == "pause" else 0.15
		duck.follow(target, dt, attack if target < duck.value else 0.85)
	_arrange(dt, mix)

	var gain := 0.0 if levels.muted else float(levels.master) * float(levels.music)
	var bed := lerpf(TITLE_GAIN, PLAY_GAIN, focus.value)
	volume_linear = gain * fade * bed * duck.value

func _arrange(dt: float, mix: Dictionary) -> void:
	# The pitched counterline enters on the next recorded beat. Brushes can
	# respond immediately. Graceful releases bridge small gaps between chases.
	var beat := floori(get_playback_position() / BEAT)
	if beat != last_beat:
		last_beat = beat
		chase_target = float(mix.get("chase", 0.0))
	var run := chase.follow(chase_target, dt, BEAT * 1.5 if chase_target > 0.0 else BAR)
	var brush := float(mix.get("drums", 0.0))
	shuffle.follow(brush, dt, BEAT if brush > shuffle.value else BEAT * 2.5)
	var soft := float(mix.get("sneak", 0.0)) * focus.value
	sneak.follow(soft, dt, BEAT * 2.5)

	# Let the brushes and low strings carry the rise in intensity. Follow
	# the existing fades so the lead never jumps forward as a chase starts.
	var play_share := lerpf(PLAY_THEME_SHARE, ACTION_THEME_SHARE, shuffle.value)
	var theme_share := lerpf(TITLE_THEME_SHARE, play_share, focus.value) * (1.0 - sneak.value)
	var headroom := 1.0 - 0.045 * shuffle.value - 0.045 * run
	_set_bed(theme_share, headroom)
	_set_stem(Stem.SHUFFLE, shuffle.value * 0.82)
	_set_stem(Stem.CHASE, run * 0.98)
