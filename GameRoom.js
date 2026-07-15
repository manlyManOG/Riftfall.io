import { nanoid } from 'nanoid';
import { db } from '../db.js';
import {
  MAP_SIZE, TICK_MS, PLAYER_RADIUS, PLAYER_SPEED, MAX_HEALTH, MAX_ARMOR,
  WEAPONS, CONSUMABLES, LOBBY_COUNTDOWN_SEC, TARGET_LOBBY_SIZE,
  POST_MATCH_DELAY_SEC, SPAWN_PROTECTION_MS,
} from './constants.js';
import { getZoneState, pickZoneCenter } from './zone.js';
import { spawnLoot, dropLoot, randomMapPoint } from './Loot.js';
import { decideBotInput, BOT_NAMES } from './Bot.js';
import { xpForMatch } from '../data/pass.js';
import { applyAccountXp, ensureSeasonCurrent } from '../serialize.js';
import { PASS_TIERS, TIER_COUNT } from '../data/pass.js';

const ROOM_NAME = 'arena';
const PICKUP_RADIUS = 36;
const MAX_CONSUMABLE_STACK = 6;

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export class GameRoom {
  constructor(io) {
    this.io = io;
    this.phase = 'lobby'; // lobby | active | postmatch
    this.players = new Map(); // id -> player
    this.loot = new Map(); // id -> loot
    this.zoneCenter = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
    this.zoneState = { radius: MAP_SIZE / 2, damage: 0 };
    this.matchStartTime = 0;
    this.lobbyCountdownEndsAt = null;
    this.postMatchEndsAt = null;
    this.lastResults = null;
    this.usedBotNames = new Set();
    this.matchSeq = 0;

    setInterval(() => this.tick(), TICK_MS);
  }

  humanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot) n++;
    return n;
  }

  aliveCount() {
    let n = 0;
    for (const p of this.players.values()) if (p.alive) n++;
    return n;
  }

  connectedHumanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot && p.socket) n++;
    return n;
  }

  // ---- Player join/leave ----

  addHuman(socket, account) {
    if (this.phase !== 'lobby') {
      socket.emit('join_denied', { reason: 'A match is already in progress. Try again shortly.' });
      return;
    }
    if (this.players.has(account.id)) return;
    if (this.players.size >= TARGET_LOBBY_SIZE) {
      socket.emit('join_denied', { reason: 'The arena is full. Try again shortly.' });
      return;
    }

    const spawn = randomMapPoint(200);
    const player = {
      id: account.id,
      accountId: account.id,
      isBot: false,
      socket,
      name: account.username,
      skin: account.equipped_skin,
      x: spawn.x,
      y: spawn.y,
      angle: 0,
      health: MAX_HEALTH,
      armor: 0,
      alive: true,
      weapon: null,
      ammo: 0,
      reloading: false,
      reloadEndAt: 0,
      usingItem: null,
      inventory: { bandage: 1, medkit: 0, armor: 0 },
      lastFireAt: 0,
      kills: 0,
      placement: null,
      pendingInput: { up: false, down: false, left: false, right: false, angle: 0, firing: false, reload: false, useItem: null },
      joinedAt: Date.now(),
    };
    this.players.set(player.id, player);
    socket.join(ROOM_NAME);
    socket.data.playerId = player.id;

    this.startLobbyCountdownIfNeeded();
    this.broadcastLobbyStatus();
  }

  removeHuman(socket) {
    const id = socket.data.playerId;
    if (!id) return;
    const player = this.players.get(id);
    if (!player) return;
    socket.leave(ROOM_NAME);
    if (this.phase === 'lobby') {
      this.players.delete(id);
      if (this.humanCount() === 0) {
        this.lobbyCountdownEndsAt = null;
      }
      this.broadcastLobbyStatus();
    } else {
      // Keep their body in the arena as a stationary target; just detach the socket.
      player.socket = null;
      player.pendingInput = { up: false, down: false, left: false, right: false, angle: player.angle, firing: false, reload: false, useItem: null };
    }
  }

  handleInput(socket, input) {
    const id = socket.data.playerId;
    const player = this.players.get(id);
    if (!player || !player.alive) return;
    player.pendingInput = {
      up: !!input.up,
      down: !!input.down,
      left: !!input.left,
      right: !!input.right,
      angle: Number.isFinite(input.angle) ? input.angle : player.pendingInput.angle,
      firing: !!input.firing,
      reload: !!input.reload,
      useItem: ['bandage', 'medkit', 'armor'].includes(input.useItem) ? input.useItem : null,
    };
  }

  // ---- Lobby ----

  startLobbyCountdownIfNeeded() {
    if (this.phase !== 'lobby') return;
    if (this.lobbyCountdownEndsAt) return;
    if (this.humanCount() < 1) return;
    this.lobbyCountdownEndsAt = Date.now() + LOBBY_COUNTDOWN_SEC * 1000;
  }

  broadcastLobbyStatus() {
    this.io.to(ROOM_NAME).emit('lobby_status', {
      humans: this.humanCount(),
      countdownEndsAt: this.lobbyCountdownEndsAt,
    });
  }

  fillWithBots() {
    this.usedBotNames.clear();
    const need = TARGET_LOBBY_SIZE - this.players.size;
    for (let i = 0; i < need; i++) {
      let name;
      do {
        name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
      } while (this.usedBotNames.has(name) && this.usedBotNames.size < BOT_NAMES.length);
      this.usedBotNames.add(name);
      const spawn = randomMapPoint(200);
      const id = `bot-${nanoid(6)}`;
      this.players.set(id, {
        id, accountId: null, isBot: true, socket: null,
        name: `${name} [BOT]`, skin: 'default',
        x: spawn.x, y: spawn.y, angle: Math.random() * Math.PI * 2,
        health: MAX_HEALTH, armor: 0, alive: true,
        weapon: null, ammo: 0, reloading: false, reloadEndAt: 0, usingItem: null,
        inventory: { bandage: 1, medkit: 0, armor: 1 },
        lastFireAt: 0, kills: 0, placement: null, strafeDir: Math.random() < 0.5 ? 1 : -1,
        pendingInput: null,
      });
    }
  }

  startMatch() {
    this.matchSeq += 1;
    this.fillWithBots();
    this.loot = new Map(spawnLoot().map((l) => [l.id, l]));
    this.zoneCenter = pickZoneCenter();
    this.zoneState = getZoneState(0);
    this.matchStartTime = Date.now();
    this.phase = 'active';
    this.lobbyCountdownEndsAt = null;

    for (const p of this.players.values()) {
      const spawn = randomMapPoint(200);
      Object.assign(p, {
        x: spawn.x, y: spawn.y, health: MAX_HEALTH, armor: 0, alive: true,
        weapon: null, ammo: 0, reloading: false, usingItem: null, kills: 0, placement: null,
        inventory: p.isBot ? { bandage: 1, medkit: 0, armor: 1 } : { bandage: 1, medkit: 0, armor: 0 },
        spawnProtectedUntil: this.matchStartTime + SPAWN_PROTECTION_MS,
      });
    }

    this.io.to(ROOM_NAME).emit('match_start', {
      totalPlayers: this.players.size,
      zoneCenter: this.zoneCenter,
      mapSize: MAP_SIZE,
    });
  }

  // ---- Combat helpers ----

  applyDamage(shooter, target, rawDamage, events) {
    if (shooter && target.spawnProtectedUntil && Date.now() < target.spawnProtectedUntil) return;
    if (target.usingItem) target.usingItem = null;
    let dmg = rawDamage;
    if (target.armor > 0) {
      const reduction = rawDamage * 0.4;
      const consumed = Math.min(target.armor, reduction);
      target.armor -= consumed;
      dmg = rawDamage - consumed;
    }
    target.health = Math.max(0, target.health - dmg);
    events.push({ type: 'hit', x: target.x, y: target.y, targetId: target.id });

    if (target.health <= 0 && target.alive) {
      this.eliminate(target, events, shooter);
    }
  }

  eliminate(victim, events, killer) {
    victim.alive = false;
    victim.health = 0;
    victim.placement = this.aliveCount() + 1;
    if (victim.weapon) {
      this.addLoot(dropLoot('weapon', victim.weapon, victim.x, victim.y));
    }
    for (const [type, count] of Object.entries(victim.inventory)) {
      if (count > 0) this.addLoot(dropLoot('consumable', type, victim.x, victim.y));
    }
    if (killer && killer !== victim) killer.kills += 1;
    events.push({
      type: 'kill',
      killerId: killer ? killer.id : null,
      killerName: killer ? killer.name : null,
      victimId: victim.id,
      victimName: victim.name,
      cause: killer ? 'combat' : 'blight',
    });
  }

  addLoot(item) {
    if (this.loot.size > 220) return;
    this.loot.set(item.id, item);
  }

  fireWeapon(shooter, events) {
    const weapon = WEAPONS[shooter.weapon];
    if (!weapon) return;
    shooter.ammo -= 1;
    shooter.lastFireAt = Date.now();
    const pellets = [];
    for (let i = 0; i < weapon.pellets; i++) {
      const angle = shooter.angle + (Math.random() * 2 - 1) * weapon.spread;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let closestT = weapon.range;
      let hitTarget = null;
      for (const other of this.players.values()) {
        if (other === shooter || !other.alive) continue;
        const ox = other.x - shooter.x;
        const oy = other.y - shooter.y;
        const proj = ox * dx + oy * dy;
        if (proj < 0 || proj > weapon.range) continue;
        const perp = Math.abs(ox * dy - oy * dx);
        if (perp <= PLAYER_RADIUS && proj < closestT) {
          closestT = proj;
          hitTarget = other;
        }
      }
      pellets.push({ angle, length: closestT, hit: !!hitTarget });
      if (hitTarget) {
        this.applyDamage(shooter, hitTarget, weapon.damage, events);
      }
    }
    events.push({ type: 'shot', shooterId: shooter.id, x: shooter.x, y: shooter.y, weapon: weapon.id, pellets });
  }

  // ---- Tick ----

  tick() {
    const now = Date.now();
    if (this.phase === 'lobby') this.tickLobby(now);
    else if (this.phase === 'active') this.tickActive(now);
    else if (this.phase === 'postmatch') this.tickPostmatch(now);
  }

  tickLobby(now) {
    if (this.lobbyCountdownEndsAt && now >= this.lobbyCountdownEndsAt) {
      this.startMatch();
    }
  }

  tickActive(now) {
    const dt = TICK_MS / 1000;
    const events = [];
    const elapsed = (now - this.matchStartTime) / 1000;
    this.zoneState = getZoneState(elapsed);

    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const input = player.isBot ? decideBotInput(player, this) : player.pendingInput;
      this.processInput(player, input, dt, now, events);
    }

    this.resolveCollisions();

    for (const player of this.players.values()) {
      if (!player.alive) continue;
      if (dist(player, this.zoneCenter) > this.zoneState.radius && this.zoneState.damage > 0) {
        this.applyDamage(null, player, this.zoneState.damage * dt, events);
      }
    }

    this.handlePickups(events);

    const alive = [...this.players.values()].filter((p) => p.alive);
    if (alive.length <= 1 && this.players.size > 1) {
      this.endMatch(alive[0] || null, events);
    } else if (this.players.size === 1 && alive.length === 0) {
      this.endMatch(null, events);
    }

    this.broadcastState(events);
  }

  tickPostmatch(now) {
    if (now >= this.postMatchEndsAt) {
      this.resetToLobby();
    }
  }

  processInput(player, input, dt, now, events) {
    if (!input) return;
    if (player.usingItem && now >= player.usingItem.endAt) {
      const item = CONSUMABLES[player.usingItem.type];
      if (item.target === 'health') player.health = Math.min(MAX_HEALTH, player.health + item.amount);
      else player.armor = Math.min(MAX_ARMOR, player.armor + item.amount);
      player.inventory[player.usingItem.type] = Math.max(0, player.inventory[player.usingItem.type] - 1);
      player.usingItem = null;
    }
    if (player.reloading && now >= player.reloadEndAt) {
      const weapon = WEAPONS[player.weapon];
      player.ammo = weapon ? weapon.magSize : 0;
      player.reloading = false;
    }

    let dx = 0;
    let dy = 0;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const speedMul = player.usingItem ? 0.55 : 1;
      player.x = clamp(player.x + (dx / len) * PLAYER_SPEED * speedMul * dt, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
      player.y = clamp(player.y + (dy / len) * PLAYER_SPEED * speedMul * dt, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
    }
    player.angle = input.angle;

    if (input.useItem && !player.usingItem && !player.reloading) {
      const item = CONSUMABLES[input.useItem];
      const needsIt = item.target === 'health' ? player.health < MAX_HEALTH : player.armor < MAX_ARMOR;
      if (item && player.inventory[input.useItem] > 0 && needsIt) {
        player.usingItem = { type: input.useItem, endAt: now + item.useMs };
      }
    }

    if (input.reload && player.weapon && !player.reloading && !player.usingItem) {
      const weapon = WEAPONS[player.weapon];
      if (player.ammo < weapon.magSize) {
        player.reloading = true;
        player.reloadEndAt = now + weapon.reloadMs;
      }
    }

    if (input.firing && player.weapon && !player.reloading && !player.usingItem) {
      const weapon = WEAPONS[player.weapon];
      if (player.ammo > 0 && now - player.lastFireAt >= weapon.fireRateMs) {
        this.fireWeapon(player, events);
      } else if (player.ammo <= 0 && !player.reloading) {
        player.reloading = true;
        player.reloadEndAt = now + weapon.reloadMs;
      }
    }
  }

  resolveCollisions() {
    const alive = [...this.players.values()].filter((p) => p.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const d = dist(a, b);
        const minD = PLAYER_RADIUS * 2;
        if (d > 0 && d < minD) {
          const push = (minD - d) / 2;
          const nx = (a.x - b.x) / d;
          const ny = (a.y - b.y) / d;
          a.x = clamp(a.x + nx * push, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
          a.y = clamp(a.y + ny * push, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
          b.x = clamp(b.x - nx * push, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
          b.y = clamp(b.y - ny * push, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS);
        }
      }
    }
  }

  handlePickups(events) {
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      for (const loot of this.loot.values()) {
        if (dist(player, loot) > PICKUP_RADIUS) continue;
        if (loot.kind === 'weapon') {
          const previous = player.weapon;
          player.weapon = loot.itemId;
          player.ammo = WEAPONS[loot.itemId].magSize;
          player.reloading = false;
          this.loot.delete(loot.id);
          if (previous) this.addLoot(dropLoot('weapon', previous, player.x, player.y));
          events.push({ type: 'pickup', playerId: player.id, itemId: loot.itemId, kind: 'weapon' });
        } else {
          if (player.inventory[loot.itemId] >= MAX_CONSUMABLE_STACK) continue;
          player.inventory[loot.itemId] = (player.inventory[loot.itemId] || 0) + 1;
          this.loot.delete(loot.id);
          events.push({ type: 'pickup', playerId: player.id, itemId: loot.itemId, kind: 'consumable' });
        }
      }
    }
  }

  // ---- Match end / rewards ----

  endMatch(winner, events) {
    if (winner) {
      winner.placement = 1;
      events.push({ type: 'kill', killerId: null, killerName: null, victimId: null, victimName: null, cause: 'win', winnerName: winner.name });
    }
    for (const p of this.players.values()) {
      if (p.placement === null) p.placement = this.aliveCount();
    }

    const totalPlayers = this.players.size;
    const results = [...this.players.values()]
      .sort((a, b) => a.placement - b.placement)
      .map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, placement: p.placement, kills: p.kills }));

    for (const p of this.players.values()) {
      if (p.isBot || !p.accountId) continue;
      const survivedSeconds = (Date.now() - this.matchStartTime) / 1000;
      const gainedXp = xpForMatch({ placement: p.placement, totalPlayers, eliminations: p.kills, survivedSeconds });
      const coinsGained = Math.round(gainedXp * 0.6) + (p.placement === 1 ? 200 : 0);
      this.awardAccount(p.accountId, gainedXp, coinsGained, p.placement === 1, p.kills);

      if (p.socket) {
        p.socket.emit('match_end', {
          results, yourPlacement: p.placement, yourKills: p.kills,
          xpGained: gainedXp, coinsGained, totalPlayers,
        });
      }
    }

    this.lastResults = results;
    this.phase = 'postmatch';
    this.postMatchEndsAt = Date.now() + POST_MATCH_DELAY_SEC * 1000;
    this.io.to(ROOM_NAME).emit('state', this.buildSnapshot(events));
  }

  awardAccount(accountId, gainedXp, coinsGained, isWin, kills) {
    let acc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(accountId);
    if (!acc) return;
    acc = ensureSeasonCurrent(acc);
    const { level, xp } = applyAccountXp(acc, gainedXp);

    let passXp = acc.pass_xp + gainedXp;
    let passTier = acc.pass_tier;
    for (const t of PASS_TIERS) {
      if (passXp >= t.xpRequired) passTier = t.tier;
    }
    passTier = Math.min(passTier, TIER_COUNT);

    db.prepare(`
      UPDATE accounts SET
        coins = coins + ?, level = ?, xp = ?, pass_xp = ?, pass_tier = ?,
        wins = wins + ?, eliminations = eliminations + ?, matches_played = matches_played + 1
      WHERE id = ?
    `).run(coinsGained, level, xp, passXp, passTier, isWin ? 1 : 0, kills, accountId);
  }

  resetToLobby() {
    for (const p of this.players.values()) {
      if (p.socket) p.socket.leave(ROOM_NAME);
    }
    this.players.clear();
    this.loot.clear();
    this.phase = 'lobby';
    this.postMatchEndsAt = null;
    this.lobbyCountdownEndsAt = null;
    this.broadcastLobbyStatus();
  }

  // ---- Snapshot ----

  buildSnapshot(events) {
    return {
      phase: this.phase,
      seq: this.matchSeq,
      zone: { x: this.zoneCenter.x, y: this.zoneCenter.y, radius: this.zoneState.radius, damage: this.zoneState.damage, shrinking: !!this.zoneState.shrinking },
      lobbyCountdownEndsAt: this.lobbyCountdownEndsAt,
      postMatchEndsAt: this.postMatchEndsAt,
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, skin: p.skin, x: p.x, y: p.y, angle: p.angle,
        health: p.health, armor: p.armor, alive: p.alive, weapon: p.weapon,
        ammo: p.ammo, reloading: p.reloading, usingItem: p.usingItem ? p.usingItem.type : null,
        inventory: p.inventory, kills: p.kills, isBot: p.isBot,
        protected: !!(p.spawnProtectedUntil && Date.now() < p.spawnProtectedUntil),
      })),
      loot: [...this.loot.values()],
      events,
    };
  }

  broadcastState(events) {
    this.io.to(ROOM_NAME).emit('state', this.buildSnapshot(events));
  }
}
