/**
 * Dropzone Royale — original Linux-native battle royale (canvas).
 * Inspired by battle-royale design (drop / loot / zone / last standing).
 * Not affiliated with PUBG, Krafton, Bluehole, or Valve.
 */
(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mmap = document.getElementById('minimap');
  const mctx = mmap.getContext('2d');

  const MAP = 4200;
  const BOTS = 48;
  const WEAPONS = {
    fists: { name: 'Fists', dmg: 12, range: 420, mag: 0, reload: 0, spread: 42, auto: false, spread: 0 },
    pistol: { name: 'Sidearm', dmg: 18, rate: 280, mag: 12, reload: 1.2, range: 420, auto: false, spread: 0.04 },
    smg: { name: 'SMG', dmg: 12, rate: 90, mag: 30, reload: 1.6, range: 380, auto: true, spread: 0.08 },
    ar: { name: 'Assault Rifle', dmg: 22, rate: 130, mag: 30, reload: 2.0, range: 620, auto: true, spread: 0.05 },
    sniper: { name: 'Marksman', dmg: 55, rate: 900, mag: 5, reload: 2.4, range: 900, auto: false, spread: 0.01 },
    shotgun: { name: 'Shotgun', dmg: 14, rate: 700, mag: 6, reload: 2.2, range: 180, auto: false, spread: 0.18, pellets: 6 },
  };

  const state = {
    scene: 'menu',
    players: [],
    loot: [],
    bullets: [],
    particles: [],
    zone: { cx: MAP / 2, cy: MAP / 2, r: MAP * 0.48, tr: MAP * 0.48, tcx: MAP / 2, tcy: MAP / 2 },
    zonePhase: 0,
    zoneTimer: 45,
    zoneMoving: false,
    plane: null,
    dropping: true,
    time: 0,
    msg: '',
    msgT: 0,
    cam: { x: 0, y: 0 },
    keys: {},
    mouse: { x: 0, y: 0, down: false, wx: 0, wy: 0 },
    pointerLocked: false,
  };

  let dpr = 1;
  let last = 0;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function angTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = innerWidth, h = innerHeight;
    canvas.width = (w * dpr) | 0;
    canvas.height = (h * dpr) | 0;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makePlayer(opts) {
    return {
      id: opts.id,
      name: opts.name || 'Player',
      x: opts.x, y: opts.y,
      vx: 0, vy: 0,
      ang: 0,
      hp: 100, armor: 0,
      speed: opts.bot ? 145 : 165,
      bot: !!opts.bot,
      dead: false,
      kills: 0,
      inv: {
        weapons: [null, null, null],
        slot: 0,
        ammo: { pistol: 24, smg: 60, ar: 60, sniper: 10, shotgun: 12 },
        meds: 2,
        boost: 1,
      },
      mag: 0,
      reloadT: 0,
      fireCd: 0,
      healT: 0,
      ai: { t: 0, target: null, state: 'loot' },
      color: opts.bot ? pick(['#c07070', '#70a0c0', '#c0a070', '#a070c0', '#70c0a0']) : '#5dff9a',
      dropY: opts.dropY || 0,
      parachuting: !!opts.parachuting,
    };
  }

  function giveWeapon(p, id) {
    const empty = p.inv.weapons.findIndex(w => !w);
    const slot = empty >= 0 ? empty : p.inv.slot;
    p.inv.weapons[slot] = id;
    p.inv.slot = slot;
    p.mag = WEAPONS[id].mag;
  }

  function currentWeapon(p) {
    const id = p.inv.weapons[p.inv.slot];
    return id ? WEAPONS[id] : WEAPONS.fists;
  }

  function spawnLoot() {
    state.loot = [];
    const towns = [
      [800, 900], [2000, 700], [3200, 1000], [900, 2200], [2100, 2100],
      [3400, 2300], [700, 3400], [2000, 3500], [3300, 3400], [1500, 1500],
      [2800, 1600], [1600, 2800], [2500, 2800],
    ];
    for (const [tx, ty] of towns) {
      const n = 8 + (Math.random() * 10) | 0;
      for (let i = 0; i < n; i++) {
        const kind = Math.random();
        let type, id;
        if (kind < 0.45) {
          type = 'weapon';
          id = pick(['pistol', 'smg', 'ar', 'ar', 'sniper', 'shotgun']);
        } else if (kind < 0.7) {
          type = 'ammo';
          id = pick(['pistol', 'smg', 'ar', 'sniper', 'shotgun']);
        } else if (kind < 0.85) {
          type = 'armor';
          id = Math.random() < 0.5 ? 50 : 100;
        } else {
          type = 'heal';
          id = Math.random() < 0.6 ? 'med' : 'boost';
        }
        state.loot.push({
          x: tx + rand(-180, 180),
          y: ty + rand(-180, 180),
          type, id, taken: false,
        });
      }
    }
    // random field loot
    for (let i = 0; i < 80; i++) {
      state.loot.push({
        x: rand(200, MAP - 200), y: rand(200, MAP - 200),
        type: pick(['weapon', 'ammo', 'heal', 'armor']),
        id: pick(['pistol', 'smg', 'ar', 'med', 'boost', 50]),
        taken: false,
      });
      if (state.loot[state.loot.length - 1].type === 'weapon') {
        state.loot[state.loot.length - 1].id = pick(['pistol', 'smg', 'ar', 'shotgun']);
      }
    }
  }

  function startMatch() {
    state.players = [];
    state.bullets = [];
    state.particles = [];
    state.zone = { cx: MAP / 2, cy: MAP / 2, r: MAP * 0.48, tr: MAP * 0.48, tcx: MAP / 2, tcy: MAP / 2 };
    state.zonePhase = 0;
    state.zoneTimer = 40;
    state.zoneMoving = false;
    state.dropping = true;
    state.time = 0;
    spawnLoot();

    const startX = rand(400, MAP - 400);
    const startY = 200;
    state.plane = { x: startX, y: startY, vx: 220, vy: 180, path: 0 };

    const player = makePlayer({
      id: 'you', name: 'You', x: startX, y: startY,
      parachuting: true, dropY: 0,
    });
    giveWeapon(player, 'pistol');
    player.mag = 12;
    state.players.push(player);

    for (let i = 0; i < BOTS; i++) {
      const bx = startX + rand(-80, 80);
      const by = startY + rand(-40, 40);
      const bot = makePlayer({
        id: 'b' + i, name: 'Rival ' + (i + 1),
        x: bx, y: by, bot: true, parachuting: true,
      });
      if (Math.random() < 0.3) giveWeapon(bot, pick(['pistol', 'smg']));
      state.players.push(bot);
    }

    document.getElementById('menus').classList.remove('open');
    document.getElementById('hud').classList.remove('hidden');
    state.scene = 'play';
    toast('PLANE INBOUND — SPACE to jump', 3);
  }

  function toast(m, t) {
    state.msg = m;
    state.msgT = t;
    document.getElementById('msg').textContent = m;
  }

  function nextZone() {
    state.zonePhase++;
    const shrink = [0.72, 0.65, 0.6, 0.55, 0.5, 0.45];
    const f = shrink[Math.min(state.zonePhase - 1, shrink.length - 1)] || 0.4;
    state.zone.tr = Math.max(80, state.zone.r * f);
    const maxOff = state.zone.r - state.zone.tr;
    state.zone.tcx = clamp(state.zone.cx + rand(-maxOff, maxOff), state.zone.tr + 50, MAP - state.zone.tr - 50);
    state.zone.tcy = clamp(state.zone.cy + rand(-maxOff, maxOff), state.zone.tr + 50, MAP - state.zone.tr - 50);
    state.zoneMoving = true;
    state.zoneTimer = 25 + state.zonePhase * 2;
    toast('ZONE SHRINKING', 2);
  }

  function pickupNearest(p) {
    let best = null, bd = 48;
    for (const L of state.loot) {
      if (L.taken) continue;
      const d = dist(p.x, p.y, L.x, L.y);
      if (d < bd) { bd = d; best = L; }
    }
    if (!best) return;
    best.taken = true;
    if (best.type === 'weapon') {
      giveWeapon(p, best.id);
      toast(WEAPONS[best.id].name.toUpperCase(), 1.2);
    } else if (best.type === 'ammo') {
      const key = typeof best.id === 'string' ? best.id : 'ar';
      p.inv.ammo[key] = (p.inv.ammo[key] || 0) + 30;
      toast('AMMO +30', 1);
    } else if (best.type === 'armor') {
      p.armor = Math.max(p.armor, best.id === 100 ? 100 : 50);
      toast('ARMOR', 1);
    } else if (best.type === 'heal') {
      if (best.id === 'boost') p.inv.boost++;
      else p.inv.meds++;
      toast(best.id === 'boost' ? 'BOOST' : 'MEDKIT', 1);
    }
  }

  function fire(p) {
    if (p.dead || p.parachuting || p.reloadT > 0 || p.healT > 0 || p.fireCd > 0) return;
    const w = currentWeapon(p);
    const wid = p.inv.weapons[p.inv.slot];
    if (wid && p.mag <= 0) {
      startReload(p);
      return;
    }
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      const a = p.ang + spread;
      state.bullets.push({
        x: p.x + Math.cos(a) * 22,
        y: p.y + Math.sin(a) * 22,
        vx: Math.cos(a) * 900,
        vy: Math.sin(a) * 900,
        life: w.range / 900,
        dmg: w.dmg,
        owner: p.id,
        team: p.bot ? 1 : 0,
      });
    }
    if (wid) p.mag--;
    p.fireCd = w.rate / 1000;
    // muzzle flash particle
    state.particles.push({
      x: p.x + Math.cos(p.ang) * 24, y: p.y + Math.sin(p.ang) * 24,
      vx: 0, vy: 0, life: 0.06, color: '#ffee88', r: 6,
    });
  }

  function startReload(p) {
    const wid = p.inv.weapons[p.inv.slot];
    if (!wid || p.reloadT > 0) return;
    const w = WEAPONS[wid];
    if ((p.inv.ammo[wid] || 0) <= 0 && p.mag <= 0) return;
    p.reloadT = w.reload;
  }

  function finishReload(p) {
    const wid = p.inv.weapons[p.inv.slot];
    if (!wid) return;
    const w = WEAPONS[wid];
    const need = w.mag - p.mag;
    const have = p.inv.ammo[wid] || 0;
    const take = Math.min(need, have);
    p.mag += take;
    p.inv.ammo[wid] = have - take;
  }

  function damage(p, dmg, killer) {
    if (p.dead) return;
    let left = dmg;
    if (p.armor > 0) {
      const soak = Math.min(p.armor, left * 0.55);
      p.armor -= soak;
      left -= soak * 0.7;
    }
    p.hp -= left;
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      if (killer && killer !== p) {
        killer.kills++;
        // drop loot
        if (p.inv.weapons[0]) {
          state.loot.push({ x: p.x, y: p.y, type: 'weapon', id: p.inv.weapons[0], taken: false });
        }
      }
      state.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.4, color: '#ff4444', r: 18 });
      if (!p.bot) endMatch(false);
    }
  }

  function endMatch(won) {
    state.scene = 'result';
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menus').classList.add('open');
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-result').classList.add('active');
    const me = state.players[0];
    const alive = state.players.filter(p => !p.dead).length;
    if (won) {
      document.getElementById('result-title').textContent = 'WINNER WINNER';
      document.getElementById('result-detail').textContent =
        'Last standing. Kills: ' + me.kills + ' · You conquered the dropzone.';
    } else {
      document.getElementById('result-title').textContent = 'ELIMINATED';
      document.getElementById('result-detail').textContent =
        'Place #' + alive + ' · Kills: ' + me.kills + ' · The zone remembers.';
    }
  }

  function updateAI(p, dt) {
    if (p.dead) return;
    p.ai.t -= dt;
    const me = state.players[0];

    // zone flee
    const zd = dist(p.x, p.y, state.zone.cx, state.zone.cy);
    if (zd > state.zone.r - 40) {
      p.ang = angTo(p.x, p.y, state.zone.cx, state.zone.cy);
      p.vx = Math.cos(p.ang) * p.speed;
      p.vy = Math.sin(p.ang) * p.speed;
      return;
    }

    // find threats / loot
    let threat = null, td = 520;
    for (const o of state.players) {
      if (o === p || o.dead || o.parachuting) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < td) { td = d; threat = o; }
    }

    if (threat && td < 480) {
      p.ang = angTo(p.x, p.y, threat.x, threat.y);
      if (td > 220) {
        p.vx = Math.cos(p.ang) * p.speed * 0.9;
        p.vy = Math.sin(p.ang) * p.speed * 0.9;
      } else if (td < 100) {
        p.vx = -Math.cos(p.ang) * p.speed * 0.7;
        p.vy = -Math.sin(p.ang) * p.speed * 0.7;
      } else {
        p.vx *= 0.85; p.vy *= 0.85;
      }
      if (!p.inv.weapons[p.inv.slot] && p.inv.weapons.some(Boolean)) {
        p.inv.slot = p.inv.weapons.findIndex(Boolean);
      }
      if (Math.random() < 0.04) fire(p);
      else if (td < 350 && Math.random() < 0.08) fire(p);
      return;
    }

    // loot
    let L = null, ld = 400;
    for (const item of state.loot) {
      if (item.taken) continue;
      const d = dist(p.x, p.y, item.x, item.y);
      if (d < ld) { ld = d; L = item; }
    }
    if (L) {
      p.ang = angTo(p.x, p.y, L.x, L.y);
      p.vx = Math.cos(p.ang) * p.speed;
      p.vy = Math.sin(p.ang) * p.speed;
      if (ld < 40) pickupNearest(p);
    } else {
      if (p.ai.t <= 0) {
        p.ang = rand(0, Math.PI * 2);
        p.ai.t = rand(1, 3);
      }
      p.vx = Math.cos(p.ang) * p.speed * 0.6;
      p.vy = Math.sin(p.ang) * p.speed * 0.6;
    }
  }

  function updatePlayer(p, dt) {
    if (p.dead) return;

    if (p.parachuting) {
      if (state.plane && !p.bot && !state.keys[' ']) {
        p.x = state.plane.x;
        p.y = state.plane.y;
      } else if (p.bot && state.plane && Math.random() > 0.012 && state.plane.path < 0.85) {
        p.x = state.plane.x + rand(-30, 30);
        p.y = state.plane.y + rand(-30, 30);
      } else {
        // jumped
        p.parachuting = false;
        p.x += rand(-20, 20);
        p.y += rand(-20, 20);
        if (!p.bot) toast('TOUCHDOWN — loot up', 2);
      }
      return;
    }

    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) finishReload(p);
    }
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.healT > 0) {
      p.healT -= dt;
      if (p.healT <= 0) {
        p.hp = Math.min(100, p.hp + 40);
        toast('HEALED', 0.8);
      }
    }

    // blue zone
    const zd = dist(p.x, p.y, state.zone.cx, state.zone.cy);
    if (zd > state.zone.r) {
      const tick = (8 + state.zonePhase * 3) * dt;
      damage(p, tick, null);
    }

    if (p.bot) {
      updateAI(p, dt);
    } else {
      let ix = 0, iy = 0;
      if (state.keys['w'] || state.keys['arrowup']) iy -= 1;
      if (state.keys['s'] || state.keys['arrowdown']) iy += 1;
      if (state.keys['a'] || state.keys['arrowleft']) ix -= 1;
      if (state.keys['d'] || state.keys['arrowright']) ix += 1;
      const len = Math.hypot(ix, iy) || 1;
      p.vx = (ix / len) * p.speed;
      p.vy = (iy / len) * p.speed;
      p.ang = angTo(p.x, p.y, state.mouse.wx, state.mouse.wy);

      if (state.mouse.down) {
        const w = currentWeapon(p);
        if (w.auto || !p._shot) fire(p);
        p._shot = true;
      } else p._shot = false;

      if (state.keys['e']) { pickupNearest(p); state.keys['e'] = false; }
      if (state.keys['r']) { startReload(p); state.keys['r'] = false; }
      if (state.keys['f'] || state.keys['q']) {
        if (p.inv.meds > 0 && p.healT <= 0 && p.hp < 100) {
          p.inv.meds--;
          p.healT = 2.5;
          toast('USING MEDKIT…', 2);
        }
        state.keys['f'] = state.keys['q'] = false;
      }
      for (let s = 1; s <= 3; s++) {
        if (state.keys[String(s)]) {
          p.inv.slot = s - 1;
          const wid = p.inv.weapons[p.inv.slot];
          if (wid) p.mag = Math.min(p.mag, WEAPONS[wid].mag);
          state.keys[String(s)] = false;
        }
      }
    }

    p.x = clamp(p.x + p.vx * dt, 20, MAP - 20);
    p.y = clamp(p.y + p.vy * dt, 20, MAP - 20);
  }

  function update(dt) {
    if (state.scene !== 'play') return;
    state.time += dt;
    if (state.msgT > 0) {
      state.msgT -= dt;
      if (state.msgT <= 0) document.getElementById('msg').textContent = '';
    }

    // plane
    if (state.plane && state.dropping) {
      state.plane.x += state.plane.vx * dt;
      state.plane.y += state.plane.vy * dt;
      state.plane.path += dt * 0.08;
      if (state.plane.path > 1.1) {
        state.dropping = false;
        for (const p of state.players) {
          if (p.parachuting) {
            p.parachuting = false;
            p.x = clamp(state.plane.x + rand(-100, 100), 50, MAP - 50);
            p.y = clamp(state.plane.y + rand(-100, 100), 50, MAP - 50);
          }
        }
        state.plane = null;
        toast('ALL SQUADS DROPPED', 2);
      }
    }

    // zone
    state.zoneTimer -= dt;
    if (state.zoneTimer <= 0 && !state.zoneMoving) nextZone();
    if (state.zoneMoving) {
      state.zone.cx = lerp(state.zone.cx, state.zone.tcx, dt * 0.15);
      state.zone.cy = lerp(state.zone.cy, state.zone.tcy, dt * 0.15);
      state.zone.r = lerp(state.zone.r, state.zone.tr, dt * 0.15);
      if (Math.abs(state.zone.r - state.zone.tr) < 2) {
        state.zone.r = state.zone.tr;
        state.zone.cx = state.zone.tcx;
        state.zone.cy = state.zone.tcy;
        state.zoneMoving = false;
        state.zoneTimer = 30;
        toast('ZONE STABLE', 1.5);
      }
    }

    for (const p of state.players) updatePlayer(p, dt);

    // bullets
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      for (const p of state.players) {
        if (p.dead || p.parachuting || p.id === b.owner) continue;
        if (dist(b.x, b.y, p.x, p.y) < 16) {
          const killer = state.players.find(x => x.id === b.owner);
          damage(p, b.dmg, killer);
          b.life = 0;
          state.particles.push({ x: p.x, y: p.y, vx: rand(-40, 40), vy: rand(-40, 40), life: 0.25, color: '#ff8866', r: 4 });
          break;
        }
      }
    }
    state.bullets = state.bullets.filter(b => b.life > 0);
    for (const pt of state.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    }
    state.particles = state.particles.filter(pt => pt.life > 0);

    // win check
    const alive = state.players.filter(p => !p.dead);
    if (alive.length === 1 && alive[0].id === 'you') endMatch(true);
    else if (alive.length === 0) endMatch(false);

    // camera
    const me = state.players[0];
    const vw = innerWidth, vh = innerHeight;
    state.cam.x = clamp(me.x - vw / 2, 0, MAP - vw);
    state.cam.y = clamp(me.y - vh / 2, 0, MAP - vh);
    state.mouse.wx = state.mouse.x + state.cam.x;
    state.mouse.wy = state.mouse.y + state.cam.y;

    // hud
    document.getElementById('alive-n').textContent = alive.length;
    document.getElementById('kills').textContent = me.kills;
    document.getElementById('zone-sec').textContent = state.zoneMoving
      ? 'MOVING' : Math.ceil(Math.max(0, state.zoneTimer)) + 's';
    document.getElementById('hp-fill').style.width = clamp(me.hp, 0, 100) + '%';
    document.getElementById('armor-fill').style.width = clamp(me.armor, 0, 100) + '%';
    const w = currentWeapon(me);
    const wid = me.inv.weapons[me.inv.slot];
    document.getElementById('weapon').textContent = w.name + (me.reloadT > 0 ? ' (reload)' : '');
    document.getElementById('ammo').textContent = wid
      ? me.mag + ' / ' + (me.inv.ammo[wid] || 0) + ' · Meds ' + me.inv.meds
      : 'Meds ' + me.inv.meds;
  }

  function lerp(a, b, t) { return a + (b - a) * Math.min(1, t); }

  function drawTerrain() {
    const vw = innerWidth, vh = innerHeight;
    // grass base
    ctx.fillStyle = '#2d5a3a';
    ctx.fillRect(state.cam.x, state.cam.y, vw, vh);

    // grid fields
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    const gs = 120;
    const x0 = Math.floor(state.cam.x / gs) * gs;
    const y0 = Math.floor(state.cam.y / gs) * gs;
    for (let x = x0; x < state.cam.x + vw + gs; x += gs) {
      ctx.beginPath(); ctx.moveTo(x, state.cam.y); ctx.lineTo(x, state.cam.y + vh); ctx.stroke();
    }
    for (let y = y0; y < state.cam.y + vh + gs; y += gs) {
      ctx.beginPath(); ctx.moveTo(state.cam.x, y); ctx.lineTo(state.cam.x + vw, y); ctx.stroke();
    }

    // towns
    const towns = [
      [800, 900], [2000, 700], [3200, 1000], [900, 2200], [2100, 2100],
      [3400, 2300], [700, 3400], [2000, 3500], [3300, 3400],
    ];
    for (const [tx, ty] of towns) {
      if (tx < state.cam.x - 200 || ty < state.cam.y - 200 ||
          tx > state.cam.x + vw + 200 || ty > state.cam.y + vh + 200) continue;
      ctx.fillStyle = '#3a4a42';
      ctx.fillRect(tx - 160, ty - 140, 320, 280);
      ctx.fillStyle = '#5a5040';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(tx - 140 + (i % 3) * 100, ty - 120 + ((i / 3) | 0) * 120, 70, 90);
      }
      ctx.fillStyle = 'rgba(200,200,160,0.15)';
      ctx.font = '12px sans-serif';
      ctx.fillText('DZ-' + ((tx + ty) % 99), tx - 20, ty - 150);
    }

    // roads
    ctx.strokeStyle = '#4a4a40';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, MAP / 2);
    ctx.lineTo(MAP, MAP / 2);
    ctx.moveTo(MAP / 2, 0);
    ctx.lineTo(MAP / 2, MAP);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,200,0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 20]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function draw() {
    const vw = innerWidth, vh = innerHeight;
    if (state.scene !== 'play') {
      ctx.fillStyle = '#0c1410';
      ctx.fillRect(0, 0, vw, vh);
      return;
    }

    ctx.save();
    ctx.translate(-state.cam.x, -state.cam.y);
    drawTerrain();

    // zone fill outside - simplified ring
    ctx.beginPath();
    ctx.rect(state.cam.x - 10, state.cam.y - 10, vw + 20, vh + 20);
    ctx.arc(state.zone.cx, state.zone.cy, state.zone.r, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(40, 80, 200, 0.28)';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(120, 180, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.zone.cx, state.zone.cy, state.zone.r, 0, Math.PI * 2);
    ctx.stroke();
    if (state.zoneMoving || state.zone.tr < state.zone.r - 5) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(state.zone.tcx, state.zone.tcy, state.zone.tr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // loot
    for (const L of state.loot) {
      if (L.taken) continue;
      if (L.x < state.cam.x - 20 || L.y < state.cam.y - 20 ||
          L.x > state.cam.x + vw + 20 || L.y > state.cam.y + vh + 20) continue;
      ctx.fillStyle = L.type === 'weapon' ? '#e8b84a' : L.type === 'armor' ? '#7ab0ff' : L.type === 'ammo' ? '#c0c0c0' : '#5dff9a';
      ctx.beginPath();
      ctx.arc(L.x, L.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // bullets
    ctx.fillStyle = '#ffe080';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // players
    for (const p of state.players) {
      if (p.dead) continue;
      if (p.x < state.cam.x - 40 || p.y < state.cam.y - 40 ||
          p.x > state.cam.x + vw + 40 || p.y > state.cam.y + vh + 40) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      // body
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      // gun
      ctx.fillStyle = '#222';
      ctx.fillRect(8, -3, 22, 6);
      // dir
      ctx.fillStyle = '#fff';
      ctx.fillRect(4, -2, 8, 4);
      ctx.restore();
      if (!p.bot) {
        ctx.strokeStyle = '#5dff9a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p.parachuting) {
        ctx.strokeStyle = '#ccc';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 20, 16, Math.PI, 0);
        ctx.stroke();
      }
    }

    // plane
    if (state.plane) {
      const pl = state.plane;
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(Math.atan2(pl.vy, pl.vx));
      ctx.fillStyle = '#d0d8e0';
      ctx.fillRect(-30, -8, 60, 16);
      ctx.fillRect(10, -22, 8, 44);
      ctx.restore();
    }

    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life * 3, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    drawMinimap();
  }

  function drawMinimap() {
    const s = 160 / MAP;
    mctx.fillStyle = '#1a3020';
    mctx.fillRect(0, 0, 160, 160);
    mctx.strokeStyle = '#6af';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(state.zone.cx * s, state.zone.cy * s, state.zone.r * s, 0, Math.PI * 2);
    mctx.stroke();
    mctx.strokeStyle = '#fff';
    mctx.beginPath();
    mctx.arc(state.zone.tcx * s, state.zone.tcy * s, state.zone.tr * s, 0, Math.PI * 2);
    mctx.stroke();
    for (const p of state.players) {
      if (p.dead) continue;
      mctx.fillStyle = p.bot ? '#f66' : '#0f0';
      mctx.fillRect(p.x * s - 1.5, p.y * s - 1.5, 3, 3);
    }
  }

  function frame(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    dt = Math.min(dt, 0.05);
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // input
  window.addEventListener('keydown', e => {
    state.keys[e.key.toLowerCase()] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  });
  window.addEventListener('keyup', e => { state.keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - r.left;
    state.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', e => {
    if (e.button === 0) state.mouse.down = true;
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) state.mouse.down = false;
  });

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + id).classList.add('active');
    document.getElementById('menus').classList.add('open');
    document.getElementById('hud').classList.add('hidden');
    state.scene = 'menu';
  }

  document.getElementById('btn-play').onclick = () => startMatch();
  document.getElementById('btn-howto').onclick = () => show('howto');
  document.getElementById('btn-back').onclick = () => show('title');
  document.getElementById('btn-again').onclick = () => startMatch();
  document.getElementById('btn-menu').onclick = () => show('title');

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
