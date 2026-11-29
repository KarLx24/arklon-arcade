// Every card in the game center comes from this list.
// To add or update a game, edit its entry here. Nothing else in the hub needs to change.
//   status: "playable" | "mobile" | "next" | "planned"
//   stage:  0 = idea, 1 = planning, 2 = prototype, 3 = playable
//   path:   where the built game lives (only for playable games)
//   The card thumbnail is a live gameplay preview from hub/previews.js (plays 5 s on hover).
//   frames: optional image sequence to use as the preview instead
//   preview: optional recorded clip (.webm/.mp4) of the real game, used once a game is built
// Names are working titles; "tribute" is the classic game each one is inspired by.

window.ARCADE_GAMES = [
  {
    slug: "space-maintenance-station",
    title: "Space Maintenance Station",
    tribute: "the Foundation: Galactic Frontier ad",
    genre: "Repair shop",
    group: "extras",
    status: "mobile",
    stage: 2,
    art: "hub/art/space-maintenance-station.webp",
    frames: ["hub/art/sms-tower1.webp", "hub/art/sms-tower2.webp", "hub/art/sms-tower3.webp", "hub/art/sms-tower4.webp", "hub/art/sms-tower5.webp"],
    blurb: "Our own mobile game, coming to iOS and Android. Run a repair shop on a space station. Clean, fix and scan what customers bring in, and grow your shop into a tower.",
    features: ["Spray off grime, weld broken parts, scan for stolen goods", "Choose: help for free or take payment", "Build new floors and hire the people you helped"]
  },
  {
    slug: "pocket-pets",
    title: "Pocket Pets",
    tribute: "Pet Society",
    genre: "Virtual pet",
    group: "batch1",
    status: "next",
    stage: 1,
    art: "hub/art/pocket-pets.svg",
    blurb: "Raise a little pet, dress it up, decorate its house and visit your friends' pets.",
    features: ["Feed, bathe and brush your pet", "Shop for clothes and furniture", "Visit friends, leave gifts, play mini-games"]
  },
  {
    slug: "harvest-hollow",
    title: "Harvest Hollow",
    tribute: "FarmVille",
    genre: "Farming",
    group: "batch1",
    status: "playable",
    stage: 2,
    path: "games/arcade/index.html?game=harvest_hollow",
    preview: "hub/previews/harvest-hollow.mp4",
    art: "hub/previews/harvest-hollow.jpg",
    blurb: "Plow, plant and harvest your own farm on real-time timers. Playable now: the farm basics, with more coming slice by slice.",
    features: ["Crops that ripen in real time", "Animals, trees and buildings", "Help your neighbors' farms for rewards"]
  },
  {
    slug: "bistro-block",
    title: "Bistro Block",
    tribute: "Restaurant City",
    genre: "Restaurant",
    group: "batch1",
    status: "planned",
    stage: 1,
    art: "hub/art/bistro-block.svg",
    blurb: "Open a restaurant, hire your friends as chefs and waiters, and level up your dishes.",
    features: ["Design your dining room and kitchen", "Collect ingredients to upgrade recipes", "Keep customers happy and the place clean"]
  },
  {
    slug: "turbo-karts",
    title: "Turbo Karts",
    tribute: "Krazy Kart",
    genre: "Kart racing",
    group: "batch1",
    status: "planned",
    stage: 1,
    art: "hub/art/turbo-karts.svg",
    blurb: "Race karts against friends with boosts, item boxes and tricky tracks.",
    features: ["Drift, boost and grab item boxes", "Upgrade and paint your kart", "Race friends' ghost times"]
  },
  {
    slug: "critter-clash",
    title: "Critter Clash",
    tribute: "Wild Ones (with GunBound touches)",
    genre: "Turn-based battle",
    group: "batch1",
    status: "planned",
    stage: 1,
    art: "hub/art/critter-clash.svg",
    blurb: "Cute pets with big weapons. Aim, check the wind and blast your rivals off the map.",
    features: ["Wind meter that bends every shot", "Terrain that breaks apart", "Dress up your pet and unlock weapons"]
  },
  {
    slug: "frost-climb",
    title: "Frost Climb",
    tribute: "Icy Tower",
    genre: "Arcade",
    group: "batch2",
    status: "planned",
    stage: 1,
    art: "hub/art/frost-climb.svg",
    blurb: "Jump floor to floor up an endless tower. Chain big combo jumps before the floor catches you.",
    features: ["Speed builds as you run", "Combo jumps for huge scores", "Weekly friends leaderboard"]
  },
  {
    slug: "bubble-bay",
    title: "Bubble Bay",
    tribute: "Bubble Safari and Bubble Witch Saga",
    genre: "Bubble shooter",
    group: "batch2",
    status: "planned",
    stage: 1,
    art: "hub/art/bubble-bay.svg",
    blurb: "Aim, bounce and match three bubbles to pop them. Drop whole clusters for big points.",
    features: ["Level map with your friends' progress", "3-star scores on every level", "Send lives to friends"]
  },
  {
    slug: "club-neon",
    title: "Club Neon",
    tribute: "Nightclub City",
    genre: "Club management",
    group: "batch2",
    status: "planned",
    stage: 1,
    art: "hub/art/club-neon.svg",
    blurb: "Run a nightclub: build the dance floor, run the bar and DJ to keep the crowd dancing.",
    features: ["Be the DJ and play to the crowd", "Hire friends as bartenders and bouncers", "Expand the club as you level up"]
  },
  {
    slug: "street-syndicate",
    title: "Street Syndicate",
    tribute: "Mafia Wars",
    genre: "Crime RPG",
    group: "batch2",
    status: "planned",
    stage: 1,
    art: "hub/art/street-syndicate.svg",
    blurb: "Take jobs, build your crew and buy up the city, one property at a time.",
    features: ["Energy-based jobs across districts", "Crew made of your friends", "Fight rival families"]
  },
  {
    slug: "yard-beasts",
    title: "Yard Beasts",
    tribute: "Backyard Monsters",
    genre: "Base building",
    group: "batch2",
    status: "planned",
    stage: 0,
    art: "hub/art/yard-beasts.svg",
    blurb: "Build a backyard base, hatch monsters and raid your neighbors' yards.",
    features: ["Gather resources and build defenses", "Hatch and train monsters", "Attack and defend against friends"]
  },
  {
    slug: "skyline-town",
    title: "Skyline Town",
    tribute: "CityVille",
    genre: "City building",
    group: "extras",
    status: "planned",
    stage: 0,
    art: "hub/art/skyline-town.svg",
    blurb: "Build a town from one street into a busy city, with shops, homes and businesses.",
    features: ["Homes, businesses and roads", "Supply your shops to earn coins", "Trade goods with neighbors"]
  },
  {
    slug: "reef-tank",
    title: "Reef Tank",
    tribute: "Happy Aquarium",
    genre: "Aquarium",
    group: "extras",
    status: "planned",
    stage: 0,
    art: "hub/art/reef-tank.svg",
    blurb: "Raise fish, breed new colors and decorate your own aquarium.",
    features: ["Feed and care for your fish", "Breed rare fish colors", "Visit and clean friends' tanks"]
  }
];
