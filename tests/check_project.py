#!/usr/bin/env python3
"""Offline structural checks for HUSH — THE LISTENER."""
from __future__ import annotations
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class IdParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids = []
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if "id" in values: self.ids.append(values["id"])

def fail(message):
    print(f"FAIL: {message}"); sys.exit(1)

html_path = ROOT / "index.html"
if not html_path.is_file(): fail("index.html missing")
html = html_path.read_text(encoding="utf-8")
parser = IdParser(); parser.feed(html)
ids = parser.ids; id_set = set(ids)
if len(ids) != len(id_set): fail("duplicate HTML ids detected")

sources = {p: p.read_text(encoding="utf-8") for p in (ROOT / "src").rglob("*.js")}
references = set()
for source in sources.values():
    references.update(re.findall(r"\bbyId\(['\"]([^'\"]+)['\"]\)", source))
    references.update(re.findall(r"document\.getElementById\(['\"]([^'\"]+)['\"]\)", source))
missing = sorted(references - id_set)
if missing: fail(f"JS references missing HTML ids: {missing}")

for needle in ('data-device="desktop"', 'data-device="mobile"', 'data-difficulty="practice"', 'data-action="inventory"', 'id="cinematic-subtitle"'):
    if needle not in html: fail(f"required UI element missing: {needle}")
if 'src="./src/main.js"' not in html: fail("browser entry module not linked")

game = sources.get(ROOT / "src/game/game.js", "")
ai = sources.get(ROOT / "src/game/grannyAI.js", "")
world = sources.get(ROOT / "src/game/world.js", "")
pathfinder = sources.get(ROOT / "src/game/pathfinding.js", "")
physics = sources.get(ROOT / "src/game/physics.js", "")
checks = {
    "15-minute day timer": "const DAY_LENGTH=15*60" in game or "const DAY_LENGTH = 900" in game,
    "Practice mode without Granny": "practice" in game and "granny:false" in game,
    "save and resume": "resumeSave" in game and "SaveSystem.write" in game,
    "five escape routes": all(s in world for s in ("main-gate", "freight-elevator", "rooftop", "secret-passage", "flooded-tunnel")),
    "sound-driven Granny investigation": all(s in ai for s in ("hear(event", "wallOcclusion", "investigate", "chase")),
    "weapon-search recovery delay": "weaponSearchMinimum" in ai and "weaponSearchElapsed" in ai,
    "Day 3 Grandpa ending": "_badEnding" in game and "loadGrandpa" in game,
    "manual device selection": "setDeviceMode" in game,
    "mobile controls become visible after explicit selection": "controls?.classList.toggle('hidden', this.mode !== 'mobile')" in (ROOT / "src/systems/input.js").read_text(encoding="utf-8"),
    "actual furniture archive is extracted and loaded lazily": "loadFurniturePack" in world and "unzipSync" in world and "ASSETS.furniturePack" in world,
    "low-end graphics is the first-run default": "savedSettings.quality||'low'" in game,
    "scene cleanup disposes textures and renderer lists": "textures=new Set()" in game and "renderLists?.dispose?.()" in game,
    "Ctrl/C crouch and focus-loss input cleanup": "ControlLeft" in (ROOT / "src/systems/input.js").read_text(encoding="utf-8") and "_clearHeldInput" in (ROOT / "src/systems/input.js").read_text(encoding="utf-8"),
    "touch action pointer capture": "button.setPointerCapture?.(e.pointerId)" in (ROOT / "src/systems/input.js").read_text(encoding="utf-8"),
    "A* pathfinder and diagonal corner safety": "export function findPath2D" in pathfinder and "if (dx && dz)" in pathfinder and "if (!walkable({ x: current.x + dx, z: current.z })" in pathfinder,
    "Granny follows collision-aware routes": "findPath2D(" in ai and "this.world.canMoveForAI" in ai and "this.routeEnd" in ai,
    "AI navigation ignores door panels but opens doors": "canMoveForAI(x,z" in world and "this.doorPanels.has(mesh)" in world and "this.doorPanels.add(panel)" in world,
    "detailed mansion art pass": "_buildArchitecturalDetails" in world and "stained-glass window" in world,
    "lazy-loaded trap models": "loadTrapModel(t)" in game and "trapDistance<18" in game,
    "oversized spike trap archive is not downloaded": "const url=trap.model==='bear'?ASSETS.bearTrap:null" in world,
    "Granny attack animation binding": "grannyAttack" in (ROOT / "src/systems/assets.js").read_text(encoding="utf-8") and "attack:ASSETS.grannyAttack" in world,
    "fair attack wind-up": "attackRemaining=.95+Math.random()*.65" in ai and "distance<1.5&&Math.random()<.16" not in ai,
    "third-person dragged-player ending": "loadCarriedPlayer" in world and "this.world.loadCarriedPlayer()" in game and "cameraOffset" in game,
    "sequential ending asset loads": "const grandpa=await this.world.loadGrandpa()" in game and "Promise.all([this.world.loadGrandpa()" not in game,
    "heartbeat and surface-aware audio": "heartbeatLevel" in game and "zone.includes('TUNNEL')?'stone':'wood'" in game,
    "persistent mansion state": "worldState" in game and "openDoors" in game and "spentTraps" in game and "usedDevices" in game,
    "weapon search persists after capture": "droppedWeapon" in game and "this.ai.state=droppedWeapon?'weaponSearch':'patrol'" in game,
    "weapon can be recovered and carried again": "canRecoverDroppedWeapon" in game and "this.ai.weaponCarried=true" in game,
    "weapon drops as one world prop": "else this.world._addItem(id,ITEM_NAMES[id]||id" in game and "this.world.grannyWeapon.position.copy(p)" in game,
    "fixed 60 Hz simulation with bounded catch-up": "fixedStep=1/60" in game and "steps<5" in game,
    "player acceleration and swept capsule movement": "new PlayerMotion()" in game and "this.playerMotion.update(" in game and "moveAndSlide" in physics,
    "circle-versus-box collision with cached bounds": "_colliderBounds(mesh)" in world and "_blockedByCollider" in world and "colliderBoundsCache=new WeakMap()" in world,
    "Granny smoothed glide and collision sliding": "approachVelocity" in ai and "moveAndSlide(" in ai and "this.motionVelocity" in ai,
    "line-of-sight interaction checks": "this.wallOcclusion(playerPos.clone(),p,o.mesh)" in world,
    "short deliberate hiding-place search": "hiddenSearchElapsed>2.35" in ai,
    "trap disarm requires stillness": "MOVING WILL INTERRUPT THE DISARM" in game and "this.disarming?0:" in game,
    "device activation safeguards and indicator": "SAVE THE DEVICE" in game and "if(o.lamp)o.lamp.visible=false" in game,
    "bounded lazy trap loading retries": "(trap.modelFailures||0)>=2" in world and "trap.modelRetryAt=Date.now()+12000" in world,
}
for label, ok in checks.items():
    if not ok: fail(f"missing core gameplay contract: {label}")

