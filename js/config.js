window.Katana = window.Katana || {};

(() => {
  const K = window.Katana;
  K.view = { w: 960, h: 540 };
  K.playerRules = {
    speed: 225, invulnerability: .8,
    shieldDelay: 6, shieldInterval: 2.5, reload: 1.1,
    dashCooldown: 1.8, dashDuration: .24, dashSpeed: 680, dashInvulnerability: .34,
    dashStep: 8, dashDamage: 26, parryDamage: 48, hitStop: .045
  };
  K.difficulties = {
    ronin: { name: "浪人", health: 4, shields: 2, enemyHp: 1, enemySpeed: 1, tempo: 1 },
    shura: { name: "修罗", health: 3, shields: 1, enemyHp: 1.25, enemySpeed: 1.12, tempo: 1.18 }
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
    miniboss: { hp: 760, speed: 148, r: 23, color: "#7f5bd4" },
    boss: { hp: 1850, speed: 95, r: 31, color: "#e34f45" }
  };
  K.waves = [
    [
      { ronin: 7, archer: 1 },
      { ronin: 6, archer: 2 },
      { ronin: 5, archer: 3 }
    ],
    [
      { ronin: 6, archer: 2, shield_oni: 1 },
      { ronin: 5, archer: 2, oni_bomb: 2, shield_oni: 1 },
      { ronin: 4, archer: 3, oni_bomb: 2, shield_oni: 2 }
    ],
    [
      { ronin: 5, archer: 2, oni_bomb: 1, mage: 1, shield_oni: 1, shadow_ninja: 1 },
      { ronin: 4, archer: 2, oni_bomb: 2, mage: 1, shield_oni: 1, shadow_ninja: 1 },
      { ronin: 2, archer: 2, shadow_ninja: 1, miniboss: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 1, shield_oni: 1, shadow_ninja: 1 },
      { ronin: 4, archer: 2, oni_bomb: 2, mage: 2, shield_oni: 1, shadow_ninja: 2 },
      { ronin: 3, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 1 }
    ],
    [
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 1, shadow_ninja: 2 },
      { ronin: 4, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2 },
      { ronin: 2, archer: 3, oni_bomb: 2, mage: 2, shield_oni: 2, shadow_ninja: 2, elite: 2 }
    ],
    [{ ronin: 2, archer: 1, shield_oni: 1, boss: 1 }]
  ];
  K.blessings = {
    flame_dash: { icon: "🔥", title: "烈焰一闪", info: "滑铲留下燃烧火道" },
    thunder_parry: { icon: "⚡", title: "雷光弹反", info: "弹反时额外落下一道天雷" },
    sakura_burst: { icon: "🌸", title: "樱吹雪", info: "一闪装满后，下一击向三路分裂" },
    double_dash: { icon: "🌀", title: "双重一闪", info: "一闪最多储存两层充能" },
    soul_mark: { icon: "🗡", title: "追魂印记", info: "武器叠印，一闪引爆造成 55 伤害" },
    frost_blade: { icon: "❄", title: "寒霜斩", info: "一闪和弹反冻结附近敌人 1.4 秒" },
    parry_shield: { icon: "🛡", title: "见切护体", info: "成功弹反立即补一格盾" },
    overcharge_clip: { icon: "💥", title: "瞬装秘术", info: "弹匣容量翻倍，射速提升 25%" },
    blood_edge: { icon: "🩸", title: "嗜血刀意", info: "每连续击杀 6 名妖魔补一格盾，受击清空连杀" },
    chain_blast: { icon: "💣", title: "连锁爆破", info: "击杀有 45% 概率引发 82px 爆裂，造成 42 伤害并击退" },
    rice: { icon: "🍙", title: "饭团休整", info: "立即恢复一格生命" },
    cursed_blade: { icon: "👹", title: "妖刀·村正", info: "武器与一闪伤害 +45%，但生命上限 −1（最低保留 1 格）", cursed: true },
    glass_flash: { icon: "⚔", title: "碎玉·极闪", info: "护盾上限 −1，一闪冷却缩短 35%，剑意获取 +40%", cursed: true },
    blood_pact: { icon: "🔥", title: "血祭·修罗", info: "护盾恢复时间翻倍，射速 +30%，每关开局自带 40 剑意且真·一闪伤害 +35%", cursed: true }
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
