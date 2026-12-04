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
var market: PanelContainer
var market_grid: GridContainer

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


func _build_market(root: Control) -> void:
	market = PanelContainer.new()
	market.add_theme_stylebox_override("panel", _box(C_PANEL, C_EDGE, 22, 18))
	market.set_anchors_preset(Control.PRESET_CENTER)
	market.custom_minimum_size = Vector2(760, 0)
	market.position = Vector2(-380, -250)
	market.visible = false
	root.add_child(market)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	market.add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var title := _label("Market · Seeds", 26)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	var close := _button("Close", Color("#5b6b7a"))
	close.pressed.connect(func(): market.visible = false)
	head.add_child(close)
	market_grid = GridContainer.new()
	market_grid.columns = 4
	market_grid.add_theme_constant_override("h_separation", 10)
	market_grid.add_theme_constant_override("v_separation", 10)
	v.add_child(market_grid)


func _open_market() -> void:
	for ch in market_grid.get_children():
		ch.queue_free()
	var lvl := _level()
	for c in HollowCrops.LIST:
		var locked := lvl < int(c.lvl)
		var stars := ""
		var n := int(harvests.get(c.id, 0))
		for need in [50, 150, 400]:
			stars += "*" if n >= need else "·"
		var text := "%s\n%s  ·  %d > %d\n+%d XP  %s" % [c.name, HollowCrops.fmt_time(float(c.grow)) if not c.get("night", false) else "overnight", c.seed, c.sell, c.xp, stars]
		if locked:
			text = "%s\nLevel %d" % [c.name, c.lvl]
		var b := _button(text, Color("#3fae55") if c.id != seed else Color("#e8853a"))
		b.add_theme_font_size_override("font_size", 15)
		b.custom_minimum_size = Vector2(172, 78)
		b.disabled = locked
		var ct := "%s_3" % c.id
		if tex.has(ct):
			b.icon = tex[ct]
			b.add_theme_constant_override("icon_max_width", 52)
			b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		var cid: String = c.id
		b.pressed.connect(func():
			seed = cid
			_pick_tool(Tool.PLANT)
			market.visible = false
			_save())
		market_grid.add_child(b)
	market.visible = true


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
