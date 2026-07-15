# RIFTFALL.IO

A browser-based multiplayer last-one-standing arena shooter — drop into an open
map, loot weapons and supplies, and survive as **The Blight** closes in around
you. Built as a lightweight "io game": no installs, just open a browser tab.

## Features

- **Accounts** — username/password sign-up with hashed passwords and JWT
  sessions; progress is saved server-side (SQLite).
- **Real-time multiplayer** — an authoritative Node.js game server (Socket.IO,
  20 ticks/sec) simulates movement, shooting, loot, and the shrinking hazard
  zone; up to 10 players per match, auto-filled with AI bots so matches always
  have action.
- **The Blight** — a shrinking damage zone (this game's take on a "storm"/
  "safe zone" mechanic) that forces players together over the course of a
  match.
- **Inventory & loot** — pick up weapons (Sidearm, Ripline SMG, Breacher
  Shotgun, Vandal Rifle, Longshot Sniper) and consumables (Bandage, Med Kit,
  Armor Shard) scattered across the map; eliminated players drop their gear.
- **Cosmetic skins** — 24 purely-cosmetic outfits across five rarity tiers,
  unlocked by spending in-match Coins.
- **Weekly rotating shop** — six featured skins refresh every Monday (UTC),
  deterministically seeded so every player sees the same rotation.
- **Conquest Pass** — a seasonal 40-tier progression track with free and
  premium reward lanes (premium unlocked by spending earned Coins — no real
  money involved). Earn XP from placement, eliminations, and survival time.
- **Effects** — muzzle flashes, tracers, hit sparks, elimination bursts, a
  Blight damage vignette, and spawn-protection shielding.

## Tech stack

- **Server**: Node.js (ESM), Express, Socket.IO, better-sqlite3, bcryptjs,
  jsonwebtoken. No build step.
- **Client**: Vanilla JS + HTML5 Canvas. No framework, no bundler.

## Running locally

```bash
npm install
npm start
```

Then open `http://localhost:3000`. Create an account, click **DROP IN**, and
you'll join the arena lobby — bots fill any empty slots once the countdown
ends.

`npm run dev` restarts the server automatically on file changes.

### Data

SQLite database and the JWT signing secret are created on first run under
`db/` and `server/.jwt-secret` (both gitignored). Delete `db/riftfall.sqlite*`
to reset all accounts and progress.

## Project layout

```
server/
  index.js          Express app + Socket.IO wiring
  db.js             SQLite schema
  auth.js           JWT/password helpers
  serialize.js       Profile serialization, leveling
  data/             Skins catalog, Conquest Pass tier table
  util/week.js      Deterministic weekly shop rotation
  game/
    GameRoom.js     Authoritative match simulation (lobby/active/postmatch)
    Bot.js          Bot AI
    Loot.js         Loot table + spawning
    zone.js         The Blight timeline/interpolation
    constants.js    Tunable gameplay constants
  routes/           REST endpoints (auth, profile, shop, pass)
public/
  index.html, css/style.css
  js/
    app.js          Screen/menu orchestration
    game.js         Canvas renderer, input, HUD, minimap
    net.js          REST + Socket.IO client wrapper
    particles.js    Visual effects
    skins-data.js   Client-side skin catalog mirror
```

## Notes on naming

Names in this project (RIFTFALL.IO, The Blight, Conquest Pass, weapon names,
etc.) are original and intentionally distinct from any existing commercial
game's trademarked terms.
