const Game = (() => {
  let canvas, ctx, mmCanvas, mmCtx;
  let myId = null;
  let latestSnapshot = null;
  let mapSize = 4000;
  let active = false;
  let rafHandle = null;
  let sendTimer = null;

  const camera = { x: 2000, y: 2000 };
  const scale = () => Math.min(canvas.width, canvas.height) / 900;

  const keys = { up: false, down: false, left: false, right: false };
  let aimAngle = 0;
  let firing = false;
  let pendingUseItem = null;
  let pendingReload = false;

  const WEAPON_NAMES = {
    pistol: 'Sidearm', smg: 'Ripline SMG', shotgun: 'Breacher', rifle: 'Vandal Rifle', sniper: 'Longshot',
  };
  const ITEM_NAMES = { bandage: 'Bandage', medkit: 'Med Kit', armor: 'Armor Shard' };
  const LOOT_COLORS = {
    pistol: '#d4d4d4', smg: '#f2b134', shotgun: '#e6495b', rifle: '#4fd6c8', sniper: '#a569bd',
    bandage: '#f2b134', medkit: '#e6495b', armor: '#4a90d9',
  };

  function toScreen(wx, wy) {
    const s = scale();
    return { x: (wx - camera.x) * s + canvas.width / 2, y: (wy - camera.y) * s + canvas.height / 2 };
  }

  function resize() {
    if (!canvas) return;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
  }

  function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    mmCanvas = document.getElementById('minimap-canvas');
    mmCtx = mmCanvas.getContext('2d');
    mmCanvas.width = 200;
    mmCanvas.height = 200;
    window.addEventListener('resize', resize);
    resize();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', () => { firing = true; });
    window.addEventListener('mouseup', () => { firing = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function onKeyDown(e) {
    if (!active) return;
    switch (e.key.toLowerCase()) {
      case 'w': case 'arrowup': keys.up = true; break;
      case 's': case 'arrowdown': keys.down = true; break;
      case 'a': case 'arrowleft': keys.left = true; break;
      case 'd': case 'arrowright': keys.right = true; break;
      case 'r': pendingReload = true; setTimeout(() => { pendingReload = false; }, 180); break;
      case '1': pendingUseItem = 'bandage'; setTimeout(() => { pendingUseItem = null; }, 180); break;
      case '2': pendingUseItem = 'medkit'; setTimeout(() => { pendingUseItem = null; }, 180); break;
      case '3': pendingUseItem = 'armor'; setTimeout(() => { pendingUseItem = null; }, 180); break;
      default: break;
    }
  }

  function onKeyUp(e) {
    switch (e.key.toLowerCase()) {
      case 'w': case 'arrowup': keys.up = false; break;
      case 's': case 'arrowdown': keys.down = false; break;
      case 'a': case 'arrowleft': keys.left = false; break;
      case 'd': case 'arrowright': keys.right = false; break;
      default: break;
    }
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    aimAngle = Math.atan2(my - canvas.height / 2, mx - canvas.width / 2);
  }

  function setIdentity(userId) {
    myId = userId;
  }

  function onMatchStart(data) {
    mapSize = data.mapSize || 4000;
    latestSnapshot = null;
    Particles.clear();
    document.getElementById('killfeed').innerHTML = '';
    document.getElementById('death-overlay').classList.add('hidden');
  }

  function onState(snapshot) {
    latestSnapshot = snapshot;
    processEvents(snapshot.events || []);
  }

  function processEvents(events) {
    const feed = document.getElementById('killfeed');
    for (const ev of events) {
      if (ev.type === 'shot') {
        const from = toScreen(ev.x, ev.y);
        Particles.spawnMuzzle(ev.x, ev.y, ev.pellets[0]?.angle ?? 0);
        for (const pellet of ev.pellets) {
          const ex = ev.x + Math.cos(pellet.angle) * pellet.length;
          const ey = ev.y + Math.sin(pellet.angle) * pellet.length;
          Particles.spawnTracer(ev.x, ev.y, ex, ey, pellet.hit);
          if (pellet.hit) Particles.spawnHit(ex, ey);
        }
      } else if (ev.type === 'kill') {
        let text;
        if (ev.cause === 'win') text = `👑 ${ev.winnerName} won the match!`;
        else if (ev.cause === 'blight') text = `☠ ${ev.victimName} was consumed by the Blight`;
        else text = `⚔ ${ev.killerName} eliminated ${ev.victimName}`;
        const entry = document.createElement('div');
        entry.className = 'kill-entry';
        entry.textContent = text;
        feed.prepend(entry);
        while (feed.children.length > 6) feed.removeChild(feed.lastChild);
        setTimeout(() => entry.remove(), 6000);
        if (ev.victimId === myId) showDeathOverlay(ev.killerName);
      } else if (ev.type === 'pickup' && ev.playerId === myId) {
        // handled visually via inventory update; no extra toast needed
      }
    }
  }

  function showDeathOverlay(killerName) {
    const overlay = document.getElementById('death-overlay');
    document.getElementById('death-sub').textContent = killerName ? `Eliminated by ${killerName}` : 'Consumed by the Blight';
    overlay.classList.remove('hidden');
  }

  function myPlayer() {
    if (!latestSnapshot) return null;
    return latestSnapshot.players.find((p) => p.id === myId) || null;
  }

  function sendInput() {
    if (!active || !Net.socket) return;
    Net.socket.emit('input', {
      up: keys.up, down: keys.down, left: keys.left, right: keys.right,
      angle: aimAngle, firing, reload: pendingReload, useItem: pendingUseItem,
    });
  }

  function start() {
    active = true;
    resize();
    Particles.clear();
    document.getElementById('death-overlay').classList.add('hidden');
    sendTimer = setInterval(sendInput, 50);
    loop();
  }

  function stop() {
    active = false;
    if (sendTimer) clearInterval(sendTimer);
    if (rafHandle) cancelAnimationFrame(rafHandle);
    keys.up = keys.down = keys.left = keys.right = false;
    firing = false;
  }

  let lastFrame = performance.now();

  function loop() {
    if (!active) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    Particles.update(dt);
    render();
    updateHud();
    rafHandle = requestAnimationFrame(loop);
  }

  function render() {
    ctx.fillStyle = '#1b2417';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!latestSnapshot) return;

    const me = myPlayer();
    if (me) {
      camera.x += (me.x - camera.x) * 0.25;
      camera.y += (me.y - camera.y) * 0.25;
    }

    drawGrid();
    drawZone(latestSnapshot.zone);
    for (const l of latestSnapshot.loot) drawLoot(l);
    for (const p of latestSnapshot.players) if (p.alive) drawPlayer(p);
    Particles.draw(ctx, toScreen);
    drawZoneVignette(latestSnapshot.zone, me);
    drawMinimap(latestSnapshot);
  }

  function drawGrid() {
    const s = scale();
    const step = 200 * s;
    const offX = (-camera.x * s) % step;
    const offY = (-camera.y * s) % step;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offX; x < canvas.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); }
    for (let y = offY; y < canvas.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(230,73,91,0.5)';
    ctx.lineWidth = 3;
    const tl = toScreen(0, 0);
    const br = toScreen(mapSize, mapSize);
    ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  }

  function drawZone(zone) {
    const c = toScreen(zone.x, zone.y);
    const r = zone.radius * scale();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(120, 40, 160, 0.22)';
    ctx.fill('evenodd');
    ctx.restore();

    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = zone.shrinking ? '#c04fd6' : 'rgba(196,120,230,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawZoneVignette(zone, me) {
    if (!me) return;
    const d = Math.hypot(me.x - zone.x, me.y - zone.y);
    if (d > zone.radius) {
      const grad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.height * 0.25,
        canvas.width / 2, canvas.height / 2, canvas.height * 0.7,
      );
      grad.addColorStop(0, 'rgba(160,40,200,0)');
      grad.addColorStop(1, 'rgba(160,40,200,0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function drawLoot(loot) {
    const s = toScreen(loot.x, loot.y);
    if (s.x < -20 || s.x > canvas.width + 20 || s.y < -20 || s.y > canvas.height + 20) return;
    const color = LOOT_COLORS[loot.itemId] || '#fff';
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    if (loot.kind === 'weapon') {
      ctx.beginPath();
      ctx.rect(s.x - 9, s.y - 5, 18, 10);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawPattern(cx, cy, radius, skin) {
    const { primary, secondary, pattern } = skin;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = secondary;
    if (pattern === 'ring') {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
      ctx.lineWidth = radius * 0.35;
      ctx.strokeStyle = secondary;
      ctx.stroke();
    } else if (pattern === 'split') {
      ctx.fillRect(cx, cy - radius, radius, radius * 2);
    } else if (pattern === 'dotted') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * radius * 0.55, cy + Math.sin(a) * radius * 0.55, radius * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pattern === 'spike') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? radius : radius * 0.5;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  function drawPlayer(p) {
    const s = toScreen(p.x, p.y);
    const radius = 22 * scale();
    const skin = SKINS_DATA.get(p.skin);

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radius + 14, 0);
    ctx.stroke();
    ctx.restore();

    drawPattern(s.x, s.y, radius, skin);

    if (p.usingItem) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.9, false);
      ctx.strokeStyle = '#4fd6c8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (p.protected) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,215,90,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const barW = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(s.x - barW / 2, s.y - radius - 16, barW, 5);
    ctx.fillStyle = '#e6495b';
    ctx.fillRect(s.x - barW / 2, s.y - radius - 16, barW * (p.health / 100), 5);
    if (p.armor > 0) {
      ctx.fillStyle = '#4a90d9';
      ctx.fillRect(s.x - barW / 2, s.y - radius - 10, barW * (p.armor / 100), 3);
    }

    ctx.fillStyle = p.id === myId ? '#4fd6c8' : '#eef2f7';
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, s.x, s.y - radius - 22);
  }

  function drawMinimap(snapshot) {
    mmCtx.clearRect(0, 0, mmCanvas.width, mmCanvas.height);
    mmCtx.fillStyle = 'rgba(20,26,20,0.9)';
    mmCtx.fillRect(0, 0, mmCanvas.width, mmCanvas.height);
    const mscale = mmCanvas.width / mapSize;

    const zc = { x: snapshot.zone.x * mscale, y: snapshot.zone.y * mscale };
    mmCtx.beginPath();
    mmCtx.arc(zc.x, zc.y, snapshot.zone.radius * mscale, 0, Math.PI * 2);
    mmCtx.strokeStyle = '#c04fd6';
    mmCtx.lineWidth = 1.5;
    mmCtx.stroke();

    for (const p of snapshot.players) {
      if (!p.alive) continue;
      mmCtx.beginPath();
      mmCtx.arc(p.x * mscale, p.y * mscale, p.id === myId ? 4 : 2.5, 0, Math.PI * 2);
      mmCtx.fillStyle = p.id === myId ? '#4fd6c8' : '#e6495b';
      mmCtx.fill();
    }
  }

  function updateHud() {
    const me = myPlayer();
    const zoneTimer = document.getElementById('zone-timer');
    if (latestSnapshot) {
      zoneTimer.textContent = latestSnapshot.zone.shrinking ? '⚠ THE BLIGHT IS ADVANCING' : '✓ SAFE ZONE HOLDING';
      zoneTimer.classList.toggle('danger', latestSnapshot.zone.shrinking);
      document.getElementById('alive-count').textContent = latestSnapshot.players.filter((p) => p.alive).length;
    }
    if (!me) return;

    document.getElementById('health-fill').style.width = `${me.health}%`;
    document.getElementById('health-label').textContent = Math.ceil(me.health);
    document.getElementById('armor-fill').style.width = `${me.armor}%`;
    document.getElementById('armor-label').textContent = Math.ceil(me.armor);

    const weaponSlot = document.getElementById('weapon-slot');
    const ammoLabel = document.getElementById('ammo-label');
    if (me.weapon) {
      weaponSlot.textContent = WEAPON_NAMES[me.weapon] || me.weapon;
      ammoLabel.textContent = me.reloading ? 'Reloading…' : `${me.ammo} in mag`;
    } else {
      weaponSlot.textContent = 'No Weapon — find a loot drop';
      ammoLabel.textContent = '';
    }

    const row = document.getElementById('consumables-row');
    row.innerHTML = '';
    for (const [id, count] of Object.entries(me.inventory)) {
      const pill = document.createElement('div');
      pill.className = 'consumable-pill' + (me.usingItem === id ? ' active' : '');
      pill.textContent = `${ITEM_NAMES[id]} x${count}`;
      row.appendChild(pill);
    }
  }

  return { init, setIdentity, onMatchStart, onState, start, stop, resize };
})();