for name in ("package.json", "vercel.json"):
    try: json.loads((ROOT / name).read_text(encoding="utf-8"))
    except Exception as exc: fail(f"invalid {name}: {exc}")

js_files = sorted((ROOT / "src").rglob("*.js"))
for file in js_files:
    result = subprocess.run(["node", "--check", str(file)], capture_output=True, text=True)
    if result.returncode: fail(f"JavaScript syntax error in {file.relative_to(ROOT)}:\n{result.stderr}")

for file, source in sources.items():
    for raw in re.findall(r"from\s*['\"](\.[^'\"]+)['\"]", source):
        target = (file.parent / raw).resolve()
        if not target.is_file(): fail(f"unresolved import in {file.relative_to(ROOT)}: {raw}")

required = [
    "src/main.js", "src/styles.css", "src/game/game.js", "src/game/world.js", "src/game/physics.js",
    "src/game/grannyAI.js", "src/game/ui.js", "src/systems/assets.js",
    "src/systems/audio.js", "src/systems/input.js", "src/systems/save.js",
    "README.md", "GAMEPLAY.md", "ASSET_REGISTER.md", "LICENSE-THIRD-PARTY.md",
    "GITHUB_SETUP.md", "vercel.json", "public/assets/README.md", "tests/serve_smoke.py",
    "tests/input_controller.mjs", "tests/pathfinding.mjs", "tests/physics.mjs", "src/game/pathfinding.js"
]
for name in required:
    if not (ROOT / name).is_file(): fail(f"required project file missing: {name}")

print(f"PASS: {len(ids)} unique HTML ids")
print(f"PASS: {len(references)} static DOM references resolve")
print(f"PASS: {sum(checks.values())}/{len(checks)} core gameplay contracts present")
print(f"PASS: {len(js_files)} JavaScript files pass node --check")
print("PASS: relative imports, JSON configuration, and required docs resolve")
print("NOTE: CDN loads, remote asset imports, WebGL gameplay and target-device physics still need browser testing.")
