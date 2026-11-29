(() => {
  const K = window.Katana;
  const byId = id => document.getElementById(id);
  const webPlay = location.protocol === "https:" || location.protocol === "http:";
  if (webPlay) document.head.append(byId("web-manifest").content.cloneNode(true));
  const ui = {
    game: byId("game"), arena: byId("arena"), hud: byId("hud"), health: byId("health"),
    ammo: byId("ammo"), wavePlace: byId("wave-place"), waveMode: byId("wave-mode"), boss: byId("boss"), bossFill: byId("boss-fill"),
    bossPosture: byId("boss-posture"), swordStyle: byId("sword-style"), styleBonus: byId("style-bonus"),
    synergyStrip: byId("synergy-strip"), synergyNotice: byId("synergy-notice"),
    magazine: byId("magazine"), ammoLabel: byId("ammo-label"), reloadTrack: byId("reload-track"), reloadFill: byId("reload-fill"),
    intent: byId("intent"), intentRank: byId("intent-rank"), intentFill: byId("intent-fill"), blessings: byId("blessings-bar"),
    soulHud: byId("soul-hud"), forge: byId("forge-bar"), forgeBalance: byId("forge-balance"),
    mute: byId("btn-mute"), pause: byId("btn-pause"), full: byId("btn-full"), stick: byId("stick"),
    dash: byId("btn-dash"), dashTitle: byId("dash-title"), dashCount: byId("dash-count"),
    meleePad: byId("melee-pad"), slash: byId("btn-slash"), slashCharge: byId("slash-charge"), slashAim: byId("slash-aim"),
    meleeDash: byId("btn-melee-dash"), meleeDashTitle: byId("melee-dash-title"), meleeDashCount: byId("melee-dash-count"),
    dialogue: byId("story-dialogue"), epigraph: byId("camp-epigraph"), routeMap: byId("route-map"),
    pacts: byId("pact-strip"), ending: byId("ending-scroll"),
    announcement: byId("announcement"), overlay: byId("overlay"), eyebrow: byId("eyebrow"),
    heading: byId("heading"), description: byId("description"), choices: byId("choices"), difficulty: byId("difficulty"),
    panel: byId("panel"), collection: byId("collection-panel"), homeTools: byId("home-tools"),
    dojoButton: byId("btn-dojo"), codexButton: byId("btn-codex"),
    runSelect: byId("run-select"), heroes: byId("hero-select"), heroDetail: byId("hero-detail"),
    challengeBanner: byId("challenge-banner"), challengeStatus: byId("challenge-status"), free: byId("btn-free"),
    reroll: byId("btn-reroll"), campTea: byId("camp-tea"), campActions: byId("camp-actions"), depart: byId("camp-depart"),
    journey: byId("journey-bar"), slots: byId("slot-strip"), quest: byId("main-quest"),
    records: byId("records"), controls: byId("controls"), rotate: byId("rotate"), closeRotate: byId("btn-rotate"),
    sealButton: byId("btn-seals"), sealGrid: byId("seal-grid"), sealToast: byId("seal-toast"),
    poster: byId("poster-modal"), posterImage: byId("poster-image"), posterDownload: byId("poster-download"),
    posterClose: byId("poster-close")
  };
  const ctx = ui.arena.getContext("2d");
  const stickKnob = ui.stick.firstElementChild;
  const touchScreen = window.matchMedia("(any-pointer: coarse)");
  const smallScreen = window.matchMedia("(max-width: 960px)");
  let usedTouch = false;
  const recordKey = "katanadash_records_v11";
  const dailyRecordKey = "katanadash_daily_v20";
  const sealKey = "katanadash_seals_v16";
  const dojoKey = "katanadash_dojo_v23";
  const codexKey = "katanadash_codex_v23";
  const records = { ronin: { wins: 0, parries: 0, wave: 0 }, shura: { wins: 0, parries: 0, wave: 0 } };
  const dailyRecords = new Map();
  const seals = new Set();
  const clearedWeapons = new Set();
  const swordSaintWeapons = new Set();
  const crimsonMoonWeapons = new Set();
  const slainBosses = new Set();
  const generals = Object.values(K.journey).filter(chapter => chapter.boss);
  const sealNotices = [];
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
  try {
    const saved = JSON.parse(localStorage.getItem(sealKey));
    if (Array.isArray(saved?.seals)) {
      for (const id of saved.seals) if (Object.hasOwn(K.seals, id)) seals.add(id);
    }
    if (Array.isArray(saved?.clearedWeapons)) {
      for (const id of saved.clearedWeapons) if (Object.hasOwn(K.weapons, id)) clearedWeapons.add(id);
    }
    if (Array.isArray(saved?.swordSaintWeapons)) {
      for (const id of saved.swordSaintWeapons) if (Object.hasOwn(K.weapons, id)) swordSaintWeapons.add(id);
    }
    if (Array.isArray(saved?.crimsonMoonWeapons)) {
      for (const id of saved.crimsonMoonWeapons) if (Object.hasOwn(K.weapons, id)) crimsonMoonWeapons.add(id);
    }
    if (Array.isArray(saved?.slainBosses)) {
      for (const { boss } of generals) if (saved.slainBosses.includes(boss)) slainBosses.add(boss);
    }
  } catch {
    // The seal collection remains usable for this session.
  }

  function readSave(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? {};
    } catch {
      return {};
    }
  }

  function writeSave(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Progress remains available for this session.
    }
  }

  const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
  const dojoBalance = value => Number.isInteger(value) ? K.clamp(value, 0, 999999) : 0;
  const savedDojo = readSave(dojoKey);
  const dojo = { honor: dojoBalance(savedDojo.honor), spent: 0, perks: {}, pure: savedDojo.pure === true };
  for (const [id, { costs }] of Object.entries(K.dojoPerks)) {
    const level = Math.min(costs.length, count(savedDojo.perks?.[id]));
    if (level) dojo.perks[id] = level;
    dojo.spent += costs.slice(0, level).reduce((total, cost) => total + cost, 0);
  }
  dojo.spent = dojoBalance(dojo.spent);

  function saveDojo() {
    dojo.honor = dojoBalance(dojo.honor);
    dojo.spent = dojoBalance(dojo.spent);
    writeSave(dojoKey, dojo);
  }

  const codex = { seen: {}, kills: {}, souls: {}, clears: {} };
  mergeCodex(readSave(codexKey));
  const legacyProgress = readSave("katanadash_progress");
  const legacyBosses = legacyProgress.progress?.bosses ?? legacyProgress.bosses;
  let codexDirty = false;
  for (const { boss } of generals) {
    const legacySlain = Array.isArray(legacyBosses) ? legacyBosses.includes(boss) : legacyBosses?.[boss];
    if ((slainBosses.has(boss) || legacySlain) && !codex.kills[boss]) {
      codex.seen[boss] = true;
      codex.kills[boss] = 1;
      codexDirty = true;
    }
  }

  function mergeCodex(saved) {
    for (const id of K.codexOrder) {
      const kills = Math.max(codex.kills[id] ?? 0, count(saved.kills?.[id]));
      if (kills) codex.kills[id] = kills;
      if (kills || saved.seen?.[id] === true) codex.seen[id] = true;
    }
    for (const [id, card] of Object.entries(K.soulCards)) {
      const level = Math.min(3, count(saved.souls?.[id]));
      if (card.slot && level > (codex.souls[id] ?? 0)) codex.souls[id] = level;
    }
    for (const hero of Object.keys(K.heroes)) {
      for (const weapon of Object.keys(K.weapons)) {
        const id = `${hero}:${weapon}`;
        const rank = saved.clears?.[id];
        if (rank === "shura" || (rank === "ronin" && !codex.clears[id])) codex.clears[id] = rank;
      }
    }
  }

  function flushCodex() {
    if (!codexDirty) return;
    mergeCodex(readSave(codexKey));
    writeSave(codexKey, codex);
    codexDirty = false;
  }

  function queueCodexSave() {
    if (codexDirty) return;
    codexDirty = true;
    queueMicrotask(flushCodex);
  }

  flushCodex();
  window.addEventListener("pagehide", flushCodex);

  let game = null;
  let idleStage;
  let mode = "home";
  let friend = readChallenge();
  let difficulty = friend?.difficulty ?? "ronin";
  let heroId = friend?.hero ?? "ronin_hero";
  let shareSeed;
  let muted = false;
  let previous = 0;
  let accumulator = 0;
  let dpr = 0;
  let width = 0;
  let height = 0;
  let healthKey = "";
  let ammoKey = "";
  let dashKey = "";
  let lastDashReadyEffect = null;
  let waveKey = "";
  let intentKey = "";
  let slotWave = 0;
  let soulCount = -1;
  let announceUntil = 0;
  let resultUntil = 0;
  let posterTrigger = null;
  let sealNoticeActive = false;
  let dashQueued = false;
  let dashPressTimer = 0;
  let stickPointer = null;
  let bladePointer = null;
  let mouseAim = null;
  let slashSource = null;
  let slashPointer = null;
  let slashOriginX = 0, slashOriginY = 0;
  let slashAim = null;
  let originX = 0;
  let originY = 0;
  let stickRadius = 32;
  let stickX = 0;
  let stickY = 0;
  const keys = new Set();
  const moveKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  const dashKeys = new Set(["Space", "ShiftLeft", "ShiftRight"]);
  const meleeControls = "近战兵器：左键/J 轻点挥斩削弹，长按松手放蓄力绝技";
  const step = 1 / 60;
  const soulCategories = Object.entries(K.soulSlots);
  const forgeButtons = Object.entries(K.forges).map(([id, rule]) => {
    const button = document.createElement("button");
    const label = document.createElement("span");
    const price = document.createElement("small");
    button.type = "button";
    button.title = rule.detail;
    button.append(label, price);
    button.addEventListener("click", () => {
      K.audio.unlock();
      game.forge(id);
      updateForge();
    });
    ui.forge.insertBefore(button, ui.campTea);
    return { id, rule, button, label, price };
  });
  const weaponShapes = {
    katana: '<path d="M34 46C56 37 75 23 90 9c-4 14-25 34-52 43z" fill="#bacad9"/><path d="M36 48C62 38 83 21 90 9c-4 14-25 34-52 43z"/><path d="m12 57 21-12 4 7-21 12z" fill="#51425a" stroke="#be9270"/><path d="m30 42 5-3 8 14-5 3z" fill="#e0b078"/><path d="m17 55 4 5m1-8 4 5m1-8 4 5" stroke="#e0b078"/>',
    nodachi: '<path d="M26 49C50 36 77 21 96 4c-4 15-34 38-66 53z" fill="#e5c084"/><path d="M29 52C53 40 78 23 96 4c-4 15-34 38-66 53z"/><path d="m4 60 22-14 5 8-22 14z" fill="#593a36" stroke="#c79460"/><path d="m11 57 4 6m1-9 4 6m1-9 4 6" stroke="#e7bb77"/><path d="m22 44 6-4 10 17-7 3z" fill="#e2ad62"/>',
    wakizashi: '<g stroke-linejoin="round"><path d="m51 34 17-18 12 7-23 18zM47 34 30 17l-12 6 23 18z" fill="#362839" stroke="#e8a0ab"/><path d="M20 56C33 51 47 39 57 31l5 6C46 54 30 60 20 56zm60 0C67 51 53 39 43 31l-5 6C54 54 70 60 80 56z"/><path d="m54 28 10 11m-28 0 10-11" stroke="#ffd093" stroke-width="4"/><path d="m66 20 8 6m-48 0 8-6" stroke="#e8a0ab" stroke-width="2"/></g>',
    kunai: '<path d="M28 52 48 29l8-2 23-17-12 26-8 3-23 20z"/><path d="m48 29 11 10m-6-5 26-24M35 52l-5 5" fill="none" stroke="#20343d" stroke-width="2"/><circle cx="25" cy="59" r="6" fill="none" stroke="currentColor" stroke-width="3"/>',
    slash: '<path d="M37 43Q63 37 88 12 78 36 40 48z"/><path d="m14 54 21-10 3 5-21 10zM32 41l5-2 7 13-5 3z"/><path d="M44 45Q69 36 84 18" fill="none" stroke="#577f85" stroke-width="1.5"/>',
    fan: '<path d="M50 58 19 29Q30 9 50 10t31 19z" fill="#bc4d49" stroke="currentColor" stroke-width="2"/><path d="M50 58 28 19m22 39L39 13m11 45V10m0 48 11-45M50 58l22-39" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="50" cy="58" r="3"/>',
    bow: '<path d="M28 7c32 4 50 31 36 54l-6-5C67 38 52 18 29 14Z" fill="#241c29" stroke="currentColor" stroke-width="2"/><path d="m30 10 6 23 26 25M23 50 74 20" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m72 18 13-4-8 11-1-4zM21 45l13-3-7 11-10 2z"/><path d="m55 24-5 5m11 2-5 5" stroke="currentColor" stroke-width="2"/>',
    chain: '<g fill="none" stroke="currentColor" stroke-width="2.3"><ellipse cx="22" cy="52" rx="8" ry="3.5" transform="rotate(-28 22 52)"/><ellipse cx="33" cy="47" rx="8" ry="4" transform="rotate(-28 33 47)"/><ellipse cx="44" cy="43" rx="8" ry="3.5" transform="rotate(-18 44 43)"/><ellipse cx="55" cy="39" rx="8" ry="4" transform="rotate(-30 55 39)"/></g><path d="M57 39Q64 17 90 12 71 23 72 32q6 3 13 0-11 15-24 12z" fill="#9e6dea" stroke="currentColor" stroke-width="1.5"/><path d="m44 13-8 11 8-3-4 13 13-18-8 4 3-7z"/>'
  };

  function saveRecord(won = false) {
    if (!game) return;
    if (game.trial) {
      const date = game.trial.date;
      const record = dailyRecord(date);
      record.wave = Math.max(record.wave, game.wave);
      record.parries = Math.max(record.parries, game.parries);
      try {
        localStorage.setItem(`${dailyRecordKey}_${date}`, JSON.stringify(record));
      } catch {
        // Keep this session's trial records in memory.
      }
      return;
    }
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

  function dailyRecord(date) {
    const record = dailyRecords.get(date) ?? { wave: 0, parries: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem(`${dailyRecordKey}_${date}`));
      for (const key of Object.keys(record)) {
        if (Number.isSafeInteger(saved?.[key])) record[key] = Math.max(record[key], saved[key]);
      }
    } catch {
      // Keep this session's trial records in memory.
    }
    dailyRecords.set(date, record);
    return record;
  }

  function dailyRecordLine(date) {
    const { wave, parries } = dailyRecord(date);
    return `${date} 试炼纪录 · 最高关卡 ${wave || "—"} · 单局最高弹反 ${parries} 次`;
  }

  function readChallenge() {
    const params = new URLSearchParams(location.search);
    const hero = params.get("hero");
    const weapon = params.get("weapon");
    const difficulty = params.get("diff");
    const digits = params.get("seed");
    if (!Object.hasOwn(K.heroes, hero) || !Object.hasOwn(K.weapons, weapon) ||
      !Object.hasOwn(K.difficulties, difficulty) || !/^\d{1,10}$/.test(digits) || Number(digits) > 0xffffffff) return null;
    const seed = Number(digits);
    const date = params.get("day");
    if (date !== null) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const [year, month, day] = date.split("-").map(Number);
      if (!year) return null;
      const calendar = new Date(year, month - 1, day);
      if (year < 100) calendar.setFullYear(year);
      if (calendar.getFullYear() !== year || calendar.getMonth() !== month - 1 || calendar.getDate() !== day) return null;
    }
    const trial = date ? [K.dailyTrial(date), K.dailyTrial(date, true)].find(candidate =>
      candidate.seed === seed && candidate.hero === hero && candidate.weapon === weapon &&
      candidate.difficulty === difficulty) ?? null : null;
    return { hero, weapon, difficulty, seed, trial };
  }

  function saveSeals() {
    try {
      localStorage.setItem(sealKey, JSON.stringify({
        seals: [...seals], clearedWeapons: [...clearedWeapons],
        swordSaintWeapons: [...swordSaintWeapons], crimsonMoonWeapons: [...crimsonMoonWeapons], slainBosses: [...slainBosses]
      }));
    } catch {
      // Keep this session's seal progress in memory.
    }
  }

  function nextSealNotice() {
    sealNoticeActive = Boolean(sealNotices.length);
    if (!sealNotices.length) return;
    const seal = K.seals[sealNotices.shift()];
    ui.sealToast.firstElementChild.textContent = seal.stamp;
    ui.sealToast.lastElementChild.textContent = `印章解锁 · ${seal.title}`;
    ui.sealToast.hidden = false;
    setTimeout(() => {
      ui.sealToast.hidden = true;
      requestAnimationFrame(() => requestAnimationFrame(nextSealNotice));
    }, 2200);
  }

  function unlockSeal(id) {
    if (seals.has(id)) return;
    seals.add(id);
    saveSeals();
    sealNotices.push(id);
    if (!sealNoticeActive) nextSealNotice();
  }

  function restoreRecordSeals() {
    const { ronin, shura } = records;
    const count = seals.size;
    if (Math.max(ronin.parries, shura.parries) >= 20) seals.add("parry_master");
    if (swordSaintWeapons.size >= 5 || crimsonMoonWeapons.size >= 5) seals.add("all_weapons");
    const bossCount = slainBosses.size;
    const reached = Math.max(ronin.wave, shura.wave);
    for (const [wave, chapter] of Object.entries(K.journey)) {
      if (chapter.boss && Number(wave) < K.waves.length &&
          (ronin.wins || shura.wins || reached > Number(wave))) slainBosses.add(chapter.boss);
    }
    if (seals.size !== count || slainBosses.size !== bossCount) saveSeals();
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
    if (!rect.width || !rect.height) return;
    const viewChanged = width !== rect.width || height !== rect.height;
    if (!viewChanged && dpr === pixelRatio) return;
    if (viewChanged) {
      width = rect.width;
      height = rect.height;
      const aspect = width / height;
      if (aspect >= 1) {
        K.view.w = K.clamp(540 * aspect, 640, 1180);
        K.view.h = K.view.w / aspect;
      } else {
        K.view.h = K.clamp(560 / aspect, 640, 1080);
        K.view.w = K.view.h * aspect;
      }
      stopStick();
      if (game) game.updateCamera(1);
    }
    dpr = pixelRatio;
    ui.arena.width = Math.max(1, Math.round(width * dpr));
    ui.arena.height = Math.max(1, Math.round(height * dpr));
    // Correct backing pixel rounding so world units stay square in CSS pixels.
    ctx.setTransform(ui.arena.width / K.view.w, 0, 0, ui.arena.height / K.view.h, 0, 0);
  }

  let dialogueTimer;
  function dismissDialogue() {
    clearTimeout(dialogueTimer);
    ui.dialogue.hidden = true;
  }

  function showDialogue(speaker, line, duration = 5200) {
    dismissDialogue();
    ui.dialogue.firstElementChild.textContent = speaker;
    ui.dialogue.lastElementChild.textContent = line;
    ui.dialogue.hidden = false;
    dialogueTimer = setTimeout(dismissDialogue, duration);
  }
  ui.dialogue.addEventListener("click", dismissDialogue);

  function updatePacts() {
    const visible = mode === "blessing" || mode === "pause";
    ui.pacts.hidden = !visible || (!game.pacts.size && !game.talismanGuard);
    ui.pacts.replaceChildren();
    if (ui.pacts.hidden) return;
    for (const id of game.pacts) {
      const mark = document.createElement("span");
      const pact = K.cursedPacts[id];
      mark.textContent = pact.name + " · " + pact.detail;
      ui.pacts.append(mark);
    }
    if (game.talismanGuard) {
      const mark = document.createElement("span");
      mark.textContent = "破月灵符 · 可抵挡下一次生命伤害";
      ui.pacts.append(mark);
    }
  }

  function updateJourney() {
    ui.journey.replaceChildren();
    if (game.endless) {
      ui.journey.textContent = `无尽修罗 · 第 ${Math.max(K.waves.length + 1, game.wave)} 关`;
      return;
    }
    const current = game.wave + Number(mode === "blessing" || mode === "interlude" || mode === "story");
    for (let wave = 1; wave <= K.waves.length; wave++) {
      const chapter = K.journey[wave];
      const node = document.createElement("span");
      node.className = "journey-node";
      node.textContent = chapter?.mark || wave;
      node.classList.toggle("passed", wave < current);
      node.classList.toggle("current", wave === current);
      node.classList.toggle("general", Boolean(chapter?.boss));
      if (wave === current) node.setAttribute("aria-current", "step");
      const state = wave < current ? "，已通过" : wave === current ? "，当前" : "";
      node.setAttribute("aria-label", `第 ${wave} 关${chapter?.boss ? ` · ${K.enemies[chapter.boss].name}` : ""}${state}`);
      if (wave > 1 && (wave - 1) % 3 === 0) node.classList.add("act-start");
      ui.journey.append(node);
    }
  }

  function updateSynergyBadges() {
    ui.synergyStrip.replaceChildren();
    ui.synergyStrip.hidden = (mode !== "blessing" && mode !== "pause") || !game.activeSynergies.size;
    if (ui.synergyStrip.hidden) return;
    for (const id of game.activeSynergies) {
      const badge = document.createElement("span");
      badge.textContent = "✦ " + K.synergies[id].name;
      ui.synergyStrip.append(badge);
    }
  }

  function updateSlots() {
    ui.slots.replaceChildren();
    ui.slots.classList.toggle("resonant", Boolean(game.resonance));
    for (const { id, level } of game.soulSummary()) {
      const soul = K.soulCards[id];
      const item = document.createElement("span");
      item.className = "slot-cell slot-" + soul.slot;
      item.textContent = soul.icon + " " + soul.title + " Lv." + level;
      ui.slots.append(item);
    }
    const caption = document.createElement("span");
    caption.className = "slot-resonance";
    const count = game.learnedSouls.size;
    const next = game.resonance === 0 ? "四象剑鸣 " + count + "/4"
      : game.resonance === 1 ? "四象剑鸣 · 八荒剑意 " + count + "/8" : "八荒剑意 · 已激活";
    caption.textContent = next;
    ui.slots.append(caption);
  }

  function updateCampPick() {
    const picked = game.campPick;
    for (const button of ui.choices.children) {
      const selected = button.dataset.soul === picked;
      button.disabled = Boolean(picked);
      button.classList.toggle("camp-picked", selected);
      if (picked) button.querySelector(".synergy-option")?.remove();
      if (selected) button.querySelector(".blessing-level").textContent = K.soulCards[picked].slot ? "已习得" : "已领取";
    }
    ui.depart.disabled = !picked;
    ui.depart.textContent = !picked ? "请先择取 1 枚免费秘籍"
      : "拔刀出阵 → 进入第 " + (game.wave + 1) + " 关";
    updateForge();
  }

  function updateForge() {
    ui.forgeBalance.textContent = `🔥 魂火 ${game.souls}`;
    for (const { id, rule, button, label, price } of forgeButtons) {
      const level = game.forges[id];
      const cost = rule.costs[level];
      const full = level === rule.costs.length;
      label.textContent = `${rule.icon} ${rule.name} ${level}/${rule.costs.length}`;
      price.textContent = full ? "已满级" : `${cost} 魂火`;
      button.disabled = full || game.souls < cost;
    }
    ui.reroll.textContent = game.rerolls ? `换一批（免费 ${game.rerolls} 次）` : `换一批（${game.rerollPrice} 魂火）`;
    ui.reroll.disabled = Boolean(game.campPick) || game.souls < game.rerollPrice;
    ui.campTea.disabled = !game.campTeaAvailable || game.souls < K.campTeaCost;
    ui.campTea.lastElementChild.textContent = game.teaBought ? "本关已饮"
      : !game.campTeaAvailable ? "状态已满" : K.campTeaCost + " 魂火";
    ui.campTea.title = "补满护盾。受伤时恢复 1 格生命，满血时获得 30 剑意。";
  }

  function updateQuest() {
    ui.quest.replaceChildren("平妖主线");
    for (const { boss, mark, short } of generals) {
      const stamp = document.createElement("span");
      const slain = slainBosses.has(boss);
      stamp.classList.toggle("slain", slain);
      stamp.textContent = `${mark} ${short}`;
      stamp.setAttribute("aria-label", `${K.enemies[boss].name}${slain ? "已斩" : "待斩"}`);
      ui.quest.append(stamp);
    }
  }

  function announce(title, detail = "", duration = 1.25, style = "") {
    announceUntil = game.time + duration;
    ui.announcement.className = style;
    ui.announcement.textContent = title;
    if (detail) {
      const sub = document.createElement("small");
      sub.textContent = detail;
      ui.announcement.append(sub);
    }
    ui.announcement.hidden = false;
  }

  function menu(eyebrow, heading, description, options, footer = "", controls = "") {
    ui.overlay.hidden = false;
    ui.overlay.classList.toggle("weapon-select", mode === "home");
    ui.overlay.classList.toggle("interlude", mode === "interlude" || mode === "story");
    ui.overlay.classList.toggle("story-room", mode === "story");
    dismissDialogue();
    ui.epigraph.hidden = ui.routeMap.hidden = ui.ending.hidden = true;
    updatePacts();
    ui.overlay.classList.toggle("camp", mode === "blessing");
    ui.hud.hidden = true;
    ui.dash.hidden = true;
    ui.meleePad.hidden = true;
    ui.stick.hidden = true;
    stopStick();
    ui.pause.hidden = mode !== "pause";
    ui.announcement.hidden = true;
    ui.eyebrow.textContent = eyebrow;
    ui.heading.textContent = heading;
    ui.description.textContent = description;
    ui.runSelect.hidden = mode !== "home";
    ui.challengeBanner.hidden = true;
    ui.free.hidden = true;
    ui.overlay.classList.remove("locked-kit");
    ui.reroll.hidden = ui.campActions.hidden = mode !== "blessing";
    ui.homeTools.hidden = mode !== "home";
    ui.collection.hidden = mode !== "dojo" && mode !== "codex";
    ui.sealGrid.hidden = mode !== "seals";
    ui.journey.hidden = mode !== "blessing" && mode !== "pause" && mode !== "interlude" && mode !== "story";
    ui.slots.hidden = ui.forge.hidden = mode !== "blessing";
    ui.synergyNotice.hidden = true;
    updateSynergyBadges();
    ui.quest.hidden = mode !== "home";
    if (!ui.journey.hidden) updateJourney();
    if (!ui.slots.hidden) {
      updateSlots();
      updateForge();
    }
    if (!ui.quest.hidden) updateQuest();
    ui.records.textContent = footer;
    ui.records.hidden = !footer;
    ui.controls.textContent = controls;
    ui.controls.hidden = !controls;
    ui.choices.replaceChildren();
    for (const [name, detail, action, decoration] of options) {
      const button = document.createElement("button");
      const title = document.createElement("strong");
      button.type = "button";
      button.className = options.length === 1 && !detail && !decoration ? "lacquer-button compact-action" : "choice";
      if (decoration?.disabled) button.disabled = true;
      if (decoration?.route) button.append(courtyardPreview(decoration.route.layout));
      if (decoration?.primary) button.classList.add("endless-choice");
      if (decoration?.weapon) {
        button.classList.add("weapon-card");
        if (K.weapons[decoration.weapon].melee) button.classList.add("melee-card");
        button.innerHTML = `<svg viewBox="0 0 100 68" fill="currentColor" aria-hidden="true" focusable="false">${weaponShapes[decoration.weapon]}</svg>`;
      } else if (decoration?.badge) {
        const meta = document.createElement("span");
        const label = document.createElement("span");
        const level = document.createElement("span");
        const badge = document.createElement("i");
        button.dataset.soul = decoration.id;
        button.classList.add("blessing-card", `slot-${decoration.slot || "supply"}`);
        meta.className = "blessing-meta";
        label.className = "blessing-category";
        label.textContent = decoration.slot ? K.soulSlots[decoration.slot].name : "补给";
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
      if (decoration?.synergies?.length) {
        const synergy = document.createElement("span");
        synergy.className = "synergy-option";
        synergy.textContent = decoration.synergies.map(name => "✦ 连携 · " + name).join("／");
        button.append(synergy);
      }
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
        action(button);
      });
      ui.choices.append(button);
    }
    ui.panel.scrollTop = 0;
  }

  function home() {
    mode = "home";
    game = null;
    idleStage = K.arena.setStage(1);
    K.audio.music(false, false);
    clearInput();
    const daily = difficulty === "daily";
    const trial = daily ? K.dailyTrial(K.today()) : friend?.trial;
    const kit = friend || trial;
    const selectedHero = K.heroes[kit ? kit.hero : heroId];
    const selectedDifficulty = kit ? kit.difficulty : difficulty;
    const weapons = kit ? [kit.weapon] : Object.keys(K.weapons);
    const choices = weapons.map(id => {
      const w = K.weapons[id];
      const title = daily ? "开启今日试炼" : friend ? "迎战好友挑战" : w.name;
      return [title, kit ? w.name : w.info, () => {
        const activeTrial = daily ? K.dailyTrial(K.today()) : trial;
        if (daily && activeTrial.date !== trial.date) {
          home();
          return;
        }
        const pureMode = dojo.pure || Boolean(kit);
        game = new K.Game(id, selectedDifficulty, change, {
          hero: kit ? kit.hero : heroId, seed: kit?.seed, trial: activeTrial,
          perks: pureMode ? {} : dojo.perks, pureMode
        });
        shareSeed = game.seed ?? Math.floor(Math.random() * 4294967296);
        healthKey = ammoKey = dashKey = waveKey = intentKey = "";
        slotWave = 0;
        soulCount = -1;
        announceUntil = 0;
        game.beginWave();
      }, { weapon: id, tag: w.tag }];
    });
    const touchControls = "左下摇杆移动 · 右半轻点一闪 · 点斩削弹，拖斩瞄准，长按蓄力";
    const controls = touchScreen.matches ? touchControls :
      `WASD / 方向键移动（远程可拖拽） · 空格 / Shift 一闪 · Esc 暂停 · ${meleeControls} · 近战右键/K 一闪`;
    const scenario = trial
      ? `📅 今日试炼 · ${trial.date} · ${selectedHero.short} + ${K.weapons[trial.weapon].name} · ${trial.affix.label}`
      : "百鬼行卷 · 五幕十三关";
    const description = `${scenario} · ${kit ? "固定种子强制纯粹" : dojo.pure ? "纯粹模式已开启" : "今日试炼与固定种子挑战强制纯粹"}`;
    menu("K A T A N A D A S H", "一闪", description, choices,
      trial ? dailyRecordLine(trial.date) : recordLine(selectedDifficulty), controls);
    ui.overlay.classList.toggle("locked-kit", Boolean(kit));
    ui.heroes.disabled = Boolean(kit);
    syncHero(kit ? kit.hero : heroId);
    for (const field of ui.difficulty.elements) field.checked = field.value === difficulty;
    if (trial) ui.heroDetail.textContent = `${K.difficulties[selectedDifficulty].name}规则 · ${ui.heroDetail.textContent}`;
    if (friend) {
      setChallengeStatus("已载入好友挑战 · 点击即刻迎战");
      ui.free.hidden = false;
    }
    const affordable = Object.entries(K.dojoPerks).some(([id, { costs }]) => {
      const nextCost = costs[dojo.perks[id] ?? 0];
      return nextCost <= dojo.honor;
    });
    ui.dojoButton.classList.toggle("has-upgrade", affordable);
    ui.dojoButton.setAttribute("aria-label", affordable ? "道场，可修行" : "道场");
    ui.sealButton.textContent = `印章 ${seals.size}/${Object.keys(K.seals).length}`;
  }

  for (const [id, hero] of Object.entries(K.heroes)) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const text = document.createElement("span");
    input.type = "radio";
    input.name = "hero";
    input.value = id;
    input.setAttribute("aria-label", hero.name);
    text.textContent = hero.short;
    label.append(input, text);
    ui.heroes.append(label);
  }

  function syncHero(id) {
    for (const input of ui.heroes.elements) input.checked = input.value === id;
    const { tag, info } = K.heroes[id];
    ui.heroDetail.textContent = `${tag}｜${info}`;
  }

  function setChallengeStatus(message) {
    ui.challengeStatus.textContent = message;
    ui.challengeBanner.hidden = false;
  }

  function showSeals() {
    mode = "seals";
    menu("K A T A N A D A S H", "印章图鉴", `已收录 ${seals.size} / ${Object.keys(K.seals).length}`,
      [["返回首页", "", () => { home(); ui.sealButton.focus(); }]]);
    ui.sealGrid.replaceChildren();
    for (const [id, seal] of Object.entries(K.seals)) {
      const card = document.createElement("article");
      const mark = document.createElement("span");
      const title = document.createElement("strong");
      const desc = document.createElement("small");
      const unlocked = seals.has(id);
      card.className = unlocked ? "seal-card unlocked" : "seal-card";
      mark.className = "seal-mark";
      mark.textContent = seal.stamp;
      title.textContent = seal.title;
      desc.textContent = seal.desc;
      card.setAttribute("aria-label", `${seal.title}，${unlocked ? "已解锁" : "未解锁"}`);
      card.append(mark, title, desc);
      ui.sealGrid.append(card);
    }
    ui.choices.firstElementChild.focus();
  }

  ui.sealButton.addEventListener("click", showSeals);
  ui.dojoButton.addEventListener("click", () => showDojo(false));
  ui.codexButton.addEventListener("click", showCodex);

  function showDojo(fromResult) {
    mode = "dojo";
    menu("局外修行", "武士道场", "今日试炼与固定种子挑战自动启用纯粹模式。",
      [[fromResult ? "返回结算" : "返回首页", "", fromResult ? result : () => { home(); ui.dojoButton.focus(); }]]);
    ui.collection.innerHTML = `
      <div class="collection-tools">
        <span id="dojo-balance" aria-live="polite"></span>
        <button type="button" class="lacquer-button" id="dojo-pure" aria-pressed="${dojo.pure}">纯粹模式</button>
        <button type="button" class="lacquer-button" id="dojo-refund">洗点返还</button>
      </div>
      <p class="collection-note">开启纯粹模式后，下一局停用全部道场天赋。</p>
      <div class="collection-grid dojo-grid"></div>`;
    const pure = byId("dojo-pure");
    const refund = byId("dojo-refund");
    const grid = ui.collection.querySelector(".dojo-grid");
    const cards = Object.entries(K.dojoPerks).map(([id, perk]) => {
      const card = document.createElement("article");
      card.className = "collection-card";
      card.innerHTML = `<strong>${perk.icon} ${perk.name}</strong><p>${perk.detail}</p>
        <button type="button" class="lacquer-button" aria-label="修行${perk.name}"></button>`;
      const button = card.lastElementChild;
      button.addEventListener("click", () => {
        const level = dojo.perks[id] ?? 0;
        const price = perk.costs[level];
        dojo.perks[id] = level + 1;
        dojo.honor -= price;
        dojo.spent += price;
        update();
      });
      grid.append(card);
      return { id, perk, card, button };
    });
    function update() {
      saveDojo();
      render();
    }
    function render() {
      byId("dojo-balance").textContent = `修行印 ${dojo.honor}　·　已投入 ${dojo.spent}`;
      pure.setAttribute("aria-pressed", dojo.pure);
      pure.textContent = `纯粹模式 ${dojo.pure ? "开" : "关"}`;
      refund.disabled = !dojo.spent;
      for (const { id, perk, card, button } of cards) {
        const level = dojo.perks[id] ?? 0;
        const price = perk.costs[level];
        card.classList.toggle("collected", level > 0);
        button.textContent = `Lv.${level}/${perk.costs.length} · ${price ? `${price} 印` : "已满阶"}`;
        button.disabled = !price || dojo.honor < price;
      }
    }
    pure.addEventListener("click", () => {
      dojo.pure = !dojo.pure;
      update();
    });
    refund.addEventListener("click", () => {
      dojo.honor += dojo.spent;
      dojo.spent = 0;
      dojo.perks = {};
      update();
    });
    render();
  }

  function showCodex() {
    mode = "codex";
    menu("征途见闻", "百鬼与兵装图鉴", "",
      [["返回首页", "", () => { home(); ui.codexButton.focus(); }]]);
    const soulEntries = Object.entries(K.soulCards).filter(([, card]) => card.slot);
    const tabs = [
      [`百鬼录 ${Object.keys(codex.seen).length}/${K.codexOrder.length}`, drawMonsters],
      [`百战斩阵 ${Object.keys(codex.clears).length}/${Object.keys(K.heroes).length * Object.keys(K.weapons).length}`, drawClears],
      [`刀魂谱 ${Object.keys(codex.souls).length}/${soulEntries.length}`, drawSouls]
    ];
    ui.collection.innerHTML = '<div class="collection-tools" role="group" aria-label="图鉴分类"></div><div id="codex-content"></div>';
    const tabBar = ui.collection.firstElementChild;
    const content = byId("codex-content");
    for (const [label, draw] of tabs) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lacquer-button";
      button.textContent = label;
      button.setAttribute("aria-controls", content.id);
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        for (const tab of tabBar.children) tab.setAttribute("aria-pressed", tab === button);
        content.innerHTML = draw();
      });
      tabBar.append(button);
    }
    const firstTab = tabBar.firstElementChild;
    firstTab.click();
    firstTab.focus({ preventScroll: true });

    function drawMonsters() {
      return `<div class="collection-grid">${K.codexOrder.map(id => {
        const enemy = K.enemies[id];
        const { name, court, tip } = K.codexTips[id];
        const seen = codex.seen[id];
        return `<article class="collection-card ${seen ? "collected" : ""}">
          <strong><i class="enemy-mark" style="--mark:${enemy.color}"></i> ${enemy.name ?? name}</strong>
          <small>${court}${seen ? ` · 斩杀 ${codex.kills[id] ?? 0}` : ""}</small>
          <p>${seen ? tip : "尚未遭遇 · 待探"}</p>
        </article>`;
      }).join("")}</div>`;
    }

    function drawClears() {
      const weapons = Object.entries(K.weapons);
      return `<div class="clear-scroll" tabindex="0" role="region" aria-label="百战斩阵通关记录"><table class="clear-matrix"><thead><tr><th scope="col">武士</th>
        ${weapons.map(([, w]) => `<th scope="col">${w.name}</th>`).join("")}</tr></thead>
        <tbody>${Object.entries(K.heroes).map(([id, hero]) => `<tr><th scope="row">${hero.short}</th>
          ${weapons.map(([weapon]) => {
            const rank = codex.clears[`${id}:${weapon}`];
            return rank === "shura" ? '<td class="shura-clear">修罗金印</td>' :
              rank === "ronin" ? '<td class="ronin-clear">浪人印</td>' : "<td>未破</td>";
          }).join("")}</tr>`).join("")}</tbody></table></div>`;
    }

    function drawSouls() {
      return soulCategories.map(([slot, { name, icon }]) => `<h2 class="codex-slot">${icon} ${name}</h2><div class="collection-grid">
        ${soulEntries.filter(([, card]) => card.slot === slot).map(([id, card]) => {
          const level = codex.souls[id];
          return `<article class="collection-card ${level ? "collected" : ""}">
            <strong>${card.icon} ${card.title}</strong><small>${level ? `最高 Lv.${level}` : "尚未收录"}</small>
            <p>${card.tiers[(level ?? 1) - 1]}</p>
          </article>`;
        }).join("")}</div>`).join("");
    }
  }

  ui.difficulty.addEventListener("change", () => {
    friend = null;
    difficulty = ui.difficulty.querySelector("input:checked").value;
    home();
  });
  ui.heroes.addEventListener("change", event => {
    heroId = event.target.value;
    syncHero(heroId);
  });
  ui.free.addEventListener("click", () => {
    friend = null;
    home();
    ui.difficulty.querySelector("input:checked").focus();
  });

  function showBattle() {
    mode = "battle";
    ui.overlay.hidden = true;
    ui.hud.hidden = false;
    updateTouchPad();
    ui.pause.hidden = false;
    ui.pause.textContent = "暂停";
    ui.announcement.hidden = Boolean(game.bossEntrance) || game.time >= announceUntil;
    updateHud();
  }

  function updateTouchPad() {
    const battle = mode === "battle";
    const touch = touchScreen.matches || navigator.maxTouchPoints > 0 || usedTouch;
    const melee = battle && K.weapons[game.weapon].melee;
    const meleeTouch = touch && melee;
    ui.stick.hidden = !battle || !(touch || smallScreen.matches);
    ui.meleePad.hidden = !meleeTouch;
    ui.dash.hidden = !battle || Boolean(meleeTouch);
  }
  touchScreen.addEventListener("change", updateTouchPad);
  smallScreen.addEventListener("change", updateTouchPad);
  window.addEventListener("pointerdown", function detectTouch(event) {
    if (event.pointerType !== "touch") return;
    usedTouch = true;
    window.removeEventListener("pointerdown", detectTouch, true);
    updateTouchPad();
  }, true);

  let synergyNoticeTimer;
  function change(event, id) {
    if (event === "synergy") {
      updateSynergyBadges();
      ui.synergyNotice.textContent = "✦ 秘传连携激活 · " + id.join("、") + "！";
      ui.synergyNotice.hidden = false;
      clearTimeout(synergyNoticeTimer);
      synergyNoticeTimer = setTimeout(() => { ui.synergyNotice.hidden = true; }, 3400);
      K.audio.play("style_rank");
      return;
    }
    if (event === "seen") {
      if (!codex.seen[id]) {
        codex.seen[id] = true;
        queueCodexSave();
      }
      return;
    }
    if (event === "kill") {
      codex.kills[id] = (codex.kills[id] ?? 0) + 1;
      queueCodexSave();
      return;
    }
    if (event === "soul") {
      if (id.level > (codex.souls[id.id] ?? 0)) {
        codex.souls[id.id] = id.level;
        queueCodexSave();
      }
      return;
    }
    if (event === "heirloom") {
      mode = "heirloom";
      clearInput();
      showBlessings(game.offered);
      return;
    }
    if (event === "seal") {
      unlockSeal(id);
      return;
    }
    if (event === "bossSlain") {
      if (!slainBosses.has(id)) {
        slainBosses.add(id);
        saveSeals();
      }
      return;
    }
    if (event === "storyOutcome") {
      showDialogue("百鬼奇遇", id, 3200);
      return;
    }
    if (event === "objectiveClear") {
      announce(id, "", 1.25, "awakening");
      return;
    }
    if (event === "boss") {
      const { type } = game.boss;
      const { name } = K.enemies[type];
      announce(`${game.endless ? "无尽修罗" : game.stage.act} · ${name}！`,
        game.endless ? courtyardName() : courtyardName() + " · " + K.journey[game.wave].story, 1.65);
      ui.boss.classList.toggle("hime", type === "hime");
      ui.boss.classList.toggle("miniboss", type === "miniboss");
      ui.boss.classList.toggle("sword-saint", type === "sword_saint");
      ui.boss.classList.toggle("crimson-moon", type === "crimson_moon");
      showDialogue(name, K.bossDialogues[type].pre);
      ui.boss.firstElementChild.textContent = name;
      return;
    }
    if (event === "reinforcement" || event === "enrage" || event === "saintFinal") {
      if (event === "reinforcement") {
        const altar = game.bloodAltar && game.round === 2 ? "血战妖坛 · 两名金角精英来袭" : "";
        announce(`第 ${game.round} 阵增援！`, altar, 1.25, "reinforcement");
      } else {
        const phase = K.bossPhases[id];
        const saint = id === "sword_saint";
        const moon = id === "crimson_moon";
        const title = `${K.enemies[id].name} · ${event === "saintFinal" ? phase.final : phase.name}`;
        announce(title, "", 1.65, saint ? "saint-enrage" : moon ? "moon-enrage" : "");
        ui.boss.classList.add("enraged");
        ui.boss.firstElementChild.textContent = title;
      }
      return;
    }
    saveRecord(event === "win");
    if (event === "win") {
      const kit = `${game.heroId}:${game.weapon}`;
      if (codex.clears[kit] !== "shura" && codex.clears[kit] !== game.difficulty) {
        codex.clears[kit] = game.difficulty;
        queueCodexSave();
      }
      if (!crimsonMoonWeapons.has(game.weapon)) {
        crimsonMoonWeapons.add(game.weapon);
        saveSeals();
      }
      unlockSeal("first_clear");
      if (game.difficulty === "shura") unlockSeal("shura_clear");
      if (crimsonMoonWeapons.size >= 5) unlockSeal("all_weapons");
    }
    if ((event === "win" || event === "loss") && game.honorEarned) {
      dojo.honor += game.honorEarned;
      saveDojo();
    }
    clearInput();
    if (event === "wave") {
      const chapter = K.journey[game.wave];
      const story = chapter && !chapter.boss ? chapter.story : "";
      const objective = game.waveMode === "seal_break" ? "斩碎 3 座妖灯咒柱 · 碎柱会召来援军"
        : game.waveMode === "assassinate" ? "斩杀 " + game.objectiveTotal + " 名红印首领 · 同伴倒下会激起血怒"
        : story || K.waveObjectives[game.waveMode];
      const resonance = id ? " · " + game.resonanceBonus.name : "";
      announce(waveLabel() + " · " + courtyardName(), (game.objectiveTotal ? K.waveObjectives[game.waveMode] + " · " : "") + objective + resonance, 1.65, id ? "awakening" : "");
      ui.boss.classList.remove("enraged", "miniboss", "hime", "sword-saint", "crimson-moon");
      showBattle();
      if (game.wave === 1) showDialogue(game.hero.name, K.heroStories[game.heroId].opening);
    } else if (event === "blessing") {
      mode = "blessing";
      showBlessings(game.offer());
    } else if (event === "interlude") {
      showInterlude();
    } else if (event === "story") {
      showStory();
    } else {
      mode = "result";
      ui.meleePad.hidden = true;
      ui.stick.hidden = true;
      stopStick();
      resultUntil = performance.now() + (event === "win" ? 360 : 270);
    }
  }

  function courtyardName() {
    return game.stage.name + " · " + game.stage.layoutName;
  }

  function showBlessings(offers) {
    const choices = offers.map(id => {
      const { title, icon, slot, tiers } = K.soulCards[id];
      const current = game.soulLevel(id);
      const synergies = Object.entries(K.synergies)
        .filter(([key, { souls }]) => !game.activeSynergies.has(key) && souls.includes(id) &&
          game.soulLevel(souls.find(soul => soul !== id)))
        .map(([, { name }]) => name);
      const level = !slot ? "补给" : current ? "Lv." + current + " → " + (current + 1) : "Lv.1";
      return [title, tiers[current], () => {
        if (game.bless(id) && mode === "blessing") {
          updateSlots();
          updateCampPick();
          ui.panel.focus({ preventScroll: true });
        }
      }, { id, badge: icon, slot, level, synergies }];
    });
    if (mode === "heirloom") {
      menu("道场传承", "家传铭魂", "习得一枚 Lv.1 刀魂后开始第 1 关。", choices);
      return;
    }
    menu(waveLabel() + " · " + courtyardName(), "战后整备营", "免费秘籍三选一", choices);
    const boss = !game.endless && K.journey[game.wave]?.boss;
    if (boss) {
      ui.epigraph.textContent = K.enemies[boss].name + " · " + K.bossDialogues[boss].post;
      ui.epigraph.hidden = false;
    }
    updateCampPick();
    ui.panel.focus({ preventScroll: true });
  }

  function courtyardPreview(layout) {
    const court = K.arena.preview(game.wave + 1, layout);
    const preview = document.createElement("div");
    preview.className = "court-preview";
    const blocks = (rects, name) => rects.map(({ x, y, w, h }) =>
      `<rect class="${name}" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("");
    preview.innerHTML = `<svg viewBox="-640 -360 1280 720" aria-hidden="true">
      <rect class="court-floor" x="-636" y="-356" width="1272" height="712" rx="22"/>
      <circle class="court-ring" r="180"/>
      ${blocks(court.walls ?? [], "court-wall")}${blocks(court.waters ?? [], "court-water")}
      ${blocks(court.screens, "court-screen")}
      ${court.mechanismSlots.map(([x, y]) => `<circle class="court-mechanism" cx="${x}" cy="${y}" r="20"/>`).join("")}
      </svg><span>${court.name} · ${court.layoutName}</span>`;
    return preview;
  }

  function showInterlude() {
    mode = "interlude";
    const bonus = game.routeBonus;
    const forgeGift = bonus.forge ? `另获道场 ${bonus.forge} 魂火。` : "";
    const shieldCost = bonus.waiveShield ? "道场免除扣盾。" : "扣 1 格盾，最低为 0。";
    const teaGift = bonus.tea ? `另获道场 ${bonus.tea} 魂火。` : "";
    const descriptions = {
      altar: ["🔥 血战妖坛", `立得 ${55 + bonus.altar} 魂火。下一关剑意获取 +25%，增派两名金角精英。`],
      forge: ["⚔ 古锻刀炉", `随机升阶一枚已学秘籍。无可升阶时得 40 魂火并先补满盾。${forgeGift}${shieldCost}`],
      tea: ["🍵 隐世茶屋", `回复 1 格生命，补满护盾，获 ${1 + bonus.reroll} 次免费刷新。${teaGift}`],
      event: ["⛩️ 百鬼奇遇", "先择一份奇缘，再迎战本关精锐。可能获得妖刀契约，也可能遭遇伏击。"]
    };
    const combat = {
      seal_break: "斩破三座咒柱。立得 25 魂火，碎柱会引来增援。",
      assassinate: "斩杀红印首领。立得 20 魂火，带入 25 剑意，击杀会激起同伴血怒。",
      skirmish: "立得 35 魂火。每阵额外增援一名金角精英。"
    };
    const choices = game.routes.map((route, i) => {
      const [name, detail] = descriptions[route.kind] ?? [K.waveObjectives[route.mode], combat[route.mode]];
      return [name, detail, () => game.takeRoute(i), { route }];
    });
    const next = game.wave + 1;
    const court = K.arena.preview(next);
    const boss = K.journey[Math.ceil(next / 3) * 3];
    menu(court.name + " · 第 " + next + " 关", "征途卷轴 · 择路前行", "", choices);
    ui.routeMap.setAttribute("aria-label", `第 ${game.wave} 关已过，分两路进入第 ${next} 关，通往${K.enemies[boss.boss].name}`);
    ui.routeMap.innerHTML = `<svg viewBox="0 0 480 72" preserveAspectRatio="none" aria-hidden="true">
      <path d="M76 36H143Q170 36 179 18H214M76 36H143Q170 36 179 54H214M266 18H301Q313 36 337 36H406M266 54H301Q313 36 337 36H406"/>
      </svg><span class="route-cleared">✓ 第 ${game.wave} 关</span>
      <div class="route-fork"><span>上路</span><span>下路</span></div>
      <span class="route-boss">${boss.mark} ${boss.short}</span>`;
    ui.routeMap.hidden = false;
    ui.panel.focus({ preventScroll: true });
  }

  function showStory() {
    mode = "story";
    const { name, story, pact, choices } = K.storyEvents[game.storyEvent];
    const options = choices.map(([title, detail], i) => {
      const lock = game.storyLock(i);
      const choice = !i && pact ? K.cursedPacts[pact] : null;
      const compensation = !i && (game.storyEvent === "fox" || game.storyEvent === "spirit") &&
        !game.soulSummary().some(soul => soul.level < 3) ? "暂无可升阶秘籍，升阶改赠 20 魂火。" : "";
      return [choice ? choice.name : title,
        (choice?.detail ?? detail) + (lock ? "（" + lock + "）" : compensation),
        () => game.takeStory(i), { disabled: Boolean(lock) }];
    });
    menu("⛩️ 百鬼奇遇 · 第 " + (game.wave + 1) + " 关", name, story, options);
    ui.panel.focus({ preventScroll: true });
  }

  ui.reroll.addEventListener("click", () => {
    K.audio.unlock();
    const scroll = ui.panel.scrollTop;
    showBlessings(game.reroll());
    ui.panel.scrollTop = scroll;
    ui.reroll.focus({ preventScroll: true });
  });
  ui.campTea.addEventListener("click", () => {
    K.audio.unlock();
    game.drinkCampTea();
    updateForge();
  });
  ui.depart.addEventListener("click", () => {
    K.audio.unlock();
    game.leaveCamp();
  });

  function result() {
    const won = game.phase === "win";
    game.cameraZoom = 0;
    game.iaiFlash = 0;
    game.flash = 0;
    game.fx.length = 0;
    mode = "settled";
    const heading = won ? "破阵通关" : game.endless ? "无尽止步" : "阵中折刃";
    const detail = `${game.hero.name} · ${game.rules.name} · ${waveLabel()} · 本局弹反 ${game.parries} 次 · 最高剑势 ${K.styleRanks[game.peakStyleRank].name} · 拼刀看破 ${game.clashes} 次 · 修行印 +${game.honorEarned}（余额 ${dojo.honor}）`;
    const choices = [["再战一局", "返回备战", home]];
    if (won) choices.unshift(["踏入无尽修罗", `继承刀魂与锻体，从第 ${K.waves.length + 1} 关继续`, () => game.enterEndless(), { primary: true }]);
    choices.push(["复制挑战链接", game.seed === undefined ? "以本局配置发起固定种子挑战" : "分享本局种子与配置", copyChallenge]);
    choices.push(["生成战绩卷轴", "预览并保存本局战绩", showPoster]);
    choices.push(["回道场修行", "", () => showDojo(true)]);
    menu(won ? "妖月神影已倒下" : game.stage.name, heading, detail, choices,
      game.trial ? dailyRecordLine(game.trial.date) : recordLine(game.difficulty));
    if (won) {
      const title = document.createElement("strong");
      const epigraph = document.createElement("p");
      title.textContent = game.hero.name + " · 真结局 · 卷轴题跋";
      epigraph.textContent = K.bossDialogues.crimson_moon.post;
      ui.ending.replaceChildren(title, epigraph);
      for (const line of K.heroStories[game.heroId].ending) {
        const paragraph = document.createElement("p");
        paragraph.textContent = line;
        ui.ending.append(paragraph);
      }
      ui.ending.hidden = false;
    }
    if (game.trial) setChallengeStatus(`📅 今日试炼 · ${game.trial.date}`);
  }

  async function copyChallenge() {
    const run = game;
    const params = new URLSearchParams({
      hero: run.heroId, weapon: run.weapon, diff: run.difficulty, seed: String(shareSeed)
    });
    if (run.trial) params.set("day", run.trial.date);
    const url = new URL(webPlay ? location.href : "https://katanadash.onrender.com/");
    url.hash = "";
    url.search = params;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url.href);
      copied = true;
    } catch {
      if (game !== run || mode !== "settled") return;
      const focused = document.activeElement;
      const field = document.createElement("textarea");
      field.value = url.href;
      field.readOnly = true;
      field.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      try {
        document.body.append(field);
        field.select();
        copied = document.execCommand("copy");
      } catch {
        // Report clipboard failures in the result menu.
      } finally {
        field.remove();
        focused?.focus({ preventScroll: true });
      }
    }
    if (game === run && mode === "settled") {
      const message = copied ? "已复制挑战链接" : "暂时无法复制挑战链接，请重试或检查浏览器的剪贴板权限。";
      setChallengeStatus(run.trial ? `📅 今日试炼 · ${run.trial.date}｜${message}` : message);
    }
  }

  function posterTitle() {
    const cleared = game.phase === "win" || game.endless;
    if (game.endless && game.wave >= 12) return "无尽修罗";
    if (cleared && game.difficulty === "shura") return "修罗剑圣";
    if (game.parries >= 20) return "见切宗师";
    if (cleared) return "破阵武士";
    return game.wave > 6 ? "雷雨行者" : "暗庭浪人";
  }

  function showPoster(trigger) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 600;
    const ink = canvas.getContext("2d");
    const serif = '"Kaiti SC", KaiTi, "Songti SC", SimSun, serif';
    const gold = "#e8bb86";
    const ivory = "#f4deba";
    const vermilion = "#b74c43";
    const text = (value, x, y, size, color, maxWidth, weight = 400) => {
      ink.font = `${weight} ${size}px ${serif}`;
      ink.fillStyle = color;
      ink.fillText(value, x, y, maxWidth);
    };
    const line = (x, y, right, color) => {
      ink.strokeStyle = color;
      ink.lineWidth = 1;
      ink.beginPath();
      ink.moveTo(x, y + .5);
      ink.lineTo(right, y + .5);
      ink.stroke();
    };
    const stamp = (label, x, y, size, brand = false) => {
      ink.fillStyle = "#6c262d";
      ink.fillRect(x, y, size, size);
      ink.strokeStyle = vermilion;
      ink.lineWidth = 2;
      ink.strokeRect(x + 1, y + 1, size - 2, size - 2);
      ink.strokeStyle = "#ee926d";
      ink.lineWidth = 1;
      ink.strokeRect(x + 4.5, y + 4.5, size - 9, size - 9);
      ink.textAlign = "center";
      text(label, x + size / 2, y + size * (brand ? .59 : .68), size * .31, ivory, size - 12, 900);
      if (brand) text("KATANADASH", x + size / 2, y + size * .81, 11, gold, size - 15, 700);
      ink.textAlign = "left";
    };

    const paper = ink.createLinearGradient(0, 0, 960, 600);
    paper.addColorStop(0, "#302023");
    paper.addColorStop(.52, "#15131a");
    paper.addColorStop(1, "#291c21");
    ink.fillStyle = paper;
    ink.fillRect(0, 0, 960, 600);
    for (let i = 0; i < 9000; i++) {
      ink.fillStyle = i % 3 === 0 ? "#efcaa914" : "#07060a38";
      ink.fillRect(Math.random() * 960, Math.random() * 600, .5 + Math.random() * 3, i % 7 === 0 ? 1.4 : .65);
    }
    const halo = ink.createRadialGradient(803, 88, 8, 803, 88, 142);
    halo.addColorStop(0, "#aa4c3f45");
    halo.addColorStop(1, "#aa4c3f00");
    ink.fillStyle = halo;
    ink.fillRect(661, 0, 284, 230);
    ink.strokeStyle = "#886052";
    ink.lineWidth = 1;
    ink.beginPath();
    ink.arc(803, 88, 49, -.46, 3.95);
    ink.stroke();
    for (const [inset, color] of [[22, gold], [31, vermilion]]) {
      const right = 960 - inset, bottom = 600 - inset, cut = 15;
      ink.strokeStyle = color;
      ink.beginPath();
      ink.moveTo(inset + cut, inset);
      ink.lineTo(right - cut, inset);
      ink.lineTo(right, inset + cut);
      ink.lineTo(right, bottom - cut);
      ink.lineTo(right - cut, bottom);
      ink.lineTo(inset + cut, bottom);
      ink.lineTo(inset, bottom - cut);
      ink.lineTo(inset, inset + cut);
      ink.closePath();
      ink.stroke();
    }

    stamp("一闪", 62, 55, 102, true);
    text("战绩卷轴", 190, 79, 20, gold, 400, 700);
    text(posterTitle(), 185, 137, 53, ivory, 510, 900);
    const dojoTag = game.pureMode ? "纯粹" : game.dojoLevel ? `道场 Lv.${game.dojoLevel}` : "";
    text(dojoTag ? `${game.hero.name} · ${dojoTag}` : game.hero.name, 190, 159, 18, gold, 280, 700);
    ink.textAlign = "right";
    const outcome = game.phase === "win" ? "破阵通关" : game.endless ? "无尽止步" : "阵中折刃";
    text(outcome, 896, 145, 21, gold, 154, 700);
    if (game.trial) {
      ink.fillStyle = "#6c262d";
      ink.fillRect(718, 76, 178, 31);
      text(`今日试炼 · ${game.trial.date}`, 887, 97, 16, ivory, 160, 700);
    }
    ink.textAlign = "left";
    line(62, 173, 898, vermilion);

    const stats = [
      ["难度", game.rules.name], ["手持武器", K.weapons[game.weapon].name],
      ["关卡 · 庭院", `${waveLabel()} · ${game.stage.name}`],
      ["斩杀妖魔", `${game.kills} 名`], ["弹反 · 最高连弹反", `${game.parries} 次 · ${game.maxParryChain} 连`],
      [game.hero.ultimate.short, `${game.ultimates} 次`]
    ];
    for (const [i, [label, value]] of stats.entries()) {
      const x = 62 + i % 3 * 284;
      const y = 188 + Math.floor(i / 3) * 73;
      ink.fillStyle = "#110e1694";
      ink.fillRect(x, y, 268, 64);
      text(label, x + 12, y + 21, 15, gold, 244);
      text(value, x + 12, y + 49, 23, ivory, 244, 700);
    }

    text("最高剑势  " + K.styleRanks[game.peakStyleRank].name, 74, 329, 17, gold, 244, 700);
    text("拼刀看破  " + game.clashes + " 次", 358, 329, 17, gold, 244, 700);
    line(62, 341, 898, vermilion);
    text(game.resonance ? "已学秘籍 · " + game.resonanceBonus.name : "已学秘籍", 62, 366, 20, gold, 300, 700);
    for (const [i, { id, level }] of game.soulSummary().entries()) {
      const x = 62 + i % 6 * 141;
      const y = 391 + Math.floor(i / 6) * 23;
      text(K.soulCards[id].title + " Lv." + level, x, y, 16, ivory, 135);
    }
    text("魂火锻体", 62, 442, 19, gold, 240, 700);
    for (const [i, [id, rule]] of Object.entries(K.forges).entries()) {
      text(`${rule.name} ${game.forges[id]}/${rule.costs.length}`, 62 + i * 213, 470, 17, ivory, 200);
    }

    line(62, 493, 810, vermilion);
    text(`朱砂印章  ${seals.size} / ${Object.keys(K.seals).length}`, 62, 540, 19, gold, 175, 700);
    let sealX = 238;
    for (const [id, seal] of Object.entries(K.seals)) {
      if (!seals.has(id)) continue;
      stamp(seal.stamp, sealX, 509, 42);
      sealX += 51;
    }
    stamp("剑铭", 828, 487, 70);

    const png = canvas.toDataURL("image/png");
    ui.posterImage.src = png;
    ui.posterDownload.href = png;
    posterTrigger = trigger;
    ui.poster.hidden = false;
    ui.posterClose.focus();
  }

  function closePoster() {
    ui.poster.hidden = true;
    ui.posterImage.removeAttribute("src");
    ui.posterDownload.removeAttribute("href");
    posterTrigger?.focus({ preventScroll: true });
    posterTrigger = null;
  }

  ui.posterClose.addEventListener("click", closePoster);
  ui.poster.addEventListener("click", event => {
    if (event.target === ui.poster) closePoster();
  });

  function pause() {
    if (mode === "battle") {
      mode = "pause";
      game.intentBurst = 0;
      saveRecord();
      clearInput();
      K.audio.music(false, game.bossMusic, game.stageIndex);
      ui.pause.textContent = "继续";
      menu(waveLabel(), "暂停", "", [["继续战斗", "", pause]], "",
        touchScreen.matches ? "近战兵器：点斩削弹，拖斩瞄准，长按松手放绝技 · 点闪拔刀" : meleeControls);
    } else if (mode === "pause") {
      K.audio.unlock();
      K.audio.music(true, game.bossMusic, game.stageIndex);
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
    const weapon = K.weapons[game.weapon];
    const melee = weapon.melee;
    if (melee) {
      if (p.chargeReady && slashSource === ui.slash && !ui.slash.classList.contains("charge-ready")) navigator.vibrate?.(15);
      if (!ui.meleePad.hidden) showSlashCharge(p.charging || p.chargeReady, p.chargeReady, game.chargeProgress);
      if (!p.charging && slashSource !== null) clearSlashInput();
    }
    const ammo = !melee ? `${p.ammo}/${capacity}` :
      p.chargeReady ? `满蓄 · ${weapon.technique}!` : p.charging ? `${p.stanceCharge ? "承势" : "蓄力"} ${game.chargeReadout}` :
      game.weapon === "katana" ? ["连斩 1/3", "连斩 2/3", "剑气!"][p.comboStep] :
      game.weapon === "nodachi" ? "巨刃劈弹" : "疾影连舞";
    if (ammo !== ammoKey) {
      ammoKey = ammo;
      ui.ammo.classList.toggle("melee-stance", Boolean(melee));
      ui.ammo.classList.toggle("charge-ready", p.chargeReady);
      ui.ammo.classList.toggle("charge-stance", p.stanceCharge && !p.chargeReady);
      if (!melee) ui.magazine.innerHTML = '<i class="round"></i>'.repeat(p.ammo) + '<i class="round spent"></i>'.repeat(capacity - p.ammo);
      ui.reloadTrack.hidden = !p.reload;
      if (!p.reload) ui.reloadFill.style.transform = "";
      ui.magazine.hidden = Boolean(melee || p.reload);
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
    const cooling = p.charges === 0;
    const countdown = cooling ? (Math.ceil(p.recharge * 10) / 10).toFixed(1) + "s" : "";
    const charges = cooling ? countdown : String(p.charges);
    const ultimate = ready && !cooling;
    const dashState = `${cooling}/${charges}/${ultimate}/${game.heroId}`;
    if (dashState !== dashKey) {
      dashKey = dashState;
      ui.dashTitle.textContent = ultimate ? game.hero.ultimate.short : "拔刀斩";
      ui.meleeDashTitle.textContent = ultimate ? "极" : "闪";
      ui.dashCount.textContent = ui.meleeDashCount.textContent = charges;
      ui.dash.title = ultimate ? game.hero.ultimate.name : game.hero.draw;
      const status = cooling ? `冷却 ${countdown}` : `就绪，${p.charges} 层`;
      for (const button of [ui.dash, ui.meleeDash]) {
        button.classList.toggle("ultimate-ready", ultimate);
        button.classList.toggle("cooling", cooling);
        button.setAttribute("aria-label", `${ui.dash.title}，${status}`);
      }
    }
    const readyEffect = game.dashReadyEffect;
    const justReady = !cooling && Boolean(readyEffect && readyEffect.life > 0);
    for (const button of [ui.dash, ui.meleeDash]) {
      if (cooling) button.style.setProperty("--dash-progress", `${game.dashProgress * 100}%`);
      if (justReady && readyEffect !== lastDashReadyEffect && button.classList.contains("just-ready")) {
        button.classList.remove("just-ready");
        void button.offsetWidth;
      }
      button.classList.toggle("just-ready", justReady);
    }
    lastDashReadyEffect = readyEffect;
    if (slotWave !== game.wave) {
      slotWave = game.wave;
      ui.blessings.replaceChildren();
      ui.blessings.classList.toggle("resonant", game.resonance);
      for (const { id, level } of game.soulSummary()) {
        const soul = K.soulCards[id];
        const badge = document.createElement("span");
        badge.className = "slot-" + soul.slot;
        badge.textContent = soul.icon;
        badge.title = soul.title + " Lv." + level;
        const count = document.createElement("small");
        count.textContent = level;
        badge.append(count);
        badge.setAttribute("role", "img");
        badge.setAttribute("aria-label", badge.title);
        ui.blessings.append(badge);
      }
    }
    if (soulCount !== game.souls) {
      soulCount = game.souls;
      ui.soulHud.textContent = `🔥 魂火 ${soulCount}`;
    }
    const remaining = game.enemies.length + game.spawns.length;
    const modeLabel = K.waveObjectives[game.waveMode];
    const progress = game.waveMode === "seal_break" || game.waveMode === "assassinate"
      ? " · " + (game.waveMode === "seal_break" ? "咒柱 " : "目标 ") + game.objectivesLeft + "/" + game.objectiveTotal
      : " · 第 " + game.round + "/" + game.rounds.length + " 阵 · 妖魔 " + remaining;
    const place = waveLabel() + " · " + courtyardName();
    const status = modeLabel + progress;
    const wave = place + status;
    if (waveKey !== wave) {
      ui.wavePlace.textContent = place;
      ui.waveMode.textContent = status;
      waveKey = wave;
    }
    ui.boss.hidden = !game.boss || game.boss.hp <= 0;
    if (!ui.boss.hidden) {
      const boss = game.boss;
      ui.bossFill.style.transform = "scaleX(" + boss.hp / boss.maxHp + ")";
      ui.bossPosture.firstElementChild.style.transform = "scaleX(" + boss.posture / boss.maxPosture + ")";
      ui.bossPosture.classList.toggle("broken", boss.broken > 0);
      ui.bossPosture.setAttribute("aria-valuemax", boss.maxPosture);
      ui.bossPosture.setAttribute("aria-valuenow", Math.round(boss.posture));
    }
    const rank = K.styleRanks[game.styleRank];
    const next = K.styleRanks[game.styleRank + 1];
    const progressStyle = next ? (game.stylePoints - rank.points) / (next.points - rank.points) : 1;
    ui.swordStyle.style.setProperty("--style-progress", progressStyle);
    if (ui.swordStyle.dataset.rank !== rank.grade) {
      const rising = +(ui.swordStyle.dataset.tier || 0) < game.styleRank;
      ui.swordStyle.dataset.rank = rank.grade;
      ui.swordStyle.dataset.tier = game.styleRank;
      ui.swordStyle.querySelector("strong").textContent = rank.name;
      ui.styleBonus.textContent = rank.bonus;
      ui.swordStyle.setAttribute("aria-label", `剑势 ${rank.name}，${rank.bonus}`);
      if (rising && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        ui.swordStyle.animate([
          { transform: "translateY(0)", filter: "brightness(1)" },
          { transform: "translateY(-4px)", filter: "brightness(1.7)" },
          { transform: "translateY(0)", filter: "brightness(1)" }
        ], { duration: 360, easing: "ease-out" });
      }
    }
    ui.announcement.hidden = Boolean(game.bossEntrance) || game.time >= announceUntil;
  }

  function stopStick() {
    const id = stickPointer;
    stickPointer = null;
    bladePointer = null;
    stickX = stickY = 0;
    ui.stick.classList.remove("active");
    stickKnob.style.transform = "";
    if (id !== null && ui.arena.hasPointerCapture(id)) ui.arena.releasePointerCapture(id);
  }

  function clearInput() {
    keys.clear();
    dashQueued = false;
    if (game) {
      game.player.dashBuffer = 0;
      game.cancelCharge();
    }
    mouseAim = null;
    clearSlashInput();
    showSlashCharge(false, false, 0);
    clearTimeout(dashPressTimer);
    ui.dash.classList.remove("pressed");
    ui.meleeDash.classList.remove("pressed");
    stopStick();
  }

  function movement() {
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const down = keys.has("KeyS") || keys.has("ArrowDown");
    const up = keys.has("KeyW") || keys.has("ArrowUp");
    const x = Number(right) - Number(left) + stickX;
    const y = Number(down) - Number(up) + stickY;
    const length = Math.max(1, Math.hypot(x, y));
    return { x: x / length, y: y / length };
  }

  function pointAim(point) {
    if (!point) return null;
    const p = game.player;
    const { x, y } = game.camera;
    return Math.atan2(point.y * K.view.h + y - p.y, point.x * K.view.w + x - p.x);
  }

  function input() {
    const state = movement();
    state.dash = dashQueued;
    dashQueued = false;
    const pointer = K.weapons[game.weapon].melee ? (slashSource === ui.slash ? null : mouseAim) : bladePointer;
    state.aim = pointAim(pointer);
    if (slashSource !== null) state.chargeAim = slashDirection(state, state.aim);
    return state;
  }

  function pointBlade(event) {
    const rect = ui.arena.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / width, y: (event.clientY - rect.top) / height };
  }

  function clearSlashInput() {
    const source = slashSource;
    const id = slashPointer;
    slashSource = slashPointer = null;
    slashAim = null;
    ui.slashAim.hidden = true;
    if (id !== null && source.hasPointerCapture(id)) source.releasePointerCapture(id);
  }

  function showSlashCharge(active, ready, progress) {
    ui.slash.classList.toggle("charging", active);
    ui.slash.classList.toggle("charge-ready", ready);
    const percent = Math.floor(progress * 100) + "%";
    const label = ready ? "满蓄" : active ? percent : "";
    if (ui.slashCharge.textContent !== label) {
      ui.slash.style.setProperty("--charge", percent);
      ui.slashCharge.textContent = label;
      ui.slashCharge.hidden = !active;
    }
  }

  function pressSlash(source, event) {
    if (mode !== "battle" || slashSource !== null || !game.beginCharge()) return;
    K.audio.unlock();
    slashSource = source;
    if (event) {
      slashPointer = event.pointerId;
      if (source === ui.slash) {
        slashOriginX = event.clientX;
        slashOriginY = event.clientY;
      }
      source.setPointerCapture(slashPointer);
    }
  }

  function updateSlashAim(event) {
    const dx = event.clientX - slashOriginX;
    const dy = event.clientY - slashOriginY;
    slashAim = Math.hypot(dx, dy) >= 10 ? Math.atan2(dy, dx) : null;
    ui.slashAim.hidden = slashAim === null;
    if (slashAim !== null) ui.slashAim.style.transform = `rotate(${slashAim}rad)`;
  }

  function slashDirection({ x, y }, pointerAim) {
    if (slashSource === ui.slash && slashAim !== null) return slashAim;
    if (slashSource === ui.arena) return pointerAim;
    if (x || y) return Math.atan2(y, x);
    return slashSource === ui.slash ? game.meleeAim() : game.player.face;
  }

  function previewSlash() {
    const p = game.player;
    if (!K.weapons[game.weapon].melee || p.dash || game.bossEntrance || game.battleEnding ||
        game.iaiStop || game.ultimateQueue.length) return null;
    if (p.dashReleaseAim !== null) return p.dashReleaseAim;
    if (slashSource === ui.slash) return slashAim ?? p.chargeAim;
    if (slashSource === "KeyJ") return slashDirection(movement());
    return pointAim(mouseAim) ?? (ui.meleePad.hidden ? p.face : null);
  }

  function releaseSlash() {
    const aim = slashDirection(movement(), slashSource === ui.arena ? pointAim(mouseAim) : null);
    clearSlashInput();
    game.releaseCharge(aim, dashQueued || game.player.dashBuffer > 0);
  }

  function pressDash(button = ui.dash) {
    if (game.bossEntrance) return;
    K.audio.unlock();
    if (game.player.charging && !game.player.chargeReady) {
      game.cancelCharge();
      clearSlashInput();
    }
    dashQueued = true;
    clearTimeout(dashPressTimer);
    ui.dash.classList.remove("pressed");
    ui.meleeDash.classList.remove("pressed");
    button.classList.add("pressed");
    dashPressTimer = setTimeout(() => button.classList.remove("pressed"), 120);
  }

  function updateStick(event) {
    const x = event.clientX - originX;
    const y = event.clientY - originY;
    const distance = Math.hypot(x, y);
    const strength = K.clamp((distance / stickRadius - .08) / .92, 0, 1);
    const scale = strength ? strength / distance : 0;
    stickX = x * scale;
    stickY = y * scale;
    if (event.pointerType === "touch") {
      const reach = stickRadius * .62;
      stickKnob.style.transform = `translate(${stickX * reach}px, ${stickY * reach}px)`;
    }
  }

  ui.arena.addEventListener("pointerdown", event => {
    if (mode !== "battle" || game.bossEntrance) return;
    const melee = K.weapons[game.weapon].melee;
    if (melee && event.pointerType !== "touch") {
      event.preventDefault();
      mouseAim = pointBlade(event);
      if (event.button === 0) pressSlash(ui.arena, event);
      if (event.button === 2) pressDash();
      return;
    }
    if (event.button !== 0) return;
    if (event.pointerType === "touch" && event.offsetX >= width * .55) {
      event.preventDefault();
      pressDash(melee ? ui.meleeDash : ui.dash);
      return;
    }
    if (stickPointer !== null) return;
    event.preventDefault();
    K.audio.unlock();
    stickPointer = event.pointerId;
    if (event.pointerType === "touch") {
      ui.stick.classList.add("active");
      const base = ui.stick.getBoundingClientRect();
      originX = base.left + base.width / 2;
      originY = base.top + base.height / 2;
      stickRadius = base.width / 2;
    } else {
      originX = event.clientX;
      originY = event.clientY;
      stickRadius = K.clamp(Math.min(width, height) * .115, 32, 50);
      if (game.heroId === "blind_master") bladePointer = pointBlade(event);
    }
    updateStick(event);
    ui.arena.setPointerCapture(stickPointer);
  });
  ui.arena.addEventListener("pointermove", event => {
    if (mode === "battle" && !game.bossEntrance && K.weapons[game.weapon].melee && event.pointerType !== "touch") {
      mouseAim = pointBlade(event);
      if (event.button === 2 && (event.buttons & 2)) pressDash();
      if (slashSource === ui.arena && event.pointerId === slashPointer &&
          event.button === 0 && !(event.buttons & 1)) releaseSlash();
    }
    if (event.pointerId !== stickPointer) return;
    updateStick(event);
    if (bladePointer) bladePointer = pointBlade(event);
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    ui.arena.addEventListener(name, event => {
      if (event.pointerId === stickPointer) stopStick();
    });
  }
  ui.slash.addEventListener("pointerdown", event => {
    event.preventDefault();
    if (event.button === 0) pressSlash(ui.slash, event);
  });
  ui.slash.addEventListener("pointermove", event => {
    if (slashSource === ui.slash && event.pointerId === slashPointer) updateSlashAim(event);
  });
  ui.slash.addEventListener("click", event => {
    if (event.detail || mode !== "battle" || slashSource !== null) return;
    pressSlash(ui.slash);
    if (slashSource === ui.slash) releaseSlash();
  });
  for (const source of [ui.arena, ui.slash]) {
    source.addEventListener("pointerup", event => {
      if (source !== slashSource || event.pointerId !== slashPointer || event.button !== 0) return;
      if (source === ui.slash) updateSlashAim(event);
      else mouseAim = pointBlade(event);
      releaseSlash();
    });
    for (const name of ["pointercancel", "lostpointercapture"]) {
      source.addEventListener(name, event => {
        if (source !== slashSource || event.pointerId !== slashPointer) return;
        game.cancelCharge();
        clearSlashInput();
      });
    }
  }
  for (const button of [ui.dash, ui.meleeDash]) {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      if (event.button === 0 && mode === "battle") pressDash(button);
    });
    button.addEventListener("click", event => {
      if (event.detail === 0 && mode === "battle") pressDash(button);
    });
  }
  ui.game.addEventListener("contextmenu", event => event.preventDefault());
  window.addEventListener("keydown", event => {
    const escape = event.key === "Escape" || event.code === "Escape";
    if (!ui.poster.hidden) {
      if (escape) {
        event.preventDefault();
        closePoster();
      } else if (event.key === "Tab" || event.code === "Tab") {
        event.preventDefault();
        (document.activeElement === ui.posterClose ? ui.posterDownload : ui.posterClose).focus();
      }
      return;
    }
    if (escape) {
      event.preventDefault();
      if (!event.repeat) pause();
      return;
    }
    if (mode !== "battle") return;
    const melee = K.weapons[game.weapon].melee;
    const slash = melee && event.code === "KeyJ";
    const dash = dashKeys.has(event.code) || (melee && event.code === "KeyK");
    if (event.code === "Space" && !ui.dialogue.hidden) dismissDialogue();
    if (moveKeys.has(event.code) || dash || slash) event.preventDefault();
    if (game.bossEntrance) return;
    if (moveKeys.has(event.code)) keys.add(event.code);
    if (slash && !event.repeat) pressSlash("KeyJ");
    if (dash && !event.repeat) {
      if (melee) pressDash();
      else {
        K.audio.unlock();
        dashQueued = true;
      }
    }
  });
  window.addEventListener("keyup", event => {
    keys.delete(event.code);
    if (event.code === "KeyJ" && slashSource === "KeyJ") releaseSlash();
  });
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
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen && document.exitFullscreen) {
    ui.full.hidden = false;
    ui.full.addEventListener("click", () => {
      const toggle = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      toggle.catch(error => console.warn("无法切换全屏", error));
    });
    document.addEventListener("fullscreenchange", () => {
      ui.full.textContent = document.fullscreenElement ? "退出全屏" : "全屏";
    });
  }

  function frame(now) {
    const elapsed = previous ? Math.min(.05, (now - previous) / 1000) : 0;
    previous = now;
    if (mode === "battle") {
      accumulator += elapsed;
      while (accumulator >= step && mode === "battle") {
        const entrance = game.bossEntrance;
        game.update(step, input());
        if (entrance !== game.bossEntrance) {
          clearInput();
          accumulator = 0;
          break;
        }
        accumulator -= step;
      }
      if (mode === "battle") updateHud();
    } else {
      accumulator = 0;
      if (mode === "pause" && game) game.updateIaiVisuals(elapsed);
      if (mode === "result") {
        if (now >= resultUntil) result();
        else {
          game.time += elapsed;
          for (const fx of game.fx) fx.life = Math.max(0, fx.life - elapsed);
          game.shake = Math.max(0, game.shake - elapsed * 30);
          game.updateIaiVisuals(elapsed);
          game.flash = Math.max(0, game.flash - elapsed);
        }
      }
    }
    const battle = mode === "battle";
    K.draw(ctx, game, now / 1000, idleStage, battle, K.view.w / width, ui.meleePad.hidden,
      battle ? previewSlash() : null, slashAim !== null);
    K.audio.tick();
    requestAnimationFrame(frame);
  }

  restoreRecordSeals();
  home();
  resize();
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(ui.arena);
  requestAnimationFrame(frame);
})();
