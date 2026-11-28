(() => {
  const K = window.Katana;
  const byId = id => document.getElementById(id);
  const ui = {
    game: byId("game"), arena: byId("arena"), hud: byId("hud"), health: byId("health"),
    ammo: byId("ammo"), wave: byId("wave"), boss: byId("boss"), bossFill: byId("boss-fill"),
    magazine: byId("magazine"), ammoLabel: byId("ammo-label"), reloadTrack: byId("reload-track"), reloadFill: byId("reload-fill"),
    intent: byId("intent"), intentRank: byId("intent-rank"), intentFill: byId("intent-fill"), blessings: byId("blessings-bar"),
    mute: byId("btn-mute"), pause: byId("btn-pause"), stick: byId("stick"),
    dash: byId("btn-dash"), dashTitle: byId("dash-title"), dashMask: byId("dash-mask"), dashCount: byId("dash-count"),
    announcement: byId("announcement"), overlay: byId("overlay"), eyebrow: byId("eyebrow"),
    heading: byId("heading"), description: byId("description"), choices: byId("choices"), difficulty: byId("difficulty"),
    reroll: byId("btn-reroll"),
    records: byId("records"), controls: byId("controls"), rotate: byId("rotate"), closeRotate: byId("btn-rotate")
  };
  const ctx = ui.arena.getContext("2d");
  const stickKnob = ui.stick.firstElementChild;
  const recordKey = "katanadash_records_v11";
  const records = { ronin: { wins: 0, parries: 0, wave: 0 }, shura: { wins: 0, parries: 0, wave: 0 } };
  try {
    const saved = JSON.parse(localStorage.getItem(recordKey));
    if (saved) {
      for (const [id, record] of Object.entries(records)) {
        if (!saved[id]) continue;
        for (const key of Object.keys(record)) {
          if (Number.isSafeInteger(saved[id][key]) && saved[id][key] >= 0) record[key] = saved[id][key];
        }
      }
    }
  } catch {
    // Local play still works when browser storage is unavailable.
  }

  let game = null;
  let mode = "home";
  let difficulty = "ronin";
  let muted = false;
  let previous = 0;
  let accumulator = 0;
  let dpr = 0;
  let width = 0;
  let height = 0;
  let healthKey = "";
  let ammoKey = "";
  let dashKey = "";
  let waveKey = "";
  let intentKey = "";
  let blessingWave = 0;
  let announceUntil = 0;
  let resultUntil = 0;
  let dashQueued = false;
  let stickPointer = null;
  let originX = 0;
  let originY = 0;
  let stickX = 0;
  let stickY = 0;
  const keys = new Set();
  const moveKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  const dashKeys = new Set(["Space", "ShiftLeft", "ShiftRight"]);
  const step = 1 / 60;
  const categoryNames = { skill: "剑技", relic: "御守", rune: "铭文", cursed: "妖刀", supply: "补给" };
  const weaponShapes = {
    kunai: '<path d="M28 52 48 29l8-2 23-17-12 26-8 3-23 20z"/><path d="m48 29 11 10m-6-5 26-24M35 52l-5 5" fill="none" stroke="#20343d" stroke-width="2"/><circle cx="25" cy="59" r="6" fill="none" stroke="currentColor" stroke-width="3"/>',
    slash: '<path d="M37 43Q63 37 88 12 78 36 40 48z"/><path d="m14 54 21-10 3 5-21 10zM32 41l5-2 7 13-5 3z"/><path d="M44 45Q69 36 84 18" fill="none" stroke="#577f85" stroke-width="1.5"/>',
    fan: '<path d="M50 58 19 29Q30 9 50 10t31 19z" fill="#bc4d49" stroke="currentColor" stroke-width="2"/><path d="M50 58 28 19m22 39L39 13m11 45V10m0 48 11-45M50 58l22-39" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="50" cy="58" r="3"/>',
    bow: '<path d="M28 7c32 4 50 31 36 54l-6-5C67 38 52 18 29 14Z" fill="#241c29" stroke="currentColor" stroke-width="2"/><path d="m30 10 6 23 26 25M23 50 74 20" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m72 18 13-4-8 11-1-4zM21 45l13-3-7 11-10 2z"/><path d="m55 24-5 5m11 2-5 5" stroke="currentColor" stroke-width="2"/>',
    chain: '<g fill="none" stroke="currentColor" stroke-width="2.3"><ellipse cx="22" cy="52" rx="8" ry="3.5" transform="rotate(-28 22 52)"/><ellipse cx="33" cy="47" rx="8" ry="4" transform="rotate(-28 33 47)"/><ellipse cx="44" cy="43" rx="8" ry="3.5" transform="rotate(-18 44 43)"/><ellipse cx="55" cy="39" rx="8" ry="4" transform="rotate(-30 55 39)"/></g><path d="M57 39Q64 17 90 12 71 23 72 32q6 3 13 0-11 15-24 12z" fill="#9e6dea" stroke="currentColor" stroke-width="1.5"/><path d="m44 13-8 11 8-3-4 13 13-18-8 4 3-7z"/>'
  };

  function saveRecord(won = false) {
    if (!game) return;
    const record = records[game.difficulty];
    const parries = Math.max(record.parries, game.parries);
    const wave = Math.max(record.wave, game.wave);
    if (!won && parries === record.parries && wave === record.wave) return;
    record.parries = parries;
    record.wave = wave;
    if (won) record.wins++;
    try {
      localStorage.setItem(recordKey, JSON.stringify(records));
    } catch {
      // Keep this session's records in memory.
    }
  }

  function recordLine(id) {
    const record = records[id];
    const highest = record.wave > K.waves.length ? `无尽第 ${record.wave} 关` : `${record.wave} / ${K.waves.length}`;
    return `${K.difficulties[id].name}纪录 · 通关 ${record.wins} 次 · 单局最高弹反 ${record.parries} 次 · 最高关卡 ${highest}`;
  }

  function waveLabel() {
    const endless = game.endless && game.wave > K.waves.length;
    return `${endless ? "无尽" : ""}第 ${game.wave} 关`;
  }

  function resize() {
    const pixelRatio = Math.min(3, window.devicePixelRatio || 1);
    const rect = ui.arena.getBoundingClientRect();
    if (width === rect.width && height === rect.height && dpr === pixelRatio) return;
    width = rect.width;
    height = rect.height;
    dpr = pixelRatio;
    ui.arena.width = Math.max(1, Math.round(width * dpr));
    ui.arena.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(ui.arena.width / K.view.w, 0, 0, ui.arena.height / K.view.h, 0, 0);
  }

  function menu(eyebrow, heading, description, options, footer = "", controls = "") {
    ui.overlay.hidden = false;
    ui.overlay.classList.toggle("weapon-select", mode === "home");
    ui.hud.hidden = true;
    ui.dash.hidden = true;
    ui.pause.hidden = mode !== "pause";
    ui.announcement.hidden = true;
    ui.eyebrow.textContent = eyebrow;
    ui.heading.textContent = heading;
    ui.description.textContent = description;
    ui.difficulty.hidden = mode !== "home";
    ui.reroll.hidden = mode !== "blessing";
    ui.records.textContent = footer;
    ui.records.hidden = !footer;
    ui.controls.textContent = controls;
    ui.controls.hidden = !controls;
    ui.choices.replaceChildren();
    for (const [name, detail, action, decoration] of options) {
      const button = document.createElement("button");
      const title = document.createElement("strong");
      button.type = "button";
      button.className = "choice";
      if (decoration?.primary) button.classList.add("endless-choice");
      if (decoration?.weapon) {
        button.classList.add("weapon-card");
        button.innerHTML = `<svg viewBox="0 0 100 68" fill="currentColor" aria-hidden="true" focusable="false">${weaponShapes[decoration.weapon]}</svg>`;
      } else if (decoration?.category) {
        const meta = document.createElement("span");
        const label = document.createElement("span");
        const level = document.createElement("span");
        const badge = document.createElement("i");
        button.classList.add("blessing-card", `reward-${decoration.category}`);
        meta.className = "blessing-meta";
        label.className = "blessing-category";
        label.textContent = categoryNames[decoration.category];
        level.className = "blessing-level";
        level.textContent = decoration.level;
        badge.className = "blessing-badge";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = decoration.badge;
        meta.append(label, level);
        button.append(meta, badge);
      }
      title.textContent = name;
      button.append(title);
      if (decoration?.tag) {
        const tag = document.createElement("span");
        tag.className = "weapon-tag";
        tag.textContent = decoration.tag;
        button.append(tag);
      }
      if (detail) {
        const text = document.createElement("span");
        text.textContent = detail;
        button.append(text);
      }
      button.addEventListener("click", () => {
        K.audio.unlock();
        action();
      });
      ui.choices.append(button);
    }
  }

  function home() {
    mode = "home";
    game = null;
    const stage = K.arena.setStage(1);
    K.audio.music(false, false);
    clearInput();
    const choices = Object.entries(K.weapons).map(([id, w]) => [w.name, w.info, () => {
      game = new K.Game(id, difficulty, change);
      healthKey = ammoKey = dashKey = waveKey = intentKey = "";
      blessingWave = 0;
      game.beginWave();
    }, { weapon: id, tag: w.tag }]);
    menu("K A T A N A D A S H", "一闪", `${stage.name} · 选一把武器，破三幕九阵`, choices, recordLine(difficulty),
      "WASD / 方向键 / 拖拽移动　·　空格 / Shift 一闪　·　Esc 暂停　·　触屏拖动摇杆");
  }

  ui.difficulty.addEventListener("change", () => {
    difficulty = ui.difficulty.querySelector("input:checked").value;
    ui.records.textContent = recordLine(difficulty);
  });

  function showBattle() {
    mode = "battle";
    ui.overlay.hidden = true;
    ui.hud.hidden = false;
    ui.dash.hidden = false;
    ui.pause.hidden = false;
    ui.pause.textContent = "暂停";
    ui.announcement.hidden = game.time >= announceUntil;
    updateHud();
  }

  function change(event) {
    if (event === "boss") {
      const { type } = game.boss;
      const { name } = K.enemies[type];
      announceUntil = game.time + 1.65;
      ui.announcement.textContent = `${game.endless ? "无尽修罗" : game.stage.act} · ${name}！`;
      ui.announcement.classList.remove("reinforcement");
      ui.announcement.hidden = false;
      ui.boss.classList.toggle("hime", type === "hime");
      ui.boss.classList.toggle("miniboss", type === "miniboss");
      ui.boss.firstElementChild.textContent = name;
      return;
    }
    if (event === "reinforcement" || event === "enrage") {
      announceUntil = game.time + (event === "reinforcement" ? 1.25 : 1.65);
      ui.announcement.textContent = event === "reinforcement" ? `第 ${game.round} 阵增援！` : "赤鬼狂化！";
      ui.announcement.classList.toggle("reinforcement", event === "reinforcement");
      ui.announcement.hidden = false;
      if (event === "enrage") {
        ui.boss.classList.add("enraged");
        ui.boss.firstElementChild.textContent = "赤鬼大将 · 狂化";
      }
      return;
    }
    saveRecord(event === "win");
    clearInput();
    if (event === "wave") {
      announceUntil = game.time + 1.25;
      ui.announcement.textContent = `${waveLabel()} · ${game.stage.name}`;
      ui.announcement.classList.remove("reinforcement");
      ui.boss.classList.remove("enraged", "miniboss", "hime");
      showBattle();
    } else if (event === "blessing") {
      mode = "blessing";
      showBlessings(game.offer());
    } else {
      mode = "result";
      resultUntil = performance.now() + (event === "win" ? 360 : 270);
    }
  }

  function showBlessings(offers) {
    const choices = offers.map(id => {
      const { title, icon, category, maxLevel, tiers } = K.blessings[id];
      const current = game.level(id);
      const level = !maxLevel ? "一次性" : current ? `Lv.${current} → Lv.${current + 1}` : "新获得";
      return [title, tiers[current], () => game.bless(id), { badge: icon, category, level }];
    });
    const unlocking = game.endless && game.wave === K.waves.length;
    menu(unlocking ? "无尽修罗" : `${waveLabel()}守住了`, "择一祝福",
      unlocking ? `选定后进入无尽第 ${game.wave + 1} 关` : "选定后进入下一关", choices);
    ui.reroll.textContent = `换一批（剩余 ${game.rerolls}）`;
    ui.reroll.disabled = !game.rerolls;
  }

  ui.reroll.addEventListener("click", () => {
    K.audio.unlock();
    showBlessings(game.reroll());
  });

  function result() {
    const won = game.phase === "win";
    game.iaiFlash = 0;
    game.flash = 0;
    mode = "settled";
    const heading = won ? "破阵通关" : game.endless ? "无尽止步" : "阵中折刃";
    const detail = `${game.rules.name} · ${waveLabel()} · 本局弹反 ${game.parries} 次`;
    const choices = [["再战一局", "重新选难度和武器", home]];
    if (won) choices.unshift(["踏入无尽修罗", "继承本局祝福，继续闯关", () => game.enterEndless(), { primary: true }]);
    menu(won ? "赤鬼大将已倒下" : game.stage.name, heading, detail, choices, recordLine(game.difficulty));
  }

  function pause() {
    if (mode === "battle") {
      mode = "pause";
      saveRecord();
      clearInput();
      K.audio.music(false, game.bossMusic);
      ui.pause.textContent = "继续";
      menu(waveLabel(), "暂停", "", [["继续战斗", "", pause]]);
    } else if (mode === "pause") {
      K.audio.unlock();
      K.audio.music(true, game.bossMusic);
      accumulator = 0;
      showBattle();
    }
  }

  function updateHud() {
    const p = game.player;
    const health = `${p.hp}/${game.maxHealth}/${p.shield}/${game.maxShields}`;
    if (health !== healthKey) {
      healthKey = health;
      ui.health.innerHTML = '<i class="hp-pip" aria-hidden="true"></i>'.repeat(p.hp) +
        '<i class="hp-pip spent" aria-hidden="true"></i>'.repeat(game.maxHealth - p.hp) +
        '<i class="shield-pip" aria-hidden="true"></i>'.repeat(p.shield) +
        '<i class="shield-pip spent" aria-hidden="true"></i>'.repeat(game.maxShields - p.shield);
      ui.health.setAttribute("aria-label", `生命 ${p.hp} 格，护盾 ${p.shield} 格`);
    }
    const capacity = game.capacity;
    const ammo = `${p.ammo}/${capacity}`;
    if (ammo !== ammoKey) {
      ammoKey = ammo;
      ui.magazine.innerHTML = '<i class="round"></i>'.repeat(p.ammo) + '<i class="round spent"></i>'.repeat(capacity - p.ammo);
      ui.reloadTrack.hidden = !p.reload;
      if (!p.reload) ui.reloadFill.style.transform = "";
      ui.magazine.hidden = Boolean(p.reload);
      ui.ammoLabel.textContent = p.reload ? "装弹 0%" : ammo;
    }
    if (p.reload) {
      const progress = 1 - p.reload / game.reloadTime;
      ui.reloadFill.style.transform = `scaleX(${progress})`;
      const label = `装弹 ${Math.floor(progress * 100)}%`;
      if (ui.ammoLabel.textContent !== label) ui.ammoLabel.textContent = label;
    }
    const ready = game.intent === 100;
    const intent = Math.floor(game.intent);
    if (intentKey !== intent) {
      intentKey = intent;
      const rank = ready ? "极" : intent >= 66 ? "影" : intent >= 33 ? "刃" : "凡";
      ui.intentRank.textContent = rank;
      ui.intentFill.style.transform = `scaleX(${intent / 100})`;
      ui.intent.classList.toggle("ready", ready);
      ui.intent.setAttribute("aria-valuenow", intent);
      ui.intent.setAttribute("aria-valuetext", `${rank}，${intent}%`);
    }
    const charges = `${p.charges} / ${game.maxCharges}`;
    const dashState = `${charges}/${ready}`;
    if (dashState !== dashKey) {
      dashKey = dashState;
      ui.dashTitle.textContent = ready ? "真·一闪" : "一闪";
      ui.dash.classList.toggle("ultimate-ready", ready);
      ui.dashCount.textContent = charges;
      ui.dash.setAttribute("aria-label", `${ready ? "真·一闪就绪" : "一闪滑铲"}，充能 ${charges}`);
    }
    if (blessingWave !== game.wave) {
      blessingWave = game.wave;
      ui.blessings.hidden = !game.blessings.size;
      ui.blessings.replaceChildren();
      for (const [id, level] of game.blessings) {
        const { icon, title, category, tiers } = K.blessings[id];
        const badge = document.createElement("span");
        badge.className = `reward-${category}`;
        badge.textContent = icon;
        if (level > 1) {
          const count = document.createElement("small");
          count.textContent = level;
          badge.append(count);
        }
        badge.title = `${title} Lv.${level} · ${tiers[level - 1]}`;
        badge.setAttribute("role", "img");
        badge.setAttribute("aria-label", badge.title);
        ui.blessings.append(badge);
      }
    }
    ui.dashMask.style.setProperty("--cooldown", `${p.recharge / game.dashCooldown * 100}%`);
    const remaining = game.enemies.length + game.spawns.length;
    const wave = `${waveLabel()} · ${game.stage.name} · ${game.round}/${game.rounds.length} 阵 · 妖魔 ${remaining}`;
    if (waveKey !== wave) {
      ui.wave.textContent = wave;
      waveKey = wave;
    }
    ui.boss.hidden = !game.boss || game.boss.hp <= 0;
    if (!ui.boss.hidden) ui.bossFill.style.transform = `scaleX(${game.boss.hp / game.boss.maxHp})`;
    ui.announcement.hidden = game.time >= announceUntil;
  }

  function stopStick() {
    const id = stickPointer;
    stickPointer = null;
    stickX = stickY = 0;
    ui.stick.hidden = true;
    if (id !== null && ui.arena.hasPointerCapture(id)) ui.arena.releasePointerCapture(id);
  }

  function clearInput() {
    keys.clear();
    dashQueued = false;
    if (game) game.player.dashBuffer = 0;
    stopStick();
  }

  function input() {
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const down = keys.has("KeyS") || keys.has("ArrowDown");
    const up = keys.has("KeyW") || keys.has("ArrowUp");
    const x = Number(right) - Number(left) + stickX;
    const y = Number(down) - Number(up) + stickY;
    const length = Math.max(1, Math.hypot(x, y));
    const dash = dashQueued;
    dashQueued = false;
    return { x: x / length, y: y / length, dash };
  }

  ui.arena.addEventListener("pointerdown", event => {
    if (mode !== "battle" || stickPointer !== null || event.button !== 0) return;
    event.preventDefault();
    K.audio.unlock();
    const rect = ui.game.getBoundingClientRect();
    stickPointer = event.pointerId;
    originX = event.clientX;
    originY = event.clientY;
    ui.stick.style.left = `${originX - rect.left}px`;
    ui.stick.style.top = `${originY - rect.top}px`;
    stickKnob.style.transform = "";
    ui.stick.hidden = false;
    ui.arena.setPointerCapture(stickPointer);
  });
  ui.arena.addEventListener("pointermove", event => {
    if (event.pointerId !== stickPointer) return;
    const x = event.clientX - originX;
    const y = event.clientY - originY;
    const radius = Math.max(20, width * .044);
    const length = Math.max(radius, Math.hypot(x, y));
    stickX = x / length;
    stickY = y / length;
    stickKnob.style.transform = `translate(${stickX * radius}px, ${stickY * radius}px)`;
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    ui.arena.addEventListener(name, event => {
      if (event.pointerId === stickPointer) stopStick();
    });
  }
  ui.dash.addEventListener("pointerdown", event => {
    event.preventDefault();
    event.stopPropagation();
    if (event.button === 0 && mode === "battle") {
      K.audio.unlock();
      dashQueued = true;
    }
  });
  ui.dash.addEventListener("click", event => {
    if (event.detail === 0 && mode === "battle") dashQueued = true;
  });
  window.addEventListener("keydown", event => {
    if (event.code === "Escape") {
      event.preventDefault();
      if (!event.repeat) pause();
      return;
    }
    if (mode !== "battle") return;
    if (moveKeys.has(event.code) || dashKeys.has(event.code)) event.preventDefault();
    if (moveKeys.has(event.code)) keys.add(event.code);
    if (dashKeys.has(event.code) && !event.repeat) {
      K.audio.unlock();
      dashQueued = true;
    }
  });
  window.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("blur", clearInput);
  window.addEventListener("pagehide", () => saveRecord());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "battle") pause();
    K.audio.visibility(document.hidden);
    previous = 0;
    accumulator = 0;
  });
  ui.pause.addEventListener("click", pause);
  ui.mute.addEventListener("click", () => {
    muted = !muted;
    K.audio.mute(muted);
    K.audio.unlock();
    ui.mute.setAttribute("aria-pressed", String(muted));
    ui.mute.textContent = muted ? "音效关" : "音效开";
  });
  ui.closeRotate.addEventListener("click", () => { ui.rotate.hidden = true; });

  function frame(now) {
    const elapsed = previous ? Math.min(.05, (now - previous) / 1000) : 0;
    previous = now;
    if (mode === "battle") {
      accumulator += elapsed;
      while (accumulator >= step && mode === "battle") {
        game.update(step, input());
        accumulator -= step;
      }
      if (mode === "battle") updateHud();
    } else {
      accumulator = 0;
      if (mode === "result") {
        if (now >= resultUntil) result();
        else {
          game.time += elapsed;
          for (const fx of game.fx) fx.life = Math.max(0, fx.life - elapsed);
          game.shake = Math.max(0, game.shake - elapsed * 30);
          game.iaiFlash = Math.max(0, game.iaiFlash - elapsed);
          game.flash = Math.max(0, game.flash - elapsed);
        }
      }
    }
    resize();
    K.draw(ctx, game, now / 1000);
    K.audio.tick();
    requestAnimationFrame(frame);
  }

  home();
  resize();
  requestAnimationFrame(frame);
})();
