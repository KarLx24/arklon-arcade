extends Node2D
## Harvest Hollow, slice 1: farm basics.
## Plow, plant, grow on real timers, harvest, withering, coins, XP, levels, seed market, saving,
## and the day/night clock (our twist). Plot, crop, scenery and icon art made on OpenArt (see art/).

const GRID := 12
const TW := 64.0
const TH := 32.0
const SAVE_KEY := "harvest_hollow"

enum Tool { HAND, PLOW, PLANT }

var coins: int = 500
var acorns: int = 3
var xp: int = 0
var plots: Dictionary = {}      # "x,y" -> {"s": "plowed" | "planted", "crop": id, "t": unix}
var harvests: Dictionary = {}   # crop id -> times harvested (for mastery)
var tool: int = Tool.HAND
var seed: String = "radish"

var hover := Vector2i(-1, -1)
var dragging := false
var last_tile := Vector2i(-1, -1)
var tz_bias := 0
var clock := 0.0
var force_night := -1           # -1 = follow the real clock
var demo := false               # ?demo: show every crop at every stage, never saved

# the farmer (walks to each job, works, moves on)
var jobs: Array = []             # queued {g, kind, cost, crop}
var pending := {}                # "x,y" -> kind, so a tile can't be queued twice
var reserved := 0                # coins promised to queued jobs
var hero_pos := Vector2(5.5, 7.6)  # in grid units (tile centre = x+0.5, y+0.5)
var hero_state := "wave"         # idle | walk | work | wave
var hero_t := 0.0                # time in the current state
var hero_back := false           # facing away from the camera
var hero_flip := false
var hero_pose := "hoe"
const HERO_SPEED := 4.2          # tiles per second
const HERO_WORK := 0.42          # seconds per job

var farm: Node2D
var fx: Node2D
var night_mod: CanvasModulate
var ui: CanvasLayer
var lbl_coins: Label
var lbl_acorns: Label
var lbl_level: Label
var lbl_xp: Label
var xp_bar: ProgressBar
var lbl_info: Label
var toast: Label
var tool_btns := {}
var market: Control

const C_INK := Color("#2b1d0e")
const C_PANEL := Color("#fff7e6")
const C_EDGE := Color("#c98a3c")


# ---------------------------------------------------------------- setup

func _ready() -> void:
	tz_bias = int(Time.get_time_zone_from_system().get("bias", 0))
	if OS.has_feature("web"):
		var q = JavaScriptBridge.eval("location.search + location.hash")
		if q is String and q.find("night") != -1:
			force_night = 1
		if q is String and q.find("demo") != -1:
			demo = true
	_load()
	if demo:
		_demo_farm()
	_load_art()
	texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	night_mod = CanvasModulate.new()
	add_child(night_mod)
	farm = Node2D.new()
	add_child(farm)
	farm.draw.connect(_draw_farm)
	fx = Node2D.new()
	farm.add_child(fx)
	_build_ui()
	get_viewport().size_changed.connect(_layout)
	_layout()
	_refresh_ui()
	if plots.size() <= 8 and xp == 0:
		_toast("Harvest the ripe radishes, then plow and plant!")


func _new_farm() -> void:
	coins = 500
	acorns = 3
	xp = 0
	harvests = {}
	plots = {}
	var t := _now()
	for k in [Vector2i(5, 5), Vector2i(6, 5), Vector2i(5, 6), Vector2i(6, 6)]:
		plots[_key(k)] = {"s": "planted", "crop": "radish", "t": t - 200.0}
	for k in [Vector2i(7, 5), Vector2i(7, 6), Vector2i(5, 7), Vector2i(6, 7)]:
		plots[_key(k)] = {"s": "plowed"}


func _demo_farm() -> void:
	plots = {}
	var t := _now()
	var i := 0
	for c in HollowCrops.LIST:
		for st in 4:
			var g := Vector2i(1 + st * 2 + (i % 2), 1 + i % 12)
			var grow := float(c.grow)
			var ages := [grow * 0.05, grow * 0.3, grow * 0.8, grow + 10.0]
			plots[_key(g)] = {"s": "planted", "crop": c.id, "t": t - ages[st]}
		i += 1
	for g in [Vector2i(10, 2), Vector2i(10, 3), Vector2i(10, 4)]:
		plots[_key(g)] = {"s": "plowed"}
	for g in [Vector2i(10, 6), Vector2i(10, 7)]:
		plots[_key(g)] = {"s": "planted", "crop": "radish", "t": t - 99999.0}
	xp = 4000


func _load() -> void:
	var d: Dictionary = SaveSystem.load_data(SAVE_KEY)
	if d.is_empty():
		_new_farm()
		_save()
		return
	coins = int(d.get("coins", 500))
	acorns = int(d.get("acorns", 3))
	xp = int(d.get("xp", 0))
	plots = d.get("plots", {})
	harvests = d.get("harvests", {})
	seed = String(d.get("seed", "radish"))


func _save() -> void:
	if demo:
		return
	SaveSystem.save_data(SAVE_KEY, {"coins": coins, "acorns": acorns, "xp": xp, "plots": plots, "harvests": harvests, "seed": seed})


func _layout() -> void:
	var vs := get_viewport_rect().size
	var s: float = min((vs.x - 60.0) / 1000.0, (vs.y - 190.0) / 440.0)
	s = clamp(s, 0.35, 1.6)
	farm.scale = Vector2(s, s)
	farm.position = Vector2(vs.x * 0.5, 96.0 + 24.0 * s)
	queue_redraw()


# ---------------------------------------------------------------- time and plot state

func _now() -> float:
	return Time.get_unix_time_from_system()


func _key(v: Vector2i) -> String:
	return "%d,%d" % [v.x, v.y]


func _local_hour(unix: float) -> int:
	return int(Time.get_datetime_dict_from_unix_time(int(unix) + tz_bias * 60).hour)


func _night_now() -> bool:
	if force_night != -1:
		return force_night == 1
	return HollowCrops.is_night(_local_hour(_now()))


