import { WEAPONS } from './constants.js';

export const BOT_NAMES = [
  'Ferro', 'Nyx', 'Cobalt', 'Drift', 'Harrow', 'Splice', 'Wrench', 'Talon',
  'Vex', 'Marrow', 'Static', 'Quill', 'Basalt', 'Ember', 'Grit', 'Halo',
  'Juniper', 'Kestrel', 'Loom', 'Mireille',
];

function angleTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function decideBotInput(bot, room) {
  const input = { up: false, down: false, left: false, right: false, angle: bot.angle, firing: false, reload: false, useItem: null };

  const zone = room.zoneState;
  const distFromCenter = dist(bot, room.zoneCenter);
  const dangerOutsideZone = distFromCenter > zone.radius - 60;

  let target = null;
  let targetDist = Infinity;
  for (const p of room.players.values()) {
    if (p === bot || !p.alive) continue;
    const d = dist(bot, p);
    if (d < targetDist) {
      targetDist = d;
      target = p;
    }
  }

  const weapon = bot.weapon ? WEAPONS[bot.weapon] : null;
  const canEngage = weapon && target && targetDist <= weapon.range * 1.05 && !bot.reloading;

  let moveTarget = null;

  if (dangerOutsideZone) {
    moveTarget = room.zoneCenter;
  } else if (!bot.weapon) {
    let nearestLoot = null;
    let nearestD = Infinity;
    for (const l of room.loot.values()) {
      const d = dist(bot, l);
      if (d < nearestD) {
        nearestD = d;
        nearestLoot = l;
      }
    }
    if (nearestLoot) moveTarget = nearestLoot;
  } else if (canEngage) {
    input.angle = angleTo(bot, target) + (Math.random() * 2 - 1) * 0.06;
    input.firing = true;
    if (targetDist < weapon.range * 0.35) {
      moveTarget = { x: bot.x - (target.x - bot.x), y: bot.y - (target.y - bot.y) };
    } else if (targetDist > weapon.range * 0.75) {
      moveTarget = target;
    } else {
      const strafeAngle = angleTo(bot, target) + Math.PI / 2 * (bot.strafeDir || 1);
      moveTarget = { x: bot.x + Math.cos(strafeAngle) * 100, y: bot.y + Math.sin(strafeAngle) * 100 };
    }
  } else if (target) {
    moveTarget = target;
    input.angle = angleTo(bot, target);
  }

  if (!weapon || (bot.ammo === 0 && !bot.reloading)) {
    input.reload = !!bot.weapon;
  }

  if (!input.firing && (bot.health < 45 || bot.armor < 20) && !bot.usingItem) {
    if (bot.health < 45 && bot.inventory.medkit > 0) input.useItem = 'medkit';
    else if (bot.health < 45 && bot.inventory.bandage > 0) input.useItem = 'bandage';
    else if (bot.armor < 20 && bot.inventory.armor > 0) input.useItem = 'armor';
  }

  if (moveTarget) {
    const a = angleTo(bot, moveTarget);
    if (!input.firing) input.angle = a;
    input.right = Math.cos(a) > 0.3;
    input.left = Math.cos(a) < -0.3;
    input.down = Math.sin(a) > 0.3;
    input.up = Math.sin(a) < -0.3;
  }

  if (Math.random() < 0.02) bot.strafeDir = -( bot.strafeDir || 1);

  return input;
}
