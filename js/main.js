(() => {
  const K = window.Katana;
  const byId = id => document.getElementById(id);
  const ui = {
    game: byId("game"), arena: byId("arena"), hud: byId("hud"), health: byId("health"),
    ammo: byId("ammo"), wave: byId("wave"), boss: byId("boss"), bossFill: byId("boss-fill"),
    mute: byId("btn-mute"), pause: byId("btn-pause"), stick: byId("stick"),
    dash: byId("btn-dash"), dashMask: byId("dash-mask"), dashCount: byId("dash-count"),
    announcement: byId("announcement"), overlay: byId("overlay"), eyebrow: byId("eyebrow"),
    heading: byId("heading"), description: byId("description"), choices: byId("choices"),
    records: byId("records"), controls: byId("controls"), rotate: byId("rotate"), closeRotate: byId("btn-rotate")
  };
  const ctx = ui.arena.getContext("2d");
  const stickKnob = ui.stick.firstElementChild;
  const recordKey = "katanadash_records_v1";
  const records = { wins: 0, parries: 0, wave: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(recordKey));
    if (saved) {
      for (const key of Object.keys(records)) {
        if (Number.isSafeInteger(saved[key]) && saved[key] >= 0) records[key] = saved[key];
      }
    }
  } catch {
    // Local play still works when browser storage is unavailable.
  }

  let game = null;
  let mode = "home";
  let muted = false;
  let previous = 0;
  let accumulator = 0;
  let dpr = 0;
  let width = 0;
  let height = 0;
  let healthKey = "";
  let ammoKey = "";
  let dashKey = "";
  let lastWave = 0;
  let lastRemaining = -1;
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

  function saveRecord(won = false) {
    if (!game) return;
    const parries = Math.max(records.parries, game.parries);
    const wave = Math.max(records.wave, game.wave);
    if (!won && parries === records.parries && wave === records.wave) return;
    records.parries = parries;
    records.wave = wave;
    if (won) records.wins++;
    try {
      localStorage.setItem(recordKey, JSON.stringify(records));
    } catch {
      // Keep this session's records in memory.
    }
  }

  function recordLine() {
    return `通关 ${records.wins} 次　·　单局最高弹反 ${records.parries} 次　·　最高波次 ${records.wave} / ${K.waves.length}`;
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
    ui.hud.hidden = true;
    ui.dash.hidden = true;
    ui.pause.hidden = mode !== "pause";
    ui.announcement.hidden = true;
    ui.eyebrow.textContent = eyebrow;
    ui.heading.textContent = heading;
    ui.description.textContent = description;
    ui.records.textContent = footer;
    ui.records.hidden = !footer;
    ui.controls.textContent = controls;
    ui.controls.hidden = !controls;
    ui.choices.replaceChildren();
    for (const [name, detail, action] of options) {
      const button = document.createElement("button");
      const title = document.createElement("strong");
      button.type = "button";
      button.className = "choice";
      title.textContent = name;
      button.append(title);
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
    K.audio.music(false, false);
    clearInput();
    const choices = Object.entries(K.weapons).map(([id, w]) => [w.name, w.info, () => {
      game = new K.Game(id, change);
      healthKey = ammoKey = dashKey = "";
      lastWave = 0;
      lastRemaining = -1;
      game.beginWave();
    }]);
    menu("K A T A N A D A S H", "一闪", "暗墨庭院 · 选一把武器，破六重妖阵", choices, recordLine(),
      "WASD / 方向键 / 拖拽移动　·　空格 / Shift 一闪　·　Esc 暂停　·　触屏拖动摇杆");
  }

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
    saveRecord(event === "win");
    clearInput();
    if (event === "wave") {
      announceUntil = game.time + 1.25;
      ui.announcement.textContent = game.wave === K.waves.length ? "终幕 · 赤鬼大将" : `第 ${game.wave} 波`;
      showBattle();
    } else if (event === "blessing") {
      mode = "blessing";
      const choices = game.offer().map(id => [K.blessings[id].name, K.blessings[id].info, () => game.bless(id)]);
      menu(`第 ${game.wave} 波守住了`, "择一祝福", "选定后进入下一波", choices);
    } else {
      mode = "result";
      resultUntil = performance.now() + (event === "win" ? 360 : 270);
    }
  }

  function result() {
    const won = game.phase === "win";
    mode = "settled";
    const heading = won ? "破阵通关" : "阵中折刃";
    const detail = `第 ${game.wave} 波　·　本局弹反 ${game.parries} 次`;
    menu(won ? "赤鬼大将已倒下" : "暗墨庭院", heading, detail,
      [["再战一局", "重新选武器", home]], recordLine());
  }

  function pause() {
    if (mode === "battle") {
      mode = "pause";
      saveRecord();
      clearInput();
      K.audio.music(false, game.wave === K.waves.length);
      ui.pause.textContent = "继续";
      menu(`第 ${game.wave} 波`, "暂停", "", [["继续战斗", "", pause]]);
    } else if (mode === "pause") {
      K.audio.unlock();
      K.audio.music(true, game.wave === K.waves.length);
      accumulator = 0;
      showBattle();
    }
  }

  function updateHud() {
    const p = game.player;
    const health = `${p.hp}/${p.shield}`;
    if (health !== healthKey) {
      healthKey = health;
      ui.health.innerHTML = '<span>❤️</span>'.repeat(p.hp) + '<span class="spent">❤️</span>'.repeat(K.playerRules.health - p.hp) +
        '<span>🛡️</span>'.repeat(p.shield) + '<span class="spent">🛡️</span>'.repeat(K.playerRules.shields - p.shield);
      ui.health.setAttribute("aria-label", `生命 ${p.hp} 格，护盾 ${p.shield} 格`);
    }
    const capacity = game.capacity;
    const ammo = `${p.ammo}/${capacity}`;
    if (ammo !== ammoKey) {
      ammoKey = ammo;
      ui.ammo.innerHTML = '<i class="round"></i>'.repeat(p.ammo) + '<i class="round spent"></i>'.repeat(capacity - p.ammo) +
        `<span id="ammo-label">${p.reload > 0 ? "装弹中" : ammo}</span>`;
    }
    const charges = `${p.charges} / ${game.maxCharges}`;
    if (charges !== dashKey) {
      dashKey = charges;
      ui.dashCount.textContent = charges;
      ui.dash.setAttribute("aria-label", `一闪滑铲，充能 ${charges}`);
    }
    ui.dashMask.style.setProperty("--cooldown", `${p.recharge / K.playerRules.dashCooldown * 100}%`);
    const remaining = game.enemies.length + game.spawns.length;
    if (lastWave !== game.wave || lastRemaining !== remaining) {
      ui.wave.textContent = `第 ${game.wave} / ${K.waves.length} 波 · 妖魔 ${remaining}`;
      lastWave = game.wave;
      lastRemaining = remaining;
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