## When a planted crop is ready. Night crops (Moonberry) must grow through some night hours,
## otherwise they wait for the next night.
func _ripe_at(p: Dictionary) -> float:
	var c: Dictionary = HollowCrops.get_crop(p.crop)
	var start: float = float(p.t)
	var base: float = start + float(c.grow)
	if not c.get("night", false):
		return base
	var u := start
	while u < base:
		if HollowCrops.is_night(_local_hour(u)):
			return base
		u += 1800.0
	u = base
	for i in 48:
		if HollowCrops.is_night(_local_hour(u)):
			return u
		u += 1800.0
	return base


func _state(p: Dictionary) -> String:
	if p.is_empty():
		return "grass"
	if p.s == "plowed":
		return "plowed"
	var c: Dictionary = HollowCrops.get_crop(p.crop)
	var ra := _ripe_at(p)
	var n := _now()
	if n < ra:
		return "growing"
	if n < ra + HollowCrops.fresh_window(float(c.grow)):
		return "ripe"
	return "withered"


func _progress(p: Dictionary) -> float:
	var start: float = float(p.t)
	var ra := _ripe_at(p)
	return clamp((_now() - start) / max(1.0, ra - start), 0.0, 1.0)


func _level() -> int:
	return HollowCrops.level_for_xp(xp)


# ---------------------------------------------------------------- actions

# Like the original, a click doesn't change the tile straight away: it adds a job
# to the farmer's queue. The farmer walks over, does the work, then the tile changes.
func _act(g: Vector2i) -> void:
	if g.x < 0 or g.y < 0 or g.x >= GRID or g.y >= GRID:
		return
	var k := _key(g)
	if pending.has(k):
		return
	var p: Dictionary = plots.get(k, {})
	var st := _state(p)
	match st:
		"grass":
			if tool == Tool.PLOW or tool == Tool.PLANT:
				if coins - reserved < HollowCrops.PLOW_COST:
					_toast("Not enough coins to plow")
					return
				_enqueue(g, "plow", HollowCrops.PLOW_COST)
			else:
				_toast("Pick the Plow to turn grass into a plot")
		"plowed":
			if tool == Tool.PLOW:
				return
			var c: Dictionary = HollowCrops.get_crop(seed)
			if c.is_empty():
				return
			if _level() < int(c.lvl):
				_toast("%s unlocks at level %d" % [c.name, c.lvl])
				return
			if coins - reserved < int(c.seed):
				_toast("Not enough coins for %s seeds" % c.name)
				return
			_enqueue(g, "plant", int(c.seed), seed)
		"ripe":
			_enqueue(g, "harvest", 0)
		"withered":
			_enqueue(g, "clear", 0)
		"growing":
			pass


func _enqueue(g: Vector2i, kind: String, cost: int, crop: String = "") -> void:
	reserved += cost
	pending[_key(g)] = kind
	jobs.append({"g": g, "kind": kind, "cost": cost, "crop": crop})
	_refresh_ui()


func _do_job(j: Dictionary) -> void:
	var g: Vector2i = j.g
	reserved -= int(j.cost)
	pending.erase(_key(g))
	var st := _state(plots.get(_key(g), {}))
	match j.kind:
		"plow":
			if st == "grass":
				_plow(g)
		"plant":
			if st == "plowed":
				var keep := seed
				seed = j.crop
				_plant(g)
				seed = keep
		"harvest":
			if st == "ripe":
				_harvest(g)
		"clear":
			if st == "withered":
				plots[_key(g)] = {"s": "plowed"}
				_float(g, "Cleared", Color("#e9d7b5"))
				_save()


func _plow(g: Vector2i) -> void:
	if coins < HollowCrops.PLOW_COST:
		_toast("Not enough coins to plow")
		return
	coins -= HollowCrops.PLOW_COST
	plots[_key(g)] = {"s": "plowed"}
	_float(g, "-%d" % HollowCrops.PLOW_COST, Color("#ffd8a0"))
	_gain_xp(HollowCrops.PLOW_XP)
	_save()
	_refresh_ui()


func _plant(g: Vector2i) -> void:
	var c: Dictionary = HollowCrops.get_crop(seed)
	if c.is_empty():
		return
	if _level() < int(c.lvl):
		_toast("%s unlocks at level %d" % [c.name, c.lvl])
		return
	if coins < int(c.seed):
		_toast("Not enough coins for %s seeds" % c.name)
		return
	coins -= int(c.seed)
	plots[_key(g)] = {"s": "planted", "crop": seed, "t": _now()}
	_float(g, "-%d" % int(c.seed), Color("#ffd8a0"))
	_save()
	_refresh_ui()


func _harvest(g: Vector2i) -> void:
	var k := _key(g)
	var p: Dictionary = plots[k]
	var c: Dictionary = HollowCrops.get_crop(p.crop)
	coins += int(c.sell)
	harvests[p.crop] = int(harvests.get(p.crop, 0)) + 1
	plots.erase(k)   # like the original, harvested land goes back to grass and needs plowing again
	_float(g, "+%d" % int(c.sell), Color("#ffe066"))
	_float(g, "+%d XP" % int(c.xp), Color("#8fe3ff"), 0.25)
	_gain_xp(int(c.xp))
	_save()
	_refresh_ui()


func _gain_xp(amount: int) -> void:
	var before := _level()
	xp += amount
	var after := _level()
	if after > before:
		acorns += after - before
		var unlocked: Array = []
		for c in HollowCrops.LIST:
			if int(c.lvl) > before and int(c.lvl) <= after:
				unlocked.append(c.name)
		var msg := "Level %d! +1 Acorn" % after
		if unlocked.size() > 0:
			msg += "  ·  New seeds: " + ", ".join(unlocked)
		_toast(msg, 4.0)


# ---------------------------------------------------------------- input

func _tile_at(screen: Vector2) -> Vector2i:
	var l := farm.to_local(screen)
	var a := l.x / (TW * 0.5)
	var b := l.y / (TH * 0.5)
	return Vector2i(int(floor((a + b) * 0.5)), int(floor((b - a) * 0.5)))


func _unhandled_input(e: InputEvent) -> void:
	if market.visible:
		return
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			dragging = true
			last_tile = _tile_at(e.position)
			_act(last_tile)
		else:
			dragging = false
	elif e is InputEventMouseMotion:
		var t := _tile_at(e.position)
		hover = t
		if dragging and t != last_tile:
			last_tile = t
			_act(t)



