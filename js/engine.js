(() => {
  const K = window.Katana;
  const A = K.arena;
  const R = K.playerRules;
  const TAU = Math.PI * 2;
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const random = (min, max) => min + Math.random() * (max - min);
  const shieldFront = Math.cos(75 * Math.PI / 180);
  const ninjaReach = 220;
  const lightningReach = 245;
  const lightningRecovery = .85;
  const saintReach = 285;
  const eclipseReach = 365;
  const eclipseShadowMin = 165;
  const musketRange = 940;
  const frostColor = "#c2edff";
  const strikeRadius = 50;
  const isCurseLantern = prop => prop.type === "curse_lantern";
  const sealPulse = 2.45;
  const spikePeriod = 2.6 + .78 + 1.25;
  const poisonExposureLimit = .80;
  const courtyardGuards = [
    ["paper_doll", "shield_oni", "oni_bomb"],
    ["thunder_drum", "shield_oni", "shadow_ninja"],
    ["musketeer", "shield_oni", "paper_doll"],
    ["snow_fox", "shield_oni", "musketeer"],
    ["paper_doll", "shield_oni", "musketeer"]
  ];
  const C = K.soulCards;
  const synergyEntries = Object.entries(K.synergies);
  const styleRanks = K.styleRanks;
  const clashStages = {
    shield_oni: ["wind", "lunge"], ronin: ["wind", "lunge"], shadow_ninja: ["ninja_wind", "rush"],
    miniboss: ["lightning_charge", "lightning_wind", "rush"], boss: ["rush"],
    sword_saint: ["saint_wind", "saint_rush"], crimson_moon: ["eclipse_wind", "eclipse_rush"]
  };
  const clashWindow = e => !e.clashed && !e.broken && clashStages[e.type]?.includes(e.stage);
  const soulIds = Object.keys(C).filter(id => C[id].slot);
  const sakuraSplits = [[], [.31], [-.31, .31], [-.44, .26, .49]];
  const magmaAngles = [-.49, 0, .49];
  const dimensionDelay = .18;
  const dimensionCuts = [[0, -.31], [0, .24], [1.57, -.18], [1.57, .32],
    [.63, -.20], [-.66, .14], [1.05, .34], [-1.05, -.36]];
  const iaiPalettes = {
    ronin_hero: ["#120a19a6", "#09060ff8", "#fff8da", "#ea873c", "#7b2a3970"],
    kunoichi: ["#20103ca6", "#120620ee", "#fff5ff", "#bb70ff", "#a0239970"],
    oni_samurai: ["#380e10a6", "#170609f6", "#fff1b7", "#ff6c34", "#801b1270"],
    blind_master: ["#111111ad", "#050505fa", "#ffffff", "#e5e5e5", "#85858580"],
    onmyoji: ["#121b39a6", "#0b0b24ef", "#fff0dd", "#ff977c", "#424a8c80"]
  };
  const dashTrailInterval = .026;
  const dashRecoverTime = .11;
  const cameraZoomTime = .28;
  const iaiFlashTime = .30;
  const dashIce = "#d8faff";
  const eliteAffixes = Object.keys(K.eliteAffixes);
  const chronoReach = [0, ...C.chrono_guard.radius];
  const dashGold = "#ffba68";
  const heavyHalfArc = 115 * Math.PI / 360;
  const katanaDamage = [K.weapons.katana.damage, 40, 56];
  const katanaSweepRange = 154;
  const katanaColors = ["#f0f6ff", "#a4e8e0", "#fff7e2"];
  const cleavableShots = new Set(["orb", "shard", "frost_orb", "homing"]);
  const bossControlScale = enemy => K.bossPhases[enemy.type] ? .55 : 1;
  const talismanEffects = new Set(["yin_yang", "talisman_strike", "talisman_burst"]);
  const bladeEffects = new Set(["weapon_arc", "blade_wave", "charge_wave", "charge_cross", "dash_mirror", "blind_ultimate", "rend_cross",
    ...talismanEffects]);
  const isDashEffect = type => type.startsWith("dash_") || type.startsWith("iai_") ||
    type.startsWith("dimension_") || type.startsWith("magma_") ||
    type === "afterimage" || type === "speed_streak" || type === "draw_glint" || type === "arc";

  class Game {
    constructor(weapon, difficulty, onChange, { hero = "ronin_hero", seed, trial = null, perks = {}, pureMode = false } = {}) {
      this.weapon = weapon;
      this.difficulty = difficulty;
      this.rules = K.difficulties[difficulty];
      this.heroId = hero;
      this.hero = K.heroes[hero];
      this.seed = seed;
      this.spawnSeed = seed ?? Date.now();
      this.trial = trial;
      this.pureMode = pureMode || seed !== undefined || Boolean(trial);
      const activePerks = this.pureMode ? {} : perks;
      const dojo = K.dojoPerks;
      this.dojoLevel = Object.values(activePerks).reduce((total, level) => total + level, 0);
      this.parryBonus = dojo.parry_window.bonus[activePerks.parry_window ?? 0];
      this.startIntent = dojo.blade_start.bonus[activePerks.blade_start ?? 0];
      this.routeBonus = dojo.interlude_blessing.bonus[activePerks.interlude_blessing ?? 0];
      this.heirloom = Boolean(activePerks.heirloom_soul);
      this.rng = seed === undefined ? Math.random : K.createRng(seed ^ 0x9e3779b9);
      this.rewardRng = seed === undefined ? Math.random : K.createRng(seed ^ 0x85ebca6b);
      this.onChange = onChange;
      this.learnedSouls = new Map();
      this.activeSynergies = new Set();
      this.clashes = this.deathblows = 0;
      this.stylePoints = this.styleRank = this.peakStyleRank = this.styleIdle = 0;
      this.pacts = new Set();
      this.storyDeck = Object.keys(K.storyEvents);
      this.routes = [];
      this.pendingRoute = null;
      this.storyEvent = null;
      this.polishedBlade = false;
      this.talismanGuard = false;
      this.moonWard = 0;
      this.campPick = null;
      this.teaBought = false;
      this.totems = [];
      this.guards = [];
      this.objectiveTimer = 0;
      this.objectivesLeft = this.objectiveTotal = 0;
      this.forges = { vitality: 0, agility: 0, might: 0, haste: 0 };
      this.souls = dojo.opening_souls.bonus[activePerks.opening_souls ?? 0];
      this.rerolls = 1 + (activePerks.extra_reroll ?? 0);
      this.offered = [];
      this.player = {
        x: 0, y: 0, r: 13, face: 0, hp: this.maxHealth, shield: this.maxShields, inv: 0,
        shieldTimer: 0, ammo: K.weapons[weapon].clip, reload: 0, fire: 0,
        charges: 1, recharge: 0, dash: 0, dx: 1, dy: 0, burst: 0,
        stride: 0, moving: false, trailTimer: 0, struck: new Set(), frostStruck: new Set(), iceStruck: new Set(), executed: new Set(), echoDash: false,
        dashBuffer: 0, dashRecover: 0, dashTrail: 0, ultimateDash: false, dashStartX: 0, dashStartY: 0,
        aim: 0, attackAnim: 0, handFlip: 1, comboStep: 0, comboTimer: 0, dashParried: 0, windstep: 0,
        charging: false, chargeTime: 0, chargeReady: false, chargeAim: 0, dashReleaseAim: null, lightBuffer: [],
        chargeStance: 0, stanceCharge: false, chargeDash: 0, carryCharge: false, retainCharge: 0, chargeComboCooldown: 0,
        scarf: Array.from({ length: 5 }, (_, i) => ({ x: -8 * (i + 1), y: -5 }))
      };
      this.camera = { x: -K.view.w / 2, y: -K.view.h / 2 };
      this.enemies = [];
      this.props = [];
      this.spawns = [];
      this.shots = [];
      this.fx = [];
      this.dashReadyEffect = null;
      this.zones = [];
      this.frostZones = [];
      this.poisonZones = [];
      this.poisonExposure = 0;
      this.flames = [];
      this.magma = [];
      this.ultimateQueue = [];
      this.talismanTraps = [];
      this.emberBursts = [];
      this.iceBursts = [];
      this.synergyQueue = [];
      this.emberShots = 0;
      this.kills = 0;
      this.completedWaves = 0;
      this.bossesDefeatedThisRun = 0;
      this.honorEarned = 0;
      this.honorPaid = 0;
      this.bossIntro = null;
      this.bossIntroPlayed = false;
      this.bossIntroTime = 0;
      this.bossWarning = null;
      this.ultimates = 0;
      this.parries = 0;
      this.parryChain = 0;
      this.maxParryChain = 0;
      this.parryChainTimer = 0;
      this.shieldParries = 0;
      this.warmTimer = 0;
      this.bloodAltar = false;
      this.shadowTimer = 0;
      this.swiftTimer = 0;
      this.chronoTimer = 0;
      this.echoDamage = 1;
      this.intent = 0;
      this.intentBurst = 0;
      this.intentIdle = 0;
      this.lockedTarget = null;
      this.time = 0;
      this.wave = 0;
      this.endless = false;
      this.bulletTime = 0;
      this.shake = 0;
      this.cameraZoom = 0;
      this.flash = 0;
      this.iaiFlash = 0;
      this.iaiHero = "ronin_hero";
      this.slowMo = 0;
      this.stop = 0;
      this.iaiStop = 0;
      this.phase = "battle";
    }

    soulLevel(id) { return this.learnedSouls.get(id) ?? 0; }
    soulSummary() { return [...this.learnedSouls].map(([id, level]) => ({ id, level })); }
    get styleDamage() { return styleRanks[this.styleRank].damage; }
    get stillWater() { return this.chronoTimer > 0 && this.activeSynergies.has("stillWater"); }

    learnSynergies() {
      const unlocked = [];
      for (const [id, { name, souls }] of synergyEntries) {
        if (this.activeSynergies.has(id) || !souls.every(soul => this.learnedSouls.has(soul))) continue;
        this.activeSynergies.add(id);
        unlocked.push(name);
      }
      if (unlocked.length) this.onChange("synergy", unlocked);
    }

    gainStyle(points) {
      this.stylePoints += points;
      this.styleIdle = 0;
      const previous = this.styleRank;
      while (this.styleRank < styleRanks.length - 1 && this.stylePoints >= styleRanks[this.styleRank + 1].points) {
        this.styleRank++;
      }
      if (this.styleRank > previous) {
        this.peakStyleRank = Math.max(this.peakStyleRank, this.styleRank);
        K.audio.play("style_rank");
      }
    }

    loseStyleRank() {
      if (this.styleRank) {
        this.stylePoints = styleRanks[this.styleRank].points - 1;
        this.styleRank--;
      } else this.stylePoints = 0;
    }

    updateStyle(dt) {
      this.styleIdle += dt;
      this.stylePoints = Math.max(0, this.stylePoints - Math.min(dt, Math.max(0, this.styleIdle - 4.2)) * 14);
      while (this.styleRank && this.stylePoints < styleRanks[this.styleRank].points) this.styleRank--;
    }

    get stillWaterScale() { return this.stillWater ? 1.4 : 1; }

    get resonance() { return Math.floor(Math.min(this.learnedSouls.size, 8) / 4); }
    get resonanceBonus() { return K.soulResonance[this.resonance]; }
    get campTeaAvailable() {
      const p = this.player;
      return !this.teaBought && (p.hp < this.maxHealth || p.shield < this.maxShields || this.intent < 100);
    }
    get rerollPrice() { return this.rerolls ? 0 : K.rerollCost; }
    get capacity() { return K.weapons[this.weapon].clip; }
    get maxHealth() { return (this.hero.hp ?? (this.rules.health + this.hero.hpDelta)) + this.forges.vitality; }
    get maxShields() { return Math.max(1, (this.hero.shield ?? (this.rules.shields + this.hero.shieldDelta)) - Number(this.pacts.has("lone_edge"))); }
    get dashCooldown() {
      return R.dashCooldown * (this.hero.dashCdMul ?? this.hero.dashCooldownScale) *
        (1 - .06 * this.forges.agility) * this.resonanceBonus.cooldown * (this.pacts.has("lone_edge") ? .88 : 1);
    }
    get dashProgress() { return this.player.charges ? 1 : 1 - this.player.recharge / this.dashCooldown; }
    get damageGift() {
      return (this.polishedBlade ? 1.08 : 1) * (this.pacts.has("blood_oath") ? 1.26 : 1) * (this.moonWard ? 1.2 : 1);
    }
    get damageScale() {
      return (1 + .07 * this.forges.might) * this.resonanceBonus.damage * (this.trial ? this.trial.affix.damage : 1) * this.damageGift;
    }
    get reloadTime() { return R.reload / (1 + .07 * this.forges.haste); }
    get tempoBoost() {
      const shadow = this.shadowTimer > 0 ? C.shadow_petal.bonus[this.soulLevel("shadow_petal") - 1] : 0;
      return (1 + shadow) * (this.swiftTimer > 0 ? 1.25 : 1);
    }
    get attackTempo() { return (1 + .07 * this.forges.haste) * this.tempoBoost * (this.warmTimer ? 1.2 : 1); }
    get chargeProgress() {
      const p = this.player;
      return p.chargeReady ? 1 : p.charging ? Math.min(1, p.chargeTime / this.chargeDuration) : 0;
    }
    get chargeDuration() {
      return K.weapons[this.weapon].charge / (this.attackTempo * (this.player.stanceCharge ? 1.28 : 1));
    }
    get chargeReadout() {
      const total = this.chargeDuration;
      const seconds = time => time.toFixed(2).replace(/0$/, "") + "s";
      return seconds(Math.min(this.player.chargeTime, total)) + " / " + seconds(total);
    }
    get enemyTimeScale() { return this.chronoTimer ? .45 : this.bulletTime ? .48 : 1; }
    get parryRadius() { return (26 + this.hero.parryBonus + this.parryBonus + chronoReach[this.soulLevel("chrono_guard")]) * this.frostReach; }
    get frostReach() { return this.pacts.has("frost_mirror") ? 1.12 : 1; }
    get bossEntrance() { return this.bossIntro || this.bossWarning; }
    get bossMusic() { return Boolean(this.boss && this.boss.hp); }
    get finalBossDown() { return !this.endless && this.wave === K.waves.length && this.boss && !this.boss.hp; }
    get battleEnding() { return this.phase !== "battle" || this.objectiveTimer || this.finalBossDown; }

    beginWave(awakening = false) {
      this.cancelCharge();
      this.phase = "battle";
      this.wave++;
      this.bossIntro = this.bossWarning = null;
      this.bossIntroPlayed = false;
      if (this.intent < this.startIntent) {
        this.intent = this.startIntent;
        this.intentIdle = 0;
      }
      this.waveDamaged = false;
      const route = this.pendingRoute;
      this.pendingRoute = null;
      this.stage = A.setStage(this.wave, route?.layout);
      this.stageIndex = K.stageIndex(this.wave);
      this.moonWard = 0;
      if (this.pacts.has("frost_mirror")) {
        this.player.shield = Math.max(0, this.player.shield - 1);
        this.player.shieldTimer = 0;
      }
      const depth = Math.max(0, this.wave - K.waves.length);
      this.enemyHp = this.rules.enemyHp * (1 + depth * .16);
      this.enemySpeed = this.rules.enemySpeed * Math.min(1.45, 1 + depth * .03);
      this.tempo = this.rules.tempo * Math.min(1.4, 1 + depth * .025);
      [this.player.x, this.player.y] = this.stage.playerSpawn;
      this.updateCamera(1);
      this.parryChain = this.parryChainTimer = this.shadowTimer = this.swiftTimer = this.chronoTimer = 0;
      this.iaiFlash = this.slowMo = this.cameraZoom = this.intentBurst = 0;
      this.shake = 0;
      this.bulletTime = this.warmTimer = 0;
      this.props = A.props(this.wave);
      this.shots = [];
      this.fx = [];
      this.dashReadyEffect = null;
      this.zones = [];
      this.frostZones = [];
      this.poisonZones = [];
      this.poisonExposure = 0;
      this.flames = [];
      this.magma = [];
      this.ultimateQueue = [];
      this.talismanTraps = [];
      this.emberBursts = [];
      this.iceBursts = [];
      this.synergyQueue = [];
      this.enemies = [];
      this.spawns = [];
      this.boss = null;
      this.player.dash = this.player.dashRecover = this.player.dashTrail = 0;
      this.player.dashBuffer = this.player.burst = 0;
      this.player.ultimateDash = false;
      this.player.attackAnim = 0;
      this.player.comboStep = this.player.comboTimer = 0;
      this.player.windstep = 0;
      this.lockedTarget = null;
      this.stop = this.iaiStop = 0;
      this.round = 0;
      this.waveMode = route?.mode ?? K.waveMode(this.wave);
      this.objectiveTimer = this.guardTimer = 0;
      this.totems = [];
      this.guards = [];
      this.objectivesLeft = this.objectiveTotal = 0;
      this.rounds = depth ? this.endlessRounds(depth) : K.waves[this.wave - 1];
      if (route?.event) {
        const [mechanic, shield, support] = courtyardGuards[this.stageIndex];
        this.rounds = route.ambush
          ? [{ [support]: 2, archer: 2, [shield]: 1 }]
          : [{ ronin: 3, archer: 2, [mechanic]: 2, [shield]: 1, elite: 2 }];
        this.beginRound();
        this.spawns.forEach((spawn, i) => { spawn.delay = -.65 + .1 * i; });
        const rng = K.createRng(this.spawnSeed ^ Math.imul(this.wave, 0x24e3a49d));
        if (route.ambush) {
          this.queueGuard("snow_fox", true, rng, -.65);
          this.queueGuard("snow_fox", true, rng, -.65);
        }
        if (route.trial) this.queueGuard("ronin", true, rng, -.2);
      } else if (this.waveMode === "seal_break" || this.waveMode === "assassinate") this.beginObjective();
      else {
        if (route?.danger) this.rounds = this.rounds.map(round => ({ ...round, elite: (round.elite ?? 0) + 1 }));
        this.beginRound();
      }
      if (this.wave === 1 && this.heirloom) {
        this.phase = "heirloom";
        const pool = [...soulIds];
        while (this.offered.length < 3) {
          const id = pool[Math.floor(this.rewardRng() * pool.length)];
          this.offered.push(id);
          for (let i = pool.length - 1; i >= 0; i--) {
            if (C[pool[i]].slot === C[id].slot) pool.splice(i, 1);
          }
        }
        this.onChange("heirloom");
        return;
      }
      this.startWave(awakening);
    }

    startWave(awakening = false) {
      this.phase = "battle";
      K.audio.music(true, this.bossMusic, this.stageIndex);
      K.audio.play("wave");
      this.onChange("wave", awakening);
    }

    enterEndless() {
      if (this.phase !== "win") return;
      this.endless = true;
      this.campPick = null;
      this.teaBought = false;
      this.phase = "blessing";
      this.onChange("blessing");
    }

    endlessRounds(depth) {
      const pressure = Math.min(3, Math.floor((depth - 1) / 3));
      return [
        { ronin: 4 + pressure, archer: 3, mage: 2, shield_oni: 2, oni_bomb: 2, shadow_ninja: 2, paper_doll: 1, snow_fox: 1, elite: 1 },
        { ronin: 3, archer: 3, mage: 2 + pressure, shield_oni: 2, oni_bomb: 3, shadow_ninja: 3, thunder_drum: 1, musketeer: 1, elite: 1 },
        this.waveMode === "boss"
          ? { ronin: 2, archer: 2, mage: 1, shield_oni: 1, oni_bomb: 1, shadow_ninja: 1, elite: 1, [this.stage.boss]: 1 }
          : { ronin: 3, archer: 4, mage: 3, shield_oni: 3, oni_bomb: 2, shadow_ninja: 3 + pressure, elite: 2 }
      ];
    }

    beginObjective() {
      const seals = this.waveMode === "seal_break";
      this.objectiveTotal = this.objectivesLeft = seals || this.wave !== 4 ? 3 : 2;
      const [mechanic, shield, support] = courtyardGuards[this.stageIndex];
      this.guards = [mechanic, shield, support];
      this.objectiveRng = K.createRng(this.spawnSeed ^ Math.imul(this.wave, 0x5941d32d));
      if (seals) {
        const hp = (68 + this.wave * 9) * this.enemyHp * 1.7;
        this.totems = this.stage.totemSlots.map(([x, y], i) => ({
          x, y, r: 20, hp, maxHp: hp, pulse: 1.0 + i * .52, spin: i * .8, enraged: false, totem: true, rend: 0
        }));
        this.guardTimer = 3.15;
        this.rounds = [{ [mechanic]: 2, [shield]: 1, [support]: 2, archer: 1, elite: 2 }];
      } else this.rounds = [{ [mechanic]: 1, [support]: 1, elite: this.objectiveTotal }];
      this.beginRound();
      if (seals) {
        this.spawns.forEach((spawn, i) => { spawn.delay = -.62 + i * .09; });
      } else {
        const marked = this.spawns.filter(spawn => spawn.elite);
        marked.forEach((spawn, i) => {
          spawn.markedTarget = true;
          spawn.affix = i % 2 ? "swift" : "armor";
          spawn.delay = -.58 + i * .22;
          this.queueGuard(shield, false, this.objectiveRng, spawn.delay, spawn);
          this.queueGuard(i % 2 ? support : mechanic, false, this.objectiveRng, spawn.delay, spawn);
        });
        this.spawns.slice(0, 2).forEach((spawn, i) => { spawn.delay = -.47 + .17 * i; });
      }
      if (this.bloodAltar) {
        const rng = K.createRng(this.spawnSeed ^ Math.imul(this.wave * 4 + this.round, 0x27d4eb2d) ^ 0x68e31da4);
        for (let i = 0; i < 2; i++) this.deployGuard(rng() < .5 ? "ronin" : shield, true, rng);
      }
    }

    queueGuard(type, elite, rng, delay, near = this.player) {
      const r = K.enemies[type].r * (elite ? 1.18 : 1);
      const point = this.relocateSpawn({ r }, rng, near);
      this.spawns.push({ ...point, type, elite, delay, rng });
    }

    deployGuard(type, elite, rng) {
      const r = K.enemies[type].r * (elite ? 1.18 : 1);
      const point = this.relocateSpawn({ r }, rng);
      this.spawnEnemy({ ...point, type, elite, rng });
      this.effect("ring", point.x, point.y, .5, 44, "#ed6764");
    }

    updateTotems(dt) {
      for (const totem of this.totems) {
        if (totem.hp <= 0) continue;
        totem.pulse -= dt;
        if (totem.pulse > 0) continue;
        totem.pulse += sealPulse / (totem.enraged ? 1.22 : 1);
        const count = totem.enraged ? 15 : 13;
        const facing = angle(totem, this.player);
        for (let i = 0; i < count; i++) {
          const heading = i < 9 ? totem.spin + i * TAU / 9 : facing + (i - (count + 8) / 2) * .24;
          const twist = i < 9 ? (i % 2 ? .36 : -.36) : 0;
          this.projectile(totem, heading, i < 9 ? 150 : 195, 1, 7, 3.5, "orb",
            totem.enraged ? "#f26ec6" : "#db94f9", true, false, twist);
        }
        totem.spin += .31;
        this.effect("ring", totem.x, totem.y, .47, 75, totem.enraged ? "#ff578f" : "#fca465");
      }
      this.guardTimer -= dt;
      if (this.guardTimer > 0) return;
      this.guardTimer += 3.15;
      if (this.enemies.length + this.spawns.length >= 8) return;
      const rng = this.objectiveRng;
      const type = this.guards[Math.floor(rng() * this.guards.length)];
      this.queueGuard(type, false, rng, -.28);
    }

    objectiveReprisal(origin) {
      const rng = this.objectiveRng;
      const [mechanic, shield, support] = this.guards;
      if (this.waveMode === "seal_break") {
        for (const totem of this.totems) {
          if (!totem.hp) continue;
          totem.enraged = true;
          totem.pulse = Math.min(totem.pulse, .55 + rng() * .35);
        }
        this.deployGuard("ronin", true, rng);
        this.deployGuard(mechanic, false, rng);
        this.deployGuard(support, false, rng);
        this.effect("text", origin.x, origin.y - 54, 1.15, 0, "#ff83c8", 0, "碎柱反噬");
      } else {
        for (const spawn of this.spawns) if (spawn.markedTarget) spawn.bloodRage = true;
        for (const e of this.enemies) {
          if (!e.hp || !e.markedTarget || e.bloodRage) continue;
          e.bloodRage = true;
          e.speed *= 1.22;
          e.attackRate *= 1.25;
          e.cooldown /= 1.25;
          e.wind /= 1.25;
          e.windTotal /= 1.25;
        }
        this.deployGuard(mechanic, false, rng);
        this.deployGuard("ronin", true, rng);
        this.deployGuard(shield, true, rng);
        this.effect("text", origin.x, origin.y - 54, 1.15, 0, "#ff805d", 0, "血怒戒备");
      }
      K.audio.play("reprisal");
    }

    hitTotems(origin, radius, amount, quiet = false, useStillWater = true) {
      if (this.battleEnding) return;
      for (const totem of this.totems) {
        if (totem.hp <= 0 || K.dist(origin, totem) > radius + totem.r ||
            A.trace(origin.x, origin.y, totem.x, totem.y) < 1) continue;
        this.damageTotem(totem, amount, quiet, useStillWater);
        if (this.battleEnding) return;
      }
    }

    damageTotem(totem, amount, quiet = false, useStillWater = true) {
      if (this.phase !== "battle" || this.objectiveTimer || totem.hp <= 0) return;
      const scale = this.styleDamage * (useStillWater ? this.stillWaterScale : 1);
      totem.hp = Math.max(0, totem.hp - amount * scale);
      this.effect("spark", totem.x, totem.y, .23, totem.r + 10, "#ffd296");
      if (totem.hp) return;
      this.effect("spark", totem.x, totem.y, .5, 53, "#f18d6a");
      this.shake = Math.max(this.shake, 9);
      this.souls += 6;
      this.gainStyle(16);
      if (!quiet) this.gainIntent(15, true, 0, true);
      K.audio.play("totem_break");
      this.objectiveHit(totem);
    }

    objectiveHit(origin) {
      if (--this.objectivesLeft) {
        this.objectiveReprisal(origin);
        return;
      }
      const purge = this.waveMode === "seal_break";
      this.cancelCharge();
      this.objectiveTimer = purge ? .49 : .6;
      this.flash = .26;
      this.shake = Math.max(this.shake, 12);
      this.effect("ring", origin.x, origin.y, this.objectiveTimer, 1450, purge ? "#fff2bf" : "#ff9f82");
      for (const e of this.enemies) {
        if (e.hp > 0) this.effect("spark", e.x, e.y, .42, e.r + 12, "#694658");
        e.hp = 0;
      }
      this.spawns.length = this.shots.length = this.ultimateQueue.length = this.poisonZones.length = 0;
      this.talismanTraps.length = 0;
      this.poisonExposure = 0;
      const p = this.player;
      if (p.dash && !A.circleClear(p.x, p.y, p.r)) {
        p.x = p.dashEndX;
        p.y = p.dashEndY;
      }
      p.dash = 0;
      this.synergyQueue.length = 0;
      this.onChange("objectiveClear", purge ? "破印成功！" : "斩首成功！");
      K.audio.play(purge ? "gale" : "sheathe");
    }

    beginRound() {
      const { elite: eliteCount = 0, ...counts } = this.rounds[this.round++];
      const types = Object.entries(counts);
      const entries = [];
      while (types.some(([, count]) => count > 0)) {
        for (const entry of types) {
          if (entry[1] > 0) {
            entries.push(entry[0]);
            entry[1]--;
          }
        }
      }
      for (let i = 0; i < eliteCount; i++) entries.push("elite");
      const bossRound = Boolean(counts[this.stage.boss]);
      const groups = Math.ceil((entries.length - Number(bossRound)) / 3);
      const span = 9.3 + (Math.min(this.wave, K.waves.length) - 1) * .4;
      const spacing = .82 * (bossRound ? .5 : span / Math.max(1, groups - 1));
      const pace = 1.16 / this.tempo;
      const seeded = this.seed !== undefined;
      const roundSeed = this.spawnSeed ^ Math.imul(this.wave * 4 + this.round, 0x27d4eb2d);
      this.spawnFallbackRng = K.createRng(roundSeed ^ 0x165667b1);
      // Resolve live prop conflicts after generating the seeded schedule.
      const layout = seeded ? {
        rng: K.createRng(roundSeed),
        origin: { x: this.stage.playerSpawn[0], y: this.stage.playerSpawn[1] }, props: A.props(this.wave)
      } : null;
      let i = 0;
      for (const entry of entries) {
        const elite = entry === "elite";
        const type = elite ? "ronin" : entry;
        const point = this.spawnPoint(type, elite, layout);
        const enters = K.bossIntros[type] && !this.bossIntroPlayed;
        const delay = enters ? 0 : (type === this.stage.boss ? 1.4 : .16 + Math.floor(i++ / 3) * spacing) * pace;
        const affix = seeded && elite ? eliteAffixes[Math.floor(layout.rng() * eliteAffixes.length)] : undefined;
        const spawn = { ...point, type, elite, delay, affix };
        this.spawns.push(spawn);
        if (enters) this.bossWarning = spawn;
      }
      for (const spawn of this.spawns) {
        if (!this.spawnClear(spawn)) Object.assign(spawn, this.relocateSpawn(spawn));
      }
      if (this.bloodAltar && this.round === 2) {
        const rng = K.createRng(roundSeed ^ 0x68e31da4);
        const lastDelay = this.spawns[this.spawns.length - 1].delay;
        for (let i = 0; i < 2; i++) {
          const type = rng() < .5 ? "ronin" : "shield_oni";
          const affix = eliteAffixes[Math.floor(rng() * eliteAffixes.length)];
          const r = K.enemies[type].r * 1.18;
          const point = this.relocateSpawn({ r }, rng);
          this.spawns.push({ ...point, type, elite: true, delay: lastDelay + (.65 + i * .45) * pace, affix, rng });
        }
      }
    }

    spawnBlockedByProp(point, props = this.props) {
      return props.some(prop => prop.alive && K.dist(prop, point) < prop.r + point.r + 5) ||
        this.totems.some(totem => totem.hp > 0 && K.dist(totem, point) < totem.r + point.r + 5);
    }

    spawnClear(point, ignore = point) {
      return A.circleClear(point.x, point.y, point.r) && !this.spawnBlockedByProp(point) &&
        !this.spawns.some(other => other !== ignore && K.dist(other, point) < other.r + point.r + 8);
    }

    relocateSpawn(spawn, rng = this.spawnFallbackRng, near = this.player) {
      const p = this.player;
      const r = spawn.r;
      const available = point => K.dist(p, point) >= (near === p ? 180 : 115) && this.spawnClear(point, spawn) &&
        !this.enemies.some(other => other.hp > 0 && K.dist(other, point) < other.r + r + 8);
      for (let i = 0; i < 64; i++) {
        const x = K.clamp(near.x + (rng() - .5) * (near === p ? 860 : 164), -A.halfW + r, A.halfW - r);
        const y = K.clamp(near.y + (rng() - .5) * (near === p ? 430 : 164), -A.halfH + r, A.halfH - r);
        const point = { x, y, r };
        if (available(point)) return point;
      }
      for (let y = -A.halfH + r; y <= A.halfH - r; y += 24) {
        for (let x = -A.halfW + r; x <= A.halfW - r; x += 24) {
          const point = { x, y, r };
          if (available(point)) return point;
        }
      }
      throw new Error("No clear enemy spawn point");
    }

    spawnPoint(type, elite = false, layout = null) {
      const p = layout ? layout.origin : this.player;
      const props = layout ? layout.props : this.props;
      const rng = layout ? layout.rng : this.rng;
      const r = K.enemies[type].r * (elite ? 1.18 : 1);
      const anchors = this.stage.spawnAnchors;
      const boss = type === this.stage.boss;
      for (let attempt = 0; attempt < 64; attempt++) {
        const [x, y] = boss && !attempt ? this.stage.bossSpawn : anchors[Math.floor(rng() * anchors.length)];
        const spread = boss && !attempt ? 0 : 108;
        const point = { x: x + (rng() - .5) * spread, y: y + (rng() - .5) * spread, r };
        if (!A.circleClear(point.x, point.y, r)) continue;
        if (K.dist(p, point) < (boss ? 230 : 180)) continue;
        if (this.spawns.some(other => K.dist(other, point) < other.r + r + 8)) continue;
        if (!layout && this.enemies.some(other => other.hp > 0 && K.dist(other, point) < other.r + r + 8)) continue;
        if (this.spawnBlockedByProp(point, props)) continue;
        return point;
      }
      return this.relocateSpawn({ r });
    }

    offer(previous = []) {
      const pool = soulIds.filter(id => this.soulLevel(id) < 3);
      const supplies = ["rice", "matcha", "provisions"];
      const choices = [];
      while (choices.length < 3) {
        const available = pool.length ? pool : supplies;
        const fresh = available.filter(id => !previous.includes(id));
        const list = fresh.length ? fresh : available;
        const id = list[Math.floor(this.rewardRng() * list.length)];
        choices.push(id);
        available.splice(available.indexOf(id), 1);
      }
      this.offered = choices;
      return choices;
    }

    reroll() {
      if (this.phase !== "blessing" || this.campPick || this.souls < this.rerollPrice) return this.offered;
      this.souls -= this.rerollPrice;
      if (this.rerolls) this.rerolls--;
      return this.offer(this.offered);
    }

    forge(id) {
      const { costs } = K.forges[id];
      const level = this.forges[id];
      const price = costs[level];
      if (this.phase !== "blessing" || level === costs.length || this.souls < price) return;
      const cooldown = this.dashCooldown;
      const reload = this.reloadTime;
      this.souls -= price;
      this.forges[id]++;
      if (id === "vitality") this.player.hp++;
      if (id === "agility") this.player.recharge *= this.dashCooldown / cooldown;
      if (id === "haste") this.player.reload *= this.reloadTime / reload;
    }

    bless(id) {
      const heirloom = this.phase === "heirloom";
      if ((!heirloom && (this.phase !== "blessing" || this.campPick)) || !this.offered.includes(id)) return false;
      const p = this.player;
      const resonance = this.resonance;
      const cooldown = this.dashCooldown;
      if (C[id].slot) {
        const level = this.soulLevel(id) + 1;
        this.learnedSouls.set(id, level);
        this.learnSynergies();
        this.onChange("soul", { id, level });
      } else if (id === "rice") p.hp = Math.min(p.hp + 1, this.maxHealth);
      else if (id === "matcha") {
        p.shield = this.maxShields;
        this.gainIntent(35, true);
      } else this.souls += 20;
      p.recharge *= this.dashCooldown / cooldown;
      const awakening = this.resonance > resonance ? this.resonance : 0;
      if (heirloom) {
        this.offered = [];
        this.startWave();
      } else {
        this.campPick = id;
        this.campAwakening = awakening;
        if (awakening) K.audio.play("awakening");
      }
      return true;
    }

    drinkCampTea() {
      if (this.phase !== "blessing" || !this.campTeaAvailable || this.souls < K.campTeaCost) return;
      const p = this.player;
      this.souls -= K.campTeaCost;
      this.teaBought = true;
      p.shield = this.maxShields;
      p.shieldTimer = 0;
      if (p.hp < this.maxHealth) p.hp++;
      else this.gainIntent(30, true, 0, true);
    }

    leaveCamp() {
      if (this.phase !== "blessing" || !this.campPick) return;
      this.offered = [];
      if (!this.endless && K.routeWaves.includes(this.wave)) {
        this.routes = this.makeRoutes();
        this.phase = "interlude";
        this.onChange("interlude");
      } else this.beginWave(this.campAwakening);
    }

    makeRoutes() {
      const next = this.wave + 1;
      const layout = A.layoutFor(next);
      if (K.journey[this.wave]?.boss) {
        return [{ kind: "altar", layout }, { kind: this.wave === 6 ? "forge" : "tea", layout }];
      }
      const modes = ["seal_break", "assassinate", "skirmish"];
      const mode = modes[Math.floor(this.rewardRng() * modes.length)];
      const alternative = 1 + Math.floor(this.rewardRng() * 4);
      return [
        { kind: "combat", layout, mode, danger: mode === "skirmish" },
        { kind: "event", layout: A.layoutFor(next, alternative), mode: "skirmish", event: true }
      ];
    }

    takeRoute(index) {
      if (this.phase !== "interlude" || !this.routes[index]) return;
      const route = this.pendingRoute = this.routes[index];
      this.routes = [];
      if (route.event) {
        const draw = Math.floor(this.rewardRng() * this.storyDeck.length);
        [this.storyEvent] = this.storyDeck.splice(draw, 1);
        this.phase = "story";
        this.onChange("story");
        return;
      }
      if (route.kind === "combat") {
        this.souls += route.mode === "seal_break" ? 25 : route.mode === "assassinate" ? 20 : 35;
        if (route.mode === "assassinate") this.gainIntent(25, true, 0, true);
      } else this.applyInterlude(route.kind);
      this.beginWave(this.campAwakening);
    }

    upgradeStorySoul() {
      const eligible = this.soulSummary().filter(soul => soul.level < 3);
      if (!eligible.length) return false;
      const soul = eligible[Math.floor(this.rewardRng() * eligible.length)];
      soul.level++;
      this.learnedSouls.set(soul.id, soul.level);
      this.onChange("soul", soul);
      return true;
    }

    storyLock(index) {
      if (this.storyEvent === "smith" && index === 0) {
        if (this.souls < 35) return "需要 35 魂火";
        if (!this.soulSummary().some(soul => soul.level < 3)) return "暂无可升阶秘籍";
      }
      return "";
    }

    takeStory(index) {
      if (this.phase !== "story" || (index !== 0 && index !== 1) || this.storyLock(index)) return;
      const id = this.storyEvent;
      const { pact } = K.storyEvents[id];
      const p = this.player;
      const intent = amount => this.gainIntent(amount, true, 0, true);
      const shield = () => {
        p.shield = this.maxShields;
        p.shieldTimer = 0;
      };
      let outcome = "";
      if (!index && pact) {
        const cooldown = this.dashCooldown;
        this.pacts.add(pact);
        p.shield = Math.min(p.shield, this.maxShields);
        p.recharge *= this.dashCooldown / cooldown;
        outcome = "已签契约 · " + K.cursedPacts[pact].name;
      } else if (id === "smith") {
        if (index) this.polishedBlade = true;
        else {
          this.souls -= 35;
          this.upgradeStorySoul();
        }
      } else if (id === "jizo") {
        shield();
        intent(25);
      } else if (id === "fox") {
        if (index) this.souls += 20;
        else if (this.rewardRng() < .5) {
          const upgraded = this.upgradeStorySoul();
          this.souls += upgraded ? 75 : 95;
          outcome = upgraded ? "赌局得胜 · 75 魂火与秘籍升阶" : "赌局得胜 · 95 魂火";
        } else {
          this.souls += 45;
          this.pendingRoute.ambush = true;
          outcome = "妖狐双精英伏击 · 立得 45 魂火";
        }
      } else if (id === "grave") {
        this.rerolls++;
        intent(30);
      } else if (id === "tea") {
        if (index) this.talismanGuard = true;
        else {
          p.hp = Math.min(p.hp + 1, this.maxHealth);
          shield();
        }
      } else if (id === "spirit") {
        if (index) {
          this.souls += 25;
          intent(100);
        } else {
          this.pendingRoute.trial = true;
          this.souls += this.upgradeStorySoul() ? 40 : 60;
        }
      } else if (id === "altar") {
        this.souls += 35;
        intent(20);
      } else if (id === "stele") {
        p.hp = Math.min(p.hp + 1, this.maxHealth);
        this.souls += 15;
      }
      this.storyEvent = null;
      this.beginWave(this.campAwakening);
      this.onChange("storyOutcome", outcome || K.storyEvents[id].choices[index][0]);
    }

    applyInterlude(kind) {
      const p = this.player;
      const bonus = this.routeBonus;
      this.bloodAltar = kind === "altar";
      if (this.bloodAltar) {
        this.souls += 55 + bonus.altar;
      } else if (kind === "forge") {
        if (!this.upgradeStorySoul()) {
          this.souls += 40;
          p.shield = this.maxShields;
        }
        this.souls += bonus.forge;
        if (!bonus.waiveShield) {
          p.shield = Math.max(0, p.shield - 1);
          p.shieldTimer = 0;
        }
      } else {
        p.hp = Math.min(p.hp + 1, this.maxHealth);
        p.shield = this.maxShields;
        this.souls += bonus.tea;
        this.rerolls += 1 + bonus.reroll;
      }
    }

    refill() {
      this.player.ammo = this.capacity;
      this.player.reload = 0;
    }

    recoverDash(refund = 0) {
      const p = this.player;
      const wasCooling = p.charges === 0;
      // Natural recovery fills the base charge. Ultimate refunds can temporarily stack above it.
      p.charges = K.clamp(p.charges + refund, 1, 3);
      p.recharge = 0;
      if (wasCooling && !this.battleEnding) {
        this.dashReadyEffect = this.effect("dash_ready", p.x, p.y, .38, 0, "#d2fff5");
        K.audio.play("dash_ready");
      }
    }

    refundDash(seconds) {
      const p = this.player;
      if (!p.charges) {
        p.recharge = Math.max(0, p.recharge - seconds);
        if (!p.recharge) this.recoverDash();
      }
    }

    bufferedDash(input) {
      const p = this.player;
      if (p.dashBuffer <= 0 || p.dash > 0 || !p.charges || this.ultimateQueue.length) return false;
      return this.dash(input.x, input.y, input.aim);
    }

    dash(mx, my, aim = null) {
      const p = this.player;
      if (this.phase !== "battle" || this.objectiveTimer || this.bossEntrance || p.dash > 0 || !p.charges || this.ultimateQueue.length) return false;
      const carry = this.intent < 100 && p.chargeReady && !p.retainCharge;
      if (carry) {
        p.carryCharge = true;
        p.chargeTime = p.chargeStance = 0;
        p.stanceCharge = false;
        p.lightBuffer.length = 0;
      } else this.cancelCharge();
      const length = Math.hypot(mx, my);
      p.face = length ? Math.atan2(my, mx) : p.face;
      p.dx = Math.cos(p.face);
      p.dy = Math.sin(p.face);
      p.dashBuffer = 0;
      p.charges--;
      if (!p.charges) p.recharge = this.dashCooldown;
      p.dashRecover = 0;
      p.inv = Math.max(p.inv, R.dashInvulnerability);
      p.fire = 0;
      p.burst = this.soulLevel("sakura_split");
      this.refill();
      if (this.intent === 100) {
        if (this.heroId === "blind_master") {
          p.face = aim ?? (this.lockedTarget && !length ? angle(p, this.lockedTarget) : p.face);
        }
        this.castUltimate();
        return true;
      }
      this.startDash();
      if (K.weapons[this.weapon].melee) p.chargeDash = 1;
      p.echoDash = this.echoDamage > 1;
      if (p.echoDash && this.activeSynergies.has("shadowThunder")) this.shadowThunder(p, p.dashEndX, p.dashEndY, false);
      p.drawScale = this.echoDamage * (this.pacts.has("lone_edge") ? 1.45 : 1);
      this.echoDamage = 1;
      if (this.heroId === "onmyoji") {
        this.talismanTraps.push({ x: p.x, y: p.y, timer: .42, scale: this.damageScale * p.drawScale });
      }
      const petal = this.soulLevel("shadow_petal");
      if (petal) this.launchPetals(petal);
      this.effect("dash_burst", p.x, p.y, .24, 42, this.hero.color, p.face);
      this.effect("draw_glint", p.x - p.dy * 8, p.y + p.dx * 8 + 5, .21, 19, this.hero.color, p.face);
      if (this.heroId === "ronin_hero" || this.heroId === "blind_master") {
        const line = this.heroId === "blind_master" ? "dash_mirror" : "dash_ichimonji";
        p.drawLine = this.effect(line, p.x, p.y, .35, 0, this.hero.color, p.face);
      }
      K.audio.play("dash");
      return false;
    }

    startDash() {
      const p = this.player;
      p.dash = R.dashDuration;
      p.dashTrail = dashTrailInterval;
      p.dashParried = 0;
      p.struck.clear();
      p.frostStruck.clear();
      p.iceStruck.clear();
      p.executed.clear();
      p.trailTimer = 0;
      p.dashStartX = p.x;
      p.dashStartY = p.y;
      const distance = A.dashDistance(p, p.dx, p.dy, R.dashSpeed * R.dashDuration * (this.hero.dashRangeMul ?? 1));
      p.dashSpeed = distance / R.dashDuration;
      p.dashEndX = p.x + p.dx * distance;
      p.dashEndY = p.y + p.dy * distance;
    }

    launchPetals(level) {
      this.seekPetals(this.player, level + 1, C.shadow_petal.damage[level - 1] * this.damageScale, "#ffc2d5");
    }

    seekPetals(origin, count, damage, color, noIntent = false, burning = false) {
      const target = this.petalTarget(origin);
      const aim = target ? angle(origin, target) : this.player.face;
      for (let i = 0; i < count; i++) {
        const spread = aim + (i - (count - 1) / 2) * .58;
        const blocked = A.trace(origin.x, origin.y, origin.x + Math.cos(spread) * 28, origin.y + Math.sin(spread) * 28) < 1;
        const shot = this.projectile(origin, blocked ? aim : spread, 710, damage, 4, 1.15, "petal", color, false);
        shot.target = target;
        shot.noIntent = noIntent;
        shot.burnDamage = burning ? damage * .18 : 0;
      }
    }

    gainIntent(amount, fixed = false, extra = 0, exact = false, ranked = true) {
      const previous = this.intent;
      const gain = fixed ? amount : amount * this.hero.intentBonus;
      const earned = exact ? amount : (gain + extra) * this.resonanceBonus.intent * (this.bloodAltar ? 1.25 : 1);
      this.intent = Math.min(100, previous + earned * (ranked ? styleRanks[this.styleRank].intent : 1));
      this.intentIdle = 0;
      if (previous < 100 && this.intent === 100) {
        const p = this.player;
        this.intentBurst = .45;
        this.intentOrigin = { x: p.x, y: p.y };
        this.effect("text", p.x, p.y - 47, .86, 0, "#ffd68b", 0, this.hero.ultimate.short);
        K.audio.play("intentMax");
      }
    }

    castUltimate() {
      const p = this.player;
      const spec = this.hero.ultimate;
      const domain = this.soulLevel("vast_domain") - 1;
      const echo = this.soulLevel("echo_flash") - 1;
      const harvest = this.soulLevel("crimson_harvest");
      const radius = spec.radius * (1 + (C.vast_domain.radius[domain] ?? 0));
      const scale = this.damageScale * (1 + (C.vast_domain.damage[domain] ?? 0)) * (this.pacts.has("lone_edge") ? 1.45 : 1);
      const quiet = this.heroId === "blind_master" || this.heroId === "onmyoji";
      const cast = { radius, scale, harvest, quiet, kills: 0, x: p.x, y: p.y, direction: p.face };
      this.ultimates++;
      this.intent = this.intentBurst = this.intentIdle = 0;
      this.stop = 0;
      this.iaiStop = spec.stop;
      this.iaiHero = this.heroId;
      this.iaiFlash = iaiFlashTime;
      this.cameraZoom = spec.zoom;
      this.shake = Math.max(this.shake, spec.shake);
      let refunds = 0;
      if (echo >= 0) {
        refunds += C.echo_flash.charges[echo];
        this.echoDamage = 1 + C.echo_flash.damage[echo];
      }
      if (harvest) this.restoreShield(this.maxShields, true);
      if (this.objectiveTimer) return;
      this.effect("iai_text", p.x, p.y - 48, .86, 0, spec.color, 0, spec.name);
      K.audio.play(spec.sound);
      if (this.activeSynergies.has("shadowThunder") && this.heroId !== "ronin_hero") {
        const dx = Math.cos(cast.direction), dy = Math.sin(cast.direction);
        const length = A.dashDistance(p, dx, dy, R.dashSpeed * R.dashDuration * (this.hero.dashRangeMul ?? 1));
        this.shadowThunder(p, p.x + dx * length, p.y + dy * length, true);
      }
      if (this.heroId === "ronin_hero") {
        p.ultimateDash = cast;
        this.startDash();
        if (this.activeSynergies.has("shadowThunder")) this.shadowThunder(p, p.dashEndX, p.dashEndY, true);
        this.roninUltimate(p, cast);
      } else if (this.heroId === "blind_master") {
        this.bladeWave(cast, cast.direction, 1400, cast.radius, 240 * scale, spec.color, cast);
      } else if (this.heroId === "onmyoji") {
        this.clearUltimateShots(cast, cast, false);
        this.effect("yin_yang", p.x, p.y, 1.2, radius, spec.color);
        for (const e of this.enemies) {
          if (e.hp <= 0 || K.dist(cast, e) > radius) continue;
          if (K.bossPhases[e.type]) e.bound = Math.max(e.bound, 2 * bossControlScale(e));
          else {
            e.stun = Math.max(e.stun, 2);
            e.vx = e.vy = 0;
          }
        }
        for (let i = 0; i < 3; i++) this.ultimateQueue.push({ cast, timer: .36 * (i + 1), talisman: true });
      } else {
        this.clearUltimateShots(cast, cast, false);
        if (this.heroId === "kunoichi") {
          this.swiftTimer = 2.5;
          this.effect("text", p.x, p.y - 26, .72, 0, "#eab3ff", 0, "紫影神速");
          refunds++;
          this.ultimateQueue.push({ cast, timer: dimensionDelay });
          this.effect("dimension_net", p.x, p.y, dimensionDelay, radius, spec.color, p.face);
          this.ultimateHit(cast, cast, 55, 0);
        } else {
          this.restoreShield(1, true);
          if (this.objectiveTimer) return;
          this.effect("magma_impact", p.x, p.y, .58, radius, spec.color, p.face);
          this.ultimateHit(cast, cast, 130, 760, 1.8);
          for (const offset of magmaAngles) {
            const direction = p.face + offset;
            const x = p.x + Math.cos(direction) * radius;
            const y = p.y + Math.sin(direction) * radius;
            const reach = A.fissureReach(p, x - p.x, y - p.y);
            if (!reach) continue;
            const effect = this.effect("magma_fissure", p.x, p.y, 2.6, radius * reach, "#ff6433", direction);
            this.magma.push({ effect, cast, x: p.x + (x - p.x) * reach, y: p.y + (y - p.y) * reach });
          }
        }
      }
      if (refunds) this.recoverDash(refunds);
    }

    shadowThunder(origin, endX, endY, quiet) {
      for (const [i, at] of [.25, .55, .85].entries()) {
        this.synergyQueue.push({
          x: origin.x + (endX - origin.x) * at, y: origin.y + (endY - origin.y) * at,
          timer: .09 * (i + 1), source: quiet ? "quiet_ultimate" : "player"
        });
      }
    }

    updateSynergies(dt) {
      for (const strike of this.synergyQueue) {
        strike.timer -= dt;
        if (strike.timer > 0) continue;
        if (strike.target) {
          const e = strike.target;
          if (e.hp <= 0) continue;
          this.effect("rend_cross", e.x, e.y, .28, e.r + 22, "#e0edff");
          this.damage(e, 55, this.player, 0, "player", null, 30);
        } else {
          this.effect("bolt", strike.x, strike.y, .34, 48, "#c28aff");
          this.blast(strike, 48, 46, 0, "#a672f0", strike.source);
        }
        if (this.objectiveTimer) return;
      }
      this.synergyQueue = this.synergyQueue.filter(strike => strike.timer > 0);
    }

    clearUltimateShots(origin, cast, reflect) {
      const count = this.shots.length;
      for (let i = 0; i < count; i++) {
        const shot = this.shots[i];
        if (!shot.live || !shot.hostile || K.dist(origin, shot) > cast.radius) continue;
        shot.live = false;
        this.effect("cut", shot.x, shot.y, .23, 15, this.hero.ultimate.color, cast.direction - .66);
        if (reflect) this.reflectShot(shot, cast.scale, cast);
      }
    }

    ultimateHit(origin, cast, amount, force, stun = 0, executed = null) {
      this.hitTotems(origin, cast.radius, amount * cast.scale, true, false);
      if (this.objectiveTimer) return;
      for (const prop of this.props) {
        if (prop.alive && prop.type === "curse_lantern" && this.inGroundRange(origin, prop, cast.radius + prop.r)) {
          this.activate(prop, false, amount * cast.scale * this.styleDamage, null, true);
        }
      }
      const count = this.enemies.length;
      const p = this.player;
      const sweeping = p.dash > 0 && p.ultimateDash === cast;
      for (let i = 0; i < count; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || executed?.has(e) || K.dist(origin, e) > cast.radius) continue;
        if (sweeping && (e.broken || clashWindow(e)) && this.dashCorridorContains(e)) continue;
        if (stun && (this.heroId === "oni_samurai" || e.type === "shield_oni")) {
          e.stage = "idle";
          e.stun = Math.max(e.stun, stun * bossControlScale(e));
        }
        this.damage(e, amount * cast.scale, origin, force, "ultimate", cast);
        if (this.objectiveTimer) return;
      }
    }

    dashCorridorContains(e) {
      const p = this.player;
      const along = K.clamp((e.x - p.x) * p.dx + (e.y - p.y) * p.dy, 0, p.dashSpeed * p.dash);
      const x = p.x + p.dx * along, y = p.y + p.dy * along;
      return Math.hypot(e.x - x, e.y - y) <= p.r + e.r + 8 && A.trace(x, y, e.x, e.y) === 1;
    }

    roninUltimate(origin, cast, executed = null) {
      this.clearUltimateShots(origin, cast, true);
      this.ultimateHit(origin, cast, 95, 210, 1.2, executed);
      this.effect("iai_cross", origin.x, origin.y, .42, cast.radius, "#fff4da", cast.direction);
    }

    updateUltimateQueue(dt) {
      for (const entry of this.ultimateQueue) {
        entry.timer -= dt;
        if (entry.timer > 0) continue;
        const { cast } = entry;
        if (entry.talisman) {
          const targets = [...this.enemies, ...this.totems].filter(body => body.hp > 0);
          targets.sort((a, b) => K.dist(cast, a) - K.dist(cast, b));
          const ordered = new Set();
          for (let i = 0; i < 3 && !this.objectiveTimer && !this.finalBossDown; i++) {
            const origin = targets.find(body => body.hp > 0 && !ordered.has(body)) ||
              targets.find(body => body.hp > 0) || cast;
            ordered.add(origin);
            const radius = 56 * cast.radius / 270;
            this.effect("talisman_strike", origin.x, origin.y, .44, radius, "#ff957e");
            this.talismanHit(origin, radius, 48 * cast.scale, cast);
          }
          K.audio.play("talisman_burst");
          this.shake = Math.max(this.shake, 7);
          continue;
        }
        this.ultimateHit(cast, cast, 75, 330);
        this.effect("dimension_shatter", cast.x, cast.y, .62, cast.radius, "#f6baff", cast.direction);
        this.shake = Math.max(this.shake, 14);
        K.audio.play("dimension_shatter");
      }
      this.ultimateQueue = this.ultimateQueue.filter(entry => entry.timer > 0);
    }

    target(from, predicate, canTargetProp = null) {
      let closest = null;
      let distance = Infinity;
      const consider = body => {
        const d = K.dist(from, body);
        if (d < distance && predicate(body, d)) {
          distance = d;
          closest = body;
        }
      };
      for (const e of this.enemies) if (e.hp > 0) consider(e);
      for (const totem of this.totems) if (totem.hp > 0) consider(totem);
      if (canTargetProp) {
        for (const p of this.props) if (p.alive && canTargetProp(p)) consider(p);
      }
      return closest;
    }

    petalTarget(from) {
      return this.target(from, e => A.trace(from.x, from.y, e.x, e.y) === 1) || this.target(from, () => true);
    }

    bladeWave(origin, direction, reach, halfWidth, amount, color, cast = null, weapon = null, noIntent = false) {
      const dx = Math.cos(direction), dy = Math.sin(direction);
      const edge = Math.min(dx > 0 ? (A.halfW - origin.x) / dx : dx < 0 ? (-A.halfW - origin.x) / dx : Infinity,
        dy > 0 ? (A.halfH - origin.y) / dy : dy < 0 ? (-A.halfH - origin.y) / dy : Infinity);
      const limit = Math.min(reach, edge);
      const endX = origin.x + dx * limit, endY = origin.y + dy * limit;
      const length = limit * A.trace(origin.x, origin.y, endX, endY, 0, !weapon);
      this.effect(cast ? "blind_ultimate" : "blade_wave", origin.x, origin.y, cast ? .56 : .29, length, color, direction).width = halfWidth;
      const inLine = body => {
        const x = body.x - origin.x, y = body.y - origin.y;
        const along = x * dx + y * dy;
        return along >= 0 && along <= length + body.r && Math.abs(x * dy - y * dx) <= halfWidth + body.r &&
          A.trace(origin.x, origin.y, body.x, body.y, 0, !weapon) === 1;
      };
      if (cast) {
        for (const shot of this.shots) {
          if (!shot.live || !shot.hostile || !inLine(shot)) continue;
          shot.live = false;
          this.effect("cut", shot.x, shot.y, .24, 17, color, direction);
        }
      }
      for (const body of [...this.enemies, ...this.totems]) {
        if (body.hp <= 0 || !inLine(body)) continue;
        if (weapon) this.meleeHit(body, amount, origin, weapon);
        else this.damage(body, cast && body === this.boss ? 280 * cast.scale : amount, origin, 0,
          cast ? "ultimate" : noIntent ? "quiet_dash" : "dash", cast);
        if (this.objectiveTimer) return;
      }
      for (const prop of this.props) {
        if (prop.alive && isCurseLantern(prop) && inLine(prop)) {
          const damage = amount * (cast ? 1 : this.stillWaterScale);
          this.activate(prop, false, damage * this.styleDamage, null, Boolean(cast) || noIntent);
        }
      }
    }

    talismanHit(origin, radius, amount, cast = null) {
      for (const body of [...this.enemies, ...this.totems]) {
        if (body.hp <= 0 || !this.inGroundRange(origin, body, radius + body.r)) continue;
        this.damage(body, amount, origin, 0, cast ? "ultimate" : "dash", cast);
        if (!cast && !body.totem && body.hp > 0) body.cursed = 2.2;
        if (this.objectiveTimer) return;
      }
      for (const prop of this.props) {
        if (prop.alive && isCurseLantern(prop) && this.inGroundRange(origin, prop, radius + prop.r)) {
          this.activate(prop, false, amount);
        }
      }
    }

    updateTalismans(dt) {
      for (const trap of this.talismanTraps) {
        trap.timer -= dt;
        if (trap.timer > 0) continue;
        this.effect("talisman_burst", trap.x, trap.y, .41, 102, "#ff9f87");
        K.audio.play("talisman_burst");
        this.talismanHit(trap, 102, 44 * trap.scale);
      }
      this.talismanTraps = this.talismanTraps.filter(trap => trap.timer > 0);
    }

    lockTarget(aim) {
      const p = this.player;
      const w = K.weapons[this.weapon];
      const katanaSweep = this.weapon === "katana" && p.comboStep === 2;
      const range = (katanaSweep ? katanaSweepRange : w.range) * (w.melee ? this.frostReach : 1);
      const camera = this.camera;
      const visible = (b, distance) =>
        distance <= range + (w.melee ? b.r : 0) &&
        b.x >= camera.x && b.x <= camera.x + K.view.w &&
        b.y >= camera.y && b.y <= camera.y + K.view.h &&
        A.trace(p.x, p.y, b.x, b.y) === 1;
      const canTargetProp = prop => prop.type === "barrel" || isCurseLantern(prop) || prop.type === "cursed_urn" ||
        (prop.mechanism && !prop.cooldown && this.enemies.length && K.dist(p, prop) < 118) ||
        (w.melee && prop.type === "cart" && !prop.moving);
      if (aim == null && (this.weapon === "nodachi" || katanaSweep)) {
        this.lockedTarget = this.target(p, (b, d) => !b.totem && visible(b, d));
        if (this.lockedTarget) return;
        if (!p.fire && !p.dash) {
          let nearest = range;
          for (const s of this.shots) {
            if (!s.live || !s.hostile || !cleavableShots.has(s.type) ||
                (p.x - s.x) * s.vx + (p.y - s.y) * s.vy <= 0) continue;
            const distance = K.dist(p, s);
            if (distance > nearest || A.trace(p.x, p.y, s.x, s.y) < 1) continue;
            this.lockedTarget = s;
            nearest = distance;
          }
          if (this.lockedTarget) return;
        }
      }
      this.lockedTarget = this.target(p, (b, d) => !b.mechanism && visible(b, d), canTargetProp) ||
        this.target(p, (b, d) => b.mechanism && visible(b, d), canTargetProp);
    }

    shoot() {
      const p = this.player;
      const w = K.weapons[this.weapon];
      const aim = angle(p, this.lockedTarget);
      p.aim = aim;
      p.attackAnim = 1;
      p.handFlip *= -1;
      if (!p.dash && !p.moving) p.face = aim;
      const needles = this.weapon === "fan" ? [-.24, -.12, 0, .12, .24] : [0];
      const ember = this.soulLevel("ember_blast");
      const burst = ember && ++this.emberShots % 3 === 0 ? { fired: false } : null;
      const damage = w.damage * this.damageScale;
      for (const needle of needles) {
        const type = this.weapon;
        const shot = this.projectile(p, aim + needle, w.speed, damage, w.radius, w.range / w.speed,
          type, w.color, false, type === "slash" || type === "bow");
        shot.ember = burst;
      }
      this.splitBlades(aim, w.speed, damage, w.range);
      p.ammo--;
      p.fire = this.attackInterval(w);
      if (!p.ammo) p.reload = this.reloadTime;
      K.audio.play(this.weapon);
    }

    attackInterval(w) {
      return w.interval / this.attackTempo;
    }

    splitBlades(aim, speed, damage, range) {
      const p = this.player;
      const critical = Boolean(p.burst);
      for (const spread of sakuraSplits[this.soulLevel("sakura_split")]) {
        this.projectile(p, aim + spread * p.handFlip, speed, damage * (critical ? 1.5 : 1), 4,
          range / speed, "sakura_blade", "#ffadc8", false, critical);
      }
      if (critical) this.effect("draw_glint", p.x, p.y - 10, .22, 18, "#ff9fc6", aim);
      p.burst = 0;
    }

    beginCharge() {
      const p = this.player;
      if (!K.weapons[this.weapon].melee || this.phase !== "battle" || this.objectiveTimer ||
          this.bossEntrance || this.finalBossDown || p.dash || this.ultimateQueue.length || p.charging) return false;
      p.charging = true;
      p.chargeAim = p.face;
      p.stanceCharge = !p.retainCharge && p.chargeStance > 1e-8;
      return true;
    }

    cancelCharge() {
      const p = this.player;
      p.charging = p.chargeReady = p.stanceCharge = p.carryCharge = false;
      p.chargeTime = p.chargeStance = p.chargeDash = p.retainCharge = 0;
      p.dashReleaseAim = null;
      p.lightBuffer.length = 0;
    }

    updateCharge(dt, input) {
      const p = this.player;
      if (!p.charging) return;
      p.chargeAim = input.chargeAim ?? input.aim ?? (input.x || input.y ? Math.atan2(input.y, input.x) : p.face);
      if (p.chargeReady) return;
      p.chargeTime += dt;
      if (p.chargeTime + 1e-8 >= this.chargeDuration) {
        p.chargeReady = true;
        const aim = p.chargeAim;
        this.effect("draw_glint", p.x + Math.cos(aim) * 22, p.y + Math.sin(aim) * 22 - 8, .28, 30, "#fff9dd", aim);
        K.audio.play("charge_ready");
      }
    }

    meleeAim() {
      const p = this.player;
      const camera = this.camera;
      const visible = body => body.x >= camera.x && body.x <= camera.x + K.view.w &&
        body.y >= camera.y && body.y <= camera.y + K.view.h && A.trace(p.x, p.y, body.x, body.y) === 1;
      let target = this.target(p, visible, isCurseLantern);
      let nearest = target ? K.dist(p, target) : Infinity;
      for (const shot of this.shots) {
        if (!shot.live || !shot.hostile || (p.x - shot.x) * shot.vx + (p.y - shot.y) * shot.vy <= 0) continue;
        const distance = K.dist(p, shot);
        if (distance >= nearest || !visible(shot)) continue;
        nearest = distance;
        target = shot;
      }
      return target ? angle(p, target) : p.face;
    }

    releaseCharge(aim, dashQueued = false) {
      const p = this.player;
      if (!p.charging) return;
      if (p.carryCharge || (dashQueued && p.chargeReady && !p.retainCharge)) {
        p.dashReleaseAim = aim;
        return;
      }
      p.charging = false;
      const w = K.weapons[this.weapon];
      const ready = p.chargeReady;
      const combo = p.retainCharge > 0 && p.chargeComboCooldown <= 1e-8;
      p.chargeReady = p.stanceCharge = false;
      p.retainCharge = 0;
      p.chargeTime = 0;
      if (ready) {
        p.lightBuffer.length = 0;
        if (combo) {
          p.chargeComboCooldown = 5;
          this.effect("text", p.x, p.y - 46, .85, 0, "#fff0ad", 0, "闪蓄合击!");
        }
        this.chargedBlade(aim, w, combo ? 1.12 : 1);
        if (combo) this.gainStyle(12);
      } else if (!p.fire && !p.lightBuffer.length) this.swingBlade(aim, w);
      else if (p.fire <= .10 + 1e-8 && p.lightBuffer.length < 2) p.lightBuffer.push(aim);
    }

    updateChargeWindows(dt) {
      const p = this.player;
      p.chargeStance = Math.max(0, p.chargeStance - dt);
      p.chargeComboCooldown = Math.max(0, p.chargeComboCooldown - dt);
      if (p.retainCharge > 0) {
        p.retainCharge = p.retainCharge <= dt + 1e-8 ? 0 : p.retainCharge - dt;
        if (!p.retainCharge) this.cancelCharge();
      }
    }

    cutShots(inReach, w, charged = false) {
      let intent = 0;
      let cut = false;
      let sniper = false;
      for (const shot of this.shots) {
        if (!shot.live || !shot.hostile || (!charged && !cleavableShots.has(shot.type)) || !inReach(shot)) continue;
        shot.live = false;
        cut = true;
        if (!shot.noIntent) intent += w.parryIntent;
        this.effect("spark", shot.x, shot.y, .26, 23, "#ffdd91");
        if (shot.type === "bullet") {
          sniper = true;
          this.effect("text", shot.x, shot.y - 25, .82, 0, "#fff0bb", 0, "破弹绝斩!");
        }
      }
      if (intent) this.gainIntent(Math.min(15, intent), true, 0, true, false);
      if (cut) K.audio.play("blade_parry");
      if (sniper) K.audio.play("charge_break");
    }

    bladeArc(origin, aim, range, halfArc, color, duration) {
      const slash = this.effect("weapon_arc", origin.x, origin.y, duration, range, color, aim);
      slash.halfArc = halfArc;
      slash.side = this.player.handFlip;
      return (body, padding = 0) => K.dist(origin, body) <= range + padding &&
        Math.abs(angleDelta(aim, angle(origin, body))) <= halfArc &&
        A.trace(origin.x, origin.y, body.x, body.y) === 1;
    }

    swingBlade(aim, w) {
      const p = this.player;
      const weapon = this.weapon;
      const step = p.comboStep;
      const finisher = weapon === "katana" && step === 2;
      const amount = (weapon === "katana" ? katanaDamage[step] : w.damage) * this.damageScale;
      const range = (finisher ? katanaSweepRange : w.range) * this.frostReach;
      const halfArc = (finisher ? 150 : w.arc) * Math.PI / 360;
      const color = weapon === "katana" ? katanaColors[step] : w.color;
      p.aim = aim;
      p.attackAnim = 1;
      p.handFlip = weapon === "katana" ? (step === 1 ? -1 : 1) : -p.handFlip;
      if (!p.moving) p.face = aim;
      if (weapon === "katana") {
        p.comboStep = (step + 1) % 3;
        p.comboTimer = 1.1;
      }
      p.fire = this.attackInterval(w);
      const inArc = this.bladeArc(p, aim, range, halfArc, color, w.swing);
      K.audio.play(w.sound);
      this.cutShots(inArc, w);
      if (!this.bladeStrike(p, aim, inArc, amount, range)) return;
      if (finisher) this.bladeWave(p, aim, 360, 14, 42 * this.damageScale, color, null, weapon);
    }

    chargedBlade(aim, w, comboScale = 1) {
      const p = this.player;
      const weapon = this.weapon;
      const dx = Math.cos(aim), dy = Math.sin(aim);
      const reach = this.frostReach;
      p.aim = p.face = aim;
      p.attackAnim = 1;
      p.handFlip *= -1;
      p.fire = this.attackInterval(w);
      this.shake = Math.max(this.shake, 10);
      K.audio.play("charge_release");
      let inReach, range, damage, posture, hits = 1;
      if (weapon === "katana") {
        A.move(p, dx * 36, dy * 36);
        const inArc = this.bladeArc(p, aim, 160 * reach, 75 * Math.PI / 180, "#fff3cc", .36);
        range = 520 * reach;
        const length = range * A.trace(p.x, p.y, p.x + dx * range, p.y + dy * range, 0, true);
        const width = 27;
        this.effect("charge_wave", p.x, p.y, .42, length, "#ffe3a0", aim).width = width;
        inReach = (body, padding = 0) => {
          const x = body.x - p.x, y = body.y - p.y;
          const along = x * dx + y * dy;
          return inArc(body, padding) || (along >= 0 && along <= length + padding &&
            Math.abs(x * dy - y * dx) <= width + padding && A.trace(p.x, p.y, body.x, body.y, 0, true) === 1);
        };
        damage = 145;
        posture = 40;
      } else if (weapon === "nodachi") {
        range = 215 * reach;
        inReach = this.bladeArc(p, aim, range, Math.PI, "#ffdb89", .45);
        damage = 175;
        posture = 48;
      } else {
        const startX = p.x, startY = p.y;
        const distance = A.dashDistance(p, dx, dy, 115, 0);
        p.x += dx * distance;
        p.y += dy * distance;
        p.inv = Math.max(p.inv, .24);
        p.windstep = 1.2;
        range = 118 * reach;
        hits = 5;
        for (let i = 0; i < hits; i++) {
          const along = distance * i / (hits - 1);
          this.effect("charge_cross", startX + dx * along, startY + dy * along,
            .22 + i * .036, range * (.43 + i * .11), "#ff618a", aim + i * .29);
        }
        inReach = (body, padding = 0) => {
          const along = K.clamp((body.x - startX) * dx + (body.y - startY) * dy, 0, distance);
          const x = startX + dx * along, y = startY + dy * along;
          return Math.hypot(body.x - x, body.y - y) <= range + padding && A.trace(x, y, body.x, body.y) === 1;
        };
        damage = 33;
        posture = 38;
      }
      this.cutShots(inReach, w, true);
      this.bladeStrike(p, aim, inReach, damage * this.damageScale * comboScale, range, posture, hits);
    }

    bladeStrike(origin, aim, inReach, amount, range, posture = 0, hits = 1) {
      const weapon = this.weapon;
      const boss = this.boss;
      const interrupted = () => this.battleEnding || (boss && !boss.hp);
      let danceRefund = hits > 1;
      let impact = null;
      for (const body of [...this.enemies, ...this.totems]) {
        if (body.hp <= 0 || !inReach(body, body.r)) continue;
        if (hits > 1 && !body.totem) {
          body.rend = 0;
          this.effect("rend_cross", body.x, body.y, .31, body.r + 20, "#ff618a");
        }
        for (let i = 0; i < hits && body.hp > 0; i++) {
          if (this.meleeHit(body, amount, origin, weapon, posture, i === hits - 1)) {
            impact ??= body;
            if (danceRefund) {
              this.refundDash(.45);
              danceRefund = false;
            }
          }
          if (interrupted()) return false;
        }
      }
      for (const prop of this.props) {
        if (!prop.alive || !inReach(prop, prop.r)) continue;
        const hp = prop.hp;
        this.activate(prop, false, amount * hits * this.styleDamage * this.stillWaterScale, aim);
        if (danceRefund && prop.hp < hp) {
          this.refundDash(.45);
          danceRefund = false;
        }
        if (interrupted()) return false;
        impact ??= prop;
      }
      if (this.soulLevel("ember_blast") && ++this.emberShots % 3 === 0 && impact) {
        this.emberBurst({ x: impact.x, y: impact.y }, "melee");
        if (interrupted()) return false;
      }
      this.splitBlades(aim, 680, amount * hits, range);
      return true;
    }

    meleeHit(body, amount, origin, weapon, chargedPosture = 0, lastHit = true) {
      if (body.type === "shield_oni") {
        const front = Math.cos(angleDelta(body.face, angle(body, origin)));
        if (weapon === "nodachi" && (chargedPosture || front >= shieldFront)) {
          body.stun = Math.max(body.stun, chargedPosture ? .7 : .45);
          body.stage = "idle";
        } else if (!chargedPosture && front >= shieldFront && !body.stun) {
          this.effect("ricochet", body.x, body.y, .18, 21, "#fff9e8", angle(body, origin));
          K.audio.play("clang");
          return false;
        }
        if (!chargedPosture && front <= -shieldFront) amount = this.backstab(body, amount);
      }
      if (!chargedPosture && weapon === "wakizashi" && !body.totem && ++body.rend === 3) {
        body.rend = 0;
        amount += 46 * this.damageScale;
        const p = this.player;
        p.windstep = .8;
        if (p.recharge > 0) {
          p.recharge = Math.max(0, p.recharge - .30);
          if (!p.recharge) this.recoverDash();
        }
        this.effect("rend_cross", body.x, body.y, .31, body.r + 20, "#ff618a");
      }
      if (!body.totem && lastHit) {
        this.gainIntent(1.4);
        if (!K.bossPhases[body.type]) body.stun = Math.max(body.stun, .1);
      }
      const posture = chargedPosture || (weapon === "nodachi" ? 18 : weapon === "katana" ? 12 : 10);
      const sweep = chargedPosture && weapon === "nodachi";
      const force = !lastHit || sweep || K.bossPhases[body.type] ? 0 : weapon === "nodachi" ? 220 : 160;
      this.damage(body, amount, origin, force, "melee_hit", null, lastHit ? posture : 0);
      if (lastHit && !body.totem && body.hp > 0) {
        if (sweep && !K.bossPhases[body.type]) this.pushEnemy(body, origin, 440, false);
        if (this.soulLevel("soul_reap")) body.marks = Math.min(3, body.marks + 1);
      }
      return true;
    }

    projectile(origin, direction, speed, damage, r, life, type, color, hostile, piercing = false, spin = 0) {
      if (hostile && this.pacts.has("crimson_thirst")) speed *= 1.15;
      const vx = Math.cos(direction) * speed;
      const vy = Math.sin(direction) * speed;
      const shot = {
        x: origin.x, y: origin.y, vx, vy, speed, damage, r, life, type, color, hostile, piercing, spin,
        hit: new Set(), live: true, target: null, noIntent: false, burnDamage: 0
      };
      this.shots.push(shot);
      return shot;
    }

    reflectShot(shot, scale, cast = null, critical = shot.type === "bullet") {
      const target = this.target(shot, () => true);
      const direction = target ? angle(shot, target) : Math.atan2(-shot.vy, -shot.vx);
      const blade = this.projectile(shot, direction, 1000, R.parryDamage * scale * (critical ? 1.75 : 1),
        6, 1.15, "parry", critical ? "#ff9475" : "#ffe185", false);
      if (critical) this.effect("text", shot.x, shot.y - 32, .85, 0, "#ffd1a3", 0, "完美狙反!");
      blade.target = target;
      blade.cast = cast;
      blade.noIntent = shot.noIntent || Boolean(cast);
      return blade;
    }

    parry(shot) {
      const p = this.player;
      shot.live = false;
      const cast = p.ultimateDash;
      this.reflectShot(shot, cast ? cast.scale : this.damageScale, cast || null);
      this.souls += 2;
      this.gainStyle(18);
      if (cast) return;
      if (p.chargeDash) p.chargeDash = 2;
      if (this.heroId === "blind_master" && p.dash) {
        if (!shot.noIntent) p.dashParried = 1;
        else if (!p.dashParried) p.dashParried = -1;
      }
      this.parries++;
      this.parryChain = Math.min(6, this.parryChain + 1);
      this.maxParryChain = Math.max(this.maxParryChain, this.parryChain);
      if (this.parries === 20) this.onChange("seal", "parry_master");
      if (this.parryChain === 4) this.onChange("seal", "parry_chain4");
      this.parryChainTimer = 1.8;
      const trialParry = this.trial ? this.trial.affix.parry : 1;
      if (!shot.noIntent) {
        if (this.pacts.has("crimson_thirst")) this.gainIntent(12, true, 0, true);
        this.gainIntent(26 * trialParry, false, this.heroId === "kunoichi" && this.parryChain > 1 ? 5 : 0);
      }
      const thunder = this.soulLevel("thunder_counter");
      const aegis = this.soulLevel("aegis_parry");
      const chrono = this.soulLevel("chrono_guard");
      if (thunder) {
        if (!shot.noIntent) this.gainIntent(C.thunder_counter.intent[thunder - 1], true);
        const struck = new Set();
        let from = shot;
        for (let i = 0; i < thunder; i++) {
          const e = this.target(from, body => !struck.has(body), isCurseLantern);
          if (!e) break;
          this.effect("chain", from.x, from.y, .24, K.dist(from, e), "#ad82fc", angle(from, e));
          this.effect("bolt", e.x, e.y, .34, 30, "#e4caff");
          this.damage(e, C.thunder_counter.damage[thunder - 1] * this.damageScale, from, 0,
            shot.noIntent ? "quiet_ultimate" : "thunder");
          if (this.objectiveTimer || this.phase !== "battle") return;
          if (!e.totem && !isCurseLantern(e)) e.stun = Math.max(e.stun, bossControlScale(e));
          struck.add(e);
          from = e;
        }
        if (struck.size) K.audio.play("thunder");
        if (this.activeSynergies.has("thunderPetals")) {
          this.seekPetals(p, 5, 24 * this.damageScale, "#fcb0e2", shot.noIntent);
        }
      }
      const fullShield = p.shield === this.maxShields;
      if (fullShield && aegis === 3 && !shot.noIntent) this.gainIntent(24, true);
      if (fullShield && (aegis === 3 || this.activeSynergies.has("shieldThunder"))) {
        this.shieldShock(shot.noIntent);
      } else if (aegis && ++this.shieldParries >= (aegis === 1 ? 2 : 1)) {
        this.shieldParries = 0;
        this.restoreShield(1, shot.noIntent);
      }
      if (this.objectiveTimer) return;
      if (chrono) {
        this.chronoTimer = C.chrono_guard.time[chrono - 1];
        this.effect("ring", shot.x, shot.y, .4, 72, "#b7a0ff");
      }
      this.recoverDash();
      this.stop = Math.max(this.stop, R.hitStop);
      this.shake = Math.max(this.shake, 5);
      const combo = this.parryChain > 1 ? ` ×${this.parryChain}` : "";
      this.effect("text", shot.x + random(-9, 9), shot.y - 27, .79, 0, "#fff1b6", 0, `⚔ 弹反${combo}!`);
      this.effect("ring", shot.x, shot.y, .22, 36, "#ffdf88");
      K.audio.play("parry", this.parryChain);
    }

    restoreShield(amount, quiet = false, executed = null) {
      const p = this.player;
      if (p.shield === this.maxShields) return;
      p.shield = Math.min(this.maxShields, p.shield + amount);
      if (p.shield === this.maxShields && this.activeSynergies.has("shieldThunder")) this.shieldShock(quiet, executed);
    }

    shieldShock(quiet, executed = null) {
      const p = this.player;
      const lightning = this.activeSynergies.has("shieldThunder");
      const radius = lightning ? 175 : 110;
      this.effect("ring", p.x, p.y, .4, radius, lightning ? "#c9abff" : "#a6e8ff");
      for (const e of this.enemies) {
        if (e === executed || e.hp <= 0 || K.dist(p, e) > radius) continue;
        this.pushEnemy(e, p, 480, false);
        if (!lightning) continue;
        e.stun = Math.max(e.stun, bossControlScale(e));
        this.effect("bolt", e.x, e.y, .26, 22, "#d9baff");
        this.damage(e, 55, p, 0, quiet ? "quiet_ultimate" : "player");
        if (this.objectiveTimer) return;
      }
      if (lightning) K.audio.play("thunder");
    }

    interruptAttack(e) {
      if (e.type === "miniboss" && clashStages.miniboss.includes(e.stage)) {
        e.cooldown = lightningRecovery * e.attackRate;
      }
      e.stage = "idle";
      e.wind = e.windTotal = e.combo = 0;
      e.vx = e.vy = 0;
      if (e.type === "crimson_moon") {
        e.shadows = [];
        this.zones = this.zones.filter(zone => zone.attacker !== e);
      }
    }

    hitPosture(e, amount) {
      if (!e.maxPosture || e.broken) return;
      e.postureIdle = 0;
      e.posture = Math.min(e.maxPosture, e.posture + amount);
      if (e.posture < e.maxPosture) return;
      e.broken = K.bossPosture[e.type] ? 2.4 : 2.6;
      this.interruptAttack(e);
      this.gainStyle(24);
      this.shake = Math.max(this.shake, 10);
      this.effect("ring", e.x, e.y, .42, e.r + 47, "#ff9864");
      this.effect("text", e.x, e.y - e.r - 42, .85, 0, "#ffc274", 0, "体干破架!");
      K.audio.play("posture_break");
    }

    clash(e, cast) {
      const p = this.player;
      e.clashed = true;
      this.interruptAttack(e);
      e.stun = Math.max(e.stun, e.maxPosture ? .55 : .9);
      p.inv = Math.max(p.inv, .18);
      this.clashes++;
      this.refundDash(this.dashCooldown * .5);
      if (cast) cast.clashed = true;
      else {
        if (p.chargeDash) p.chargeDash = 2;
        this.gainIntent(18, true, 0, true);
      }
      this.gainStyle(34);
      this.stop = Math.max(this.stop, .065);
      this.shake = Math.max(this.shake, 11);
      this.effect("clash_cross", e.x, e.y, .34, e.r + 35, "#ffdb8b");
      this.effect("text", e.x, e.y - e.r - 30, .8, 0, "#fff2b8", 0, "拼刀看破!");
      K.audio.play("clash");
      if (e.maxPosture) this.hitPosture(e, K.bossPosture[e.type] ? 55 : 65);
      else this.damage(e, 42, p, 0, cast ? "quiet_ultimate" : "player", cast || null);
    }

    deathblow(e, cast) {
      const p = this.player;
      const boss = Boolean(K.bossPosture[e.type]);
      const amount = boss ? Math.max(240, Math.round(e.maxHp * .16)) : e.hp;
      e.broken = e.posture = 0;
      p.executed.add(e);
      this.deathblows++;
      this.gainStyle(42);
      this.stop = Math.max(this.stop, .085);
      this.shake = Math.max(this.shake, 17);
      this.effect("deathblow_cross", e.x, e.y, .48, e.r + 58, "#ff365e");
      this.effect("text", e.x, e.y - e.r - 32, .95, 0, "#ffa0a8", 0, "居合忍杀!");
      K.audio.play("deathblow");
      this.damage(e, amount, p, 0, cast ? "quiet_deathblow" : "deathblow");
      if (boss && !this.finalBossDown) this.restoreShield(1, Boolean(cast), e);
      else if (boss) p.shield = Math.min(this.maxShields, p.shield + 1);
    }

    queueIceBurst(e, quiet) {
      this.iceBursts.push({ origin: e, source: quiet ? "quiet_ultimate" : "player" });
    }

    dashStep(dx, dy) {
      const p = this.player;
      const ax = p.x;
      const ay = p.y;
      p.x += dx;
      p.y += dy;
      const reach = (body, radius) =>
        K.segmentDistance(ax, ay, p.x, p.y, body.x, body.y) <= radius &&
        A.trace(p.x, p.y, body.x, body.y) === 1;
      const count = this.shots.length;
      const parryReach = this.parryRadius;
      for (let i = 0; i < count; i++) {
        const shot = this.shots[i];
        if (!shot.live || !shot.hostile || !reach(shot, parryReach + shot.r)) continue;
        this.parry(shot);
        if (this.objectiveTimer || this.phase !== "battle") return;
      }
      const cast = p.ultimateDash;
      const strike = R.dashDamage * (cast ? cast.scale : this.damageScale * p.drawScale);
      for (const totem of this.totems) {
        if (totem.hp <= 0 || p.struck.has(totem) || !reach(totem, p.r + totem.r + 8)) continue;
        p.struck.add(totem);
        this.damageTotem(totem, strike, Boolean(cast), !cast);
      }
      if (this.objectiveTimer) return;
      const frost = cast ? -1 : this.soulLevel("frost_step") - 1;
      const flame = !cast && this.soulLevel("flame_trail") === 3;
      const icefire = this.activeSynergies.has("icefire");
      const deepFrost = this.activeSynergies.has("deepFrost");
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const broken = e.broken > 0;
        const canClash = p.dash > 0 && clashWindow(e);
        if (frost >= 0 && reach(e, C.frost_step.radius[frost])) {
          if (!K.bossPosture[e.type] || (!e.frozen && !e.freezeImmunity)) {
            e.frozen = Math.max(e.frozen, (C.frost_step.time[frost] + (deepFrost ? .45 : 0)) * bossControlScale(e));
          }
          if (deepFrost && !p.frostStruck.has(e)) {
            p.frostStruck.add(e);
            this.hitPosture(e, 28);
          }
        }
        if (flame && e.flameHit > 0 && e.infernoUntil <= this.time && reach(e, p.r + e.r + 8)) {
          this.igniteFlame(e);
          if (this.objectiveTimer || this.phase !== "battle") return;
          if (e.hp <= 0) continue;
        }
        if (p.struck.has(e) || !reach(e, p.r + e.r + 8)) continue;
        p.struck.add(e);
        if (p.dash > 0 && broken) {
          this.deathblow(e, cast);
          if (this.objectiveTimer || this.phase !== "battle" || this.finalBossDown) return;
          if (icefire && e.frozen > 0 && e.hp > 0) {
            this.queueIceBurst(e, Boolean(cast));
            p.iceStruck.add(e);
          }
          continue;
        }
        if (canClash) {
          this.clash(e, cast);
          if (this.objectiveTimer || this.phase !== "battle") return;
          if (!e.hp) continue;
        }
        if (!cast && p.echoDash && e.marks > 0 && this.activeSynergies.has("echoSever")) {
          this.synergyQueue.push({ target: e, timer: .18 });
        }
        if (cast) this.damage(e, R.dashDamage * cast.scale, p, 235, canClash ? "quiet_ultimate" : "ultimate", cast);
        else {
          const damage = R.dashDamage * this.damageScale * p.drawScale;
          this.slashEnemy(e, e.type === "shield_oni" && !canClash ? this.backstab(e, damage) : damage, 235);
        }
        if (this.objectiveTimer || this.phase !== "battle") return;
        if (icefire && e.frozen > 0 && e.hp > 0) {
          this.queueIceBurst(e, Boolean(cast));
          p.iceStruck.add(e);
        }
        if (!p.ultimateDash) {
          if (this.styleRank === 4) this.effect("dash_sever", e.x, e.y, .32, e.r + 24, "#ffb54f", p.face - .58);
          if (this.heroId === "ronin_hero" && e.hp > 0) {
            this.effect("dash_mark", e.x, e.y, .18, e.r, dashIce, p.face - .65);
          } else {
            this.effect("arc", e.x, e.y, .13, 37, this.hero.color, p.face);
          }
        }
      }
      if (this.objectiveTimer) return;
      for (const prop of this.props) {
        if (prop.alive && !p.struck.has(prop) && reach(prop, p.r + prop.r + 7)) {
          p.struck.add(prop);
          const damage = strike * this.styleDamage * (cast ? 1 : this.stillWaterScale);
          this.activate(prop, true, damage, null, Boolean(cast));
          if (this.objectiveTimer || this.phase !== "battle") return;
        }
      }
    }

    finishDraw() {
      const p = this.player;
      const color = this.hero.color;
      const scale = this.damageScale * p.drawScale;
      const frost = this.soulLevel("frost_step") - 1;
      if (frost >= 0) this.effect("ring", p.x, p.y, .35, C.frost_step.radius[frost], "#a3dfff");
      if (this.soulLevel("shadow_petal")) this.shadowTimer = 1.6;
      if (this.styleRank === 4) {
        this.effect("dash_sever", p.x, p.y, .32, 54, "#ff8d48", p.face - .58);
        this.effect("dash_sever", p.x, p.y, .26, 45, "#ffe7a4", p.face - .43);
      }
      if (this.heroId === "blind_master") {
        if (p.dashParried) {
          this.effect("text", p.x, p.y - 32, .75, 0, color, 0, "明镜剑气!");
          this.bladeWave(p, p.face, 360, 18, 68 * scale, color, null, null, p.dashParried < 0);
        }
        K.audio.play("sheathe");
        return;
      }
      if (this.heroId === "onmyoji") return;
      if (this.heroId === "ronin_hero") {
        const targets = this.enemies.filter(e => e.hp > 0 && p.struck.has(e) && !p.executed.has(e));
        for (const e of targets) {
          this.effect("dash_sever", e.x, e.y, .32, e.r + 19, "#fff1eb", p.face - .72);
          this.slashEnemy(e, 14 * scale, 88);
        }
        K.audio.play("sheathe");
        return;
      }
      const heavy = this.heroId === "oni_samurai";
      const radius = heavy ? 108 : 78;
      const inArc = body => K.dist(p, body) <= radius &&
        (!heavy || Math.abs(angleDelta(p.face, angle(p, body))) <= heavyHalfArc) &&
        A.trace(p.x, p.y, body.x, body.y) === 1;
      if (heavy) {
        for (const prop of this.props) {
          if (prop.alive && isCurseLantern(prop) && inArc(prop)) this.activate(prop, false, 30 * scale);
        }
      }
      const targets = this.enemies.filter(e => e.hp > 0 && inArc(e) && !p.executed.has(e));
      for (const e of targets) {
        let damage = (heavy ? 30 : 22) * scale;
        if (e.type === "shield_oni") {
          if (heavy) {
            e.stage = "idle";
            e.stun = Math.max(e.stun, .9);
          } else damage = this.backstab(e, damage, false, 1);
        }
        this.slashEnemy(e, damage, heavy ? 365 : 135);
      }
      this.effect(heavy ? "dash_heavy" : "dash_cross", p.x, p.y, heavy ? .36 : .28, radius, color, p.face);
      if (heavy) this.shake = Math.max(this.shake, 6);
      K.audio.play(heavy ? "heavy_slash" : "cross_slash");
    }

    slashEnemy(e, damage, force) {
      const level = this.soulLevel("soul_reap");
      const marked = e.marks > 0;
      const executeAt = marked && !K.bossPosture[e.type]
        ? e.maxHp * ((level === 3 ? .25 : 0) + (this.stillWater ? .08 : 0)) : 0;
      if (e.hp >= executeAt) this.damage(e, damage, this.player, force, "dash");
      if (e.hp <= 0 || !marked) return;
      if (e.hp >= executeAt) {
        e.marks--;
        const markDamage = C.soul_reap.damage[level - 1] * this.damageScale * this.player.drawScale;
        this.damage(e, markDamage, this.player, 285, "dash");
        this.effect("text", e.x, e.y - 22, .55, 0, "#ffae79", 0, `追魂 ${Math.round(markDamage)}`);
      }
      if (e.hp > 0 && e.hp < executeAt) {
        this.damage(e, e.hp, this.player, 285, "execute");
        if (!e.hp) {
          this.player.recharge *= .65;
          this.effect("text", e.x, e.y - 26, .7, 0, "#ffcf80", 0, "断魂!");
        }
      }
    }

    igniteFlame(e) {
      e.infernoUntil = this.time + .7;
      const damage = C.flame_trail.damage[2] * this.damageScale;
      this.damage(e, damage, this.player, 180, "dash");
      this.blast(e, 95, damage, 245, "#ff7548");
      this.effect("flame_wave", e.x, e.y, .46, 95, "#ffb360");
    }

    updatePlayer(dt, input, battleStep = dt) {
      const p = this.player;
      const w = K.weapons[this.weapon];
      p.windstep = Math.max(0, p.windstep - dt);
      p.inv = Math.max(0, p.inv - dt);
      if (p.shield < this.maxShields) {
        p.shieldTimer += dt;
        if (p.shieldTimer >= (this.rules.shieldDelay ?? R.shieldDelay) + R.shieldInterval + (this.pacts.has("blood_oath") ? 1.8 : 0)) {
          this.restoreShield(1);
          if (this.objectiveTimer) return true;
          p.shieldTimer -= R.shieldInterval;
        }
      }
      if (p.recharge > 0) {
        p.recharge -= dt;
        if (p.recharge <= 0) this.recoverDash();
      }
      if (p.reload > 0) {
        p.reload -= dt;
        if (p.reload <= 0) this.refill();
      }
      p.fire = Math.max(0, p.fire - dt);
      p.attackAnim = Math.max(0, p.attackAnim - dt / w.swing);
      if (p.comboTimer > 0) {
        p.comboTimer = Math.max(0, p.comboTimer - dt);
        if (!p.comboTimer) p.comboStep = 0;
      }
      if (this.bufferedDash(input)) return true;
      if (p.dashReleaseAim !== null && !p.carryCharge) {
        const aim = p.dashReleaseAim;
        p.dashReleaseAim = null;
        this.releaseCharge(aim);
        if (this.battleEnding) return true;
      }
      if (w.melee) this.updateCharge(battleStep, input);
      p.moving = Boolean(input.x || input.y);
      if (p.dash > 0) {
        const startX = p.x, startY = p.y;
        const elapsed = Math.min(p.dash, dt);
        const distance = p.dashSpeed * elapsed;
        const steps = Math.max(1, Math.ceil(distance / R.dashStep));
        for (let i = 0; i < steps && this.phase === "battle" && !this.objectiveTimer && !this.finalBossDown; i++) {
          this.dashStep(p.dx * distance / steps, p.dy * distance / steps);
        }
        if (this.phase !== "battle" || this.objectiveTimer) return true;
        p.dash = Math.max(0, p.dash - elapsed);
        if (!p.dash) {
          p.x = p.dashEndX;
          p.y = p.dashEndY;
        }
        const color = p.ultimateDash ? dashGold : this.hero.color;
        if (!p.ultimateDash && (this.heroId === "ronin_hero" || this.heroId === "blind_master")) {
          const dx = p.x - p.dashStartX;
          const dy = p.y - p.dashStartY;
          p.drawLine.radius = Math.hypot(dx, dy);
          p.drawLine.direction = Math.atan2(dy, dx);
          p.drawLine.life = .35;
        }
        if (p.dashTrail <= elapsed) {
          const sample = p.dashTrail / elapsed;
          const x = startX + (p.x - startX) * sample;
          const y = startY + (p.y - startY) * sample;
          const ghost = this.effect("afterimage", x, y, .135, 0, color, p.face);
          ghost.ultimateDash = p.ultimateDash;
          ghost.hero = this.heroId;
          if (!p.ultimateDash && this.heroId === "kunoichi") {
            const echo = this.effect("afterimage", x + p.dy * 8, y - p.dx * 8, .11, 0, "#f3578f", p.face);
            echo.hero = this.heroId;
          }
          if (!p.ultimateDash && this.heroId === "oni_samurai") {
            this.effect("dash_embers", x - p.dx * 27, y - p.dy * 27 + 9, .23, 23, color, p.face);
          }
          this.effect("speed_streak", x, y, .12, 48, color, p.face);
          if (p.ultimateDash) this.effect("arc", x + p.dx * 13, y + p.dy * 13, .08, 39, color, p.face);
          p.dashTrail += dashTrailInterval;
        }
        p.dashTrail -= elapsed;
        p.trailTimer -= elapsed;
        if (p.trailTimer <= 0) {
          const flame = !p.ultimateDash && this.soulLevel("flame_trail");
          if (flame) this.flames.push({ x: p.x, y: p.y, life: [1.1, 1.45, 1.8][flame - 1] });
          p.trailTimer = .038;
        }
        if (!p.dash) {
          if (w.melee) p.fire = 0;
          p.dashRecover = 1;
          this.effect("dash_brake", p.x, p.y, .19, 29, color, p.face);
          if (p.ultimateDash) {
            const cast = p.ultimateDash;
            p.ultimateDash = false;
            this.roninUltimate(p, cast, p.executed);
            this.stop = 0;
            this.iaiStop = .09;
            this.iaiHero = this.heroId;
            this.iaiFlash = iaiFlashTime;
            this.cameraZoom = 1;
            this.shake = Math.max(this.shake, 17);
            const dx = p.x - p.dashStartX;
            const dy = p.y - p.dashStartY;
            this.effect("iai_line", p.dashStartX, p.dashStartY, .48, Math.hypot(dx, dy), "#fff4da", Math.atan2(dy, dx));
            this.effect("iai_sheathe", p.x, p.y, .39, 82, "#fff4da", p.face);
            K.audio.play("ultimateEnd");
            return true;
          }
          this.finishDraw();
          if (this.objectiveTimer) return true;
          if (p.chargeDash && !this.finalBossDown) {
            p.chargeStance = p.chargeDash === 2 ? 1.10 : .75;
            p.chargeDash = 0;
            if (p.carryCharge) {
              p.carryCharge = false;
              p.retainCharge = .55;
            }
          }
          if (this.bufferedDash(input)) return true;
        }
      } else if (p.moving) {
        p.face = Math.atan2(input.y, input.x);
        p.stride += dt * 14;
        const chilled = !this.warmTimer && this.frostZones.some(zone => this.inGroundRange(zone, p, zone.radius));
        const cursed = this.props.some(prop => prop.alive && prop.type === "curse_lantern" && this.inGroundRange(prop, p, 130));
        const poisoned = this.poisonZones.some(zone => this.inGroundRange(zone, p, zone.radius));
        const speed = R.speed * (this.hero.speedMul ?? this.hero.speedScale) * (1 + .04 * this.forges.agility) * this.tempoBoost *
          (this.trial ? this.trial.affix.speed : 1) * (chilled ? .65 : 1) * (cursed ? .78 : 1) *
          (poisoned ? .82 : 1) * (p.windstep ? 1.14 : 1) * (this.pacts.has("crimson_thirst") ? 1.1 : 1) *
          (p.chargeTime > .14 ? .65 : 1);
        A.move(p, input.x * speed * dt, input.y * speed * dt);
      }
      this.updateScarf(dt);
      this.lockTarget(input.aim);
      if (w.melee) {
        if (!p.dash && !p.fire && p.lightBuffer.length) this.swingBlade(p.lightBuffer.shift(), w);
      } else if (this.lockedTarget && !p.fire && !p.reload) this.shoot();
      return false;
    }

    updateScarf(dt) {
      const p = this.player;
      const angle = p.face;
      const spacing = p.dash ? 10 : p.moving ? 7.5 : 5.5;
      const backX = Math.cos(angle);
      const backY = Math.sin(angle);
      let x = p.x - backX * 4;
      let y = p.y - 6 - backY * 4;
      const follow = 1 - Math.exp(-32 * dt);
      for (let i = 0; i < p.scarf.length; i++) {
        const node = p.scarf[i];
        const wave = Math.sin(this.time * (p.dash ? 22 : 12) - i * .88) * (1 + i * .62);
        node.x += (x - backX * spacing - backY * wave - node.x) * follow;
        node.y += (y - backY * spacing + backX * wave - node.y) * follow;
        x = node.x;
        y = node.y;
      }
    }

    hurt(pierceShield = false) {
      const p = this.player;
      if (p.inv > 0 || this.phase !== "battle" || this.objectiveTimer || this.bossEntrance || this.finalBossDown) return;
      this.loseStyleRank();
      if (!p.shield && this.talismanGuard) {
        this.talismanGuard = false;
        p.inv = R.invulnerability;
        this.effect("ring", p.x, p.y, .5, 72, "#ffeab0");
        this.effect("text", p.x, p.y - 32, .9, 0, "#ffeab0", 0, "破月灵符");
        K.audio.play("moon_mirror");
        return;
      }
      this.waveDamaged = true;
      if (p.shield && (!pierceShield || this.talismanGuard)) p.shield--;
      else {
        p.hp--;
        this.cancelCharge();
      }
      p.inv = R.invulnerability;
      p.shieldTimer = 0;
      this.intent = Math.max(0, this.intent - 25);
      this.intentBurst = 0;
      this.flash = .38;
      this.shake = 12;
      this.effect("text", p.x, p.y - 30, .55, 0, "#ff7e79", 0, "−1");
      K.audio.play("hurt");
      if (!p.hp) this.finish("loss");
    }

    backstab(e, amount, fromUltimate = false, multiplier = 1.6) {
      if (!fromUltimate) this.gainIntent(12, false, this.heroId === "kunoichi" ? 5 : 0);
      this.effect("text", e.x, e.y - e.r - 12, .68, 0, "#ffd398", 0, "背刺!");
      return amount * multiplier;
    }

    pushEnemy(e, origin, force, heavy) {
      const direction = angle(origin, e);
      const push = e === this.boss && !heavy ? force * .24 : force;
      e.vx += Math.cos(direction) * push;
      e.vy += Math.sin(direction) * push;
    }

    damage(e, amount, origin, force = 0, source = "player", cast = null, postureImpact = 0) {
      const deathblow = source === "deathblow" || source === "quiet_deathblow";
      const quiet = source === "ultimate" || source === "quiet_ultimate" || source === "quiet_dash" ||
        source === "quiet_deathblow";
      if (this.phase !== "battle" || this.objectiveTimer || e.hp <= 0) return;
      const useStillWater = !cast && source !== "ultimate" && source !== "enemy" && source !== "spike" &&
        source !== "execute" && !deathblow;
      if (e.totem) {
        this.damageTotem(e, amount * (source === "prop" ? this.resonanceBonus.damage : 1), quiet, useStillWater);
        return;
      }
      if (isCurseLantern(e)) {
        this.activate(e, false, amount * this.styleDamage * (useStillWater ? this.stillWaterScale : 1), null, quiet);
        return;
      }
      const frost = e.frozen > 0 ? C.frost_step.bonus[this.soulLevel("frost_step") - 1] ?? 0 : 0;
      const propBoost = source === "prop" ? this.resonanceBonus.damage : 1;
      const piercing = deathblow || source === "execute" || source === "spike" || (cast && this.heroId === "blind_master");
      const guarded = e.type === "hime" && e.enraged && this.enemies.some(ally => ally.hp > 0 && ally.bossGuard === e);
      const ward = (e.ward || guarded) && !piercing ? .55 : 1;
      const curse = e.cursed ? 1.25 : 1;
      if (!deathblow && source !== "spike" && source !== "execute") {
        const playerScale = source === "enemy" ? 1 : this.styleDamage * (useStillWater ? this.stillWaterScale : 1);
        amount *= (1 + frost) * propBoost * ward * curse * playerScale;
      }
      e.hp = Math.max(0, e.hp - amount);
      e.hitFlash = .19;
      if (force) this.pushEnemy(e, origin, force, cast && this.heroId === "oni_samurai");
      if (cast && this.heroId === "ronin_hero") {
        this.effect("iai_hit", e.x, e.y, .32, e.r + 16, "#fff4da", angle(origin, e));
      } else this.effect("spark", e.x, e.y, .23, e.r + 10, cast ? this.hero.ultimate.color : e.color);
      if (e.hp) {
        if (postureImpact) this.hitPosture(e, postureImpact);
        if (e === this.boss) {
          if (!e.enraged && e.hp < e.maxHp * .55) this.enrage(e);
          if (!e.finalForm) {
            if (e.type === "sword_saint" && e.hp < e.maxHp * .25) this.saintFinal(e);
            if (e.type === "crimson_moon" && e.hp < e.maxHp * .22) this.eclipseFinal(e);
          }
        }
        return;
      }
      const boss = e === this.boss;
      if (boss) {
        for (const guard of this.enemies) {
          if (guard.bossGuard === e) guard.hp = 0;
        }
        this.bossesDefeatedThisRun++;
        if (this.finalBossDown) this.ultimateQueue.length = 0;
        this.iaiHero = cast ? this.heroId : "ronin_hero";
        this.slowMo = .38;
        this.iaiFlash = Math.max(this.iaiFlash, .24);
        const direction = angle(origin, e) - .38;
        this.effect("iai_line", e.x - Math.cos(direction) * 80, e.y - Math.sin(direction) * 80,
          .38, 160, "#fff4da", direction);
        this.effect("sheathe", e.x, e.y, .32, e.r, "#fff4da", direction);
        if (!cast) K.audio.play("sheathe");
      } else if (!cast) this.effect("ring", e.x, e.y, .3, e.r + 17, "#ce6256");
      if (e.affix === "split") {
        this.zones.push({ type: "split", x: e.x, y: e.y, radius: 55, timer: .42, total: .42,
          hostile: true, rng: e.rng, noIntent: quiet });
      }
      if (e === this.boss && !this.endless) this.onChange("bossSlain", e.type);
      if (e === this.boss && !this.finalBossDown) {
        this.boss = null;
        K.audio.music(true, this.bossMusic, this.stageIndex);
      }
      if (source === "enemy" && !e.markedTarget) return;
      this.kills++;
      if (!boss && source !== "enemy") this.gainStyle(e.elite || e.markedTarget ? 20 : 10);
      this.onChange("kill", e.type);
      this.souls += boss ? 18 : e.elite ? 5 : 1;
      if (cast) {
        cast.kills++;
        if (cast.kills === 4) this.onChange("seal", "true_iai_slay");
        const tier = cast.harvest - 1;
        if (tier >= 0 && cast.kills === C.crimson_harvest.kills[tier]) {
          const p = this.player;
          p.hp = Math.min(this.maxHealth, p.hp + 1);
          if (!cast.quiet && !cast.clashed && source !== "quiet_ultimate") {
            this.gainIntent(C.crimson_harvest.intent[tier], true);
          }
          this.effect("text", p.x, p.y - 30, .72, 0, "#ffaac6", 0, "血樱收割");
        }
      }
      if (source === "dash" || cast) this.player.recharge *= .5;
      if (!quiet) {
        this.gainIntent(source === "melee_hit" ? 9 * 1.4 : source === "prop" ? 17 : 9);
      }
      if (this.soulLevel("ember_blast")) {
        this.emberBursts.push({ origin: e, source: quiet ? "quiet_ultimate" :
          source === "melee_hit" || source === "melee" ? "melee" : "player" });
      }
      if (e.frozen > 0 && this.activeSynergies.has("icefire") &&
          !(this.player.dash > 0 && this.player.iceStruck.has(e))) this.queueIceBurst(e, quiet);
      if (e.markedTarget) this.objectiveHit(e);
    }

    emberBurst(origin, source = "player") {
      const tier = this.soulLevel("ember_blast") - 1;
      const { radius, damage } = C.ember_blast;
      this.blast(origin, radius[tier], damage[tier] * this.damageScale, 245, "#ff784b", source, true);
    }

    impactEmber(shot, x, y) {
      if (!shot.ember || shot.ember.fired) return;
      shot.ember.fired = true;
      this.emberBurst({ x, y });
    }

    effect(type, x, y, life, radius, color, direction = 0, text = "") {
      const fx = { type, x, y, life, total: life, radius, color, direction, text };
      this.fx.push(fx);
      return fx;
    }

    applyBurn(e, damage, noIntent = false) {
      e.burnTicks = 3;
      e.burnTimer = .3;
      e.burnDamage = damage;
      e.burnNoIntent = noIntent;
    }

    blast(origin, radius, damage, force, color, source = "player", ember = false) {
      if (this.battleEnding) return;
      this.effect("ring", origin.x, origin.y, .47, radius, color);
      this.effect("spark", origin.x, origin.y, .51, radius, color);
      this.shake = Math.max(this.shake, radius * .09);
      for (const e of this.enemies) {
        if (e === origin || e.hp <= 0 || K.dist(origin, e) > radius + e.r) continue;
        if (source === "melee" && A.trace(origin.x, origin.y, e.x, e.y) < 1) continue;
        if (e.type === "shield_oni") e.stun = Math.max(e.stun, 1.2);
        if (source === "melee") this.applyBurn(e, damage * .18);
        this.damage(e, damage, origin, force, source);
        if (this.battleEnding) return;
        if (ember && !e.hp && this.activeSynergies.has("emberPetals")) {
          this.refundDash(.35);
          this.seekPetals(e, 2, 24 * this.damageScale, "#ff794c", source === "quiet_ultimate", true);
        }
      }
      if (source !== "enemy") this.hitTotems(origin, radius, damage * (source === "prop" ? this.resonanceBonus.damage : 1),
        source === "ultimate" || source === "quiet_ultimate", source !== "ultimate");
      if (this.battleEnding) return;
      if (source === "enemy" && K.dist(origin, this.player) <= radius + this.player.r) this.hurt();
      K.audio.play("blast");
    }

    lightning(target, delay, source, damage = 60) {
      this.zones.push({ x: target.x, y: target.y, radius: 35, timer: delay, total: delay, hostile: false, source, damage });
    }

    activate(prop, dash = false, damage = dash ? R.dashDamage * this.damageScale : 0, swing = null, noIntent = false) {
      if (!prop.alive || this.battleEnding) return;
      if (prop.type === "barrel") {
        prop.hp -= damage;
        if (dash || prop.hp <= 0) {
          prop.alive = false;
          this.blast(prop, 125, 85 * this.damageGift, 425, "#ff8b48", noIntent ? "quiet_ultimate" : "prop");
        }
      } else if (prop.type === "cart") {
        if (!dash && (swing === null || prop.moving)) return;
        prop.moving = true;
        prop.noIntent = noIntent;
        prop.vx = (dash ? this.player.dx : Math.cos(swing)) * 580;
        prop.vy = (dash ? this.player.dy : Math.sin(swing)) * 580;
        K.audio.play("cart");
      } else if (prop.type === "spike_trap" && swing !== null) {
        if (prop.cycle < 3.38) prop.cycle = 3.38 - .001;
      } else if (prop.type === "curse_lantern" || prop.type === "cursed_urn") {
        prop.hp = Math.max(0, prop.hp - damage);
        if (prop.hp) return;
        prop.alive = false;
        if (prop.type === "cursed_urn") {
          this.poisonZones.push({ x: prop.x, y: prop.y, radius: 84, life: 4.5 });
          this.blast(prop, 95, 55 * this.damageGift, 320, "#a0d55a", noIntent ? "quiet_ultimate" : "prop");
          if (this.battleEnding) return;
          if (this.inGroundRange(prop, this.player, 95 + this.player.r) && !this.player.dash) this.hurt();
          K.audio.play("curse_burst");
        } else {
          this.effect("spark", prop.x, prop.y, .48, 40, "#d3a4ff");
          K.audio.play("totem_break");
        }
      } else if (prop.mechanism && !prop.cooldown) {
        const source = noIntent ? "quiet_ultimate" : "prop";
        prop.cooldown = 16;
        if (prop.type === "moon_mirror") {
          const radius = 260;
          this.moonWard = 3.5;
          const count = this.shots.length;
          for (let i = 0; i < count; i++) {
            const shot = this.shots[i];
            if (!shot.hostile || !shot.live || K.dist(prop, shot) > radius) continue;
            shot.live = false;
            const blade = this.reflectShot(shot, this.damageScale, null, false);
            blade.noIntent ||= noIntent;
          }
          this.effect("ring", prop.x, prop.y, .64, radius, "#fff0b5");
          this.effect("text", this.player.x, this.player.y - 38, 1, 0, "#ffe5a2", 0, "破魔加护");
          K.audio.play("moon_mirror");
          return;
        }
        if (prop.type === "brazier") {
          const radius = 240;
          for (const shot of this.shots) {
            if (shot.hostile && shot.live && K.dist(prop, shot) <= radius) shot.live = false;
          }
          this.frostZones = this.frostZones.filter(zone => K.dist(prop, zone) > radius + zone.radius);
          this.zones = this.zones.filter(zone => zone.type !== "frost_strike" || K.dist(prop, zone) > radius);
          for (const e of this.enemies) {
            if (e.hp <= 0 || K.dist(prop, e) > radius) continue;
            this.damage(e, 45 * this.damageGift, prop, 490, source);
            if (this.battleEnding) return;
          }
          this.hitTotems(prop, radius, 45 * this.resonanceBonus.damage * this.damageGift, noIntent);
          if (this.battleEnding) return;
          this.warmTimer = 4;
          this.effect("flame_wave", prop.x, prop.y, .55, radius, "#ffb16d");
          this.effect("text", this.player.x, this.player.y - 36, 1, 0, "#ffcc90", 0, "炽火暖身");
          K.audio.play("brazier");
          return;
        }
        if (prop.type === "sakura_lantern") {
          const radius = 260;
          for (const shot of this.shots) {
            if (shot.hostile && shot.live && K.dist(prop, shot) <= radius) shot.live = false;
          }
          for (const e of this.enemies) {
            if (e.hp <= 0 || K.dist(prop, e) > radius) continue;
            e.stun = Math.max(e.stun, 1.1 * bossControlScale(e));
            this.damage(e, 38 * this.damageGift, prop, 620, source);
            if (this.battleEnding) return;
          }
          this.hitTotems(prop, radius, 38 * this.resonanceBonus.damage * this.damageGift, noIntent);
          if (this.battleEnding) return;
          this.effect("sakura_gale", prop.x, prop.y, .58, radius, "#ffa3be");
          K.audio.play("gale");
          return;
        }
        if (prop.type === "shrine") {
          this.bulletTime = 2.6;
          if (!noIntent) this.gainIntent(18, true);
          this.effect("ring", prop.x, prop.y, .6, 128, "#ee7363");
          this.effect("text", this.player.x, this.player.y - 33, .85, 0, "#ffc19c", 0, "见切 · 剑意 +18");
          K.audio.play("shrine");
          return;
        }
        const paired = this.props.find(p => p !== prop && p.type === "lamp" && p.alive);
        if (paired) {
          this.effect("chain", prop.x, prop.y, .46, K.dist(prop, paired), "#aa62ff", angle(prop, paired));
          for (const e of this.enemies) {
            if (e.hp <= 0 || K.segmentDistance(prop.x, prop.y, paired.x, paired.y, e.x, e.y) > 28) continue;
            e.stun = Math.max(e.stun, 1.2 * bossControlScale(e));
            this.damage(e, 55 * this.damageGift, prop, 0, source);
            if (this.battleEnding) return;
          }
          for (const t of this.totems) {
            if (t.hp <= 0 || K.segmentDistance(prop.x, prop.y, paired.x, paired.y, t.x, t.y) > 28 + t.r) continue;
            this.damage(t, 55 * this.damageGift, prop, 0, source);
            if (this.battleEnding) return;
          }
          K.audio.play("chain");
        }
        const living = [...this.enemies, ...this.totems].filter(e => e.hp > 0);
        const clustered = living.map(e => ({
          e, density: living.filter(other => K.dist(e, other) < 112).length
        }));
        clustered.sort((a, b) => b.density - a.density || K.dist(prop, a.e) - K.dist(prop, b.e));
        const liveTotems = this.totems.filter(t => t.hp > 0);
        for (let i = 0; i < 5; i++) {
          const point = i < liveTotems.length ? liveTotems[i] : clustered.length ? clustered[i % clustered.length].e : prop;
          this.lightning(point, .15 + i * .105, source, 60 * this.damageGift);
        }
      }
    }

    updateProps(dt) {
      for (const p of this.props) {
        if (!p.alive) continue;
        if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
        if (p.type === "curse_lantern") {
          p.pulse -= dt;
          if (p.pulse <= 0) {
            p.pulse += 3.6;
            this.projectile(p, angle(p, this.player), 205, 1, 7, 4.4, "curse_orb", "#d78aff", true);
            this.effect("ring", p.x, p.y, .31, 37, "#d78aff");
          }
        }
        if (!p.moving) continue;
        const source = p.noIntent ? "quiet_ultimate" : "prop";
        const boost = (p.noIntent ? this.resonanceBonus.damage : 1) * this.damageGift;
        const ax = p.x, ay = p.y;
        const clear = A.sweep(p, p.vx * dt, p.vy * dt);
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.hit.has(e)) continue;
          if (K.segmentDistance(ax, ay, p.x, p.y, e.x, e.y) > p.r + e.r) continue;
          p.hit.add(e);
          if (e.type === "shield_oni") e.stun = Math.max(e.stun, 1.2);
          this.damage(e, 65 * boost, p, 450, source);
          if (this.objectiveTimer) return;
        }
        for (const t of this.totems) {
          if (t.hp <= 0 || p.hit.has(t) || K.segmentDistance(ax, ay, p.x, p.y, t.x, t.y) > p.r + t.r) continue;
          p.hit.add(t);
          this.damage(t, 90 * boost, p, 0, source);
          if (this.objectiveTimer) return;
        }
        if (!clear) {
          p.alive = false;
          this.blast(p, 75, 35 * boost, 230, "#e8ac72", source);
          K.audio.play("cart");
          if (this.objectiveTimer) return;
        }
      }
    }

    enemyStrike(x, y, delay, type, attacker = null) {
      const point = A.groundPoint(x, y, type === "frost_strike" || type === "lightning_strike" || type === "eclipse_strike" ? strikeRadius : 0);
      this.zones.push({ ...point, radius: strikeRadius, timer: delay, total: delay, hostile: true, type, attacker });
    }

    leaveFrost(x, y, life = 2.4) {
      this.frostZones.push({ ...A.groundPoint(x, y), radius: 46, life });
    }

    inGroundRange(origin, body, radius) {
      return K.dist(origin, body) <= radius && A.trace(origin.x, origin.y, body.x, body.y, 0, true) === 1;
    }

    updateTraps(dt, airborne) {
      const player = this.player;
      for (const e of this.enemies) e.spikeCooldown = Math.max(0, e.spikeCooldown - dt);
      for (const spike of this.props) {
        if (spike.type !== "spike_trap") continue;
        const rising = spike.cycle >= 3.38;
        spike.cycle = (spike.cycle + dt) % spikePeriod;
        if (spike.cycle < 3.38) continue;
        if (!rising) K.audio.play("spike_trap");
        if (!airborne && K.dist(spike, player) <= spike.r + player.r * .45) {
          this.hurt();
          if (this.phase !== "battle") return;
        }
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.spikeCooldown || K.dist(spike, e) > spike.r + e.r * .45) continue;
          e.spikeCooldown = .6;
          this.damage(e, 36, spike, 0, "spike");
          if (this.objectiveTimer) return;
        }
      }
      for (const zone of this.poisonZones) zone.life -= dt;
      this.poisonZones = this.poisonZones.filter(zone => zone.life > 0);
      const poisoned = !airborne && this.poisonZones.some(zone => this.inGroundRange(zone, player, zone.radius));
      if (poisoned) {
        this.poisonExposure += dt;
        if (this.poisonExposure + 1e-8 >= poisonExposureLimit) {
          this.poisonExposure = 0;
          this.hurt();
        }
      } else this.poisonExposure = Math.max(0, this.poisonExposure - dt * 3);
    }

    updateZones(dt) {
      for (const zone of this.frostZones) zone.life -= dt;
      this.frostZones = this.frostZones.filter(zone => zone.life > 0);
      for (const zone of this.zones) {
        const split = zone.type === "split";
        zone.timer -= zone.hostile && !split ? dt * this.enemyTimeScale : dt;
        if (zone.timer > 0) continue;
        if (split) {
          const offset = (zone.rng ?? this.rng)() * TAU;
          for (let i = 0; i < 6; i++) this.hostile(zone, offset + i * TAU / 6, 315, "orb").noIntent = zone.noIntent;
          this.effect("ring", zone.x, zone.y, .34, zone.radius, K.eliteAffixes.split.color);
          continue;
        }
        const frost = zone.type === "frost_strike";
        const thunder = zone.type === "drum_strike" || zone.type === "lightning_strike";
        this.effect("bolt", zone.x, zone.y, .34, zone.radius,
          frost ? frostColor : thunder ? "#d7a1ff" : zone.hostile ? "#ff625a" : "#e4caff").bounded = true;
        if (frost) this.leaveFrost(zone.x, zone.y, 2.2);
        this.shake = Math.max(this.shake, 6);
        K.audio.play(frost ? "frost_cast" : "thunder");
        if (zone.hostile) {
          const reach = frost || thunder ? zone.radius : zone.radius + this.player.r;
          if (this.inGroundRange(zone, this.player, reach)) this.hurt();
          if (this.phase !== "battle") break;
        } else {
          for (const e of this.enemies) {
            if (e.hp <= 0 || !this.inGroundRange(zone, e, zone.radius + e.r)) continue;
            this.damage(e, zone.damage, zone, 70, zone.source);
            if (this.objectiveTimer) return;
            e.stun = Math.max(e.stun, 1.2 * bossControlScale(e));
          }
          this.hitTotems(zone, zone.radius, zone.damage * (zone.source === "prop" ? this.resonanceBonus.damage : 1),
            zone.source === "quiet_ultimate");
          if (this.objectiveTimer) return;
        }
      }
      this.zones = this.zones.filter(zone => zone.timer > 0);
    }

    hitFriendly(shot, body, x, y, reach = 0) {
      if (shot.hit.has(body)) return Infinity;
      const dx = x - shot.x;
      const dy = y - shot.y;
      const fx = shot.x - body.x;
      const fy = shot.y - body.y;
      const a = dx * dx + dy * dy;
      const b = fx * dx + fy * dy;
      const c = fx * fx + fy * fy - (shot.r + body.r + reach) ** 2;
      if (c <= 0) return 0;
      const discriminant = b * b - a * c;
      if (!a || discriminant < 0) return Infinity;
      const t = (-b - Math.sqrt(discriminant)) / a;
      return t >= 0 && t <= 1 ? t : Infinity;
    }

    hitEnemy(e, shot, x, y) {
      let amount = shot.damage;
      if (e.affix === "armor" && (shot.type === "kunai" || shot.type === "fan" || shot.type === "chain")) amount *= .6;
      if (e.type === "shield_oni") {
        const front = -(Math.cos(e.face) * shot.vx + Math.sin(e.face) * shot.vy) / shot.speed;
        if (front >= shieldFront && !e.stun && (shot.type === "kunai" || shot.type === "fan")) {
          if (e.hitFlash < .1) {
            const away = angle(e, { x, y });
            this.effect("ricochet", x, y, .18, 21, "#fff9e8", away);
            K.audio.play("clang");
          }
          e.hitFlash = .1;
          return;
        }
        if (shot.type === "slash" || (shot.type === "bow" && front >= shieldFront)) {
          e.stun = Math.max(e.stun, .9);
          if (shot.type === "bow") e.stage = "idle";
        }
        if (front <= -shieldFront) amount = this.backstab(e, amount, Boolean(shot.cast) || shot.noIntent);
      }
      const posture = shot.type === "parry" ? 22 : K.weapons[shot.type] || shot.type === "sakura_blade"
        ? shot.type === "bow" ? 6 : shot.type === "fan" ? 4 : 5 : 0;
      const source = shot.noIntent ? "quiet_ultimate" : shot.cast ? "ultimate" : "player";
      this.damage(e, amount, shot, shot.cast || shot.type === "parry" ? 105 : 34, source, shot.cast, posture);
      if (e.hp > 0 && shot.burnDamage) this.applyBurn(e, shot.burnDamage, shot.noIntent);
      const reap = this.soulLevel("soul_reap") && shot.type !== "parry" && shot.type !== "petal";
      if (reap && e.hp > 0) e.marks = Math.min(3, e.marks + 1);
      if (shot.type === "chain") this.chainStrike(e, 16 * shot.damage / K.weapons.chain.damage, reap);
    }

    chainStrike(origin, damage, reap) {
      const visited = new Set([origin]);
      for (let jump = 0; jump < 2; jump++) {
        const next = this.target(origin, (body, distance) => distance <= 155 && !visited.has(body), isCurseLantern);
        if (!next) break;
        this.effect("chain", origin.x, origin.y, .23, K.dist(origin, next), "#9860ff", angle(origin, next));
        this.damage(next, next.affix === "armor" ? damage * .6 : damage, origin, 67);
        if (this.objectiveTimer || this.phase !== "battle") return;
        if (reap && !next.totem && !isCurseLantern(next) && next.hp > 0) next.marks = Math.min(3, next.marks + 1);
        visited.add(next);
        origin = next;
      }
    }

    updateShots(dt) {
      const p = this.player;
      const parryReach = this.parryRadius - p.r;
      const count = this.shots.length;
      for (let i = 0; i < count && this.phase === "battle" && !this.objectiveTimer; i++) {
        const s = this.shots[i];
        if (!s.live) continue;
        const step = s.hostile ? dt * this.enemyTimeScale : dt;
        s.life -= step;
        if (s.life <= 0) {
          if (s.type === "frost_orb") this.leaveFrost(s.x, s.y);
          this.impactEmber(s, s.x, s.y);
          s.live = false;
          continue;
        }
        if (s.spin || s.type === "frost_snowball" || s.type === "curse_orb" || s.type === "eclipse_orb") {
          const current = Math.atan2(s.vy, s.vx);
          const turn = s.spin || K.clamp(angleDelta(current, angle(s, p)) / .4, -1.55, 1.55);
          const aim = current + turn * step;
          s.vx = Math.cos(aim) * s.speed;
          s.vy = Math.sin(aim) * s.speed;
        } else if (s.type === "parry" || s.type === "petal") {
          if (s.type === "petal") {
            if (!s.target || s.target.hp <= 0 || A.trace(s.x, s.y, s.target.x, s.target.y) !== 1) {
              s.target = this.petalTarget(s);
            }
          } else if (!s.target || s.target.hp <= 0) s.target = this.target(s, () => true);
          if (s.target) {
            let aim = angle(s, s.target);
            if (s.type === "petal") {
              const current = Math.atan2(s.vy, s.vx);
              aim = current + K.clamp(angleDelta(current, aim), -dt * 18, dt * 18);
            }
            s.vx = Math.cos(aim) * s.speed;
            s.vy = Math.sin(aim) * s.speed;
          }
        }
        const nx = s.x + s.vx * step;
        const ny = s.y + s.vy * step;
        const wall = A.trace(s.x, s.y, nx, ny, s.hostile ? s.r * .7 : 0, s.type === "parry");
        let x = s.x + (nx - s.x) * wall;
        let y = s.y + (ny - s.y) * wall;
        if (s.hostile) {
          let urn, urnHit = Infinity;
          for (const prop of this.props) {
            if (!prop.alive || prop.type !== "cursed_urn") continue;
            const t = this.hitFriendly(s, prop, x, y);
            if (t < urnHit) {
              urn = prop;
              urnHit = t;
            }
          }
          if (urn) {
            x = s.x + (x - s.x) * urnHit;
            y = s.y + (y - s.y) * urnHit;
          }
          if (p.dash > 0) {
            const t = this.hitFriendly(s, p, x, y, parryReach);
            if (t !== Infinity) {
              const px = s.x + (x - s.x) * t;
              const py = s.y + (y - s.y) * t;
              if (A.trace(p.x, p.y, px, py) === 1) {
                s.x = px;
                s.y = py;
                this.parry(s);
                continue;
              }
            }
          }
          const hit = this.hitFriendly(s, p, x, y);
          if (hit !== Infinity && A.trace(p.x, p.y, x, y) === 1) {
            if (s.type === "frost_orb") this.leaveFrost(s.x + (x - s.x) * hit, s.y + (y - s.y) * hit);
            this.hurt(s.type === "bullet");
            s.live = false;
          } else if (urn) {
            s.live = false;
            this.activate(urn, false, s.type === "bullet" ? 26 : 13, null, s.noIntent);
          }
          if (this.objectiveTimer || this.phase !== "battle") return;
        } else {
          const hits = [];
          for (const e of this.enemies) {
            if (e.hp <= 0 || (s.type === "parry" && s.target && e !== s.target)) continue;
            const t = this.hitFriendly(s, e, x, y);
            if (t !== Infinity) hits.push({ body: e, t, prop: false });
          }
          for (const totem of this.totems) {
            if (totem.hp <= 0 || (s.type === "parry" && s.target && totem !== s.target)) continue;
            const t = this.hitFriendly(s, totem, x, y);
            if (t !== Infinity) hits.push({ body: totem, t, totem: true });
          }
          for (const prop of this.props) {
            if (!prop.alive || prop.type === "cart" || prop.type === "spike_trap") continue;
            if ((s.type === "parry" || s.type === "petal") && prop.type !== "curse_lantern" && prop.type !== "cursed_urn" &&
                !(s.cast && prop.type === "barrel")) continue;
            const t = this.hitFriendly(s, prop, x, y);
            if (t !== Infinity) hits.push({ body: prop, t, prop: true });
          }
          hits.sort((a, b) => a.t - b.t);
          for (const hit of hits) {
            const body = hit.body;
            if (hit.prop ? !body.alive : body.hp <= 0) continue;
            s.hit.add(body);
            if (hit.prop) {
              const damage = s.damage * this.styleDamage * (s.cast ? 1 : this.stillWaterScale);
              this.activate(body, false, damage, null, s.noIntent || Boolean(s.cast));
            } else if (hit.totem) {
              this.damageTotem(body, s.damage, s.noIntent || Boolean(s.cast), !s.cast);
              if (!this.objectiveTimer && s.type === "chain") {
                this.chainStrike(body, 16 * s.damage / K.weapons.chain.damage, this.soulLevel("soul_reap"));
              }
            } else this.hitEnemy(body, s, s.x + (x - s.x) * hit.t, s.y + (y - s.y) * hit.t);
            if (this.objectiveTimer || this.phase !== "battle") return;
            this.impactEmber(s, s.x + (x - s.x) * hit.t, s.y + (y - s.y) * hit.t);
            if (this.objectiveTimer || this.phase !== "battle") return;
            if (!s.piercing) {
              s.live = false;
              break;
            }
          }
        }
        s.x = x;
        s.y = y;
        if (s.live && (wall < 1 || Math.abs(x) > A.halfW || Math.abs(y) > A.halfH)) {
          if (s.type === "frost_orb") this.leaveFrost(x, y);
          this.impactEmber(s, x, y);
          s.live = false;
        }
      }
      this.shots = this.shots.filter(shot => shot.live);
    }

    deploySpawn(spawn) {
      if (this.spawnBlockedByProp(spawn) || K.dist(this.player, spawn) < this.player.r + spawn.r + 8 ||
          this.enemies.some(e => e.hp > 0 && K.dist(e, spawn) < e.r + spawn.r + 8)) {
        Object.assign(spawn, this.relocateSpawn(spawn));
      }
      this.spawnEnemy(spawn);
    }

    spawn(dt) {
      this.spawns = this.spawns.filter(spawn => {
        spawn.delay -= dt;
        if (spawn.delay > -.7) return true;
        this.deploySpawn(spawn);
        return false;
      });
    }

    spawnEnemy(spawn) {
      const rng = spawn.rng ?? this.rng;
      const base = K.enemies[spawn.type];
      const hp = base.hp * this.enemyHp * (spawn.markedTarget ? 1.65 * (3.5 + Math.min(2, this.wave * .1)) : spawn.elite ? 1.85 : 1);
      const affix = spawn.elite ? (spawn.affix ?? eliteAffixes[Math.floor(rng() * eliteAffixes.length)]) : "";
      const swift = affix === "swift" ? 1.25 : 1;
      const attackRate = swift * (spawn.markedTarget ? 1.16 : 1) * (spawn.bloodRage ? 1.25 : 1) *
        (K.bossPhases[spawn.type] ? 1.15 : 1);
      const maxPosture = K.bossPosture[spawn.type] ?? (spawn.markedTarget ? 130 : spawn.elite ? 100 : 0);
      const e = {
        maxPosture, posture: 0, postureIdle: 0, broken: 0, clashed: false,
        ...spawn, hp, maxHp: hp, affix, attackRate, color: base.color,
        speed: base.speed * this.enemySpeed * swift * (spawn.bloodRage ? 1.22 : 1), spikeCooldown: 0,
        face: angle(spawn, this.player), turn: 0, vx: 0, vy: 0,
        cooldown: (spawn.type === "shadow_ninja" ? 1.5 + rng() * 1.7 : .35 + rng() * .85) /
          (this.tempo * (K.bossPhases[spawn.type] ? 1 : attackRate)),
        hitFlash: 0, stun: 0, frozen: 0, flameHit: 0, magmaHit: 0, infernoUntil: 0, marks: 0, attack: 0, wind: 0, windTotal: 0,
        stage: "idle", combo: 0, aim: 0, rushHit: false, stride: 0, waypoint: null, enraged: false, ward: 0,
        rend: 0, cursed: 0, bound: 0, freezeImmunity: 0,
        burnTicks: 0, burnTimer: 0, burnDamage: 0, burnNoIntent: false, finalForm: false
      };
      this.enemies.push(e);
      this.onChange("seen", e.type);
      if (K.bossIntros[e.type]) {
        this.boss = e;
        K.audio.music(true, true, this.stageIndex);
        if (!this.bossIntroPlayed) {
          this.cancelCharge();
          this.bossIntroPlayed = true;
          this.bossWarning = null;
          this.player.dashBuffer = 0;
          this.bossIntro = { key: e.type, timer: .88, total: .88 };
          this.talismanTraps.length = 0;
          this.fx = this.fx.filter(fx => !talismanEffects.has(fx.type));
          this.ultimateQueue = this.ultimateQueue.filter(entry => !entry.talisman);
          this.shake = Math.max(this.shake, 7);
          K.audio.play(e.type === "crimson_moon" ? "eclipse_roar" : "boss_intro");
        }
        this.onChange("boss");
      }
      return e;
    }

    walk(e, target, dt, speed = e.speed) {
      if (e.waypoint && (K.dist(e, e.waypoint) <= 2 ||
          A.bodyTrace(e.x, e.y, target.x, target.y, e.r) === 1 ||
          A.bodyTrace(e.x, e.y, e.waypoint.x, e.waypoint.y, e.r) < 1)) e.waypoint = null;
      const point = e.waypoint || A.route(e, target);
      if (point !== target) e.waypoint = point;
      const aim = angle(e, point);
      let dx = Math.cos(aim);
      let dy = Math.sin(aim);
      for (const other of this.enemies) {
        if (other === e || other.hp <= 0) continue;
        const d = K.dist(e, other);
        const limit = e.r + other.r;
        if (d > .01 && d < limit) {
          dx += (e.x - other.x) / d * .55 * (1 - d / limit);
          dy += (e.y - other.y) / d * .55 * (1 - d / limit);
        }
      }
      const heading = Math.atan2(dy, dx);
      if (e.type !== "shield_oni") e.face = heading;
      e.stride += dt * 12;
      const step = e.waypoint ? Math.min(speed * dt, K.dist(e, point)) : speed * dt;
      A.move(e, Math.cos(heading) * step, Math.sin(heading) * step);
    }

    hostile(origin, aim, speed, type) {
      const r = type === "arrow" ? 4 : type === "moon" ? 8 : 6;
      return this.projectile(origin, aim, speed, 1, r, 2.15, type, "#fa565a", true);
    }

    enrage(e) {
      const { name, speed, guard, guards = 2, color } = K.bossPhases[e.type];
      const recovering = e.type === "miniboss" && (e.clashed || clashStages.miniboss.includes(e.stage));
      e.enraged = true;
      e.attackRate *= speed;
      e.stage = "idle";
      e.attack = 0;
      e.cooldown = recovering ? lightningRecovery * e.attackRate : .4;
      this.shake = Math.max(this.shake, 22);
      this.flash = .38;
      const saint = e.type === "sword_saint";
      if (saint) {
        this.iaiHero = "ronin_hero";
        this.iaiFlash = iaiFlashTime;
      }
      this.effect("ring", e.x, e.y, .65, 110, color);
      this.effect("text", e.x, e.y - 56, 1.15, 0, color, 0, name);
      if (e.type === "crimson_moon") {
        e.speed *= speed;
        e.shadows = [];
        this.spawnBossGuard(e, "paper_doll", color);
        this.spawnBossGuard(e, "musketeer", color);
        K.audio.play("eclipse_roar");
      } else {
        for (let i = 0; i < guards; i++) this.spawnBossGuard(e, guard, color);
        K.audio.play(saint ? "frost_cast" : "thunder");
      }
      this.onChange("enrage", e.type);
    }

    spawnBossGuard(boss, type, color, elite = false) {
      const point = this.spawnPoint(type, elite);
      this.spawnEnemy({ ...point, type, elite, bossGuard: boss });
      this.effect("ring", point.x, point.y, .45, 43, color);
    }

    eclipseRing(e, count, layers) {
      const heading = angle(e, this.player);
      for (let layer = 0; layer < layers; layer++) {
        for (let i = 0; i < count; i++) {
          const spin = layers === 1 ? (i % 2 ? .9 : -.9) : layer ? .9 : -.9;
          const aim = heading + (i + .5 * layer) * TAU / count;
          this.projectile(e, aim, spin > 0 ? 360 : 272, 1, 8, 2.4, "moon", "#ff5475", true, false, spin);
        }
      }
    }

    eclipseFinal(e) {
      e.finalForm = true;
      const { color, final } = K.bossPhases.crimson_moon;
      this.spawnBossGuard(e, "snow_fox", color, true);
      this.eclipseRing(e, 16, 1);
      this.shake = Math.max(this.shake, 27);
      this.flash = .38;
      this.effect("ring", e.x, e.y, .75, 172, color);
      this.effect("text", e.x, e.y - 64, 1.35, 0, color, 0, final);
      K.audio.play("eclipse_roar");
      this.onChange("saintFinal", e.type);
    }

    moonShadows(e, player) {
      const shadows = [];
      // Try the flanks first, then sweep around the player to find open ground along walls.
      const turns = [.48, .94, 1.64, ...Array.from({ length: 16 }, (_, i) => i * TAU / 16)];
      const clear = point => K.dist(point, player) >= eclipseShadowMin &&
        A.circleClear(point.x, point.y, player.r) && shadows.every(other => K.dist(other, point) >= 55);
      for (const side of [-1, 1]) {
        let point;
        for (const turn of turns) {
          const aim = e.aim + Math.PI + turn * side;
          const dx = Math.cos(aim) * 248;
          const dy = Math.sin(aim) * 248;
          const fraction = A.rushLimit(player, dx, dy) * .94;
          const candidate = { x: player.x + dx * fraction, y: player.y + dy * fraction };
          if (!clear(candidate)) continue;
          point = candidate;
          break;
        }
        if (!point) point = this.stage.spawnAnchors.map(([x, y]) => ({ x, y })).find(clear);
        shadows.push({ ...point, aim: angle(point, player) });
      }
      return shadows;
    }

    moonStep(e, dt, distance, player) {
      const step = dt * e.attackRate;
      if (e.stage === "idle") {
        if (distance > 465 || A.trace(e.x, e.y, player.x, player.y) < 1) {
          this.walk(e, player, dt);
          return;
        }
        if (e.cooldown) return;
        e.aim = e.face = angle(e, player);
        const move = e.attack++ % 3;
        e.stage = ["eclipse_ring", "eclipse_wind", "eclipse_snipe"][move];
        e.wind = e.windTotal = [.66, .82, .78][move];
        const name = ["血月回廊", "天蚀降临", "百鬼残影阵"][move];
        this.effect("text", e.x, e.y - 70, .72, 0, "#ff91a6", 0, name);
        if (move === 1) {
          const count = e.enraged ? 7 : 5;
          for (let i = 0; i < count; i++) {
            const aim = e.aim + i * TAU / (count - 1);
            const reach = i ? 128 : 0;
            this.enemyStrike(player.x + Math.cos(aim) * reach, player.y + Math.sin(aim) * reach,
              (e.wind + .13 + i * .055) / e.attackRate, "eclipse_strike", e);
          }
        } else if (move === 2) {
          e.shadows = this.moonShadows(e, player);
        }
        K.audio.play("eclipse_roar");
        return;
      }
      if (e.stage === "eclipse_rush") {
        this.effect("violet_trail", e.x, e.y, .14, 36, "#ff6380", e.aim);
        this.rushStep(e, step, eclipseReach, player);
        if (e.wind > 0) return;
      } else {
        e.wind -= step;
        if (e.wind > 0) return;
        if (e.stage === "eclipse_wind") {
          e.stage = "eclipse_rush";
          e.wind = e.windTotal = .29;
          e.rushHit = false;
          return;
        }
        if (e.stage === "eclipse_ring") {
          this.eclipseRing(e, e.enraged ? 12 : 10, 2);
          for (const offset of [-.78, -.31, .31, .78]) {
            this.projectile(e, e.aim + offset, 313, 1, 7, 2.9, "eclipse_orb", "#ff71a2", true);
          }
        } else {
          const firing = e.shadows.filter(shadow => K.dist(shadow, player) >= eclipseShadowMin);
          for (const shadow of firing) this.projectile(shadow, shadow.aim, 1050, 1, 4, 1, "bullet", "#ff4767", true);
          e.shadows = [];
          if (firing.length) K.audio.play("musket");
        }
      }
      e.stage = "idle";
      e.cooldown = .94 / this.tempo;
    }

    saintFinal(e) {
      e.finalForm = true;
      const { final, guard, color } = K.bossPhases[e.type];
      this.spawnBossGuard(e, guard, color, true);
      this.effect("ring", e.x, e.y, .72, 145, color);
      this.effect("text", e.x, e.y - 62, 1.35, 0, color, 0, final);
      const heading = angle(e, this.player);
      for (let i = 0; i < 12; i++) {
        const spin = i % 2 ? 1 : -1;
        this.projectile(e, heading + i * TAU / 12, spin > 0 ? 390 : 310,
          1, 8, 2.1, "frost_blade", color, true, false, spin * .8);
      }
      this.shake = Math.max(this.shake, 25);
      this.flash = .38;
      K.audio.play("frost_cast");
      this.onChange("saintFinal", e.type);
    }

    bossFan(e, side) {
      const edge = {
        x: e.x - Math.sin(e.aim) * 23 * side,
        y: e.y + Math.cos(e.aim) * 23 * side
      };
      const origin = A.circleClear(edge.x, edge.y, 8) && A.trace(e.x, e.y, edge.x, edge.y) === 1 ? edge : e;
      const count = e.enraged ? 6 : 5;
      const speed = side > 0 ? 350 : 435;
      for (let i = -count; i <= count; i++) {
        const aim = e.aim - side * .16 + i * .18;
        this.hostile(origin, aim, speed, "moon");
        if (e.enraged) this.hostile(origin, aim + side * .065, speed + 135, "moon");
      }
    }

    rushStep(e, dt, reach, p) {
      const distance = reach * Math.min(dt, e.wind) / e.windTotal;
      const dx = Math.cos(e.aim) * distance;
      const dy = Math.sin(e.aim) * distance;
      const hit = A.rushLimit(e, dx, dy);
      const steps = Math.max(1, Math.ceil(distance * hit / R.dashStep));
      for (let i = 0; i < steps; i++) {
        A.move(e, dx * hit / steps, dy * hit / steps);
        if (!e.rushHit && K.dist(e, p) < e.r + p.r + 8 && A.trace(e.x, e.y, p.x, p.y) === 1) {
          e.rushHit = true;
          this.hurt();
        }
      }
      e.wind -= dt;
    }

    himeStep(e, dt, distance, player) {
      if (e.stage === "idle") {
        const clear = A.trace(e.x, e.y, player.x, player.y) === 1;
        if (e.cooldown || distance > 380 || !clear) {
          if (distance > 235 || !clear) this.walk(e, player, dt);
          return;
        }
        e.face = e.aim = angle(e, player);
        if (e.attack % 2 === 0) {
          e.stage = "sakura_fan";
          e.wind = e.windTotal = .5;
        } else {
          const start = this.rng() * TAU;
          let destination;
          for (const radius of [215, 165, 275]) {
            for (let i = 0; i < 24; i++) {
              const aim = start + i * TAU / 24;
              const x = player.x + Math.cos(aim) * radius;
              const y = player.y + Math.sin(aim) * radius;
              if (!A.circleClear(x, y, e.r + 4) || Math.hypot(x - e.x, y - e.y) < 85) continue;
              destination = { x, y };
              break;
            }
            if (destination) break;
          }
          if (!destination) return;
          e.destination = destination;
          e.stage = "sakura_blink";
          e.wind = e.windTotal = .55;
        }
        e.attack++;
        return;
      }
      e.wind -= dt * e.attackRate;
      if (e.wind > 0) return;
      if (e.stage === "sakura_blink") {
        const destination = e.destination;
        const origin = { x: e.x, y: e.y };
        if (K.dist(destination, player) >= 110) {
          e.x = destination.x;
          e.y = destination.y;
          e.waypoint = null;
          e.vx = e.vy = 0;
          this.effect("sakura_gale", e.x, e.y, .42, 75, "#ffa0bc");
        }
        e.destination = null;
        e.face = angle(e, player);
        const heading = angle(origin, player);
        for (const spread of [-.24, 0, .24]) {
          this.projectile(origin, heading + spread, 285, 1, 6, 2.15, "sakura", "#ffa0bc", true);
        }
        this.effect("sakura_gale", origin.x, origin.y, .42, 75, "#ffa0bc");
        K.audio.play("gale");
      } else {
        const first = e.stage === "sakura_fan";
        for (let i = 0; i < 9; i++) {
          const aim = e.aim + (i - 4) * .15 + (first ? -.038 : .038);
          this.projectile(e, aim, 300 + Math.min(i, 8 - i) * 15 + (first ? 0 : 10),
            1, 6, 2.15, "sakura", "#ff8eb3", true, false, first ? .64 : -.64);
        }
        K.audio.play("fan");
        if (first) {
          e.stage = "sakura_cross";
          e.wind = e.windTotal = .26;
          return;
        }
      }
      e.stage = "idle";
      e.cooldown = .85 / this.tempo;
    }

    minibossStep(e, dt, distance, player) {
      const attackStep = dt * e.attackRate;
      if (e.stage === "rush") {
        this.effect("violet_trail", e.x, e.y, .18, 37, "#a96aff", e.aim);
        this.rushStep(e, attackStep, lightningReach, player);
        if (e.wind > 0) return;
        if (--e.combo) {
          e.stage = "lightning_wind";
          e.wind = e.windTotal = .50 * e.attackRate;
          e.face = e.aim = angle(e, player);
          return;
        }
        e.stage = "idle";
        e.cooldown = lightningRecovery * e.attackRate;
        return;
      } else if (e.stage === "lightning_charge") {
        e.wind -= attackStep;
        if (e.wind <= 0) {
          e.stage = "lightning_wind";
          e.wind = e.windTotal = .12;
          e.face = e.aim = angle(e, player);
        }
        return;
      } else if (e.stage === "lightning_wind") {
        e.wind -= attackStep;
        if (e.wind <= 0) {
          e.stage = "rush";
          e.wind = e.windTotal = .18 / (.86 * this.tempo);
          e.rushHit = false;
          K.audio.play("dash");
        }
        return;
      } else if (e.stage === "lightning_ring") {
        e.wind -= attackStep;
        if (e.wind > 0) return;
        for (let index = 0; index < 14; index++) {
          const outer = index % 2;
          this.projectile(e, e.aim + index * TAU / 14, outer ? 305 : 238, 1, outer ? 8 : 6,
            2.15, outer ? "moon" : "orb", "#d1aaff", true, false, outer ? .92 : -.92);
        }
        for (const direction of [-1, 1]) {
          const heading = e.aim + direction * Math.PI / 2;
          const x = player.x + Math.cos(heading) * 82;
          const y = player.y + Math.sin(heading) * 82;
          this.enemyStrike(x, y, .62 / e.attackRate, "lightning_strike");
        }
        this.effect("ring", e.x, e.y, .35, 78, "#b985ff");
        K.audio.play("thunder");
      } else {
        if (distance > 215 || A.trace(e.x, e.y, player.x, player.y) < 1) this.walk(e, player, dt);
        else if (!e.cooldown) {
          e.face = e.aim = angle(e, player);
          e.combo = 2;
          const ring = e.attack++ % 2;
          e.stage = ring ? "lightning_ring" : "lightning_charge";
          e.wind = e.windTotal = ring ? .55 : .34;
        }
        return;
      }
      e.stage = "idle";
      e.cooldown = .70 / this.tempo;
    }

    bossStep(e, dt, d, p) {
      const tempo = this.tempo;
      const attackStep = dt * e.attackRate;
      if (e.stage === "rush") {
        this.rushStep(e, attackStep, 228, p);
        if (e.wind <= 0) {
          e.stage = "idle";
          e.cooldown = 1 / tempo;
        }
      } else if (e.stage === "casting") {
        e.wind -= attackStep;
        if (e.wind > 0) return;
        if (e.combo === 0) {
          this.bossFan(e, 1);
          e.stage = "cross";
          e.wind = e.windTotal = .24 / tempo;
          return;
        }
        if (e.combo === 1) {
          const count = e.enraged ? 5 : 3;
          const heading = angle(e, p);
          for (let i = 0; i < 12; i++) {
            const turn = i % 2 ? 1 : -1;
            this.projectile(e, heading + i * TAU / 12, turn > 0 ? 380 : 330, 1, 8, 2.15,
              "orb", "#ff8857", true, false, turn * 1.25);
          }
          for (let i = 0; i < count; i++) {
            const aim = heading + i * (e.enraged ? .45 : 2.4);
            const offset = i * (e.enraged ? 31 : 43);
            const x = K.clamp(p.x + Math.cos(aim) * offset, -A.halfW + 57, A.halfW - 57);
            const y = K.clamp(p.y + Math.sin(aim) * offset, -A.halfH + 57, A.halfH - 57);
            const delay = (.56 + i * .22) / (tempo * e.attackRate);
            this.zones.push({ x, y, radius: 57, timer: delay, total: delay, hostile: true });
          }
          e.stage = "idle";
          e.cooldown = 1.35 / tempo;
        } else {
          e.stage = "rush";
          e.windTotal = e.wind = .43 / tempo;
          e.rushHit = false;
          K.audio.play("dash");
        }
      } else if (e.stage === "cross") {
        e.wind -= attackStep;
        if (e.wind <= 0) {
          this.bossFan(e, -1);
          e.stage = "idle";
          e.cooldown = .95 / tempo;
        }
      } else if (e.cooldown <= 0) {
        e.combo = e.attack++ % 3;
        e.stage = "casting";
        e.aim = angle(e, p);
        e.face = e.aim;
        const wind = e.combo === 2 ? .82 : .48;
        e.windTotal = e.wind = wind / tempo;
      } else if (d > 155 || A.trace(e.x, e.y, p.x, p.y) < 1) this.walk(e, p, dt);
    }

    saintStep(e, dt, distance, player) {
      const attackStep = dt * e.attackRate;
      if (e.stage === "idle") {
        if (distance > 335 || A.trace(e.x, e.y, player.x, player.y) < 1) {
          this.walk(e, player, dt);
          return;
        }
        if (e.cooldown) return;
        e.aim = e.face = angle(e, player);
        const move = e.attack++ % 3;
        if (move === 0) {
          e.combo = e.enraged ? 5 : 3;
          e.stage = "saint_wind";
          e.wind = e.windTotal = .48;
        } else {
          e.stage = move === 1 ? "saint_rain" : "saint_wave";
          e.wind = e.windTotal = move === 1 ? .55 : .8;
        }
        K.audio.play("frost_cast");
        return;
      }
      if (e.stage === "saint_rush") {
        this.effect("violet_trail", e.x, e.y, .12, 31, frostColor, e.aim);
        this.rushStep(e, attackStep, saintReach, player);
        if (this.phase !== "battle" || e.wind > 0) return;
        for (const offset of [-1.38, -.70, .70, 1.38]) {
          this.projectile(e, e.aim + offset, 420, 1, 8, 1.55, "frost_blade", frostColor, true);
        }
        if (--e.combo) {
          e.stage = "saint_wind";
          e.aim = e.face = angle(e, player);
          e.wind = e.windTotal = .32;
          return;
        }
      } else {
        e.wind -= attackStep;
        if (e.wind > 0) return;
        if (e.stage === "saint_wind") {
          e.stage = "saint_rush";
          e.wind = e.windTotal = .25;
          e.rushHit = false;
          K.audio.play("dash");
          return;
        }
        if (e.stage === "saint_rain") {
          const count = e.enraged ? 6 : 4;
          for (let i = 0; i < count; i++) {
            const aim = e.aim + i * TAU / count;
            const reach = i ? 91 + i % 2 * 16 : 0;
            const x = player.x + Math.cos(aim) * reach;
            const y = player.y + Math.sin(aim) * reach;
            this.enemyStrike(x, y, (.68 + i * .075) / e.attackRate, "frost_strike");
          }
          for (let i = 0; i < 8; i++) {
            this.projectile(e, e.aim + i * TAU / 8, 280, 1, 7, 2.1, "ice_crystal", frostColor, true, false, i % 2 ? 1.1 : -1.1);
          }
        } else {
          for (let i = -2; i <= 2; i++) {
            const x = e.x - Math.sin(e.aim) * i * 22;
            const y = e.y + Math.cos(e.aim) * i * 22;
            const origin = A.circleClear(x, y, 8) && A.trace(e.x, e.y, x, y) === 1 ? { x, y } : e;
            this.projectile(origin, e.aim + i * .085, 625 - Math.abs(i) * 38,
              1, 9, 1.55, "frost_blade", frostColor, true);
          }
          for (const offset of [-.49, .49]) {
            this.projectile(e, e.aim + offset, 225, 1, 9, 2.65, "frost_snowball", frostColor, true);
          }
        }
        K.audio.play("frost_cast");
      }
      e.stage = "idle";
      e.cooldown = .94 / this.tempo;
    }

    specialEnemyStep(e, dt, distance, clear, player) {
      const paper = e.type === "paper_doll";
      const drum = e.type === "thunder_drum";
      const musket = e.type === "musketeer";
      const aim = angle(e, player);
      const ally = () => this.target(e, (other, d) => other !== e && !other.totem && d <= 255 && !other.ward &&
        A.trace(e.x, e.y, other.x, other.y) === 1);
      if (e.stage === "special_wind") {
        if (musket && e.wind > .22) e.aim = e.face = aim;
        e.wind -= dt;
        if (e.wind > 0) return;
        if (paper) {
          const protectedEnemy = ally();
          if (protectedEnemy) {
            protectedEnemy.ward = 3.4;
            this.effect("ring", protectedEnemy.x, protectedEnemy.y, .35, protectedEnemy.r + 18, "#ffc7e3");
          }
        } else if (drum) {
          const forward = player.moving ? player.face : aim;
          const dx = Math.cos(forward) * 112;
          const dy = Math.sin(forward) * 112;
          const x = player.x + (Math.abs(player.x + dx) > A.halfW - strikeRadius ? -dx : dx);
          const y = player.y + (Math.abs(player.y + dy) > A.halfH - strikeRadius ? -dy : dy);
          this.enemyStrike(player.x, player.y, .62, "drum_strike");
          this.enemyStrike(x, y, .62, "drum_strike");
        } else if (musket) {
          this.projectile(e, e.aim, musketRange, 1, 4, 1, "bullet", "#ff584e", true);
          K.audio.play("musket");
        } else {
          for (let i = -1; i <= 1; i++) {
            this.projectile(e, aim + i * .33, 300, 1, 7, 1.18, "frost_orb", frostColor, true, false, i * -.7);
          }
          K.audio.play("frost_cast");
        }
        e.stage = "idle";
        if (!paper) e.cooldown = (drum ? 2.65 : musket ? 2.45 : 2.15) / this.tempo;
        return;
      }
      const reach = drum ? 420 : musket ? 680 : 465;
      if (!e.cooldown && (paper ? ally() : clear && distance <= reach)) {
        e.aim = e.face = aim;
        e.stage = "special_wind";
        e.wind = e.windTotal = paper ? .5 : drum ? .72 : musket ? .92 : .6;
        if (paper) e.cooldown = 4.2;
        return;
      }
      const comfort = paper ? 245 : drum ? 205 : musket ? 395 : 250;
      if (distance > comfort + 60 || (!paper && !clear)) this.walk(e, player, dt);
      else if (distance < comfort - 65 || paper) {
        const direction = aim + (distance < comfort - 65 ? Math.PI * .78 : Math.PI * .5);
        const step = e.speed * dt * .85;
        e.face = aim;
        e.stride += dt * 9;
        A.move(e, Math.cos(direction) * step, Math.sin(direction) * step);
      }
    }

    ninjaStep(e, dt, d, clear, p) {
      if (e.stage === "ninja_wind") {
        e.wind -= dt;
        if (e.wind <= 0) {
          e.stage = "rush";
          e.windTotal = e.wind = .23 / this.tempo;
          e.rushHit = false;
          this.effect("ninja_arc", e.x, e.y, .23, 32, "#d3a8ff", e.aim);
          K.audio.play("dash");
        }
      } else if (e.stage === "rush") {
        this.rushStep(e, dt, ninjaReach, p);
        if (e.wind <= 0) e.stage = "idle";
      } else if (d <= ninjaReach && clear && !e.cooldown) {
        e.aim = e.face = angle(e, p);
        e.stage = "ninja_wind";
        e.windTotal = e.wind = .46;
        e.cooldown = 3.2 / this.tempo;
      } else if (d > 38 || !clear) this.walk(e, p, dt);
    }

    updatePosture(dt) {
      for (const e of this.enemies) {
        if (e.hp <= 0 || !e.posture) continue;
        if (e.broken) {
          e.broken = Math.max(0, e.broken - dt);
          if (!e.broken) e.posture = e.maxPosture * .35;
        } else {
          e.postureIdle += dt;
          e.posture = Math.max(0, e.posture - Math.min(dt, Math.max(0, e.postureIdle - 5)) * 14);
        }
      }
    }

    updateEnemies(worldStep) {
      const p = this.player;
      const step = worldStep * this.enemyTimeScale;
      for (const e of this.enemies) {
        if (e.hp <= 0 || this.phase !== "battle") continue;
        e.hitFlash = Math.max(0, e.hitFlash - worldStep);
        e.ward = Math.max(0, e.ward - worldStep);
        e.stun = Math.max(0, e.stun - worldStep);
        if (e.frozen > 0) {
          e.frozen = Math.max(0, e.frozen - worldStep);
          if (!e.frozen && K.bossPosture[e.type]) e.freezeImmunity = 2.6;
        } else if (e.freezeImmunity > 0) e.freezeImmunity = Math.max(0, e.freezeImmunity - worldStep);
        const dt = step * (e.cursed ? .65 : 1) * (e.bound ? .35 : 1);
        e.cursed = Math.max(0, e.cursed - worldStep);
        e.bound = Math.max(0, e.bound - worldStep);
        if (e.burnTicks) {
          e.burnTimer -= worldStep;
          if (e.burnTimer <= 0) {
            e.burnTimer += .3;
            e.burnTicks--;
            this.damage(e, e.burnDamage, e, 0, e.burnNoIntent ? "quiet_ultimate" : "melee");
            if (this.objectiveTimer) return;
            if (!e.hp) continue;
          }
        }
        e.flameHit = Math.max(0, e.flameHit - worldStep);
        if (e.vx || e.vy) {
          const decay = A.move(e, e.vx * dt, e.vy * dt) ? Math.exp(-10 * dt) : 0;
          e.vx *= decay;
          e.vy *= decay;
        }
        if (!e.flameHit && this.flames.some(f => K.dist(f, e) < e.r + 21)) {
          e.flameHit = .24;
          this.damage(e, C.flame_trail.damage[this.soulLevel("flame_trail") - 1] * this.damageScale, e);
          if (e.hp <= 0) continue;
        }
        e.magmaHit = Math.max(0, e.magmaHit - worldStep);
        if (this.magma.length && !e.magmaHit) {
          const fissure = this.magma.find(({ effect, x, y }) =>
            K.segmentDistance(effect.x, effect.y, x, y, e.x, e.y) <= e.r + 13 &&
            A.trace(effect.x, effect.y, e.x, e.y) === 1);
          if (fissure) {
            e.magmaHit = .28;
            const { cast } = fissure;
            this.damage(e, 15 * cast.scale, cast, 0, "ultimate", cast);
            if (e.hp <= 0) continue;
          }
        }
        if (e.stage === "idle") e.clashed = false;
        if (e.broken) continue;
        if (e.stun > 0 || e.frozen > 0) continue;
        const d = K.dist(e, p);
        e.cooldown = Math.max(0, e.cooldown - dt * (K.bossPhases[e.type] ? e.attackRate : 1));
        if (e.type === "hime") {
          this.himeStep(e, dt, d, p);
          continue;
        }
        if (e.type === "miniboss") {
          this.minibossStep(e, dt, d, p);
          continue;
        }
        if (e.type === "boss") {
          this.bossStep(e, dt, d, p);
          continue;
        }
        if (e.type === "crimson_moon") {
          this.moonStep(e, dt, d, p);
          continue;
        }
        if (e.type === "sword_saint") {
          this.saintStep(e, dt, d, p);
          continue;
        }
        const clear = A.trace(e.x, e.y, p.x, p.y) === 1;
        const tempo = this.tempo * e.attackRate;
        if (e.type === "paper_doll" || e.type === "thunder_drum" || e.type === "musketeer" || e.type === "snow_fox") {
          this.specialEnemyStep(e, dt, d, clear, p);
        } else if (e.type === "shadow_ninja") {
          this.ninjaStep(e, dt, d, clear, p);
        } else if (e.type === "ronin" || e.type === "shield_oni") {
          const heavy = e.type === "shield_oni";
          if (heavy) {
            const turn = K.clamp(angleDelta(e.face, angle(e, p)) * 3, -1.85, 1.85);
            e.turn += (turn - e.turn) * Math.min(1, dt * 7);
            e.face += e.turn * dt;
          }
          if (e.stage === "wind") {
            e.wind -= dt;
            if (e.wind <= 0) {
              e.stage = "lunge";
              e.wind = .16 / e.attackRate;
            }
          } else if (e.stage === "lunge") {
            A.move(e, Math.cos(e.aim) * 280 * dt * e.attackRate, Math.sin(e.aim) * 280 * dt * e.attackRate);
            if (K.dist(e, p) < e.r + p.r + 9 && A.trace(e.x, e.y, p.x, p.y) === 1) this.hurt();
            e.wind -= dt;
            if (e.wind <= 0) {
              e.stage = "idle";
              e.cooldown = (heavy ? 1.45 : 1.05) / tempo;
            }
          } else if (d < 60 && clear && !e.cooldown && (!heavy || Math.abs(angleDelta(e.face, angle(e, p))) < .8)) {
            e.aim = heavy ? e.face : angle(e, p);
            e.face = e.aim;
            e.stage = "wind";
            e.windTotal = e.wind = (heavy ? .42 : .25) / tempo;
          } else if (d > e.r + 10 || !clear) this.walk(e, p, dt);
        } else if (e.type === "oni_bomb") {
          if (e.stage === "fuse") {
            e.wind -= dt;
            if (e.wind <= 0) {
              e.hp = 0;
              this.blast(e, 85, 70, 330, "#ff654e", "enemy");
            }
          } else if (d <= 85 && clear) {
            e.stage = "fuse";
            e.windTotal = e.wind = .74 / tempo;
          } else this.walk(e, p, dt);
        } else if (e.stage === "aim") {
          e.wind -= dt;
          e.face = angle(e, p);
          if (e.wind <= 0) {
            if (e.type === "archer") {
              if (this.wave >= 4) {
                this.hostile(e, e.face - .055, 790, "arrow");
                this.hostile(e, e.face + .055, 790, "arrow");
              } else this.hostile(e, e.face, 720, "arrow");
            } else {
              for (let i = 0; i < 6; i++) {
                this.hostile(e, e.face + (i - 2.5) * .19, i % 2 ? 335 : 285, "orb");
              }
            }
            e.stage = "idle";
            e.cooldown = (e.type === "archer" ? 1.32 : 1.48) / tempo;
          }
        } else if (!e.cooldown && d < 466 && clear) {
          e.stage = "aim";
          e.face = angle(e, p);
          e.windTotal = e.wind = (e.type === "archer" ? .76 : .5) / tempo;
        } else if (d > (e.type === "archer" ? 262 : 222) || !clear) this.walk(e, p, dt);
      }
    }

    finish(result) {
      if (this.phase !== "battle") return;
      this.cancelCharge();
      this.phase = result;
      this.bossIntro = this.bossWarning = null;
      this.totems.length = this.guards.length = 0;
      this.poisonZones.length = 0;
      this.poisonExposure = 0;
      this.props = this.props.filter(p => p.type !== "spike_trap" && p.type !== "curse_lantern" && p.type !== "cursed_urn");
      this.objectivesLeft = this.objectiveTotal = this.objectiveTimer = this.guardTimer = 0;
      this.campPick = null;
      this.teaBought = false;
      if (result === "win" || result === "blessing") this.completedWaves++;
      if (result === "win" || result === "loss") {
        const progress = this.completedWaves * 6 + Math.floor(this.kills / 6);
        const parries = this.completedWaves || this.kills ? Math.min(20, Math.floor(this.parries / 3) * 2) : 0;
        const clear = result === "win" || this.endless ? 40 : 0;
        const total = progress + parries + this.bossesDefeatedThisRun * 15 + clear;
        const award = this.difficulty === "shura" ? Math.floor(total * 1.35) : total;
        // Endless continues the campaign tally and only pays the increase at its own result.
        this.honorEarned = award - this.honorPaid;
        this.honorPaid = award;
      }
      this.moonWard = this.chronoTimer = this.bulletTime = this.warmTimer = 0;
      this.ultimateQueue.length = this.magma.length = this.emberBursts.length = 0;
      this.synergyQueue.length = this.iceBursts.length = 0;
      this.talismanTraps.length = 0;
      this.fx = this.fx.filter(fx => !bladeEffects.has(fx.type));
      this.frostZones.length = this.zones.length = this.shots.length = this.spawns.length = 0;
      this.bloodAltar = false;
      for (const e of this.enemies) {
        e.stage = "idle";
        e.ward = e.spikeCooldown = 0;
        e.markedTarget = e.bloodRage = false;
      }
      this.intentBurst = this.iaiStop = 0;
      this.player.dash = this.player.dashRecover = this.player.dashTrail = 0;
      this.player.ultimateDash = false;
      this.player.windstep = 0;
      if (result === "blessing") {
        this.cameraZoom = this.iaiFlash = this.shake = 0;
        this.fx = this.fx.filter(fx => !isDashEffect(fx.type));
      } else {
        for (const fx of this.fx) {
          if (!isDashEffect(fx.type) || fx.life <= .24) continue;
          fx.total *= .24 / fx.life;
          fx.life = .24;
        }
      }
      K.audio.music(false, false, this.stageIndex);
      if (result === "win" || result === "blessing") {
        if (!this.waveDamaged && !this.endless && K.journey[this.wave]?.boss) {
          this.onChange("seal", "unscathed_boss");
        }
        if (this.endless && this.wave === 16) this.onChange("seal", "endless_12");
      }
      this.onChange(result);
    }

    updateIaiVisuals(dt) {
      this.iaiFlash = Math.max(0, this.iaiFlash - dt);
      this.cameraZoom = Math.max(0, this.cameraZoom - dt / cameraZoomTime);
    }

    updateCamera(follow) {
      const { w, h } = K.view;
      const halfW = w / 2;
      const halfH = h / 2;
      const limitX = Math.max(0, A.halfW - halfW);
      const limitY = Math.max(0, A.halfH - halfH);
      const x = K.clamp(this.player.x, -limitX, limitX) - halfW;
      const y = K.clamp(this.player.y, -limitY, limitY) - halfH;
      this.camera.x += (x - this.camera.x) * follow;
      this.camera.y += (y - this.camera.y) * follow;
    }

    updateBossEntrance(dt) {
      if (this.bossIntro) {
        this.bossIntro.timer -= dt;
        this.bossIntroTime += dt;
        this.shake = Math.max(0, this.shake - dt * 44);
        this.updateCamera(Math.min(1, dt * 10));
        if (this.bossIntro.timer <= 0) this.endBossIntro();
        return true;
      }
      if (this.bossIntroPlayed) return false;
      // Only the boss's own spawn clock can run during the warning.
      const warning = this.bossWarning || this.spawns.find(spawn => K.bossIntros[spawn.type] && spawn.delay <= dt);
      if (!warning) return false;
      if (!this.bossWarning) this.cancelCharge();
      this.bossWarning = warning;
      this.player.dashBuffer = 0;
      warning.delay -= dt;
      this.bossIntroTime += dt;
      this.shake = Math.max(0, this.shake - dt * 44);
      this.updateCamera(Math.min(1, dt * 10));
      if (warning.delay <= -.7) {
        this.spawns.splice(this.spawns.indexOf(warning), 1);
        this.deploySpawn(warning);
      }
      return true;
    }

    endBossIntro() {
      const p = this.player;
      this.bossIntro = null;
      p.inv = Math.max(p.inv, .45);
      p.dashBuffer = 0;
      this.poisonExposure = 0;
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.stage === "idle" || K.dist(e, p) > 150 + e.r) continue;
        this.interruptAttack(e);
        e.cooldown = Math.max(e.cooldown, .65);
      }
      this.shots = this.shots.filter(shot => !shot.hostile ||
        (K.dist(shot, p) > p.r + shot.r + 26 &&
          this.hitFriendly(shot, p, shot.x + shot.vx * .18, shot.y + shot.vy * .18) === Infinity));
      this.zones = this.zones.filter(zone => !zone.hostile || zone.timer > .45 ||
        K.dist(zone, p) > zone.radius + p.r + 18);
      for (const prop of this.props) {
        if (!prop.alive) continue;
        const distance = K.dist(prop, p);
        if (prop.type === "curse_lantern" && distance <= 125) prop.pulse = Math.max(prop.pulse, .65);
        if (prop.type === "spike_trap" && distance <= prop.r + p.r && prop.cycle >= 3.38 - .45) prop.cycle = 0;
      }
      for (const totem of this.totems) {
        if (totem.hp > 0 && K.dist(totem, p) <= 125) totem.pulse = Math.max(totem.pulse, .65);
      }
    }

    update(dt, input) {
      if (this.phase !== "battle" || this.updateBossEntrance(dt)) return;
      const p = this.player;
      if (this.objectiveTimer) {
        this.time += dt * .45;
        this.flash = Math.max(0, this.flash - dt);
        this.shake = Math.max(0, this.shake - dt * 24);
        for (const fx of this.fx) fx.life -= dt;
        this.fx = this.fx.filter(fx => fx.life > 0);
        this.objectiveTimer = Math.max(0, this.objectiveTimer - dt);
        if (!this.objectiveTimer) this.finish("blessing");
        return;
      }
      const battleStep = dt;
      if (K.weapons[this.weapon].melee) this.updateChargeWindows(battleStep);
      const slow = Math.min(this.slowMo, dt);
      this.slowMo = Math.max(0, this.slowMo - dt);
      this.bulletTime = Math.max(0, this.bulletTime - dt);
      this.chronoTimer = Math.max(0, this.chronoTimer - dt);
      this.swiftTimer = Math.max(0, this.swiftTimer - dt);
      this.warmTimer = Math.max(0, this.warmTimer - dt);
      this.moonWard = Math.max(0, this.moonWard - dt);
      this.shadowTimer = Math.max(0, this.shadowTimer - dt);
      this.updateIaiVisuals(dt);
      this.intentBurst = Math.max(0, this.intentBurst - dt);
      p.dashRecover = Math.max(0, p.dashRecover - dt / dashRecoverTime);
      this.parryChainTimer = Math.max(0, this.parryChainTimer - dt);
      if (!this.parryChainTimer) this.parryChain = 0;
      this.shake = Math.max(0, this.shake - dt * 44);
      this.flash = Math.max(0, this.flash - dt);
      for (const fx of this.fx) fx.life -= dt;
      this.fx = this.fx.filter(fx => fx.life > 0);
      if (this.ultimateQueue.length) this.updateUltimateQueue(dt);
      if (this.objectiveTimer) return;
      if (this.magma.length) this.magma = this.magma.filter(fissure => fissure.effect.life > 0);
      const frozen = Math.min(this.iaiStop, dt);
      this.iaiStop -= frozen;
      const active = dt - frozen;
      const worldTime = dt - slow + slow * .28;
      if (input.dash && p.charging && !p.chargeReady) this.cancelCharge();
      p.dashBuffer = input.dash ? .12 : Math.max(0, p.dashBuffer - worldTime);
      this.time += worldTime;
      this.intentIdle += worldTime;
      if (this.intent < 100) this.intent = Math.max(0, this.intent - Math.min(worldTime, Math.max(0, this.intentIdle - 4)) * 4);
      dt = active - Math.min(active, Math.max(0, slow - frozen)) * .72;
      const parryStop = Math.min(this.stop, dt);
      this.stop -= parryStop;
      dt -= parryStop;
      if (!dt) return;
      this.spawn(dt);
      if (this.bossEntrance) return;
      if (this.waveMode === "seal_break") this.updateTotems(dt);
      this.updateStyle(battleStep);
      this.updatePosture(battleStep);
      const airborne = p.dash > 0;
      if (this.updatePlayer(dt, input, battleStep)) return;
      if (this.phase !== "battle" || this.objectiveTimer) return;
      if (this.talismanTraps.length) this.updateTalismans(dt);
      if (this.objectiveTimer) return;
      this.updateProps(dt);
      if (this.objectiveTimer) return;
      this.updateZones(dt);
      if (this.phase !== "battle" || this.objectiveTimer) return;
      if (this.synergyQueue.length) this.updateSynergies(dt);
      if (this.objectiveTimer) return;
      this.updateEnemies(dt);
      if (this.phase !== "battle" || this.objectiveTimer || this.bossEntrance) return;
      this.updateTraps(dt, airborne || p.dash > 0);
      if (this.phase !== "battle" || this.objectiveTimer) return;
      this.updateShots(dt);
      if (this.phase !== "battle" || this.objectiveTimer) return;
      for (const { origin, source } of this.iceBursts) {
        if (this.battleEnding) break;
        this.blast(origin, 145, 72, 0, "#72dfff", source);
        if (this.battleEnding) break;
        this.effect("spark", origin.x, origin.y, .4, 88, "#ff925b");
      }
      this.iceBursts.length = 0;
      for (const { origin, source } of this.emberBursts) {
        if (this.battleEnding) break;
        this.emberBurst(origin, source);
      }
      this.emberBursts.length = 0;
      this.enemies = this.enemies.filter(e => e.hp > 0);
      if (this.phase === "battle" && !p.dash && !this.slowMo && this.finalBossDown) {
        this.finish("win");
        return;
      }
      for (const f of this.flames) f.life -= dt;
      this.flames = this.flames.filter(f => f.life > 0);
      this.updateCamera(Math.min(1, dt * 10));
      if (this.phase === "battle" && !this.objectiveTotal && !p.dash && !this.slowMo && !this.spawns.length) {
        if (this.round < this.rounds.length && this.enemies.length <= (this.wave >= 4 ? 5 : 3)) {
          const prop = A.reinforce(this.props, p, this.round === 2, this.enemies);
          if (prop) this.effect("ring", prop.x, prop.y, .45, 39, "#ffd186");
          this.beginRound();
          this.onChange("reinforcement");
        } else if (!this.enemies.length && !p.dashRecover && !this.ultimateQueue.length && !this.synergyQueue.length) {
          this.finish("blessing");
        }
      }
    }
  }

  function drawTotems(ctx, totems, time) {
    for (const t of totems) {
      if (t.hp <= 0) continue;
      ctx.save();
      ctx.translate(t.x, t.y);
      oval(ctx, 0, 7, 26, 13, "#140d17b8");
      ctx.strokeStyle = t.enraged ? "#fa60bd" : "#fa916b";
      ctx.lineWidth = t.enraged ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28 + (t.enraged ? 9 : 5) * Math.sin(time * (t.enraged ? 11 : 5)), 16, 0, 0, TAU);
      ctx.stroke();
      if (t.enraged) oval(ctx, 0, 4, 33, 19, "#c3316b53");
      shape(ctx, "#473044", -17, 9, -12, -22, 12, -22, 17, 9, 11, 15, -11, 15);
      shape(ctx, "#ad503c", -17, -22, 0, -34, 17, -22, 14, -17, -14, -17);
      ctx.fillStyle = "#ffd092";
      ctx.fillRect(-7, -16, 14, 18);
      ctx.fillStyle = "#541d32";
      ctx.font = "bold 12px serif";
      ctx.textAlign = "center";
      ctx.fillText("咒", 0, -4);
      ctx.fillStyle = "#221425";
      ctx.fillRect(-22, -43, 44, 5);
      ctx.fillStyle = "#ffa46f";
      ctx.fillRect(-22, -43, 44 * t.hp / t.maxHp, 5);
      ctx.restore();
    }
  }

  function drawTargetSeal(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const y = -e.r - 28 + 2 * Math.sin(time * 6);
    if (e.bloodRage) {
      oval(ctx, 0, 7, e.r + 15, (e.r + 14) * .63, "#ee3f5355");
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + time * 2;
        const x = Math.cos(a) * (e.r + 14), y = 7 + Math.sin(a) * 17;
        shape(ctx, "#ff814d", x - 3, y, x, y - 8 - 4 * Math.sin(time * 11 + i), x + 4, y);
      }
    }
    ctx.strokeStyle = e.bloodRage ? "#ff9c53" : "#fa6e53";
    ctx.lineWidth = e.bloodRage ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 7, e.r + 10, (e.r + 10) * .57, 0, 0, TAU);
    ctx.stroke();
    shape(ctx, "#dc4e39", -15, y - 10, 15, y - 10, 15, y + 10, 0, y + 19, -15, y + 10);
    ctx.fillStyle = "#fff0c4";
    ctx.font = "bold 17px serif";
    ctx.textAlign = "center";
    ctx.fillText("斩", 0, y + 6);
    ctx.restore();
  }

  function oval(ctx, x, y, rx, ry, color, rotation = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
    ctx.fill();
  }

  function shape(ctx, color, ...points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }

  function crescent(ctx, size, color, width = .28) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * .42, -size * .88);
    ctx.quadraticCurveTo(size * 1.35, -size * .8, size * .78, 0);
    ctx.quadraticCurveTo(size * 1.35, size * .8, -size * .42, size * .88);
    ctx.quadraticCurveTo(size * (1.05 - width), size * .57, size * (.78 - width), 0);
    ctx.quadraticCurveTo(size * (1.05 - width), -size * .57, -size * .42, -size * .88);
    ctx.fill();
  }

  function kunai(ctx, color) {
    oval(ctx, -6, 0, 3.1, 2.6, "#102026");
    oval(ctx, -6, 0, 1.55, 1.4, "#86b8b2");
    shape(ctx, "#192a36", -5, -1.6, 1, -1.6, 4, -4.1, 13, 0, 4, 4.1, 1, 1.6, -5, 1.6);
    shape(ctx, color, 2, 0, 5, -3, 13, 0, 5, 2.7);
    shape(ctx, "#648f95", 2, 0, 13, 0, 5, 2.7);
  }

  function heldWeapon(ctx, p, weapon) {
    const progress = p.attackAnim;
    const impact = Math.sin(progress * Math.PI * .65);
    ctx.save();
    const charging = p.chargeReady || (p.charging && p.chargeTime > .14);
    ctx.rotate(charging && p.charging ? p.chargeAim : progress ? p.aim : p.face);
    if (K.weapons[weapon].melee) {
      const paired = weapon === "wakizashi";
      const length = paired ? 24 : weapon === "nodachi" ? 64 : 43;
      const guard = weapon === "nodachi" ? "#e8b865" : "#b4a17e";
      for (const side of paired ? [-1, 1] : [p.handFlip]) {
        const swinging = !charging && progress && side === p.handFlip;
        ctx.save();
        ctx.translate(charging ? -7 : swinging ? 13 : 8, side * (paired ? 9 : 5));
        ctx.rotate(side * (charging ? 2.62 : swinging ? 1.25 - 2.65 * progress : .62));
        oval(ctx, -1, 0, 5.1, 3.7, "#edbf92");
        shape(ctx, "#241d2a", -9, -2.5, 6, -2, 6, 2, -9, 2.5);
        oval(ctx, 5, 0, 2.4, 5.1, guard);
        ctx.beginPath();
        ctx.moveTo(7, -2.6);
        ctx.quadraticCurveTo(length * .68, -2, length, -6);
        ctx.quadraticCurveTo(length * .86, 2.5, 7, 2.1);
        ctx.closePath();
        ctx.fillStyle = charging ? (p.chargeReady ? "#fff1bd" : "#d59c66") : "#b0bfce";
        ctx.fill();
        shape(ctx, "#fffaf0", 7, 0, length * .7, -.7, length, -6, length * .83, .9, 7, 1.8);
        ctx.restore();
      }
    } else if (weapon === "kunai") {
      for (const side of [-1, 1]) {
        const flick = side === p.handFlip ? impact : 0;
        ctx.save();
        ctx.translate(7 + 9 * flick, side * (10 - flick * 3));
        oval(ctx, -2, 0, 6.5, 4.1, "#526c8b");
        oval(ctx, 2, 0, 3.4, 2.5, "#edbf92");
        ctx.rotate(side * (.26 - flick * .94) + (1 - flick) * Math.PI * .77);
        if (flick > .12) {
          ctx.save();
          ctx.globalAlpha *= flick;
          shape(ctx, "#97ebe1", 4, -1, 20, 0, 8, 1.6);
          ctx.restore();
        }
        kunai(ctx, "#d1ffee");
        ctx.restore();
      }
    } else if (weapon === "slash") {
      ctx.translate(8, p.handFlip * 6);
      ctx.rotate(p.handFlip * (progress ? 1.57 - 2.8 * progress : .64));
      if (progress) {
        ctx.save();
        ctx.rotate(p.handFlip * .65);
        ctx.globalAlpha *= impact * .72;
        crescent(ctx, 45, "#5ac9c7", .37);
        crescent(ctx, 42, "#e1fff1", .16);
        ctx.restore();
      }
      oval(ctx, -1, 0, 5.1, 3.6, "#e6ad7d");
      ctx.fillStyle = "#311d29";
      ctx.fillRect(-7, -1.65, 13, 3.3);
      oval(ctx, 5, 0, 2.25, 4.4, "#efb66b");
      ctx.beginPath();
      ctx.moveTo(6, -2.7);
      ctx.quadraticCurveTo(25, -2, 44, -9);
      ctx.quadraticCurveTo(38, 1, 7, 2.2);
      ctx.closePath();
      ctx.fillStyle = "#f0fff7";
      ctx.fill();
      ctx.strokeStyle = "#6596a3";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (weapon === "bow") {
      ctx.translate(16, 2);
      const draw = 10 * impact;
      oval(ctx, -2, 0, 5, 3.6, "#e6ad7d");
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.bezierCurveTo(14 - draw, -16, 17 - draw, 11, -7, 22);
      ctx.strokeStyle = "#211925";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#eabe78";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.lineTo(-8 - draw, 0);
      ctx.lineTo(-7, 22);
      ctx.strokeStyle = progress ? "#ffe7a9" : "#987661";
      ctx.lineWidth = 1;
      ctx.stroke();
      if (progress) shape(ctx, "#ffcd6bad", -10 - draw, 0, 28 * impact, -2, 34 * impact, 0, 28 * impact, 2);
    } else if (weapon === "chain") {
      ctx.translate(10, 5 * p.handFlip);
      ctx.rotate(p.handFlip * (1.35 - 3.5 * progress));
      oval(ctx, -1, 0, 5, 4, "#e2ae8a");
      const links = 4 + Math.floor(impact * 4);
      ctx.lineWidth = 1.4;
      for (let index = 1; index <= links; index++) {
        ctx.strokeStyle = index % 2 ? "#b18ae7" : "#e4ccff";
        ctx.beginPath();
        ctx.ellipse(index * 4.4, Math.sin(index * .68) * 4, 3.8, index % 2 ? 1.5 : 2.5, -.26, 0, TAU);
        ctx.stroke();
      }
      ctx.translate(links * 4.4 + 6, Math.sin(links * .68) * 4);
      crescent(ctx, 14, "#b97aff", .42);
      crescent(ctx, 13, "#e8d6ff", .19);
    } else {
      ctx.translate(11, 4 * p.handFlip);
      ctx.rotate(p.handFlip * (progress ? 1.36 - 2.48 * progress : .45));
      const spread = .37 + impact * .65;
      oval(ctx, -2, 0, 5.2, 4, "#edbc8b");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 23, -spread, spread);
      ctx.closePath();
      ctx.fillStyle = "#a62b36";
      ctx.fill();
      ctx.strokeStyle = "#efb373";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        const rib = i * spread / 3;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(rib) * 23, Math.sin(rib) * 23);
      }
      ctx.stroke();
      if (progress) {
        ctx.globalAlpha *= impact;
        ctx.translate(11, 0);
        crescent(ctx, 28, "#9f3347", .29);
        crescent(ctx, 31, "#ff9b72", .09);
      }
    }
    ctx.restore();
  }

  function scarf(ctx, p, color) {
    const tip = p.scarf[p.scarf.length - 1];
    const beforeTip = p.scarf[p.scarf.length - 2];
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    for (let i = 0; i < p.scarf.length - 1; i++) {
      const a = p.scarf[i];
      const b = p.scarf[i + 1];
      ctx.quadraticCurveTo(a.x - p.x, a.y - p.y, (a.x + b.x) / 2 - p.x, (a.y + b.y) / 2 - p.y);
    }
    ctx.lineWidth = 7.2;
    ctx.strokeStyle = "#311521";
    ctx.stroke();
    ctx.lineWidth = 4.8;
    ctx.strokeStyle = color;
    ctx.stroke();
    const dx = tip.x - beforeTip.x;
    const dy = tip.y - beforeTip.y;
    const x = (tip.x + beforeTip.x) / 2 - p.x;
    const y = (tip.y + beforeTip.y) / 2 - p.y;
    const dir = Math.atan2(dy, dx);
    ctx.translate(x, y);
    ctx.rotate(dir);
    shape(ctx, color, -2, -2.4, Math.hypot(dx, dy) * .62, .6, -2, 2.4);
    ctx.restore();
  }

  function slideScarf(ctx, direction, wave, color) {
    ctx.save();
    ctx.translate(Math.cos(direction) * 4, Math.sin(direction) * 4 - 3);
    ctx.rotate(direction);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(-14, -8, -31, 5 + wave, -47, wave - 2);
    ctx.quadraticCurveTo(-39, 9 + wave, -28, 6 + wave);
    ctx.quadraticCurveTo(-11, 1, 1, 3);
    ctx.fill();
    ctx.restore();
  }

  function slidePose(ctx, direction, crouch) {
    const side = Math.cos(direction);
    ctx.translate(side * 5 * crouch, (4 + Math.sin(direction) * 5) * crouch);
    ctx.scale(side < (crouch ? 0 : -.13) ? -1 : 1, 1);
    ctx.rotate(.46 * crouch * Math.abs(side));
    ctx.scale(1 + .22 * crouch, 1 - .18 * crouch);
  }

  function slideLegs(ctx, direction, crouch, far, near, edge) {
    const side = Math.abs(Math.cos(direction));
    const depth = Math.sin(direction);
    const back = -6 - (4 + 9 * side) * crouch;
    const front = 6 + (5 + 10 * side) * crouch;
    const heel = 11 + (6 + side - depth * 7) * crouch;
    const toe = 11 + (4 - side * 11 + depth * 7) * crouch;
    shape(ctx, far, -9, 5, -3, 6, -5, heel - 5, back + 4, heel,
      back, heel + 3, back - 3, heel, -12, heel - 4);
    shape(ctx, near, 1, 5, 8, 3, 9 + 5 * crouch, toe - 3,
      front, toe - 1, front + 3, toe + 3, front - 3, toe + 5, 7, 11, 0, 10);
    shape(ctx, edge, front - 6, toe + 1, front + 1, toe + 1, front + 3, toe + 3, front - 4, toe + 4);
  }

  function slideWeapon(ctx, direction, strength, hot, hero) {
    ctx.save();
    ctx.globalAlpha *= strength;
    ctx.translate(Math.cos(direction) * 8, 8 + Math.sin(direction) * 8);
    ctx.rotate(direction - .06);
    if (hero === "oni_samurai") {
      ctx.scale(1.24, 1.45);
      hot = true;
    } else if (hero === "kunoichi") {
      ctx.scale(.78, .85);
      shape(ctx, "#dd6eab", -34, -12, -6, -9, 7, -2, 0, 0, -21, -7);
      shape(ctx, "#fbe4ff", -34, -12, -8, -8, 3, -3, -16, -7);
    }
    shape(ctx, "#1b1726", -37, 4, -6, -2, 8, -2, 10, 1, -5, 3, -33, 7);
    shape(ctx, hot ? "#a73230" : "#416a85", -51, 7, -23, 1, -6, -2, -6, 2, -35, 7);
    shape(ctx, hot ? "#ffe3a3" : dashIce, -47, 7, -22, 3, -6, 0, -9, 2, -34, 6);
    shape(ctx, "#e2ad71", -7, -4, -4, -4, -4, 4, -7, 4);
    oval(ctx, 1, .2, 4.5, 3.2, "#efbe94");
    ctx.restore();
  }

  function heroArmor(ctx, hero, edge, ghost = false) {
    if (hero === "blind_master" || hero === "onmyoji") {
      const blind = hero === "blind_master";
      const cloth = ghost ? edge : blind ? "#242731" : "#3f4e91";
      shape(ctx, "#171927", -9, -10, 9, -10, 15, 9, 7, 13, -7, 13, -15, 9);
      shape(ctx, cloth, -9, -9, 8, -9, 14, 8, 6, 11, -7, 11, -13, 7);
      shape(ctx, blind ? "#58606c" : "#e1e8fb", -8, -9, -4, -9, 1, 0, 5, -9, 9, -8, 6, 2, -1, 5);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        shape(ctx, cloth, 7, -9, 15, -6, blind ? 17 : 22, 6, 12, 10, 7, 5);
        shape(ctx, blind ? "#616b78" : "#d4dfff", 13, 5, blind ? 16 : 21, 4, blind ? 17 : 22, 6, 12, 10);
        ctx.restore();
      }
      shape(ctx, blind ? "#949da4" : "#bd8a65", -10, 5, 11, 3, 10, 6, -10, 8);
      if (blind) {
        shape(ctx, "#8995a2", -24, 15, -25, 11, 7, 4, 10, 7, -22, 16);
        shape(ctx, "#e1e7e8", -23, 12, 7, 5, 7, 6, -23, 14);
      }
    } else if (hero === "kunoichi") {
      shape(ctx, "#21152e", -8, -10, 6, -10, 9, -3, 5, 5, 10, 10, -9, 11, -5, 3, -10, -5);
      shape(ctx, edge, -8, -10, -3, -9, 4, 4, 7, 5, -5, 6, -3, 1);
      shape(ctx, ghost ? edge : "#9e355f", -7, 3, 6, 2, 7, 6, -7, 7);
      shape(ctx, "#4f315b", -8, -7, -13, 0, -10, 3, -5, -2);
      shape(ctx, "#4f315b", 6, -8, 12, -1, 10, 3, 4, -1);
    } else {
      shape(ctx, "#411923", -12, -10, 12, -10, 15, 7, 9, 13, -8, 13, -15, 7);
      shape(ctx, ghost ? edge : "#a23131", -10, -8, 10, -8, 12, 5, 7, 10, -7, 10, -12, 5);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        shape(ctx, edge, 8, -10, 17, -11, 21, -5, 19, 6, 10, 4, 7, -3);
        shape(ctx, "#8f262d", 10, -8, 17, -9, 19, -4, 17, 3, 11, 1);
        shape(ctx, edge, 10, -3, 19, -4, 18, -2, 11, -1);
        ctx.restore();
      }
      shape(ctx, edge, -10, 6, 10, 6, 8, 8, -8, 8);
      shape(ctx, "#ffe0a3", 0, 4, 3, 7, 0, 10, -3, 7);
    }
  }

  function heroHead(ctx, hero, edge, wave) {
    if (hero === "blind_master") {
      shape(ctx, "#a5acb7", -6, -22, -18, -24, -28, -13 + wave, -34, -6 + wave, -24, -8 + wave, -15, -16, -6, -16);
      shape(ctx, "#e5e8ed", -8, -22, -18, -22, -31, -8 + wave, -24, -12 + wave, -15, -19);
      oval(ctx, 0, -14, 9, 10, "#c59e89");
      shape(ctx, "#b5bac2", -10, -16, -8, -22, -3, -25, 5, -24, 11, -19, 8, -14, 1, -17, -5, -16);
      shape(ctx, "#fffef2", -10, -16, 9, -16, 10, -12, -9, -11);
      shape(ctx, "#d5dce5", -8, -14, -13, -15, -23, -11 + wave, -14, -12, -25, -7 + wave, -12, -10, -7, -12);
    } else if (hero === "onmyoji") {
      oval(ctx, 0, -14, 9, 9, "#e4ba9f");
      shape(ctx, "#111627", -10, -17, -6, -22, -5, -34, 3, -38, 7, -29, 7, -22, 13, -17, 8, -15, -8, -15);
      shape(ctx, "#39435e", -6, -21, -2, -34, 3, -35, 4, -21);
      shape(ctx, "#b39b7f", -9, -18, 11, -19, 12, -17, -8, -16);
      oval(ctx, -3, -12, 1.5, .8, "#1b213e");
      oval(ctx, 4, -12, 1.5, .8, "#1b213e");
    } else if (hero === "kunoichi") {
      shape(ctx, "#21142c", -4, -23, -12, -28, -22, -24 + wave, -27, -16 + wave, -17, -20 + wave, -9, -19);
      shape(ctx, edge, -9, -24, -16, -24, -30, -19 + wave, -36, -20 + wave, -30, -15 + wave, -17, -19);
      oval(ctx, 0, -14, 10, 10, "#22182e");
      shape(ctx, "#dbabac", -7, -15, 7, -16, 10, -12, 5, -8, -7, -9, -9, -13);
      shape(ctx, "#4e285b", -10, -15, -6, -23, 4, -24, 9, -19, 2, -18, -3, -13, -5, -17);
      shape(ctx, "#b7345f", -8, -11, 0, -10, 10, -13, 8, -7, 2, -4, -6, -6);
      shape(ctx, "#913bba", -5, -14, -1, -13, -2, -11, -5, -12);
      shape(ctx, edge, 2, -13, 8, -15, 6, -12, 3, -11);
    } else {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        shape(ctx, edge, 6, -19, 11, -25, 12, -32, 17, -27, 16, -20, 11, -15);
        shape(ctx, "#ffe0a3", 11, -24, 12, -31, 14, -28, 13, -23);
        ctx.restore();
      }
      shape(ctx, "#181924", -13, -18, -8, -25, 7, -25, 13, -18, 15, -8, 8, -10, -8, -10, -15, -8);
      shape(ctx, "#674752", -12, -18, -7, -23, 7, -23, 12, -18, 0, -20);
      shape(ctx, "#34212a", -10, -16, 10, -16, 10, -9, 5, -3, -4, -3, -10, -9);
      shape(ctx, edge, -8, -14, -2, -13, -2, -11, -7, -12);
      shape(ctx, edge, 2, -13, 8, -14, 7, -12, 2, -11);
      shape(ctx, "#d9b197", -6, -9, -3, -6, -2, -8, 3, -8, 5, -6, 7, -10, 6, -5, -5, -5);
    }
  }

  function meleeDirection(ctx, aim, guided, full, weapon) {
    ctx.save();
    ctx.rotate(aim);
    ctx.lineCap = "round";
    const color = guided ? "#fff2c5" : "#b6f1ee";
    if (guided) {
      const length = full && weapon === "katana" ? 132 : full && weapon === "wakizashi" ? 108 : 68;
      shape(ctx, "#d8fff226", 33, -9, length, 0, 33, 9);
      ctx.beginPath();
      ctx.moveTo(43, 0);
      ctx.lineTo(length, 0);
      ctx.strokeStyle = full ? "#fff4bdc9" : "#ddfff28c";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      shape(ctx, color, length + 6, 0, length - 3, -4, length, 0, length - 3, 4);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 38, -.23, .23);
    ctx.strokeStyle = "#17212bea";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    shape(ctx, color, 43, 0, 38, -3, 37, 0, 38, 3);
    ctx.restore();
  }

  function samurai(ctx, p, game, time, previewAim, dragged) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const charged = p.charges > 0;
    const ready = game.intent === 100 || p.ultimateDash;
    const readyFx = game.dashReadyEffect;
    const gleam = readyFx && readyFx.life > 0 ? readyFx.life / readyFx.total : 0;
    ctx.save();
    ctx.translate(0, 9);
    ctx.scale(1, .57);
    const halo = ctx.createRadialGradient(0, 0, 9, 0, 0, 31);
    halo.addColorStop(0, ready ? "#ed594766" : charged ? "#ffd18152" : "#a2cfeb44");
    halo.addColorStop(1, "#232d4300");
    oval(ctx, 0, 0, 31, 31, halo);
    if (ready) {
      for (let i = 0; i < 2; i++) {
        const turn = time * (i ? -3.5 : 2.7) + i;
        ctx.strokeStyle = i ? "#ed5948" : "#ffd281";
        ctx.lineWidth = i ? 1.6 : 2.1;
        for (let side = 0; side < 2; side++) {
          const a = turn + side * Math.PI;
          ctx.beginPath();
          ctx.arc(0, 0, i ? 30 : 24, a, a + 1.9);
          ctx.stroke();
        }
      }
    }
    if (p.chargeReady || (p.charging && p.chargeTime > .14)) {
      const fill = game.chargeProgress;
      const radius = 32 - fill * 8;
      const turn = -Math.PI / 2 + time * 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius, turn, turn + TAU);
      ctx.strokeStyle = "#17101bb8";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius, turn, turn + TAU * fill);
      ctx.strokeStyle = p.chargeReady ? "#fff2bd" : p.stanceCharge ? "#a2f0d8" : "#e8a160";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = turn + i * TAU / 5;
        const r = radius + 3 + 3 * Math.sin(time * 7 + i);
        oval(ctx, Math.cos(a) * r, Math.sin(a) * r, 1.3, 2, i & 1 ? "#f9cf83" : "#c75b4d", a);
      }
      if (p.chargeReady) {
        const aim = p.charging && !p.carryCharge ? p.chargeAim : p.face;
        ctx.save();
        ctx.scale(1, 1 / .57);
        ctx.translate(Math.cos(aim) * 23, Math.sin(aim) * 15 - 9);
        bladeStar(ctx, 8 + 5 * (.5 + .5 * Math.sin(time * 21)), "#fffbea");
        ctx.restore();
      }
    }
    ctx.restore();
    oval(ctx, 0, 8, 18, 8, "#07080dc9");
    ctx.save();
    ctx.translate(0, 10);
    ctx.scale(1, .47);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 21, .14, Math.PI - .14);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#151b24ed";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 21, Math.PI - .14, Math.PI - .14 - (Math.PI - .28) * game.dashProgress, true);
    ctx.strokeStyle = ready ? (Math.sin(time * 13) > 0 ? "#ffb453" : "#ff734d") : charged ? "#bdfff0" : "#8bd3d9";
    ctx.lineWidth = ready ? 3.4 + .6 * Math.sin(time * 13) : 3;
    ctx.stroke();
    if (p.charges > 1) {
      oval(ctx, -24, 7, 1.6, 3, "#d5fff4");
      oval(ctx, 24, 7, 1.6, 3, "#d5fff4");
    }
    if (gleam) {
      const radius = 20 + 40 * (1 - gleam);
      ctx.globalAlpha = gleam;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.strokeStyle = "#254451";
      ctx.lineWidth = 7 * gleam;
      ctx.stroke();
      ctx.strokeStyle = readyFx.color;
      ctx.lineWidth = 2.5 * gleam;
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    const crouch = p.dash ? 1 : p.dashRecover ** 2 * (3 - 2 * p.dashRecover);
    const direction = crouch ? Math.atan2(p.dy, p.dx) : p.face;
    const hero = game.heroId;
    const ronin = hero === "ronin_hero";
    const edge = hero === "oni_samurai" ? "#e2ae60" : "#d56cb2";
    if (p.inv > 0 && !crouch) ctx.globalAlpha = .62 + .38 * Math.abs(Math.cos(time * 26));
    if (crouch < 1 && hero !== "kunoichi") {
      ctx.save();
      ctx.globalAlpha *= 1 - crouch;
      scarf(ctx, p, game.hero.cloth);
      ctx.restore();
    }
    if (crouch && hero !== "kunoichi") {
      ctx.save();
      ctx.globalAlpha *= crouch;
      slideScarf(ctx, direction, Math.sin(time * 36) * 4, p.ultimateDash ? "#df4439" : game.hero.cloth);
      ctx.restore();
    }
    if (game.weapon === "slash" && crouch < 1) {
      ctx.save();
      ctx.globalAlpha *= 1 - crouch;
      ctx.translate(0, 6);
      ctx.rotate(p.face - .26);
      shape(ctx, "#af8752", -30, -2, 9, -2.7, 12, 0, 9, 2.7, -29, 3.8, -33, 1.8);
      shape(ctx, "#171724", -29, -.8, 7, -1.4, 7, 1.4, -29, 2.4);
      ctx.restore();
    }
    const step = p.moving ? Math.sin(p.stride) * 2.6 : 0;
    ctx.save();
    slidePose(ctx, direction, crouch);
    if (crouch) slideLegs(ctx, direction, crouch, "#17202d", ronin ? "#314765" : "#3a2545", ronin ? "#92b2ca" : edge);
    else {
      oval(ctx, -6, 9 + step, 4.3, 6, "#1c2330", .2);
      oval(ctx, 6, 9 - step, 4.3, 6, "#1c2330", -.2);
    }
    if (ronin) {
      shape(ctx, "#91adc9", -8, -10, 8, -10, 15, 7, 7, 12, -11, 9, -15, 0);
      shape(ctx, "#263b59", -7, -9, 7, -8, 13, 7, 6, 10, -11, 7, -13, 0);
      shape(ctx, "#527599", -10, -6, -5, -8, 1, 1, 6, -8, 9, -4, 4, 5, -2, 6);
      shape(ctx, "#1a273e", -12, 3, -4, 4, -7, 8, -11, 7);
      shape(ctx, "#b63340", -9, 3, 8, 2, 10, 5, -8, 7);
      shape(ctx, "#f3b865", -8, 3, 8, 2, 8, 3, -8, 4);
      shape(ctx, "#ffd68e", 1, 3, 4, 4.5, 1.5, 6, -1, 4.5);
    } else heroArmor(ctx, hero, edge);
    ctx.restore();
    if (crouch < 1) {
      ctx.save();
      ctx.globalAlpha *= 1 - crouch;
      heldWeapon(ctx, p, game.weapon);
      ctx.restore();
    }
    if (crouch) slideWeapon(ctx, direction, crouch, p.ultimateDash, hero);
    slidePose(ctx, direction, crouch);
    ctx.translate(0, 1.7 * crouch);
    if (ronin) roninHead(ctx, p.ultimateDash, crouch, direction, time);
    else heroHead(ctx, hero, edge, Math.sin(time * (crouch ? 32 : 11)) * (crouch ? 5 : 2));
    ctx.restore();
    if (hero === "onmyoji") {
      for (const side of [0, Math.PI]) {
        const phase = time * 1.6 + side;
        ctx.save();
        ctx.translate(Math.cos(phase) * 28, -12 + Math.sin(phase) * 12);
        ctx.rotate(.24 * Math.sin(phase));
        talismanPaper(ctx);
        ctx.restore();
      }
    }
    const capacity = game.capacity;
    const gap = capacity > 12 ? 3.8 : 5;
    for (let i = 0; i < capacity; i++) {
      oval(ctx, (i - (capacity - 1) / 2) * gap, 20, 1.45, 1.45, i < p.ammo ? "#ffdc8e" : "#57505a");
    }
    if (p.reload > 0) {
      ctx.fillStyle = "#443343";
      ctx.fillRect(-20, 25, 40, 2);
      ctx.fillStyle = "#f8b281";
      ctx.fillRect(-20, 25, 40 * (1 - p.reload / game.reloadTime), 2);
    }
    if (gleam) {
      ctx.save();
      ctx.translate(0, 5);
      ctx.rotate(direction);
      ctx.translate(14, 0);
      ctx.globalAlpha = gleam;
      bladeStar(ctx, 5 + 6 * gleam, readyFx.color);
      ctx.restore();
    }
    if (previewAim !== null) meleeDirection(ctx, previewAim, dragged || p.chargeTime > .14 || p.chargeReady, p.chargeReady, game.weapon);
    ctx.restore();
  }

  function roninHead(ctx, ultimate, crouch, direction, time) {
    oval(ctx, 0, -11, 10, 8, "#deb081");
    ctx.fillStyle = "#e2464b";
    ctx.fillRect(-8, -8, 17, 3);
    oval(ctx, 0, -15.5, 18, 6.2, "#201c2b");
    shape(ctx, "#eed29c", -17, -16, -5, -29, 1, -31, 16, -18, 17, -15, -3, -13);
    shape(ctx, "#bc8753", -16, -16, 0, -30, 2, -29, 15, -16, -3, -14);
    shape(ctx, "#f5d69a", -14, -17, 0, -29, -1, -18, -7, -15);
    ctx.strokeStyle = "#6f4c36";
    ctx.lineWidth = .8;
    for (let i = -12; i <= 12; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, -16 + Math.abs(i) * .015);
      ctx.lineTo(i * .21, -25);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f3ce8a";
    ctx.beginPath();
    ctx.ellipse(0, -15.6, 16, 2.5, 0, 0, Math.PI);
    ctx.stroke();
    if (crouch) {
      ctx.save();
      ctx.globalAlpha *= crouch;
      shape(ctx, ultimate ? "#fd9b4d" : "#92e7ed", -19, -15, 4, -15.2, 21, -16.6, 14, -13.2, -10, -13);
      shape(ctx, "#fff6d6", -17, -14.9, 7, -14.9, 20, -16.4, 13, -14.3, -8, -13.9);
      const eye = ultimate ? "#ffbd69" : dashIce;
      shape(ctx, eye, -3, -11.6, 1.4, -11.3, 1, -10, -1, -10.2);
      shape(ctx, eye, 4, -11.3, 9, -12.4, 7, -10.1, 4.4, -10);
      ctx.restore();
    }
    const eyeOffset = Math.abs(Math.cos(direction)) * 2;
    const eyeHeight = Math.sin(time * 3.1) > .994 ? .36 : 1.55;
    if (crouch < 1) {
      ctx.globalAlpha *= 1 - crouch;
      oval(ctx, -3.5 + eyeOffset, -11, 1.35, eyeHeight, "#1a1421");
      oval(ctx, 3.5 + eyeOffset, -11, 1.35, eyeHeight, "#1a1421");
    }
  }

  function ironShield(ctx, e) {
    ctx.save();
    const forwardX = Math.cos(e.face);
    const forwardY = Math.sin(e.face);
    ctx.translate(forwardX * 17, forwardY * 15);
    ctx.rotate(-forwardX * .2 + (e.stun > 0 ? .35 : 0));
    ctx.scale(.85 + Math.abs(forwardY) * .22, 1 + e.hitFlash);
    shape(ctx, "#e0ad88", -12, -10, 0, -14, 12, -10, 11, 7, 0, 16, -11, 7);
    shape(ctx, e.stun > 0 ? "#643a42" : "#a92f3b", -9, -8, 0, -11, 9, -8, 8, 6, 0, 12, -8, 6);
    shape(ctx, "#eb8077", 0, -7, 4, -1, 0, 6, -4, -1);
    oval(ctx, -7, -6, 1.15, 1.15, "#ffd9a2");
    oval(ctx, 7, -6, 1.15, 1.15, "#ffd9a2");
    ctx.restore();
  }

  function swordSaint(ctx, e, time, flip, stretch) {
    const radius = e.enraged ? 74 : 51;
    const aura = ctx.createRadialGradient(0, -12, 8, 0, -12, radius);
    aura.addColorStop(0, e.enraged ? "#8bdbff88" : "#b6e5ff50");
    aura.addColorStop(1, "#a3d9ff00");
    oval(ctx, 0, -12, radius, radius, aura);
    ctx.save();
    ctx.translate(0, -19);
    ctx.strokeStyle = "#bcefff7a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, TAU);
    ctx.stroke();
    ctx.rotate(time * (e.enraged ? 1.22 : .52));
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      bladeTrace(ctx, 22, 53, 4.5, "#f5feff", "#69abd9");
      ctx.fillStyle = "#d5f3ff";
      ctx.fillRect(24, -5, 2, 10);
    }
    ctx.restore();
    if (e.enraged) {
      for (let i = 0; i < 18; i++) {
        const aim = time * (2.1 + i % 3 * .23) + i * TAU / 18;
        const reach = 32 + i % 6 * 6;
        oval(ctx, Math.cos(aim) * reach, Math.sin(aim) * reach * .8 - 8,
          3 + i % 3, 1, i % 3 ? "#c5eeff9c" : "#f1fcff", aim + 1.57);
      }
    }
    ctx.scale(flip * stretch, 1 / stretch);
    const stride = Math.sin(e.stride) * 2;
    oval(ctx, -12, 17 + stride, 8, 7, "#203447");
    oval(ctx, 11, 17 - stride, 8, 7, "#203447");
    shape(ctx, "#e7f3ff", -13, -31, 8, -37, 20, -23, 13, 3, 0, -9, -24, 5, -18, -14);
    shape(ctx, "#304f65", -17, -17, 12, -19, 22, 6, 11, 22, -15, 21, -23, 6);
    shape(ctx, "#7ca7b8", -25, -12, -12, -17, -8, -6, -23, 2, -31, -2);
    shape(ctx, "#8eb2c4", 12, -17, 27, -12, 32, -3, 23, 1, 13, -5);
    for (const y of [-7, 0, 7, 14]) {
      shape(ctx, e.hitFlash > .1 ? "#fff" : "#b6d6df", -19, y, 15, y - 2, 18, y + 2, -17, y + 4);
    }
    shape(ctx, "#283d53", -10, -26, 11, -25, 14, -14, 5, -9, -7, -11, -12, -17);
    shape(ctx, "#eff8ff", -16, -23, -14, -34, -3, -38, 16, -33, 22, -23, 7, -28, 0, -21, -3, -29, -12, -20);
    oval(ctx, -5, -21, 2.8, 1.4, "#82e5ff");
    oval(ctx, 6, -21, 3.4, 1.4, "#a6f4ff");
    ctx.translate(15, 5);
    ctx.rotate(e.stage === "saint_wave" ? -.95 : -.33);
    shape(ctx, "#1d3148", -20, -3, 6, -3, 6, 4, -20, 4);
    shape(ctx, "#e8f7ff", 2, -9, 7, -8, 7, 8, 2, 8);
    shape(ctx, "#6298bd", 7, -4, 51, -5, 79, -13, 69, 1, 49, 6, 7, 4);
    shape(ctx, "#f4fcff", 7, -4, 51, -5, 79, -13, 67, -2, 50, 1, 7, 1);
    oval(ctx, -2, 0, 5, 4, "#d5e8ef");
  }

  function courtDemon(ctx, e, time, flip, stretch) {
    ctx.scale(flip * stretch, 1 / stretch);
    const step = Math.sin(e.stride) * 2;
    const cloth = e.hitFlash > .1 ? "#fff4e9" : e.color;
    if (e.type === "paper_doll") {
      ctx.translate(0, -7 + Math.sin(time * 4 + e.x * .03) * 3);
      shape(ctx, "#fef3ec", -5, -12, 5, -12, 7, -4, 20, 0, 16, 9, 6, 4, 11, 21,
        1, 18, -2, 8, -5, 19, -12, 20, -8, 4, -17, 9, -21, 1, -7, -4);
      shape(ctx, cloth, -5, -7, 6, -7, 7, 6, 0, 13, -6, 6);
      shape(ctx, "#b83d57", -4, -9, 1, -7, -2, -5);
      shape(ctx, "#b83d57", 3, -9, 6, -10, 5, -6);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 23, Math.sin(time * 5 + side) * 5 - 4);
        ctx.rotate(side * .24);
        ctx.fillStyle = "#b93245";
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillStyle = "#ffe1c1";
        ctx.fillRect(-1, -4, 2, 7);
        ctx.restore();
      }
    } else if (e.type === "thunder_drum") {
      oval(ctx, 0, -14, 23, 22, "#352651");
      ctx.strokeStyle = "#b488f3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 19, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const aim = i * TAU / 7;
        oval(ctx, Math.cos(aim) * 18, -14 + Math.sin(aim) * 18, 2.6, 2.6, "#f2c6ff");
      }
      oval(ctx, -8, 9 + step, 7, 6, "#383152");
      oval(ctx, 8, 9 - step, 7, 6, "#383152");
      oval(ctx, -14, -4, 8, 7, cloth);
      oval(ctx, 14, -4, 8, 7, cloth);
      shape(ctx, cloth, -12, -11, 10, -11, 15, 2, 7, 10, -8, 10, -15, 3);
      shape(ctx, "#f2d6ff", -12, -15, -14, -25, -6, -20, 6, -20, 14, -25, 12, -15, 6, -12, -6, -12);
      oval(ctx, 0, -13, 10, 7, "#46336a");
      oval(ctx, -4, -14, 2, 1.2, "#f0c9ff");
      oval(ctx, 4, -14, 2, 1.2, "#f0c9ff");
      shape(ctx, "#f4c689", 11, -3, 22, -22, 24, -21, 15, -2);
    } else if (e.type === "musketeer") {
      oval(ctx, -6, 10 + step, 5, 6, "#291c26");
      oval(ctx, 6, 10 - step, 5, 6, "#291c26");
      shape(ctx, "#301f2a", -9, -12, 9, -11, 15, 11, -14, 12);
      shape(ctx, cloth, -11, -8, -3, -5, 0, 8, -14, 10, 7, 9, 2, -6, 12, -9, 14, 10);
      oval(ctx, 0, -13, 8, 7, "#dca685");
      shape(ctx, "#271f28", -20, -14, -6, -24, 3, -26, 19, -16, 16, -12, -18, -11);
      shape(ctx, "#d27a59", -18, -14, 18, -16, 15, -13, -17, -12);
      ctx.rotate(flip * Math.sin(e.face) * .48);
      shape(ctx, "#865245", -12, 8, -11, 2, 9, 1, 30, -2, 30, 2, 1, 5);
      shape(ctx, "#23202a", -3, -1, 32, -4, 34, -2, 33, 1, -3, 2);
      oval(ctx, 6, 2, 4, 2.7, "#edb492");
      if (e.stage === "special_wind") oval(ctx, 32, -2, 3, 2, "#ffba69");
    } else {
      const sway = Math.sin(time * 5 + e.x * .03) * 4;
      shape(ctx, "#81cbed", -7, 8, -22, 3, -30, -13 + sway, -31, 2, -18, 14, -3, 14);
      shape(ctx, "#c3f4ff", -8, 9, -20, 11, -37, 5 - sway, -25, 20, -15, 23, -3, 15);
      shape(ctx, "#ecf9ff", -8, -10, 8, -10, 17, 12, 7, 17, -13, 15);
      shape(ctx, cloth, -12, -7, 12, -8, 19, 9, 12, 12, 6, 1, 1, 9, -6, 0, -13, 12, -21, 9);
      shape(ctx, "#456885", -9, 3, 8, 4, 11, 8, -11, 7);
      shape(ctx, "#a2eaff", -11, -15, -14, -29, -4, -22, 5, -22, 14, -29, 12, -14, 1, -5);
      shape(ctx, "#f3fcff", -10, -17, -6, -19, 6, -19, 11, -17, 7, -10, 0, -6, -7, -10);
      oval(ctx, -4, -15, 1.8, 1.1, "#447eaa");
      oval(ctx, 4, -15, 1.8, 1.1, "#447eaa");
    }
  }

  function moonGod(ctx, e, time) {
    const rim = e.enraged ? "#fff0c7" : "#ff5070";
    const y = -8 + Math.sin(time * 3) * 2.5;
    oval(ctx, 0, 24, 36, 11, "#09060ecc");
    ctx.translate(0, y);
    const aura = ctx.createRadialGradient(0, -9, 26, 0, -9, 69);
    aura.addColorStop(0, "#0a0613");
    aura.addColorStop(.45, e.enraged ? "#ffa783bd" : "#c71e56ad");
    aura.addColorStop(1, "#ff416d00");
    oval(ctx, 0, -9, 70, 70, aura);
    oval(ctx, 0, -9, 39, 39, "#15091d");
    ctx.strokeStyle = rim;
    ctx.lineWidth = e.enraged ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(0, -9, 40, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = time * .75 + i * TAU / 4;
      ctx.save();
      ctx.translate(Math.cos(a) * 58, -9 + Math.sin(a) * 48);
      ctx.rotate(a + Math.PI / 2);
      crescent(ctx, 21, "#b6425c", .44);
      crescent(ctx, 18, rim, .23);
      if (e.enraged) shape(ctx, "#fff6d7", 10, -7, 22, -3, 12, 1, 20, 8, 5, 1);
      ctx.restore();
    }
    shape(ctx, "#241328", -18, -12, 19, -12, 39, 24, 11, 33, -10, 31, -35, 23);
    shape(ctx, "#834653", -32, -9, -19, -20, -9, -8, -22, 7, -38, 2);
    shape(ctx, "#ad7052", 10, -8, 20, -20, 33, -10, 38, 2, 21, 8);
    shape(ctx, "#d3a06b", -17, -13, 0, -4, 17, -13, 12, 20, 0, 28, -12, 20);
    shape(ctx, "#44263e", -13, -9, 0, -1, 13, -9, 9, 16, 0, 22, -9, 16);
    shape(ctx, "#53253f", -22, -37, -9, -29, 0, -35, 9, -29, 22, -37, 13, -12, 0, -3, -13, -12);
    shape(ctx, "#ab7858", -20, -35, -7, -27, 0, -33, 7, -27, 20, -35, 12, -22, 0, -18, -12, -22);
    for (const x of [-6, 6]) oval(ctx, x, -18, 3.1, 2, e.hitFlash ? "#ffffff" : "#ff5471");
  }

  function demon(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.type === "crimson_moon") {
      moonGod(ctx, e, time);
      ctx.restore();
      return;
    }
    const boss = e.type === "boss";
    const miniboss = e.type === "miniboss";
    const heavy = e.type === "shield_oni";
    const ninja = e.type === "shadow_ninja";
    const shieldBehind = heavy && Math.sin(e.face) < -.25;
    const stretch = 1 + e.hitFlash * 1.9;
    const flip = Math.cos(e.face) < 0 ? -1 : 1;
    oval(ctx, 0, 9, e.r + 1, e.r * .53, "#08080caf");
    if (e.cursed || e.bound) {
      ctx.save();
      ctx.translate(0, 8);
      ctx.scale(1, .57);
      ctx.rotate(-time * 2);
      const radius = e.r + 8;
      ctx.strokeStyle = "#fb806d";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, radius, .12, 1.13);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (e.affix) {
      const { label, color } = K.eliteAffixes[e.affix];
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 9, e.r + 5, e.r * .62, 0, 0, TAU);
      ctx.stroke();
      ctx.font = "bold 13px system-ui";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#17111c";
      ctx.strokeText(label, 0, -e.r - 24);
      ctx.fillStyle = color;
      ctx.fillText(label, 0, -e.r - 24);
    }
    if (e.ward) {
      const r = e.r + 12;
      ctx.strokeStyle = "#ffd1e5b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, r, r * .75, 0, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = time * 2 + i * TAU / 4;
        const x = Math.cos(a) * r;
        const y = 3 + Math.sin(a) * r * .75;
        shape(ctx, "#ffe6f2", x - 3, y - 5, x + 2, y - 6, x + 3, y + 5, x - 2, y + 6);
      }
    }
    if (e.type === "sword_saint" || e.type === "paper_doll" || e.type === "thunder_drum" ||
        e.type === "musketeer" || e.type === "snow_fox") {
      if (e.type === "sword_saint") swordSaint(ctx, e, time, flip, stretch);
      else courtDemon(ctx, e, time, flip, stretch);
      ctx.restore();
      for (let i = 0; i < e.marks; i++) oval(ctx, e.x + (i - 1) * 5, e.y - e.r - 21, 1.8, 1.8, "#ffc589");
      return;
    }
    if (e.type === "hime") {
      const aura = ctx.createRadialGradient(0, -9, 8, 0, -9, 47);
      aura.addColorStop(0, "#f76f996b");
      aura.addColorStop(1, "#f76f9900");
      oval(ctx, 0, -9, 47, 47, aura);
      for (let i = 0; i < 6; i++) {
        const a = time * 1.7 + i * TAU / 6;
        oval(ctx, Math.cos(a) * 36, Math.sin(a) * 25 - 8, 4, 2, "#ffc1d388", a);
      }
      ctx.scale(flip, 1);
      shape(ctx, "#8d2d51", -7, -9, 7, -9, 17, 14, 9, 20, -16, 19);
      shape(ctx, e.hitFlash > .1 ? "#ffe4e1" : e.color, -12, -8, 12, -8, 24, 8, 15, 16, 8, 3, -7, 3, -15, 16, -23, 9);
      shape(ctx, "#f6ae76", -10, 4, 11, 4, 14, 8, -12, 8);
      shape(ctx, "#fff3e4", -10, -14, -12, -26, -4, -22, 4, -22, 11, -26, 10, -14, 6, -7, 0, -3, -6, -7);
      shape(ctx, "#922743", -8, -16, -2, -14, -5, -12);
      shape(ctx, "#922743", 8, -16, 2, -14, 5, -12);
      oval(ctx, 0, -8, 1.7, 1, "#952a45");
      ctx.translate(-2, -31);
      ctx.scale(1, .55);
      const spinning = e.stage === "sakura_fan" || e.stage === "sakura_cross";
      ctx.rotate(time * 2 + (spinning ? (e.stage === "sakura_fan" ? e.windTotal - e.wind : .76 - e.wind) * 18 : 0));
      oval(ctx, 0, 0, 26, 26, "#9a263d");
      oval(ctx, 0, 0, 23.5, 23.5, "#c53e4d");
      ctx.strokeStyle = "#eeba78";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25);
      }
      ctx.stroke();
      oval(ctx, 0, 0, 3, 3, "#ffdb9a");
      ctx.restore();
      return;
    }
    if (e.enraged) {
      const aura = ctx.createRadialGradient(0, -12, 13, 0, -12, 61);
      aura.addColorStop(0, "#ff23237d");
      aura.addColorStop(.64, "#ff392e53");
      aura.addColorStop(1, "#ff302500");
      oval(ctx, 0, -12, 62, 61, aura);
    }
    if (shieldBehind) ironShield(ctx, e);
    ctx.save();
    ctx.scale(flip * stretch, 1 / stretch);
    if (boss) ctx.scale(1.95, 1.95);
    else if (miniboss) ctx.scale(1.56, 1.56);
    else if (heavy) ctx.scale(1.26, 1.26);
    else if (e.elite) ctx.scale(1.18, 1.18);
    const frozen = e.frozen > 0 || e.stun > 0;
    const mask = e.hitFlash > .105 ? "#ffe8cb" : frozen ? "#a2ddef" : e.enraged ? "#ff5349" : e.color;
    const foot = Math.sin(e.stride) * 2.3;
    oval(ctx, -6, 8 + foot, 4.5, 5.5, "#211923");
    oval(ctx, 6, 8 - foot, 4.5, 5.5, "#211923");
    const armor = e.enraged ? "#a32831" : boss ? "#6e2b34" : miniboss ? "#262454" : heavy ? "#303741" : ninja ? "#35234e" : "#3d2939";
    shape(ctx, armor, -7, -11, 8, -10, 14, 6, 7, 11, -11, 9, -14, 1);
    if (heavy) {
      shape(ctx, "#555866", -18, -4, -12, -9, -6, -3, -9, 4, -17, 3);
      shape(ctx, "#515460", -6, 1, 7, 1, 9, 7, -7, 7);
      oval(ctx, -13, -2, 1.5, 1.5, "#e1b595");
    } else if (miniboss) {
      shape(ctx, "#574788", -19, -3, -12, -12, -6, -5, -10, 3);
      shape(ctx, "#796acf", 5, -6, 13, -11, 20, -3, 13, 2);
      shape(ctx, "#aa85fb", -9, 1, -2, 3, 3, 0, 8, 1, 2, 7, -1, 5, -8, 8);
      ctx.save();
      ctx.translate(12, 6);
      ctx.rotate(e.stage === "rush" ? -.21 : -.7);
      shape(ctx, "#854bef88", -4, 2, 3, -4, 39, -4, 32, 2, 4, 4);
      shape(ctx, "#dec6ff", 4, -2, 35, -3, 30, 1, 4, 2);
      ctx.fillStyle = "#b69bfa";
      ctx.fillRect(2, -4, 2, 8);
      ctx.restore();
    } else if (ninja) {
      const rush = e.stage === "rush";
      shape(ctx, "#a575d3", -6, -5, -13, -7, rush ? -31 : -23, -2, -13, 0, -6, -2);
      shape(ctx, "#ddc1fb", 7, 7, 11, 4, rush ? 29 : 22, rush ? 1 : -8, 19, 3, 11, 9);
    } else if (e.type === "archer") {
      ctx.strokeStyle = "#e3a870";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(12, 0, 10, -1.17, 1.17);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, -9);
      ctx.lineTo(16, 9);
      ctx.stroke();
    } else if (e.type === "mage") {
      ctx.fillStyle = "#a385a6";
      ctx.fillRect(12, -13, 2, 23);
      oval(ctx, 13, -14, 4, 4, "#dea1fc");
    } else if (e.type === "oni_bomb") {
      oval(ctx, 10, 4, 7, 7, "#201722");
      oval(ctx, 13, -4, 2, 2, "#ffba6a");
    } else {
      const swing = e.stage === "lunge" || e.stage === "rush";
      shape(ctx, "#e1aea0", 8, 7, 12, 3, swing ? 28 : 20, swing ? 0 : -10, 20, 2, 11, 9);
    }
    oval(ctx, 0, -9, boss ? 13 : 10, boss ? 10 : 8, mask);
    if (miniboss) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = "#ad86f4";
        ctx.beginPath();
        ctx.moveTo(5, -13);
        ctx.quadraticCurveTo(11, -19, 15, -28);
        ctx.quadraticCurveTo(21, -13, 9, -11);
        ctx.fill();
        shape(ctx, "#eee2ff", 12, -22, 15, -20, 13, -18, 16, -15, 11, -17, 13, -20);
        ctx.restore();
      }
      shape(ctx, "#312459", -9, -7, 10, -7, 7, -2, 0, 1, -7, -2);
    } else if (ninja) {
      shape(ctx, "#2b1d40", -10, -15, -4, -19, 6, -17, 10, -12, 6, -12, -9, -10);
      shape(ctx, "#2b1d40", -9, -7, 8, -8, 8, -4, 2, 0, -6, -2);
    } else if (e.type === "archer") {
      shape(ctx, "#f3cf9d", -10, -13, -4, -18, 7, -16, 12, -10, 8, -2, -4, -4);
    } else {
      const horn = e.elite ? "#ffd15a" : "#e4bd91";
      const tip = boss ? -27 : e.elite ? -25 : -21;
      if (e.elite) {
        oval(ctx, 0, -19, 19, 9, "#ffbb3647");
        oval(ctx, 0, -23, 16, 4, "#ffd35750");
      }
      shape(ctx, horn, -10, -12, -12, tip, -4, -17, -5, -12);
      shape(ctx, horn, 5, -14, 12, tip, 11, -11);
    }
    shape(ctx, "#331b2b", -7, -12, -1, -10, -1, -8, -6, -8);
    shape(ctx, "#331b2b", 2, -10, 8, -12, 7, -8, 2, -8);
    const eyes = ninja || miniboss ? "#ede0ff" : "#ffe5a2";
    oval(ctx, -3, -9, 1.1, 1.1, eyes);
    oval(ctx, 5, -9, 1.1, 1.1, eyes);
    shape(ctx, "#462131", -4, -5, 6, -5, 3, -2, -2, -2);
    if (boss) {
      shape(ctx, "#c08753", -13, -15, -5, -20, 0, -24, 5, -20, 13, -15, 4, -16, 0, -19, -5, -16);
      ctx.fillStyle = "#dd9a5b";
      ctx.fillRect(-10, 3, 20, 2);
    }
    ctx.restore();
    if (miniboss) {
      for (let index = 0; index < 3; index++) {
        ctx.save();
        ctx.rotate(time * 2 + index * TAU / 3);
        ctx.translate(24 + Math.sin(time * 17 + index) * 5, -4);
        ctx.rotate(1);
        electricArc(ctx, 13, "#a96aff", time * 24 + index);
        ctx.restore();
      }
    }
    if (heavy && !shieldBehind) ironShield(ctx, e);
    ctx.restore();
    for (let i = 0; i < e.marks; i++) oval(ctx, e.x + (i - 1) * 5, e.y - e.r - 13, 1.8, 1.8, "#ffc589");
  }

  function drawPosture(ctx, e, time) {
    const danger = clashWindow(e);
    if (!e.maxPosture && !danger) return;
    ctx.save();
    ctx.translate(e.x, e.y);
    const top = -e.r - (e.markedTarget ? 54 : 35);
    if (e.maxPosture && !K.bossPosture[e.type]) {
      const width = 2 * e.r + 12;
      ctx.fillStyle = "#21141c";
      ctx.fillRect(-width / 2 - 1, top - 1, width + 2, 12);
      ctx.fillStyle = "#742c49";
      ctx.fillRect(-width / 2, top, width, 4);
      ctx.fillStyle = "#f06b77";
      ctx.fillRect(-width / 2, top, width * e.hp / e.maxHp, 4);
      ctx.fillStyle = "#66372b";
      ctx.fillRect(-width / 2, top + 6, width, 3);
      const gold = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
      gold.addColorStop(0, "#b34d3b");
      gold.addColorStop(1, "#ffe295");
      ctx.fillStyle = e.broken ? "#ff4c54" : gold;
      ctx.fillRect(-width / 2, top + 6, width * e.posture / e.maxPosture, 3);
    }
    if (danger || e.broken) {
      const pulse = .75 + .25 * Math.sin(time * 13);
      ctx.strokeStyle = e.broken ? "#ffae68" : "#ff3d55";
      ctx.lineWidth = 3;
      ctx.globalAlpha = pulse;
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + (e.broken ? time * .75 : 0);
        ctx.beginPath();
        ctx.ellipse(0, 4, e.r + 11, (e.r + 11) * .62, 0, a, a + 1.2);
        ctx.stroke();
      }
      const x = e.r + 14, y = -e.r - 15;
      const size = 13 + 2 * pulse;
      shape(ctx, e.broken ? "#e12f45" : "#83182c", x, y - size, x + size, y, x, y + size, x - size, y);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = e.broken ? "#ffcc83" : "#ff6373";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#fff2d8";
      ctx.font = "bold 17px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.broken ? "斩" : "危", x, y + 1);
    }
    ctx.restore();
  }

  function warningRing(ctx, x, y, radius, progress, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = .18;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = .76;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, radius * progress), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function warnings(ctx, g) {
    for (const spawn of g.spawns) {
      if (spawn.delay > 0) continue;
      ctx.save();
      ctx.translate(spawn.x, spawn.y);
      ctx.globalAlpha = .58 + .3 * Math.sin(g.time * 27);
      const scale = spawn.type === "boss" ? 1.8 : spawn.type === g.stage.boss ? 1.45 : 1;
      ctx.scale(scale, scale);
      const color = spawn.type === g.stage.boss ? K.enemies[spawn.type].color : "#f74c52";
      shape(ctx, color, -15, -11, -10, -13, 15, 11, 11, 14);
      shape(ctx, color, 15, -14, 14, -9, -14, 14, -10, 6);
      ctx.restore();
    }
    for (const zone of g.zones) warningRing(ctx, zone.x, zone.y, zone.radius, 1 - zone.timer / zone.total,
      zone.type === "split" ? K.eliteAffixes.split.color :
        zone.type === "frost_strike" ? frostColor : zone.type === "drum_strike" || zone.type === "lightning_strike" ?
          "#cb86ff" : zone.hostile ? "#fb4e55" : "#ba72ef");
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      if (e.stage === "special_wind") {
        const progress = 1 - e.wind / e.windTotal;
        if (e.type === "musketeer") {
          const dx = Math.cos(e.aim) * musketRange;
          const dy = Math.sin(e.aim) * musketRange;
          const hit = A.trace(e.x, e.y, e.x + dx, e.y + dy, 2.8);
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.aim);
          const pulse = e.wind <= .22 && Math.sin(g.time * 98) > 0;
          ctx.strokeStyle = pulse ? "#fff0cb" : "#ff4a46";
          ctx.lineWidth = pulse ? 2.8 : 1.2 + progress;
          ctx.beginPath();
          for (const y of [-4, 4]) {
            ctx.moveTo(0, y);
            ctx.lineTo(musketRange * hit, y);
          }
          ctx.stroke();
          ctx.restore();
        } else {
          const color = e.type === "paper_doll" ? "#ffd0e7" : e.type === "thunder_drum" ? "#bf83fb" : frostColor;
          warningRing(ctx, e.x, e.y, e.type === "thunder_drum" ? 49 : 29, progress, color);
        }
      } else if (e.stage === "eclipse_ring") {
        warningRing(ctx, e.x, e.y, 69, 1 - e.wind / e.windTotal, "#ff587e");
      } else if (e.stage === "eclipse_snipe") {
        for (const shadow of e.shadows) {
          const length = 1050;
          const dx = Math.cos(shadow.aim) * length;
          const dy = Math.sin(shadow.aim) * length;
          const hit = A.trace(shadow.x, shadow.y, shadow.x + dx, shadow.y + dy, 3);
          ctx.save();
          ctx.translate(shadow.x, shadow.y);
          ctx.rotate(shadow.aim);
          oval(ctx, 0, 0, 18, 25, "#78203e9c");
          crescent(ctx, 19, "#ff7292", .3);
          ctx.fillStyle = e.wind < .16 ? "#fff0c7" : "#ff466c";
          ctx.fillRect(0, -1, length * hit, e.wind < .16 ? 3 : 1.6);
          ctx.restore();
        }
      } else if (e.stage === "eclipse_wind" || e.stage === "saint_wind" || e.stage === "saint_wave") {
        const eclipse = e.stage === "eclipse_wind";
        const rush = eclipse || e.stage === "saint_wind";
        const reach = eclipse ? eclipseReach : rush ? saintReach : 580;
        const dx = Math.cos(e.aim) * reach;
        const dy = Math.sin(e.aim) * reach;
        const hit = rush ? A.rushLimit(e, dx, dy) : A.trace(e.x, e.y, e.x + dx, e.y + dy);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aim);
        const width = rush ? 25 : 56;
        ctx.fillStyle = eclipse ? "#ff3d6866" : rush ? "#b7e6ff56" : "#80c6fa44";
        ctx.fillRect(0, -width, hit * reach, width * 2);
        ctx.fillStyle = e.wind < .16 ? "#fff6dd" : eclipse ? "#ff96a3" : "#a6d8ef";
        ctx.fillRect(0, -1.3, hit * reach, e.wind < .16 ? 3.5 : 2);
        ctx.restore();
      } else if (e.stage === "saint_rain") {
        warningRing(ctx, e.x, e.y, 68, 1 - e.wind / e.windTotal, frostColor);
      } else if (e.stage === "sakura_fan") warningRing(ctx, e.x, e.y, 52, 1 - e.wind / e.windTotal, "#ff9fbd");
      else if (e.stage === "sakura_blink") {
        const { x, y } = e.destination;
        const progress = 1 - e.wind / e.windTotal;
        warningRing(ctx, x, y, 41, progress, "#ff9fbd");
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 + progress * 2;
          oval(ctx, x + Math.cos(a) * 19, y + Math.sin(a) * 19, 10, 4, "#f597b4b5", a);
        }
      } else if (e.stage === "fuse") warningRing(ctx, e.x, e.y, 85, 1 - e.wind / e.windTotal, "#f64545");
      else if (e.stage === "wind") warningRing(ctx, e.x, e.y, 34, 1 - e.wind / e.windTotal, "#ee555a");
      else if (e.stage === "lightning_ring") warningRing(ctx, e.x, e.y, 65, 1 - e.wind / e.windTotal, "#ba79ff");
      else if (e.stage === "ninja_wind" || e.stage === "lightning_wind" || e.stage === "lightning_charge") {
        const lightning = e.stage !== "ninja_wind";
        const reach = lightning ? lightningReach : ninjaReach;
        const dx = Math.cos(e.aim) * reach;
        const dy = Math.sin(e.aim) * reach;
        const hit = A.rushLimit(e, dx, dy);
        if (lightning) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.aim);
          ctx.fillStyle = e.stage === "lightning_charge" ? "#a152ff24" : "#a152ff50";
          ctx.fillRect(0, -e.r, reach * hit, e.r * 2);
          electricArc(ctx, reach * hit, "#a152ff", g.time * 18);
          ctx.restore();
          continue;
        }
        ctx.strokeStyle = e.wind < .2 ? "#f1c2ff" : "#b06aff";
        ctx.lineWidth = 2 + 3 * (1 - e.wind / e.windTotal);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + dx * hit, e.y + dy * hit);
        ctx.stroke();
      } else if (e.stage === "aim" && e.type === "archer") {
        const p = g.player;
        const hit = A.trace(e.x, e.y, p.x, p.y);
        ctx.strokeStyle = e.wind < .25 ? "#ff7778" : "#e347579e";
        ctx.lineWidth = 1 + (1 - e.wind / e.windTotal) * 1.2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + (p.x - e.x) * hit, e.y + (p.y - e.y) * hit);
        ctx.stroke();
      } else if (e.stage === "aim") {
        warningRing(ctx, e.x, e.y, 27, 1 - e.wind / e.windTotal, "#bf65df");
      } else if (e.type === "boss" && e.stage === "casting") {
        warningRing(ctx, e.x, e.y, 48, 1 - e.wind / e.windTotal, "#fe5d51");
        if (e.combo === 2) {
          const dx = Math.cos(e.aim) * 228;
          const dy = Math.sin(e.aim) * 228;
          const hit = A.rushLimit(e, dx, dy);
          ctx.strokeStyle = "#fa424759";
          ctx.lineWidth = 36;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + dx * hit, e.y + dy * hit);
          ctx.stroke();
        }
      }
    }
  }

  function drawShots(ctx, shots) {
    for (const s of shots) {
      if (!s.live) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.atan2(s.vy, s.vx));
      if (s.type === "curse_orb") {
        shape(ctx, "#9950b6aa", -23, 0, -5, -5, 5, 0, -5, 5);
        oval(ctx, 0, 0, 8, 6, "#ba64e5");
        oval(ctx, 2, 0, 4, 2, "#f4c8ff");
      } else if (s.type === "slash") {
        crescent(ctx, 25, "#172a37", .48);
        crescent(ctx, 24, "#58a6ad", .36);
        ctx.translate(1.7, 0);
        crescent(ctx, 23, s.color, .22);
      } else if (s.type === "kunai") {
        shape(ctx, "#66c4cc88", -27, 0, 4, -2.4, 11, 0, 4, 2.4);
        kunai(ctx, s.color);
      } else if (s.type === "fan") {
        shape(ctx, "#ae334b", -21, 0, 3, -2.2, 12, 0, 3, 2.2);
        shape(ctx, s.color, -9, .25, 4, -1.1, 12, 0, 4, 1.1);
      } else if (s.type === "bow") {
        shape(ctx, "#e99e4165", -61, 0, -8, -5, 15, 0, -8, 5);
        shape(ctx, s.color, -30, -1, 7, -1, 7, -4, 17, 0, 7, 4, 7, 1, -30, 1);
        shape(ctx, "#efad56", -31, -5, -22, -4, -17, 0, -22, 4, -31, 5, -27, 0);
        shape(ctx, "#fff3ca", 7, -1, 17, 0, 7, 1);
      } else if (s.type === "chain") {
        ctx.translate(-32, 0);
        electricArc(ctx, 31, "#a269ffa8", s.life * 36);
        ctx.translate(32, 0);
        ctx.rotate(s.life * 28);
        crescent(ctx, 12, "#9154e9", .58);
        crescent(ctx, 11, s.color, .35);
        oval(ctx, 0, 0, 2.7, 2.7, "#e9dcff");
      } else if (s.type === "parry") {
        shape(ctx, "#b8473b", -58, 0, -7, -6, 13, 0, -7, 6);
        shape(ctx, s.color, -40, 0, -4, -3.1, 12, 0, -4, 3.1);
        oval(ctx, 3, 0, 6.7, 3.8, "#fff6c9");
      } else if (s.type === "petal" || s.type === "sakura_blade") {
        shape(ctx, "#a64967", -24, 0, -2, -3.4, 10, 0, -2, 3.4);
        shape(ctx, s.color, -11, 0, 0, -2.2, 10, 0, 0, 2.2);
        oval(ctx, 3, 0, 3.3, .7, "#fff2df");
      } else if (s.type === "sakura") {
        shape(ctx, "#c64e7f77", -19, 0, -2, -4, 7, 0, -2, 4);
        oval(ctx, 0, 0, 8, 4.7, s.color);
        oval(ctx, 2, 0, 4, 1.7, "#ffe5ee");
      } else if (s.type === "bullet") {
        shape(ctx, "#b72d4688", -65, 0, 1, -6, 11, 0, 1, 6);
        shape(ctx, s.color, -40, 0, 2, -3, 12, 0, 2, 3);
        oval(ctx, 5, 0, 5, 2, "#fff3c5");
      } else if (s.type === "frost_blade") {
        crescent(ctx, 16, "#579acb", .38);
        crescent(ctx, 14, s.color, .22);
      } else if (s.type === "ice_crystal") {
        ctx.rotate(s.life * 5);
        shape(ctx, "#72b2df", -11, 0, 0, -7, 11, 0, 0, 7);
        shape(ctx, "#ecfbff", -7, 0, 0, -4, 8, 0, 0, 2);
      } else if (s.type === "frost_orb" || s.type === "frost_snowball") {
        shape(ctx, "#6ebaea99", -23, 0, -4, -6, 9, 0, -4, 6);
        oval(ctx, 0, 0, s.r + 1, s.r, "#79c9ed");
        oval(ctx, 2, 0, s.r * .63, s.r * .7, "#eafaff");
      } else if (s.type === "moon") {
        crescent(ctx, 13, s.color);
      } else if (s.type === "orb" || s.type === "eclipse_orb") {
        oval(ctx, 0, 0, 8, 6, s.spin ? "#8651ee" : "#b6264e");
        oval(ctx, 1, 0, 4.8, 3.6, s.spin ? "#ead4ff" : "#ff8971");
      } else {
        shape(ctx, s.color, -22, -1, -2, -2, s.r + 4, 0, -2, 2);
        oval(ctx, 1, 0, s.r * .72, s.r * .49, s.hostile ? "#ffc0a8" : "#fff6d6");
      }
      ctx.restore();
    }
  }

  function drawLock(ctx, target, time) {
    const radius = target.r + 13;
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(time * .8);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(radius - 6, -6);
      ctx.lineTo(radius, 0);
      ctx.lineTo(radius - 6, 6);
      ctx.strokeStyle = "#782e37";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = "#efbe81";
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.restore();
  }

  function electricArc(ctx, length, color, flicker) {
    const segments = Math.max(3, Math.ceil(length / 18));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let index = 1; index < segments; index++) {
      ctx.lineTo(length * index / segments, Math.sin(index * 13 + flicker) * Math.min(8, length * .24));
    }
    ctx.lineTo(length, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#f0ddff";
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }

  function bladeTrace(ctx, start, end, width, core, edge = "#ab413f") {
    const length = end - start;
    shape(ctx, edge, start, 0, start + length * .22, -width, end, 0, end - length * .21, width);
    shape(ctx, core, start, 0, start + length * .29, -width * .29, end, 0, end - length * .19, width * .36);
  }

  function bladeStar(ctx, size, core) {
    shape(ctx, "#e6a765", -size * .22, 0, 0, -size * .31, size * .22, 0, 0, size * .31);
    shape(ctx, core, -size * .13, 0, 0, -size * .18, size * .13, 0, 0, size * .18);
    shape(ctx, "#dc925b", -size * .71, 0, -1.75, -1.5, 0, -size, 1.75, -1.5,
      size * .71, 0, 1.75, 1.5, 0, size, -1.75, 1.5);
    shape(ctx, core, -size * .59, 0, -.8, -.7, 0, -size * .84, .8, -.7,
      size * .59, 0, .8, .7, 0, size * .84, -.8, .7);
  }

  function dashGhost(ctx, fx, t) {
    const hot = fx.ultimateDash;
    ctx.globalAlpha = (1 - t) ** 1.55 * (hot ? .49 : .61);
    if (fx.hero !== "ronin_hero") {
      const heavy = fx.hero === "oni_samurai";
      const edge = hot ? "#ff934d" : fx.color;
      if (heavy) slideScarf(ctx, fx.direction, Math.sin(t * 5) * 4, "#b03236");
      slidePose(ctx, fx.direction, 1);
      slideLegs(ctx, fx.direction, 1, "#281932", heavy ? "#8c292a" : "#633381", edge);
      heroArmor(ctx, fx.hero, edge, true);
      heroHead(ctx, fx.hero, edge, Math.sin(t * 5) * 5);
      return;
    }
    slideScarf(ctx, fx.direction, Math.sin(fx.x * .08 + fx.y * .06 + t * 3) * 4, hot ? "#ac3831" : "#465887");
    slidePose(ctx, fx.direction, 1);
    const ink = hot ? "#821f2b" : "#202440";
    const edge = hot ? "#ff934d" : "#5d779e";
    slideLegs(ctx, fx.direction, 1, ink, hot ? "#b2392d" : "#344269", edge);
    shape(ctx, ink, -8, -10, 8, -10, 15, 7, 7, 12, -11, 9, -15, 0);
    shape(ctx, edge, -12, -3, -4, -8, 7, -6, 10, 3, -7, 5);
    oval(ctx, 1, -10, 10, 7, ink);
    shape(ctx, edge, -19, -13, -5, -27, 1, -29, 17, -16, 19, -12, -7, -10);
    shape(ctx, ink, -16, -13, 0, -27, 15, -15, 17, -13, -7, -11);
    shape(ctx, hot ? "#ffcf75" : "#8fb8d3", -16, -12, 17, -14, 12, -11, -5, -10);
  }

  function dashDust(ctx, fx, t, braking) {
    const fade = 1 - t;
    const reach = fx.radius * (.24 + .76 * t);
    ctx.translate(0, 9);
    ctx.rotate(fx.direction);
    if (braking) ctx.translate(7, 0);
    ctx.scale(1, .58);
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * (4.2 + t * 6);
      const x = -reach * (.42 + i % 3 * .21);
      const width = (9 + i % 2 * 7) * (.6 + t * .74);
      ctx.globalAlpha = fade * (braking ? .43 : .64);
      shape(ctx, i % 2 ? "#a4a8af" : "#dad8d1", 2, spread * .25,
        x + width * .2, spread - width * .32, x - width, spread + 1,
        x - width * .44, spread + width * .29, x + width * .5, spread + width * .24);
    }
    ctx.globalAlpha = fade ** 2;
    for (let i = 0; i < (braking ? 6 : 4); i++) {
      const a = (i - (braking ? 2.5 : 1.5)) * (braking ? .43 : .32);
      ctx.save();
      ctx.rotate(a);
      const x = -reach * (.68 + i % 3 * .19);
      shape(ctx, i % 2 ? "#ffd59c" : fx.color, x - 16 * fade, 0, x + 2, -1.5,
        x + 11 * fade, 0, x + 1, 1.5);
      ctx.restore();
    }
    bladeStar(ctx, (braking ? 10 : 17) * fade, fx.color);
  }

  function dashWind(ctx, fx, t) {
    const shift = fx.radius * t * .42;
    const wind = ctx.createLinearGradient(-fx.radius - shift, 0, 8 - shift, 0);
    wind.addColorStop(0, "#10121b00");
    const edge = fx.color === dashGold ? "#d64e43b5" : fx.color === dashIce ? "#7ed4f5a3" : `${fx.color}a3`;
    wind.addColorStop(.64, edge);
    wind.addColorStop(1, fx.color);
    for (let i = -1; i <= 1; i++) {
      const y = i * (9 + t * 7) + 4;
      const x = -shift - Math.abs(i) * 9;
      shape(ctx, wind, x - fx.radius, y + i * 4, x - 6, y - 1.25, x + 8, y, x - 10, y + .9);
    }
  }

  function thrustArc(ctx, r, t, color) {
    const nose = r * (.66 + .16 * t);
    ctx.translate(0, 5);
    ctx.scale(1, .62);
    const edge = ctx.createLinearGradient(-r * .68, 0, nose, 0);
    edge.addColorStop(0, "#21162400");
    edge.addColorStop(.58, color === dashGold ? "#eb5445ac" : "#78c5d3a6");
    edge.addColorStop(1, color);
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.moveTo(-r * .68, -r * .37);
    ctx.quadraticCurveTo(nose * .88, -r * .3, nose, 0);
    ctx.quadraticCurveTo(nose * .79, r * .31, -r * .49, r * .4);
    ctx.quadraticCurveTo(nose * .61, r * .24, nose * .85, 0);
    ctx.quadraticCurveTo(nose * .64, -r * .23, -r * .68, -r * .37);
    ctx.fill();
    shape(ctx, "#fff9e5", nose * .56, -r * .134, nose * .86, -r * .074, nose, 0,
      nose * .89, r * .07, nose * .85, 0);
  }

  function inkSlash(ctx, length, t, core) {
    if (!length) return;
    const end = length * (1 - .83 * (1 - Math.min(1, t / .15)) ** 3);
    const close = Math.max(0, (t - .48) / .52);
    const start = length * .16 * close;
    const span = end - start;
    const w = Math.min(22, 6 + .115 * length) * (1 - close) ** 1.6;
    const fire = ctx.createLinearGradient(0, -w, 0, w);
    fire.addColorStop(0, "#a92338a6");
    fire.addColorStop(.29, "#f54b3b");
    fire.addColorStop(.51, "#ffdc90");
    fire.addColorStop(.74, "#ff854a");
    fire.addColorStop(1, "#89233124");
    ctx.translate(start, 0);
    shape(ctx, "#100b17", -span * .11, 3 * w / 10, span * .09, -w * .63, span * .29, -w * .51,
      span * .43, -w * 1.06, span * .73, -w * .74, span * .91, -w * .36, span, 0,
      span * .82, w * .59, span * .69, w * .42, span * .48, w * 1.08, span * .26, w * .77, span * .05, w * .42);
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(span * .24, -w * .45, span * .64, -w * 1.37, span, 0);
    ctx.bezierCurveTo(span * .63, w * .32, span * .21, w * 1.16, 0, 0);
    ctx.fill();
    shape(ctx, "#ffdc97", 0, 0, span * .24, -w * .19, span * .7, -w * .12, span, 0,
      span * .67, w * .27, span * .23, w * .16);
    shape(ctx, core, span * .025, 0, span * .42, -w * .095, span, 0, span * .54, w * .12);
    for (let i = 1; i <= 10; i++) {
      const x = span * i / 11;
      const side = i % 2 ? -1 : 1;
      const y = side * (w * (.47 + i % 3 * .22) + close * (7 + i % 4 * 6));
      shape(ctx, "#cabbacba", x - span * .105, y + w * .17, x - span * .026, y, x + span * .043, y - w * .11,
        x - span * .029, y + w * .095);
      const drift = side * (6 + w * .56 + t * (13 + i % 4 * 8));
      if (i % 2) {
        shape(ctx, i % 4 === 1 ? "#ffe1a0" : "#ff7655", x - 9, drift + side * 4, x - 1, drift, x - 3, drift - side * 2,
          x + 8, drift - side * 7, x + 1, drift - side * 1.2, x + 3, drift + side * .3);
      } else oval(ctx, x - t * 14, drift, 3.3, 1.25, "#ea5973", t * 4 + i);
    }
  }

  function shockRing(ctx, radius, t, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1 + (1 - t) * 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
  }

  function moonRibbon(ctx, radius, width, start, end, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, end);
    for (let i = 31; i >= 0; i--) {
      const fraction = i / 32;
      const a = start + (end - start) * fraction;
      const inner = radius - width * Math.sin(fraction * Math.PI) ** .72;
      ctx.lineTo(Math.cos(a) * inner, Math.sin(a) * inner);
    }
    ctx.closePath();
    ctx.fill();
  }

  function iaiCross(ctx, fx, t) {
    const r = fx.radius;
    const fade = 1 - t;
    const sweep = Math.min(1, t * 8);
    const start = -2.78;
    const end = start + (.31 + .69 * (1 - (1 - sweep) ** 3)) * 5.88;
    const width = 29 * fade ** 1.45;
    ctx.rotate(fx.direction + .28);
    const ink = ctx.createLinearGradient(-r, r * .63, r, -r * .7);
    ink.addColorStop(0, "#190e193a");
    ink.addColorStop(.37, "#0d0916ef");
    ink.addColorStop(.72, "#261421ef");
    ink.addColorStop(1, "#140b1570");
    moonRibbon(ctx, r + 4, width * 1.4, start, end, ink);
    const fire = ctx.createLinearGradient(-r, -r * .16, r, r * .24);
    fire.addColorStop(0, "#99163700");
    fire.addColorStop(.36, "#dc303a93");
    fire.addColorStop(.73, "#ff6a49dc");
    fire.addColorStop(.94, "#ffd483dc");
    fire.addColorStop(1, "#ffc77815");
    moonRibbon(ctx, r, width, start + .03, end, fire);
    ctx.strokeStyle = "#fff4d9";
    ctx.lineWidth = 1.15 + fade * 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, start + .12, end - .01);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = start + (end - start) * (i + .6) / 10;
      ctx.save();
      ctx.rotate(a);
      shape(ctx, i % 3 ? "#c9a49b95" : "#fff0cabb", r - width * .7, -12, r - 3, -8, r - 1, 6, r - 5, 0);
      shape(ctx, "#1b101ac7", r + 4, -15, r + 9, -7, r + 5, 9, r + 4, 1);
      ctx.restore();
    }
    const wave = r * (.15 + .96 * (1 - fade ** 2.8));
    ctx.globalAlpha = fade ** 1.5 * .77;
    shockRing(ctx, wave, t, "#ffe3ac");
    ctx.globalAlpha *= .47;
    shockRing(ctx, wave * .9, t, "#ff6954");
    ctx.globalAlpha = fade * .82;
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 12);
      const tip = wave * (.88 + i % 3 * .06);
      shape(ctx, i % 3 ? "#facb9da6" : "#fff3d8", tip - (22 + i % 4 * 7) * fade, 0,
        tip - 7, -1.5, tip + 5, 0, tip - 7, 1.5);
      ctx.restore();
    }
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16 + Math.sin(i * 11) * .13;
      const d = r * (.18 + (1 - fade ** 2) * (.66 + i % 5 * .09));
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(a);
      if (i % 2) shape(ctx, "#ffcc77", -11 * fade, 0, 0, -1.45, 4, 0, 0, 1.45);
      else oval(ctx, 0, 0, 4.8 * (1 - t * .4), 1.9, "#e65670", i * .53 + t * 6);
      ctx.restore();
    }
    ctx.globalAlpha = fade ** 1.65;
    const reach = .48 + .52 * Math.min(1, t * 9);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI / 4 - .37);
      ctx.translate(0, (i - 1.5) * 13);
      const span = r * (1 - i * .11) * reach;
      bladeTrace(ctx, -span * .91, span, (2.6 - i * .25) * fade, fx.color);
      ctx.restore();
    }
    bladeStar(ctx, 39 * (1 - t * .6), fx.color);
  }

  function iaiHit(ctx, fx, t) {
    const r = fx.radius;
    const width = 4.8 * (1 - t) ** 1.4;
    const span = r * (.8 + t * .35);
    ctx.rotate(fx.direction - .61);
    bladeTrace(ctx, -span, span * 1.13, width, fx.color);
    ctx.rotate(1.48);
    bladeTrace(ctx, -span * .81, span, width * .8, "#ffe197");
    bladeStar(ctx, r * .65 * (1 - t * .61), fx.color);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      const x = r * (.43 + t * (1.08 + i % 3 * .22));
      shape(ctx, i % 2 ? "#fdc16e" : "#ed6248", x - 11 * (1 - t), 0, x, -1.5, x + 4, 0, x, 1.5);
    }
  }

  function dimensionFx(ctx, fx, t) {
    const r = fx.radius;
    const shattered = fx.type === "dimension_shatter";
    ctx.rotate(fx.direction);
    for (const [tilt, offset] of dimensionCuts) {
      const half = r * Math.sqrt(1 - offset ** 2);
      ctx.save();
      ctx.rotate(tilt);
      ctx.translate(0, r * offset * (shattered ? 1 + .7 * t : 1));
      if (shattered) {
        for (let i = -2; i <= 2; i++) {
          const x = i * half * (.35 + .25 * t);
          ctx.save();
          ctx.translate(x, i * 12 * t);
          ctx.rotate(i * t * .35);
          shape(ctx, i % 2 ? "#c880ff" : "#fff0fe", -half * .14, -2, half * .15, 0, -half * .08, 3.5);
          ctx.restore();
        }
      } else {
        bladeTrace(ctx, -half, half, 6, "#c250ff");
        bladeTrace(ctx, -half, half, 2, "#fff2ff");
      }
      ctx.restore();
    }
    if (!shattered) {
      for (let i = 0; i < 3; i++) {
        const direction = i * TAU / 3 + .27;
        const travel = r * (.99 * t - .49);
        ctx.save();
        ctx.translate(Math.cos(direction) * travel, Math.sin(direction) * travel);
        ctx.rotate(direction);
        bladeTrace(ctx, -r * .37, 25, 9, i === 1 ? "#f35b9c" : "#9954ff");
        ctx.rotate(-direction);
        dashGhost(ctx, { direction, hero: "kunoichi", color: i === 1 ? "#ff6ba9" : "#da91ff" }, t * .68);
        ctx.restore();
      }
      return;
    }
    shockRing(ctx, r * (.24 + .78 * t), t, "#da82ff");
    for (let i = 0; i < 32; i++) {
      const direction = i * 2.39996;
      const burst = r * (.18 + .62 * t) * (.5 + (i % 9) / 16);
      ctx.save();
      ctx.rotate(direction);
      ctx.translate(burst, 0);
      if (i % 4 === 0) electricArc(ctx, 21 + 38 * t, "#c16cff", t * 20 + i);
      else oval(ctx, 0, 0, 5.5, 2.4, i % 2 ? "#ff82bd" : "#ffd0ed", i + t * 9);
      ctx.restore();
    }
  }

  function magmaFissure(ctx, fx, t) {
    ctx.rotate(fx.direction);
    const r = fx.radius;
    ctx.globalAlpha = Math.min(1, fx.life * 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 1; i < 9; i++) {
      const y = i === 8 ? 0 : Math.sin(i * 14 + fx.direction) * (5 + i * .55);
      ctx.lineTo(r * i / 8, y);
    }
    ctx.lineJoin = "bevel";
    ctx.strokeStyle = "#240b13";
    ctx.lineWidth = 25;
    ctx.stroke();
    ctx.strokeStyle = "#a22524";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 5 + 2 * Math.sin(t * 32);
    ctx.stroke();
    ctx.strokeStyle = "#ffe18a";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (let i = 1; i < 8; i++) {
      const lift = (t * 9 + i * .37) % 1;
      oval(ctx, r * i / 8, -28 * lift, 3, 3.5 * (1 - lift), "#ff8c47");
    }
  }

  function magmaImpact(ctx, fx, t) {
    const r = fx.radius * (1 - (1 - t) ** 3);
    shockRing(ctx, r, t, "#ff682f");
    shockRing(ctx, r * .88, t, "#ffd47d");
    bladeStar(ctx, 46 * (1 - t), "#fff3c0");
    ctx.save();
    ctx.rotate(fx.direction);
    bladeTrace(ctx, -35, r * .8, 28 * (1 - t), "#ff9e4b");
    if (t < .42) {
      ctx.rotate(.65 - t * 3);
      shape(ctx, "#71212a", -15, 6, 10, -11, 112, -5, 130, 0, 106, 9, 9, 8);
      shape(ctx, "#ffbc62", 9, 0, 112, -4, 130, 0, 106, 6, 9, 4);
      shape(ctx, "#fff0be", 12, 1, 111, -2, 125, 0, 103, 2);
    }
    ctx.restore();
    for (let i = 0; i < 30; i++) {
      const direction = i * 2.39996;
      const distance = fx.radius * (.08 + t) * (.4 + (i % 6) * .12);
      ctx.save();
      ctx.translate(Math.cos(direction) * distance, Math.sin(direction) * distance - Math.sin(t * Math.PI) * (12 + i % 9 * 6));
      ctx.rotate(direction + t * 6);
      if (i % 3 === 0) shape(ctx, "#61292a", -6, 3, -2, -5, 6, -1, 4, 5);
      else shape(ctx, i % 2 ? "#ff7138" : "#ffe89a", -9, 0, 2, -2.5, 6, 0, 1, 2);
      ctx.restore();
    }
  }

  function talismanPaper(ctx) {
    ctx.shadowColor = "#ff7059";
    ctx.shadowBlur = 9;
    shape(ctx, "#ffd49b", -4, -8, 4, -9, 4, 6, -4, 8);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#a43838";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(2, -4);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 4);
    ctx.moveTo(-2, 0);
    ctx.lineTo(2, 2);
    ctx.stroke();
  }

  function talismanSeal(ctx, radius, turn, color) {
    ctx.save();
    ctx.rotate(turn);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.moveTo(radius * .82, 0);
    ctx.arc(0, 0, radius * .82, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.save();
      ctx.translate(radius * .91, 0);
      ctx.rotate(Math.PI / 2);
      talismanPaper(ctx);
      ctx.restore();
    }
    ctx.restore();
  }

  function effects(ctx, list, ground) {
    for (const fx of list) {
      if (fx.type === "dash_ready") continue;
      const onGround = fx.type === "afterimage" || fx.type === "dash_burst" || fx.type === "dash_brake" ||
        fx.type === "magma_fissure" || fx.type === "yin_yang";
      if (onGround !== ground || fx.life <= 0) continue;
      const t = 1 - fx.life / fx.total;
      const r = fx.radius;
      ctx.save();
      if (fx.bounded || fx.type === "magma_fissure" || bladeEffects.has(fx.type)) A.clipOpen(ctx);
      ctx.translate(fx.x, fx.y);
      ctx.globalAlpha = 1 - t;
      if (fx.type === "weapon_arc") {
        ctx.rotate(fx.direction);
        ctx.scale(1, fx.side);
        const progress = Math.min(1, .26 + t * 2.9);
        const end = fx.halfArc * (2 * progress - 1);
        moonRibbon(ctx, r + 3, 30 * (1 - t), -fx.halfArc, end, "#11141d");
        moonRibbon(ctx, r, 19 * (1 - t), -fx.halfArc, end, fx.color);
        moonRibbon(ctx, r - 2, 4 * (1 - t), -fx.halfArc, end, "#ffffff");
      } else if (fx.type === "charge_wave") {
        ctx.rotate(fx.direction);
        const width = fx.width * (1 - t);
        bladeTrace(ctx, 0, r, width * 1.18, "#46313a", "#1b1520");
        bladeTrace(ctx, 0, r, width, "#fffaf0", fx.color);
        ctx.translate(r * .42, 0);
        bladeStar(ctx, 36 * (1 - t), "#fff9dc");
      } else if (fx.type === "blade_wave" || fx.type === "blind_ultimate") {
        ctx.rotate(fx.direction);
        const absolute = fx.type === "blind_ultimate";
        const end = r * (absolute ? 1 : Math.min(1, .35 + t * 3.4));
        const start = end * t * (absolute ? .12 : .62);
        bladeTrace(ctx, start, end, fx.width * (1 - t) * 1.15, "#181820", "#121218");
        bladeTrace(ctx, start, end, fx.width * (1 - t), "#ffffff", fx.color);
        if (absolute) {
          ctx.translate(end * .37, 0);
          bladeStar(ctx, 29 * (1 - t), "#fff7d9");
        }
      } else if (fx.type === "rend_cross" || fx.type === "clash_cross" || fx.type === "deathblow_cross" || fx.type === "charge_cross") {
        ctx.rotate(Math.PI / 4 + (fx.type === "charge_cross" ? fx.direction : 0));
        for (const side of [-1, 1]) {
          bladeTrace(ctx, -r, r, (fx.type === "deathblow_cross" ? 13 : 6) * (1 - t), "#fff2e1", fx.color);
          ctx.rotate(side * Math.PI / 2);
        }
        bladeStar(ctx, r * .62 * (1 - t), fx.color);
      } else if (fx.type === "yin_yang") {
        oval(ctx, 0, 0, r, r, "#39447265");
        talismanSeal(ctx, r, t * 3, fx.color);
        ctx.rotate(t * 3);
        const mark = r * .36;
        oval(ctx, 0, 0, mark, mark, "#ffe4b7");
        ctx.fillStyle = "#251936";
        ctx.beginPath();
        ctx.arc(0, 0, mark, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        oval(ctx, 0, -mark / 2, mark / 2, mark / 2, "#251936");
        oval(ctx, 0, mark / 2, mark / 2, mark / 2, "#ffe4b7");
        oval(ctx, 0, -mark / 2, mark * .11, mark * .11, "#ffe4b7");
        oval(ctx, 0, mark / 2, mark * .11, mark * .11, "#251936");
      } else if (fx.type === "talisman_strike" || fx.type === "talisman_burst") {
        shockRing(ctx, r * (.32 + .68 * t), t, fx.color);
        talismanSeal(ctx, r * (.53 + .47 * t), t, fx.color);
        if (fx.type === "talisman_strike") {
          ctx.rotate(-Math.PI / 2);
          electricArc(ctx, r * 2.3, fx.color, 1 + t * 2);
        }
        bladeStar(ctx, r * .38 * (1 - t), "#ffdeb6");
      } else if (fx.type === "chain" || fx.type === "violet_trail") {
        ctx.rotate(fx.direction);
        if (fx.type === "violet_trail") ctx.translate(-r, 0);
        electricArc(ctx, r, fx.color, t * 8);
      } else if (fx.type === "afterimage") {
        dashGhost(ctx, fx, t);
      } else if (fx.type === "dash_burst" || fx.type === "dash_brake") {
        dashDust(ctx, fx, t, fx.type === "dash_brake");
      } else if (fx.type === "speed_streak") {
        ctx.rotate(fx.direction);
        dashWind(ctx, fx, t);
      } else if (fx.type === "arc") {
        ctx.rotate(fx.direction);
        thrustArc(ctx, r, t, fx.color);
      } else if (fx.type === "draw_glint") {
        ctx.rotate(fx.direction - .65);
        bladeTrace(ctx, -r * .6, r, 4 * (1 - t), "#fbffff", fx.color);
        ctx.rotate(Math.PI / 2);
        bladeTrace(ctx, -r * .55, r * .55, 3 * (1 - t), "#fbffff", fx.color);
      } else if (fx.type === "dash_ichimonji" && r > 0) {
        ctx.rotate(fx.direction);
        bladeTrace(ctx, 0, r, 8 * (1 - t), "#a7d9e4", "#111f2a");
        bladeTrace(ctx, 0, r * 1.03, 2.6 * (1 - t), "#f3ffff", "#6bb4c6");
        for (const side of [-1, 1]) {
          ctx.strokeStyle = "#a6ccd8";
          ctx.lineWidth = .65;
          ctx.beginPath();
          ctx.moveTo(r * .12, side * 3.4);
          ctx.lineTo(r * .91, side * 1.3);
          ctx.stroke();
        }
      } else if (fx.type === "dash_mirror" && r > 0) {
        ctx.rotate(fx.direction);
        bladeTrace(ctx, 0, r, 8 * (1 - t), "#ffffff", "#aeb8c3");
        bladeTrace(ctx, 0, r, 2.8 * (1 - t), "#ffffff", "#f5f5f5");
      } else if (fx.type === "dash_mark" || fx.type === "dash_sever") {
        const sever = fx.type === "dash_sever";
        ctx.rotate(fx.direction);
        bladeTrace(ctx, -r, r, (sever ? 8 : 2) * (1 - t), fx.color, sever ? "#db5060" : "#3f788b");
        if (sever) bladeStar(ctx, r * .55 * (1 - t), fx.color);
      } else if (fx.type === "dash_cross") {
        ctx.rotate(fx.direction + Math.PI / 4);
        const reach = r * Math.min(1, .48 + t * 5);
        bladeTrace(ctx, -reach, reach, 9 * (1 - t), "#f3d2ff", "#9b4fdf");
        ctx.rotate(Math.PI / 2);
        bladeTrace(ctx, -reach, reach, 8 * (1 - t), "#ffe1ef", "#df397d");
      } else if (fx.type === "dash_heavy") {
        ctx.rotate(fx.direction);
        const reach = r * Math.min(1, .57 + t * 5);
        moonRibbon(ctx, reach, 33 * (1 - t), -heavyHalfArc, heavyHalfArc, "#cf372b");
        moonRibbon(ctx, reach, 8 * (1 - t), -heavyHalfArc, heavyHalfArc, "#ffd481");
      } else if (fx.type === "dash_embers") {
        ctx.rotate(fx.direction);
        for (let i = 0; i < 4; i++) {
          const x = -r * t * (1 + i * .22);
          const y = (i - 1.5) * (3 + t * 7);
          shape(ctx, i % 2 ? "#f25b34" : "#ffcf77", x - 7, y + 2, x, y - 1, x + 2, y, x, y + 1);
        }
      } else if (fx.type === "ninja_arc") {
        ctx.rotate(fx.direction);
        crescent(ctx, r * (1 + t * .16), "#d83050", .44);
        ctx.translate(4, 0);
        crescent(ctx, r * .91, fx.color, .23);
      } else if (fx.type === "iai_line") {
        ctx.rotate(fx.direction);
        ctx.globalAlpha = Math.min(1, (1 - t) / .52);
        inkSlash(ctx, r, t, fx.color);
      } else if (fx.type === "dimension_net" || fx.type === "dimension_shatter") {
        dimensionFx(ctx, fx, t);
      } else if (fx.type === "magma_fissure") {
        magmaFissure(ctx, fx, t);
      } else if (fx.type === "magma_impact") {
        magmaImpact(ctx, fx, t);
      } else if (fx.type === "iai_cross") {
        iaiCross(ctx, fx, t);
      } else if (fx.type === "iai_hit") {
        iaiHit(ctx, fx, t);
      } else if (fx.type === "iai_sheathe") {
        ctx.globalAlpha *= .72;
        shockRing(ctx, r * (1 - .82 * (1 - t) ** 3), t, "#ffca83");
        ctx.globalAlpha *= .56;
        shockRing(ctx, r * (.12 + .6 * t), t, "#ff6849");
        ctx.translate(-Math.sin(fx.direction) * 11, Math.cos(fx.direction) * 11 - 5);
        ctx.rotate(fx.direction + .38);
        ctx.globalAlpha = (1 - t) ** 1.4;
        bladeStar(ctx, 39 * (1 - t * .74), fx.color);
      } else if (fx.type === "cut") {
        ctx.rotate(fx.direction);
        bladeTrace(ctx, -r, r, 1.65 * (1 - t), "#fff4dc");
        for (let i = -1; i <= 1; i++) {
          oval(ctx, i * (5 + t * r * .45), (i === 0 ? 1 : -i) * (5 + t * r * .35), 1.55, .85, fx.color, i * .7);
        }
      } else if (fx.type === "sheathe") {
        ctx.rotate(fx.direction + .38);
        bladeStar(ctx, r * (1 - t * .64), fx.color);
      } else if (fx.type === "text" || fx.type === "iai_text") {
        const title = fx.type === "iai_text";
        ctx.fillStyle = fx.color;
        ctx.strokeStyle = title ? "#9e2931" : "#211322";
        ctx.lineWidth = title ? 4.5 : 3;
        ctx.font = title ? 'bold 20px "KaiTi", "STKaiti", "Noto Serif CJK SC", serif' : "bold 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        const y = -t * (title ? 41 : 29);
        ctx.strokeText(fx.text, 0, y);
        ctx.fillText(fx.text, 0, y);
      } else if (fx.type === "flame_wave") {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3 * (1 - t);
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 + t * .5;
          ctx.beginPath();
          ctx.arc(0, 0, r * (.25 + .75 * t), a, a + .42);
          ctx.stroke();
        }
      } else if (fx.type === "sakura_gale") {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.5;
        const radius = r * (.2 + t * .8);
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12 + t * 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, radius * (i % 2 ? 1 : .84), a, a + .38);
          ctx.stroke();
          oval(ctx, Math.cos(a) * radius, Math.sin(a) * radius, 6, 2.5, fx.color, a + 1);
        }
      } else if (fx.type === "ring") {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2 + (1 - t) * 5;
        ctx.beginPath();
        ctx.arc(0, 0, r * (.18 + .82 * t), 0, TAU);
        ctx.stroke();
        ctx.globalAlpha *= .21;
        ctx.fillStyle = fx.color;
        ctx.fill();
      } else if (fx.type === "bolt") {
        for (const [color, width] of [[fx.color, 11], ["#fff5ee", 3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(30, -240);
          ctx.lineTo(-14, -125);
          ctx.lineTo(17, -95);
          ctx.lineTo(-7, -53);
          ctx.lineTo(8, -34);
          ctx.lineTo(0, 0);
          ctx.stroke();
        }
        oval(ctx, 0, 0, r, r * .26, fx.color);
      } else if (fx.type === "ricochet") {
        ctx.rotate(fx.direction);
        for (let i = -1; i <= 1; i++) {
          oval(ctx, r * t, i * (3 + r * t * .55), 5, 1.4, fx.color, i * .61);
        }
      } else {
        for (let i = 0; i < 8; i++) {
          const dir = i * TAU / 8 + fx.x * .024;
          const distance = r * t * (.65 + (i % 3) * .15);
          oval(ctx, Math.cos(dir) * distance, Math.sin(dir) * distance, 2 + r * .025, 1.5, fx.color, dir);
        }
      }
      ctx.restore();
    }
  }

  function iaiImpact(ctx, time, w, h, hero) {
    const edgeTime = .036;
    const age = iaiFlashTime - time;
    const ink = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .085, w / 2, h / 2, Math.hypot(w, h) * .55);
    const [center, rim, core, flare, mid] = iaiPalettes[hero];
    ink.addColorStop(0, center);
    ink.addColorStop(.45, center);
    ink.addColorStop(1, rim);
    ctx.save();
    if (hero === "blind_master" && age < .11) {
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = .9 * (time / iaiFlashTime) ** .72;
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, w, h);
    if (age < edgeTime) {
      const edge = ctx.createLinearGradient(0, 0, w * .15, h);
      edge.addColorStop(0, core);
      edge.addColorStop(.21, flare);
      edge.addColorStop(.52, mid);
      edge.addColorStop(.85, flare);
      edge.addColorStop(1, core);
      ctx.globalAlpha = 1 - age / edgeTime * .67;
      shape(ctx, edge, 0, 0, w, 0, w * .7, 5, w * .15, 11, 0, h * .19);
      shape(ctx, edge, w, h, 0, h, w * .22, h - 6, w * .86, h - 13, w, h * .75);
      shape(ctx, core, 0, 0, w * .63, 0, w * .1, 4, 0, h * .14);
      shape(ctx, core, w, h, w * .37, h, w * .91, h - 5, w, h * .87);
    }
    ctx.restore();
  }

  function intentFrame(ctx, time, burst, w, h) {
    const shortSide = Math.min(w, h);
    const depth = shortSide * .075;
    const pulse = .23 + .07 * Math.sin(time * 5);
    for (const [x, y, rotation, length] of [[0, 0, 0, w], [w, 0, Math.PI / 2, h],
      [w, h, Math.PI, w], [0, h, -Math.PI / 2, h]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      const glow = ctx.createLinearGradient(0, 0, 0, depth);
      glow.addColorStop(0, "#ffbc6d");
      glow.addColorStop(.38, "#e95045b0");
      glow.addColorStop(1, "#e9504500");
      ctx.globalAlpha = pulse;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, length, depth);
      ctx.restore();
    }

    if (!burst) return;
    const t = burst / .45;
    const inset = 3 + shortSide * .034 * (1 - t);
    const blade = shortSide * (.12 + .09 * t);
    ctx.save();
    ctx.globalAlpha = t ** .8;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ff593f";
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ffe1a0";
    ctx.strokeRect(inset + 5, inset + 5, w - 2 * (inset + 5), h - 2 * (inset + 5));
    for (const x of [0, w]) {
      for (const y of [0, h]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(x ? -1 : 1, y ? -1 : 1);
        shape(ctx, "#f36848", inset, inset, blade, inset, blade * .36, inset + 10, inset, blade * .64);
        shape(ctx, "#ffedb3", inset, inset, blade * .9, inset + 2, blade * .32, inset + 5, inset + 2, blade * .56);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawBossIntro(ctx, intro, w, h) {
    const { title, sub, seal, accent } = K.bossIntros[intro.key];
    const elapsed = intro.total - intro.timer;
    const opening = K.clamp(elapsed / .16, 0, 1);
    const closing = K.clamp(intro.timer / .17, 0, 1);
    const reveal = (1 - (1 - opening) ** 3) * closing;
    const scale = Math.min(w / 720, h / 340);
    const bar = h * .12 * reveal;
    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.fillStyle = "#09070db0";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#050407";
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.rotate(-.045);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-340, -106, 680 * reveal, 212);
    ctx.clip();
    const paper = ctx.createLinearGradient(-312, -80, 312, 80);
    paper.addColorStop(0, "#241b1a");
    paper.addColorStop(.28, "#3f3229");
    paper.addColorStop(.56, "#171419");
    paper.addColorStop(1, "#30201d");
    shape(ctx, paper, -333, -69, -285, -85, 325, -78, 306, 70, 254, 82, -320, 78);
    for (let i = 0; i < 46; i++) {
      const x = -307 + i * 13.4;
      const y = (i * 43 % 139) - 69;
      ctx.fillStyle = i % 3 ? "#c69e6b23" : "#08050970";
      ctx.fillRect(x, y, 9 + i % 19, i % 4 ? 1 : 2);
    }
    ctx.strokeStyle = "#cc9d6480";
    ctx.lineWidth = 1;
    ctx.strokeRect(-303, -68, 598, 137);
    const bladeX = -346 + 698 * Math.min(1, elapsed / .27);
    shape(ctx, accent + "65", -326, 54, bladeX, 31, bladeX - 90, 47, -326, 58);
    shape(ctx, accent, -318, 55, bladeX, 35, bladeX - 52, 43);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    ctx.font = '700 20px "Songti SC", SimSun, serif';
    ctx.fillText(sub, -31, -46, 456);
    ctx.font = '900 75px "Kaiti SC", KaiTi, serif';
    ctx.fillStyle = "#0b070a";
    ctx.fillText(title, -26, 9, 420);
    ctx.fillStyle = "#fff0cc";
    ctx.fillText(title, -31, 4, 420);
    ctx.translate(233, 0);
    ctx.rotate(.09);
    ctx.fillStyle = "#8f302d";
    ctx.fillRect(-40, -40, 80, 80);
    ctx.strokeStyle = "#f6a182";
    ctx.strokeRect(-36, -36, 72, 72);
    ctx.fillStyle = "#ffe1c0";
    ctx.font = '900 29px "Kaiti SC", KaiTi, serif';
    ctx.fillText(seal[0], 0, -15);
    ctx.fillText(seal[1], 0, 16);
    ctx.restore();
    ctx.restore();
  }

  function drawChargeMeter(ctx, game, x, y, screenUnit, time) {
    const p = game.player;
    const ready = p.chargeReady;
    const pulse = ready ? .5 + .5 * Math.sin(time * 20) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(screenUnit, screenUnit);
    ctx.fillStyle = "#100e17";
    ctx.fillRect(-29, -2, 58, 10);
    ctx.strokeStyle = ready ? "#fff6ce" : p.stanceCharge ? "#85dbca" : "#b88961";
    ctx.lineWidth = 1;
    ctx.strokeRect(-28.5, -1.5, 57, 9);
    const fill = ctx.createLinearGradient(-27, 0, 27, 0);
    fill.addColorStop(0, ready ? "#ffc777" : "#c14f36");
    fill.addColorStop(1, ready ? "#fffef2" : "#ffe49a");
    if (ready) {
      ctx.shadowColor = "#ffe2a2";
      ctx.shadowBlur = 4 + 7 * pulse;
    }
    ctx.fillStyle = fill;
    ctx.fillRect(-27, 0, 54 * game.chargeProgress, 6);
    ctx.shadowBlur = 0;
    ctx.font = (ready ? "800 13px " : "700 11px ") + "system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const label = ready ? "满蓄!" : game.chargeReadout;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#100d16";
    ctx.strokeText(label, 0, 11);
    ctx.fillStyle = ready ? "#fffae5" : p.stanceCharge ? "#c6fff1" : "#ffeac7";
    ctx.fillText(label, 0, 11);
    ctx.restore();
  }

  K.draw = (ctx, game, idleTime, idleStage, battleVisible, screenUnit = 1, showChargeMeter = true, previewAim = null, dragged = false) => {
    const stage = game ? game.stage : idleStage;
    const camera = game ? game.camera : { x: -K.view.w / 2, y: -K.view.h / 2 };
    const time = game ? game.time : idleTime;
    const shake = game ? game.shake : 0;
    const intro = game && game.bossIntro;
    const weatherTime = game ? time + game.bossIntroTime : time;
    const offsetX = -camera.x + Math.sin(weatherTime * 119) * shake;
    const offsetY = -camera.y + Math.cos(weatherTime * 91) * shake * .65;
    const { w, h } = K.view;
    const zoom = 1 + (game ? .048 * game.cameraZoom ** 2 : 0);
    const worldX = w / 2 * (1 - zoom) + offsetX * zoom;
    const worldY = h / 2 * (1 - zoom) + offsetY * zoom;
    ctx.fillStyle = stage.ground[0];
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(worldX, worldY);
    ctx.scale(zoom, zoom);
    A.floor(ctx, camera, weatherTime);
    A.terrainArt(ctx, weatherTime);
    if (game) {
      ctx.save();
      A.clipOpen(ctx);
      for (const p of game.props) {
        if (p.alive && p.type === "curse_lantern") oval(ctx, p.x, p.y, 130, 130, "#a647e316");
      }
      for (const zone of game.poisonZones) {
        const fade = Math.min(1, zone.life * 1.5);
        ctx.globalAlpha = fade;
        oval(ctx, zone.x, zone.y, zone.radius, zone.radius, "#80ae3940");
        ctx.strokeStyle = "#b4d86b8c";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius - 1, 0, TAU);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + time * .42;
          oval(ctx, zone.x + Math.cos(a) * 49, zone.y + Math.sin(a) * 43, 18, 9, "#7c4d9f3d", a);
        }
      }
      ctx.globalAlpha = 1;
      for (const zone of game.frostZones) {
        ctx.save();
        ctx.translate(zone.x, zone.y);
        ctx.globalAlpha = Math.min(1, zone.life * 2);
        oval(ctx, 0, 0, zone.radius, zone.radius, "#5196c365");
        ctx.strokeStyle = "#a4dbffc2";
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(0, 0, zone.radius, 0, TAU);
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
        }
        ctx.stroke();
        ctx.restore();
      }
      warnings(ctx, game);
      for (const trap of game.talismanTraps) {
        warningRing(ctx, trap.x, trap.y, 102, 1 - trap.timer / .42, "#ff9d86");
        ctx.save();
        ctx.translate(trap.x, trap.y);
        talismanSeal(ctx, 81, time * 1.75, "#ffbb8e");
        ctx.restore();
      }
      ctx.restore();
      for (const flame of game.flames) {
        ctx.globalAlpha = Math.min(1, flame.life);
        oval(ctx, flame.x, flame.y + 3, 22, 10, "#7f243db8");
        oval(ctx, flame.x, flame.y, 13, 7, "#db4a45ae");
        oval(ctx, flame.x + Math.sin(time * 23 + flame.x) * 5, flame.y - 3, 4, 9, "#ff9a5c", .35);
        ctx.globalAlpha = 1;
      }
    }
    A.cover(ctx);
    if (game) {
      A.objects(ctx, game.props, time);
      drawTotems(ctx, game.totems, time);
      if (battleVisible && game.intentBurst > 0) {
        const t = game.intentBurst / .45;
        const { x, y } = game.intentOrigin;
        ctx.save();
        ctx.globalAlpha = t;
        ctx.strokeStyle = "#ffdb91";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y + 8, 18 + 103 * (1 - t), 10 + 54 * (1 - t), 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      effects(ctx, game.fx, true);
      const actors = game.enemies.filter(e => e.hp > 0);
      actors.push(game.player);
      actors.sort((a, b) => a.y - b.y);
      for (const actor of actors) {
        if (actor === game.player) {
          if (game.warmTimer) {
            const glow = ctx.createRadialGradient(actor.x, actor.y, 5, actor.x, actor.y, 38);
            glow.addColorStop(0, "#ffc17677");
            glow.addColorStop(1, "#ff863000");
            oval(ctx, actor.x, actor.y, 38, 38, glow);
            for (let i = 0; i < 6; i++) {
              const a = time * 4 + i * TAU / 6;
              oval(ctx, actor.x + Math.cos(a) * 24, actor.y + Math.sin(a) * 16, 2, 2, "#ffc380");
            }
          }
          samurai(ctx, actor, game, time, previewAim, dragged);
          if (game.poisonExposure > 0) {
            ctx.strokeStyle = "#f2bb62";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(actor.x, actor.y + 4, 24, -Math.PI / 2, -Math.PI / 2 + TAU * game.poisonExposure / poisonExposureLimit);
            ctx.stroke();
            ctx.font = "bold 12px serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#f4db85";
            ctx.fillText("中毒", actor.x, actor.y - 34);
          }
        } else {
          demon(ctx, actor, time);
          if (actor.markedTarget) drawTargetSeal(ctx, actor, time);
          drawPosture(ctx, actor, time);
        }
      }
      drawShots(ctx, game.shots);
      const target = game.lockedTarget;
      if (game.phase === "battle" && target && (target.alive ?? target.hp > 0)) drawLock(ctx, target, time);
    }
    ctx.restore();
    if (game) {
      if (stage.particles === "embers" || stage.particles === "eclipse") {
        ctx.fillStyle = stage.particles === "eclipse" ? "#bf26531a" : "#ad303813";
        ctx.fillRect(0, 0, w, h);
      }
      if (game.chronoTimer > 0 || game.bulletTime > 0) {
        ctx.fillStyle = game.chronoTimer > 0 ? "#8f6ce51b" : "#ce3a4a19";
        ctx.fillRect(0, 0, w, h);
      }
      if (game.iaiFlash > 0) iaiImpact(ctx, game.iaiFlash, w, h, game.iaiHero);
      ctx.save();
      ctx.translate(worldX, worldY);
      ctx.scale(zoom, zoom);
      const p = game.player;
      if (p.dash > 0 && !p.ultimateDash) {
        const t = 1 - p.dash / R.dashDuration;
        const lead = 8 + 5 * t;
        ctx.save();
        ctx.translate(p.x + p.dx * lead, p.y + p.dy * lead);
        ctx.rotate(p.face);
        ctx.globalAlpha = Math.min(1, p.dash / .045);
        thrustArc(ctx, 44 - 5 * t, t, dashIce);
        ctx.restore();
      }
      effects(ctx, game.fx, false);
      ctx.restore();
    }
    if (game && game.flash > 0) {
      ctx.save();
      ctx.globalAlpha = game.flash / .38;
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = "#e83f4750";
        ctx.lineWidth = 5;
        const inset = i * 3;
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      }
      ctx.restore();
    }
    if (battleVisible && game.phase === "battle" && (game.intent >= 100 || game.intentBurst > 0)) {
      intentFrame(ctx, time, game.intentBurst, w, h);
    }
    if (battleVisible && showChargeMeter && (game.player.chargeReady || game.player.chargeTime > .14)) {
      const p = game.player;
      const x = K.clamp(worldX + p.x * zoom, 48 * screenUnit, w - 48 * screenUnit);
      const y = Math.min(worldY + (p.y + 22) * zoom + 3 * screenUnit, h - 30 * screenUnit);
      drawChargeMeter(ctx, game, x, y, screenUnit, idleTime);
    }
    if (battleVisible && intro) drawBossIntro(ctx, intro, w, h);
  };

  K.Game = Game;
})();
