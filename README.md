# HUSH — THE LISTENER

A first-person 3D sound-survival horror browser game.

## Source

This is the game-source repository. User-owned character, animation, prop and audio archives remain in [jsaankit/hush](https://github.com/jsaankit/hush) and are loaded selectively at runtime from raw GitHub asset URLs.

## Run locally

```bash
python3 -m http.server 4173
```

Open http://localhost:4173. The game uses browser ES modules, WebGL 2 and Three.js from jsDelivr.

## Host on Vercel

Import this repository into Vercel. Use the **Other** framework preset, leave build command empty, and use `.` as the output directory. The app is a static site with `index.html` at the root.

## Controls

Choose Desktop or Mobile from the start screen; the game never auto-detects the control scheme. Desktop: WASD, mouse, E, Shift, Ctrl, F, Tab and Esc. Mobile: on-screen joystick and action buttons.

## Current build

See [GAMEPLAY.md](GAMEPLAY.md), [ASSET_REGISTER.md](ASSET_REGISTER.md), [CHANGELOG.md](CHANGELOG.md), and [LICENSE-THIRD-PARTY.md](LICENSE-THIRD-PARTY.md).

## Important

The source includes a procedural mansion blockout and procedural hand/weapon placeholders. FBX/GLB assets are loaded lazily from the separate user asset repository. External CDN loading and live 3D gameplay must be verified on the intended browsers before release.