# ---------------------------------------------------------------- the farmer

func _stand_spot(g: Vector2i) -> Vector2:
	# just off the plot's lower-left edge, so the farmer stands beside it, facing it
	return Vector2(g.x + 0.5, g.y + 1.08)


func _update_hero(delta: float) -> void:
	hero_t += delta
	if hero_state == "work":
		if hero_t >= HERO_WORK / _hurry():
			_do_job(jobs.pop_front())
			_set_hero("idle")
		return
	if jobs.is_empty():
		if hero_state == "walk":
			_set_hero("idle")
		elif hero_state == "wave" and hero_t > 1.6:
			_set_hero("idle")
		return
	var j: Dictionary = jobs[0]
	var target := _stand_spot(j.g)
	var to := target - hero_pos
	var step := HERO_SPEED * _hurry() * delta
	if to.length() <= step:
		hero_pos = target
		hero_pose = {"plow": "hoe", "clear": "hoe", "plant": "seeds", "harvest": "basket"}[j.kind]
		hero_back = false
		hero_flip = false
		_set_hero("work")
		return
	hero_pos += to.normalized() * step
	if hero_state != "walk":
		_set_hero("walk")
	var screen := _iso(to.x, to.y)
	hero_back = screen.y < -0.01
	# front frames walk down-right and back frames walk up-left; mirror for the other two
	hero_flip = (screen.x < 0.0) if not hero_back else (screen.x > 0.0)


func _hurry() -> float:
	# a long queue makes the farmer hustle so big drags don't drag on
	return 1.0 + minf(2.0, float(jobs.size()) / 8.0)


func _set_hero(st: String) -> void:
	hero_state = st
	hero_t = 0.0


func _hero_frame() -> String:
	match hero_state:
		"walk":
			var f := int(hero_t * 9.0 * _hurry()) % 4
			return ("walk_back_%d" if hero_back else "walk_front_%d") % f
		"work":
			return "act_" + hero_pose
		"wave":
			return "act_wave"
	return "walk_front_1"


func _draw_hero() -> void:
	var name := "hero_" + _hero_frame()
	var foot := _iso(hero_pos.x, hero_pos.y)
	if not tex.has(name):
		# placeholder until the art is in
		farm.draw_circle(foot + Vector2(0, -22), 10, Color("#e8b48a"))
		return
	var t: Texture2D = tex[name]
	var h := HERO_H
	var w := h * t.get_width() / t.get_height()
	var bob := 0.0
	var squash := 1.0
	if hero_state == "idle":
		squash = 1.0 + 0.018 * sin(clock * 2.6)
	elif hero_state == "work":
		var k := hero_t / (HERO_WORK / _hurry())
		squash = 1.0 - 0.06 * sin(k * PI)
	var size := Vector2(w, h * squash)
	var origin := foot - Vector2(w * HERO_FOOT.x, size.y * HERO_FOOT.y + bob)
	if hero_flip:
		farm.draw_set_transform(Vector2(foot.x * 2.0, 0), 0.0, Vector2(-1, 1))
	farm.draw_texture_rect(t, Rect2(origin, size), false)
	farm.draw_set_transform(Vector2.ZERO)


func _draw_pending(g: Vector2i, kind: String) -> void:
	var c := _iso(g.x, g.y) + Vector2(0, TH * 0.5)
	var pts := _diamond(_iso(g.x, g.y), 0.86)
	pts.append(pts[0])
	var a := 0.55 + 0.35 * sin(clock * 5.0)
	farm.draw_polyline(pts, Color(1.0, 0.9, 0.45, a), 2.0)
	var ic: String = {"plow": "shovel", "clear": "shovel", "plant": "seeds", "harvest": "coin"}[kind]
	if tex.has(ic):
		var t: Texture2D = tex[ic]
		farm.draw_texture_rect(t, Rect2(c + Vector2(-9, -34), Vector2(18, 18)), false, Color(1, 1, 1, 0.9))

# ---------------------------------------------------------------- per frame

func _process(delta: float) -> void:
	clock += delta
	_update_hero(delta)
	farm.queue_redraw()
	night_mod.color = _sky_tint()
	_update_info()


func _sky_tint() -> Color:
	var day := Color(1, 1, 1)
	var night := Color(0.52, 0.58, 0.88)
	if force_night == 1:
		return night
	var d := Time.get_datetime_dict_from_system()
	var h := float(d.hour) + float(d.minute) / 60.0
	if h >= 7.0 and h < 19.0:
		return day
	if h >= 19.0 and h < 21.0:
		return day.lerp(night, (h - 19.0) / 2.0)
	if h >= 6.0 and h < 7.0:
		return night.lerp(day, h - 6.0)
	return night


func _draw() -> void:
	var vs := get_viewport_rect().size
	if tex.has("grass"):
		draw_texture_rect(tex.grass, Rect2(Vector2.ZERO, vs), true, Color(0.82, 0.88, 0.78))
	else:
		draw_rect(Rect2(Vector2.ZERO, vs), Color("#5aa640"))


# ---------------------------------------------------------------- art

const ART := "res://games/harvest_hollow/art/"
const SPR_CANVAS := Vector2(220, 300)   # every plot sprite shares this canvas (see tools/slice.py)
const SPR_ANCHOR := Vector2(110, 230)   # diamond centre inside the canvas
const SPR_SLAB := 160.0                 # plot width inside the canvas
var tex := {}


func _load_art() -> void:
	for c in HollowCrops.LIST:
		for i in 4:
			_tex("%s_%d" % [c.id, i])
		_tex("%s_icon" % c.id)
	for n in ["plowed_0", "plowed_1", "withered_0", "withered_1", "grass", "barn", "tree_apple", "tree_pine",
			"tree_oak", "bush", "hay", "sign", "coin", "acorn", "star", "can", "shovel", "seeds"]:
		_tex(n)
	_load_hero()


const HERO_H := 90.0               # farmer height in game units (a tile is 64 wide)
var HERO_FOOT := Vector2(0.5, 0.97)  # where the feet sit inside a frame (from hero.json)


