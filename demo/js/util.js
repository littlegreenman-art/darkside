(function (root) {
  'use strict';

  // mulberry32 — small, fast, and good enough that seeded runs are reproducible.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const Util = {
    rng,
    clamp: (v, lo, hi) => v < lo ? lo : v > hi ? hi : v,
    pick: (r, arr) => arr[Math.floor(r() * arr.length)],
    lerp: (a, b, t) => a + (b - a) * t,
    // Shuffle a COPY; callers must never have their source array reordered.
    shuffle: (r, arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
  };

  root.Util = Util;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
