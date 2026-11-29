(() => {
  const K = window.Katana;
  const halfW = 640;
  const halfH = 360;
  const stages = [{
    name: "暮樱庭", act: "第一幕", boss: "hime", mechanism: "sakura_lantern", particles: "petals",
    ground: ["#090b10", "#0f1218", "#141821", "#11151c", "#ffffff07"],
    border: ["#39252b", "#a74143", "#bb8652", "#d28862"], pattern: "#803b362c",
    screen: ["#613e35", "#a26c50", "#e9bd7b", "#a06e55", "#80513d", "#f2c582aa"]
  }, {
    name: "雷雨院", act: "第二幕", boss: "miniboss", mechanism: "lamp", particles: "rain",
    ground: ["#080f1a", "#101e29", "#203440", "#182a37", "#a4e4ff1c"],
    border: ["#182941", "#3f5585", "#6284b9", "#80b3d8"], pattern: "#78a8e135",
    screen: ["#27365f", "#374676", "#8bbbe5", "#3e5184", "#35467a", "#acdbffbb"]
  }, {
    name: "赤月阵", act: "第三幕", boss: "boss", mechanism: "shrine", particles: "embers",
    ground: ["#180b12", "#211019", "#321721", "#29131d", "#ef9b7510"],
    border: ["#3c1926", "#a83d3b", "#cc8150", "#ef8b58"], pattern: "#be403d58",
    screen: ["#672a35", "#812d3d", "#e48451", "#8f313c", "#6c2638", "#ffc47bdb"]
  }, {
    name: "雪夜天守", act: "第四幕", boss: "sword_saint", mechanism: "brazier", particles: "snow",
    ground: ["#080f1a", "#172a3b", "#273f52", "#203547", "#b8e2ff26"],
    border: ["#1b3047", "#4f7795", "#92bdd2", "#cceafa"], pattern: "#a8d9f568",
    screen: ["#456281", "#779db7", "#e3f5ff", "#91bcda", "#53758f", "#e0f5ffdc"]
  }, {
    name: "红月彼岸", act: "第五幕", boss: "crimson_moon", mechanism: "moon_mirror", particles: "eclipse",
    ground: ["#0c0814", "#140e20", "#24172f", "#1a1125", "#d8a3f017"],
    border: ["#2b142b", "#81364b", "#bd765c", "#e7aa71"], pattern: "#c74a674f",
    screen: ["#432332", "#612934", "#d78d55", "#792f44", "#592235", "#ffbe8199"]
  }];
  const rect = (x, y, w, h) => ({ x, y, w, h });
  const corners = (w, h) => [-halfW, halfW - w].flatMap(x =>
    [-halfH, halfH - h].map(y => rect(x, y, w, h)));
  const bridges = [-224, 88].map(y => rect(-72, y, 144, 136));
  const layouts = {
    cross: {
      layoutName: "十字社殿", walls: corners(210, 120),
      screens: [rect(-276, -118, 100, 26), rect(176, 92, 100, 26)],
      spawnAnchors: [[-480, -150], [480, 150], [-320, 225], [320, -225], [0, 270], [0, -270]],
      mechanismSlots: [[-564, 0], [564, 0]], totemSlots: [[-350, 0], [350, 0], [0, 245]]
    },
    ring: {
      layoutName: "回字水庭", waters: [rect(-120, -75, 240, 150)], playerSpawn: [-280, 0],
      screens: [rect(-215, -154, 124, 25), rect(91, 129, 124, 25),
        rect(-407, 42, 26, 109), rect(381, -151, 26, 109)],
      spawnAnchors: [[-480, -190], [-480, 195], [-145, 230], [145, -230], [320, 190], [490, 0]],
      mechanismSlots: [[-535, -24], [535, 24]], totemSlots: [[0, -210], [0, 215], [305, 0]]
    },
    twin_bridge: {
      layoutName: "双桥分庭", waters: [rect(-72, -360, 144, 136), rect(-72, -88, 144, 176),
        rect(-72, 224, 144, 136)], playerSpawn: [-225, 0],
      screens: [rect(-350, -83, 24, 136), rect(326, -53, 24, 136)],
      spawnAnchors: [[-480, -220], [-480, 240], [-140, 120], [155, -120], [420, -200], [535, 180]],
      mechanismSlots: [[-515, -110], [430, 110]], totemSlots: [[-215, -220], [210, 0], [210, 220]]
    },
    gallery: {
      layoutName: "狭长御道", walls: [rect(-640, -360, 1280, 105), rect(-640, 255, 1280, 105)],
      screens: [-440, -60, 320].flatMap(x => [-200, 169].map(y => rect(x, y, 120, 31))),
      spawnAnchors: [[-485, -95], [-485, 90], [-250, 120], [250, -125], [470, -85], [470, 105]],
      mechanismSlots: [[-548, 0], [548, 0]], totemSlots: [[-330, 0], [330, 0], [40, -100]]
    },
    stepped: {
      layoutName: "错落折庭", walls: [rect(-640, -360, 310, 145), rect(330, 215, 310, 145)],
      screens: [rect(-266, -195, 118, 29), rect(148, 166, 118, 29)],
      spawnAnchors: [[-510, -140], [-240, 240], [-180, -255], [200, 248], [430, 140], [480, -230]],
      mechanismSlots: [[-480, 90], [480, -90]], totemSlots: [[-345, 35], [345, -35], [55, 238]]
    },
    octagon: {
      layoutName: "八角决战大殿", walls: [...corners(195, 36), ...corners(146, 72), ...corners(97, 108), ...corners(48, 144)],
      screens: [rect(-427, -190, 116, 28), rect(311, 162, 116, 28)],
      bossSpawn: [0, -252],
      spawnAnchors: [[-505, -125], [-505, 155], [-240, 260], [240, -260], [505, -155], [505, 125]],
      mechanismSlots: [[-552, -25], [552, 25]], totemSlots: [[-350, 0], [350, 0], [0, 230]]
    }
  };
  const normalLayouts = ["cross", "ring", "twin_bridge", "gallery", "stepped"];
  let stage;

  const starAltar = { ...layouts.octagon, layoutName: "妖月星坛",
    screens: [rect(-418, -184, 84, 29), rect(334, 155, 84, 29),
      rect(-438, 138, 28, 64), rect(410, -202, 28, 64)],
    mechanismSlots: [[-300, 32], [300, -32]]
  };

  function layoutFor(wave, alternative = 0) {
    if (K.waveMode(wave) === "boss") return "octagon";
    return normalLayouts[(wave - 1 - Math.floor(wave / 3) + alternative) % normalLayouts.length];
  }

  function preview(wave, layoutKey = layoutFor(wave)) {
    const act = K.stageIndex(wave);
    const layout = act === 4 && layoutKey === "octagon" ? starAltar : layouts[layoutKey];
    return { ...layout, name: stages[act].name };
  }

  function setStage(wave, layoutKey = layoutFor(wave)) {
    const act = K.stageIndex(wave);
    const layout = preview(wave, layoutKey);
    const { walls = [], waters = [], playerSpawn = [0, 0] } = layout;
    const solids = [...layout.screens, ...walls];
    stage = { ...stages[act], ...layout, layoutKey, walls, waters, solids,
      terrain: [...solids, ...waters], playerSpawn, waterColor: ["#442e4a", "#184354", "#53263b", "#32617b", "#412343"][act] };
    const reserved = [playerSpawn, ...layout.mechanismSlots, ...layout.totemSlots, ...layout.spawnAnchors];
    if (layout.bossSpawn) reserved.push(layout.bossSpawn);
    const slots = [];
    for (const y of [-280, 280, -120, 120, 0]) {
      for (const x of [-540, 540, -420, 420, -300, 300, -180, 180, 0]) {
        if (circleClear(x, y, 24) && reserved.every(([px, py]) => Math.hypot(x - px, y - py) >= 58)) slots.push([x, y]);
      }
    }
    stage.barrelSlots = slots.slice(0, 6);
    stage.cartSlots = slots.slice(6, 12);
    stage.openFloor = openFloor(walls);
    stage.trapSlots = trapSlots(wave, [...reserved, ...stage.barrelSlots, ...stage.cartSlots]);
    stage.detailSlots = [];
    for (const x of [-545, -465, -370, -245, -95, 95, 245, 370, 465, 545]) {
      for (const y of [-294, -146, 142, 292]) {
        if (circleClear(x, y, 26)) stage.detailSlots.push([x, y]);
      }
    }
    return stage;
  }
  setStage(1);

  function openFloor(walls) {
    const xs = [...new Set([-halfW, halfW, ...walls.flatMap(w => [w.x, w.x + w.w])])].sort((a, b) => a - b);
    const ys = [...new Set([-halfH, halfH, ...walls.flatMap(w => [w.y, w.y + w.h])])].sort((a, b) => a - b);
    const floor = [];
    for (let row = 1; row < ys.length; row++) {
      let run = null;
      for (let col = 1; col < xs.length; col++) {
        const x = xs[col - 1], y = ys[row - 1];
        const w = xs[col] - x, h = ys[row] - y;
        if (walls.some(wall => x >= wall.x && x < wall.x + wall.w && y >= wall.y && y < wall.y + wall.h)) {
          run = null;
        } else if (run) run.w += w;
        else {
          run = rect(x, y, w, h);
          floor.push(run);
        }
      }
    }
    return floor;
  }

  function clipOpen(ctx) {
    ctx.beginPath();
    for (const r of stage.openFloor) ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
  }

  function trapSlots(wave, reserved) {
    const spots = [];
    const points = [];
    if (stage.layoutKey === "twin_bridge") points.push([0, -156], [0, 156]);
    for (let y = -300; y <= 300; y += 60) {
      for (let x = -570; x <= 570; x += 60) points.push([x, y]);
    }
    const rng = K.createRng(Math.imul(wave, 0x51ed270b));
    const ranked = points.map((point, i) => ({ point, rank: (stage.layoutKey === "twin_bridge" && i < 2 ? -1 : 0) + rng() }));
    ranked.sort((a, b) => a.rank - b.rank);
    for (const { point } of ranked) {
      const [x, y] = point;
      if (!circleClear(x, y, 36) || reserved.some(([px, py]) => Math.hypot(x - px, y - py) < 65) ||
          spots.some(([px, py]) => Math.hypot(x - px, y - py) < 100)) continue;
      spots.push(point);
      if (spots.length === 7) break;
    }
    return spots;
  }

  function rectHit(ax, ay, bx, by, r, padX, padY = padX) {
    const dx = bx - ax;
    const dy = by - ay;
    let near = 0;
    let far = 1;
    for (let axis = 0; axis < 2; axis++) {
      const p = axis ? ay : ax;
      const d = axis ? dy : dx;
      const pad = axis ? padY : padX;
      const low = (axis ? r.y : r.x) - pad;
      const high = (axis ? r.y + r.h : r.x + r.w) + pad;
      if (d === 0) {
        if (p < low || p > high) return Infinity;
        continue;
      }
      const a = (low - p) / d;
      const b = (high - p) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return Infinity;
    }
    return near;
  }

  function trace(ax, ay, bx, by, pad = 0, reflected = false) {
    let hit = 1;
    for (const screen of reflected ? stage.walls : stage.solids) hit = Math.min(hit, rectHit(ax, ay, bx, by, screen, pad));
    return hit;
  }

  function circleClear(x, y, radius, terrain = stage.terrain) {
    if (Math.abs(x) > halfW - radius || Math.abs(y) > halfH - radius) return false;
    for (const s of terrain) {
      const dx = x - K.clamp(x, s.x, s.x + s.w);
      const dy = y - K.clamp(y, s.y, s.y + s.h);
      if (dx * dx + dy * dy < radius * radius) return false;
    }
    return true;
  }

  function bodyTrace(ax, ay, bx, by, radius, terrain = stage.terrain) {
    const pad = radius - 1e-7;
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    let hit = 1;
    for (const screen of terrain) {
      if (rectHit(ax, ay, bx, by, screen, pad) >= hit) continue;
      hit = Math.min(hit, rectHit(ax, ay, bx, by, screen, pad, 0), rectHit(ax, ay, bx, by, screen, 0, pad));
      if (!hit || !length) continue;
      for (const x of [screen.x, screen.x + screen.w]) {
        for (const y of [screen.y, screen.y + screen.h]) {
          const ox = ax - x;
          const oy = ay - y;
          const offset = ox * ox + oy * oy - pad * pad;
          const dot = ox * dx + oy * dy;
          const discriminant = dot * dot - length * offset;
          if (offset < 0) hit = 0;
          else if (dot < 0 && discriminant > 0) hit = Math.min(hit, (-dot - Math.sqrt(discriminant)) / length);
        }
      }
    }
    return hit;
  }

  function rushLimit(body, dx, dy, terrain = stage.terrain) {
    const wallX = dx ? (Math.sign(dx) * (halfW - body.r) - body.x) / dx : 1;
    const wallY = dy ? (Math.sign(dy) * (halfH - body.r) - body.y) / dy : 1;
    const limit = Math.max(0, Math.min(1, wallX, wallY));
    return limit * bodyTrace(body.x, body.y, body.x + dx * limit, body.y + dy * limit, body.r, terrain);
  }

  function sweep(body, dx, dy) {
    return slide(body, dx, dy, rushLimit(body, dx, dy));
  }

  function slide(body, dx, dy, limit) {
    const fraction = limit < 1 ? Math.max(0, limit - 1e-5 / Math.hypot(dx, dy)) : 1;
    const x = body.x + dx * fraction;
    const y = body.y + dy * fraction;
    if (!circleClear(x, y, body.r)) return false;
    body.x = x;
    body.y = y;
    return limit === 1;
  }

  function move(body, dx, dy) {
    const limit = rushLimit(body, dx, dy);
    if (slide(body, dx, dy, limit)) return true;
    // Keep moving along the bank or wall when one axis is blocked.
    sweep(body, dx * (1 - limit), 0);
    sweep(body, 0, dy * (1 - limit));
    return false;
  }

  function dashDistance(body, dx, dy, distance, landingExtension = 125) {
    const max = distance + landingExtension;
    const limit = rushLimit(body, dx * max, dy * max, stage.solids);
    const end = limit === 1 ? distance : Math.min(distance, Math.max(0, limit * max - 1e-4));
    const clear = d => circleClear(body.x + dx * d, body.y + dy * d, body.r);
    if (clear(end)) return end;
    const far = limit * max - 1e-4;
    for (let d = end + 2; d < far; d += 2) if (clear(d)) return d;
    if (far > end && clear(far)) return far;
    for (let d = end - 2; d > 0; d -= 2) if (clear(d)) return d;
    return 0;
  }

  function projectPoint(x, y, radius, terrain) {
    const inset = radius + 1e-3;
    const px = K.clamp(x, -halfW + inset, halfW - inset);
    const py = K.clamp(y, -halfH + inset, halfH - inset);
    if (circleClear(px, py, radius, terrain)) return { x: px, y: py };
    const xs = [px], ys = [py];
    for (const obstacle of terrain) {
      xs.push(obstacle.x - inset, obstacle.x + obstacle.w + inset);
      ys.push(obstacle.y - inset, obstacle.y + obstacle.h + inset);
    }
    let best = Infinity, point;
    for (const cx of xs) {
      for (const cy of ys) {
        const distance = (cx - x) ** 2 + (cy - y) ** 2;
        if (distance >= best || !circleClear(cx, cy, radius, terrain)) continue;
        best = distance;
        point = { x: cx, y: cy };
      }
    }
    return point;
  }

  function groundPoint(x, y, radius = 0) {
    return radius ? projectPoint(x, y, radius, stage.terrain) : projectPoint(x, y, 4, stage.walls);
  }

  function fissureReach(body, dx, dy) {
    return rushLimit(body, dx, dy, stage.solids);
  }

  function route(body, target) {
    const clear = (from, to) => bodyTrace(from.x, from.y, to.x, to.y, body.r) === 1;
    if (Math.abs(target.x) <= halfW - body.r && Math.abs(target.y) <= halfH - body.r && clear(body, target)) return target;
    const goal = circleClear(target.x, target.y, body.r) ? target
      : projectPoint(target.x, target.y, body.r, stage.terrain);
    if (goal !== target && clear(body, goal)) return goal;
    const pad = body.r + 6;
    const nodes = [{ point: goal, cost: Infinity }];
    for (const screen of stage.terrain) {
      for (const x of [screen.x - pad, screen.x + screen.w + pad]) {
        for (const y of [screen.y - pad, screen.y + screen.h + pad]) {
          if (!circleClear(x, y, body.r)) continue;
          const point = { x, y };
          if (K.dist(body, point) <= 2) continue;
          nodes.push({ point, cost: Infinity });
        }
      }
    }
    let current = { point: body, cost: 0, first: null };
    while (current.point !== goal) {
      let next;
      let best = Infinity;
      for (const node of nodes) {
        if (node.done) continue;
        const cost = current.cost + K.dist(current.point, node.point);
        if (cost < node.cost && clear(current.point, node.point)) {
          node.cost = cost;
          node.first = current.first || node.point;
        }
        const estimate = node.cost + K.dist(node.point, goal);
        if (estimate < best) {
          best = estimate;
          next = node;
        }
      }
      if (!next) return body;
      next.done = true;
      current = next;
    }
    return current.first;
  }

  function prop(type, [x, y], r, mechanism = false) {
    const hp = type === "curse_lantern" ? 72 : type === "cursed_urn" ? 26 : type === "barrel" ? 24 : 1;
    return { type, x, y, r, mechanism, hp, maxHp: hp, alive: true,
      cooldown: 0, moving: false, vx: 0, vy: 0, hit: new Set() };
  }

  function props(wave) {
    const { barrelSlots, cartSlots } = stage;
    const objects = [];
    const offset = wave - 1;
    for (let i = 0; i < 2; i++) objects.push(prop("barrel", barrelSlots[(offset + i * 2) % 6], 15));
    objects.push(prop("cart", cartSlots[offset % 6], 20));
    if (wave === 12 || wave === K.waves.length) objects.push(prop("cart", cartSlots[(offset + 3) % 6], 20));
    for (const point of stage.mechanismSlots) objects.push(prop(stage.mechanism, point, 17, true));
    const spikes = K.waveMode(wave) === "boss" ? 3 : 2;
    const lanterns = wave === 1 ? 1 : 2;
    for (let i = 0; i < spikes; i++) {
      const spike = prop("spike_trap", stage.trapSlots[i], 34);
      spike.cycle = i * .56;
      objects.push(spike);
    }
    for (let i = 0; i < lanterns; i++) {
      const lantern = prop("curse_lantern", stage.trapSlots[3 + i], 18);
      lantern.pulse = 2.4 + i * .85;
      objects.push(lantern);
    }
    for (let i = 0; i < 2; i++) objects.push(prop("cursed_urn", stage.trapSlots[5 + i], 16));
    return objects;
  }

  function reinforce(objects, player, preferCart, enemies) {
    const barrels = objects.filter(p => p.alive && p.type === "barrel").length;
    const carts = objects.filter(p => p.alive && p.type === "cart").length;
    if (barrels >= 3 && carts >= 2) return null;
    const cart = carts < 2 && (preferCart || barrels >= 3);
    const slots = cart ? stage.cartSlots : stage.barrelSlots;
    const r = cart ? 20 : 15;
    let distance = Infinity;
    let slot = null;
    for (const point of slots) {
      const [x, y] = point;
      const d = Math.hypot(player.x - x, player.y - y);
      if (d < r + player.r + 8 || d >= distance) continue;
      if (enemies.some(e => e.hp > 0 && Math.hypot(e.x - x, e.y - y) < e.r + r + 4)) continue;
      if (objects.some(p => p.alive && Math.hypot(p.x - x, p.y - y) < p.r + r + 4)) continue;
      distance = d;
      slot = point;
    }
    if (slot) {
      const object = prop(cart ? "cart" : "barrel", slot, r);
      objects.push(object);
      return object;
    }
    return null;
  }

  function floor(ctx, camera, time) {
    const { w, h } = K.view;
    const { ground, border, pattern, particles } = stage;
    ctx.fillStyle = ground[0];
    ctx.fillRect(camera.x, camera.y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-halfW, -halfH, halfW * 2, halfH * 2);
    ctx.clip();
    ctx.fillStyle = ground[1];
    ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
    for (let row = Math.floor(camera.y / 34); row <= (camera.y + h) / 34; row++) {
      const ox = Math.abs(row % 2) * 32;
      for (let col = Math.floor((camera.x - ox) / 64); col <= (camera.x + w - ox) / 64; col++) {
        const x = col * 64 + ox;
        const y = row * 34;
        ctx.fillStyle = (row * row + col * col + row * col) % 5 < 2 ? ground[2] : ground[3];
        ctx.fillRect(x + 1, y + 1, 62, 32);
        ctx.fillStyle = ground[4];
        ctx.fillRect(x + 5, y + 2, 52, 1);
      }
    }
    if (particles === "embers") {
      const moon = ctx.createRadialGradient(0, 0, 10, 0, 0, 166);
      moon.addColorStop(0, "#ad30384d");
      moon.addColorStop(1, "#ad303806");
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(0, 0, 166, 0, Math.PI * 2);
      ctx.fill();
    }
    if (particles === "eclipse") {
      const halo = ctx.createRadialGradient(0, 0, 76, 0, 0, 226);
      halo.addColorStop(0, "#140815aa");
      halo.addColorStop(.42, "#a325477d");
      halo.addColorStop(1, "#ab264400");
      ctx.fillStyle = halo;
      ctx.fillRect(-226, -226, 452, 452);
      ctx.strokeStyle = "#e47a627a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 178, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(178, 0);
        ctx.lineTo(199, -10);
        ctx.lineTo(216, 0);
        ctx.lineTo(199, 10);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.strokeStyle = pattern;
    ctx.lineWidth = 2;
    for (const r of [92, 154, 166]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (particles === "snow") {
      const iceMoon = ctx.createRadialGradient(0, 0, 18, 0, 0, 165);
      iceMoon.addColorStop(0, "#b3dbf448");
      iceMoon.addColorStop(1, "#88c6ff00");
      ctx.fillStyle = iceMoon;
      ctx.fillRect(-166, -166, 332, 332);
      ctx.beginPath();
      ctx.arc(-13, 0, 53, -.96, .96, true);
      ctx.quadraticCurveTo(-9, 0, 17, -43);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(96, 0);
        ctx.lineTo(150, 0);
        ctx.moveTo(118, -11);
        ctx.lineTo(132, 0);
        ctx.lineTo(118, 11);
        ctx.stroke();
      }
    }
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-75, -75, 150, 150);
    ctx.strokeRect(-82, -82, 164, 164);
    ctx.restore();
    ctx.strokeStyle = border[0];
    ctx.lineWidth = 15;
    ctx.strokeRect(-halfW - 5, -halfH - 5, halfW * 2 + 10, halfH * 2 + 10);
    ctx.strokeStyle = border[1];
    ctx.lineWidth = 4;
    ctx.strokeRect(-halfW + 2, -halfH + 2, halfW * 2 - 4, halfH * 2 - 4);
    ctx.strokeStyle = border[2];
    ctx.lineWidth = 1;
    ctx.strokeRect(-halfW + 8, -halfH + 8, halfW * 2 - 16, halfH * 2 - 16);
    ctx.fillStyle = border[3];
    for (let x = -672; x <= 672; x += 96) {
      ctx.fillRect(x - 3, -halfH + 4, 6, 11);
      ctx.fillRect(x - 3, halfH - 15, 6, 11);
    }
    for (let y = -384; y <= 384; y += 96) {
      ctx.fillRect(-halfW + 4, y - 3, 11, 6);
      ctx.fillRect(halfW - 15, y - 3, 11, 6);
    }
    if (particles === "rain") {
      ctx.strokeStyle = "#9ed8ff55";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 116; i++) {
        const x = (i * 179 + time * 205) % 1430 - 715;
        const y = (i * 137 + time * (515 + i % 9 * 17)) % 906 - 453;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y + 15 + i % 6);
      }
      ctx.stroke();
      const flash = time % 8.3;
      if (flash < .24) {
        ctx.fillStyle = flash < .075 ? "#b4d8ff25" : flash > .13 ? "#a4baff16" : "#a4baff08";
        ctx.fillRect(camera.x, camera.y, w, h);
      }
      return;
    }
    if (particles === "embers" || particles === "eclipse") {
      for (let i = 0; i < 52; i++) {
        const x = (i * 179 + time * 13) % 1430 - 715 + Math.sin(time + i) * 14;
        const y = 453 - (i * 137 + time * (24 + i % 13)) % 906;
        ctx.fillStyle = i % 4 ? (particles === "eclipse" ? "#ff537eb0" : "#ef5a4488") : "#ffc478cc";
        ctx.fillRect(x, y, 1 + i % 3, 1 + i % 2);
      }
      return;
    }
    if (particles === "snow") {
      for (let i = 0; i < 136; i++) {
        const x = (i * 179 + time * (28 + i % 15)) % 1430 - 715 + Math.sin(time * 2 + i) * 7;
        const y = (i * 137 + time * (46 + i % 23)) % 906 - 453;
        ctx.fillStyle = i % 4 ? "#e0f4ff94" : "#f5fcfff0";
        ctx.beginPath();
        ctx.ellipse(x, y, 1 + (i % 4) * .55, .7 + (i % 3) * .45, 1, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    for (let i = 0; i < 42; i++) {
      const x = ((i * 179 + time * (9 + i % 7)) % 1430) - 715;
      const y = ((i * 137 + time * (15 + i % 9)) % 906) - 453;
      ctx.fillStyle = i % 4 ? "#dc6a8a60" : "#ffabc598";
      ctx.beginPath();
      ctx.ellipse(x, y, 3 + i % 2, 1.4, time * .9 + i, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function floorDetails(ctx, time) {
    const { particles, detailSlots } = stage;
    for (const [i, [x, y]] of detailSlots.entries()) {
      ctx.save();
      ctx.translate(x, y);
      if (particles === "petals") {
        if (i % 5 === 0) stoneLantern(ctx, false);
        else {
          ctx.fillStyle = "#88817b42";
          for (let n = -1; n <= 1; n++) {
            ctx.beginPath();
            ctx.ellipse(n * 17, (n % 2) * 5, 9, 5.5, n * .25, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (particles === "rain") {
        ctx.fillStyle = "#78a9c326";
        ctx.beginPath();
        ctx.ellipse(0, 2, 20 + i % 5, 5, -.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#d2eeff44";
        ctx.beginPath();
        ctx.moveTo(-12, 1);
        ctx.lineTo(7 + Math.sin(time * 3 + i) * 4, -1);
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.rotate(-.4);
          ctx.fillStyle = "#080d18";
          ctx.fillRect(-2, -23, 3, 30);
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(21, -22);
          ctx.lineTo(13, -17);
          ctx.lineTo(18, -12);
          ctx.lineTo(0, -10);
          ctx.fill();
        }
      } else if (particles === "embers") {
        ctx.strokeStyle = "#dd54434b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-22, 9);
        ctx.lineTo(-11, 5);
        ctx.lineTo(-5, -5);
        ctx.lineTo(11, -3);
        ctx.lineTo(23, -11);
        ctx.moveTo(-5, -5);
        ctx.lineTo(-11, -12);
        ctx.stroke();
        if (i % 4 === 0) {
          ctx.rotate(i * .6);
          ctx.fillStyle = "#64282d";
          ctx.fillRect(-10, -7, 19, 16);
          ctx.fillStyle = "#9e4345";
          ctx.fillRect(-7, -8, 11, 3);
          ctx.fillStyle = "#ffc17b80";
          ctx.fillRect(12, -7 - Math.sin(time * 2 + i) * 5, 2, 2);
        }
      } else if (particles === "eclipse") {
        ctx.strokeStyle = "#a84f694f";
        ctx.beginPath();
        ctx.moveTo(-21, 8);
        ctx.lineTo(-6, -2);
        ctx.lineTo(4, 1);
        ctx.lineTo(19, -11);
        ctx.stroke();
        if (i % 4 === 0) {
          const lift = Math.sin(time * 2 + i) * 4;
          ctx.fillStyle = "#da9b6270";
          ctx.fillRect(10, -16 - lift, 3, 2);
        }
      } else if (i % 5 === 0) stoneLantern(ctx, true);
      else {
        ctx.strokeStyle = "#afc9dd37";
        ctx.beginPath();
        ctx.moveTo(-20, 10);
        ctx.lineTo(-6, -2);
        ctx.lineTo(6, -5);
        ctx.lineTo(21, -14);
        ctx.moveTo(-6, -2);
        ctx.lineTo(-13, -11);
        ctx.stroke();
        if (i % 3 === 0) {
          ctx.fillStyle = "#b3495ba8";
          for (const [bx, by] of [[-13, -11], [6, -5], [19, -14]]) {
            ctx.beginPath();
            ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
  }

  function stoneLantern(ctx, snowy) {
    ctx.fillStyle = "#0c1926";
    ctx.fillRect(-11, 4, 22, 5);
    ctx.fillStyle = snowy ? "#648293" : "#405459";
    ctx.fillRect(-4, -9, 8, 15);
    ctx.fillRect(-8, -15, 16, 8);
    ctx.fillStyle = snowy ? "#bad9e5" : "#769168";
    ctx.beginPath();
    ctx.moveTo(-12, -15);
    ctx.lineTo(0, -23);
    ctx.lineTo(12, -15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = snowy ? "#ffe0a4a6" : "#dfb47b70";
    ctx.fillRect(-3, -13, 6, 4);
  }

  function drawHazard(ctx, p, time) {
    if (p.type === "spike_trap") {
      const raised = p.cycle >= 3.38;
      const warning = p.cycle >= 2.6 && !raised;
      const pulse = Math.sin(p.cycle * 34);
      ctx.fillStyle = "#211b20d9";
      ctx.fillRect(-24, -24, 48, 48);
      ctx.strokeStyle = raised ? "#ff6b51" : warning ? (pulse > 0 ? "#ed5753" : "#9f3a40") : "#82674e";
      ctx.lineWidth = 2;
      ctx.strokeRect(-24, -24, 48, 48);
      for (const y of [-15, 0, 15]) {
        for (const x of [-15, 0, 15]) {
          ctx.fillStyle = "#71533d";
          ctx.fillRect(x - 3, y - 2, 6, 4);
          if (raised || warning) {
            ctx.fillStyle = raised ? "#ffd3a0" : "#c16756";
            ctx.beginPath();
            ctx.moveTo(x - 4, y + 3);
            ctx.lineTo(x + 1, y - (raised ? 14 : 4 + pulse * 1.5));
            ctx.lineTo(x + 4, y + 2);
            ctx.fill();
          }
        }
      }
      return;
    }
    const eye = p.type === "curse_lantern";
    ctx.fillStyle = eye ? "#30223d" : "#324038";
    ctx.beginPath();
    ctx.ellipse(0, 3, eye ? 14 : 15, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = eye ? "#bf7fe8" : "#9ac75e";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = eye ? "#d59cff" : "#b7e172";
    ctx.beginPath();
    ctx.ellipse(0, -5, eye ? 10 : 6, eye ? 4 : 8 + Math.sin(time * 8) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eye ? "#44234f" : "#805aab";
    ctx.fillRect(-1.5, -9, 3, 8);
    ctx.fillStyle = "#211926";
    ctx.fillRect(-17, -23, 34, 4);
    ctx.fillStyle = eye ? "#ce8cf0" : "#afd56b";
    ctx.fillRect(-17, -23, 34 * p.hp / p.maxHp, 4);
  }

  function terrainArt(ctx, time) {
    const { walls, waters, border, layoutKey, waterColor, particles } = stage;
    floorDetails(ctx, time);
    for (const { x, y, w, h } of waters) {
      ctx.fillStyle = "#0b101b";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = waterColor;
      ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
      ctx.strokeStyle = border[2];
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      ctx.strokeStyle = particles === "snow" ? "#b4e4f67c" : "#e2c0c653";
      for (let i = 0; i < 12; i++) {
        const px = x + 18 + i * 53 % (w - 36);
        const py = y + 14 + i * 41 % (h - 28);
        ctx.beginPath();
        ctx.moveTo(px - 10, py);
        if (particles === "snow") {
          ctx.lineTo(px, py - 7);
          ctx.lineTo(px + 3, py + 4);
          ctx.lineTo(px + 12, py - 4);
        } else {
          ctx.quadraticCurveTo(px, py + 6 * Math.sin(time * 2 + i), px + 10, py);
        }
        ctx.stroke();
        if (particles === "petals" && i % 3 === 0) {
          ctx.fillStyle = "#789662";
          ctx.beginPath();
          ctx.ellipse(px, py + 6, 8, 4, -.3, .3, 6);
          ctx.fill();
        }
      }
    }
    if (layoutKey === "twin_bridge") {
      for (const { x, y, w, h } of bridges) {
        ctx.fillStyle = "#79372c";
        ctx.fillRect(x - 12, y, w + 24, h);
        for (let n = x - 10; n <= x + w; n += 14) {
          ctx.fillStyle = "#ad5540";
          ctx.fillRect(n, y + 6, 11, h - 12);
        }
        for (const rail of [y + 2, y + h - 7]) {
          ctx.fillStyle = "#e98b57";
          ctx.fillRect(x - 15, rail, w + 30, 5);
          ctx.fillStyle = "#592830";
          for (let n = x - 12; n <= x + w + 12; n += 28) ctx.fillRect(n, rail - 4, 5, 12);
        }
        if (particles === "snow") {
          for (const sx of [x - 31, x + w + 31]) {
            ctx.save();
            ctx.translate(sx, y + 10);
            stoneLantern(ctx, true);
            ctx.restore();
          }
        }
      }
    }
    for (const { x, y, w, h } of walls) {
      ctx.fillStyle = "#080910";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#191821";
      ctx.fillRect(x + 4, y + 4, w - 8, h - 11);
      ctx.strokeStyle = "#34303a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let n = 13; n < w - 4; n += 16) {
        ctx.moveTo(x + n, y + 5);
        ctx.lineTo(x + n, y + h - 8);
      }
      ctx.stroke();
      ctx.strokeStyle = border[2];
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    }
    if (layoutKey === "octagon") {
      for (const inset of [0, 9]) {
        const w = 617 - inset, h = 337 - inset;
        const points = [[-421, -h], [421, -h], [w, -195], [w, 195],
          [421, h], [-421, h], [-w, 195], [-w, -195]];
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.strokeStyle = border[inset ? 2 : 1];
        ctx.lineWidth = inset ? 1 : 3;
        ctx.stroke();
      }
    }
  }

  function cover(ctx) {
    const palette = stage.screen;
    for (const s of stage.screens) {
      ctx.fillStyle = "#0007";
      ctx.fillRect(s.x + 5, s.y + 7, s.w, s.h);
      ctx.fillStyle = palette[0];
      ctx.fillRect(s.x, s.y, s.w, s.h);
      const glow = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
      glow.addColorStop(0, palette[1]);
      glow.addColorStop(.52, palette[2]);
      glow.addColorStop(1, palette[3]);
      ctx.fillStyle = glow;
      ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
      ctx.strokeStyle = palette[4];
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (s.w > s.h) {
        for (let n = 22; n < s.w - 5; n += 22) {
          ctx.moveTo(s.x + n, s.y + 4);
          ctx.lineTo(s.x + n, s.y + s.h - 4);
        }
        ctx.moveTo(s.x + 4, s.y + s.h / 2);
        ctx.lineTo(s.x + s.w - 4, s.y + s.h / 2);
      } else {
        for (let n = 20; n < s.h - 5; n += 20) {
          ctx.moveTo(s.x + 4, s.y + n);
          ctx.lineTo(s.x + s.w - 4, s.y + n);
        }
        ctx.moveTo(s.x + s.w / 2, s.y + 4);
        ctx.lineTo(s.x + s.w / 2, s.y + s.h - 4);
      }
      ctx.stroke();
      ctx.strokeStyle = palette[5];
      ctx.lineWidth = 1;
      ctx.strokeRect(s.x + .5, s.y + .5, s.w - 1, s.h - 1);
      if (stage.particles === "snow") {
        const horizontal = s.w > s.h;
        ctx.save();
        ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
        ctx.rotate(horizontal ? 0 : Math.PI / 2);
        const length = horizontal ? s.w : s.h;
        ctx.strokeStyle = "#f0fbffd4";
        ctx.beginPath();
        for (let x = -length / 2 + 13; x < length / 2 - 10; x += 19) {
          ctx.moveTo(x - 5, -6);
          ctx.lineTo(x + 4, 0);
          ctx.lineTo(x - 5, 6);
          ctx.moveTo(x - 8, 0);
          ctx.lineTo(x + 9, 0);
        }
        ctx.stroke();
        ctx.restore();
      } else if (stage.particles === "eclipse") {
        ctx.strokeStyle = "#ed9c65";
        for (const x of [s.x + 6, s.x + s.w - 12]) {
          ctx.fillStyle = "#963952";
          ctx.fillRect(x, s.y - 17, 8, 21);
          ctx.beginPath();
          ctx.moveTo(x, s.y - 17);
          ctx.lineTo(x + 4, s.y - 22);
          ctx.lineTo(x + 8, s.y - 17);
          ctx.lineTo(x + 4, s.y - 9);
          ctx.stroke();
        }
      } else if (stage.particles === "embers") {
        ctx.beginPath();
        for (let x = s.x + 22; x < s.x + s.w - 10; x += 22) {
          const y = s.y + s.h / 2;
          ctx.moveTo(x, y - 8);
          ctx.lineTo(x + 5, y);
          ctx.lineTo(x, y + 8);
          ctx.lineTo(x - 5, y);
          ctx.closePath();
        }
        ctx.stroke();
      }
    }
  }

  function objects(ctx, props, time) {
    for (const p of props) {
      if (!p.alive) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = "#0008";
      ctx.beginPath();
      ctx.ellipse(1, 8, p.r + 3, p.r * .59, 0, 0, Math.PI * 2);
      ctx.fill();
      if (p.type === "spike_trap" || p.type === "curse_lantern" || p.type === "cursed_urn") {
        drawHazard(ctx, p, time);
      } else if (p.type === "moon_mirror") {
        ctx.fillStyle = "#563347";
        ctx.fillRect(-6, 2, 12, 12);
        ctx.beginPath();
        ctx.ellipse(0, -7, 15, 18, -.18, 0, Math.PI * 2);
        ctx.fillStyle = p.cooldown ? "#412737" : "#ffd798";
        ctx.fill();
        ctx.strokeStyle = "#bd7654";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = p.cooldown ? "#6b4557" : "#fff5d2";
        ctx.fillRect(-5, -18, 3, 14);
      } else if (p.type === "barrel") {
        ctx.fillStyle = "#a44137";
        ctx.fillRect(-12, -12, 24, 23);
        ctx.fillStyle = "#d9875b";
        ctx.beginPath();
        ctx.ellipse(0, -12, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#542e31";
        ctx.fillRect(-12, -6, 24, 3);
        ctx.fillRect(-12, 4, 24, 3);
        ctx.strokeStyle = "#ceb58c";
        ctx.beginPath();
        ctx.moveTo(2, -13);
        ctx.quadraticCurveTo(8, -25, 14, -19);
        ctx.stroke();
        ctx.fillStyle = "#ffbe5e";
        ctx.beginPath();
        ctx.arc(14, -19, 2 + Math.sin(time * 38) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "cart") {
        ctx.rotate(p.moving ? Math.atan2(p.vy, p.vx) : -.2);
        ctx.fillStyle = "#3a2929";
        for (const x of [-12, 7]) {
          ctx.fillRect(x, -18, 7, 8);
          ctx.fillRect(x, 10, 7, 8);
        }
        ctx.fillStyle = "#9b6344";
        ctx.fillRect(-17, -12, 34, 24);
        ctx.fillRect(-25, -9, 9, 3);
        ctx.fillRect(-25, 6, 9, 3);
        ctx.strokeStyle = "#edb475";
        ctx.strokeRect(-16, -11, 32, 22);
        ctx.beginPath();
        ctx.moveTo(-16, -4);
        ctx.lineTo(16, -4);
        ctx.moveTo(-16, 4);
        ctx.lineTo(16, 4);
        ctx.stroke();
      } else {
        const color = p.type === "lamp" ? "#df9cff" : p.type === "sakura_lantern" ? "#ffa5b9" : "#ff886c";
        const glow = .6 + Math.sin(time * 4) * .24;
        ctx.strokeStyle = "#503644";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.cooldown / 16));
        ctx.stroke();
        if (!p.cooldown) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 12 + glow * 13;
        }
        ctx.fillStyle = p.cooldown ? "#69505a" : color;
        if (p.type === "sakura_lantern") {
          ctx.beginPath();
          ctx.ellipse(0, -6, 12, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "#b65269";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, -6, 6, 14, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#843f53";
          ctx.fillRect(-7, -21, 14, 4);
          ctx.fillRect(-6, 6, 12, 4);
          ctx.fillRect(-2, 10, 4, 7);
        } else if (p.type === "brazier") {
          ctx.fillStyle = "#733d38";
          ctx.fillRect(-10, 5, 4, 10);
          ctx.fillRect(6, 5, 4, 10);
          ctx.fillStyle = "#a45742";
          ctx.beginPath();
          ctx.ellipse(0, 2, 15, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#492a2d";
          ctx.beginPath();
          ctx.ellipse(0, -2, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          const flame = p.cooldown ? 5 : 19 + glow * 9;
          ctx.shadowColor = "#ff7844";
          ctx.shadowBlur = p.cooldown ? 2 : 9 + glow * 9;
          ctx.fillStyle = "#ff793d";
          ctx.beginPath();
          ctx.moveTo(-9, -3);
          ctx.quadraticCurveTo(-13, -flame * .6, -3, -flame * .66);
          ctx.quadraticCurveTo(2, -flame * .61, 5 + Math.sin(time * 9) * 4, -flame);
          ctx.quadraticCurveTo(17, -flame * .35, 9, -3);
          ctx.fill();
          ctx.fillStyle = "#ffe3a2";
          ctx.beginPath();
          ctx.ellipse(1, -5, 4, flame * .29, .35, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "lamp") {
          ctx.fillRect(-6, -23, 12, 32);
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#936451";
          for (const y of [-23, -13, -3, 7]) ctx.fillRect(-10, y, 20, 4);
          ctx.fillStyle = "#573848";
          ctx.fillRect(-13, 10, 26, 6);
        } else {
          ctx.fillRect(-4, -24, 8, 16);
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#833035";
          ctx.fillRect(-13, -10, 26, 19);
          ctx.fillRect(-16, 9, 32, 6);
          ctx.strokeStyle = "#d99c5a";
          ctx.lineWidth = 2;
          ctx.strokeRect(-13, -10, 26, 19);
          ctx.beginPath();
          ctx.arc(0, -1, 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  K.arena = { halfW, halfH, layoutFor, preview, setStage, trace, groundPoint, fissureReach, clipOpen, circleClear, bodyTrace, rushLimit, dashDistance, sweep, move, route, props, reinforce, floor, terrainArt, cover, objects };
})();