func _load_hero() -> void:
	for n in ["walk_front_0", "walk_front_1", "walk_front_2", "walk_front_3", "walk_back_0", "walk_back_1",
			"walk_back_2", "walk_back_3", "act_hoe", "act_seeds", "act_basket", "act_wave"]:
		_tex("hero_" + n)


func _tex(n: String) -> void:
	var path := ART + n + ".png"
	if ResourceLoader.exists(path):
		tex[n] = load(path)


func _plot_sprite(center: Vector2, name: String, mod: Color = Color.WHITE, grow: float = 1.0) -> void:
	if not tex.has(name):
		return
	var k := TW / SPR_SLAB
	var size := SPR_CANVAS * k * Vector2(1.0, grow)
	var origin := center - Vector2(SPR_ANCHOR.x * k, SPR_ANCHOR.y * k * grow)
	farm.draw_texture_rect(tex[name], Rect2(origin, size), false, mod)


func _prop(name: String, foot: Vector2, height: float, mod: Color = Color.WHITE) -> void:
	# draws a scenery sprite standing with its bottom-centre on `foot`
	if not tex.has(name):
		return
	var t: Texture2D = tex[name]
	var w := height * t.get_width() / t.get_height()
	farm.draw_texture_rect(t, Rect2(foot - Vector2(w * 0.5, height * 0.92), Vector2(w, height)), false, mod)


# ---------------------------------------------------------------- drawing the farm

func _iso(x: float, y: float) -> Vector2:
	return Vector2((x - y) * TW * 0.5, (x + y) * TH * 0.5)


func _diamond(top: Vector2, shrink: float = 1.0) -> PackedVector2Array:
	var c := top + Vector2(0, TH * 0.5)
	var w := TW * 0.5 * shrink
	var h := TH * 0.5 * shrink
	return PackedVector2Array([c + Vector2(0, -h), c + Vector2(w, 0), c + Vector2(0, h), c + Vector2(-w, 0)])


func _grass_uv(p: PackedVector2Array) -> PackedVector2Array:
	var uv := PackedVector2Array()
	for v in p:
		uv.append(Vector2(v.x / 220.0, v.y / 110.0))
	return uv


func _draw_farm() -> void:
	# land slab under the grid
	var edge := PackedVector2Array([_iso(0, 0), _iso(GRID, 0), _iso(GRID, GRID), _iso(0, GRID)])
	var slab := PackedVector2Array([_iso(GRID, 0), _iso(GRID, GRID), _iso(0, GRID), _iso(0, GRID) + Vector2(0, 18), _iso(GRID, GRID) + Vector2(0, 18), _iso(GRID, 0) + Vector2(0, 18)])
	farm.draw_colored_polygon(slab, Color("#6b4423"))
	if tex.has("grass"):
		farm.draw_colored_polygon(edge, Color.WHITE, _grass_uv(edge), tex.grass)
	else:
		farm.draw_colored_polygon(edge, Color("#7cc457"))
	# faint checker so the grid still reads
	for gx in GRID:
		for gy in GRID:
			if (gx + gy) % 2 == 0:
				farm.draw_colored_polygon(_diamond(_iso(gx, gy)), Color(1, 1, 1, 0.045))
	_draw_scenery_back()
	var hero_depth := hero_pos.x + hero_pos.y
	var hero_drawn := false
	for d in range(0, GRID * 2 - 1):
		if not hero_drawn and float(d) + 1.0 > hero_depth:
			_draw_hero()
			hero_drawn = true
		for gx in range(0, GRID):
			var gy := d - gx
			if gy < 0 or gy >= GRID:
				continue
			_draw_tile(Vector2i(gx, gy))
	if not hero_drawn:
		_draw_hero()
	for k in pending:
		var parts: PackedStringArray = k.split(",")
		_draw_pending(Vector2i(int(parts[0]), int(parts[1])), pending[k])
	_draw_scenery_front()
	if hover.x >= 0 and hover.y >= 0 and hover.x < GRID and hover.y < GRID:
		var pts := _diamond(_iso(hover.x, hover.y))
		pts.append(pts[0])
		farm.draw_polyline(pts, Color(1, 1, 1, 0.9), 2.0)
	if _night_now():
		_draw_fireflies()


func _draw_tile(g: Vector2i) -> void:
	var top := _iso(g.x, g.y)
	var c := top + Vector2(0, TH * 0.5)
	var p: Dictionary = plots.get(_key(g), {})
	var st := _state(p)
	var alt := (g.x * 7 + g.y * 3) % 2
	match st:
		"grass":
			return
		"plowed":
			_plot_sprite(c, "plowed_%d" % alt)
		"withered":
			_plot_sprite(c, "withered_%d" % alt)
		"growing", "ripe":
			var crop: Dictionary = HollowCrops.get_crop(p.crop)
			var stage := 3
			var grow := 1.0
			if st == "growing":
				var pr := _progress(p)
				stage = 0 if pr < 0.12 else (1 if pr < 0.5 else 2)
				# gentle stretch while growing so plants never look frozen
				grow = 1.0 + 0.04 * sin(clock * 1.6 + float(g.x + g.y))
			else:
				grow = 1.0 + 0.025 * sin(clock * 3.0 + float(g.x * 2 + g.y))
			if st == "ripe" and crop.get("night", false) and _night_now():
				farm.draw_circle(c + Vector2(0, -8), 26.0, Color(0.75, 0.7, 1.0, 0.18))
			_plot_sprite(c, "%s_%d" % [crop.id, stage], Color.WHITE, grow)
			if st == "ripe":
				var tw := 0.5 + 0.5 * sin(clock * 4.0 + c.x)
				var sp := c + Vector2(14, -30)
				farm.draw_line(sp + Vector2(-5, 0), sp + Vector2(5, 0), Color(1, 1, 0.8, tw), 1.6)
				farm.draw_line(sp + Vector2(0, -5), sp + Vector2(0, 5), Color(1, 1, 0.8, tw), 1.6)


