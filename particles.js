const Particles = (() => {
  let items = [];

  function spawnBurst(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      items.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life, maxLife: life, color, size: 2 + Math.random() * 3, kind: 'dot',
      });
    }
  }

  function spawnHit(x, y) {
    spawnBurst(x, y, '#ffd23f', 8, 140, 0.35);
  }

  function spawnDeath(x, y, color) {
    spawnBurst(x, y, color || '#ff5a5a', 22, 220, 0.6);
  }

  function spawnPickup(x, y) {
    spawnBurst(x, y, '#4fd6c8', 6, 80, 0.3);
  }

  function spawnMuzzle(x, y, angle) {
    items.push({
      x, y, vx: 0, vy: 0, life: 0.08, maxLife: 0.08, color: '#fff3c4',
      size: 10, kind: 'flash', angle,
    });
  }

  function spawnTracer(x1, y1, x2, y2, hit) {
    items.push({
      x: x1, y: y1, x2, y2, life: 0.09, maxLife: 0.09,
      color: hit ? '#ffefb0' : '#e8e8e8', kind: 'tracer',
    });
  }

  function update(dt) {
    for (const p of items) {
      p.life -= dt;
      if (p.kind === 'dot') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.9;
        p.vy *= 0.9;
      }
    }
    items = items.filter((p) => p.life > 0);
  }

  function draw(ctx, toScreen) {
    for (const p of items) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'dot') {
        const s = toScreen(p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flash') {
        const s = toScreen(p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'tracer') {
        const s1 = toScreen(p.x, p.y);
        const s2 = toScreen(p.x2, p.y2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function clear() {
    items = [];
  }

  return { spawnHit, spawnDeath, spawnPickup, spawnMuzzle, spawnTracer, update, draw, clear };
})();
