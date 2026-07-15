import { MAP_SIZE, ZONE_TIMELINE } from './constants.js';

export function pickZoneCenter() {
  const spread = MAP_SIZE * 0.15;
  return {
    x: MAP_SIZE / 2 + (Math.random() * 2 - 1) * spread,
    y: MAP_SIZE / 2 + (Math.random() * 2 - 1) * spread,
  };
}

export function getZoneState(elapsedSeconds) {
  let t = elapsedSeconds;
  let fromRadius = ZONE_TIMELINE[0].radius;
  for (const seg of ZONE_TIMELINE) {
    if (t <= seg.duration) {
      if (seg.type === 'hold') {
        return { radius: seg.radius, damage: seg.damage, shrinking: false };
      }
      const frac = seg.duration > 0 ? Math.min(1, t / seg.duration) : 1;
      const radius = fromRadius + (seg.toRadius - fromRadius) * frac;
      return { radius, damage: seg.damage, shrinking: true };
    }
    t -= seg.duration;
    fromRadius = seg.type === 'hold' ? seg.radius : seg.toRadius;
  }
  const last = ZONE_TIMELINE[ZONE_TIMELINE.length - 1];
  return { radius: last.radius, damage: last.damage, shrinking: false };
}
