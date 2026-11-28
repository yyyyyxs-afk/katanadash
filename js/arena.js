(() => {
  const K = window.Katana;
  const halfW = 720;
  const halfH = 460;
  const stages = [{
    name: "暮樱庭", act: "第一幕", boss: "hime", mechanism: "sakura_lantern", particles: "petals",
    ground: ["#090b10", "#0f1218", "#141821", "#11151c", "#ffffff07"],
    border: ["#39252b", "#a74143", "#bb8652", "#d28862"], pattern: "#803b362c",
    screen: ["#613e35", "#a26c50", "#e9bd7b", "#a06e55", "#80513d", "#f2c582aa"],
    screens: [
      { x: -390, y: -234, w: 176, h: 34 },
      { x: 198, y: -230, w: 176, h: 34 },
      { x: -500, y: 35, w: 38, h: 122 },
      { x: 462, y: 20, w: 38, h: 122 },
      { x: -88, y: 212, w: 176, h: 35 }
    ],
    barrelSlots: [[-337, -293], [305, 264], [322, -294], [-326, 297], [40, -246], [78, 135]],
    cartSlots: [[-330, 93], [334, 89], [-227, 290], [240, -65], [-242, -59], [238, 324]]
  }, {
    name: "雷雨院", act: "第二幕", boss: "miniboss", mechanism: "lamp", particles: "rain",
    ground: ["#080f1a", "#101e29", "#203440", "#182a37", "#a4e4ff1c"],
    border: ["#182941", "#3f5585", "#6284b9", "#80b3d8"], pattern: "#78a8e135",
    screen: ["#27365f", "#374676", "#8bbbe5", "#3e5184", "#35467a", "#acdbffbb"],
    screens: [
      { x: -335, y: -235, w: 194, h: 32 }, { x: 141, y: 203, w: 194, h: 32 },
      { x: 325, y: -205, w: 34, h: 155 }, { x: -359, y: 50, w: 34, h: 155 }
    ],
    barrelSlots: [[-460, -270], [460, 270], [100, -280], [-100, 280], [422, -104], [-422, 104]],
    cartSlots: [[-470, 220], [470, -220], [-450, -100], [450, 100], [-160, -328], [160, 328]]
  }, {
    name: "赤月阵", act: "第三幕", boss: "boss", mechanism: "shrine", particles: "embers",
    ground: ["#180b12", "#211019", "#321721", "#29131d", "#ef9b7510"],
    border: ["#3c1926", "#a83d3b", "#cc8150", "#ef8b58"], pattern: "#be403d58",
    screen: ["#672a35", "#812d3d", "#e48451", "#8f313c", "#6c2638", "#ffc47bdb"],
    screens: [
      { x: -408, y: -248, w: 108, h: 32 }, { x: 300, y: -248, w: 108, h: 32 },
      { x: -408, y: 216, w: 108, h: 32 }, { x: 300, y: 216, w: 108, h: 32 },
      { x: -82, y: -302, w: 164, h: 32 }, { x: -82, y: 270, w: 164, h: 32 }
    ],
    barrelSlots: [[-470, -140], [470, 140], [470, -140], [-470, 140], [-180, -335], [180, 335]],
    cartSlots: [[-540, -245], [540, 245], [-540, 245], [540, -245], [-245, 312], [245, -312]]
  }, {
    name: "雪夜天守", act: "第四幕", boss: "sword_saint", mechanism: "brazier", particles: "snow",
    ground: ["#080f1a", "#172a3b", "#273f52", "#203547", "#b8e2ff26"],
    border: ["#1b3047", "#4f7795", "#92bdd2", "#cceafa"], pattern: "#a8d9f568",
    screen: ["#456281", "#779db7", "#e3f5ff", "#91bcda", "#53758f", "#e0f5ffdc"],
    screens: [
      { x: -495, y: -221, w: 210, h: 32 }, { x: 285, y: -221, w: 210, h: 32 },
      { x: -495, y: -153, w: 32, h: 298 }, { x: 463, y: -153, w: 32, h: 298 },
      { x: -265, y: 111, w: 134, h: 32 }, { x: 131, y: 111, w: 134, h: 32 }
    ],
    barrelSlots: [[-545, -272], [545, -272], [-327, 210], [327, 210], [-155, -174], [155, -174]],
    cartSlots: [[-565, 192], [565, 192], [-350, -331], [350, -331], [-112, 260], [112, 260]]
  }];
  let stage = stages[0];

  function setStage(wave) {
    stage = stages[Math.floor((Math.max(1, wave) - 1) / 3) % 4];
    return stage;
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

  function trace(ax, ay, bx, by, pad = 0) {
    let hit = 1;
    for (const screen of stage.screens) hit = Math.min(hit, rectHit(ax, ay, bx, by, screen, pad));
    return hit;
  }

  function circleClear(x, y, radius) {
    if (Math.abs(x) > halfW - radius || Math.abs(y) > halfH - radius) return false;
    for (const s of stage.screens) {
      const dx = x - K.clamp(x, s.x, s.x + s.w);
      const dy = y - K.clamp(y, s.y, s.y + s.h);
      if (dx * dx + dy * dy < radius * radius) return false;
    }
    return true;
  }

  function bodyTrace(ax, ay, bx, by, radius) {
    const pad = radius - 1e-7;
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    let hit = 1;
    for (const screen of stage.screens) {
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

  function rushLimit(body, dx, dy) {
    const wallX = dx ? (Math.sign(dx) * (halfW - body.r) - body.x) / dx : 1;
    const wallY = dy ? (Math.sign(dy) * (halfH - body.r) - body.y) / dy : 1;
    const limit = Math.max(0, Math.min(1, wallX, wallY));
    return limit * bodyTrace(body.x, body.y, body.x + dx * limit, body.y + dy * limit, body.r);
  }

  function sweep(body, dx, dy) {
    const limit = rushLimit(body, dx, dy);
    const fraction = limit < 1 ? Math.max(0, limit - 1e-5 / Math.hypot(dx, dy)) : 1;
    const x = body.x + dx * fraction;
    const y = body.y + dy * fraction;
    if (!circleClear(x, y, body.r)) return false;
    body.x = x;
    body.y = y;
    return limit === 1;
  }

  function move(body, dx, dy) {
    const startX = body.x;
    const startY = body.y;
    let resolved = false;
    body.x = K.clamp(body.x + dx, -halfW + body.r, halfW - body.r);
    body.y = K.clamp(body.y + dy, -halfH + body.r, halfH - body.r);
    for (const s of stage.screens) {
      const x = K.clamp(body.x, s.x, s.x + s.w);
      const y = K.clamp(body.y, s.y, s.y + s.h);
      const nx = body.x - x;
      const ny = body.y - y;
      const distance = Math.hypot(nx, ny);
      if (distance >= body.r) continue;
      resolved = true;
      const pad = body.r + 1e-5;
      if (distance > 0) {
        body.x = x + nx * pad / distance;
        body.y = y + ny * pad / distance;
        continue;
      }
      const left = body.x - s.x;
      const right = s.x + s.w - body.x;
      const top = body.y - s.y;
      const bottom = s.y + s.h - body.y;
      const edge = Math.min(left, right, top, bottom);
      if (edge === left) body.x = s.x - pad;
      else if (edge === right) body.x = s.x + s.w + pad;
      else if (edge === top) body.y = s.y - pad;
      else body.y = s.y + s.h + pad;
    }
    if (resolved && (dx || dy) && !circleClear(body.x, body.y, body.r)) {
      body.x = startX;
      body.y = startY;
      sweep(body, dx, dy);
    }
  }

  function route(body, target) {
    const clear = (from, to) => bodyTrace(from.x, from.y, to.x, to.y, body.r) === 1;
    if (clear(body, target)) return target;
    const goal = { x: target.x, y: target.y, r: body.r };
    move(goal, 0, 0);
    if (clear(body, goal)) return target;
    const pad = body.r + 6;
    const nodes = [{ point: goal, cost: Infinity }];
    for (const screen of stage.screens) {
      for (const x of [screen.x - pad, screen.x + screen.w + pad]) {
        for (const y of [screen.y - pad, screen.y + screen.h + pad]) {
          if (Math.abs(x) > halfW - body.r || Math.abs(y) > halfH - body.r) continue;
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
      if (!next) return target;
      next.done = true;
      current = next;
    }
    return current.first;
  }

  function prop(type, [x, y], r, mechanism = false) {
    return { type, x, y, r, mechanism, hp: type === "barrel" ? 24 : 1, alive: true,
      cooldown: 0, moving: false, vx: 0, vy: 0, hit: new Set() };
  }

  function props(wave) {
    const { barrelSlots, cartSlots } = stage;
    const objects = [];
    const offset = wave - 1;
    for (let i = 0; i < 2; i++) objects.push(prop("barrel", barrelSlots[(offset + i * 2) % 6], 15));
    objects.push(prop("cart", cartSlots[offset % 6], 20));
    if (wave === K.waves.length) objects.push(prop("cart", cartSlots[(offset + 3) % 6], 20));
    objects.push(prop(stage.mechanism, [-639, -27], 17, true), prop(stage.mechanism, [639, -27], 17, true));
    return objects;
  }

  function reinforce(objects, player, preferCart) {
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
    if (particles === "embers") {
      for (let i = 0; i < 52; i++) {
        const x = (i * 179 + time * 13) % 1430 - 715 + Math.sin(time + i) * 14;
        const y = 453 - (i * 137 + time * (24 + i % 13)) % 906;
        ctx.fillStyle = i % 4 ? "#ef5a4488" : "#ffc478cc";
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
      if (p.type === "barrel") {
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

  K.arena = { halfW, halfH, get screens() { return stage.screens; }, setStage, trace, circleClear, bodyTrace, rushLimit, sweep, move, route, props, reinforce, floor, cover, objects };
})();
