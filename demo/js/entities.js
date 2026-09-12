(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   7. PARTICLES — one pooled Points cloud for every spark in the game
---------------------------------------------------------------------------- */
const PMAX = 480;
const Particles = (()=> {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(PMAX*3), col = new Float32Array(PMAX*3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col,3));
  // Untextured Points render as hard squares, which is invisible at distance
  // and glaringly obvious for sparks that spawn a metre from the camera. A
  // soft radial sprite makes them read as embers at every range.
  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16,16,0,16,16,16);
    g.addColorStop(0,   'rgba(255,255,255,1)');
    g.addColorStop(0.35,'rgba(255,255,255,0.75)');
    g.addColorStop(1,   'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0,0,32,32);
    return new THREE.CanvasTexture(c);
  })();
  const mat = new THREE.PointsMaterial({
    size:0.13, map:sprite, vertexColors:true, transparent:true, opacity:0.95,
    blending:THREE.AdditiveBlending, depthWrite:false, sizeAttenuation:true
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  const vel = new Float32Array(PMAX*3);
  const life = new Float32Array(PMAX), maxLife = new Float32Array(PMAX);
  const base = new Float32Array(PMAX*3);
  let cursor = 0;
  for (let i=0;i<PMAX;i++) pos[i*3+1] = -999;  // park unused particles offscreen

  return {
    emit(x,y,z,count,hex,speed,spread,ttl){
      const c = new THREE.Color(hex);
      for (let n=0;n<count;n++){
        const i = cursor; cursor = (cursor+1) % PMAX;
        pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
        const th = Math.random()*Math.PI*2, ph = Math.acos(2*Math.random()-1);
        const sp = speed*(0.35 + Math.random()*0.65);
        vel[i*3]   = Math.sin(ph)*Math.cos(th)*sp*spread;
        vel[i*3+1] = Math.cos(ph)*sp + speed*0.3;
        vel[i*3+2] = Math.sin(ph)*Math.sin(th)*sp*spread;
        base[i*3]=c.r; base[i*3+1]=c.g; base[i*3+2]=c.b;
        col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b;
        life[i] = maxLife[i] = ttl*(0.7 + Math.random()*0.6);
      }
    },
    update(dt){
      for (let i=0;i<PMAX;i++){
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0){ pos[i*3+1] = -999; col[i*3]=col[i*3+1]=col[i*3+2]=0; continue; }
        vel[i*3+1] -= 14*dt;                       // gravity
        pos[i*3]   += vel[i*3]*dt;
        pos[i*3+1] += vel[i*3+1]*dt;
        pos[i*3+2] += vel[i*3+2]*dt;
        if (pos[i*3+1] < 0.05){ pos[i*3+1] = 0.05; vel[i*3+1] *= -0.32; vel[i*3]*=0.7; vel[i*3+2]*=0.7; }
        const f = life[i]/maxLife[i];               // fade out via colour
        col[i*3]=base[i*3]*f; col[i*3+1]=base[i*3+1]*f; col[i*3+2]=base[i*3+2]*f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
    clear(){ for (let i=0;i<PMAX;i++){ life[i]=0; pos[i*3+1]=-999; col[i*3]=col[i*3+1]=col[i*3+2]=0; }
             geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; }
  };
})();

/* ----------------------------------------------------------------------------
   9. ENEMIES
---------------------------------------------------------------------------- */
class Enemy {
  constructor(z, typeKey){
    const t = ENEMY_TYPES[typeKey];
    this.type = typeKey; this.def = t;
    const mats = ENEMY_MATS[typeKey];

    // Each instance clones only the two materials it flashes, so a hit on one
    // enemy never lights up every other enemy sharing the material.
    this.bodyMat = mats.body.clone();
    this.headMat = mats.head.clone();

    const grp = new THREE.Group();

    // Low, long, forward-leaning: the silhouette has to read as something
    // that runs at you on all fours, not a snowman standing in a corridor.
    const body = new THREE.Mesh(G.sphere12, this.bodyMat);
    body.scale.set(0.42, 0.36, 0.66);
    body.position.set(0, 0.08, -0.05);
    body.castShadow = body.receiveShadow = true; grp.add(body);

    const hump = new THREE.Mesh(G.sphere12, this.bodyMat);
    hump.scale.set(0.30, 0.26, 0.34);
    hump.position.set(0, 0.26, -0.16); grp.add(hump);

    const neck = new THREE.Mesh(G.cyl, this.headMat);
    neck.scale.set(0.16, 0.34, 0.16);
    neck.position.set(0, 0.14, 0.34); neck.rotation.x = Math.PI/2.6; grp.add(neck);

    const head = new THREE.Mesh(G.sphere12, this.headMat);
    head.scale.set(0.24, 0.21, 0.30);
    head.position.set(0, 0.20, 0.56);
    head.castShadow = true; grp.add(head);

    const jaw = new THREE.Mesh(G.cone, this.headMat);
    jaw.scale.set(0.15, 0.40, 0.13);
    jaw.rotation.x = Math.PI/2; jaw.position.set(0, 0.14, 0.80); grp.add(jaw);

    for (const sx of [-0.09, 0.09]){
      const e = new THREE.Mesh(G.sphere8, mats.eye);
      e.scale.set(0.09, 0.09, 0.075);
      e.position.set(sx, 0.28, 0.66); grp.add(e);
    }

    // Tail — the part you see disappearing past you when you miss.
    const tail = new THREE.Mesh(G.cone, this.bodyMat);
    tail.scale.set(0.13, 0.70, 0.13);
    tail.rotation.x = -Math.PI/2.2; tail.position.set(0, 0.16, -0.62);
    grp.add(tail);

    // Legs, splayed out to widen the silhouette against the corridor walls.
    this.legs = [];
    for (const sx of [-1, 1]) for (const sz of [0.26, -0.28]){
      const leg = new THREE.Mesh(G.cyl, mats.spike);
      leg.scale.set(0.058, 0.56, 0.058);
      leg.position.set(sx*0.32, -0.26, sz);
      leg.rotation.z = sx*0.45;
      leg.castShadow = true; grp.add(leg);
      this.legs.push({ mesh:leg, sx, sz, phase: (sx*sz > 0 ? 0 : Math.PI) });
    }

    for (let i=0;i<4;i++){
      const sp = new THREE.Mesh(G.cone6, mats.spike);
      sp.scale.set(0.05, 0.20 - i*0.025, 0.05);
      sp.position.set(0, 0.40 - i*0.03, -0.25 + i*0.22);
      sp.castShadow = true; grp.add(sp);
    }

    grp.scale.setScalar(t.scale);
    grp.position.set((Math.random()-0.5)*(T.hallWidth-2.4), 0.72*t.scale, z);
    scene.add(grp);

    this.mesh = grp;
    this.hp = t.hp;
    this.dead = false;
    // Identity for Bullet's per-bolt hitIds set (fix round 1 / Bone Auger
    // pierce), ported from v3-requiem — a piercing bolt tracks which bodies
    // it has already damaged so it can't double-hit the same enemy in one
    // swept collision step.
    this.uid = ++Enemy._uid;
    this.bob = Math.random()*7;
    this.flashTimer = 0;
    this.lunged = false;
    this.eyeFlare = 0;
    this.fireTimer = (t.fireEvery || 2) * (0.5 + Math.random());
    this.weave = Math.random()*7;
    this.radius = 0.8 * t.scale;
  }

  update(dt, px, pz){
    if (this.dead) return;

    // --- movement: actually hunt the player. In the original these just sat
    // there bobbing while the corridor scrolled past them.
    const dx = px - this.mesh.position.x;
    const dz = pz - this.mesh.position.z;
    const dist = Math.hypot(dx, dz) || 0.0001;

    this.weave += dt*2.4;
    // Commit to a pounce at close range: the acceleration is the telegraph,
    // and it gives the player a last beat to shoot or sidestep.
    const lunging = dist < T.lungeRange;
    if (lunging && !this.lunged){ this.lunged = true; this.eyeFlare = 0.35; }
    if (this.def.ranged){
      // Holds station ahead of the player and shoots. Because the player is
      // always running forward, "keeping distance" means matching their pace,
      // not backing up — so it tracks a target z rather than a direction.
      const targetZ = pz - this.def.standoff;
      const dz2 = targetZ - this.mesh.position.z;
      this.mesh.position.z += Math.max(-16, Math.min(16, dz2*3.2)) * dt;
      this.mesh.position.x += Math.cos(this.weave)*2.6*dt + (dx/dist)*0.8*dt;
      this.fireTimer -= dt;
      if (this.fireTimer <= 0 && Math.abs(dz2) < 6){
        this.fireTimer = this.def.fireEvery * (0.75 + Math.random()*0.5);
        game.eBolts.push(new EnemyBolt(this.mesh.position, px, pz));
        this.eyeFlare = 0.25;
        Sound.spit();
      }
    } else {
      const lateral = Math.cos(this.weave) * (lunging ? 0.35 : 1.2);
      const sp = this.def.speed * (lunging ? T.lungeBoost : 1);
      this.mesh.position.x += ((dx/dist)*sp*0.55 + lateral) * dt;
      this.mesh.position.z += (dz/dist)*sp*dt;
    }
    this.mesh.position.x = Math.max(-T.hallWidth/2+0.8, Math.min(T.hallWidth/2-0.8, this.mesh.position.x));

    this.bob += dt*9.0;
    this.mesh.position.y = 0.72*this.def.scale + Math.abs(Math.sin(this.bob))*0.10;
    const breathe = 1 + Math.sin(this.bob*0.7)*0.04;
    this.mesh.scale.setScalar(this.def.scale*breathe);
    this.mesh.lookAt(px, this.mesh.position.y, pz);   // face the player — reads as intent

    // Scuttling gait: diagonal leg pairs alternate, the way a lizard moves.
    for (const l of this.legs){
      l.mesh.rotation.x = Math.sin(this.bob + l.phase) * 0.7;
      l.mesh.position.y = -0.26 + Math.max(0, Math.sin(this.bob + l.phase)) * 0.08;
    }

    if (this.eyeFlare > 0){
      this.eyeFlare -= dt;
      this.mesh.scale.multiplyScalar(1 + Math.max(0, this.eyeFlare)*0.25);
    }
    if (this.flashTimer > 0){
      this.flashTimer -= dt;
      if (this.flashTimer <= 0){ this.bodyMat.emissive.setHex(this.def.body); this.headMat.emissive.setHex(this.def.head); }
    }

    // Slipped behind the player: claw at their back and vanish.
    if (this.mesh.position.z > pz + 2.5){ this.despawn(); return; }

    if (!this.def.ranged && dist < 1.15 + this.radius*0.6) this.strike();
  }

  // Reaches the player: lands one hit and is spent. No latching.
  strike(){
    if (this.dead) return;
    this.dead = true;
    damagePlayer(this.def.strike, true);
    Particles.emit(this.mesh.position.x, this.mesh.position.y + 0.3, this.mesh.position.z,
                   16, 0xff3322, 5, 1, 0.5);
    addShake(this.def.scale > 1.3 ? 0.34 : 0.2);
    toast(this.def.scale > 1.3 ? 'THE BRUTE HIT YOU' : 'MAULED', 'warn');
    this.dispose();
  }

  flash(){
    this.bodyMat.emissive.setHex(0xff2200);
    this.headMat.emissive.setHex(0xff2200);
    this.flashTimer = 0.09;
  }

  hit(dmg){
    this.hp -= dmg;
    this.flash();
    Particles.emit(this.mesh.position.x, this.mesh.position.y+0.4, this.mesh.position.z,
                   7, 0x66ffcc, 4.5, 1, 0.5);
    Sound.impact();
    if (this.hp <= 0){ this.kill(); return true; }
    return false;
  }

  kill(){
    if (this.dead) return;
    this.dead = true;
    const big = this.def.scale > 1.3;

    // --- chain scoring. The whole game is built around not letting this drop.
    game.combo++;
    game.comboTimer = ARC.comboWindow;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    game.mult = Math.min(ARC.comboMax, 1 + Math.floor(game.combo / ARC.perChain));
    const gained = this.def.score * game.mult;
    game.score += gained;
    game.kills++;
    // Red Communion (fix round 1, ported from v3-requiem's Enemy.kill()):
    // recover vitality on every kill, up to the perk-adjusted max.
    if (game.stat.siphon > 0 && game.health < game.stat.maxHealth){
      game.health = Math.min(game.stat.maxHealth, game.health + game.stat.siphon);
      showPopup('+' + game.stat.siphon, this.mesh.position, '#ff6b6b');
    }
    if (!game.odActive){
      game.od = Math.min(100, game.od + ARC.odPerKill);
      if (game.od >= 100) toast('OVERDRIVE READY — PRESS Q', 'good');
    }
    if (game.combo > 1 && game.combo % ARC.perChain === 0) Sound.chainUp(game.mult);
    Particles.emit(this.mesh.position.x, this.mesh.position.y, this.mesh.position.z,
                   big?34:20, 0x33ff88, big?8:6, 1, 0.9);
    Particles.emit(this.mesh.position.x, this.mesh.position.y, this.mesh.position.z,
                   big?14:8, 0xffcc33, big?6:4, 1, 0.7);
    Sound.kill(big);
    addShake(big ? 0.22 : 0.09);
    showPopup('+' + gained + (game.mult > 1 ? '  x' + game.mult : ''), this.mesh.position,
              game.mult >= 5 ? '#ff3ba7' : undefined);
    hitmarker(true);
    if (Math.random() < (big ? 0.55 : 0.18))
      spawnPickup(this.mesh.position.x, this.mesh.position.z, 'health');
    this.dispose();
  }

  despawn(){
    if (this.dead) return;
    this.dead = true;
    damagePlayer(T.backstabDamage, false);
    toast('IT GOT PAST YOU', 'warn');
    this.dispose();
  }

  dispose(){
    scene.remove(this.mesh);
    this.bodyMat.dispose(); this.headMat.dispose();
    const i = game.enemies.indexOf(this);
    if (i > -1) game.enemies.splice(i, 1);
  }
}
Enemy._uid = 0;

/* ----------------------------------------------------------------------------
   10. BULLETS
---------------------------------------------------------------------------- */
class Bullet {
  constructor(pos, dir){
    // Relic-driven stats (fix round 1, ported from v3-requiem's Bullet
    // constructor): a bolt's damage, pierce count and ricochet count are
    // fixed at the moment it's fired, from whatever the build was then.
    this.damage  = game.stat.damage;
    this.pierce  = game.stat.pierce;
    this.bounces = game.stat.ricochet;
    this.hitIds  = new Set();   // one bolt may not hit the same body twice
    const g = new THREE.Group();
    const core = new THREE.Mesh(G.sphere8, M.bolt);      core.scale.setScalar(0.10); g.add(core);
    const glow = new THREE.Mesh(G.sphere8, M.boltGlow);  glow.scale.setScalar(0.19); g.add(glow);
    // A stretched shell behind the core reads as a bolt in flight rather than
    // a floating ball of light.
    const trail= new THREE.Mesh(G.sphere8, M.boltTrail);
    trail.scale.set(0.22, 0.22, 0.85); trail.position.z = 0.35; g.add(trail);
    g.position.copy(pos);
    g.lookAt(pos.clone().add(dir));
    scene.add(g);
    this.mesh = g; this.core = core; this.glow = glow;
    this.vel = dir.clone().multiplyScalar(T.bulletSpeed);
    this.life = T.bulletLife;
    this.prev = pos.clone();
  }
  update(dt){
    this.prev.copy(this.mesh.position);
    this.mesh.position.addScaledVector(this.vel, dt);
    this.life -= dt;

    const pulse = 1 + Math.sin(performance.now()*0.05)*0.35;
    this.core.scale.setScalar(0.10*pulse);
    this.glow.scale.setScalar(0.19*pulse*1.15);

    // Swept collision. At 62 u/s a bullet crosses ~1 unit per frame, so a
    // point test would tunnel straight through small enemies.
    const seg = new THREE.Vector3().subVectors(this.mesh.position, this.prev);
    const segLenSq = seg.lengthSq() || 1e-6;
    for (let i = game.enemies.length - 1; i >= 0; i--){
      const e = game.enemies[i];
      if (e.dead) continue;
      const toE = new THREE.Vector3().subVectors(e.mesh.position, this.prev);
      let t = toE.dot(seg)/segLenSq;
      t = Math.max(0, Math.min(1, t));
      const closest = this.prev.clone().addScaledVector(seg, t);
      // Bone Auger (fix round 1, ported from v3-requiem): a piercing bolt
      // keeps checking the rest of the swept segment in this same update()
      // call, so it must not re-hit a body it has already damaged.
      if (this.hitIds.has(e.uid)) continue;
      const cx = closest.x - e.mesh.position.x;
      const cz = closest.z - e.mesh.position.z;
      const cy = closest.y - (e.mesh.position.y + T.hitYOffset*e.def.scale);
      if (Math.hypot(cx, cz) < T.hitRadiusXZ + e.radius*0.5 &&
          Math.abs(cy) < T.hitRadiusY * e.def.scale){
        this.hitIds.add(e.uid);
        game.hits++;
        if (!e.hit(this.damage)) hitmarker(false);
        if (this.pierce > 0){ this.pierce--; continue; }   // Bone Auger
        this.remove(); return true;
      }
    }

    // Act 1's cocoons: static, cannot fight back, exist purely to teach fire
    // + reload with zero risk attached. Not part of game.enemies — they have
    // no hp, no AI, no death animation — so they get their own small hit test
    // rather than being shoehorned into Enemy.hit(). Guarded because this
    // file loads before antechamber.js and Antechamber.cocoons is only ever
    // non-null while Act 1 is actually live.
    if (typeof Antechamber !== 'undefined' && Antechamber.cocoons && Antechamber.cocoons.length){
      for (let i = Antechamber.cocoons.length - 1; i >= 0; i--){
        const c = Antechamber.cocoons[i];
        const toC = new THREE.Vector3().subVectors(c.position, this.prev);
        let t = toC.dot(seg)/segLenSq;
        t = Math.max(0, Math.min(1, t));
        const closest = this.prev.clone().addScaledVector(seg, t);
        const cx = closest.x - c.position.x, cz = closest.z - c.position.z, cy = closest.y - c.position.y;
        if (Math.hypot(cx, cz) < T.hitRadiusXZ + 0.4 && Math.abs(cy) < T.hitRadiusY){
          c.parent.remove(c);
          Antechamber.cocoons.splice(i, 1);
          game.cocoonsShot++;
          Particles.emit(c.position.x, c.position.y, c.position.z, 14, 0x4a5540, 4, 1, 0.5);
          hitmarker(true);
          Sound.impact();
          this.remove(); return true;
        }
      }
    }

    // Corridor geometry: sparks on walls, ceiling, floor.
    const p = this.mesh.position;
    const hitX = Math.abs(p.x) > T.hallWidth/2 - 0.1;
    const hitY = p.y < 0.05 || p.y > T.hallHeight - 0.05;
    if (hitX || hitY){
      Particles.emit(p.x, p.y, p.z, 8, 0x00ffff, 5, 1, 0.4);
      // Wall Crawler (fix round 1, ported from v3-requiem): bounce once off
      // stone instead of dying, and let the bolt re-hit anything it already
      // grazed on the way in.
      if (this.bounces > 0){
        this.bounces--;
        if (hitX){ this.vel.x *= -1; p.x = Math.sign(p.x)*(T.hallWidth/2 - 0.15); }
        if (hitY){ this.vel.y *= -1; p.y = Math.max(0.1, Math.min(T.hallHeight-0.1, p.y)); }
        this.hitIds.clear();
        Sound.ricochet();
        return false;
      }
      this.remove(); return true;
    }
    if (this.life <= 0){ this.remove(); return true; }
    return false;
  }
  remove(){ scene.remove(this.mesh); }
}

/* ----------------------------------------------------------------------------
   10b. ENEMY PROJECTILES (v2)
---------------------------------------------------------------------------- */
const EBOLT_MAT  = new THREE.MeshBasicMaterial({ color:0xff66ff });
const EBOLT_GLOW = new THREE.MeshBasicMaterial({ color:0xff2bd0, transparent:true, opacity:.4,
                                                 blending:THREE.AdditiveBlending, depthWrite:false });
class EnemyBolt {
  constructor(from, px, pz){
    const g = new THREE.Group();
    const core = new THREE.Mesh(G.sphere8, EBOLT_MAT); core.scale.setScalar(0.13); g.add(core);
    const glow = new THREE.Mesh(G.sphere8, EBOLT_GLOW); glow.scale.setScalar(0.3); g.add(glow);
    g.position.copy(from); g.position.y += 0.25;
    scene.add(g);
    this.mesh = g;
    // Aimed at where the player is now, at head height. Slow enough to read
    // and dodge — these exist to keep you moving, not to snipe you.
    const tx = px, ty = T.eyeHeight, tz = pz;
    this.vel = new THREE.Vector3(tx - g.position.x, ty - g.position.y, tz - g.position.z)
                 .normalize().multiplyScalar(20);
    this.life = 3.5;
    this.light = new THREE.PointLight(0xff2bd0, 0.9, 4, 2);
    g.add(this.light);
  }
  update(dt, px, pz){
    this.mesh.position.addScaledVector(this.vel, dt);
    this.life -= dt;
    const p = this.mesh.position;
    const d = Math.hypot(p.x - px, p.y - rig.position.y, p.z - pz);
    if (d < 0.85){
      damagePlayer(ENEMY_TYPES.spitter.strike, true);
      Particles.emit(p.x, p.y, p.z, 12, 0xff2bd0, 4, 1, 0.4);
      toast('HIT BY SPIT', 'warn');
      this.remove(); return true;
    }
    if (this.life <= 0 || p.z > pz + 3 || Math.abs(p.x) > T.hallWidth/2 || p.y < 0.1 || p.y > T.hallHeight){
      Particles.emit(p.x, p.y, p.z, 6, 0xff2bd0, 3, 1, 0.3);
      this.remove(); return true;
    }
    return false;
  }
  remove(){ scene.remove(this.mesh); }
}

/* ----------------------------------------------------------------------------
   11. PICKUPS
---------------------------------------------------------------------------- */
class Pickup {
  constructor(x, z, type){
    const mats = PICKUP_MATS[type];
    const g = new THREE.Group();
    const core = new THREE.Mesh(G.sphere12, mats.core); core.scale.setScalar(0.3); core.castShadow = true;
    const ring = new THREE.Mesh(G.torus,    mats.ring);
    const glow = new THREE.Mesh(G.sphere12, mats.glow); glow.scale.setScalar(0.58);
    g.add(core, ring, glow);
    g.position.set(x, 0.5, z);
    scene.add(g);
    this.mesh = g; this.core = core; this.ring = ring; this.glow = glow;
    this.type = type; this.phase = Math.random()*7; this.gone = false;
    // No per-orb PointLight. Three.js keys shader programs on the scene's light
    // count, so spawning one light per pickup recompiles shaders mid-run and
    // stutters. A brighter emissive core plus an additive shell reads just as
    // far down a dark corridor and costs nothing.
  }
  update(dt, px, pz){
    if (this.gone) return;
    this.phase += dt*3;
    this.mesh.position.y = 0.55 + Math.sin(this.phase)*0.22;
    this.core.rotation.y = this.phase;
    this.ring.rotation.x = Math.PI/2;
    this.ring.rotation.z = this.phase*1.6;
    this.glow.material.opacity = 0.20 + Math.sin(this.phase*1.6)*0.09;
    const s = 1 + Math.sin(this.phase*2)*0.1;
    this.ring.scale.setScalar(s);

    const dx = px - this.mesh.position.x, dz = pz - this.mesh.position.z;
    const d = Math.hypot(dx, dz);
    // Light magnetism — orbs you *nearly* got should still feel earned.
    // Lodestone Heart (fix round 1, ported from v3-requiem) widens the pull
    // radius; game.stat.magnet defaults to 3.2 with no perk taken, matching
    // v2's flat value exactly. Pull speed is left at v2's flat 5.5 — the
    // perk's own description ("pulled from much further away") is about
    // range, not speed, and v3's own faster-pull-when-perked formula is tied
    // to that game's harder health economy, which wasn't part of this port.
    if (d < game.stat.magnet){
      this.mesh.position.x += (dx/d) * 5.5 * dt;
      this.mesh.position.z += (dz/d) * 5.5 * dt;
    }
    if (this.mesh.position.z > pz + 2){ this.remove(); return; }
    if (d < 1.4) this.collect();
  }
  collect(){
    this.gone = true;
    if (this.type === 'ammo'){
      game.reserve += 40;
      Sound.pickupAmmo();
      showPopup('+40 CHARGE', this.mesh.position, '#FFD700');
    } else {
      // Fix round 2: cap against game.stat.maxHealth, not a flat 100 — with
      // Grave Ward raising max health above 100, the old flat cap meant a
      // health pickup could actively REDUCE health (min(100, 125) == 100).
      // The +25 amount itself is unchanged; only the cap was wrong.
      game.health = Math.min(game.stat.maxHealth, game.health + 25);
      Sound.pickupHealth();
      showPopup('+25 VITALITY', this.mesh.position, '#5dffa0');
    }
    Particles.emit(this.mesh.position.x, this.mesh.position.y, this.mesh.position.z,
                   12, this.type==='ammo'?0xFFD700:0x00c24a, 4, 1, 0.5);
    updateHUD();
    this.remove();
  }
  remove(){
    this.gone = true;
    scene.remove(this.mesh);
    const i = game.pickups.indexOf(this);
    if (i > -1) game.pickups.splice(i, 1);
  }
}

function spawnPickup(x, z, type){ game.pickups.push(new Pickup(x, z, type)); }

function spawnEnemy(){
  // Brutes start appearing at 400m and slowly become more common.
  const bruteChance   = Math.min(0.26, Math.max(0, (game.distance - 400) / 3000));
  const spitterChance = Math.min(0.30, Math.max(0, (game.distance - 180) / 1800));
  const r = Math.random();
  const key = r < bruteChance ? 'brute'
            : r < bruteChance + spitterChance ? 'spitter'
            : 'crawler';
  const z = rig.position.z - 42 - Math.random()*18;
  game.enemies.push(new Enemy(z, key));
}

root.Particles = Particles;
root.Enemy = Enemy;
root.Bullet = Bullet;
root.EnemyBolt = EnemyBolt;
root.Pickup = Pickup;
root.spawnPickup = spawnPickup;
root.spawnEnemy = spawnEnemy;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
