import * as THREE from 'three';
import { MansionWorld } from './world.js';
import { GrannyAI } from './grannyAI.js';
import { HorrorAudio } from '../systems/audio.js';
import { InputController } from '../systems/input.js';
import { SaveSystem } from '../systems/save.js';
import { PlayerMotion } from './physics.js';

const DAY_LENGTH = 900;
const ITEM_NAMES = {
  library_key:'Rusted Library Key', gate_key:'Iron Gate Key', brass_key:'Brass Service Key',
  fuse:'Ceramic Fuse', elevator_crank:'Elevator Crank', flare:'Rescue Flare', lighter:'Old Lighter',
  stage_key:'Backstage Key', cipher:'Library Cipher', valve_wheel:'Iron Valve Wheel',
  copper_wire:'Copper Wire', bell_token:'Brass Bell Token', granny_weapon:"Granny's Weapon"
};
const DIFFICULTY = {practice:{granny:false,traps:0},easy:{granny:true,traps:2},medium:{granny:true,traps:4},hard:{granny:true,traps:4}};

export class HushGame {
  constructor(canvas, ui) {
    this.canvas=canvas; this.ui=ui; this.audio=new HorrorAudio(); this.input=new InputController(canvas,.9);
    this.mode='menu'; this.running=false; this.controlMode='desktop'; this.difficulty='medium';
    this.day=1; this.remaining=DAY_LENGTH; this.health=100; this.inventory=[]; this.collectedItems=[];
    this.droppedItems=[]; this.flags={librarySolved:false,tunnelDrained:false,frequencySolved:false,powerRestored:false};
    this.player={position:new THREE.Vector3(0,0,6),height:1.66}; this.playerMotion=new PlayerMotion(); this.simAccumulator=0; this.footstepDistance=0; this.playerHidden=false; this.hiddenSpot=null;
    this.crouched=false; this.slowed=0; this.noiseLevel=0; this.lastPlayerNoiseAt=0; this.lastFootstep=0;
    const savedSettings=SaveSystem.settings();
    this.quality=savedSettings.quality||'standard';
    this.sensitivity=Number(savedSettings.sensitivity??90)/100;
    this.userVolume=Number(savedSettings.volume??75)/100;
    this.brightness=Number(savedSettings.brightness??145);
    this.fov=Number(savedSettings.fov??78);
    this.flashlightPower=Number(savedSettings.flashlight??145);
    this.invertLook=Boolean(savedSettings.invertLook);
    this.cameraBob=savedSettings.cameraBob!==false;
    this.filmGrain=savedSettings.filmGrain!==false;
    this.showCrosshair=savedSettings.crosshair!==false;
    this.showSubtitles=savedSettings.subtitles!==false;
    this.subtitleLanguage=savedSettings.subtitleLanguage==='hi'?'hi':'en';
    this.input.sensitivity=this.sensitivity;this.input.invertY=this.invertLook;this.audio.setVolume(this.userVolume);
    this.interactionScanTimer=0;this.lastRenderAt=0;this.renderInterval=1000/45;
    this.clock=new THREE.Clock(); this.elapsed=0; this._initRenderer(); this._bindInput(); this._createMenuScene(); this.clock.start(); this._animate();
  }
  _initRenderer(){
    try { this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:this.quality==='cinematic',powerPreference:'high-performance',stencil:false}); }
    catch(error){this.ui.showFatal('WEBGL 2 IS NOT AVAILABLE','This browser could not start the 3D renderer. Try a recent Chrome or Edge browser.');throw error;}
    this._quality();
    window.addEventListener('resize',()=>{const w=window.innerWidth,h=window.innerHeight;if(this.camera){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}if(this.menuCamera){this.menuCamera.aspect=w/h;this.menuCamera.updateProjectionMatrix();}this.renderer.setSize(w,h,false);this._quality();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.save(false);this.audio.stop();}else this.audio.resume();});
    window.addEventListener('beforeunload',()=>this.save(false));
  }
  _quality(){
    const scale=this.quality==='low'?.7:this.quality==='cinematic'?1.2:.9;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,scale));
    this.renderer.setSize(window.innerWidth,window.innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=.86*(this.brightness/100);
    this.renderer.shadowMap.enabled=this.quality==='cinematic';
    this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.renderInterval=this.quality==='low'?1000/30:this.quality==='cinematic'?1000/60:1000/45;
    document.getElementById('game-root')?.classList.toggle('no-grain',!this.filmGrain);
    document.getElementById('hud')?.classList.toggle('hide-crosshair',!this.showCrosshair);
    this.ui.setSubtitles?.(this.showSubtitles);
  }
  _bindInput(){
    this.input.onLook=(yaw,pitch)=>{if(this.camera&&this.mode==='playing'){this.camera.rotation.order='YXZ';this.camera.rotation.y=yaw;this.camera.rotation.x=pitch;}};
    this.canvas.addEventListener('click',()=>{if(this.mode==='playing'&&this.controlMode==='desktop'&&!this.ui.isAnyModalOpen())this.input.requestLock();});
    window.addEventListener('keydown',e=>{if(e.code==='Tab'){e.preventDefault();if(this.mode==='playing')this.ui.toggleInventory();}});
  }
  _createMenuScene(){
    const scene=new THREE.Scene();scene.background=new THREE.Color(0x080606);scene.fog=new THREE.FogExp2(0x080606,.023);
    const camera=new THREE.PerspectiveCamera(48,window.innerWidth/window.innerHeight,.1,180);camera.position.set(0,4.4,24);camera.lookAt(0,3.5,-10);
    scene.add(new THREE.HemisphereLight(0x77818c,0x100908,.32));const moon=new THREE.DirectionalLight(0x92a1b2,.8);moon.position.set(-12,18,10);scene.add(moon);
    const wall=new THREE.MeshStandardMaterial({color:0x201d1d,roughness:.98}),stone=new THREE.MeshStandardMaterial({color:0x39302b,roughness:1}),roof=new THREE.MeshStandardMaterial({color:0x0f0d0e}),black=new THREE.MeshStandardMaterial({color:0x050505}),red=new THREE.MeshStandardMaterial({color:0x270507,emissive:0x8c080c,emissiveIntensity:1.6});
    const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;scene.add(m);return m;};
    add(new THREE.PlaneGeometry(72,58),new THREE.MeshStandardMaterial({color:0x11100f}),0,-.12,-8).rotation.x=-Math.PI/2;
    add(new THREE.BoxGeometry(21,11,3),wall,0,5,-10);add(new THREE.BoxGeometry(7,14,4),stone,-10,7,-10.5);add(new THREE.BoxGeometry(7,14,4),stone,10,7,-10.5);
    for(const [x,y,s] of [[0,12,5],[-10,14,3.8],[10,14,3.8]]){const r=add(new THREE.ConeGeometry(s,4,4),roof,x,y,-10);r.rotation.y=Math.PI/4;}
    for(const x of [-10,-6,-2,2,6,10])for(const y of [3.4,7.3,11.1]){add(new THREE.BoxGeometry(1.15,2.25,.18),black,x,y,-8.35);add(new THREE.BoxGeometry(.83,1.85,.12),red,x,y,-8.22);}
    add(new THREE.BoxGeometry(2.4,4.8,.35),black,0,2.4,-8);add(new THREE.BoxGeometry(.05,3.9,.08),red,.55,2.4,-7.76);
    const lights=[new THREE.PointLight(0x9e1116,1.9,14)];lights[0].position.set(0,3,-6.5);scene.add(lights[0]);
    for(const x of [-7,7]){const l=new THREE.PointLight(0x8f080a,1.1,10);l.position.set(x,7,-7.6);scene.add(lights[lights.push(l)-1]);}
    const shadow=new THREE.Group();const cloak=add(new THREE.ConeGeometry(.72,2.5,7),black,5.7,7.1,-8.9);const head=add(new THREE.SphereGeometry(.27,8,6),black,5.7,8.55,-8.9);shadow.add(cloak,head);scene.add(shadow);
    const dustGeo=new THREE.BufferGeometry(),count=240,points=new Float32Array(count*3);for(let i=0;i<count;i++){points[i*3]=(Math.random()-.5)*48;points[i*3+1]=Math.random()*20;points[i*3+2]=-Math.random()*40;}dustGeo.setAttribute('position',new THREE.BufferAttribute(points,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0x9d8c81,size:.045,transparent:true,opacity:.35,depthWrite:false}));scene.add(dust);
    this.menuScene=scene;this.menuCamera=camera;this.menuShadow=shadow;this.menuCloak=cloak;this.menuLights=lights;this.menuDust=dust;this.menuTime=0;this.figureAt=10+Math.random()*12;this.figureBack=0;this.nextCane=12;
  }
  setDeviceMode(mode){this.controlMode=mode==='mobile'?'mobile':mode==='tv'?'tv':'desktop';this.input.setMode(this.controlMode);if(this.controlMode==='tv')this.ui.toast('TV MODE READY. CONNECT A GAMEPAD, THEN USE THE LEFT STICK TO MOVE.',2400);}
  async startNew(difficulty='medium'){
    this.audio.unlock();this.audio.resume();this.difficulty=difficulty;this.day=1;this.remaining=DAY_LENGTH;this.health=100;this.inventory=[];this.collectedItems=[];this.droppedItems=[];this.flags={librarySolved:false,tunnelDrained:false,frequencySolved:false,powerRestored:false};this.playerHidden=false;this.hiddenSpot=null;
    this._beginWorld();this.mode='loading';this.ui.showLoading('THE HOUSE IS WAKING UP...',.1);await this._loadRequiredAssets();this.mode='playing';this.running=true;
    this.ui.showHUD();this.ui.setInventory(this.inventory,ITEM_NAMES);this.ui.setFlashlight(true);this.ui.setDay(this.day,this.remaining);if(this.difficulty==='practice')this.ui.setTimer(Infinity);
    this.ui.toast('You are alone. Listen before you move.',3200);this.save(false);this.ui.refreshContinue();this._updateObjective();
  }
  async resumeSave(){
    const data=SaveSystem.read();if(!data){return this.startNew(this.difficulty);}
    this.difficulty=data.difficulty||this.difficulty;this.day=Math.max(1,Math.min(3,data.day||1));this.audio.unlock();this.audio.resume();this._beginWorld();this.mode='loading';this.ui.showLoading('RETURNING TO YOUR LAST SOUND...',.12);await this._loadRequiredAssets();
    this.day=Math.max(1,Math.min(3,data.day||1));this.remaining=Math.min(DAY_LENGTH,Math.max(0,data.remaining??DAY_LENGTH));this.health=data.health??100;
    this.inventory=Array.isArray(data.inventory)?data.inventory.slice(0,5):[];this.collectedItems=data.collectedItems||[];this.flags={...this.flags,...data.flags};this.world.worldFlags=this.flags;this.droppedItems=data.droppedItems||[];this._configureTraps();
    for(const item of this.world.interactables.filter(o=>o.kind==='item'))if(this.collectedItems.includes(item.id)){item.active=false;item.mesh.visible=false;}
    const savedWorld=data.worldState||{};
    for(const door of this.world.interactables.filter(o=>o.kind==='door'))if((savedWorld.openDoors||[]).includes(door.id))door.openDoor();
    for(const trap of this.world.traps)if((savedWorld.spentTraps||[]).includes(trap.id)){trap.armed=false;trap.active=true;trap.mesh.visible=true;}
    for(const device of this.world.interactables.filter(o=>o.kind==='device'))if((savedWorld.usedDevices||[]).includes(device.id)){device.used=true;if(device.lamp)device.lamp.visible=false;}
    this.player.position.set(data.player?.x??0,0,data.player?.z??6);this.playerMotion.reset();this.footstepDistance=0;
    for(const d of this.droppedItems){if(d.id==='granny_weapon'){this.world.grannyWeapon.position.set(d.x,0,d.z);this.world.grannyWeapon.mesh.visible=true;this.world.grannyWeapon.active=true;this.ai?.returnWeapon(this.world.grannyWeapon.position);}else this.world._addItem(d.id,d.name,d.description,d.x,0,d.z);}
    this.mode='playing';this.running=true;this.ui.showHUD();this.ui.setInventory(this.inventory,ITEM_NAMES);this.ui.setDay(this.day,this.remaining);if(this.difficulty==='practice')this.ui.setTimer(Infinity);this._updateObjective();this.ui.toast('You are back where the silence ended.',2500);
  }
  _beginWorld(){
    if(this.menuScene){this._disposeScene(this.menuScene);this.menuScene=null;}this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x17120e);this.scene.fog=new THREE.FogExp2(0x17120e,.009);
    this.camera=new THREE.PerspectiveCamera(this.fov,window.innerWidth/window.innerHeight,.08,115);this.camera.rotation.order='YXZ';this.camera.position.set(0,1.66,6);this.scene.add(this.camera);
    this.scene.add(new THREE.HemisphereLight(0xd8d0c2,0x5b493a,.82));
    const moon=new THREE.DirectionalLight(0xffdfbd,.62);moon.position.set(-18,22,12);moon.castShadow=this.quality==='cinematic';this.scene.add(moon);
    this.scene.add(new THREE.AmbientLight(0x9a8d7c,.62));
    this.world=new MansionWorld(this.scene);this.ai=new GrannyAI(this.world,this.audio,msg=>this.ui.toast(msg,2400));this.player.position.set(0,0,6);this.playerMotion.reset();this.footstepDistance=0;this.input.yaw=0;this.input.pitch=0;this.camera.position.set(0,1.66,6);
    const light=new THREE.SpotLight(0xfff0d7,5.8*(this.flashlightPower/145),34,Math.PI/5,.5,1.15);light.target.position.set(0,0,-7);this.camera.add(light,light.target);this.flashlight=light;this.flashlightOn=true;
    this._createHands();this._configureTraps();this.world.worldFlags=this.flags;
    for(const route of this.world.interactables.filter(o=>o.kind==='route'))route.canEscape=()=>this._canEscape(route.id);
    this._quality();this.clock.start();
  }
  _createHands(){
    const group=new THREE.Group(),skin=new THREE.MeshStandardMaterial({color:0x9c755f,roughness:.82}),sleeve=new THREE.MeshStandardMaterial({color:0x191817,roughness:1});
    for(const side of [-1,1]){const hand=new THREE.Group(),palm=new THREE.Mesh(new THREE.BoxGeometry(.23,.27,.12),skin);palm.position.y=.1;hand.add(palm);for(let i=0;i<4;i++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.033,.12,3,6),skin);finger.position.set(-.078+i*.052,.29,.005);hand.add(finger);}const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.105,.12,.32,8),sleeve);cuff.rotation.x=Math.PI/2;cuff.position.z=.16;hand.add(cuff);hand.position.set(side*.34,-.37,-.62);group.add(hand);}
    this.camera.add(group);this.hands=group;
  }
  _configureTraps(){const n=this.difficulty==='practice'?0:Math.min(6,(DIFFICULTY[this.difficulty]?.traps||4)+this.day-1);this.world.traps.forEach((t,i)=>{t.active=i<n;t.armed=t.active;t.disarmed=false;t.triggered=false;t.mesh.visible=t.active;});}
  async _loadRequiredAssets(){
    this.ui.showLoading('BUILDING THE HOUSE...',.08);
    await this.world.loadFurniturePack(p=>this.ui.showLoading('UNPACKING REAL FURNITURE...',.08+p*.32));
    if(DIFFICULTY[this.difficulty]?.granny){
      const granny=await this.world.loadGranny(p=>this.ui.showLoading('SHE IS COMING...',.42+p*.55));
      this.ai.attach(granny);
    }
    this.ui.showLoading('READY. DO NOT RUN.',1);
    await new Promise(resolve=>setTimeout(resolve,180));
    this.ui.hideLoading();
  }
  _animate(){
    requestAnimationFrame(()=>this._animate());
    const frameDt=Math.min(this.clock.getDelta(),.1);this.elapsed+=frameDt;
    const now=performance.now(),shouldRender=now-this.lastRenderAt>=this.renderInterval;
    if(shouldRender)this.lastRenderAt=now;
    if(this.mode==='menu'&&this.menuScene){if(!shouldRender)return;this.menuTime+=frameDt;this.menuCamera.position.x=Math.sin(this.menuTime*.12)*.5;this.menuCamera.position.y=4.4+Math.sin(this.menuTime*.25)*.08;this.menuCamera.lookAt(.15*Math.sin(this.menuTime*.08),3.5,-10);this.menuDust.rotation.y+=frameDt*.003;this.menuLights.forEach((l,i)=>{l.intensity=(i===0?1.6:1.1)+Math.sin(this.menuTime*(4+i))*0.1+(Math.random()<.012?-.7:0);});if(this.menuShadow&&this.menuTime>this.figureAt){this.menuShadow.visible=false;this.figureBack=this.menuTime+.6;this.figureAt=this.menuTime+13+Math.random()*14;}if(this.menuShadow&&!this.menuShadow.visible&&this.menuTime>this.figureBack)this.menuShadow.visible=true;this.menuCloak.rotation.z=Math.sin(this.menuTime*.65)*.035;if(this.audio.started&&this.menuTime>this.nextCane){Math.random()<.5?this.audio.caneTap():this.audio.whisper();this.nextCane=this.menuTime+14+Math.random()*12;}this.renderer.render(this.menuScene,this.menuCamera);return;}
    if(this.scene&&this.camera){
      if(this.mode==='playing'&&this.running&&!document.hidden){
        const fixedStep=1/60;this.simAccumulator=Math.min(this.simAccumulator+frameDt,fixedStep*5);
        let steps=0;while(this.simAccumulator>=fixedStep&&steps<5&&this.mode==='playing'&&this.running){this._update(fixedStep);this.simAccumulator-=fixedStep;steps++;}
      }else this.simAccumulator=0;
      if(!shouldRender)return;
      this.world?.animate(frameDt,this.elapsed);this.renderer.render(this.scene,this.camera);
    }
  }
  _update(dt){
    if(this.difficulty!=='practice'){if(this.remaining>0)this.remaining=Math.max(0,this.remaining-dt);this.ui.setTimer(this.remaining);if(this.remaining<=0){this._endDay();return;}}else this.ui.setTimer(Infinity);
    this._updatePlayer(dt);this.interactionScanTimer-=dt;if(this.interactionScanTimer<=0){this._updateInteractions();this.interactionScanTimer=.1;}this._updateTraps(dt);this.ai?.update(dt,this);this._updateGrannyProximity();this.noiseLevel=Math.max(0,this.noiseLevel-dt*.22);this.ui.setHealth(this.health);this.ui.setZone(this.world.getZone(this.player.position.x,this.player.position.z));this.ui.setNoise(this.noiseLevel);
    if(this.elapsed-(this.lastAutoSave||0)>18){this.lastAutoSave=this.elapsed;this.save(false);}
    if(this.hands){this.hands.position.y=(this.playerMoving?Math.sin(this.elapsed*10)*.02:Math.sin(this.elapsed*1.5)*.005)-(this.playerHidden?.16:0);}
  }
  _updatePlayer(dt){
    if(this.puzzle){if(this.input.consume('pause'))this._closePuzzle();return;}
    const move=this.input.movement(),running=this.input.actions.run&&!this.crouched;
    if(this.disarming&&move.moving){this.disarming=null;this.ui.toast('YOU RELEASE THE TRAP. MOVING WILL INTERRUPT THE DISARM.',1400);}
    const speed=this.disarming?0:(this.crouched?1.25:running?4.2:2.45)*(this.slowed>0?.55:1);
    this.slowed=Math.max(0,this.slowed-dt);
    if(this.input.consume('crouch')){this.crouched=!this.crouched;this.ui.toast(this.crouched?'YOU LOWER YOUR BREATH.':'YOU STAND UP.',1100);}
    if(this.input.consume('flashlight')){this.flashlightOn=!this.flashlightOn;this.flashlight.visible=this.flashlightOn;this.ui.setFlashlight(this.flashlightOn);this._makeNoise(this.player.position.clone(),2,'switch');}
    if(this.input.consume('inventory'))this.ui.toggleInventory();
    if(this.input.consume('pause')){if(!document.getElementById('inventory-panel').classList.contains('hidden'))this.ui.toggleInventory(false);else this.pause();}
    if(this.input.consume('interact')){if(this.playerHidden)this.leaveHide();else this._interact();}
    if(this.playerHidden){this.playerMotion.reset();this.camera.position.set(this.player.position.x,1.2,this.player.position.z);return;}
    const forward=new THREE.Vector3(-Math.sin(this.input.yaw),0,-Math.cos(this.input.yaw));
    const right=new THREE.Vector3(Math.cos(this.input.yaw),0,-Math.sin(this.input.yaw));
    const direction=forward.multiplyScalar(move.forward).add(right.multiplyScalar(move.strafe));
    const result=this.playerMotion.update(dt,{x:direction.x,z:direction.z},speed,this.player.position,
      (x,z,radius,height)=>this.world.canMove(x,z,radius,height),this.crouched?1.12:1.72);
    this.playerMoving=result.moving;
    if(result.distance>0.001){
      this.footstepDistance+=result.distance;
      const threshold=running?1.18:this.crouched?.92:.72;
      if(this.footstepDistance>=threshold){
        this.footstepDistance-=threshold;
        const radius=this.crouched?3.8:running?22:10;
        this._makeNoise(this.player.position.clone(),radius,'footstep');
        const zone=this.world.getZone(this.player.position.x,this.player.position.z);
        this.audio.footstep(zone.includes('TUNNEL')?'stone':'wood',running);
      }
    }
    const baseCameraHeight=this.crouched?1.05:1.66;
    const bob=this.cameraBob&&result.moving?Math.sin(this.elapsed*10)*.026:0;
    this.camera.position.set(this.player.position.x,baseCameraHeight+bob,this.player.position.z);
    this.camera.rotation.order='YXZ';this.camera.rotation.y=this.input.yaw;this.camera.rotation.x=this.input.pitch;
  }

  _updateInteractions(){if(this.playerHidden){this.nearby=null;this.ui.setInteraction('[E / USE] LEAVE HIDING PLACE');return;}this.nearby=this.world.getInteractable(this.player.position.clone().add(new THREE.Vector3(0,1,0)),this.input.yaw);const o=this.nearby;this.ui.setInteraction(o?'[E] '+(o.kind==='item'?'PICK UP '+o.name:o.kind==='hide'?'HIDE IN '+o.name:o.kind==='trap'?'DISARM '+o.name:o.kind==='decoy'?'TRIGGER '+o.name:o.name):'');}
  _interact(){
    const o=this.nearby;if(!o){this._makeNoise(this.player.position.clone(),2,'small');return;}
    if(o.kind==='item'){if(this.inventory.length>=5){this.ui.toast('YOUR POCKETS ARE FULL.',1500);return;}this.inventory.push(o.id);const droppedIndex=this.droppedItems.findIndex(d=>d.id===o.id&&Math.hypot(d.x-o.position.x,d.z-o.position.z)<2.2);if(droppedIndex>=0)this.droppedItems.splice(droppedIndex,1);if(o.id==='granny_weapon'&&this.ai){this.ai.weaponCarried=true;this.ai.weaponRemoved=true;}if(!this.collectedItems.includes(o.id))this.collectedItems.push(o.id);o.active=false;o.mesh.visible=false;this.audio.pickup();this._makeNoise(this.player.position.clone(),5,'pickup');this.ui.setInventory(this.inventory,ITEM_NAMES);this._updateObjective();return;}
    if(o.kind==='door'){if(o.key&&!this.inventory.includes(o.key)){this.ui.toast('LOCKED. NEED '+(ITEM_NAMES[o.key]||o.key),1800);return;}o.openDoor();this.audio.creak();this._makeNoise(this.player.position.clone(),8,'door');return;}
    if(o.kind==='hide'){this.enterHide(o);return;}
    if(o.kind==='route'){if(this._canEscape(o.id))this._escape(o);else this.ui.toast('YOU ARE MISSING AN ITEM OR A PUZZLE CLUE.',1800);return;}
    if(o.kind==='trap'){if(!o.armed){this.ui.toast('TRAP ALREADY DISABLED.',1200);return;}this.disarming={trap:o,time:0};this.ui.toast('HOLD STILL. DISARMING...',1300);return;}
    if(o.kind==='decoy'){this._makeNoise(o.position.clone(),o.radius,'decoy',o.id);this.audio.creak();this.ui.toast('A SOUND DRAWS HER AWAY.',1400);return;}
    if(o.kind==='device'){this._device(o);return;}
    if(o.kind==='puzzle'){this._openPuzzle(o);return;}
    if(o.id==='granny_weapon'){if(this.inventory.length>=5){this.ui.toast('YOUR POCKETS ARE FULL.',1400);return;}const canTakeWhileStunned=this.ai?.state==='stunned'&&!this.ai.weaponRemoved;const canRecoverDroppedWeapon=Boolean(this.ai?.weaponRemoved);if(!canTakeWhileStunned&&!canRecoverDroppedWeapon){this.ui.toast('SHE IS STILL HOLDING HER WEAPON.',1400);return;}if(canTakeWhileStunned&&!this.ai.removeWeapon())return;if(this.ai){this.ai.weaponRemoved=true;this.ai.weaponCarried=true;}this.inventory.push('granny_weapon');o.mesh.visible=false;o.active=false;this.ui.setInventory(this.inventory,ITEM_NAMES);this.ui.toast('YOU HAVE HER WEAPON. KEEP IT OUT OF HER REACH.',1800);return;}
  }
  _device(o){if(o.used||!this.inventory.includes(o.requiredItem)||!this.ai?.enabled||!this.ai.model){this.ui.toast('THE DEVICE IS NOT READY.',1500);return;}if(this.ai.weaponRemoved){this.ui.toast('SHE IS ALREADY WITHOUT HER WEAPON. SAVE THE DEVICE.',1700);return;}if(this.ai.model.position.distanceTo(this.player.position)>19){this.ui.toast('SHE IS TOO FAR AWAY. MAKE A SOUND.',1500);return;}o.used=true;if(o.lamp)o.lamp.visible=false;this.ai.stun(o.duration);this.world.grannyWeapon.position.copy(this.ai.model.position);this.world.grannyWeapon.mesh.visible=true;this.world.grannyWeapon.active=true;this._makeNoise(this.player.position.clone(),28,'machine');}
  _openPuzzle(o){
    const defs={sound:{title:'THE FREQUENCY LOCK',eyebrow:'SOUND LABORATORY',copy:'Repeat the signal: LOW, HIGH, MID.',pattern:[1,3,2],keys:['LOW','MID','HIGH','SIGNAL'],flag:'frequencySolved'},cipher:{title:"THE LISTENER'S INDEX",eyebrow:'FORGOTTEN LIBRARY',copy:'Repeat the page marks: III, I, IV.',pattern:[3,1,4],keys:['I','II','III','IV'],flag:'librarySolved'},pump:{title:'THE FLOOD GATE',eyebrow:'UNDERGROUND TUNNELS',copy:'Turn the valves: II, I, III.',pattern:[2,1,3],keys:['I','II','III','IV'],flag:'tunnelDrained'}}[o.puzzleType];
    if(!defs){this.ui.toast('NOTHING ELSE MOVES HERE.',1200);return;}if(defs.flag==='librarySolved'&&!this.inventory.includes('cipher')||defs.flag==='tunnelDrained'&&!this.inventory.includes('valve_wheel')||defs.flag==='frequencySolved'&&(!this.inventory.includes('fuse')||!this.inventory.includes('copper_wire'))){this.ui.toast('YOU ARE MISSING A REQUIRED ITEM.',1600);return;}
    this.puzzle={object:o,spec:defs,sequence:[]};document.exitPointerLock?.();this.ui.showPuzzle(defs,()=>{const i=this.ui.lastPuzzleInput;const at=this.puzzle.sequence.length;this.puzzle.sequence.push(i);this.audio.puzzle();if(i!==defs.pattern[at]){this.puzzle.sequence=[];this.ui.puzzleFeedback('WRONG ORDER. TRY AGAIN.');this._makeNoise(this.player.position.clone(),12,'puzzle');}else if(this.puzzle.sequence.length===defs.pattern.length){this.flags[defs.flag]=true;if(defs.flag==='frequencySolved')this.flags.powerRestored=true;o.active=false;o.mesh.visible=false;this._removeItem(defs.flag==='librarySolved'?'cipher':defs.flag==='tunnelDrained'?'valve_wheel':'copper_wire');this.ui.puzzleFeedback('THE MECHANISM CLICKS OPEN.');this._makeNoise(this.player.position.clone(),25,'machine');this.save(false);this._updateObjective();setTimeout(()=>this._closePuzzle(),1000);}},()=>this._closePuzzle());
  }
  _closePuzzle(){this.puzzle=null;this.ui.hidePuzzle();if(this.mode==='playing'&&this.controlMode==='desktop')this.input.requestLock();}
  _removeItem(id){const i=this.inventory.indexOf(id);if(i>=0)this.inventory.splice(i,1);this.ui.setInventory(this.inventory,ITEM_NAMES);}
  _updateTraps(dt){
    for(const t of this.world.traps){if(!t.active||!t.armed)continue;const trapDistance=Math.hypot(t.position.x-this.player.position.x,t.position.z-this.player.position.z);if(trapDistance<18)this.world.loadTrapModel(t);if(trapDistance<.63){t.armed=false;this.health=Math.max(0,this.health-t.damage);this.slowed=6;this.noiseLevel=1;this.audio.alert();this._makeNoise(this.player.position.clone(),28,'trap');this.ui.toast('SNAP! SHE HEARD IT.',2000);if(this.health<=0)this.onCaught(this.player.position.clone());}}
    if(this.disarming){const d=this.disarming;d.time+=dt;if(Math.hypot(d.trap.position.x-this.player.position.x,d.trap.position.z-this.player.position.z)>2.6){this.disarming=null;return;}if(d.time>2.4){d.trap.armed=false;d.trap.disarmed=true;this.disarming=null;this.ui.toast('TRAP DISARMED.',1200);}}
  }
  _updateGrannyProximity(){if(!this.ai?.enabled||!this.ai.model||this.ai.state==='stunned'||this.ai.state==='weaponSearch'){this.audio.heartbeatLevel(0);return;}const d=this.ai.model.position.distanceTo(this.player.position);this.ui.setThreat(d<5?'HIGH':d<11?'LOW':'QUIET');this.audio.heartbeatLevel(Math.max(0,Math.min(1,1-d/18)));}
  _makeNoise(position,radius,kind,sourceId=null){const now=performance.now()/1000;this.lastPlayerNoiseAt=now;this.noiseLevel=Math.max(this.noiseLevel,Math.min(1,radius/25));this.ai?.hear({position,radius,kind,sourceId,time:now,difficulty:this.difficulty},this.playerHidden);}
  _canEscape(id){if(id==='main-gate')return this.inventory.includes('gate_key');if(id==='freight-elevator')return this.inventory.includes('fuse')&&this.inventory.includes('elevator_crank')&&this.flags.powerRestored;if(id==='rooftop')return this.inventory.includes('flare')&&this.inventory.includes('lighter');if(id==='secret-passage')return this.flags.librarySolved;return this.flags.tunnelDrained;}
  _escape(o){this.mode='ending';this.running=false;this.audio.sting();this.ui.showEnding(true,o.name,'You escaped the mansion. The house has lost your voice — for now.');SaveSystem.clear();}
  _routeHint(){return 'You are missing an item or a puzzle clue for this exit.';}
  enterHide(spot){this.playerHidden=true;this.hiddenSpot=spot;this.player.position.set(spot.position.x,0,spot.position.z);this.playerMotion.reset();this.footstepDistance=0;this.ui.toast('HIDDEN. HOLD YOUR BREATH.',1300);this._makeNoise(this.player.position.clone(),1,'small');}
  leaveHide(){this.playerHidden=false;this.hiddenSpot=null;this.playerMotion.reset();this.footstepDistance=0;this.ui.toast('YOU LEAVE YOUR HIDING PLACE.',1200);this._makeNoise(this.player.position.clone(),4,'footstep');}
  onFoundHidden(){if(!this.playerHidden)return;this.playerHidden=false;this.hiddenSpot=null;this.onCaught(this.player.position.clone());}
  _updateObjective(){let text='Explore the mansion. Find one of the five ways out.';if(this.inventory.includes('gate_key'))text='The Iron Gate Key may open the main gate.';else if(!this.flags.librarySolved)text='Search the mansion. The forgotten library hides a way out.';else text='The secret passage is open. Find the exit marker.';if(this.flags.powerRestored)text='The sound machine has power. Find the freight elevator.';this.ui.setObjective(text);}
  _updateGrannyWeapon(){if(this.ai?.model&&this.world?.grannyWeapon){this.world.grannyWeapon.position.copy(this.ai.model.position);}}
  onCaught(position,fromTimer=false){
    if(this.mode!=='playing')return;if(fromTimer){this.playerHidden=false;this.hiddenSpot=null;}this.puzzle=null;this.ui.hidePuzzle();this.audio.caught();this._dropInventory(position);if(this.day>=3){this._badEnding();return;}
    const droppedWeapon=[...this.droppedItems].reverse().find(d=>d.id==='granny_weapon');this.day++;this.remaining=DAY_LENGTH;this.health=100;this.playerHidden=false;this.player.position.set(0,0,6);this.playerMotion.reset();this.footstepDistance=0;this.crouched=false;this._configureTraps();if(this.ai?.model){this.ai.model.position.set(3,0,31);this.ai.target=null;this.ai.lastHeard=null;this.ai.lastHeardWasPlayer=false;this.ai.weaponRemoved=Boolean(droppedWeapon);this.ai.weaponCarried=false;this.ai.state=droppedWeapon?'weaponSearch':'patrol';if(droppedWeapon){this.ai.weaponPosition.set(droppedWeapon.x,0,droppedWeapon.z);this.ai.weaponSearchElapsed=0;this.ai.weaponSearchMinimum=12+Math.random()*4;this.ai._setAnimation('yell');}else this.ai._setAnimation('idle');this.ai.enabled=this.difficulty!=='practice';}
    this.ui.setDay(this.day,this.remaining);this.ui.setInventory(this.inventory,ITEM_NAMES);this.ui.toast('YOU WOKE UP AGAIN. YOUR ITEMS ARE STILL HERE.',2600);this.save(false);
  }
  _endDay(){if(this.day>=3){this._dropInventory(this.player.position.clone());this._badEnding();}else this.onCaught(this.player.position.clone(),true);}
  _dropInventory(position){const p=position||this.player.position;const list=this.inventory.splice(0);for(let i=0;i<list.length;i++){const id=list[i],name=ITEM_NAMES[id]||id,x=p.x+(i%3-1)*.8,z=p.z+Math.floor(i/3)*.8;this.droppedItems.push({id,name,description:'Dropped after capture. It has not been destroyed.',x,z});if(id==='granny_weapon'){this.world.grannyWeapon.position.set(x,0,z);this.world.grannyWeapon.mesh.visible=true;this.world.grannyWeapon.active=true;}else this.world._addItem(id,name,'Dropped after capture.',x,0,z);}this.ui.setInventory(this.inventory,ITEM_NAMES);}
  useItem(id){if(!this.inventory.includes(id))return;if(id==='granny_weapon'){const p=this.player.position.clone();this.ai?.returnWeapon(p);this.world.grannyWeapon.position.copy(p);this.world.grannyWeapon.mesh.visible=true;this.world.grannyWeapon.active=true;this._removeItem(id);this._makeNoise(p,16,'metal');return;}this.ui.toast((ITEM_NAMES[id]||id)+' MAY HELP WITH AN ESCAPE.',1300);}
  dropItem(id){const i=this.inventory.indexOf(id);if(i<0)return;this.inventory.splice(i,1);const p=this.player.position.clone();if(id==='granny_weapon'){this.world.grannyWeapon.position.copy(p);this.world.grannyWeapon.mesh.visible=true;this.world.grannyWeapon.active=true;this.ai?.returnWeapon(p);}else this.world._addItem(id,ITEM_NAMES[id]||id,'Dropped by the player.',p.x,0,p.z);this.droppedItems.push({id,name:ITEM_NAMES[id]||id,description:'Dropped by the player.',x:p.x,z:p.z});this.ui.setInventory(this.inventory,ITEM_NAMES);this._makeNoise(p,8,'drop');}
  async _badEnding(){
    if(this.mode==='ending')return;this.mode='ending';this.running=false;this.audio.sting();document.exitPointerLock?.();this.ui.showLoading('SOMETHING ELSE IS COMING...',.25);
    const granny=this.world.downgradeGrannyForEnding();granny.position.set(2.5,0,11.2);if(this.ai){this.ai.model=granny;this.ai.enabled=false;}
    const startPosition=this.player.position.clone();
    const grandpa=await this.world.loadGrandpa();this.ui.showLoading('A SECOND SHADOW ENTERS...',.52);const victim=await this.world.loadCarriedPlayer();this.ui.showLoading('THE RITUAL ROOM OPENS...',.78);const cage=await this.world.loadRitualCage();
    victim.position.set(startPosition.x,0,startPosition.z);victim.rotation.y=this.input.yaw;
    grandpa.position.set(startPosition.x+1.25,0,startPosition.z+.65);grandpa.rotation.y=Math.PI;
    cage.visible=false;this.ui.showLoading('THE HOUSE HAS FOUND YOU...',.92);await new Promise(resolve=>setTimeout(resolve,220));this.ui.hideLoading();
    this.ui.showCinematic('BAHUT DER KAR DI... AB ISE MERE PAAS LE AAO.');
    const pathEnd=new THREE.Vector3(0,0,15.2),cameraOffset=new THREE.Vector3(3.8,2.9,4.8),fromCamera=startPosition.clone().add(cameraOffset),start=performance.now();
    this.camera.position.copy(fromCamera);this.camera.lookAt(victim.position.x,1,victim.position.z);
    await new Promise(resolve=>{let last=start;const step=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;const t=Math.min(1,(now-start)/9200),ease=t*t*(3-2*t);const current=startPosition.clone().lerp(pathEnd,ease);victim.position.copy(current);grandpa.position.set(current.x+1.15,0,current.z+.7);grandpa.rotation.y=Math.PI+(t>.55?Math.sin((t-.55)*Math.PI)*.25:0);const desiredCamera=current.clone().add(cameraOffset);this.camera.position.lerp(desiredCamera,Math.min(1,dt*2.6));this.camera.lookAt(current.x,.95,current.z);grandpa.userData.animationMixer?.update(dt);victim.userData.animationMixer?.update(dt);if(t>.56&&!grandpa.userData.turnStarted&&grandpa.userData.animationActions?.carryingTurn){const turn=grandpa.userData.animationActions.carryingTurn;grandpa.userData.animationActions.carrying?.fadeOut(.18);turn.reset();turn.setLoop(THREE.LoopOnce,1);turn.clampWhenFinished=true;turn.fadeIn(.18).play();grandpa.userData.turnStarted=true;}cage.visible=t>.58;if(t>.28&&t<.34)this.ui.setCinematicText('GRANDPA DRAGS YOU TOWARD THE LOWER FLOOR...');if(t>.67)this.ui.setCinematicText('THE BELL RINGS BENEATH THE HOUSE...');if(t<1)requestAnimationFrame(step);else resolve();};requestAnimationFrame(step);});
    this.ui.hideCinematic();this.ui.showEnding(false,'YOU BECAME THE NEXT VOICE','Your voice will never leave this mansion.');SaveSystem.clear();
  }
  pause(){if(this.mode!=='playing')return;this.mode='paused';this.running=false;document.exitPointerLock?.();this.ui.showPause();this.save(false);}
  resume(){if(this.mode!=='paused')return;this.mode='playing';this.running=true;this.clock.start();this.audio.resume();this.ui.hidePause();if(this.controlMode==='desktop')this.input.requestLock();}
  save(showToast=true){if(!this.world||!['playing','paused','puzzle'].includes(this.mode))return;const worldState={openDoors:this.world.interactables.filter(o=>o.kind==='door'&&o.open).map(o=>o.id),spentTraps:this.world.traps.filter(o=>o.active&&!o.armed).map(o=>o.id),usedDevices:this.world.interactables.filter(o=>o.kind==='device'&&o.used).map(o=>o.id)};const ok=SaveSystem.write({day:this.day,remaining:this.remaining,health:this.health,inventory:this.inventory,collectedItems:this.collectedItems,flags:this.flags,worldState,player:{x:this.player.position.x,z:this.player.position.z},droppedItems:this.droppedItems,difficulty:this.difficulty,controlMode:this.controlMode});if(showToast)this.ui.toast(ok?'NIGHT SAVED.':'SAVE FAILED — STORAGE MAY BE FULL.',1500);this.ui.refreshContinue();return ok;}
  getOptions(){return{volume:Math.round(this.userVolume*100),quality:this.quality,sensitivity:Math.round(this.sensitivity*100),brightness:this.brightness,fov:this.fov,flashlight:this.flashlightPower,invertLook:this.invertLook,cameraBob:this.cameraBob,filmGrain:this.filmGrain,crosshair:this.showCrosshair,subtitles:this.showSubtitles,subtitleLanguage:this.subtitleLanguage};}
  setOptions(options={}){
    const previousQuality=this.quality;
    if(options.volume!=null){this.userVolume=Math.max(0,Math.min(100,Number(options.volume)))/100;this.audio.setVolume(this.userVolume);}
    if(options.quality)this.quality=options.quality;
    if(options.sensitivity!=null){this.sensitivity=Math.max(30,Math.min(160,Number(options.sensitivity)))/100;this.input.sensitivity=this.sensitivity;}
    if(options.brightness!=null)this.brightness=Math.max(100,Math.min(190,Number(options.brightness)));
    if(options.fov!=null){this.fov=Math.max(65,Math.min(100,Number(options.fov)));if(this.camera){this.camera.fov=this.fov;this.camera.updateProjectionMatrix();}}
    if(options.flashlight!=null){this.flashlightPower=Math.max(80,Math.min(200,Number(options.flashlight)));if(this.flashlight)this.flashlight.intensity=5.8*(this.flashlightPower/145);}
    if(options.invertLook!=null){this.invertLook=Boolean(options.invertLook);this.input.invertY=this.invertLook;}
    if(options.cameraBob!=null)this.cameraBob=Boolean(options.cameraBob);
    if(options.filmGrain!=null)this.filmGrain=Boolean(options.filmGrain);
    if(options.crosshair!=null)this.showCrosshair=Boolean(options.crosshair);
    if(options.subtitles!=null){this.showSubtitles=Boolean(options.subtitles);this.ui.setSubtitles?.(this.showSubtitles);}
    if(options.subtitleLanguage!=null){this.subtitleLanguage=options.subtitleLanguage==='hi'?'hi':'en';this.ui.setSubtitleLanguage?.(this.subtitleLanguage);}
    if(previousQuality!==this.quality)this._quality();
    else{this.renderer.toneMappingExposure=.86*(this.brightness/100);document.getElementById('game-root')?.classList.toggle('no-grain',!this.filmGrain);document.getElementById('hud')?.classList.toggle('hide-crosshair',!this.showCrosshair);}
    SaveSystem.writeSettings({volume:this.userVolume*100,quality:this.quality,sensitivity:this.sensitivity*100,brightness:this.brightness,fov:this.fov,flashlight:this.flashlightPower,invertLook:this.invertLook,cameraBob:this.cameraBob,filmGrain:this.filmGrain,crosshair:this.showCrosshair,subtitles:this.showSubtitles,subtitleLanguage:this.subtitleLanguage});
  }
  resetSettings(){this.setOptions({volume:75,quality:'standard',sensitivity:90,brightness:145,fov:78,flashlight:145,invertLook:false,cameraBob:true,filmGrain:true,crosshair:true,subtitles:true,subtitleLanguage:'en'});}
  testAudio(){this.audio.unlock();this.audio.preview();this.ui.toast('SOUND TEST — ADJUST YOUR VOLUME.',1700);}
  returnToMenu(){this.save(false);this.mode='menu';this.running=false;document.exitPointerLock?.();this._disposeScene(this.scene);this.scene=null;this.world=null;this.ai=null;this.ui.showMenu();this._createMenuScene();}
  restart(){SaveSystem.clear();this.mode='menu';this.running=false;this._disposeScene(this.scene);this.scene=null;this.world=null;this.ai=null;this.ui.showMenu();this._createMenuScene();}
  _disposeScene(scene){
    if(!scene)return;
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry);
      if(!object.material)return;
      const list=Array.isArray(object.material)?object.material:[object.material];
      for(const material of list){
        if(!material||materials.has(material))continue;
        materials.add(material);
        for(const value of Object.values(material)){
          if(value?.isTexture)textures.add(value);
          else if(Array.isArray(value))for(const item of value)if(item?.isTexture)textures.add(item);
        }
        if(material.uniforms)for(const uniform of Object.values(material.uniforms))if(uniform?.value?.isTexture)textures.add(uniform.value);
      }
    });
    for(const texture of textures)texture.dispose();
    for(const material of materials)material.dispose();
    for(const geometry of geometries)geometry.dispose();
    this.renderer?.renderLists?.dispose?.();
    this.renderer?.info?.reset?.();
  }
}