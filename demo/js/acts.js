(function (root) {
  'use strict';

  /* --------------------------------------------------------------------------
     The act state machine.

     The demo is five acts in a fixed order — antechamber, fork, run, arena,
     ending — and each one owns the player's movement mode, what is spawning,
     and what is on screen. Transitions are strictly ordered and single-visit
     ON PURPOSE: an act entered twice would re-run its enter() and rebuild
     geometry that is already in the scene, and an act skipped would leave the
     player controller in whatever mode the previous act set. Both fail
     silently and at a distance from their cause, so both throw here instead.
  -------------------------------------------------------------------------- */
  function create(defs) {
    const order = defs.ORDER;
    const m = { current: null, visited: [] };

    m.enter = function (name) {
      if (order.indexOf(name) === -1) throw new Error('unknown act: ' + name);
      if (m.visited.indexOf(name) !== -1) throw new Error('act already visited: ' + name);

      // The only legal entry is the one immediately after the current act —
      // or the first act, from a fresh machine.
      const want = m.current === null ? 0 : order.indexOf(m.current) + 1;
      if (order.indexOf(name) !== want) {
        throw new Error('act entered out of order: ' + name +
                        ' (expected ' + (order[want] || 'none') + ')');
      }

      if (m.current && defs[m.current].exit) defs[m.current].exit();
      m.current = name;
      m.visited.push(name);
      if (defs[name].enter) defs[name].enter();
    };

    m.advance = function () {
      const i = order.indexOf(m.current);
      if (i === -1) return m.enter(order[0]);        // fresh machine: open act one
      if (i >= order.length - 1) return;             // already at the end: no-op
      m.enter(order[i + 1]);
    };

    m.update = function (dt) {
      if (m.current && defs[m.current].update) defs[m.current].update(dt);
    };

    // Start the sequence over. A run is one pass through the acts, but one
    // page load can hold many runs — a retry after a death starts a new one —
    // so single-visit has to be reset between runs. The current act's exit()
    // fires first: exit() is what tears down that act's geometry and cancels
    // anything it owns, and skipping it would leave the old act's room in the
    // scene with a second copy about to be built on top of it.
    m.reset = function () {
      if (m.current && defs[m.current].exit) defs[m.current].exit();
      m.current = null;
      m.visited = [];
    };

    return m;
  }

  root.Acts = { create };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
