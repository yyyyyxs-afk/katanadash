window.Katana = window.Katana || {};

(() => {
  const K = window.Katana;
  K.view = { w: 960, h: 540 };
  K.playerRules = {
    speed: 225, invulnerability: .8,
    shieldDelay: 7.2, shieldInterval: 2.5, reload: 1.1,
    dashCooldown: 1.8, dashDuration: .24, dashSpeed: 680, dashInvulnerability: .34,
    dashStep: 8, dashDamage: 26, parryDamage: 48, hitStop: .045
  };
  K.difficulties = {
    ronin: { name: "浪人", health: 4, shields: 2, enemyHp: 1.24, enemySpeed: 1.07, tempo: 1.15, shieldDelay: 6.8 },
    shura: { name: "修罗", health: 3, shields: 1, enemyHp: 1.60, enemySpeed: 1.18, tempo: 1.32 }
  };
  K.heroes = {
    ronin_hero: {
      name: "苍 · 暗墨浪人", short: "苍 · 浪人", tag: "居合 · 收刀断斩",
      draw: "居合·一文字拔刀斩",
      ultimate: { name: "极意居合 · 真·一闪", short: "极意居合", radius: 165, color: "#fff4da", stop: .07, shake: 13, zoom: 1, sound: "ultimate" },
      info: "均衡浪人 · 拔刀疾驰划出一文字斩线，收刀瞬间追加断斩",
      hpDelta: 0, shieldDelta: 0, speedScale: 1, dashCooldownScale: 1, parryBonus: 0,
      intentBonus: 1, color: "#d8faff", cloth: "#d3444c"
    },
    kunoichi: {
      name: "胧 · 影流女忍", short: "胧 · 女忍", tag: "瞬影 · 十字双刃",
      draw: "影舞·瞬影十字拔刀",
      ultimate: { name: "紫雷乱舞 · 次元影杀", short: "紫雷乱舞", radius: 230, color: "#f6baff", stop: .065, shake: 11, zoom: 1.35, sound: "ult_kunoichi" },
      info: "移速 +10% · 冷却 −18% · 生命 −1 · 落点瞬发十字拔刀斩",
      hpDelta: -1, shieldDelta: 0, speedScale: 1.10, dashCooldownScale: .82, parryBonus: 0,
      intentBonus: 1.2, color: "#e893ff", cloth: "#ad387e"
    },
    oni_samurai: {
      name: "岳 · 赤甲鬼武士", short: "岳 · 鬼武士", tag: "断山 · 赤焰重拔",
      draw: "断山·赤焰破阵斩",
      ultimate: { name: "炼狱断岳 · 熔岩重斩", short: "炼狱断岳", radius: 195, color: "#ffd17c", stop: .105, shake: 24, zoom: 1.65, sound: "ult_oni" },
      info: "护盾 +1 · 弹反加宽 · 移速 −7% · 落点挥出破盾赤焰重斩",
      hpDelta: 0, shieldDelta: 1, speedScale: .93, dashCooldownScale: 1.12, parryBonus: 5,
      intentBonus: 1, color: "#ffae5e", cloth: "#e04449"
    },
    blind_master: {
      name: "玄 · 盲眼居合宗师", short: "玄 · 居合", tag: "明镜居合 · 弹反出剑气",
      draw: "明镜居合",
      ultimate: { name: "无明一闪", short: "无明一闪", radius: 34, color: "#fff5d8", stop: .11, shake: 24, zoom: 1.25, sound: "ult_blind" },
      info: "生命 3 · 护盾 2 · 一闪距离 +22% · 弹反半径 +8px · 弹反后落点释放剑气",
      hp: 3, shield: 2, speedMul: .96, dashCdMul: 1, dashRangeMul: 1.22, parryBonus: 8,
      intentBonus: 1, color: "#ffffff", cloth: "#272c35"
    },
    onmyoji: {
      name: "晴明 · 阴阳剑师", short: "晴明", tag: "布阵瞬身 · 镇魂咒印",
      draw: "布阵瞬身",
      ultimate: { name: "百鬼封魔阵", short: "百鬼封魔阵", radius: 270, color: "#ffac8d", stop: .07, shake: 16, zoom: 1, sound: "ult_onmyoji" },
      info: "生命 3 · 护盾 2 · 移速 +4% · 一闪冷却 −6% · 起跳留下镇魂符阵",
      hp: 3, shield: 2, speedMul: 1.04, dashCdMul: .94, dashRangeMul: 1, parryBonus: 0,
      intentBonus: 1, color: "#d5dfff", cloth: "#414d95"
    }
  };
  K.createRng = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let bits = Math.imul(seed ^ (seed >>> 15), seed | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
  };
  K.dateSeed = date => {
    let hash = 2166136261;
    for (const char of date) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return hash >>> 0;
  };
  K.today = (now = new Date()) => {
    const pad = n => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  };
  const trialAffixes = [
    { label: "弹反剑意 +30%", parry: 1.3, speed: 1, damage: 1 },
    { label: "疾风步 · 移速 +12%", parry: 1, speed: 1.12, damage: 1 },
    { label: "利刃 · 武器与拔刀伤害 +15%", parry: 1, speed: 1, damage: 1.15 }
  ];
  K.dailyTrial = (date, legacy = false) => {
    const seed = K.dateSeed(date);
    const rng = K.createRng(seed);
    const pick = list => list[Math.floor(rng() * list.length)];
    const heroes = Object.keys(K.heroes);
    const weapons = Object.keys(K.weapons);
    return {
      date, seed, hero: pick(legacy ? heroes.slice(0, 3) : heroes), weapon: pick(legacy ? weapons.slice(0, 5) : weapons),
      difficulty: pick(["ronin", "shura"]), affix: pick(trialAffixes)
    };
  };
  K.seals = {
    first_clear: { stamp: "破阵", title: "初破妖阵", desc: "任意难度通关第 13 关妖月神影" },
    shura_clear: { stamp: "修罗", title: "修罗问道", desc: "修罗难度通关第 13 关妖月神影" },
    parry_master: { stamp: "见切", title: "见切宗师", desc: "单局累计弹反达到 20 次" },
    parry_chain4: { stamp: "连鸣", title: "疾刃连鸣", desc: "触发 4 连弹反" },
    true_iai_slay: { stamp: "一闪", title: "绝影一闪", desc: "单次终极奥义斩杀 4 名及以上妖魔" },
    unscathed_boss: { stamp: "无伤", title: "明镜止水", desc: "在第 3 / 6 / 9 / 12 / 13 关整关零受伤过关" },
    endless_12: { stamp: "轮回", title: "无尽轮回", desc: "在无尽修罗突破第 16 关" },
    all_weapons: { stamp: "百兵", title: "百兵皆通", desc: "使用至少 5 把不同主武器击败妖月神影" }
  };
  K.weapons = {
    kunai: { name: "苦无", tag: "速射 · 灵动", info: "10 发 · 高速精准投射", clip: 10, interval: .145, swing: .12, speed: 760, damage: 17, radius: 3, range: 510, color: "#c5f5ed" },
    slash: { name: "居合太刀", tag: "穿透 · 破盾", info: "6 发 · 宽弧穿透", clip: 6, interval: .32, swing: .24, speed: 520, damage: 32, radius: 19, range: 450, color: "#c8fff2" },
    fan: { name: "铁扇", tag: "五针 · 近爆", info: "4 发 · 五针扇形齐射", clip: 4, interval: .33, swing: .22, speed: 795, damage: 13, radius: 2, range: 350, color: "#fac8bb" },
    bow: { name: "破魔重弓", tag: "贯敌 · 破盾", info: "3 发 · 重箭穿透并破盾", clip: 3, interval: .44, swing: .28, speed: 980, damage: 52, radius: 5, range: 640, color: "#ffd88a" },
    chain: { name: "雷锁链", tag: "跳电 · 控场", info: "5 发 · 连锁跳电 3 敌", clip: 5, interval: .29, swing: .2, speed: 690, damage: 22, radius: 4, range: 430, color: "#c2a6ff" },
    katana: {
      name: "打刀 · 村正", tag: "近战", info: "主动三连斩削弹 · 满蓄「居合长空斩」", melee: true, clip: 0,
      charge: .90, technique: "居合长空斩", parryIntent: 4,
      interval: .30, swing: .23, range: 142, arc: 120, damage: 36, color: "#f0f6ff", sound: "katana_slash"
    },
    nodachi: {
      name: "野太刀 · 斩月", tag: "近战", info: "主动挥斩削弹 · 满蓄「满月旋风斩」", melee: true, clip: 0,
      charge: 1.10, technique: "满月旋风斩", parryIntent: 5,
      interval: .46, swing: .36, range: 184, arc: 165, damage: 78, color: "#ffdf95", sound: "nodachi_cleave"
    },
    wakizashi: {
      name: "双胁差 · 疾影", tag: "近战", info: "主动连舞削弹 · 满蓄「瞬影穿心舞」", melee: true, clip: 0,
      charge: .75, technique: "瞬影穿心舞", parryIntent: 3,
      interval: .16, swing: .15, range: 112, arc: 115, damage: 22, color: "#ffabc3", sound: "wakizashi_hit"
    }
  };
  K.enemies = {
    ronin: { hp: 57, speed: 128, r: 13, color: "#c45555" },
    archer: { hp: 60, speed: 108, r: 12, color: "#d39362" },
    oni_bomb: { hp: 78, speed: 150, r: 15, color: "#df4e41" },
    mage: { hp: 81, speed: 96, r: 14, color: "#a578c4" },
    shield_oni: { hp: 112, speed: 92, r: 19, color: "#805764" },
    shadow_ninja: { hp: 39, speed: 191, r: 12, color: "#9373d7" },
    paper_doll: { hp: 52, speed: 126, r: 12, color: "#f3c7d8", name: "纸偶咒灵" },
    thunder_drum: { hp: 108, speed: 94, r: 16, color: "#7f67d6", name: "雷鼓鬼" },
    musketeer: { hp: 66, speed: 102, r: 13, color: "#d45348", name: "铁炮足轻" },
    snow_fox: { hp: 82, speed: 124, r: 14, color: "#9ee2ff", name: "雪女妖狐" },
    hime: { hp: 1880, speed: 120, r: 21, color: "#e56d97", name: "花伞鬼姬" },
    miniboss: { hp: 2600, speed: 148, r: 23, color: "#7f5bd4", name: "雷切影将" },
    boss: { hp: 4750, speed: 95, r: 31, color: "#e34f45", name: "赤鬼大将" },
    sword_saint: { hp: 6600, speed: 112, r: 27, color: "#d9f1ff", name: "白银剑圣" },
    crimson_moon: { hp: 8100, speed: 118, r: 29, color: "#ff4b72", name: "妖月神影" }
  };
  K.bossPhases = {
    hime: { name: "落樱鬼舞", speed: 1.22, guard: "paper_doll", color: "#ff95bb" },
    miniboss: { name: "雷狱绝阵", speed: 1.22, guard: "thunder_drum", guards: 1, color: "#c59aff" },
    boss: { name: "血月鬼神", speed: 1.25, guard: "musketeer", color: "#ff6554" },
    sword_saint: { name: "剑圣极意", speed: 1.28, guard: "snow_fox", color: "#c2edff", final: "极寒终式" },
    crimson_moon: { name: "红月降世", speed: 1.25, color: "#ff4670", final: "月蚀绝灭" }
  };
  K.bossIntros = {
    hime: { title: "花伞鬼姬", sub: "第一幕 · 暮樱庭守幕妖姬", seal: "参上", accent: "#ff7aa2" },
    miniboss: { title: "雷切影将", sub: "第二幕 · 雷雨院御雷鬼将", seal: "降临", accent: "#6fe3ff" },
    boss: { title: "赤鬼大将", sub: "第三幕 · 赤月阵血月霸主", seal: "破阵", accent: "#ff5a4f" },
    sword_saint: { title: "白银剑圣", sub: "第四幕 · 雪夜天守守幕剑豪", seal: "拔刀", accent: "#c8eeff" },
    crimson_moon: { title: "妖月神影", sub: "终章 · 红月彼岸百鬼之源", seal: "终末", accent: "#ff3d68" }
  };
  K.codexOrder = [
    "ronin", "archer", "oni_bomb", "shield_oni", "paper_doll", "hime",
    "mage", "shadow_ninja", "thunder_drum", "miniboss", "musketeer", "boss", "snow_fox", "sword_saint", "crimson_moon"
  ];
  K.codexTips = {
    ronin: { name: "妖刀浪人", court: "暮樱庭", tip: "看见挥刀蓄势就侧移，待刀落后反击。" },
    archer: { name: "骸骨弓手", court: "暮樱庭", tip: "沿掩体接近，或用一闪弹回箭矢。" },
    oni_bomb: { name: "爆炎小鬼", court: "暮樱庭", tip: "引燃引信后立刻离开爆炸圈。" },
    shield_oni: { name: "铁盾鬼", court: "暮樱庭", tip: "从背后切入，或用居合太刀、破魔重弓、野太刀打穿正面铁盾。" },
    paper_doll: { court: "暮樱庭", tip: "先切后排，解除纸偶给周围妖怪施加的 45% 减伤结界。" },
    hime: { court: "暮樱庭", tip: "双旋花阵反向交错。落樱鬼舞时优先击倒护主的纸偶咒灵。" },
    mage: { name: "妖术师", court: "雷雨院", tip: "横移避开法弹，趁施法间隙贴近。" },
    shadow_ninja: { name: "影忍", court: "雷雨院", tip: "一闪可以打断影忍的蓄势或突进。" },
    thunder_drum: { court: "雷雨院", tip: "见紫环即横向机动，离开落雷预警圈。" },
    miniboss: { court: "雷雨院", tip: "横移躲两段连冲，趁收刀反打。二阶段先打掉雷鼓鬼。" },
    musketeer: { court: "赤月阵", tip: "红线急闪时一闪，可打出 1.75× 伤害的完美狙反。" },
    boss: { court: "赤月阵", tip: "横移避开冲撞和赤焰波。血月鬼神时留一闪应对铁炮狙击。" },
    snow_fox: { court: "雪夜天守", tip: "触发暖炉，融掉周围的霜冻冰阵。" },
    sword_saint: { court: "雪夜天守", tip: "躲过五段连闪，借暖炉融霜。极寒终式时留一闪应对寒霜剑轮。" },
    crimson_moon: { court: "红月彼岸", tip: "用破月铜镜反转血月刃雨。红线急闪时以一闪打出完美狙反。" }
  };
  K.dojoPerks = {
    opening_souls: { name: "薪火初燃", icon: "🔥", costs: [18, 36, 60], bonus: [0, 12, 24, 36],
      detail: "每局开局额外获得 12 / 24 / 36 魂火。" },
    extra_reroll: { name: "剑道明镜", icon: "🎲", costs: [25, 55],
      detail: "每局初始免费刀魂刷新 +1 / +2 次。" },
    parry_window: { name: "见切心眼", icon: "✦", costs: [22, 44, 72], bonus: [0, 4, 8, 12],
      detail: "一闪弹反半径 +4 / +8 / +12px。" },
    blade_start: { name: "初阵带意", icon: "⚡", costs: [24, 52], bonus: [0, 18, 35],
      detail: "每关开局至少有 18 / 35 剑意，已有更高剑意时保留。" },
    interlude_blessing: { name: "隐居秘缘", icon: "🍵", costs: [30, 65], bonus: [
      { altar: 0, tea: 0, forge: 0, reroll: 0, waiveShield: false },
      { altar: 15, tea: 10, forge: 20, reroll: 1, waiveShield: false },
      { altar: 30, tea: 20, forge: 30, reroll: 1, waiveShield: true }
    ], detail: "妖坛额外 +15 / +30 魂火；茶屋额外 +10 / +20 魂火及 1 次免费刷新；刀炉额外 +20 / +30 魂火，二阶免扣盾。" },
    heirloom_soul: { name: "家传铭魂", icon: "🗡️", costs: [85],
      detail: "第 1 关开战前，从 3 枚不同槽位的 Lv.1 刀魂中选 1 枚。" }
  };
  K.waves = [
    [
      { ronin: 8, archer: 1 },
      { ronin: 7, archer: 2 },
      { ronin: 6, archer: 3 }
    ],
    [
      { ronin: 6, archer: 2, paper_doll: 1, elite: 1 },
      { ronin: 5, archer: 2, oni_bomb: 2, shield_oni: 1, paper_doll: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, shield_oni: 2, paper_doll: 2 }
    ],
    [
      { ronin: 5, archer: 3, oni_bomb: 2, shield_oni: 1, paper_doll: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, shield_oni: 2, paper_doll: 2, elite: 1 },
      { ronin: 2, archer: 3, paper_doll: 1, hime: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, thunder_drum: 1, shield_oni: 1, shadow_ninja: 1, elite: 1 },
      { ronin: 4, archer: 2, oni_bomb: 2, mage: 1, thunder_drum: 1, shield_oni: 1, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 2, thunder_drum: 2, shield_oni: 2, shadow_ninja: 2 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 1, thunder_drum: 1, shield_oni: 1, shadow_ninja: 2, elite: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, thunder_drum: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 1, thunder_drum: 2, shield_oni: 2, shadow_ninja: 2, elite: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, thunder_drum: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 3, mage: 1, thunder_drum: 2, shield_oni: 2, shadow_ninja: 2, elite: 1 },
      { ronin: 2, archer: 2, thunder_drum: 1, shield_oni: 1, shadow_ninja: 1, miniboss: 1 }
    ],
    [
      { ronin: 4, archer: 2, oni_bomb: 3, mage: 2, musketeer: 1, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 2, oni_bomb: 3, mage: 2, musketeer: 2, shield_oni: 2, shadow_ninja: 3, elite: 1 },
      { ronin: 3, archer: 2, oni_bomb: 2, mage: 2, musketeer: 2, shield_oni: 2, shadow_ninja: 3, elite: 2 }
    ],
    [
      { ronin: 4, archer: 2, oni_bomb: 2, mage: 3, musketeer: 2, shield_oni: 2, shadow_ninja: 3 },
      { ronin: 3, archer: 3, oni_bomb: 3, mage: 2, musketeer: 2, shield_oni: 2, shadow_ninja: 3, elite: 2 },
      { ronin: 3, archer: 2, oni_bomb: 2, mage: 2, musketeer: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 }
    ],
    [
      { ronin: 3, archer: 2, oni_bomb: 2, mage: 2, musketeer: 2, shield_oni: 2, shadow_ninja: 2, elite: 2 },
      { ronin: 3, archer: 2, oni_bomb: 3, mage: 2, musketeer: 3, shield_oni: 2, shadow_ninja: 3, elite: 2 },
      { ronin: 2, archer: 2, musketeer: 2, shield_oni: 1, shadow_ninja: 1, boss: 1 }
    ],
    [
      { ronin: 4, archer: 2, oni_bomb: 2, paper_doll: 1, snow_fox: 2, shield_oni: 2, shadow_ninja: 3, elite: 1 },
      { ronin: 3, oni_bomb: 3, thunder_drum: 2, musketeer: 1, snow_fox: 2, shield_oni: 3, shadow_ninja: 3, elite: 2 },
      { ronin: 3, mage: 2, paper_doll: 2, musketeer: 2, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 }
    ],
    [
      { ronin: 4, oni_bomb: 3, paper_doll: 2, thunder_drum: 1, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 },
      { ronin: 3, archer: 2, oni_bomb: 2, thunder_drum: 2, musketeer: 2, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 },
      { ronin: 3, mage: 2, paper_doll: 2, thunder_drum: 2, musketeer: 2, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 }
    ],
    [
      { ronin: 4, oni_bomb: 3, paper_doll: 2, thunder_drum: 2, musketeer: 2, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 },
      { ronin: 4, mage: 2, oni_bomb: 2, paper_doll: 2, thunder_drum: 2, musketeer: 2, snow_fox: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 },
      { ronin: 2, paper_doll: 1, thunder_drum: 1, musketeer: 1, snow_fox: 2, shield_oni: 1, sword_saint: 1 }
    ],
    [{ crimson_moon: 1 }]
  ];
  const campaignModes = ["skirmish", "seal_break", "boss", "assassinate", "seal_break", "boss",
    "skirmish", "assassinate", "boss", "seal_break", "assassinate", "boss", "boss"];
  const endlessModes = ["assassinate", "seal_break", "boss"];
  K.waveMode = wave => campaignModes[wave - 1] ?? endlessModes[(wave - 14) % 3];
  K.stageIndex = wave => wave <= K.waves.length ? Math.floor((wave - 1) / 3) : Math.floor((wave - 14) / 3) % 5;
  K.routeWaves = [1, 3, 4, 6, 7, 9, 10];
  K.waveObjectives = {
    skirmish: "⚔️ 斩妖阵", boss: "👹 守幕决战",
    seal_break: "🕯️ 破印战", assassinate: "🎯 斩首令"
  };
  K.soulResonance = [
    { name: "", damage: 1, cooldown: 1, intent: 1 },
    { name: "四象剑鸣", damage: 1.12, cooldown: .92, intent: 1 },
    { name: "八荒剑意", damage: 1.22, cooldown: .86, intent: 1.15 }
  ];
  K.campTeaCost = 35;
  K.journey = {
    1: { story: "赤月悬空，踏入暮樱庭" },
    3: { story: "暮樱深处，花伞鬼姬现身", boss: "hime", mark: "✿", short: "花伞" },
    4: { story: "浪人斩开花雾，踏入雷雨之庭" },
    6: { story: "雷雨交加，雷切影将截道", boss: "miniboss", mark: "⚡", short: "雷切" },
    7: { story: "雷阵已破，孤身直入赤月阵" },
    9: { story: "赤月当空，赤鬼大将拦路", boss: "boss", mark: "👹", short: "赤鬼" },
    10: { story: "斩落赤鬼，循雪踏入天守" },
    12: { story: "冰月照庭，白银剑圣出鞘", boss: "sword_saint", mark: "❄️", short: "剑圣" },
    13: { story: "剑开红月，彼岸星坛现形", boss: "crimson_moon", mark: "🌑", short: "妖月" }
  };
  K.heroStories = {
    ronin_hero: { opening: "一介流浪之身，也要让这条归乡路照见天明。",
      ending: ["红月碎时，荒道上响起了久违的晨钟。", "浪人收刀，和第一批归乡的人一道过桥。"] },
    kunoichi: { opening: "今夜我潜入百鬼深处，替那些失踪的人寻一条回家的路。",
      ending: ["她在彼岸找回失踪者的名册，一页页交还给灯下等候的人。", "最后一户门前亮起灯时，屋脊上只余一缕轻风。"] },
    oni_samurai: { opening: "世人唤我为鬼，今夜便由我守住他们的城门。",
      ending: ["红月陨落，赤甲武士背着伤者走出天守。", "城门前，孩子们第一次喊出了他的名字。"] },
    blind_master: { opening: "我听见红月之下万物失声，便以一刀为它们开口。",
      ending: ["妖月沉落时，他听见冰下的流水重新起了声。", "剑杖轻叩归途，他在天明前听完了第一阵鸟鸣。"] },
    onmyoji: { opening: "我携一卷百鬼名录来此，愿迷途之魂今夜各归其所。",
      ending: ["阴阳师在星坛写尽了亡魂的名字，符火随黎明一同升起。", "最后一页留给生者，题作「人间无恙」。"] }
  };
  K.bossDialogues = {
    hime: { pre: "既入我的花雨，何不留下一世作花泥？", post: "伞骨已折……替我看看，雨停之后的天空吧。" },
    miniboss: { pre: "此庭千道雷光，每一道都认得你的脚步。", post: "雷声歇了，赤月阵里那面战鼓还在催兵。" },
    boss: { pre: "来，让我看看你手里的刀能斩到第几轮月升！", post: "天守的剑圣还在守门……他在那里等了百年。" },
    sword_saint: { pre: "若过不了吾这一剑，便回身，莫叩天守之后的门。", post: "吾以寒霜镇守天守，实为封锁其后之红月……既破吾剑，便代吾斩断彼岸之核！" },
    crimson_moon: { pre: "百鬼皆是吾影。红月未落，你以何刃斩吾？", post: "原来彼岸的尽头……也有天明。" }
  };
  K.cursedPacts = {
    blood_oath: { name: "妖刀 · 修罗血刃", detail: "全伤+26%；自动回盾晚1.8秒" },
    lone_edge: { name: "妖刀 · 孤影绝锋", detail: "一闪和奥义伤+45%；一闪冷却−12%；盾上限−1（至少1盾）" },
    crimson_thirst: { name: "妖刀 · 狂月嗜斩", detail: "弹反多得12剑意；移速+10%，敌弹快15%" },
    frost_mirror: { name: "妖刀 · 寒镜心法", detail: "近战斩距、弹反半径+12%；每关开场扣1盾" }
  };
  K.storyEvents = {
    smith: { name: "落难名匠", story: "断桥边，名匠举着裂了口的锤子问你，可有什么值得再锻一次？",
      choices: [["请名匠重锻", "花35魂火，随机升1枚已学未满刀魂"], ["借石磨刀", "本局全伤+8%"]] },
    jizo: { name: "染血地藏", story: "石像脚下的血逆着坡流，渗进一把只剩刀柄的古刀。",
      pact: "blood_oath", choices: [["握住刀柄"], ["诚心祭拜", "补满盾，剑意+25"]] },
    fox: { name: "妖狐赌局", story: "白狐叼着两枚骨骰，其中一枚里传来指甲抓挠的声音。",
      choices: [["与狐掷骰", "各半：75魂火+随机升1枚刀魂，或45魂火+两只精英妖狐伏击"], ["谢绝赌局", "魂火+20"]] },
    grave: { name: "无名剑冢", story: "荒坟上立着一把无铭旧剑，碑文只剩「孤身」二字。",
      pact: "lone_edge", choices: [["拔出旧剑"], ["凭吊残碑", "免费刷新+1次，剑意+30"]] },
    tea: { name: "残灯茶寮", story: "纸门内茶汤尚热，守灯人请你在茶碗与灵符之间选一样。",
      choices: [["饮一盏茶", "回1格血，补满盾"], ["取破月灵符", "本局挡1次掉血，致命伤也能挡"]] },
    spirit: { name: "断刃武士魂", story: "残魂在断刃旁练习最后一招，听到脚步，他向你行了一礼。",
      choices: [["接受试炼", "40魂火+随机升1枚刀魂，本关多1名精英"], ["超度残魂", "魂火+25，剑意补满"]] },
    altar: { name: "赤月祭坛", story: "倒扣的酒盏自行盛满红露，石坛下有什么正随着月相呼吸。",
      pact: "crimson_thirst", choices: [["饮下妖月露"], ["斩碎祭坛", "魂火+35，剑意+20"]] },
    stele: { name: "雪夜古碑", story: "大雪遮住碑文，惟有一行刀诀在碑火中迟迟不化。",
      pact: "frost_mirror", choices: [["拓下刀诀"], ["借碑火取暖", "回1格血，魂火+15"]] }
  };
  K.eliteAffixes = {
    swift: { label: "迅", color: "#71e7dd" },
    split: { label: "裂", color: "#f78bbe" },
    armor: { label: "罡", color: "#ffda79" }
  };
  K.soulSlots = {
    blade: { name: "刃魂", short: "刃", icon: "🗡" },
    flash: { name: "闪魂", short: "闪", icon: "⚡" },
    guard: { name: "御魂", short: "御", icon: "🛡" },
    ult: { name: "奥魂", short: "奥", icon: "✦" }
  };
  K.soulCards = {
    sakura_split: { slot: "blade", icon: "🌸", title: "樱散刃",
      tiers: [1, 2, 3].map(n => `普攻分${n}道樱刃；闪后首攻樱刃穿透、伤+50%`) },
    ember_blast: { slot: "blade", icon: "🔥", title: "爆炎矢", radius: [78, 92, 106], damage: [26, 38, 52],
      tiers: [[78, 26], [92, 38], [106, 52]].map(([r, d]) =>
        `每第3次普攻命中、或杀敌时炸火浪：${r}px、${d}伤、击退，近战灼烧`) },
    soul_reap: { slot: "blade", icon: "💀", title: "追魂刃", damage: [36, 56, 78],
      tiers: [36, 56, 78].map((n, i) => `普攻叠印，一闪爆1印打${n}伤${i === 2 ? "；斩杀血量<25%的带印非首领，剩余冷却−35%" : ""}`) },
    flame_trail: { slot: "flash", icon: "🔥", title: "业火踏", damage: [10, 15, 21],
      tiers: [10, 15, 21].map((n, i) => `一闪留火，每跳${n}伤${i === 2 ? "；闪过火道烧到的敌人再炸95px" : ""}`) },
    frost_step: { slot: "flash", icon: "❄", title: "寒霜步", radius: [115, 135, 155], time: [1, 1.35, 1.7], bonus: [.15, .25, .35],
      tiers: [[115, 1, 15], [135, 1.35, 25], [155, 1.7, 35]].map(([r, t, b]) =>
        `一闪冻周围${r}px敌人${t}秒，冻住多受${b}%伤（首领冻得更短）`) },
    shadow_petal: { slot: "flash", icon: "🎐", title: "追樱影", damage: [22, 26, 32], bonus: [.14, .22, .30],
      tiers: [[2, 22, 14], [3, 26, 22], [4, 32, 30]].map(([n, d, b]) =>
        `一闪发${n}枚追踪樱刃，每枚${d}伤；1.6秒内移速、攻速和蓄力速度+${b}%`) },
    thunder_counter: { slot: "guard", icon: "⚡", title: "雷鸣见切", damage: [48, 64, 80], intent: [8, 12, 16],
      tiers: [[1, 48, 8], [2, 64, 12], [3, 80, 16]].map(([n, d, i]) =>
        `弹反落雷最多${n}道，每道${d}伤、晕1秒（首领0.55秒），剑意+${i}`) },
    aegis_parry: { slot: "guard", icon: "🛡", title: "不动明王",
      tiers: ["每弹反2次补1盾", "每次弹反补1盾", "弹反补1盾；已满盾则剑意+24，震退110px内敌人"] },
    chrono_guard: { slot: "guard", icon: "⏳", title: "见切缓时", radius: [5, 9, 13], time: [.55, .85, 1.15],
      tiers: [[5, .55], [9, .85], [13, 1.15]].map(([r, t]) =>
        `弹反半径+${r}px；弹反后敌人、敌弹降到45%速度，持续${t}秒`) },
    vast_domain: { slot: "ult", icon: "🌕", title: "扩域极意", radius: [.18, .32, .46], damage: [.20, .38, .58],
      tiers: [[18, 20], [32, 38], [46, 58]].map(([r, d]) => `奥义范围+${r}%，伤+${d}%`) },
    echo_flash: { slot: "ult", icon: "🌀", title: "残响连闪", charges: [1, 1, 2], damage: [.55, .90, 1.30],
      tiers: [[1, 55], [1, 90], [2, 130]].map(([n, d]) => `奥义返${n}层闪；下次普通一闪斩伤+${d}%`) },
    crimson_harvest: { slot: "ult", icon: "🩸", title: "血樱收割", kills: [4, 3, 2], intent: [18, 26, 35],
      tiers: [[4, 18], [3, 26], [2, 35]].map(([n, i]) => `奥义补满盾，杀${n}敌回1格血；苍、胧、岳未拼刀另加${i}剑意`) },
    rice: { icon: "🍙", title: "饭团休整", tiers: ["回1格血"] },
    provisions: { icon: "🔥", title: "营地薪火", tiers: ["魂火+20"] },
    matcha: { icon: "🍵", title: "玉露抹茶", tiers: ["补满盾，剑意+35"] }
  };
  K.synergies = {
    icefire: { name: "冰火碎爆 · 闪斩或击杀冻敌，炸145px打72伤", souls: ["frost_step", "ember_blast"] },
    thunderPetals: { name: "雷樱散舞 · 弹反多发5枚追踪樱刃，每枚24伤", souls: ["sakura_split", "thunder_counter"] },
    stillWater: { name: "止水必杀 · 缓时内非奥义伤+40%，一闪斩杀线+8个百分点", souls: ["chrono_guard", "soul_reap"] },
    shadowThunder: { name: "影雷齐鸣 · 奥义及下次普通闪沿路落雷3次，每次48px打46伤", souls: ["shadow_petal", "echo_flash"] },
    shieldThunder: { name: "刚盾震雷 · 补满盾或满盾弹反，175px内击退、55伤、晕1秒（首领0.55秒）", souls: ["aegis_parry", "thunder_counter"] },
    emberPetals: { name: "绯焰花葬 · 爆炎火浪杀敌减0.35秒闪冷却，发2枚24伤灼烧樱刃", souls: ["ember_blast", "crimson_harvest"] },
    deepFrost: { name: "极寒崩架 · 寒霜步多冻0.45秒，对冻圈内敌打28体干", souls: ["frost_step", "vast_domain"] },
    echoSever: { name: "残影绝斩 · 奥义后首闪斩中带印敌，0.18秒后追加55伤、30体干", souls: ["soul_reap", "echo_flash"] }
  };
  K.styleRanks = [
    { name: "凡", grade: "D", bonus: "蓄势", points: 0, damage: 1, intent: 1 },
    { name: "刃", grade: "C", bonus: "连斩", points: 25, damage: 1, intent: 1 },
    { name: "影", grade: "B", bonus: "伤+6%", points: 60, damage: 1.06, intent: 1 },
    { name: "鬼", grade: "A", bonus: "伤意+10%", points: 105, damage: 1.10, intent: 1.10 },
    { name: "极", grade: "S", bonus: "伤意+15%", points: 155, damage: 1.15, intent: 1.15 }
  ];
  K.bossPosture = { hime: 140, miniboss: 165, boss: 195, sword_saint: 220, crimson_moon: 250 };
  K.rerollCost = 25;
  K.forges = {
    vitality: { name: "体魄", icon: "❤️", costs: [70, 150], detail: "生命上限 +1，立刻回复 1 格生命" },
    agility: { name: "气劲", icon: "⚡", costs: [45, 95, 165], detail: "每级一闪冷却 −6%，移速 +4%" },
    might: { name: "利刃", icon: "🗡", costs: [45, 95, 165], detail: "每级武器、拔刀与奥义伤害 +7%" },
    haste: { name: "疾手", icon: "🌪", costs: [45, 95, 165], detail: "每级射速与装弹速度 +7%" }
  };
  K.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  K.clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  K.segmentDistance = (ax, ay, bx, by, x, y) => {
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length ? K.clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
    return Math.hypot(ax + t * dx - x, ay + t * dy - y);
  };
})();