func _draw_scenery_back() -> void:
	# fence along the two far edges
	for i in range(0, GRID + 1):
		for pair in [[_iso(i, 0), _iso(i + 1, 0)], [_iso(0, i), _iso(0, i + 1)]]:
			var a: Vector2 = pair[0]
			if i < GRID:
				var b: Vector2 = pair[1]
				farm.draw_line(a + Vector2(0, -10), b + Vector2(0, -10), Color("#e8d2a8"), 2.0)
				farm.draw_line(a + Vector2(0, -4), b + Vector2(0, -4), Color("#e8d2a8"), 2.0)
			farm.draw_line(a, a + Vector2(0, -14), Color("#d9b98d"), 3.0)
	# trees behind the far fence
	_prop("tree_pine", _iso(-1.2, -1.2), 92)
	_prop("tree_oak", _iso(4.0, -1.6), 96)
	_prop("tree_apple", _iso(8.5, -1.4), 84)
	_prop("tree_pine", _iso(11.5, -1.3), 86)
	# barn beside the farm
	if tex.has("barn"):
		_prop("barn", _iso(-1.7, 4.2), 150)
	_prop("hay", _iso(-1.4, 7.6), 34)
	_prop("hay", _iso(-1.0, 8.4), 30)


func _draw_scenery_front() -> void:
	_prop("tree_apple", _iso(GRID + 1.3, 2.0), 86)
	_prop("tree_oak", _iso(GRID + 1.6, 6.8), 96)
	_prop("bush", _iso(GRID + 1.1, 10.0), 34)
	_prop("tree_pine", _iso(3.0, GRID + 1.5), 90)
	_prop("sign", _iso(6.0, GRID + 0.9), 36)
	_prop("bush", _iso(8.5, GRID + 1.0), 32)


func _draw_fireflies() -> void:
	for i in 26:
		var fx_pos := _iso(fmod(i * 3.7, float(GRID)), fmod(i * 5.3, float(GRID))) + Vector2(sin(clock * 0.7 + i) * 18.0, -20.0 + cos(clock * 0.9 + i * 1.3) * 10.0)
		var a: float = 0.35 + 0.65 * maxf(0.0, sin(clock * 2.3 + i * 0.9))
		farm.draw_circle(fx_pos, 5.0, Color(0.85, 1.0, 0.45, a * 0.25))
		farm.draw_circle(fx_pos, 1.8, Color(0.95, 1.0, 0.6, a))


# ---------------------------------------------------------------- floating text

func _float(g: Vector2i, text: String, col: Color, delay: float = 0.0) -> void:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", 18)
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	l.add_theme_constant_override("outline_size", 5)
	l.position = _iso(g.x, g.y) + Vector2(-20, -30)
	l.modulate.a = 0.0
	fx.add_child(l)
	var tw := create_tween()
	tw.tween_interval(delay)
	tw.tween_property(l, "modulate:a", 1.0, 0.1)
	tw.parallel().tween_property(l, "position:y", l.position.y - 40.0, 1.0)
	tw.tween_property(l, "modulate:a", 0.0, 0.3)
	tw.tween_callback(l.queue_free)


# ---------------------------------------------------------------- UI

func _box(bg: Color, border: Color = C_EDGE, radius: int = 14, pad: int = 10) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(3)
	s.set_corner_radius_all(radius)
	s.content_margin_left = pad
	s.content_margin_right = pad
	s.content_margin_top = pad * 0.6
	s.content_margin_bottom = pad * 0.6
	s.shadow_color = Color(0, 0, 0, 0.18)
	s.shadow_size = 4
	s.shadow_offset = Vector2(0, 3)
	return s


func _label(text: String, size: int = 18, col: Color = C_INK) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	return l


func _icon(kind: String) -> Control:
	if tex.has(kind):
		var tr := TextureRect.new()
		tr.texture = tex[kind]
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		tr.custom_minimum_size = Vector2(28, 28)
		return tr
	var c := Control.new()
	c.custom_minimum_size = Vector2(24, 24)
	c.draw.connect(func():
		match kind:
			"coin":
				c.draw_circle(Vector2(12, 12), 10, Color("#a8740a"))
				c.draw_circle(Vector2(12, 12), 8, Color("#ffc93c"))
				c.draw_circle(Vector2(9, 9), 3, Color(1, 1, 1, 0.5))
			"acorn":
				c.draw_circle(Vector2(12, 14), 8, Color("#b8742e"))
				c.draw_rect(Rect2(4, 4, 16, 7), Color("#6b4423"))
				c.draw_line(Vector2(12, 4), Vector2(14, 0), Color("#6b4423"), 2)
			"star":
				var pts := PackedVector2Array()
				for i in 10:
					var r: float = 11.0 if i % 2 == 0 else 5.0
					var a: float = -PI / 2.0 + float(i) * PI / 5.0
					pts.append(Vector2(12, 12) + Vector2(cos(a), sin(a)) * r)
				c.draw_colored_polygon(pts, Color("#ffd23f"))
	)
	return c


func _pill(icon: String) -> Array:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _box(C_PANEL))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 8)
	p.add_child(h)
	h.add_child(_icon(icon))
	var l := _label("0", 20)
	h.add_child(l)
	return [p, l]


func _button(text: String, bg: Color) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 18)
	for st in ["normal", "hover", "pressed", "disabled"]:
		var col := bg
		if st == "hover":
			col = bg.lightened(0.12)
		elif st == "pressed":
			col = bg.darkened(0.15)
		elif st == "disabled":
			col = Color("#cfc6b8")
		b.add_theme_stylebox_override(st, _box(col, col.darkened(0.3), 16, 14))
	for st in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(st, Color.WHITE)
	b.add_theme_color_override("font_disabled_color", Color("#7d7468"))
	b.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.35))
	b.add_theme_constant_override("outline_size", 4)
	return b


