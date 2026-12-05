# Changelog

## 0.1 — First Night
- Added a cinematic horror-themed main menu with flickering red windows, a moving silhouette, dust and moonlit mansion facade.
- Added explicit Desktop/Mobile control selection; no automatic device detection.
- Added three-day survival timer, Practice/Easy/Medium/Hard modes, pause, browser-local save and resume.
- Added a connected five-zone mansion blockout and five escape routes.
- Added first-person movement, flashlight, procedural hands, crouching, running, hiding and interaction prompts.
- Added sound-driven Granny AI states: patrol, investigate, search, chase, attack, stunned and weapon-search.
- Added procedural sound effects, cane taps, ambience, heartbeat and proximity feedback using Web Audio.
- Added inventory, dropped items, three pattern puzzles, knockout devices, traps, sound distractions and the Day 3 Grandpa ending.
- Added lazy-loading references for the user's Granny/Grandpa FBX files and selected trap/cage GLBs.
- Added a second mansion art pass: stained glass, brass door frames, sconces, ceiling beams, wall pilasters and floor runners.
- Added lazy trap-model streaming when the player approaches an active trap.
- Added Granny's optional attack animation and a faster glide chase with a guaranteed wind-up instead of random instant catches.
- Added third-person victim loading for the Day 3 drag cinematic, with a procedural body fallback and sequential ending-asset loading.
- Added proximity heartbeat feedback and material-aware footstep sound variation.
- Added Vercel static hosting configuration, asset register, license notes and structural test scripts.

## Known unfinished work
- Mansion still uses a procedural blockout with additional architectural detailing rather than the assembled detailed environment kit.
- ZIP packs for furniture, mansion interiors, first-person hands, third-person player, axe and sound effects are not extracted.
- Real recorded Granny/Grandpa voices, final score/music, and final sound design are not integrated.
- Character/animation FBX and GLB imports are configured but still require live browser and device verification.
- The `Being Carried.fbx` player model is now configured for the final drag cinematic, but rig and visual compatibility remain unverified; laying/stand-up clips are not yet integrated.
- Performance, collision, AI fairness and puzzle balance require playtesting on desktop, mobile and TV browsers.
