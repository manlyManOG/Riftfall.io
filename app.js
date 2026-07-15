(() => {
  let profile = null;
  let passData = null;
  let lobbyCountdownEndsAt = null;
  let lobbyTicker = null;

  const $ = (id) => document.getElementById(id);

  function showScreen(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    $(`screen-${name}`).classList.add('active');
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  // ---------- Auth ----------

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach((f) => f.classList.remove('active'));
      btn.classList.add('active');
      $(`form-${btn.dataset.tab}`).classList.add('active');
      $('auth-error').textContent = '';
    });
  });

  $('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('auth-error').textContent = '';
    try {
      const data = await Net.api('POST', '/api/auth/login', {
        username: $('login-username').value.trim(),
        password: $('login-password').value,
      });
      onAuthSuccess(data);
    } catch (err) {
      $('auth-error').textContent = err.message;
    }
  });

  $('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('auth-error').textContent = '';
    try {
      const data = await Net.api('POST', '/api/auth/register', {
        username: $('register-username').value.trim(),
        password: $('register-password').value,
      });
      onAuthSuccess(data);
    } catch (err) {
      $('auth-error').textContent = err.message;
    }
  });

  function onAuthSuccess(data) {
    Net.setToken(data.token);
    profile = data.profile;
    Game.setIdentity(profile.id);
    initSocket();
    showScreen('menu');
    renderAll();
  }

  $('btn-logout').addEventListener('click', () => {
    Net.socket?.emit('leave_match');
    Net.disconnectSocket();
    Net.setToken(null);
    profile = null;
    showScreen('auth');
  });

  // ---------- Socket lifecycle ----------

  let socketInitialized = false;

  function initSocket() {
    const socket = Net.connectSocket();
    if (socketInitialized) return;
    socketInitialized = true;

    socket.on('join_denied', (data) => {
      toast(data.reason);
      $('btn-play').disabled = false;
      $('btn-play').textContent = 'DROP IN';
    });

    socket.on('lobby_status', (data) => {
      lobbyCountdownEndsAt = data.countdownEndsAt;
      updateLobbyStatus();
    });

    socket.on('match_start', (data) => {
      showScreen('game');
      Game.onMatchStart(data);
      Game.start();
      $('btn-play').disabled = false;
      $('btn-play').textContent = 'DROP IN';
    });

    socket.on('state', (snapshot) => {
      Game.onState(snapshot);
    });

    socket.on('match_end', (data) => {
      Game.stop();
      showResults(data);
    });

    socket.on('profile', (data) => {
      profile = data.profile;
      renderAll();
    });

    socket.on('connect_error', () => {
      toast('Connection issue — reconnecting…');
    });
  }

  // ---------- Menu tabs ----------

  document.querySelectorAll('.menu-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.menu-tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.menu-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`menu-${btn.dataset.menu}`).classList.add('active');
      if (btn.dataset.menu === 'shop') loadShop();
      if (btn.dataset.menu === 'pass') loadPass();
    });
  });

  // ---------- Play ----------

  $('btn-play').addEventListener('click', () => {
    $('btn-play').disabled = true;
    $('btn-play').textContent = 'Joining…';
    Net.connectSocket().emit('join_match');
  });

  function updateLobbyStatus() {
    const el = $('lobby-status');
    if (!lobbyCountdownEndsAt) {
      el.textContent = '';
      return;
    }
    const remaining = Math.max(0, Math.ceil((lobbyCountdownEndsAt - Date.now()) / 1000));
    el.textContent = `Match starting in ${remaining}s…`;
  }
  lobbyTicker = setInterval(updateLobbyStatus, 500);

  // ---------- Results ----------

  function showResults(data) {
    $('results-title').textContent = data.yourPlacement === 1 ? '🏆 Victory!' : 'Match Results';
    $('results-placement').textContent = `Placed #${data.yourPlacement} of ${data.totalPlayers} • ${data.yourKills} eliminations`;
    $('results-xp').textContent = data.xpGained;
    $('results-coins').textContent = data.coinsGained;
    const list = $('results-list');
    list.innerHTML = '';
    for (const r of data.results.slice(0, 10)) {
      const li = document.createElement('li');
      li.textContent = `#${r.placement} ${r.name}${r.isBot ? '' : ''} — ${r.kills} kills`;
      if (r.id === profile.id) li.classList.add('you');
      list.appendChild(li);
    }
    showScreen('results');
    refreshProfile();
  }

  $('btn-back-menu').addEventListener('click', () => {
    Net.socket?.emit('leave_match');
    showScreen('menu');
  });

  async function refreshProfile() {
    try {
      const data = await Net.api('GET', '/api/profile/me');
      profile = data.profile;
      renderAll();
    } catch {
      // token may have expired; ignore, user will notice on next action
    }
  }

  // ---------- Rendering ----------

  function renderAll() {
    if (!profile) return;
    $('stat-coins').textContent = profile.coins;
    $('stat-level').textContent = profile.level;
    $('stat-username').textContent = profile.username;

    $('home-username').textContent = profile.username;
    $('home-wins').textContent = profile.wins;
    $('home-elims').textContent = profile.eliminations;
    $('home-matches').textContent = profile.matchesPlayed;
    $('home-xp-fill').style.width = `${Math.min(100, (profile.xp / profile.xpToNext) * 100)}%`;
    $('home-xp-label').textContent = `${profile.xp} / ${profile.xpToNext} XP`;

    const skin = SKINS_DATA.get(profile.equippedSkin);
    $('home-avatar').style.background = `radial-gradient(circle at 35% 30%, ${skin.secondary}, ${skin.primary})`;

    renderInventory();
  }

  function skinCard({ skin, owned, price, onAction, actionLabel, actionDisabled, equipped }) {
    const card = document.createElement('div');
    card.className = 'skin-card' + (equipped ? ' equipped' : '');
    const rarityColor = SKINS_DATA.rarityColor[skin.rarity];
    card.innerHTML = `
      ${equipped ? '<span class="equipped-tag">EQUIPPED</span>' : ''}
      <div class="swatch" style="background:radial-gradient(circle at 35% 30%, ${skin.secondary}, ${skin.primary})"></div>
      <div class="name">${skin.name}</div>
      <div class="rarity" style="color:${rarityColor}">${skin.rarity}</div>
    `;
    const btn = document.createElement('button');
    btn.className = 'btn small ' + (actionDisabled ? 'ghost' : 'primary');
    btn.textContent = actionLabel;
    btn.disabled = actionDisabled;
    btn.addEventListener('click', onAction);
    card.appendChild(btn);
    return card;
  }

  function renderInventory() {
    const grid = $('inventory-grid');
    grid.innerHTML = '';
    for (const skinId of profile.ownedSkins) {
      const skin = SKINS_DATA.get(skinId);
      const equipped = profile.equippedSkin === skinId;
      grid.appendChild(skinCard({
        skin, owned: true, equipped,
        actionLabel: equipped ? 'Equipped' : 'Equip',
        actionDisabled: equipped,
        onAction: async () => {
          try {
            const data = await Net.api('POST', '/api/profile/equip', { skinId });
            profile = data.profile;
            renderAll();
            toast(`Equipped ${skin.name}`);
          } catch (err) { toast(err.message); }
        },
      }));
    }
  }

  async function loadShop() {
    const grid = $('shop-grid');
    grid.innerHTML = '<p class="muted">Loading…</p>';
    try {
      const rotation = await Net.api('GET', '/api/shop/rotation');
      $('shop-refresh').textContent = `refreshes ${new Date(rotation.refreshesAt).toLocaleDateString(undefined, { weekday: 'long' })}`;
      grid.innerHTML = '';
      for (const item of rotation.items) {
        const skin = SKINS_DATA.get(item.id);
        const owned = profile.ownedSkins.includes(item.id);
        grid.appendChild(skinCard({
          skin, owned,
          actionLabel: owned ? 'Owned' : `Buy — 🪙${item.price}`,
          actionDisabled: owned || profile.coins < item.price,
          onAction: async () => {
            try {
              const data = await Net.api('POST', '/api/shop/purchase', { skinId: item.id });
              profile = data.profile;
              renderAll();
              loadShop();
              toast(`Purchased ${skin.name}!`);
            } catch (err) { toast(err.message); }
          },
        }));
      }
    } catch (err) {
      grid.innerHTML = `<p class="error-text">${err.message}</p>`;
    }
  }

  async function loadPass() {
    const track = $('pass-track');
    track.innerHTML = '<p class="muted">Loading…</p>';
    try {
      passData = await Net.api('GET', '/api/pass/');
      profile = passData.profile;
      renderAll();
      const p = profile.pass;
      $('pass-season').textContent = p.season;
      $('pass-tier-label').textContent = `Tier ${p.tier} / ${p.tierCount}${p.xpForNextTier !== null ? ` — ${p.xp} / ${p.xpForNextTier} XP` : ' — MAX'}`;
      const prevReq = p.tier > 0 ? passData.tiers[p.tier - 1].xpRequired : 0;
      const nextReq = p.xpForNextTier ?? prevReq;
      const frac = nextReq > prevReq ? (p.xp - prevReq) / (nextReq - prevReq) : 1;
      $('pass-bar-fill').style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;

      const unlockBtn = $('btn-unlock-premium');
      unlockBtn.textContent = p.premium ? 'Premium Track Unlocked' : `Unlock Premium — 🪙${p.premiumUnlockCost}`;
      unlockBtn.disabled = p.premium || profile.coins < p.premiumUnlockCost;
      unlockBtn.onclick = async () => {
        try {
          const data = await Net.api('POST', '/api/pass/unlock-premium');
          profile = data.profile;
          renderAll();
          loadPass();
          toast('Premium track unlocked!');
        } catch (err) { toast(err.message); }
      };

      track.innerHTML = '';
      for (const tierDef of passData.tiers) {
        track.appendChild(buildPassTile(tierDef, 'free', p));
        track.appendChild(buildPassTile(tierDef, 'premium', p));
      }
    } catch (err) {
      track.innerHTML = `<p class="error-text">${err.message}</p>`;
    }
  }

  function rewardLabel(reward) {
    if (!reward) return { icon: '—', label: 'No reward' };
    if (reward.type === 'coins') return { icon: '🪙', label: `${reward.amount} Coins` };
    const skin = SKINS_DATA.get(reward.skinId);
    return { icon: '👕', label: skin.name };
  }

  function buildPassTile(tierDef, track, passStatus) {
    const reward = tierDef[track];
    const { icon, label } = rewardLabel(reward);
    const reached = passStatus.tier >= tierDef.tier;
    const locked = track === 'premium' && !passStatus.premium;
    const claimKey = `${track}:${tierDef.tier}`;
    const claimed = passStatus.claimed.includes(claimKey);

    const tile = document.createElement('div');
    tile.className = 'pass-tile ' + track + (reached && !locked ? '' : ' locked') + (claimed ? ' claimed' : '');
    tile.innerHTML = `
      <div class="tier-num">TIER ${tierDef.tier} · ${track.toUpperCase()}</div>
      <div class="reward-icon">${icon}</div>
      <div class="reward-label">${label}</div>
    `;
    if (reward) {
      const btn = document.createElement('button');
      btn.className = 'btn small primary';
      if (claimed) { btn.textContent = 'Claimed'; btn.disabled = true; }
      else if (locked) { btn.textContent = 'Locked'; btn.disabled = true; }
      else if (!reached) { btn.textContent = 'Not Reached'; btn.disabled = true; }
      else { btn.textContent = 'Claim'; }
      btn.disabled = btn.disabled || claimed || locked || !reached;
      btn.addEventListener('click', async () => {
        try {
          const data = await Net.api('POST', '/api/pass/claim', { tier: tierDef.tier, track });
          profile = data.profile;
          renderAll();
          loadPass();
          toast(`Claimed ${label}!`);
        } catch (err) { toast(err.message); }
      });
      tile.appendChild(btn);
    }
    return tile;
  }

  // ---------- Boot ----------

  async function boot() {
    Game.init();
    const token = Net.getToken();
    if (!token) {
      showScreen('auth');
      return;
    }
    try {
      const data = await Net.api('GET', '/api/profile/me');
      profile = data.profile;
      Game.setIdentity(profile.id);
      initSocket();
      showScreen('menu');
      renderAll();
    } catch {
      Net.setToken(null);
      showScreen('auth');
    }
  }

  boot();
})();
