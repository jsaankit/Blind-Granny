# HUSH — THE LISTENER

A first-person 3D sound-survival horror browser game.

## Repositories
- Game source: this repository, `jsaankit/Blind-Granny`.
- User-supplied character, animation, prop and audio library: [`jsaankit/hush`](https://github.com/jsaankit/hush).

The game streams selected character and trap assets on demand. The 1.85 MB PSX furniture ZIP is fetched at game start and its six small GLB furniture types are extracted in browser memory; it is not bundled into the source repository. Other ZIP archives remain external and are not unpacked automatically.

## Run locally

Requirements: a recent Python 3, Node.js 20+ for validation, and a modern browser with WebGL 2.

```bash
npm run check
npm run serve
```

Open http://localhost:4173. The game uses browser ES modules and Three.js from jsDelivr. The browser also needs HTTPS access to raw.githubusercontent.com for the optional character/prop assets.

## Controls

Choose Desktop or Mobile from the start screen; the game never auto-detects a control scheme.

- Desktop: WASD/arrows to move, mouse to look, E to interact, Shift to run, C/Ctrl to crouch, F flashlight, I/Tab inventory, Esc pause.
- Mobile: on-screen movement pad, drag-look area and touch action buttons.

## Game scope

Three survival days, 15 active minutes per day (Practice mode has no timer and no Granny), four difficulty choices, a five-zone connected mansion, sound-reactive Granny AI, hiding, inventory, puzzles, traps, distractions, three knockout devices, five escape routes and a Day 3 Grandpa ending.

See [GAMEPLAY.md](GAMEPLAY.md), [ASSET_REGISTER.md](ASSET_REGISTER.md), [CHANGELOG.md](CHANGELOG.md), [GITHUB_SETUP.md](GITHUB_SETUP.md), and [LICENSE-THIRD-PARTY.md](LICENSE-THIRD-PARTY.md).

## Current limitations

This is an early playable systems foundation, not a finished photorealistic release. Physics is a lightweight X/Z capsule controller for this mostly level-floor mansion, not a full rigid-body simulation engine. The mansion is currently a procedural blockout. Granny uses collision-aware A* routing with smoothed glide acceleration. Player movement now has velocity-based acceleration/braking, swept sub-step collision, wall sliding, circular capsule-vs-box checks, cached static collider bounds and fixed 60 Hz simulation steps. Offline physics regression tests cover these mechanics; target-browser playtesting is still required. Character and selected trap/cage imports are configured for lazy loading but must still be visually verified on target browsers. The furniture archive is now used for real GLB props; the mansion pack, first-person hands, player model, weapon and sound-effect ZIPs are still not extracted. The 4.57 MB spike-trap GLB is intentionally skipped to keep downloads smaller. First-person hands and several sound effects currently use procedural implementations. Recorded character voices, final score, detailed environment art, full third-person player animation and real-device playtesting remain outstanding.

## Vercel

Import this repository into Vercel. Select **Other**, leave the build command empty, and use `.` as the output directory. `index.html` is the root entry point. Do not treat a deployment URL as tested until the game has been opened and played on target devices.

## License

Before public or commercial release, verify the exact license and attribution requirements for each user-supplied model, animation, sound and environment pack. Repository access does not grant redistribution rights.
