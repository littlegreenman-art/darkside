(function (root) {
  'use strict';

  const BLOT_LEAD   = 0.5;   // stars go out this long before the tell (spec 2)
  const RECOVERY    = 1.5;
  const DMG_BASE    = 12;    // health/second in darkness
  const DMG_RAMPED  = 20;    // after RAMP_AFTER continuous seconds
  const RAMP_AFTER  = 2.0;
  const PREBRIGHTEN = 1.6;   // peak multiplier on a surviving pool during the tell

  function create(opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const poolList = [];
    const poolById = Object.create(null);

    const d = {
      state: 'CALM',
      onStateChange: opts.onStateChange || null,
      timeInDark: 0,
      _t: 0,
      _plan: null,
      _survivors: null
    };

    function setState(s) {
      if (d.state === s) return;
      d.state = s;
      if (d.onStateChange) d.onStateChange(s);
    }

    d.registerPool = function (p) {
      const pool = { id: p.id, x: p.x, z: p.z, radius: p.radius };
      poolList.push(pool);
      poolById[p.id] = pool;
      return p.id;
    };
    d.clearPools = function () {
      poolList.length = 0;
      for (const k in poolById) delete poolById[k];
    };
    d.pools    = () => poolList.slice();
    d.pool     = id => poolById[id];
    d.hasPool  = id => Object.prototype.hasOwnProperty.call(poolById, id);

    // Chooses which pools survive. The clamp is the whole safety property:
    // a surge with zero survivors is unsurvivable, so survivorCount is forced
    // into [1, poolList.length] no matter what the caller asks for.
    d.planSurge = function (o) {
      o = o || {};
      const n = Math.max(1, Math.min(poolList.length, o.survivorCount || 1));
      const order = poolList.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const t = order[i]; order[i] = order[j]; order[j] = t;
      }
      return {
        survivors: order.slice(0, n).map(p => p.id),
        tellTime:  o.tellTime  != null ? o.tellTime  : 1.5,
        surgeTime: o.surgeTime != null ? o.surgeTime : 4.0
      };
    };

    d.beginSurge = function (plan) {
      d._plan = plan;
      d._survivors = plan.survivors.slice();
      d._t = 0;
      setState('BLOT');
    };

    d.cancel = function () {
      d._plan = null; d._survivors = null; d._t = 0;
      setState('CALM');
    };

    d.update = function (dt) {
      if (!d._plan) return;
      d._t += dt;
      const p = d._plan;
      const tellStart  = BLOT_LEAD;
      const surgeStart = tellStart + p.tellTime;
      const surgeEnd   = surgeStart + p.surgeTime;
      const done       = surgeEnd + RECOVERY;

      if (d._t < tellStart)       setState('BLOT');
      else if (d._t < surgeStart) setState('TELL');
      else if (d._t < surgeEnd)   setState('SURGE');
      else if (d._t < done)       setState('RECOVERY');
      else                        d.cancel();
    };

    // During BLOT/TELL/RECOVERY everything is still lit — the threat is only
    // real during SURGE. That is what makes the tell a warning rather than a
    // punishment.
    d.isLit = function (x, z) {
      const surging = d.state === 'SURGE';
      for (let i = 0; i < poolList.length; i++) {
        const pool = poolList[i];
        if (surging && d._survivors.indexOf(pool.id) === -1) continue;
        const dx = x - pool.x, dz = z - pool.z;
        if (dx * dx + dz * dz <= pool.radius * pool.radius) return true;
      }
      return false;
    };

    // 1.0 is normal. Survivors rise toward PREBRIGHTEN across the tell; this is
    // the visual half of the redundantly-encoded warning (spec 2).
    d.poolBrightness = function (id) {
      if (!d._plan || d._survivors.indexOf(id) === -1) {
        return d.state === 'SURGE' ? 0 : 1;
      }
      if (d.state === 'TELL') {
        const into = (d._t - BLOT_LEAD) / d._plan.tellTime;
        return 1 + (PREBRIGHTEN - 1) * Math.min(1, Math.max(0, into));
      }
      return d.state === 'SURGE' ? PREBRIGHTEN : 1;
    };

    d.damageFor = secs => secs >= RAMP_AFTER ? DMG_RAMPED : DMG_BASE;

    // Call once per frame with the player's position; returns damage to apply.
    // Only a SURGE is dangerous. Outside one the corridor's ambient and key
    // lights are at full, so there is no darkness to stand in — an unlit
    // segment is a visible warning about where you do not want to be when the
    // lights go, not a hazard in its own right.
    //
    // Without this gate, every segment that rolled unlit was a permanent
    // damage zone. Pools are radius 6.2 on 10m spacing, so one missing segment
    // leaves a ~7.6m hole, and a player who did nothing wrong bled out at 67m
    // with darkState CALM the whole way. Measured, not theorised.
    d.tickPlayer = function (dt, x, z) {
      if (d.state !== 'SURGE' || d.isLit(x, z)) { d.timeInDark = 0; return 0; }
      d.timeInDark += dt;
      return d.damageFor(d.timeInDark) * dt;
    };

    return d;
  }

  root.Dark = { create, BLOT_LEAD, RECOVERY, PREBRIGHTEN };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