func _build_ui() -> void:
	ui = CanvasLayer.new()
	add_child(ui)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(root)

	# top-left: coins and acorns
	var top := HBoxContainer.new()
	top.position = Vector2(16, 14)
	top.add_theme_constant_override("separation", 10)
	root.add_child(top)
	var cp := _pill("coin")
	top.add_child(cp[0])
	lbl_coins = cp[1]
	var ap := _pill("acorn")
	top.add_child(ap[0])
	lbl_acorns = ap[1]

	# top-centre: level and XP bar
	var lv := PanelContainer.new()
	lv.add_theme_stylebox_override("panel", _box(C_PANEL))
	lv.set_anchors_preset(Control.PRESET_CENTER_TOP)
	lv.position = Vector2(-150, 14)
	lv.custom_minimum_size = Vector2(300, 0)
	root.add_child(lv)
	var lvh := HBoxContainer.new()
	lvh.add_theme_constant_override("separation", 10)
	lv.add_child(lvh)
	lvh.add_child(_icon("star"))
	lbl_level = _label("Level 1", 20)
	lvh.add_child(lbl_level)
	var lvv := VBoxContainer.new()
	lvv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lvh.add_child(lvv)
	xp_bar = ProgressBar.new()
	xp_bar.show_percentage = false
	xp_bar.custom_minimum_size = Vector2(0, 14)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("#e8dcc4")
	bg.set_corner_radius_all(7)
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color("#4cc3ff")
	fill.set_corner_radius_all(7)
	xp_bar.add_theme_stylebox_override("background", bg)
	xp_bar.add_theme_stylebox_override("fill", fill)
	lvv.add_child(xp_bar)
	lbl_xp = _label("", 13, Color("#6b5a44"))
	lvv.add_child(lbl_xp)

	# top-right: title and back to the arcade
	var tr := HBoxContainer.new()
	tr.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr.position = Vector2(-260, 14)
	tr.alignment = BoxContainer.ALIGNMENT_END
	tr.custom_minimum_size = Vector2(244, 0)
	root.add_child(tr)
	var back := _button("Arcade", Color("#5b6b7a"))
	back.pressed.connect(_back_to_arcade)
	tr.add_child(back)

	# bottom: tool bar
	var bar := PanelContainer.new()
	bar.add_theme_stylebox_override("panel", _box(Color("#fff7e6ee"), C_EDGE, 20, 12))
	bar.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	bar.position = Vector2(-300, -84)
	bar.custom_minimum_size = Vector2(600, 0)
	root.add_child(bar)
	var bh := HBoxContainer.new()
	bh.alignment = BoxContainer.ALIGNMENT_CENTER
	bh.add_theme_constant_override("separation", 12)
	bar.add_child(bh)
	for t in [[Tool.HAND, "Hand", Color("#4c9be8")], [Tool.PLOW, "Plow", Color("#b5733a")], [Tool.PLANT, "Seeds", Color("#3fae55")]]:
		var b := _button(t[1], t[2])
		b.custom_minimum_size = Vector2(130, 52)
		var ic: String = {Tool.HAND: "can", Tool.PLOW: "shovel", Tool.PLANT: "seeds"}[t[0]]
		if tex.has(ic):
			b.icon = tex[ic]
			b.expand_icon = true
			b.add_theme_constant_override("icon_max_width", 30)
		var tid: int = t[0]
		b.pressed.connect(func(): _pick_tool(tid))
		bh.add_child(b)
		tool_btns[tid] = b
	var mk := _button("Market", Color("#e8853a"))
	mk.custom_minimum_size = Vector2(120, 52)
	if tex.has("coin"):
		mk.icon = tex.coin
		mk.add_theme_constant_override("icon_max_width", 28)
	mk.pressed.connect(_open_market)
	bh.add_child(mk)

	# info line above the tool bar
	lbl_info = _label("", 16, Color.WHITE)
	lbl_info.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.6))
	lbl_info.add_theme_constant_override("outline_size", 5)
	lbl_info.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	lbl_info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_info.position = Vector2(-300, -116)
	lbl_info.custom_minimum_size = Vector2(600, 0)
	root.add_child(lbl_info)

	# toast
	toast = _label("", 20, Color.WHITE)
	toast.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	toast.add_theme_constant_override("outline_size", 6)
	toast.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toast.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast.position = Vector2(-400, 84)
	toast.custom_minimum_size = Vector2(800, 0)
	toast.modulate.a = 0.0
	root.add_child(toast)

	_build_market(root)


# ---------------------------------------------------------------- market (classic layout)

const MK_TABS := ["Seeds", "Trees", "Animals", "Buildings", "Decorations", "Specials"]
const MK_PER_PAGE := 8
const MK_GREEN := Color("#4f9a2a")
const MK_GREEN_DK := Color("#2f6b14")
const MK_SKY := Color("#e9f6d6")
var market_tab := 0
var market_page := 0
var market_tabs: HBoxContainer
var market_body: Control
var market_page_lbl: Label
var market_prev: Button
var market_next: Button
var market_coins: Label


