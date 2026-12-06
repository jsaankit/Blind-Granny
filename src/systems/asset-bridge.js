import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from './assets.js';

let fflatePromise;
function getUnzip() {
  fflatePromise ||= import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
  return fflatePromise;
}
function toArrayBuffer(bytes) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
function parseGLB(loader, bytes) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Optional modular GLB parse timed out after 25 seconds')), 25000);
    loader.parse(toArrayBuffer(bytes), '', value => { clearTimeout(timeout); resolve(value); }, error => { clearTimeout(timeout); reject(error); });
  });
}
function clearProceduralHands(group) {
  for (const child of [...group.children]) {
    child.traverse?.(node => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) material.dispose?.();
      }
    });
    group.remove(child);
  }
}
function downscaleTexture(texture, maxSize = 1024) {
  const image = texture?.image;
  if (!image || !image.width || !image.height || Math.max(image.width, image.height) <= maxSize) return;
  const scale = maxSize / Math.max(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
}
async function loadFirstPersonHands(game) {
  if (game.hands?.userData?.usingAssetHands) return true;
  const response = await fetch(ASSETS.handsArchive, { mode: 'cors', credentials: 'omit', cache: 'force-cache' });
  if (!response.ok) throw new Error(`First-person hands archive HTTP ${response.status}`);
  const { unzipSync } = await getUnzip();
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const fbxBytes = files['source/FPS Arms.fbx'];
  if (!fbxBytes) throw new Error('FPS Arms.fbx was not found in the hands archive');

  const textureUrls = new Map();
  const normaliseTextureName = value => {
    let name = value;
    try { name = decodeURIComponent(name); } catch {}
    return name.replace(/\\/g, '/').split('/').pop().replace(/\\s+/g, '_').toLowerCase();
  };
  for (const [path, bytes] of Object.entries(files)) {
    if (!path.toLowerCase().endsWith('.png')) continue;
    const name = normaliseTextureName(path);
    textureUrls.set(name, URL.createObjectURL(new Blob([bytes], { type: 'image/png' })));
  }
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    const name = normaliseTextureName(url);
    return textureUrls.get(name) || url;
  });
  let resolveTextures;
  const textureLoad = new Promise(resolve => { resolveTextures = resolve; });
  manager.onLoad = () => { for (const url of textureUrls.values()) URL.revokeObjectURL(url); resolveTextures(); };
  manager.onError = url => console.warn('Optional first-person texture failed:', url);
  const loader = new FBXLoader(manager);
  const model = loader.parse(toArrayBuffer(fbxBytes), '');
  await Promise.race([textureLoad, new Promise(resolve => setTimeout(resolve, 12000))]);

  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 0.011;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = false;
    node.receiveShadow = false;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if (!material) continue;
      material.side = THREE.DoubleSide;
      if (material.roughness == null) material.roughness = 0.82;
      downscaleTexture(material.map);
      downscaleTexture(material.normalMap);
      downscaleTexture(material.roughnessMap);
      material.needsUpdate = true;
    }
  });
  if (!game.hands) throw new Error('First-person hand anchor was not created');
  clearProceduralHands(game.hands);
  model.position.y -= 0.43;
  model.position.z -= 0.78;
  game.hands.add(model);
  game.hands.userData.usingAssetHands = true;
  return true;
}

