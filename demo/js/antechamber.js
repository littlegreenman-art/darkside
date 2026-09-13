(function (root) {
  'use strict';

  /* ------------------------------------------------------------------------
     ACT 1 — THE ANTECHAMBER (spec §3, "Act 1 — The Antechamber")

     A single hand-placed room, 26 deep x 14 wide. The player enters at z=0
     with nothing — no weapon, no HUD but a depth reading — and walks the
     length of it toward a plinth lit by one shaft of light. Ninety seconds
     of nothing happening is the point: it is what makes Act 3 land.

     Layout along z, entrance (0) to far wall (-26):
       0 .......... -8 ......... -13,-15,-17.5 ... -19 |gap| -22.5 ... -25.8
       entrance     plinth        three cocoons       (dash-only void)  window

     The plinth sits BEFORE the cocoons on purpose: the player is drawn to
     the only lit thing in a dark room, takes the gauntlet, and only then
     turns to find something to try it on. Physically nothing stops them
     from walking up to the cocoons first — but shoot() is a no-op until
     game.hasGauntlet is true (see player.js), so the ordering the spec
     describes (gauntlet, then cocoons) is enforced by the weapon, not by
     level geometry the player could bump into.
  ------------------------------------------------------------------------ */

  // The floor is deliberately built as two slabs with nothing between them
  // rather than one plane with a hole cut in it — Three's PlaneGeometry can't
  // punch a hole, and a literal gap in the mesh is both simpler and cheaper
  // than carving one out of a single slab.
  const GAP_NEAR = -19;     // near edge: last solid ground before the pit
  const GAP_FAR  = -22.5;   // far edge: 3.5 units, just past a dashing player's reach at a walk

  const PLINTH_POS = { x: 0, z: -8 };
  const PICKUP_RADIUS = 1.5;

  // When the omen surge lands, in seconds of ACT time — counted by
  // ANTECHAMBER.update in main.js, never by a wall-clock timer, because the
  // omen must stop when the act ends and hold while the game is paused.
  // Twelve seconds lets the player start walking while most of the room is
  // still ahead of them: early enough that the warning can matter later.
  // Exported as a writable property so tests can bring it forward.
  const OMEN_AT = 12;

  let built = null;

  function build() {
    const THREE = root.THREE, scene = root.scene, World = root.World;
    const g = new THREE.Group();

    // Room shell: reuse the station materials so Act 1 and Act 3 are visibly
    // the same place, not a different demo bolted onto the front.
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 26), World.M.ceil);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5, -13); g.add(ceil);
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), World.M.wall);
      w.rotation.y = side * -Math.PI / 2;
      w.position.set(side * 7, 2.5, -13);
      w.receiveShadow = true; g.add(w);
    }

    // Floor, split around the gap (see header). Depths: 19 + 3.5(void) + 3.5.
    const floorNear = new THREE.Mesh(new THREE.PlaneGeometry(14, 19), World.M.floor);
    floorNear.rotation.x = -Math.PI / 2; floorNear.position.set(0, 0, -9.5);
    floorNear.receiveShadow = true; g.add(floorNear);
    const floorFar = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), World.M.floor);
    floorFar.rotation.x = -Math.PI / 2; floorFar.position.set(0, 0, -24.25);
    floorFar.receiveShadow = true; g.add(floorFar);

    // A dim floor, deep below the gap, so the missing floor reads as a drop
    // into a shaft rather than as a rendering glitch where geometry should be.
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(14, GAP_NEAR - GAP_FAR), World.M.dark);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.set(0, -3, (GAP_NEAR + GAP_FAR) / 2);
    g.add(abyss);

    // A window at the far end. The player's first sight of space, and the
    // surface the omen surge will blot (spec §2, "the earliest tell").
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), World.STAR_MAT);
    glass.position.set(0, 2.6, -25.8); g.add(glass);

    // The plinth, lit by one shaft. It is the only bright thing in the room,
    // which is what pulls the player forward through ninety seconds of
    // nothing happening.
    const plinth = new THREE.Mesh(World.G.cyl, World.M.metal);
    plinth.scale.set(0.6, 1.0, 0.6); plinth.position.set(PLINTH_POS.x, 0.5, PLINTH_POS.z); g.add(plinth);
    const shaft = new THREE.SpotLight(0xbfe6ff, 3.2, 14, 0.34, 0.6, 2);
    shaft.position.set(PLINTH_POS.x, 5, PLINTH_POS.z); shaft.target = plinth; g.add(shaft, shaft.target);

    const gauntlet = new THREE.Mesh(World.G.box, new THREE.MeshStandardMaterial({
      color: 0x38474a, roughness: .5, metalness: .8,
      emissive: 0x0a3038, emissiveIntensity: 1.4
    }));
    gauntlet.scale.set(0.34, 0.22, 0.5); gauntlet.position.set(PLINTH_POS.x, 1.25, PLINTH_POS.z); g.add(gauntlet);

    // Two dim ceiling fixtures — the corridor's own habit of a light every
    // segment or two, reused here. Screenshot review found that without
    // them, everything past the plinth's narrow spotlight cone (a 0.34 rad
    // half-angle reaches only ~1.6m of floor width) was flat black: the
    // cocoons and the gap's edge, the two things Act 1 most needs the player
    // to actually see, were both invisible. Intensity is kept low enough
    // that the plinth is still the only thing that reads as BRIGHT.
    //
    // Base intensity is recorded per-light (userData.baseIntensity) so
    // main.js's ANTECHAMBER.update can scale it by World.darkFactor every
    // frame — the
    // same collapse the corridor's own lights get. Without that these two
    // fixtures would stay fully lit straight through the omen surge, which
    // would blunt the one beat this whole act exists to teach.
    const roomLights = [];
    [[-14, 0xffc98a], [-21, 0x8fb0d0]].forEach(([z, color]) => {
      // 0.28, not the corridor pool lights' 0.85: those exist over floor the
      // player is meant to stand in and trust; these exist only so the
      // cocoons and the gap are visible at all. Screenshot review found 0.55
      // combined with a cocoon's own emissive blew the nearest cocoon out
      // into a flat pale disc under ACES tonemapping.
      const fixture = new THREE.PointLight(color, 0.28, 13, 2);
      fixture.position.set(0, 4.7, z);
      fixture.userData.baseIntensity = 0.28;
      g.add(fixture); roomLights.push(fixture);
    });

    // Three inert cocoons between the plinth and the gap — targets that
    // cannot hurt you, so the first shots the player ever fires teach the
    // weapon with zero risk attached. A low self-glow (the same trick
    // world.js's ENEMY_MATS uses for corridor creatures) keeps them legible
    // against the room's darkness without relying on hitting a light cone.
    const cocoons = [];
    [[-4, -12], [4.5, -14.5], [-2, -17]].forEach(([x, z]) => {
      const c = new THREE.Mesh(World.G.sphere12, new THREE.MeshStandardMaterial({
        // .18 emissive matches world.js's ENEMY_MATS exactly (see its own
        // comment: enough self-glow to stay legible in the dark without a
        // dedicated light). A first pass at .35, combined with the room
        // fixtures added alongside this, blew each cocoon out into a flat
        // pale disc under ACES tonemapping — confirmed by screenshot, fixed
        // by matching the value that already works for corridor creatures.
        color: 0x4a5540, roughness: .95, emissive: 0x4a5540, emissiveIntensity: .18
      }));
      c.scale.set(0.5, 0.75, 0.5); c.position.set(x, 2.4, z);
      c.userData.cocoon = true; g.add(c); cocoons.push(c);
    });

    scene.add(g);
    built = { group: g, plinth, gauntlet, cocoons, shaft, roomLights, gap: { near: GAP_NEAR, far: GAP_FAR } };

    // Published onto the module object (not just the return value) so
    // main.js's per-frame ANTECHAMBER.update — which needs to read the live
    // cocoon list, gap bounds and room lights every frame — and entities.js's
    // Bullet hit test don't have to cache their own copy that could go stale.
    root.Antechamber.plinthPos = PLINTH_POS;
    root.Antechamber.cocoons = cocoons;
    root.Antechamber.gap = built.gap;
    root.Antechamber.roomLights = roomLights;

    return built;
  }

  function teardown() {
    if (!built) return;
    root.scene.remove(built.group);
    built = null;
    root.Antechamber.cocoons = null;
    root.Antechamber.gap = null;
    root.Antechamber.roomLights = null;
  }

  // The only surge in the game that cannot hurt you. Three seconds long, and
  // the entire reason the boss fight works later (spec §9, "never cut"): the
  // player has to have already lived through this exact light pattern once,
  // harmlessly, before it can mean anything the second time.
  function triggerOmenSurge() {
    const dark = root.dark;
    dark.clearPools();
    dark.registerPool({ id: 'ante', x: 0, z: -12, radius: 30 });   // whole room survives
    dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 1.5, surgeTime: 3.0 }));
    root.Antechamber.omenFired = true;
    // The silhouette crosses during the TELL (0.5s-2.0s into the plan), not
    // mid-SURGE. This was tried the other way first and screenshotted: by
    // full SURGE the window (STAR_MAT) has faded to near-black (applyDark's
    // k=0.03) and a pure-black silhouette against a near-black window is
    // invisible — the whole beat disappeared. During TELL the window is only
    // dimmed to k=0.30 (World.applyDark), which is exactly enough contrast
    // for a dark shape to read against it while the room is still visibly
    // dimming, not yet fully dark.
    setTimeout(() => root.Antechamber._walkSilhouette(), 700);
  }

  // A tall, thin, dark shape that crosses the far end of the room in front of
  // the window and is gone. Never explained, never fought, never seen again
  // until it matters (spec §3, beat 1) — that silence is the whole design.
  function _walkSilhouette() {
    // triggerOmenSurge schedules this 700ms out. If the room was torn down in
    // between — the player left Act 1, or died and retried — there is no
    // doorway left for it to cross, so it must not appear in the corridor.
    if (!built) return;
    const THREE = root.THREE;
    const m = new THREE.Mesh(root.World.G.box,
      new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
    m.scale.set(0.5, 3.4, 0.5);
    m.position.set(-6, 1.7, -25);
    root.scene.add(m);
    const t0 = performance.now();
    (function step() {
      const k = (performance.now() - t0) / 1200;
      if (k >= 1 || !built) { root.scene.remove(m); return; }
      m.position.x = -6 + k * 12;
      // A slight vertical bob sells an unnaturally long, uneven gait rather
      // than a shape sliding on rails.
      m.position.y = 1.7 + Math.abs(Math.sin(k * 9)) * 0.25;
      requestAnimationFrame(step);
    })();
  }

  // Zelda rules (spec §3, "the gauntlet"): everything stops, the item
  // resolves, and only then does control come back. Idempotent — proximity
  // pickup in ANTECHAMBER.update and a direct test call must not double-fire.
  function takeGauntlet() {
    const game = root.game;
    if (game.hasGauntlet) return;
    game.hasGauntlet = true;
    if (built) built.group.remove(built.gauntlet);
    root.Player.dashCharges = root.Player.dashMax;
    root.Sound.itemGet();
    root.HUD.reveal();
    root.HUD.toast('THE GAUNTLET', 'good');
  }

  root.Antechamber = {
    build, teardown, triggerOmenSurge, takeGauntlet,
    omenFired: false,
    cocoons: null, gap: null, plinthPos: null, roomLights: null,
    _walkSilhouette,
    PICKUP_RADIUS,
    OMEN_AT
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
