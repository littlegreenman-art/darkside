# DARKSIDE: public release and update backlog

Written 2026-12-19 by Claude Code, at Zach's request, for whichever session picks up game updates next.

## What is public (verified 2026-12-19)

- Repo: https://github.com/littlegreenman-art/darkside (public, MIT licence on the code)
- Play link: https://littlegreenman-art.github.io/darkside/ (GitHub Pages, served from `main`)
- Issues and Discussions are on. Two issue forms: "How did it feel?" (label `feedback`) and "Something broke".
- Only `main` was pushed: the launcher, the original, and prototypes v1, v2, v3.
- Checked on the live site: the launcher and all four builds return 200, and v1 loads with no console errors.

## What is still local only (Zach's decision: "not ready yet")

- Branch `feat/demo-level` (the story demo, Act 1 only)
- `art/`, `rust-prototype/`, `PROJECT-MAP.md`, `docs/ART-PIPELINE.md`, `docs/handoffs/` (all uncommitted)

Do not push any of these until Zach says so.

## Things the next session must know

- **Commit history was rewritten on 2026-12-18** to replace Zach's Gmail address with his GitHub no-reply
  address. Every commit hash on both branches changed. Older docs that quote a hash point at the old ones.
- **Backup of the pre-rewrite repo:** `games/Infinite Shooter_game backup 2026-12-18 before email rewrite.bundle`.
- **`refs/original/` still holds the old Gmail commits** (left by `git filter-branch` as an undo). Never push
  them. Push branches by name (`git push origin main`), never `--all` or `--mirror`.
- This repo's `user.email` is set to the no-reply address. Keep it.
- `main` is checked out in a git worktree under a temporary folder that may no longer exist. If
  `git worktree list` shows a missing path, run `git worktree prune`, then add a fresh worktree for `main`.
  The main folder stays on `feat/demo-level`; other agents work there, so do not switch its branch.
- Each prototype is one self-contained HTML file. A change to shared behaviour has to be made in each file.

## Backlog (nothing here is started)

1. **Touch controls, v2 Overdrive first.** No build has any touch handling, so the game cannot be played
   on a phone. Zach likes v2 most ("more snappy and more arcadey", like a light-gun arcade game). Proposed:
   tap-and-drag to aim and fire, two on-screen buttons to strafe, buttons for jump and Overdrive. Then
   port to v1 and v3 if it feels right.
2. **Gameplay GIF** at the top of `README.md`, about 10 seconds, ideally of v2. Zach records it (Claude's
   browser pane cannot capture the mouse, so Claude cannot play the game).
3. **"Best on a computer" note** next to the play link in `README.md` and on the launcher, until touch
   controls exist.
4. **Pointer-lock failure is unhandled.** When the browser refuses pointer lock (seen in an embedded
   pane: `WrongDocumentError`), the promise rejection is uncaught and the game sits on the pause screen.
   Catch it and show a message. Not yet confirmed whether this affects any normal browser.
5. **Real play-test by Claude has not happened.** Loading and rendering were checked; input, combat and
   the death/restart loop were not. Zach has played it and says it is fun.
6. **Feedback round.** Zach sends the play link to three to five people and asks them to file a
   "How did it feel?" note. These are evidence for his Claude Corps application (due 2027-02-28).
7. **Website.** Zach is adding the game to his own site himself, using Astra.
8. **Later:** publish the art, station kit and Rust prototype when Zach says they are ready; the licence
   note in `CONTRIBUTING.md` already says art stays all rights reserved.
