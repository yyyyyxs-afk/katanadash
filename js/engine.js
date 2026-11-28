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
  const parryRadius = 26;

  class Game {
    constructor(weapon, difficulty, onChange) {
      this.weapon = weapon;
      this.difficulty = difficulty;
      this.rules = K.difficulties[difficulty];
      this.onChange = onChange;
      this.player = {
        x: 0, y: 0, r: 13, face: 0, hp: this.rules.health, shield: this.rules.shields, inv: 0,
        shieldTimer: 0, ammo: K.weapons[weapon].clip, reload: 0, fire: 0,
        charges: 1, recharge: 0, dash: 0, dx: 1, dy: 0, burst: false,
        stride: 0, moving: false, trailTimer: 0, struck: new Set()
      };
      this.camera = { x: -K.view.w / 2, y: -K.view.h / 2 };
      this.blessings = new Set();
      this.enemies = [];
      this.props = [];
      this.spawns = [];
      this.shots = [];
      this.fx = [];
      this.zones = [];
      this.flames = [];
      this.killStreak = 0;
      this.chainBursts = [];
      this.parries = 0;
      this.time = 0;
      this.wave = 0;
      this.shake = 0;
      this.flash = 0;
      this.stop = 0;
      this.phase = "battle";
    }

    get capacity() { return K.weapons[this.weapon].clip * (this.blessings.has("overcharge_clip") ? 2 : 1); }
    get maxCharges() { return this.blessings.has("double_dash") ? 2 : 1; }

    beginWave() {
      this.phase = "battle";
      this.wave++;
      this.props = A.props(this.wave);
      this.shots = [];
      this.fx = [];
      this.zones = [];
      this.flames = [];
      this.chainBursts = [];
      this.enemies = [];
      this.spawns = [];
      this.boss = null;
      this.player.dash = 0;
      this.stop = 0;
      this.round = 0;
      this.rounds = K.waves[this.wave - 1];
      const bossWave = this.wave === K.waves.length;
      this.beginRound();
      K.audio.music(true, bossWave);
      K.audio.play("wave");
      this.onChange("wave");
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
      const bossWave = this.rounds.length === 1;
      const groups = Math.ceil(entries.length / 3);
      const spacing = bossWave ? 0 : (9.3 + (this.wave - 1) * .4) / (groups - 1);
      let i = 0;
      for (const entry of entries) {
        const elite = entry === "elite";
        const type = elite ? "ronin" : entry;
        const point = this.spawnPoint(type, elite);
        const delay = type === "boss" ? .95 : .16 + Math.floor(i++ / 3) * spacing;
        this.spawns.push({ ...point, type, elite, delay });
      }
    }

    spawnPoint(type, elite = false) {
      const p = this.player;
      const r = K.enemies[type].r * (elite ? 1.18 : 1);
      let point;
      for (let attempt = 0; attempt < 64; attempt++) {
        point = { x: p.x + random(-430, 430), y: p.y + random(-215, 215), r };
        A.move(point, 0, 0);
        if (K.dist(p, point) < (type === "boss" ? 230 : 180)) continue;
        if (this.spawns.some(other => K.dist(other, point) < other.r + r + 8)) continue;
        if (this.enemies.some(other => other.hp > 0 && K.dist(other, point) < other.r + r + 8)) continue;
        if (this.props.some(prop => prop.alive && K.dist(prop, point) < prop.r + r + 5)) continue;
        return point;
      }
      return point;
    }

    offer() {
      const pool = Object.keys(K.blessings).filter(id => id !== "rice" && !this.blessings.has(id));
      if (this.player.hp < this.rules.health) pool.push("rice");
      const choices = [];
      while (choices.length < 3) choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      return choices;
    }

    bless(id) {
      const p = this.player;
      if (id === "rice") p.hp = Math.min(this.rules.health, p.hp + 1);
      else this.blessings.add(id);
      if (id === "overcharge_clip") this.refill();
      if (id === "double_dash") p.charges++;
      this.beginWave();
    }

    refill() {
      this.player.ammo = this.capacity;
      this.player.reload = 0;
    }

    recoverDash() {
      const p = this.player;
      if (p.charges < this.maxCharges) p.charges++;
      p.recharge = p.charges < this.maxCharges ? R.dashCooldown : 0;
    }

    dash(mx, my) {
      const p = this.player;
      if (this.phase !== "battle" || p.dash > 0 || p.charges === 0) return;
      const length = Math.hypot(mx, my);
      p.face = length ? Math.atan2(my, mx) : p.face;
      p.dx = Math.cos(p.face);
      p.dy = Math.sin(p.face);
      p.dash = R.dashDuration;
      p.charges--;
      if (!p.recharge) p.recharge = R.dashCooldown;
      p.inv = Math.max(p.inv, R.dashInvulnerability);
      p.struck.clear();
      p.trailTimer = 0;
      p.fire = 0;
      p.burst = this.blessings.has("sakura_burst");
      this.refill();
      this.freeze(p, 100);
      this.effect("arc", p.x, p.y, .32, 57, "#fff1e1", p.face);
      K.audio.play("dash");
    }

    target(from, predicate, includeProps = false) {
      let closest = null;
      let distance = Infinity;
      const consider = body => {
        if (!predicate(body)) return;
        const d = K.dist(from, body);
        if (d < distance) {
          distance = d;
          closest = body;
        }
      };
      for (const e of this.enemies) if (e.hp > 0) consider(e);
      if (includeProps) {
        for (const p of this.props) {
          if (p.alive && (p.type === "barrel" ||
            (p.type === "lamp" && !p.cooldown && this.enemies.length && K.dist(from, p) < 118))) consider(p);
        }
      }
      return closest;
    }

    shoot() {
      const p = this.player;
      const w = K.weapons[this.weapon];
      const camera = this.camera;
      const visible = b =>
        b.x >= camera.x && b.x <= camera.x + K.view.w &&
        b.y >= camera.y && b.y <= camera.y + K.view.h &&
        K.dist(p, b) <= w.range &&
        A.trace(p.x, p.y, b.x, b.y) === 1;
      const target = this.target(p, b => b.type !== "lamp" && visible(b), true) ||
        this.target(p, b => b.type === "lamp" && visible(b), true);
      if (!target) return;
      const aim = angle(p, target);
      if (!p.dash && !p.moving) p.face = aim;
      const needles = this.weapon === "fan" ? [-.24, -.12, 0, .12, .24] : [0];
      const splits = p.burst ? [-.31, 0, .31] : [0];
      for (const split of splits) {
        for (const needle of needles) {
          const type = this.weapon;
          this.projectile(p, aim + split + needle, w.speed, w.damage, w.radius, w.range / w.speed,
            type, split ? "#ffadc8" : w.color, false, type === "slash");
        }
      }
      p.burst = false;
      p.ammo--;
      p.fire = w.interval / (this.blessings.has("overcharge_clip") ? 1.25 : 1);
      if (!p.ammo) p.reload = R.reload;
      K.audio.play(this.weapon);
    }

    projectile(origin, direction, speed, damage, r, life, type, color, hostile, piercing = false) {
      const vx = Math.cos(direction) * speed;
      const vy = Math.sin(direction) * speed;
      this.shots.push({
        x: origin.x, y: origin.y, vx, vy, speed, damage, r, life, type, color, hostile, piercing,
        hit: new Set(), live: true, target: null
      });
    }

    freeze(origin, radius) {
      if (!this.blessings.has("frost_blade")) return;
      this.effect("ring", origin.x, origin.y, .32, radius, "#9edfff");
      for (const e of this.enemies) {
        if (e.hp > 0 && K.dist(origin, e) <= radius) e.frozen = Math.max(e.frozen, 1.4);
      }
    }

    parry(shot) {
      const p = this.player;
      shot.live = false;
      const target = this.target(shot, () => true);
      const direction = target ? angle(shot, target) : Math.atan2(-shot.vy, -shot.vx);
      this.projectile(shot, direction, 1000, R.parryDamage, 6, 1.15, "parry", "#ffe185", false);
      this.shots[this.shots.length - 1].target = target;
      this.parries++;
      this.recoverDash();
      this.stop = R.hitStop;
      this.shake = Math.max(this.shake, 5);
      this.effect("text", p.x + random(-13, 13), p.y - 35, .79, 0, "#fff1b6", 0, "⚔ 一闪弹反!");
      this.effect("ring", shot.x, shot.y, .22, 36, "#ffdf88");
      this.freeze(shot, 105);
      if (this.blessings.has("thunder_parry")) this.lightning(target || shot);
      if (this.blessings.has("parry_shield")) p.shield = Math.min(this.rules.shields, p.shield + 1);
      K.audio.play("parry");
    }

    dashStep(dx, dy) {
      const p = this.player;
      const ax = p.x;
      const ay = p.y;
      A.move(p, dx, dy);
      const reach = (body, radius) =>
        K.segmentDistance(ax, ay, p.x, p.y, body.x, body.y) <= radius &&
        A.trace(p.x, p.y, body.x, body.y) === 1;
      const count = this.shots.length;
      for (let i = 0; i < count; i++) {
        const shot = this.shots[i];
        if (shot.live && shot.hostile && reach(shot, parryRadius + shot.r)) this.parry(shot);
      }
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (this.blessings.has("frost_blade") && reach(e, 52 + e.r)) e.frozen = 1.4;
        if (p.struck.has(e) || !reach(e, p.r + e.r + 8)) continue;
        p.struck.add(e);
        if (e.type === "shadow_ninja" && (e.stage === "ninja_wind" || e.stage === "rush")) {
          e.stage = "idle";
          e.stun = .35;
        }
        this.damage(e, e.type === "shield_oni" ? this.backstab(e, R.dashDamage) : R.dashDamage, p, 235);
        if (e.hp <= 0) p.recharge *= .5;
        else if (e.marks > 0) {
          e.marks--;
          this.damage(e, 55, p, 285);
          this.effect("text", e.x, e.y - 22, .55, 0, "#ffae79", 0, "追魂 55");
        }
        this.effect("arc", e.x, e.y, .25, 43, "#fff2ed", p.face);
      }
      for (const prop of this.props) {
        if (prop.alive && !p.struck.has(prop) && reach(prop, p.r + prop.r + 7)) {
          p.struck.add(prop);
          this.activate(prop, true);
        }
      }
    }

    updatePlayer(dt, input) {
      const p = this.player;
      p.inv = Math.max(0, p.inv - dt);
      if (p.shield < this.rules.shields) {
        p.shieldTimer += dt;
        if (p.shieldTimer >= R.shieldDelay + R.shieldInterval) {
          p.shield++;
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
      if (input.dash) this.dash(input.x, input.y);
      p.moving = Boolean(input.x || input.y);
      if (p.dash > 0) {
        const elapsed = Math.min(p.dash, dt);
        const distance = R.dashSpeed * elapsed;
        const steps = Math.max(1, Math.ceil(distance / R.dashStep));
        for (let i = 0; i < steps && this.phase === "battle"; i++) {
          this.dashStep(p.dx * distance / steps, p.dy * distance / steps);
        }
        p.dash = Math.max(0, p.dash - elapsed);
        p.trailTimer -= elapsed;
        if (p.trailTimer <= 0) {
          this.effect("ink", p.x, p.y, .23, 26, "#120d16", p.face);
          this.effect("arc", p.x + p.dx * 13, p.y + p.dy * 13, .18, 42, "#ffe3e0", p.face);
          if (this.blessings.has("flame_dash")) this.flames.push({ x: p.x, y: p.y, life: 1.35 });
          p.trailTimer = .038;
        }
      } else if (p.moving) {
        p.face = Math.atan2(input.y, input.x);
        p.stride += dt * 14;
        A.move(p, input.x * R.speed * dt, input.y * R.speed * dt);
      }
      if (this.phase === "battle" && !p.fire && !p.reload) this.shoot();
    }

    hurt() {
      const p = this.player;
      if (p.inv > 0 || this.phase !== "battle") return;
      if (p.shield) p.shield--;
      else p.hp--;
      p.inv = R.invulnerability;
      p.shieldTimer = 0;
      this.killStreak = 0;
      this.flash = .38;
      this.shake = 12;
      this.effect("text", p.x, p.y - 30, .55, 0, "#ff7e79", 0, "−1");
      K.audio.play("hurt");
      if (!p.hp) this.finish("loss");
    }

    backstab(e, amount) {
      this.effect("text", e.x, e.y - e.r - 12, .68, 0, "#ffd398", 0, "背刺!");
      return amount * 1.6;
    }

    damage(e, amount, origin, force = 0, playerKill = true) {
      if (this.phase !== "battle" || e.hp <= 0) return;
      e.hp = Math.max(0, e.hp - amount);
      e.hitFlash = .19;
      if (force) {
        const direction = angle(origin, e);
        const push = e.type === "boss" ? force * .24 : force;
        e.vx += Math.cos(direction) * push;
        e.vy += Math.sin(direction) * push;
      }
      this.effect("spark", e.x, e.y, .23, e.r + 10, e.color);
      if (e.hp) {
        if (e.type === "boss" && !e.enraged && e.hp < e.maxHp * .5) this.enrage(e);
        return;
      }
      this.effect("ring", e.x, e.y, .3, e.r + 17, "#ce6256");
      if (!playerKill) return;
      if (this.blessings.has("blood_edge") && ++this.killStreak >= 6) {
        this.killStreak = 0;
        const p = this.player;
        if (p.shield < this.rules.shields) {
          p.shield++;
          this.effect("text", p.x, p.y - 33, .72, 0, "#9debf6", 0, "嗜血刀意 · 盾 +1");
        }
      }
      if (this.blessings.has("chain_blast") && Math.random() < .45) this.chainBursts.push(e);
    }

    effect(type, x, y, life, radius, color, direction = 0, text = "") {
      this.fx.push({ type, x, y, life, total: life, radius, color, direction, text });
    }

    blast(origin, radius, damage, force, color, hitsPlayer = false) {
      this.effect("ring", origin.x, origin.y, .47, radius, color);
      this.effect("spark", origin.x, origin.y, .51, radius, color);
      this.shake = Math.max(this.shake, radius * .09);
      for (const e of this.enemies) {
        if (e === origin || e.hp <= 0 || K.dist(origin, e) > radius + e.r) continue;
        if (e.type === "shield_oni") e.stun = Math.max(e.stun, 1.2);
        this.damage(e, damage, origin, force, !hitsPlayer);
      }
      if (hitsPlayer && K.dist(origin, this.player) <= radius + this.player.r) this.hurt();
      K.audio.play("blast");
    }

    lightning(target, delay = .12) {
      this.zones.push({ x: target.x, y: target.y, radius: 35, timer: delay, total: delay, hostile: false });
    }

    activate(prop, dash = false, damage = 0) {
      if (prop.type === "barrel") {
        prop.hp -= damage;
        if (dash || prop.hp <= 0) {
          prop.alive = false;
          this.blast(prop, 125, 85, 425, "#ff8b48");
        }
      } else if (prop.type === "cart") {
        if (!dash) return;
        prop.moving = true;
        prop.vx = this.player.dx * 580;
        prop.vy = this.player.dy * 580;
        K.audio.play("cart");
      } else if (!prop.cooldown) {
        prop.cooldown = 16;
        const living = this.enemies.filter(e => e.hp > 0);
        const clustered = living.map(e => ({
          e, density: living.filter(other => K.dist(e, other) < 112).length
        }));
        clustered.sort((a, b) => b.density - a.density || K.dist(prop, a.e) - K.dist(prop, b.e));
        for (let i = 0; i < 5; i++) {
          const point = clustered.length ? clustered[i % clustered.length].e : prop;
          this.lightning(point, .15 + i * .105);
        }
      }
    }

    updateProps(dt) {
      for (const p of this.props) {
        if (!p.alive) continue;
        if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
        if (!p.moving) continue;
        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        const hit = A.trace(p.x, p.y, nx, ny, p.r - 3);
        const wall = Math.abs(nx) + p.r >= A.halfW || Math.abs(ny) + p.r >= A.halfH;
        const x = K.clamp(p.x + (nx - p.x) * hit, -A.halfW + p.r, A.halfW - p.r);
        const y = K.clamp(p.y + (ny - p.y) * hit, -A.halfH + p.r, A.halfH - p.r);
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.hit.has(e)) continue;
          if (K.segmentDistance(p.x, p.y, x, y, e.x, e.y) > p.r + e.r) continue;
          p.hit.add(e);
          if (e.type === "shield_oni") e.stun = Math.max(e.stun, 1.2);
          this.damage(e, 65, p, 450);
        }
        p.x = x;
        p.y = y;
        if (hit < 1 || wall) {
          p.alive = false;
          this.blast(p, 75, 35, 230, "#e8ac72");
          K.audio.play("cart");
        }
      }
    }

    updateZones(dt) {
      for (const zone of this.zones) {
        zone.timer -= dt;
        if (zone.timer > 0) continue;
        this.effect("bolt", zone.x, zone.y, .34, zone.radius, zone.hostile ? "#ff625a" : "#e4caff");
        this.shake = Math.max(this.shake, 6);
        K.audio.play("thunder");
        if (zone.hostile) {
          if (K.dist(zone, this.player) <= zone.radius + this.player.r) this.hurt();
        } else {
          for (const e of this.enemies) {
            if (e.hp <= 0 || K.dist(zone, e) > zone.radius + e.r) continue;
            this.damage(e, 60, zone, 70);
            e.stun = Math.max(e.stun, 1.2);
          }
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
        if (shot.type === "slash") e.stun = Math.max(e.stun, .9);
        if (front <= -shieldFront) amount = this.backstab(e, amount);
      }
      this.damage(e, amount, shot, shot.type === "parry" ? 105 : 34);
      if (shot.type !== "parry" && this.blessings.has("soul_mark")) e.marks = Math.min(3, e.marks + 1);
    }

    updateShots(dt) {
      const p = this.player;
      const count = this.shots.length;
      for (let i = 0; i < count && this.phase === "battle"; i++) {
        const s = this.shots[i];
        if (!s.live) continue;
        s.life -= dt;
        if (s.life <= 0) {
          s.live = false;
          continue;
        }
        if (s.type === "parry") {
          if (s.target && s.target.hp <= 0) s.target = this.target(s, () => true);
          if (s.target) {
            const aim = angle(s, s.target);
            s.vx = Math.cos(aim) * s.speed;
            s.vy = Math.sin(aim) * s.speed;
          }
        }
        const nx = s.x + s.vx * dt;
        const ny = s.y + s.vy * dt;
        const wall = s.type === "parry" ? 1 : A.trace(s.x, s.y, nx, ny, s.hostile ? s.r * .7 : 0);
        const x = s.x + (nx - s.x) * wall;
        const y = s.y + (ny - s.y) * wall;
        if (s.hostile) {
          if (p.dash > 0) {
            const t = this.hitFriendly(s, p, x, y, parryRadius - p.r);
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
          if (this.hitFriendly(s, p, x, y) !== Infinity && A.trace(p.x, p.y, x, y) === 1) {
            this.hurt();
            s.live = false;
          }
        } else {
          const hits = [];
          for (const e of this.enemies) {
            if (e.hp <= 0 || (s.type === "parry" && s.target && e !== s.target)) continue;
            const t = this.hitFriendly(s, e, x, y);
            if (t !== Infinity) hits.push({ body: e, t, prop: false });
          }
          if (s.type !== "parry") {
            for (const prop of this.props) {
              if (!prop.alive || prop.type === "cart") continue;
              const t = this.hitFriendly(s, prop, x, y);
              if (t !== Infinity) hits.push({ body: prop, t, prop: true });
            }
          }
          hits.sort((a, b) => a.t - b.t);
          for (const hit of hits) {
            const body = hit.body;
            if (hit.prop ? !body.alive : body.hp <= 0) continue;
            s.hit.add(body);
            if (hit.prop) this.activate(body, false, s.damage);
            else this.hitEnemy(body, s, s.x + (x - s.x) * hit.t, s.y + (y - s.y) * hit.t);
            if (!s.piercing) {
              s.live = false;
              break;
            }
          }
        }
        s.x = x;
        s.y = y;
        if (wall < 1 || Math.abs(x) > A.halfW || Math.abs(y) > A.halfH) s.live = false;
      }
      this.shots = this.shots.filter(shot => shot.live);
    }

    spawn(dt) {
      for (const spawn of this.spawns) {
        spawn.delay -= dt;
        if (spawn.delay <= -.7) this.spawnEnemy(spawn);
      }
      this.spawns = this.spawns.filter(s => s.delay > -.7);
    }

    spawnEnemy(spawn) {
      const base = K.enemies[spawn.type];
      const hp = base.hp * this.rules.enemyHp * (spawn.elite ? 1.85 : 1);
      const e = {
        ...spawn, hp, maxHp: hp, speed: base.speed * this.rules.enemySpeed, color: base.color,
        face: angle(spawn, this.player), turn: 0, vx: 0, vy: 0,
        cooldown: (spawn.type === "shadow_ninja" ? random(1.5, 3.2) : random(.35, 1.2)) / this.rules.tempo,
        hitFlash: 0, stun: 0, frozen: 0, flameHit: 0, marks: 0, attack: 0, wind: 0, windTotal: 0,
        stage: "idle", combo: 0, aim: 0, rushHit: false, stride: 0, waypoint: null, enraged: false
      };
      this.enemies.push(e);
      if (e.type === "boss") this.boss = e;
    }

    walk(e, target, dt, speed = e.speed) {
      if (e.waypoint && K.dist(e, e.waypoint) < 14) e.waypoint = null;
      if (A.trace(e.x, e.y, target.x, target.y, e.r - 2) === 1) e.waypoint = null;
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
      A.move(e, Math.cos(heading) * speed * dt, Math.sin(heading) * speed * dt);
    }

    hostile(origin, aim, speed, type) {
      const r = type === "arrow" ? 4 : type === "moon" ? 8 : 6;
      this.projectile(origin, aim, speed, 1, r, 2.15, type, "#fa565a", true);
    }

    enrage(e) {
      e.enraged = true;
      e.stage = "idle";
      e.attack = 0;
      e.cooldown = .4;
      this.shake = Math.max(this.shake, 22);
      this.flash = .38;
      this.effect("ring", e.x, e.y, .65, 110, "#ff4b4b");
      this.effect("text", e.x, e.y - 56, 1.15, 0, "#ff7a64", 0, "赤鬼狂化！");
      for (let i = 0; i < 2; i++) {
        const type = "shield_oni";
        const point = this.spawnPoint(type);
        this.spawnEnemy({ ...point, type, elite: false });
        this.effect("ring", point.x, point.y, .45, 43, "#ff6554");
      }
      K.audio.play("thunder");
      this.onChange("enrage");
    }

    bossFan(e, side) {
      const origin = {
        x: e.x - Math.sin(e.aim) * 23 * side,
        y: e.y + Math.cos(e.aim) * 23 * side
      };
      const count = e.enraged ? 5 : 4;
      const speed = side > 0 ? 350 : 435;
      for (let i = -count; i <= count; i++) {
        const aim = e.aim - side * .16 + i * (e.enraged ? .135 : .17);
        this.hostile(origin, aim, speed, "moon");
        if (e.enraged) this.hostile(origin, aim + side * .065, speed + 135, "moon");
      }
    }

    rushStep(e, dt, reach, p) {
      const distance = reach * Math.min(dt, e.wind) / e.windTotal;
      const dx = Math.cos(e.aim) * distance;
      const dy = Math.sin(e.aim) * distance;
      const hit = A.trace(e.x, e.y, e.x + dx, e.y + dy, e.r - 2);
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

    bossStep(e, dt, d, p) {
      const tempo = this.rules.tempo;
      if (e.stage === "rush") {
        this.rushStep(e, dt, 228, p);
        if (e.wind <= 0) {
          e.stage = "idle";
          e.cooldown = (e.enraged ? .75 : 1) / tempo;
        }
      } else if (e.stage === "casting") {
        e.wind -= dt;
        if (e.wind > 0) return;
        if (e.combo === 0) {
          this.bossFan(e, 1);
          e.stage = "cross";
          e.wind = (e.enraged ? .18 : .24) / tempo;
          return;
        }
        if (e.combo === 1) {
          const count = e.enraged ? 5 : 3;
          const heading = angle(e, p);
          for (let i = 0; i < count; i++) {
            const aim = heading + i * (e.enraged ? .45 : 2.4);
            const offset = i * (e.enraged ? 31 : 43);
            const x = K.clamp(p.x + Math.cos(aim) * offset, -A.halfW + 57, A.halfW - 57);
            const y = K.clamp(p.y + Math.sin(aim) * offset, -A.halfH + 57, A.halfH - 57);
            const delay = (.56 + i * (e.enraged ? .17 : .22)) / tempo;
            this.zones.push({ x, y, radius: 57, timer: delay, total: delay, hostile: true });
          }
          e.stage = "idle";
          e.cooldown = (e.enraged ? 1.15 : 1.35) / tempo;
        } else {
          e.stage = "rush";
          e.windTotal = e.wind = (e.enraged ? .30 : .43) / tempo;
          e.rushHit = false;
          K.audio.play("dash");
        }
      } else if (e.stage === "cross") {
        e.wind -= dt;
        if (e.wind <= 0) {
          this.bossFan(e, -1);
          e.stage = "idle";
          e.cooldown = (e.enraged ? .75 : .95) / tempo;
        }
      } else if (e.cooldown <= 0) {
        e.combo = e.attack++ % 3;
        e.stage = "casting";
        e.aim = angle(e, p);
        e.face = e.aim;
        const wind = e.combo === 2 ? .82 : .48;
        e.windTotal = e.wind = wind / (tempo * (e.enraged ? 1.24 : 1));
      } else if (d > 155 || A.trace(e.x, e.y, p.x, p.y) < 1) this.walk(e, p, dt);
    }

    ninjaStep(e, dt, d, clear, p) {
      if (e.stage === "ninja_wind") {
        e.wind -= dt;
        if (e.wind <= 0) {
          e.stage = "rush";
          e.windTotal = e.wind = .23 / this.rules.tempo;
          e.rushHit = false;
          this.effect("arc", e.x, e.y, .23, 32, "#d3a8ff", e.aim);
          K.audio.play("dash");
        }
      } else if (e.stage === "rush") {
        this.rushStep(e, dt, ninjaReach, p);
        if (e.wind <= 0) e.stage = "idle";
      } else if (d <= ninjaReach && clear && !e.cooldown) {
        e.aim = e.face = angle(e, p);
        e.stage = "ninja_wind";
        e.windTotal = e.wind = .55;
        e.cooldown = 3.2 / this.rules.tempo;
      } else if (d > 38 || !clear) this.walk(e, p, dt);
    }

    updateEnemies(dt) {
      const p = this.player;
      const tempo = this.rules.tempo;
      for (const e of this.enemies) {
        if (e.hp <= 0 || this.phase !== "battle") continue;
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.stun = Math.max(0, e.stun - dt);
        e.frozen = Math.max(0, e.frozen - dt);
        e.flameHit = Math.max(0, e.flameHit - dt);
        A.move(e, e.vx * dt, e.vy * dt);
        e.vx *= Math.exp(-10 * dt);
        e.vy *= Math.exp(-10 * dt);
        if (!e.flameHit && this.flames.some(f => K.dist(f, e) < e.r + 21)) {
          e.flameHit = .24;
          this.damage(e, 13, e);
          if (e.hp <= 0) continue;
        }
        if (e.stun > 0 || e.frozen > 0) continue;
        const d = K.dist(e, p);
        e.cooldown = Math.max(0, e.cooldown - dt);
        if (e.type === "boss") {
          this.bossStep(e, dt, d, p);
          continue;
        }
        const clear = A.trace(e.x, e.y, p.x, p.y) === 1;
        if (e.type === "shadow_ninja") {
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
              e.wind = .16;
            }
          } else if (e.stage === "lunge") {
            A.move(e, Math.cos(e.aim) * 280 * dt, Math.sin(e.aim) * 280 * dt);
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
              this.blast(e, 85, 70, 330, "#ff654e", true);
            }
          } else if (d <= 85 && clear) {
            e.stage = "fuse";
            e.windTotal = e.wind = .85 / tempo;
          } else this.walk(e, p, dt);
        } else if (e.stage === "aim") {
          e.wind -= dt;
          e.face = angle(e, p);
          if (e.wind <= 0) {
            if (e.type === "archer") this.hostile(e, e.face, 720, "arrow");
            else for (let i = -2; i <= 2; i++) this.hostile(e, e.face + i * .22, 305, "orb");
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
      this.phase = result;
      K.audio.music(false, false);
      this.onChange(result);
    }

    update(dt, input) {
      if (this.phase !== "battle") return;
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 44);
      this.flash = Math.max(0, this.flash - dt);
      for (const fx of this.fx) fx.life -= dt;
      this.fx = this.fx.filter(fx => fx.life > 0);
      if (this.stop > 0) {
        const frozen = Math.min(this.stop, dt);
        this.stop -= frozen;
        dt -= frozen;
        if (!dt) {
          if (input.dash) this.dash(input.x, input.y);
          return;
        }
      }
      this.spawn(dt);
      this.updatePlayer(dt, input);
      if (this.phase !== "battle") return;
      this.updateProps(dt);
      this.updateZones(dt);
      this.updateEnemies(dt);
      this.updateShots(dt);
      for (const enemy of this.chainBursts) this.blast(enemy, 82, 42, 245, "#ee5247");
      this.chainBursts.length = 0;
      this.enemies = this.enemies.filter(e => e.hp > 0);
      if (this.phase === "battle" && this.boss && !this.boss.hp) {
        this.finish("win");
        return;
      }
      for (const f of this.flames) f.life -= dt;
      this.flames = this.flames.filter(f => f.life > 0);
      const p = this.player;
      this.camera.x += (K.clamp(p.x - K.view.w / 2, -A.halfW - 10, A.halfW + 10 - K.view.w) - this.camera.x) * Math.min(1, dt * 10);
      this.camera.y += (K.clamp(p.y - K.view.h / 2, -A.halfH - 10, A.halfH + 10 - K.view.h) - this.camera.y) * Math.min(1, dt * 10);
      if (this.phase === "battle" && !this.spawns.length) {
        if (this.round < this.rounds.length && this.enemies.length <= 3) {
          const prop = A.reinforce(this.props, p, this.round === 2);
          if (prop) this.effect("ring", prop.x, prop.y, .45, 39, "#ffd186");
          this.beginRound();
          this.onChange("reinforcement");
        } else if (!this.enemies.length) this.finish("blessing");
      }
    }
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

  function samurai(ctx, p, capacity, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    oval(ctx, 0, 8, 18, 8, "#07080dc9");
    ctx.save();
    if (p.inv > 0 && !p.dash) ctx.globalAlpha = .62 + .38 * Math.abs(Math.cos(time * 26));
    const flip = Math.cos(p.face) < -.13 ? -1 : 1;
    const step = p.moving && !p.dash ? Math.sin(p.stride) * 2.6 : 0;
    ctx.scale(flip, 1);
    if (p.dash) ctx.rotate(.21);
    oval(ctx, -6, 9 + step, 4.3, 6, "#1c2330", .2);
    oval(ctx, 6, 9 - step, 4.3, 6, "#1c2330", -.2);
    shape(ctx, "#333748", -8, -8, 7, -8, 13, 8, 3, 11, -11, 8, -14, 2);
    shape(ctx, "#565363", -8, -7, 0, 2, 5, -8, 8, -6, 3, 6, -1, 7, -11, -4);
    ctx.fillStyle = "#d0a06e";
    ctx.fillRect(-8, 3, 15, 2);
    ctx.strokeStyle = "#997f74";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(5, 7);
    ctx.lineTo(16, 0);
    ctx.stroke();
    const sway = Math.sin(time * (p.moving ? 15 : 7)) * (p.moving ? 5 : 2.5);
    ctx.fillStyle = "#b32c3c";
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.bezierCurveTo(-15, -7, -19, -13 + sway, -26 - (p.dash ? 22 : p.moving ? 7 : 0), -5 + sway);
    ctx.quadraticCurveTo(-20, -1 + sway, -12, -2);
    ctx.lineTo(3, -5);
    ctx.fill();
    oval(ctx, 0, -11, 10, 8, "#deb081");
    ctx.fillStyle = "#e2464b";
    ctx.fillRect(-8, -8, 17, 3);
    oval(ctx, 0, -15.5, 17, 5.6, "#5f3d2d");
    shape(ctx, "#ba8f55", -16, -16, -5, -28, 1, -30, 15, -17, 16, -15, -3, -13);
    shape(ctx, "#e0b777", -14, -17, 0, -29, -1, -18, -7, -15);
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
    const eyeOffset = Math.abs(Math.cos(p.face)) * 2;
    const eyeHeight = Math.sin(time * 3.1) > .994 ? .36 : 1.55;
    oval(ctx, -3.5 + eyeOffset, -11, 1.35, eyeHeight, "#1a1421");
    oval(ctx, 3.5 + eyeOffset, -11, 1.35, eyeHeight, "#1a1421");
    ctx.restore();
    const gap = capacity > 12 ? 3.8 : 5;
    for (let i = 0; i < capacity; i++) {
      oval(ctx, (i - (capacity - 1) / 2) * gap, 20, 1.45, 1.45, i < p.ammo ? "#ffdc8e" : "#57505a");
    }
    if (p.reload > 0) {
      ctx.fillStyle = "#443343";
      ctx.fillRect(-20, 25, 40, 2);
      ctx.fillStyle = "#f8b281";
      ctx.fillRect(-20, 25, 40 * (1 - p.reload / R.reload), 2);
    }
    ctx.restore();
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

  function demon(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const boss = e.type === "boss";
    const heavy = e.type === "shield_oni";
    const ninja = e.type === "shadow_ninja";
    const shieldBehind = heavy && Math.sin(e.face) < -.25;
    const stretch = 1 + e.hitFlash * 1.9;
    const flip = Math.cos(e.face) < 0 ? -1 : 1;
    oval(ctx, 0, 9, e.r + 1, e.r * .53, "#08080caf");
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
    else if (heavy) ctx.scale(1.26, 1.26);
    else if (e.elite) ctx.scale(1.18, 1.18);
    const frozen = e.frozen > 0 || e.stun > 0;
    const mask = e.hitFlash > .105 ? "#ffe8cb" : frozen ? "#a2ddef" : e.enraged ? "#ff5349" : e.color;
    const foot = Math.sin(e.stride) * 2.3;
    oval(ctx, -6, 8 + foot, 4.5, 5.5, "#211923");
    oval(ctx, 6, 8 - foot, 4.5, 5.5, "#211923");
    const armor = e.enraged ? "#a32831" : boss ? "#6e2b34" : heavy ? "#303741" : ninja ? "#35234e" : "#3d2939";
    shape(ctx, armor, -7, -11, 8, -10, 14, 6, 7, 11, -11, 9, -14, 1);
    if (heavy) {
      shape(ctx, "#555866", -18, -4, -12, -9, -6, -3, -9, 4, -17, 3);
      shape(ctx, "#515460", -6, 1, 7, 1, 9, 7, -7, 7);
      oval(ctx, -13, -2, 1.5, 1.5, "#e1b595");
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
    if (ninja) {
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
    const eyes = ninja ? "#ede0ff" : "#ffe5a2";
    oval(ctx, -3, -9, 1.1, 1.1, eyes);
    oval(ctx, 5, -9, 1.1, 1.1, eyes);
    shape(ctx, "#462131", -4, -5, 6, -5, 3, -2, -2, -2);
    if (boss) {
      shape(ctx, "#c08753", -13, -15, -5, -20, 0, -24, 5, -20, 13, -15, 4, -16, 0, -19, -5, -16);
      ctx.fillStyle = "#dd9a5b";
      ctx.fillRect(-10, 3, 20, 2);
    }
    ctx.restore();
    if (heavy && !shieldBehind) ironShield(ctx, e);
    ctx.restore();
    for (let i = 0; i < e.marks; i++) oval(ctx, e.x + (i - 1) * 5, e.y - e.r - 13, 1.8, 1.8, "#ffc589");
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
      ctx.scale(spawn.type === "boss" ? 1.8 : 1, spawn.type === "boss" ? 1.8 : 1);
      shape(ctx, "#f74c52", -15, -11, -10, -13, 15, 11, 11, 14);
      shape(ctx, "#dd3d4c", 15, -14, 14, -9, -14, 14, -10, 6);
      ctx.restore();
    }
    for (const zone of g.zones) warningRing(ctx, zone.x, zone.y, zone.radius, 1 - zone.timer / zone.total,
      zone.hostile ? "#fb4e55" : "#ba72ef");
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      if (e.stage === "fuse") warningRing(ctx, e.x, e.y, 85, 1 - e.wind / e.windTotal, "#f64545");
      else if (e.stage === "wind") warningRing(ctx, e.x, e.y, 34, 1 - e.wind / e.windTotal, "#ee555a");
      else if (e.stage === "ninja_wind") {
        const dx = Math.cos(e.aim) * ninjaReach;
        const dy = Math.sin(e.aim) * ninjaReach;
        const hit = A.trace(e.x, e.y, e.x + dx, e.y + dy, e.r - 2);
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
          const hit = A.trace(e.x, e.y, e.x + dx, e.y + dy, e.r - 2);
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
      if (s.type === "slash" || s.type === "moon") {
        crescent(ctx, s.type === "slash" ? 23 : 13, s.color);
      } else if (s.type === "orb") {
        oval(ctx, 0, 0, 8, 6, "#b6264e");
        oval(ctx, 1, 0, 4.8, 3.6, "#ff8971");
      } else {
        const length = s.type === "arrow" || s.type === "parry" ? 22 : 10;
        shape(ctx, s.color, -length, -1, -2, -2, s.r + 4, 0, -2, 2);
        oval(ctx, 1, 0, s.r * .72, s.r * .49, s.hostile ? "#ffc0a8" : "#fff6d6");
      }
      ctx.restore();
    }
  }

  function effects(ctx, list) {
    for (const fx of list) {
      const t = 1 - fx.life / fx.total;
      const r = fx.radius;
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.globalAlpha = 1 - t;
      if (fx.type === "ink") {
        ctx.rotate(fx.direction);
        oval(ctx, -12, 0, 38, 13, fx.color);
        oval(ctx, -19, -5, 27, 5, "#6f263a");
        oval(ctx, -9, 6, 30, 2, "#a84248");
      } else if (fx.type === "arc") {
        ctx.rotate(fx.direction);
        crescent(ctx, r * (1 + t * .16), "#d83050", .44);
        ctx.translate(4, 0);
        crescent(ctx, r * .91, fx.color, .23);
      } else if (fx.type === "text") {
        ctx.fillStyle = fx.color;
        ctx.strokeStyle = "#211322";
        ctx.lineWidth = 3;
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.strokeText(fx.text, 0, -t * 29);
        ctx.fillText(fx.text, 0, -t * 29);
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

  K.draw = (ctx, game, idleTime) => {
    const camera = game ? game.camera : { x: -K.view.w / 2, y: -K.view.h / 2 };
    const time = game ? game.time : idleTime;
    const shake = game ? game.shake : 0;
    ctx.fillStyle = "#090b10";
    ctx.fillRect(0, 0, K.view.w, K.view.h);
    ctx.save();
    ctx.translate(-camera.x + Math.sin(time * 119) * shake, -camera.y + Math.cos(time * 91) * shake * .65);
    A.floor(ctx, camera, time);
    if (game) {
      warnings(ctx, game);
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
      const actors = game.enemies.filter(e => e.hp > 0);
      actors.push(game.player);
      actors.sort((a, b) => a.y - b.y);
      for (const actor of actors) {
        if (actor === game.player) samurai(ctx, actor, game.capacity, time);
        else demon(ctx, actor);
      }
      drawShots(ctx, game.shots);
      effects(ctx, game.fx);
    }
    ctx.restore();
    if (game && game.flash > 0) {
      ctx.save();
      ctx.globalAlpha = game.flash / .38;
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = "#e83f4750";
        ctx.lineWidth = 5;
        const inset = i * 3;
        ctx.strokeRect(inset, inset, K.view.w - inset * 2, K.view.h - inset * 2);
      }
      ctx.restore();
    }
  };

  K.Game = Game;
})();