async function loadModularInterior(world) {
  if (world.modularInteriorReady) return true;
  if (world.modularInteriorLoading) return world.modularInteriorLoading;
  world.modularInteriorLoading = (async () => {
    try {
      const response = await fetch(ASSETS.mansionPack, { mode: 'cors', credentials: 'omit', cache: 'force-cache' });
      if (!response.ok) throw new Error(`Modular mansion archive HTTP ${response.status}`);
      const { unzipSync } = await getUnzip();
      const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
      console.info('HUSH assets: modular interior archive extracted');
      const loader = new GLTFLoader();
      const archBytes = files['geometry/archWood.glb'];
      const carpetBytes = files['geometry/floorCarpet.glb'];
      if (!archBytes || !carpetBytes) throw new Error('Required modular interior GLB files are missing');
      const archGltf = await parseGLB(loader, archBytes);
      console.info('HUSH assets: wooden doorway arch parsed');
      const carpetGltf = await parseGLB(loader, carpetBytes);
      console.info('HUSH assets: modular carpet parsed');
      const arches = [
        { x: 0, z: -12.15, rotation: 0 },
        { x: 0, z: 12.15, rotation: Math.PI },
        { x: 9.15, z: 0, rotation: Math.PI / 2 },
        { x: 18, z: 28, rotation: -Math.PI / 2 }
      ];
      for (const placement of arches) {
        const model = archGltf.scene.clone(true);
        model.position.set(placement.x, 0, placement.z);
        model.rotation.y = placement.rotation;
        model.traverse(node => {
          if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; }
        });
        world.scene.add(model);
        world.loadedModels.push(model);
      }
      const carpets = [
        { x: 0, z: -29 },
        { x: -6, z: 28 },
        { x: 28, z: 28 }
      ];
      for (const placement of carpets) {
        const model = carpetGltf.scene.clone(true);
        model.position.set(placement.x, 0.045, placement.z);
        model.traverse(node => {
          if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; }
        });
        world.scene.add(model);
        world.loadedModels.push(model);
      }
      world.modularInteriorReady = true;
      console.info('HUSH assets: modular mansion details installed');
      return true;
    } catch (error) {
      console.warn('Optional modular mansion details unavailable; keeping the procedural environment.', error);
      return false;
    } finally {
      world.modularInteriorLoading = null;
    }
  })();
  return world.modularInteriorLoading;
}

function installSpikeTrapLoader(world) {
  if (world.__hushSpikeLoaderInstalled) return;
  const originalLoadTrapModel = world.loadTrapModel.bind(world);
  world.loadTrapModel = async trap => {
    if (trap?.model !== 'spike') return originalLoadTrapModel(trap);
    if (trap.modelLoaded || trap.modelLoading || (trap.modelFailures || 0) >= 2 || Date.now() < (trap.modelRetryAt || 0)) return;
    trap.modelLoading = true;
    try {
      const gltf = await new GLTFLoader().loadAsync(ASSETS.spikeTrap);
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = 1.25 / Math.max(size.x, size.z, 0.001);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -bounds.min.y * scale + 0.025, -center.z * scale);
      model.traverse(node => {
        if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; }
      });
      for (const child of [...trap.mesh.children]) child.geometry?.dispose?.();
      trap.mesh.clear();
      trap.mesh.add(model);
      trap.modelLoaded = true;
      trap.modelFailures = 0;
    } catch (error) {
      trap.modelFailures = (trap.modelFailures || 0) + 1;
      trap.modelRetryAt = Date.now() + 12000;
      console.warn(`Optional spike trap model unavailable (${trap.modelFailures}/2):`, error);
    } finally {
      trap.modelLoading = false;
    }
  };
  world.__hushSpikeLoaderInstalled = true;
}

