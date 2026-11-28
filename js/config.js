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
    ronin: { name: "浪人", health: 4, shields: 2, enemyHp: 1.24, enemySpeed: 1.08, tempo: 1.16 },
    shura: { name: "修罗", health: 3, shields: 1, enemyHp: 1.58, enemySpeed: 1.20, tempo: 1.34 }
  };
  K.heroes = {
    ronin_hero: {
      name: "苍 · 暗墨浪人", short: "苍 · 浪人", tag: "居合 · 收刀断斩",
      draw: "居合·一文字拔刀斩",
      info: "均衡浪人 · 拔刀疾驰划出一文字斩线，收刀瞬间追加断斩",
      hpDelta: 0, shieldDelta: 0, speedScale: 1, dashCooldownScale: 1, parryBonus: 0,
      intentBonus: 1, color: "#d8faff", cloth: "#d3444c"
    },
    kunoichi: {
      name: "胧 · 影流女忍", short: "胧 · 女忍", tag: "瞬影 · 十字双刃",
      draw: "影舞·瞬影十字拔刀",
      info: "移速 +10% · 冷却 −18% · 生命 −1 · 落点瞬发十字拔刀斩",
      hpDelta: -1, shieldDelta: 0, speedScale: 1.10, dashCooldownScale: .82, parryBonus: 0,
      intentBonus: 1.2, color: "#e893ff", cloth: "#ad387e"
    },
    oni_samurai: {
      name: "岳 · 赤甲鬼武士", short: "岳 · 鬼武士", tag: "断山 · 赤焰重拔",
      draw: "断山·赤焰破阵斩",
      info: "护盾 +1 · 弹反加宽 · 移速 −7% · 落点挥出破盾赤焰重斩",
      hpDelta: 0, shieldDelta: 1, speedScale: .93, dashCooldownScale: 1.12, parryBonus: 5,
      intentBonus: 1, color: "#ffae5e", cloth: "#e04449"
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
  K.dailyTrial = date => {
    const seed = K.dateSeed(date);
    const rng = K.createRng(seed);
    const pick = list => list[Math.floor(rng() * list.length)];
    return {
      date, seed, hero: pick(Object.keys(K.heroes)), weapon: pick(Object.keys(K.weapons)),
      difficulty: pick(["ronin", "shura"]), affix: pick(trialAffixes)
    };
  };
  K.seals = {
    first_clear: { stamp: "破阵", title: "初破妖阵", desc: "任意难度通关第 9 关赤鬼大将" },
    shura_clear: { stamp: "修罗", title: "修罗问道", desc: "修罗难度通关第 9 关赤鬼大将" },
    parry_master: { stamp: "见切", title: "见切宗师", desc: "单局累计弹反达到 20 次" },
    parry_chain4: { stamp: "连鸣", title: "疾刃连鸣", desc: "触发 4 连弹反" },
    true_iai_slay: { stamp: "一闪", title: "绝影一闪", desc: "单次真·一闪斩杀 4 名及以上妖魔" },
    unscathed_boss: { stamp: "无伤", title: "明镜止水", desc: "在第 3 / 6 / 9 关整关零受伤过关" },
    endless_12: { stamp: "轮回", title: "无尽轮回", desc: "在无尽修罗突破第 12 关" },
    all_weapons: { stamp: "百兵", title: "百兵皆通", desc: "用全部 5 把武器各至少通关 1 次" }
  };
  K.weapons = {
    kunai: { name: "苦无", tag: "速射 · 灵动", info: "10 发 · 高速精准投射", clip: 10, interval: .145, swing: .12, speed: 760, damage: 17, radius: 3, range: 510, color: "#c5f5ed" },
    slash: { name: "居合太刀", tag: "穿透 · 破盾", info: "6 发 · 宽弧穿透", clip: 6, interval: .32, swing: .24, speed: 520, damage: 32, radius: 19, range: 450, color: "#c8fff2" },
    fan: { name: "铁扇", tag: "五针 · 近爆", info: "4 发 · 五针扇形齐射", clip: 4, interval: .33, swing: .22, speed: 795, damage: 13, radius: 2, range: 350, color: "#fac8bb" },
    bow: { name: "破魔重弓", tag: "贯敌 · 破盾", info: "3 发 · 重箭穿透并破盾", clip: 3, interval: .44, swing: .28, speed: 980, damage: 52, radius: 5, range: 640, color: "#ffd88a" },
    chain: { name: "雷锁链", tag: "跳电 · 控场", info: "5 发 · 命中连锁跳电 3 敌", clip: 5, interval: .29, swing: .2, speed: 690, damage: 22, radius: 4, range: 430, color: "#c2a6ff" }
  };
  K.enemies = {
    ronin: { hp: 57, speed: 128, r: 13, color: "#c45555" },
    archer: { hp: 60, speed: 108, r: 12, color: "#d39362" },
    oni_bomb: { hp: 78, speed: 150, r: 15, color: "#df4e41" },
    mage: { hp: 81, speed: 96, r: 14, color: "#a578c4" },
    shield_oni: { hp: 112, speed: 92, r: 19, color: "#805764" },
    shadow_ninja: { hp: 39, speed: 191, r: 12, color: "#9373d7" },
    hime: { hp: 880, speed: 120, r: 21, color: "#e56d97", name: "花伞鬼姬" },
    miniboss: { hp: 1350, speed: 148, r: 23, color: "#7f5bd4", name: "雷切影将" },
    boss: { hp: 3100, speed: 95, r: 31, color: "#e34f45", name: "赤鬼大将" }
  };
  K.waves = [
    [
      { ronin: 8, archer: 1 },
      { ronin: 7, archer: 2 },
      { ronin: 6, archer: 3 }
    ],
    [
      { ronin: 6, archer: 2, shield_oni: 1, elite: 1 },
      { ronin: 5, archer: 2, oni_bomb: 2, shield_oni: 1 },
      { ronin: 4, archer: 4, oni_bomb: 2, shield_oni: 2 }
    ],
    [
      { ronin: 5, archer: 3, oni_bomb: 2, shield_oni: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, shield_oni: 2, elite: 1 },
      { ronin: 2, archer: 3, hime: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 1, shield_oni: 1, shadow_ninja: 1, elite: 1 },
      { ronin: 4, archer: 2, oni_bomb: 2, mage: 2, shield_oni: 1, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 1, shadow_ninja: 2, elite: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2, elite: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 3, mage: 2, shield_oni: 2, shadow_ninja: 2, elite: 1 },
      { ronin: 2, archer: 2, shield_oni: 1, shadow_ninja: 1, miniboss: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 3, mage: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 3, mage: 2, shield_oni: 2, shadow_ninja: 3, elite: 1 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 3, shield_oni: 2, shadow_ninja: 3, elite: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 3, shield_oni: 2, shadow_ninja: 3 },
      { ronin: 3, archer: 4, oni_bomb: 3, mage: 3, shield_oni: 2, shadow_ninja: 3, elite: 1 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 3, shield_oni: 3, shadow_ninja: 3, elite: 2 }
    ],
    [
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2, elite: 2 },
      { ronin: 2, archer: 2, mage: 1, shield_oni: 1, shadow_ninja: 1, boss: 1 }
    ]
  ];
  K.schools = {
    flame: { name: "业火道", short: "业火", threshold: 3, awakening: "红莲业火",
      detail: "滑铲命中或火道灼烧引爆 98 px 火浪，造成 48 基础伤害。" },
    thunder: { name: "雷切道", short: "雷切", threshold: 3, awakening: "雷神降世",
      detail: "弹反额外落雷至最多 2 名敌人，各受 58 伤并眩晕 1 秒，额外获得 14 剑意。" },
    sakura: { name: "寒樱道", short: "寒樱", threshold: 3, awakening: "雪月樱舞",
      detail: "一闪冻结 135 px 内敌人 1.1 秒，并射出 2 枚追踪樱刃，对冻结目标伤害 +45%。" },
    edge: { name: "断刃道", short: "断刃", threshold: 3, awakening: "一刀断魂",
      detail: "武器多叠 1 层追魂印，一闪引爆伤害 +55%，斩杀生命低于 28% 的非首领并返还 35% 剩余冷却。" }
  };
  K.journey = {
    1: { story: "赤月悬空，踏入暮樱庭" },
    3: { story: "暮樱深处，花伞鬼姬现身", boss: "hime", mark: "✿", short: "花伞" },
    4: { story: "浪人斩开花雾，踏入雷雨之庭" },
    6: { story: "雷雨交加，雷切影将截道", boss: "miniboss", mark: "⚡", short: "雷切" },
    7: { story: "雷阵已破，孤身直入赤月天守" },
    9: { story: "赤月天守，决战赤鬼大将", boss: "boss", mark: "👹", short: "赤鬼" }
  };
  K.eliteAffixes = {
    swift: { label: "迅", color: "#71e7dd" },
    split: { label: "裂", color: "#f78bbe" },
    armor: { label: "罡", color: "#ffda79" }
  };
  K.blessings = {
    flame_dash: { school: "flame", category: "skill", maxLevel: 3, icon: "🔥", title: "烈焰一闪",
      tiers: [[7, 1.1], [11, 1.45], [16, 1.8]].map(([damage, time]) => `滑铲留火道，每跳 ${damage} 伤，持续 ${time} 秒。`) },
    thunder_parry: { school: "thunder", category: "skill", maxLevel: 3, icon: "⚡", title: "雷光弹反",
      tiers: ["弹反落雷 1 道，34 伤。", "弹反落雷 1 道，52 伤。", "弹反落雷 2 道，每道 72 伤。"] },
    sakura_burst: { school: "sakura", category: "skill", maxLevel: 3, icon: "🌸", title: "樱吹雪",
      tiers: [1, 2, 3].map(n => `一闪装满弹匣后，下一次射击额外发出 ${n} 路樱色齐射。`) },
    double_dash: { school: "general", category: "skill", maxLevel: 2, icon: "🌀", title: "燕返步",
      tiers: ["一闪冷却 −12%，一闪击杀削减 65% 剩余冷却。", "一闪冷却 −12%，一闪击杀削减 65% 剩余冷却，充能上限 +1。"] },
    soul_mark: { school: "edge", category: "skill", maxLevel: 3, icon: "🗡", title: "追魂印记",
      tiers: [28, 42, 58].map(n => `武器命中叠印，一闪引爆一层，造成 ${n} 伤。`) },
    frost_blade: { school: "sakura", category: "skill", maxLevel: 3, icon: "❄", title: "寒霜斩",
      tiers: [[.8, 10], [1.15, 18], [1.5, 26]].map(([time, bonus]) => `一闪和弹反冻结附近敌人 ${time} 秒，冻结敌人承伤 +${bonus}%。`) },
    parry_shield: { school: "thunder", category: "skill", maxLevel: 2, icon: "🛡", title: "见切护体",
      tiers: ["累计弹反 2 次补 1 格护盾。", "每次弹反补 1 格护盾。"] },
    blood_edge: { school: "general", category: "skill", maxLevel: 3, icon: "🩸", title: "嗜血刀意",
      tiers: [9, 7, 5].map(n => `每连杀 ${n} 名妖魔补 1 格护盾，受击清空连杀。`) },
    chain_blast: { school: "flame", category: "skill", maxLevel: 3, icon: "💣", title: "连锁爆破",
      tiers: [[25, 26], [38, 36], [50, 48]].map(([chance, damage]) => `击杀有 ${chance}% 概率爆裂，造成 ${damage} 伤并击退。`) },
    wind_step: { school: "sakura", category: "skill", maxLevel: 3, icon: "🍃", title: "疾风残影",
      tiers: [[14, 12], [22, 18], [30, 25]].map(([move, fire]) => `一闪结束后 1.6 秒内移速 +${move}%，射速 +${fire}%。`) },
    geta: { school: "sakura", category: "relic", maxLevel: 2, icon: "🩴", title: "疾风木屐",
      tiers: ["移速 +10%。", "移速 +18%。"] },
    bell: { school: "thunder", category: "relic", maxLevel: 2, icon: "🔔", title: "破魔铜铃",
      tiers: [4, 8].map(n => `弹反半径 +${n} px，弹反额外获得 ${n} 剑意。`) },
    gourd: { school: "general", category: "relic", maxLevel: 2, icon: "🍶", title: "青瓷酒葫芦",
      tiers: [[25, 12], [45, 20]].map(([intent, fire]) => `生命不超过一半时，剑意获取 +${intent}%，射速 +${fire}%。`) },
    daruma: { school: "general", category: "relic", maxLevel: 1, icon: "🎎", title: "招财达摩",
      tiers: ["立即获得 2 次重随，进入每个新关卡时补 1 格护盾。"] },
    tinder: { school: "flame", category: "relic", maxLevel: 2, icon: "🧨", title: "火折子",
      tiers: [[25, 18], [50, 32]].map(([damage, radius]) => `火药桶与木车伤害 +${damage}%，爆炸半径 +${radius}%。`) },
    talisman: { school: "thunder", category: "relic", maxLevel: 2, icon: "📜", title: "御雷符",
      tiers: [1, 2].map(n => `机关冷却 −${n === 1 ? 25 : 45}%。樱风范围 +${40 * n}、伤害 +${14 * n}，铜柱多落雷 ${n} 道，见切延长 ${n === 1 ? "0.6" : "1.2"} 秒。`) },
    bracer: { school: "general", category: "relic", maxLevel: 2, icon: "🦾", title: "铁护腕",
      tiers: ["护盾自动恢复等待 −1.0 秒。", "护盾自动恢复等待 −1.9 秒。"] },
    omamori: { school: "sakura", category: "relic", maxLevel: 2, icon: "🎐", title: "樱花护符",
      tiers: [1, 2].map(n => `一闪起手释放 ${n} 枚追踪樱飞刃，每枚 22 伤，受增伤影响。`) },
    overcharge_clip: { school: "edge", category: "rune", maxLevel: 3, icon: "💥", title: "扩容铭",
      tiers: [1, 2, 3].map(n => `弹匣容量 +${25 * n}%（每级至少多 1 发），射速 +${8 * n}%。`) },
    quick_reload: { school: "edge", category: "rune", maxLevel: 3, icon: "🪶", title: "轻羽铭",
      tiers: ["装弹时间 −18%。", "装弹时间 −32%。", "装弹时间 −44%。"] },
    final_strike: { school: "edge", category: "rune", maxLevel: 2, icon: "🎯", title: "终弹决",
      tiers: ["弹匣最后一发伤害 +35%。", "弹匣最后一发伤害 +65%。"] },
    swift_bolt: { school: "edge", category: "rune", maxLevel: 2, icon: "🏹", title: "疾矢铭",
      tiers: ["武器弹速与射程 +16%。", "武器弹速与射程 +30%。"] },
    cursed_blade: { school: "edge", category: "cursed", maxLevel: 1, icon: "👹", title: "妖刀·村正",
      tiers: ["武器与一闪伤害 +28%，生命上限 −1（最低 1 格）。"] },
    glass_flash: { school: "thunder", category: "cursed", maxLevel: 1, icon: "⚔", title: "碎玉·极闪",
      tiers: ["护盾上限 −1，一闪冷却 −24%，剑意获取 +25%。"] },
    blood_pact: { school: "flame", category: "cursed", maxLevel: 1, icon: "🔥", title: "血祭·修罗",
      tiers: ["护盾恢复耗时 +65%，射速 +20%，每关开局自带 30 剑意，真·一闪伤害 +25%。"] },
    rice: { school: "general", category: "supply", maxLevel: 0, icon: "🍙", title: "饭团休整",
      tiers: ["立即恢复 1 格生命。"] },
    matcha: { school: "general", category: "supply", maxLevel: 0, icon: "🍵", title: "玉露抹茶",
      tiers: ["立即补满护盾，下一关开局额外获得 35 剑意。"] },
    whetstone: { school: "general", category: "supply", maxLevel: 0, icon: "🪨", title: "砥石磨刃",
      tiers: ["仅下一关武器与一闪伤害 +22%。"] }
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
