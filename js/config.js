window.Katana = window.Katana || {};

(() => {
  const K = window.Katana;
  K.view = { w: 960, h: 540 };
  K.playerRules = {
    health: 4, shields: 2, speed: 225, invulnerability: .8,
    shieldDelay: 4, shieldInterval: 2.5, reload: 1.1,
    dashCooldown: 1.8, dashDuration: .24, dashSpeed: 680, dashInvulnerability: .34,
    dashStep: 8, dashDamage: 26, parryDamage: 48, hitStop: .045
  };
  K.weapons = {
    kunai: { name: "🗡 苦无", info: "10 发 · 高速精准投射", clip: 10, interval: .145, speed: 760, damage: 17, radius: 3, range: 510, color: "#f4dfac" },
    slash: { name: "🌀 居合剑气", info: "6 发 · 宽弧穿透", clip: 6, interval: .32, speed: 520, damage: 32, radius: 19, range: 450, color: "#c8fff2" },
    fan: { name: "🪭 铁扇", info: "4 发 · 五针扇形齐射", clip: 4, interval: .33, speed: 795, damage: 13, radius: 2, range: 350, color: "#fac8bb" }
  };
  K.enemies = {
    ronin: { hp: 44, speed: 107, r: 13, color: "#c45555" },
    archer: { hp: 46, speed: 90, r: 12, color: "#d39362" },
    oni_bomb: { hp: 60, speed: 125, r: 15, color: "#df4e41" },
    mage: { hp: 62, speed: 80, r: 14, color: "#a578c4" },
    boss: { hp: 920, speed: 95, r: 31, color: "#e34f45" }
  };
  K.waves = [
    { ronin: 8, archer: 2 },
    { ronin: 7, archer: 3, oni_bomb: 2 },
    { ronin: 7, archer: 3, oni_bomb: 2, mage: 2 },
    { ronin: 7, archer: 3, oni_bomb: 3, mage: 3 },
    { ronin: 7, archer: 4, oni_bomb: 3, mage: 4 },
    { ronin: 4, archer: 2, oni_bomb: 2, mage: 2, boss: 1 }
  ];
  K.blessings = {
    flame_dash: { name: "🔥 烈焰一闪", info: "滑铲留下燃烧火道" },
    thunder_parry: { name: "⚡ 雷光弹反", info: "弹反时额外落下一道天雷" },
    sakura_burst: { name: "🌸 樱吹雪", info: "一闪装满后，下一击向三路分裂" },
    double_dash: { name: "🌀 双重一闪", info: "一闪最多储存两层充能" },
    soul_mark: { name: "🗡 追魂印记", info: "武器叠印，一闪引爆造成 55 伤害" },
    frost_blade: { name: "❄ 寒霜斩", info: "一闪和弹反冻结附近敌人 1.4 秒" },
    parry_shield: { name: "🛡 见切护体", info: "成功弹反立即补一格盾" },
    overcharge_clip: { name: "💥 瞬装秘术", info: "弹匣容量翻倍，射速提升 25%" },
    rice: { name: "🍙 饭团休整", info: "立即恢复一格生命" }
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
