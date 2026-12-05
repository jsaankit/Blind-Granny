# HUSH — THE LISTENER: Gameplay and systems

## Creative pillars
1. **Sound is danger.** Steps, objects, doors, traps, and machines can expose the player's location.
2. **Blindness changes the hunt.** Granny reacts to audible events and remembered sound locations, rather than tracking the player continuously.
3. **Survival is a chain of choices.** Routes, hiding places, puzzles, decoys, and knockout windows reward planning.

## World
One connected mansion is divided into five named regions. The current 3D layout is a playable procedural blockout, not a finished photorealistic environment kit:
- Main Mansion — entrance hall, central table, pillars, first keys, and main gate route.
- Forgotten Library — shelving, reading area, cipher puzzle, and secret passage route.
- Sound Laboratory — acoustic panels, consoles, frequency lock, and freight-elevator power controls.
- Grand Auditorium — stage, seating, rescue flare and lighter route.
- Underground Tunnels — pumps, valves, traps, cage/ritual area, and flooded-tunnel route.

Connecting corridors are part of the same mansion. Some doors are locked by keys. The current content is a first playable slice. A later art pass adds ceiling beams, stained-glass panes, brass doorway trim, wall sconces, floor runners and decorative pilasters, but the supplied mansion/furniture ZIP packs are still not extracted. It still needs final environment-kit assembly and playtesting.

## Player loop and controls
The start flow explicitly asks the player to select Desktop or Mobile. It never automatically chooses a control layout.
- Desktop: WASD/arrows to move, mouse to look, E to interact, Shift to run, Ctrl/C to crouch, F for flashlight, I/Tab for inventory, Esc to pause.
- Mobile: on-screen directional pad, drag-look surface, and touch action buttons.
- First-person camera and procedural hands remain active during normal gameplay.
- The final bad-ending sequence changes the camera to a cinematic third-person view and attempts to load the user's `Being Carried.fbx` player animation. If the asset cannot be loaded, an original procedural body silhouette is used. Grandpa, the carried-player model and ritual cage are loaded one after another to reduce simultaneous network bursts.

## Three-day survival
Each survival day is 900 seconds (15 minutes) of active play. The timer stops when the game is paused or the page is hidden. Practice mode has no Granny and no timer. On capture during Days 1–2, held items are dropped at the capture position and the player wakes on the next day. Day 3 capture or time expiry triggers the Grandpa ending. Browser save data is local to that browser profile; it is not cloud-synced.

## Movement and collision physics
The mansion uses a mostly level floor, so the player has a lightweight X/Z capsule-style controller rather than a full rigid-body engine. Movement accelerates and brakes instead of instantly snapping to a fixed speed. Swept sub-steps prevent fast movement from tunnelling through thin walls; axis sliding lets the player continue along a wall after one direction is blocked. The collision shape uses circle-versus-box tests with cached static collider bounds, and gameplay updates advance in bounded 60 Hz simulation steps. Granny uses a smoothed collision-aware glide controller. Slopes, moving rigid bodies, ragdolls and platform-specific feel still require live device playtesting.

## Blind Granny
Granny's locomotion is a supernatural glide with a subtle hover; no walk/run clip drives her movement. Her behaviour states include patrol, investigate, search, chase, attack, stunned, and weapon-search. She uses an 8-direction A* route planner against mansion collision geometry, avoids diagonal wall-corner cuts, and replans periodically as a moving sound source changes position. Her glide eases into speed and uses swept collision/slide movement to prevent route-following from clipping through walls. Closed door panels are treated as passable route links; when she reaches a door, she opens it before continuing. Sound range is attenuated by blocking geometry. Repeated decoys become less effective for a short memory window. Her hearing, movement and search pressure scale with difficulty and day. A short attack wind-up is used to leave an escape opportunity, but AI balance still requires real playtesting.

When a knockout device succeeds, Granny remains stunned for its configured period. A player may remove her weapon during the stun. If she wakes without it, she searches for it and cannot attack until it is recovered. A minimum recovery delay is applied.

## Puzzles and exits
Current puzzle patterns are prototype interactions and should be balanced in playtests:
- Library Cipher — the three-symbol page sequence opens the secret passage.
- Frequency Lock — a low/high/mid signal sequence restores Sound Laboratory power.
- Flood Gate — a valve sequence drains the underground route.

Exit requirements:
- Main Gate — Iron Gate Key.
- Freight Elevator — fuse, crank, and restored laboratory power.
- Rooftop Rescue — flare and lighter.
- Secret Passage — solved library cipher.
- Flooded Tunnel — drained flood gate.

## Traps and sound distractions
Four primary trap archetypes are represented, with additional placements in the mansion. Traps cause damage, noise and temporary movement slowdown; the player can disarm nearby traps. Disarming requires the player to remain still; movement cancels the attempt. Optional 3D trap models use bounded retries so a failed download does not trigger a network request every frame. Environment decoys include a loose bottle, hanging bell, old radio, and loose metal pipe. The AI records repeated decoy use and reduces its reaction to identical repeated patterns.

## Knockout devices
- Sonic Overload — 90 seconds.
- Resonance Trap — 120 seconds.
- Silent Frequency — 180 seconds.

The current device/puzzle interactions are a prototype. Required item placement, device activation, animation/audio feedback and fair range tuning still need a full playthrough.

## Bad ending
If the player is captured or runs out of time on Day 3, the game loads Grandpa, a third-person drag sequence, a ritual cage and an original fictional ritual-room sequence. The ending is atmospheric and non-graphic.

## Current scope / known limitations
This is a playable systems foundation, not a finished AAA or photorealistic release. The mansion presently uses procedural geometry, texture noise, low-cost lighting and particles. The downloaded Granny/Grandpa/trap/cage files are fetched lazily from the user-supplied asset repository; a successful import on the target browser has not yet been confirmed. ZIP archives are documented but are not extracted by this web app. First-person hand meshes are procedural and not yet the downloaded hand archive. Real recorded voices, final music, optimized baked lighting, complete environment kit assembly, and an end-to-end device playtest remain outstanding.
