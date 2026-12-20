# Tonight's acceptance checklist

Record PASS / FAIL / UNRUN with evidence. Do not mark a box merely because code was written.

## Gemini: playable prototype

- [ ] New Rust window opens with launch command from README.
- [ ] Move, jump and dash; readable camera follows hero.
- [ ] Four platforms have correct heights and actual gaps; no invisible floor.
- [ ] Dash cannot pass through walls; ascending under a platform does not teleport player onto it.
- [ ] Three falls reset cleanly to last safe checkpoint.
- [ ] Gauntlet gates dash/fire; pre-pickup recharge cannot unlock either.
- [ ] Cyan pools' visible boundaries agree with actual safety; below-platform player takes appropriate risk.
- [ ] Warning survives muted audio; at least one reachable safe destination remains.
- [ ] Pause/focus loss freezes simulation; no catch-up damage on resume.
- [ ] Laser starts from right arm and stops at the actual hit; walls block targets.
- [ ] Pure rule tests, formatting and build checks run successfully.
- [ ] If boss delivered: body/closed helmet immune, open helmet vulnerable, reachable safe shot exists.
- [ ] If ending delivered: death restores lights/opens exit once; player can walk through.
- [ ] Restart after completion/death clears all old progression/effects.
- [ ] One natural uninterrupted playthrough reaches the advertised finish.
- [ ] Missing art uses visible fallback and clear warning.
- [ ] README identifies completed milestone, controls, versions and untested targets.

## Claude: modular 3D art

- [ ] Editable new .blend saved; original robot/rig/reference files intact.
- [ ] Eight stable module IDs match the shared contract.
- [ ] Metre scale, axes, identity roots and documented pivots verified after export.
- [ ] Doors have clear openings, platforms have usable top surfaces, rings are noncolliding.
- [ ] Repeated floors/walls join without cracks, overlaps or z-fighting.
- [ ] Both 1024 texture sets repeat cleanly in 3×3 preview.
- [ ] Basecolor does not contain baked scene lighting; data textures are marked appropriately.
- [ ] GLBs reimport with expected materials and no missing images.
- [ ] Manifest contains actual dimensions/collider metadata and verified counts.
- [ ] Kit overview and assembled corridor preview show consistent visual quality.
- [ ] Game-engine material/scale result checked by Gemini, or explicitly marked pending.
- [ ] No extra robot-proportion approval or finished-game claim inferred from storyboard approval.

## Final handoff to Zach

Each assistant answers: what files exist, how to open/run them, which checks actually passed, what is unfinished, and the next one useful task. Include at least one screenshot of the actual delivered result. Do not substitute the concept storyboard for an in-game screenshot.