func _build_market(root: Control) -> void:
	market = Control.new()
	market.set_anchors_preset(Control.PRESET_FULL_RECT)
	market.visible = false
	root.add_child(market)
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.38)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	market.add_child(dim)

	var frame := PanelContainer.new()
	var fs := _box(MK_SKY, MK_GREEN_DK, 24, 0)
	fs.set_border_width_all(6)
	fs.shadow_size = 14
	fs.shadow_color = Color(0, 0, 0, 0.35)
	frame.add_theme_stylebox_override("panel", fs)
	frame.set_anchors_preset(Control.PRESET_CENTER)
	frame.custom_minimum_size = Vector2(1010, 600)
	frame.position = Vector2(-505, -312)
	market.add_child(frame)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	frame.add_child(v)

	# title bar
	var bar := PanelContainer.new()
	var bs := StyleBoxFlat.new()
	bs.bg_color = MK_GREEN
	bs.corner_radius_top_left = 18
	bs.corner_radius_top_right = 18
	bs.content_margin_left = 22
	bs.content_margin_right = 12
	bs.content_margin_top = 8
	bs.content_margin_bottom = 8
	bs.border_width_bottom = 4
	bs.border_color = MK_GREEN_DK
	bar.add_theme_stylebox_override("panel", bs)
	v.add_child(bar)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 12)
	bar.add_child(hb)
	var title := _label("Market", 34, Color.WHITE)
	title.add_theme_color_override("font_outline_color", MK_GREEN_DK)
	title.add_theme_constant_override("outline_size", 8)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(title)
	var pill := _pill("coin")
	market_coins = pill[1]
	hb.add_child(pill[0])
	var x := _round_button("X", Color("#d9432f"), 46)
	x.pressed.connect(func(): market.visible = false)
	hb.add_child(x)

	# tabs
	var tab_wrap := MarginContainer.new()
	tab_wrap.add_theme_constant_override("margin_left", 18)
	tab_wrap.add_theme_constant_override("margin_top", 12)
	v.add_child(tab_wrap)
	market_tabs = HBoxContainer.new()
	market_tabs.add_theme_constant_override("separation", 6)
	tab_wrap.add_child(market_tabs)
	for i in MK_TABS.size():
		var t := Button.new()
		t.text = MK_TABS[i]
		t.focus_mode = Control.FOCUS_NONE
		t.custom_minimum_size = Vector2(140, 44)
		t.add_theme_font_size_override("font_size", 19)
		var idx := i
		t.pressed.connect(func():
			market_tab = idx
			market_page = 0
			_fill_market())
		market_tabs.add_child(t)

	# body: arrows either side of the item grid
	var body_panel := PanelContainer.new()
	var bp := _box(Color("#fffdf3"), Color("#b9d99a"), 16, 14)
	bp.shadow_size = 0
	body_panel.add_theme_stylebox_override("panel", bp)
	var bw := MarginContainer.new()
	for side in ["margin_left", "margin_right", "margin_bottom"]:
		bw.add_theme_constant_override(side, 14)
	bw.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(bw)
	bw.add_child(body_panel)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	body_panel.add_child(row)
	market_prev = _round_button("<", Color("#f2a53a"), 52)
	market_prev.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	market_prev.pressed.connect(func():
		market_page -= 1
		_fill_market())
	row.add_child(market_prev)
	var mid := VBoxContainer.new()
	mid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	mid.add_theme_constant_override("separation", 6)
	row.add_child(mid)
	market_body = CenterContainer.new()
	market_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	mid.add_child(market_body)
	market_page_lbl = _label("", 15, Color("#6b7a5a"))
	market_page_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mid.add_child(market_page_lbl)
	market_next = _round_button(">", Color("#f2a53a"), 52)
	market_next.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	market_next.pressed.connect(func():
		market_page += 1
		_fill_market())
	row.add_child(market_next)


func _round_button(text: String, bg: Color, d: int) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(d, d)
	b.add_theme_font_size_override("font_size", int(d * 0.5))
	for st in ["normal", "hover", "pressed", "disabled"]:
		var col := bg
		if st == "hover":
			col = bg.lightened(0.15)
		elif st == "pressed":
			col = bg.darkened(0.15)
		elif st == "disabled":
			col = Color("#d8d2c4")
		var s := _box(col, col.darkened(0.35), d / 2, 0)
		s.set_border_width_all(3)
		b.add_theme_stylebox_override(st, s)
	for st in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(st, Color.WHITE)
	b.add_theme_color_override("font_disabled_color", Color("#b5ad9e"))
	b.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.35))
	b.add_theme_constant_override("outline_size", 4)
	return b


func _open_market() -> void:
	market_tab = 0
	# open on the page with the seed you're using
	var idx := 0
	for i in HollowCrops.LIST.size():
		if HollowCrops.LIST[i].id == seed:
			idx = i
	market_page = idx / MK_PER_PAGE
	_fill_market()
	market.visible = true


func _fill_market() -> void:
	market_coins.text = str(coins - reserved)
	for i in market_tabs.get_child_count():
		var t: Button = market_tabs.get_child(i)
		var on := i == market_tab
		var col := Color("#fffdf3") if on else Color("#9fcf6e")
		for st in ["normal", "hover", "pressed"]:
			var s := StyleBoxFlat.new()
			s.bg_color = col if st != "hover" or on else col.lightened(0.12)
			s.corner_radius_top_left = 14
			s.corner_radius_top_right = 14
			s.border_width_top = 3
			s.border_width_left = 3
			s.border_width_right = 3
			s.border_color = Color("#b9d99a") if on else MK_GREEN
			s.content_margin_left = 12
			s.content_margin_right = 12
			t.add_theme_stylebox_override(st, s)
		var fc := MK_GREEN_DK if on else Color.WHITE
		for st in ["font_color", "font_hover_color", "font_pressed_color"]:
			t.add_theme_color_override(st, fc)
		t.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.0 if on else 0.3))
		t.add_theme_constant_override("outline_size", 0 if on else 4)
	for ch in market_body.get_children():
		ch.queue_free()

	if market_tab != 0:
		market_prev.disabled = true
		market_next.disabled = true
		market_page_lbl.text = ""
		var soon := VBoxContainer.new()
		soon.add_theme_constant_override("separation", 10)
		var lock := _padlock(64)
		lock.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		soon.add_child(lock)
		var l := _label("%s are coming in a later update" % MK_TABS[market_tab], 24, MK_GREEN_DK)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		soon.add_child(l)
		var l2 := _label("For now, grow crops to level up and unlock new seeds.", 16, Color("#6b7a5a"))
		l2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		soon.add_child(l2)
		market_body.add_child(soon)
		return

	var items: Array = HollowCrops.LIST
	var pages := int(ceil(float(items.size()) / MK_PER_PAGE))
	market_page = clampi(market_page, 0, pages - 1)
	market_prev.disabled = market_page == 0
	market_next.disabled = market_page >= pages - 1
	market_page_lbl.text = "Page %d of %d" % [market_page + 1, pages]
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 14)
	market_body.add_child(grid)
	for i in range(market_page * MK_PER_PAGE, mini(items.size(), (market_page + 1) * MK_PER_PAGE)):
		grid.add_child(_market_card(items[i]))


