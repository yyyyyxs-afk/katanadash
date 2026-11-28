(() => {
  const K = window.Katana;
  const halfW = 720;
  const halfH = 460;
  const screens = [
    { x: -390, y: -234, w: 176, h: 34 },
    { x: 198, y: -230, w: 176, h: 34 },
    { x: -500, y: 35, w: 38, h: 122 },
    { x: 462, y: 20, w: 38, h: 122 },
    { x: -88, y: 212, w: 176, h: 35 }
  ];
  const barrelSlots = [[-337, -293], [305, 264], [322, -294], [-326, 297], [40, -246], [78, 135]];
  const cartSlots = [[-330, 93], [334, 89], [-227, 290], [240, -65], [-242, -59], [238, 324]];

  function rectHit(ax, ay, bx, by, r, pad) {
    const dx = bx - ax;
    const dy = by - ay;
    let near = 0;
    let far = 1;
    for (let axis = 0; axis < 2; axis++) {
      const p = axis ? ay : ax;
      const d = axis ? dy : dx;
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
    for (const screen of screens) hit = Math.min(hit, rectHit(ax, ay, bx, by, screen, pad));
    return hit;
  }

  function move(body, dx, dy) {
    body.x = K.clamp(body.x + dx, -halfW + body.r, halfW - body.r);
    body.y = K.clamp(body.y + dy, -halfH + body.r, halfH - body.r);
    for (const s of screens) {
      const x = K.clamp(body.x, s.x, s.x + s.w);
      const y = K.clamp(body.y, s.y, s.y + s.h);
      const nx = body.x - x;
      const ny = body.y - y;
      const distance = Math.hypot(nx, ny);
      if (distance >= body.r) continue;
      if (distance > 0) {
        body.x = x + nx * body.r / distance;
        body.y = y + ny * body.r / distance;
        continue;
      }
      const left = body.x - s.x;
      const right = s.x + s.w - body.x;
      const top = body.y - s.y;
      const bottom = s.y + s.h - body.y;
      const edge = Math.min(left, right, top, bottom);
      if (edge === left) body.x = s.x - body.r;
      else if (edge === right) body.x = s.x + s.w + body.r;
      else if (edge === top) body.y = s.y - body.r;
      else body.y = s.y + s.h + body.r;
    }
  }

  function route(body, target) {
    let obstacle;
    let first = 1;
    // Slightly smaller than the body so actors touching a screen can route away.
    const clearance = body.r - 2;
    for (const s of screens) {
      const hit = rectHit(body.x, body.y, target.x, target.y, s, clearance);
      if (hit < first) {
        first = hit;
        obstacle = s;
      }
    }
    if (!obstacle) return target;
    const pad = body.r + 14;
    let best = target;
    let length = Infinity;
    for (const x of [obstacle.x - pad, obstacle.x + obstacle.w + pad]) {
      for (const y of [obstacle.y - pad, obstacle.y + obstacle.h + pad]) {
        if (trace(body.x, body.y, x, y, clearance) < 1) continue;
        const cost = Math.hypot(x - body.x, y - body.y) + Math.hypot(target.x - x, target.y - y);
        if (cost < length) {
          length = cost;
          best = { x, y };
        }
      }
    }
    return best;
  }

  function prop(type, [x, y], r) {
    return { type, x, y, r, hp: type === "barrel" ? 24 : 1, alive: true,
      cooldown: 0, moving: false, vx: 0, vy: 0, hit: new Set() };
  }

  function props(wave) {
    const objects = [];
    const offset = wave - 1;
    for (let i = 0; i < 2; i++) objects.push(prop("barrel", barrelSlots[(offset + i * 2) % 6], 15));
    objects.push(prop("cart", cartSlots[offset], 20));
    if (wave === K.waves.length) objects.push(prop("cart", cartSlots[(offset + 3) % 6], 20));
    objects.push(prop("lamp", [-639, -27], 17), prop("lamp", [639, -27], 17));
    return objects;
  }

  function reinforce(objects, player, preferCart) {
    const barrels = objects.filter(p => p.alive && p.type === "barrel").length;
    const carts = objects.filter(p => p.alive && p.type === "cart").length;
    if (barrels >= 3 && carts >= 2) return null;
    const cart = carts < 2 && (preferCart || barrels >= 3);
    const slots = cart ? cartSlots : barrelSlots;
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
    ctx.fillStyle = "#090b10";
    ctx.fillRect(camera.x, camera.y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-halfW, -halfH, halfW * 2, halfH * 2);
    ctx.clip();
    ctx.fillStyle = "#0f1218";
    ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
    for (let row = Math.floor(camera.y / 34); row <= (camera.y + h) / 34; row++) {
      const ox = Math.abs(row % 2) * 32;
      for (let col = Math.floor((camera.x - ox) / 64); col <= (camera.x + w - ox) / 64; col++) {
        const x = col * 64 + ox;
        const y = row * 34;
        ctx.fillStyle = (row * row + col * col + row * col) % 5 < 2 ? "#141821" : "#11151c";
        ctx.fillRect(x + 1, y + 1, 62, 32);
        ctx.fillStyle = "#ffffff07";
        ctx.fillRect(x + 5, y + 2, 52, 1);
      }
    }
    ctx.strokeStyle = "#803b362c";
    ctx.lineWidth = 2;
    for (const r of [92, 154, 166]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-75, -75, 150, 150);
    ctx.strokeRect(-82, -82, 164, 164);
    ctx.restore();
    ctx.strokeStyle = "#39252b";
    ctx.lineWidth = 15;
    ctx.strokeRect(-halfW - 5, -halfH - 5, halfW * 2 + 10, halfH * 2 + 10);
    ctx.strokeStyle = "#a74143";
    ctx.lineWidth = 4;
    ctx.strokeRect(-halfW + 2, -halfH + 2, halfW * 2 - 4, halfH * 2 - 4);
    ctx.strokeStyle = "#bb8652";
    ctx.lineWidth = 1;
    ctx.strokeRect(-halfW + 8, -halfH + 8, halfW * 2 - 16, halfH * 2 - 16);
    ctx.fillStyle = "#d28862";
    for (let x = -672; x <= 672; x += 96) {
      ctx.fillRect(x - 3, -halfH + 4, 6, 11);
      ctx.fillRect(x - 3, halfH - 15, 6, 11);
    }
    for (let y = -384; y <= 384; y += 96) {
      ctx.fillRect(-halfW + 4, y - 3, 11, 6);
      ctx.fillRect(halfW - 15, y - 3, 11, 6);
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
    for (const s of screens) {
      ctx.fillStyle = "#0007";
      ctx.fillRect(s.x + 5, s.y + 7, s.w, s.h);
      ctx.fillStyle = "#613e35";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      const glow = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
      glow.addColorStop(0, "#a26c50");
      glow.addColorStop(.52, "#e9bd7b");
      glow.addColorStop(1, "#a06e55");
      ctx.fillStyle = glow;
      ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
      ctx.strokeStyle = "#80513d";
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
      ctx.strokeStyle = "#f2c582aa";
      ctx.lineWidth = 1;
      ctx.strokeRect(s.x + .5, s.y + .5, s.w - 1, s.h - 1);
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
        ctx.strokeStyle = "#503b66";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#df9cff";
        ctx.beginPath();
        ctx.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.cooldown / 16));
        ctx.stroke();
        if (!p.cooldown) {
          ctx.shadowColor = "#ce6afd";
          ctx.shadowBlur = 16;
        }
        ctx.fillStyle = p.cooldown ? "#65516e" : "#df95ff";
        ctx.fillRect(-10, -18, 20, 22);
        ctx.fillStyle = "#442d52";
        ctx.fillRect(-13, -20, 26, 4);
        ctx.fillRect(-12, 3, 24, 4);
        ctx.fillRect(-3, 7, 6, 9);
      }
      ctx.restore();
    }
  }

  K.arena = { halfW, halfH, screens, trace, move, route, props, reinforce, floor, cover, objects };
})();
