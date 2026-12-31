# Arklon Arcade

Our own games, and tributes inspired by the classic Facebook games, all in one game center. An Arklon Labs project.

**Live:** https://games.arklonlabs.com (GitHub Pages)

## How it's laid out

| Folder | What's in it |
|---|---|
| `index.html`, `hub/` | The game center: the featured game, filters and one card per game. Every card comes from `hub/games.js`. |
| `hub/art/` | Card art: small stills of the real games (640 px webp). A card loads one; the others load on hover. |
| `games/play/<game>/` | The twelve tributes. Each is one small `game.js` on top of the shared kit. |
| `games/kit/` | The shared 3D kit all twelve use (about 205 KB compressed, cached once). Source and build script: `tools/arcade-kit/`. |
| `games/arcade/` | The Godot web build of the first farm game, Harvest Hollow: `games/arcade/index.html?game=<game>`. |
| `hub/previews/` | Older gameplay clips. The hub no longer loads them. |
| `godot/` | One Godot 4.7 project shared by all the games. `shared/` holds the account, coins and save system every game uses; `games/<game>/` holds each game's own scenes. |
| `tools/` | Helper scripts (for example, the card art generator). |

## The games

| Game | Tribute to | Status |
|---|---|---|
| Tides of the Moonpearl | Our own original | Playable on arklonlabs.com |
| Wriggle Down | Our own original | Playable on arklonlabs.com |
| Halvenstar | Our own original | Playable on arklonlabs.com |
| Odd Sock | Our own original | Prototype, on hold |
| Space Maintenance Station | the Foundation: Galactic Frontier ad | Playable on arklonlabs.com (separate commercial app, not in this repo) |
| Hue Wash | Our own original | Playable on arklonlabs.com |
| Untitled card game | Our own original | Idea |
| Lintlings (was Pocket Pets) | Pet Society | Playable |
| Weatherwick (was Harvest Hollow) | FarmVille | Playable (the first farm build, Harvest Hollow, is linked from its card) |
| Nine Floor Supper (was Bistro Block) | Restaurant City | Playable |
| Parcel Derby (was Turbo Karts) | Krazy Kart | Playable |
| The Pear War (was Critter Clash) | Wild Ones (with GunBound touches) | Playable |
| Quiet Upstairs (was Frost Climb) | Icy Tower | Playable |
| Word Got Out (was Bubble Bay) | Bubble Safari and Bubble Witch Saga | Playable |
| Long Shadow Club (was Club Neon) | Nightclub City | Playable |
| Owe Me One (was Street Syndicate) | Mafia Wars | Playable |
| Halfbuilts (was Yard Beasts) | Backyard Monsters | Playable |
| Misprint (was Skyline Town) | CityVille | Playable |
| Tunefin (was Reef Tank) | Happy Aquarium | Playable |

Names are working titles.

## Adding a game

1. In `tools/arcade-kit/`, run `bash mk.sh <game> "Title" "Description"` to make the page, then write `games/play/<game>/game.js` with one `K.game({...})` call. Any of the twelve is an example.
2. After changing the kit itself, run `npm install && node build.mjs` in the same folder.
3. In `hub/games.js`, set its `status` to `"playable"`, `stage` to `3`, and add its `path` and stills.

## Domain

`games.arklonlabs.com` points here with one DNS record at Namecheap:
**CNAME** · host `games` · value `karlx24.github.io`

## Coming later

Accounts, friends, gifting and leaderboards run on a Nakama server (open source), with the Godot client talking to it through `shared/account.gd`.

## Credits and licence

Concept and creative direction: **Karl Salvador**. Built with Claude.
Code in this repo is MIT licensed. Game art is © Arklon Labs.
Space Maintenance Station is a separate commercial app by Arklon Labs. Its code and art are not part of this repo and are not open source.
These are fan tributes made with original art and code. They aren't affiliated with or endorsed by the makers of the original games.
