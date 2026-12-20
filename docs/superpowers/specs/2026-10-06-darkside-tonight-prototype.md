# DARKSIDE: tonight's prototype and modular art brief

Date: October 6, 2026, America/Los_Angeles.
Status: execution brief prepared under Zach's delegation of routine choices. Work is not yet implemented.

## Current decisions and precedence

Zach explicitly selected art/visual-development/storyboard-v3-action-rev3.png by its exact filename. This is the approved visual direction. Preserve the brighter Roy, cyan fired laser into the lamp creature's HELMET, green corridor and raised light-pool platform course. Earlier filename confusion is resolved.

Zach calls this a prototype, prefers Rust, requests a handoff to Gemini and Claude for the next few hours, and wants Claude to redesign the 3D environment in Blender as polished, tileable, modular artwork. He said "i defer to you hoenstly."

Delegated choices for this brief: desktop first, Rust with Bevy, a readable third-person camera, Gemini owns game implementation and integration, Claude owns new Blender environment art. These are practical choices for a bounded prototype, not an approval of a finished engine migration or final robot proportions. Preserve the original HTML/JavaScript game for reference.

Read this brief before the September demo spec. The September document remains mechanics/story reference, but its browser-only architecture, two full routes, procedural run and three boss phases are outside tonight's reduced scope.

## What success looks like tonight

Primary game deliverable: a small playable 3D green-corridor course, with moving, jumping, dashing, safe pools, falling/reset and a cyan laser target.
Primary art deliverable: eight reusable Blender modules, two genuinely repeating surface materials, a polished assembled corridor preview, GLB exports and an export manifest.
Stretch game deliverable: a one-phase lamp-boss encounter followed by a walkable warm exit, completing a 2–4 minute prototype.
The evening estimates in the plan are planning budgets, not guaranteed completion times. Toolchain setup or rendering can consume the budget.

## Prototype flow

1. Wake: green robot by an aura pedestal; one harmless warning/dimming event.
2. Equip: acquire the right-arm gauntlet; shoot three practice targets. A Roy reference portrait may appear at the bench if already available; no new dialogue or character remodel is required tonight.
3. Traverse: four raised platforms, clear cyan landing pools and purple-black gaps. Teach jump then dash. Each successful landing is a checkpoint.
4. Confront, if the course is stable: four arena pools, one readable surge cycle, a lamp creature with a HELMET aperture.
5. Exit: defeat opens a warm door, stars return, walk through to a small completion panel.

A fork, Pizza MD cameo, procedural beats, relics, Overdrive, multiple bosses, polished character animation, voiceover and multiplayer wait for another session. Keep them in the larger storyboard; do not build them at the cost of reliable movement.

## Game rules

Use metres, Y up and forward -Z in game. Structural kit: 2 m grid, 0.5 m placement increments. Robot proxy height 1.6 m.
Controls: WASD camera-relative motion; mouse aim/camera; Space jump; Shift dash; left click fire; Escape pause/release pointer; R restart after failure or completion.
Starting tuning: speed 5 m/s, jump velocity 6 m/s, gravity 18 m/s²; dash 12 m/s for 0.20 s, two charges, 1.2 s sequential recharge. These values are adjustable playtest starting points, not locked art dimensions.
Before acquisition, both firing and dash are explicitly disabled. Regenerating charges must not bypass this lock.
The camera follows above/behind the hero so landing surfaces remain visible. Camera collision prevents walls from hiding the player.
The gauntlet is on the robot's anatomical RIGHT arm. Roy's cyan hand is his LEFT. Roy: black swept hair, huge round blue glasses, red vest/purple hood, teal alien shirt, ochre trousers. Do not invent new Roy anatomy.
Keep the robot's v6 shape language. Original model proportions remain unapproved; a temporary proxy may establish scale.

Prototype surge cycle: calm 8 s, star blot 0.5 s, tell 1.5 s, surge 4 s, recovery 1.5 s. At least one reachable safe pool survives every damaging surge; survivors pre-brighten. Sound-off play must remain readable.
Damage only during surge: 12 HP/s in darkness, 20 HP/s after two continuous seconds outside safety. Crossing safety resets the exposure ramp. Use elapsed simulation time, not frames.
Safety is a world-space cylinder belonging to one platform: horizontal radius plus vertical range from surface -0.1 m to surface +2 m. It must never protect a player falling below the platform. Collision and safety use the same platform transform.
Fall below Y=-6 or reach zero health: reset to last safe checkpoint with 100 HP, zero velocity and safe calm lighting. Freeze game timers and damage while paused.
One-phase boss: 100 HP; open helmet only during surge; 10 damage per accepted shot, 0.25 s fire interval. Closed helmet/body hits deal zero. Every hit requires line of sight; geometry blocks shots. Surviving pools must include a place with line of sight to the aperture. Cyan beam is a short-lived visual for a ray hit; avoid an extra projectile engine tonight.
Boss death happens once, cancels damage/surge, restores light, opens exit. Restart clears boss state, projectiles/effects, gauntlet ownership, dash state, checkpoint and timers.

## Visual bar

Creepy-cozy toy-like retro spacecraft; jade/emerald enamel, rounded industrial forms, deliberate seams, brass and sodium-orange accents, cyan safe light and purple-black danger. Big buttons, CRT waves and a green aura belong to the same tech family as the robot's face.
"Polished" means consistent scale, bevels, palette, shading, silhouette and readable light, not dense greebles or a generic military corridor.
The green face inside the lamp helmet is small, leaving empty glass around it. The boss has very long thin legs, one large pincer and one thin arm. No glowing chest core.
Game emission/fog and pool animation are engine responsibilities; Blender beauty lighting is not automatically a game lighting system.

## Authority and preservation

New game code goes in rust-prototype/. New environment art goes in art/modular-station/v1/. Existing demo/, original/, prototypes/, approved storyboard, logos and robot source stay intact.
Do not execute downloaded reverse-engineering/modding tools or install a large tool collection. They are research references and do not supply this original game automatically.
Ask once before required installations, as Zach's working instructions require. Explain the exact Rust/Bevy setup; no new permission is needed for ordinary reversible work within the agreed new folders.
Do not claim a runnable game, exported asset or passing test without actually checking it. If the tool is unavailable, deliver source and say exactly what was not run.
