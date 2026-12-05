# Asset register

**Game source:** this repository, `jsaankit/Blind-Granny`  
**User-provided asset library:** [`jsaankit/hush`](https://github.com/jsaankit/hush), branch `main`.

The game loads a small selection of individual FBX/GLB files on demand from the asset library. ZIP archives remain in the asset library and are **not extracted or included in this game repository**. Importing a URL in code is not the same as verifying the model renders correctly in every browser.

| Source file in `jsaankit/hush` | Intended role | Current integration status |
|---|---|---|
| `01granny-rigged.fbx` | Main Granny character | Lazy-load URL configured; runtime import not verified on target browser |
| `Zombie Idle.fbx` | Granny idle | Optional animation URL configured |
| `Zombie Scream.fbx` | Granny scream/chase | Optional animation URL configured |
| `Yelling.fbx` | Granny wake/weapon-search | Optional animation URL configured |
| `Mutant Dying.fbx` | Granny knockout | Optional animation URL configured |
| `Thriller Idle.fbx` | Alternate idle | Available, not currently selected |
| `Left Turn 90.fbx`, `Right Turn 90.fbx`, `Turning 180.fbx` | Turn clips | Available; procedural AI turning is used |
| `Walking.fbx` | Locomotion clip | Deliberately not used; Granny glides |
| `Standing Melee Attack Downward.fbx` | Granny attack wind-up animation | Registered and loaded as optional Granny attack clip; runtime compatibility not verified |
| `001grandpa-rigged.fbx` | Grandpa in Day 3 ending | Lazy-load URL configured; runtime import not verified |
| `Carrying.fbx`, `Carrying Turn.fbx` | Grandpa cinematic | Optional animation URLs configured |
| `Being Carried.fbx` | Third-person player being dragged in Day 3 ending | Lazy-loaded for final cinematic; runtime render/rig compatibility not verified |\n| `Laying.fbx`, `Stand Up.fbx` | Optional player poses | Listed in asset library; not yet integrated |
| `03rd_person_character.zip` | Player model archive | Not extracted/integrated |
| `1st_person_hands.zip` | First-person hands | Not extracted/integrated; procedural hand meshes are used |
| `bear_trap_organic_granny_nightmare.glb` | Trap prop | Lazy-load URL configured near trap; browser import not verified |
| `spike_trap_01.glb` | Trap prop | Present in asset library (4.57 MB); intentionally not downloaded on the STB-friendly build, so the lightweight procedural spike trap remains active |
| `rusty_dungeon_or_mortsafe_cage.glb` | Ritual cage | Lazy-load URL configured for Day 3 ending; browser import not verified |
| `trap-granny-nightmare.zip` | Additional trap assets | Archive only; not extracted |
| `00000000000PSX modular house interior pack.zip` | Mansion environment kit | Archive only; not extracted; procedural blockout currently used |
| `PSX-Derelict-Furniture-Standard.zip` | Furniture | Browser-side lazy ZIP extraction is implemented; six GLB props (chair, couch, fridge, mattress, shelf, vase) are loaded on game start; target-browser rendering still requires verification |
| `hand-painted-war-axe.zip` | Granny weapon concept | Archive only; not extracted; procedural weapon currently used |
| `+-Horror SFX Pack.zip` | Sound effects | Archive only; not extracted; Web Audio procedural SFX currently used |
| `+37 Sounds for Horror Game - Starter Kit - Vol.1.zip` | Sound effects | Archive only; not extracted; Web Audio procedural SFX currently used |
| `audio_1796371615129.mp3` | Audio candidate | URL listed; content not inspected or used |

## Runtime memory policy
- Granny FBX loads only in Easy/Medium/Hard, never in Practice.
- Granny animation FBX files load sequentially after the main character.
- The 1.85 MB furniture archive is fetched on game start, then its small GLB props are extracted in memory; it is not copied into the game bundle.
- Trap GLBs load only when the player approaches a relevant active trap.
- Grandpa, the carried-player FBX and ritual cage load sequentially only during the Day 3 bad ending.
- Do not download every ZIP or every animation at game startup.
- Keep the user's original asset repository unchanged. Add optimized, extracted, license-cleared copies to this repository only after reviewing their exact license and import quality.

## License / attribution status
No asset license is inferred from the fact that the user supplied or owns a repository. Verify each model, animation, texture and audio pack's individual license and required attribution before public or commercial distribution. See [LICENSE-THIRD-PARTY.md](LICENSE-THIRD-PARTY.md).