async function loadSoundAssets(game) {
  const audio = game.audio;
  if (audio.__hushSoundPromise) return audio.__hushSoundPromise;
  audio.__hushSoundPromise = (async () => {
    if (!audio.ctx || !audio.master) return false;
    const response = await fetch(ASSETS.soundStarterPack, { mode: 'cors', credentials: 'omit', cache: 'force-cache' });
    if (!response.ok) throw new Error(`Horror sound starter pack HTTP ${response.status}`);
    const { unzipSync } = await getUnzip();
    const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
    const root = '37 Sounds for Horror Game - Starter Kit - Vol.1/';
    const clips = {
      footA: root + 'Footsepts/Foot A - Sound Effects - Footsept.mp3',
      footB: root + 'Footsepts/Foot B - Sound Effects - Footsept.mp3',
      creature: root + 'Creatures/Creature A - Sound Effects - creature noise.mp3',
      creatureAlt: root + 'Creatures/Creature C - Sound Effects - creature noise.mp3',
      madness: root + 'Creatures/Madness A - Sound Effects - madness.mp3'
    };
    const buffers = {};
    for (const [name, path] of Object.entries(clips)) {
      const bytes = files[path];
      if (!bytes) continue;
      buffers[name] = await audio.ctx.decodeAudioData(toArrayBuffer(bytes));
    }
    if (!Object.keys(buffers).length) throw new Error('No compatible MP3 clips were found in the sound archive');
    audio.__hushBuffers = buffers;
    audio.__hushOriginal = {
      footstep: audio.footstep.bind(audio),
      whisper: audio.whisper.bind(audio),
      sting: audio.sting.bind(audio),
      alert: audio.alert.bind(audio)
    };
    audio.__hushPlay = (name, volume = 0.16) => {
      const buffer = audio.__hushBuffers?.[name];
      if (!buffer || !audio.ctx || !audio.master || audio.ctx.state === 'closed') return false;
      const source = audio.ctx.createBufferSource();
      const gain = audio.ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = 0.94 + Math.random() * 0.12;
      gain.gain.setValueAtTime(volume, audio.ctx.currentTime);
      source.connect(gain);
      gain.connect(audio.master);
      source.start();
      return true;
    };
    audio.footstep = (surface = 'wood', running = false) => {
      const name = (Math.random() < .5 ? 'footA' : 'footB');
      if (!audio.__hushPlay(name, running ? .28 : .18)) audio.__hushOriginal.footstep(surface, running);
    };
    audio.whisper = () => {
      if (!audio.__hushPlay('madness', .12)) audio.__hushOriginal.whisper();
    };
    audio.sting = () => {
      const name = Math.random() < .5 ? 'creature' : 'creatureAlt';
      if (!audio.__hushPlay(name, .24)) audio.__hushOriginal.sting();
    };
    audio.alert = () => {
      if (!audio.__hushPlay('madness', .2)) audio.__hushOriginal.alert();
    };
    return true;
  })().catch(error => {
    audio.__hushSoundPromise = null;
    console.warn('Optional horror SFX pack unavailable; procedural audio remains active.', error);
    return false;
  });
  return audio.__hushSoundPromise;
}

export function installHushAssetBridge(game) {
  if (!game || game.__hushAssetBridgeInstalled) return;
  game.__hushAssetBridgeInstalled = true;

  const originalBeginWorld = game._beginWorld.bind(game);
  game._beginWorld = (...args) => {
    const result = originalBeginWorld(...args);
    if (game.world) installSpikeTrapLoader(game.world);
    return result;
  };

  const originalLoadRequiredAssets = game._loadRequiredAssets.bind(game);
  game._loadRequiredAssets = async (...args) => {
    await originalLoadRequiredAssets(...args);
    try {
      game.ui.showLoading('ADDING REAL HORROR SOUND EFFECTS...', .32);
      await loadSoundAssets(game);
      if (game.controlMode === 'desktop' && game.quality !== 'low') {
        try {
          game.ui.showLoading('EQUIPPING FIRST-PERSON ARMS...', .62);
          await loadFirstPersonHands(game);
        } catch (error) {
          console.warn('First-person arms could not be installed; procedural hands remain active.', error);
        }
        try {
          game.ui.showLoading('RESTORING MODULAR MANSION DETAILS...', .84);
          await loadModularInterior(game.world);
        } catch (error) {
          console.warn('Modular mansion details could not be installed; procedural environment remains active.', error);
        }
      }
    } catch (error) {
      console.warn('Optional asset enhancement failed; original game assets remain active.', error);
    } finally {
      game.ui.hideLoading();
    }
  };
}