func _market_card(c: Dictionary) -> Control:
	var lvl := _level()
	var locked := lvl < int(c.lvl)
	var chosen: bool = c.id == seed and not locked
	var card := PanelContainer.new()
	var cs := _box(Color("#ffffff") if not locked else Color("#ece8df"), Color("#f2a53a") if chosen else Color("#cfe3b8"), 14, 8)
	cs.set_border_width_all(4 if chosen else 3)
	card.add_theme_stylebox_override("panel", cs)
	card.custom_minimum_size = Vector2(196, 0)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 3)
	card.add_child(v)

	var name := _label(c.name, 19, C_INK if not locked else Color("#8a8275"))
	name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(name)
	# mastery stars
	var stars := HBoxContainer.new()
	stars.alignment = BoxContainer.ALIGNMENT_CENTER
	stars.add_theme_constant_override("separation", 2)
	var n := int(harvests.get(c.id, 0))
	for need in [50, 150, 400]:
		var s := _icon("star")
		s.custom_minimum_size = Vector2(16, 16)
		s.modulate = Color.WHITE if n >= need else Color(0.3, 0.3, 0.3, 0.35)
		stars.add_child(s)
	v.add_child(stars)

	# picture on a soft spotlight
	var pic_bg := PanelContainer.new()
	var ps := StyleBoxFlat.new()
	ps.bg_color = Color("#eef7e1") if not locked else Color("#e2ded4")
	ps.set_corner_radius_all(60)
	pic_bg.add_theme_stylebox_override("panel", ps)
	pic_bg.custom_minimum_size = Vector2(120, 104)
	pic_bg.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var pic := TextureRect.new()
	var key := "%s_icon" % c.id
	if tex.has(key):
		pic.texture = tex[key]
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pic.custom_minimum_size = Vector2(124, 104)
	if locked:
		pic.modulate = Color(0.55, 0.55, 0.55, 0.8)
	pic_bg.add_child(pic)
	v.add_child(pic_bg)

	var grow := "Grows overnight" if c.get("night", false) else "Grows in " + _nice_time(float(c.grow))
	var info := _label("%s\nSells for %d  ·  +%d XP" % [grow, c.sell, c.xp], 14, Color("#5d6b4c") if not locked else Color("#9a9285"))
	info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(info)

	if locked:
		var lk := HBoxContainer.new()
		lk.alignment = BoxContainer.ALIGNMENT_CENTER
		lk.add_theme_constant_override("separation", 6)
		lk.custom_minimum_size = Vector2(0, 40)
		lk.add_child(_padlock(22))
		lk.add_child(_label("Level %d" % c.lvl, 18, Color("#8a8275")))
		v.add_child(lk)
		return card

	var buy := _button("", Color("#f2a53a") if chosen else Color("#3fae55"))
	buy.custom_minimum_size = Vector2(0, 40)
	if chosen:
		buy.text = "Planting"
	else:
		buy.text = "Buy  %d" % c.seed
		if tex.has("coin"):
			buy.icon = tex.coin
			buy.add_theme_constant_override("icon_max_width", 22)
	var cid: String = c.id
	buy.pressed.connect(func():
		seed = cid
		_pick_tool(Tool.PLANT)
		market.visible = false
		_toast("Seeds ready: click plowed plots to plant %s" % HollowCrops.get_crop(cid).name)
		_save())
	v.add_child(buy)
	return card


func _nice_time(secs: float) -> String:
	if secs < 3600.0:
		return "%d min" % int(round(secs / 60.0))
	var h := secs / 3600.0
	return ("%d hours" % int(h)) if h >= 2.0 else "1 hour"


func _padlock(d: int) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(d, d)
	c.draw.connect(func():
		var s := float(d)
		c.draw_arc(Vector2(s * 0.5, s * 0.42), s * 0.24, PI, TAU, 16, Color("#8a8275"), s * 0.1)
		c.draw_rect(Rect2(s * 0.18, s * 0.42, s * 0.64, s * 0.5), Color("#b0a796"))
		c.draw_rect(Rect2(s * 0.18, s * 0.42, s * 0.64, s * 0.5), Color("#8a8275"), false, maxf(1.5, s * 0.05))
		c.draw_circle(Vector2(s * 0.5, s * 0.64), s * 0.07, Color("#6e665a"))
	)
	return c


func _pick_tool(t: int) -> void:
	tool = t
	_refresh_ui()


func _refresh_ui() -> void:
	lbl_coins.text = str(coins - reserved)   # queued jobs already show as spent
	lbl_acorns.text = str(acorns)
	var lvl := _level()
	var lo := HollowCrops.xp_for_level(lvl)
	var hi := HollowCrops.xp_for_level(lvl + 1)
	lbl_level.text = "Level %d" % lvl
	xp_bar.max_value = hi - lo
	xp_bar.value = xp - lo
	lbl_xp.text = "%d / %d XP" % [xp - lo, hi - lo]
	var c: Dictionary = HollowCrops.get_crop(seed)
	tool_btns[Tool.PLANT].text = "Seeds: %s" % c.get("name", "?")
	for k in tool_btns:
		tool_btns[k].modulate = Color(1, 1, 1) if k == tool else Color(1, 1, 1, 0.65)


func _update_info() -> void:
	var queue_note := ""
	if jobs.size() > 1:
		queue_note = "   ·   farmer has %d jobs" % jobs.size()
	_update_tile_info()
	lbl_info.text += queue_note


func _update_tile_info() -> void:
	if hover.x < 0 or hover.y < 0 or hover.x >= GRID or hover.y >= GRID:
		lbl_info.text = ""
		return
	var p: Dictionary = plots.get(_key(hover), {})
	match _state(p):
		"grass":
			lbl_info.text = "Grass  ·  plow for %d coins" % HollowCrops.PLOW_COST
		"plowed":
			lbl_info.text = "Plowed  ·  click to plant %s" % HollowCrops.get_crop(seed).get("name", "")
		"growing":
			var c: Dictionary = HollowCrops.get_crop(p.crop)
			var left := _ripe_at(p) - _now()
			lbl_info.text = "%s  ·  ready in %s" % [c.name, HollowCrops.fmt_time(left)]
		"ripe":
			var c2: Dictionary = HollowCrops.get_crop(p.crop)
			var fresh := _ripe_at(p) + HollowCrops.fresh_window(float(c2.grow)) - _now()
			lbl_info.text = "%s is ripe!  ·  harvest within %s" % [c2.name, HollowCrops.fmt_time(fresh)]
		"withered":
			lbl_info.text = "Withered  ·  click to clear"


func _toast(text: String, secs: float = 2.5) -> void:
	toast.text = text
	var tw := create_tween()
	toast.modulate.a = 1.0
	tw.tween_interval(secs)
	tw.tween_property(toast, "modulate:a", 0.0, 0.4)


func _back_to_arcade() -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("location.href = '../../index.html'")
	else:
		get_tree().quit()
