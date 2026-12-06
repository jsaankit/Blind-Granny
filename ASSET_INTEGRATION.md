# HUSH — THE LISTENER: asset integration notes

This branch adds a lazy asset bridge. Binary source assets remain in the owner's `jsaankit/hush` repository and are fetched only when their feature is used.

## Already used by the original game
- Granny FBX character and her idle, scream, yell, knockout and attack animation sources.
- Grandpa FBX, the carried-player FBX, Grandpa's carrying animations and the ritual cage.
- Bear-trap GLB, furniture pack GLBs (chairs, couch, fridge, mattress, shelf and vase).
- Procedural mansion geometry, three puzzles, five escape markers, sound-reactive Granny AI and procedural Web Audio.

## Added by this branch
- First-person FPS Arms FBX with its texture maps. It replaces the procedural hands on desktop when Standard/Cinematic quality is selected. Low quality, mobile and TV/Gamepad retain the lightweight fallback.
- Modular mansion arch and carpet GLBs. They add decorative details on desktop Standard/Cinematic quality; all remain non-colliding decoration.
- Spike-trap GLB, loaded only when an active spike trap is close to the player. The procedural trap remains the fallback.
- Five selected MP3 sound samples from the 37 Sounds Horror Starter Kit: Foot A, Foot B, Creature A, Creature C and Madness A. They replace selected procedural footsteps, whisper, sting and alert sounds. No weapon/gun sounds are used.

## Assets intentionally not auto-installed
- The 3rd-person ReadyPlayerMe archive is not substituted for the carried-player FBX until skeleton/animation compatibility is verified.
- The Granny Nightmare trap ZIP contains texture maps but no mesh; its texture/UV compatibility is not yet verified.
- The hand-painted axe ZIP contains a texture only and is not used because the game design has no combat.
- The larger Horror SFX Pack is not loaded automatically to avoid an unnecessary large download; the lighter horror starter pack supplies the selected effects.
- Walking, melee, spell-casting and praying clips are not forced onto Granny. The supernatural gliding movement remains deliberate; ordinary walking would change the intended character behaviour.

## Licensing
Repository presence is not proof of redistribution rights. Check the original asset-store/source licences before public commercial distribution. This branch records file provenance but does not claim that all asset licences have been cleared.
