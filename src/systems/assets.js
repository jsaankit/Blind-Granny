// User-provided asset source: https://github.com/jsaankit/hush (main branch).
// Binary source files remain in that repository and are streamed lazily to avoid a large first download.
export const ASSET_BASE = 'https://raw.githubusercontent.com/jsaankit/hush/main/';
export const ASSETS = Object.freeze({
  granny: `${ASSET_BASE}01granny-rigged.fbx`,
  grandpa: `${ASSET_BASE}001grandpa-rigged.fbx`,
  carriedPlayer: `${ASSET_BASE}Being%20Carried.fbx`,
  grandpaCarry: `${ASSET_BASE}Carrying.fbx`,
  grandpaCarryTurn: `${ASSET_BASE}Carrying%20Turn.fbx`,
  grannyIdle: `${ASSET_BASE}Zombie%20Idle.fbx`,
  grannyThrillerIdle: `${ASSET_BASE}Thriller%20Idle.fbx`,
  grannyScream: `${ASSET_BASE}Zombie%20Scream.fbx`,
  grannyYell: `${ASSET_BASE}Yelling.fbx`,
  grannyTurnLeft: `${ASSET_BASE}Left%20Turn%2090.fbx`,
  grannyTurnRight: `${ASSET_BASE}Right%20Turn%2090.fbx`,
  grannyTurn180: `${ASSET_BASE}Turning%20180.fbx`,
  grannyKnockout: `${ASSET_BASE}Mutant%20Dying.fbx`,
  grannyAttack: `${ASSET_BASE}Standing%20Melee%20Attack%20Downward.fbx`,
  bearTrap: `${ASSET_BASE}bear_trap_organic_granny_nightmare.glb`,
  spikeTrap: `${ASSET_BASE}spike_trap_01.glb`,
  ritualCage: `${ASSET_BASE}rusty_dungeon_or_mortsafe_cage.glb`,
  ambienceCandidate: `${ASSET_BASE}audio_1796371615129.mp3`,
  handsArchive: `${ASSET_BASE}1st_person_hands.zip`,
  playerArchive: `${ASSET_BASE}03rd_person_character.zip`,
  soundPack: `${ASSET_BASE}%2B-Horror%20SFX%20Pack.zip`,
  soundStarterPack: `${ASSET_BASE}%2B37%20Sounds%20for%20Horror%20Game%20-%20Starter%20Kit%20-%20Vol.1.zip`,
  mansionPack: `${ASSET_BASE}00000000000PSX%20modular%20house%20interior%20pack.zip`,
  furniturePack: `${ASSET_BASE}PSX-Derelict-Furniture-Standard.zip`,
  trapPack: `${ASSET_BASE}trap-granny-nightmare.zip`,
  axeArchive: `${ASSET_BASE}hand-painted-war-axe.zip`
});

export async function loadFBX(FBXLoader, url, onProgress) {
  const loader = new FBXLoader();
  return loader.loadAsync(url, progress => {
    if (onProgress && progress.total) onProgress(progress.loaded / progress.total);
  });
}

export function makeUprightAndSized(object, targetHeight = 1.82, THREE) {
  object.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(object);
  let size = bounds.getSize(new THREE.Vector3());
  // If a downloaded character arrives lying on its side, rotate its root before scaling.
  if (size.y < Math.max(size.x, size.z) * 0.62) {
    if (size.z >= size.x) object.rotation.x = -Math.PI / 2;
    else object.rotation.z = Math.PI / 2;
    object.updateMatrixWorld(true);
    bounds = new THREE.Box3().setFromObject(object);
    size = bounds.getSize(new THREE.Vector3());
  }
  const scale = targetHeight / Math.max(size.y, 0.001);
  object.scale.multiplyScalar(scale);
  object.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= bounds.min.y;
  object.updateMatrixWorld(true);
  return object;
}