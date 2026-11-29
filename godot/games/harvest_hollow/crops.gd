class_name HollowCrops
## Harvest Hollow crop list (our own picks and numbers; see the design breakdown doc).
## grow: seconds · seed / sell: coins · xp: per harvest · lvl: unlock level
## look: how the plant is drawn ("bush", "tall", "leafy", "vine") · fruit: crop colour

const PLOW_COST := 10
const PLOW_XP := 1
const MIN_FRESH := 3600.0   # a ripe crop stays fresh at least 1 hour
const FRESH_MULT := 2.0     # ...or 2x its grow time, whichever is longer

const LIST := [
	{"id": "radish",     "name": "Radish",     "grow": 180,   "seed": 5,  "sell": 15,  "xp": 1, "lvl": 1,  "look": "leafy", "fruit": Color("#ff4f6d")},
	{"id": "carrot",     "name": "Carrot",     "grow": 3600,  "seed": 12, "sell": 40,  "xp": 1, "lvl": 1,  "look": "leafy", "fruit": Color("#ff8a2a")},
	{"id": "blueberry",  "name": "Blueberry",  "grow": 7200,  "seed": 18, "sell": 50,  "xp": 1, "lvl": 2,  "look": "bush",  "fruit": Color("#4b6bff")},
	{"id": "strawberry", "name": "Strawberry", "grow": 14400, "seed": 20, "sell": 70,  "xp": 1, "lvl": 3,  "look": "bush",  "fruit": Color("#ff3b4a")},
	{"id": "tomato",     "name": "Tomato",     "grow": 21600, "seed": 25, "sell": 90,  "xp": 2, "lvl": 4,  "look": "vine",  "fruit": Color("#f0452f")},
	{"id": "corn",       "name": "Corn",       "grow": 28800, "seed": 30, "sell": 105, "xp": 2, "lvl": 5,  "look": "tall",  "fruit": Color("#ffd23f")},
	{"id": "moonberry",  "name": "Moonberry",  "grow": 28800, "seed": 50, "sell": 220, "xp": 4, "lvl": 6,  "look": "bush",  "fruit": Color("#b18cff"), "night": true},
	{"id": "lavender",   "name": "Lavender",   "grow": 36000, "seed": 45, "sell": 160, "xp": 3, "lvl": 8,  "look": "tall",  "fruit": Color("#a77bff")},
	{"id": "sunflower",  "name": "Sunflower",  "grow": 43200, "seed": 40, "sell": 150, "xp": 2, "lvl": 10, "look": "tall",  "fruit": Color("#ffc21a")},
	{"id": "pumpkin",    "name": "Pumpkin",    "grow": 57600, "seed": 55, "sell": 200, "xp": 3, "lvl": 12, "look": "vine",  "fruit": Color("#ff8c1a")},
	{"id": "coffee",     "name": "Coffee",     "grow": 64800, "seed": 60, "sell": 230, "xp": 3, "lvl": 14, "look": "bush",  "fruit": Color("#b3261e")},
	{"id": "ube",        "name": "Ube",        "grow": 72000, "seed": 65, "sell": 260, "xp": 4, "lvl": 16, "look": "leafy", "fruit": Color("#7a3fbf")},
	{"id": "rice",       "name": "Rice",       "grow": 86400, "seed": 70, "sell": 280, "xp": 4, "lvl": 18, "look": "tall",  "fruit": Color("#f3e3a0")},
]

static func get_crop(id: String) -> Dictionary:
	for c in LIST:
		if c.id == id:
			return c
	return {}

## Total XP needed to reach a level (level 1 = 0 XP).
static func xp_for_level(level: int) -> int:
	if level <= 1:
		return 0
	return int(round(40.0 * pow(float(level), 1.6)))

static func level_for_xp(xp: int) -> int:
	var lvl := 1
	while xp >= xp_for_level(lvl + 1):
		lvl += 1
	return lvl

static func fresh_window(grow: float) -> float:
	return max(MIN_FRESH, grow * FRESH_MULT)

static func is_night(hour: int) -> bool:
	return hour >= 21 or hour < 7

static func fmt_time(sec: float) -> String:
	var s := int(max(0.0, sec))
	if s < 60:
		return "%ds" % s
	if s < 3600:
		return "%dm %ds" % [s / 60, s % 60] if s < 600 else "%dm" % (s / 60)
	var h := s / 3600
	var m := (s % 3600) / 60
	return "%dh %dm" % [h, m] if m > 0 else "%dh" % h
