import * as THREE from 'three';
import { findPath2D } from './pathfinding.js';
import { approachVelocity, dampVelocity, moveAndSlide } from './physics.js';

const PROFILE = {
  practice:{hear:0,speed:0,search:0},
  easy:{hear:.72,speed:.82,search:.72},
  medium:{hear:1,speed:1,search:1},
  hard:{hear:1.32,speed:1.24,search:1.35}
};

export class GrannyAI {
  constructor(world,audio,notify=()=>{}) {
    this.world=world;this.audio=audio;this.notify=notify;this.model=null;this.state='patrol';this.lastHeard=null;this.lastHeardAt=0;this.target=null;this.searchUntil=0;this.searchStep=0;this.patrolIndex=0;this.caneTimer=3;this.stunRemaining=0;this.weaponRemoved=false;this.weaponCarried=false;this.weaponSearchElapsed=0;this.weaponSearchMinimum=12;this.weaponPosition=new THREE.Vector3(4,0,1);this.searchTimer=0;this.attackRemaining=0;this.playerWasHeard=false;this.lastHeardWasPlayer=false;this.decoyMemory=new Map();this.catchCooldown=0;this.route=null;this.routeGoal=null;this.routeEnd=null;this.routeRetryAt=0;this.motionVelocity={x:0,z:0};this.hiddenSearchElapsed=0;
    this.waypoints=[new THREE.Vector3(3,0,31),new THREE.Vector3(4,0,22),new THREE.Vector3(0,0,11),new THREE.Vector3(7,0,3),new THREE.Vector3(28,0,2),new THREE.Vector3(31,0,-6),new THREE.Vector3(0,0,-4),new THREE.Vector3(0,0,-28),new THREE.Vector3(-6,0,-34),new THREE.Vector3(0,0,-18),new THREE.Vector3(-7,0,25),new THREE.Vector3(7,0,32)];
    this.enabled=false;this.currentAnimation=null;this.requestedAnimation=null;this.loadingAnimations=new Set();this.unavailableAnimations=new Set();
  }
  attach(model){this.model=model;this.enabled=true;this.route=null;this.routeGoal=null;this.routeEnd=null;this.routeRetryAt=0;this.model.visible=true;this.model.position.set(3,0,31);this.model.rotation.y=Math.PI;this.motionVelocity.x=0;this.motionVelocity.z=0;this._setAnimation('idle');}
  _setAnimation(name){
    if(!this.model)return;
    const actions=this.model.userData.animationActions;if(!actions)return;
    this.requestedAnimation=name;
    if(!actions[name]&&name!=='idle'&&this.world.loadGrannyAnimation&&!this.loadingAnimations.has(name)&&!this.unavailableAnimations.has(name)){
      this.loadingAnimations.add(name);
      this.world.loadGrannyAnimation(name).then(action=>{
        this.loadingAnimations.delete(name);
        if(!action)this.unavailableAnimations.add(name);
        else if(this.model?.userData?.animationActions?.[name]===action&&this.requestedAnimation===name)this._setAnimation(name);
      });
    }
    const activeName=actions[name]?name:'idle',next=actions[activeName];
    if(!next||this.currentAnimation===activeName)return;
    const previous=actions[this.currentAnimation];next.reset();next.enabled=true;
    next.setLoop(activeName==='knockout'?THREE.LoopOnce:THREE.LoopRepeat,activeName==='knockout'?1:Infinity);
    next.clampWhenFinished=activeName==='knockout';next.fadeIn(.18);next.play();
    if(previous&&previous!==next)previous.fadeOut(.18);
    this.currentAnimation=activeName;this.model.userData.currentAnimation=activeName;
  }
  hear(event,playerHidden=false){
    if(!this.enabled||this.state==='stunned'||this.state==='weaponSearch'||this.state==='searchWeapon')return false;
    const profile=PROFILE[event.difficulty]||PROFILE.medium;
    const distance=this.model.position.distanceTo(event.position);
    let range=event.radius*profile.hear;
    const blocked=this.world.wallOcclusion(this.model.position.clone().add(new THREE.Vector3(0,1.1,0)),event.position.clone().add(new THREE.Vector3(0,.2,0)));
    if(blocked)range*=.48;
    if(playerHidden&&event.kind==='footstep')range*=.6;
    const playerSound=['footstep','trap','pickup','switch','puzzle','machine','small','player','drop'].includes(event.kind);
    let repeatedDecoy=false;
    if(event.kind==='decoy'&&event.sourceId){const previous=this.decoyMemory.get(event.sourceId);const count=previous&&event.time-previous.time<35?previous.count+1:1;repeatedDecoy=count>1;this.decoyMemory.set(event.sourceId,{time:event.time,count});if(count===2)range*=.72;else if(count>=3)range*=.43;}
    if(distance>range)return false;
    const repeated=this.lastHeard&&this.lastHeard.distanceTo(event.position)<1.1&&event.time-this.lastHeardAt<9;
    this.lastHeard=event.position.clone();this.lastHeardAt=event.time;this.target=event.position.clone();this.playerWasHeard=playerSound;this.lastHeardWasPlayer=playerSound;
    this.searchUntil=event.time+(repeatedDecoy?2.8:repeated?4.2:7.5);this.searchStep=0;
    if(this.weaponRemoved)return false;
    this.state=playerSound&&distance<11&&event.radius>12?'chase':'investigate';
    this.notify(this.state==='chase'?'SHE HEARD YOU. MOVE.':'A SOUND ECHOES THROUGH THE HOUSE.');
    return true;
  }
  stun(seconds){if(!this.enabled||this.weaponRemoved)return;this.motionVelocity.x=0;this.motionVelocity.z=0;this.state='stunned';this._setAnimation('knockout');this.stunRemaining=seconds;this.wakeAlerted=false;this.target=null;this.audio.sting();this.notify('SHE IS UNCONSCIOUS. MOVE QUICKLY.');}
  removeWeapon(){if(!this.enabled||this.state!=='stunned'||this.weaponRemoved)return false;this.weaponRemoved=true;this.weaponCarried=true;this.weaponPosition.copy(this.model.position);this.weaponSearchElapsed=0;this.weaponSearchMinimum=12+Math.random()*4;this.searchUntil=Infinity;this.notify('THE WEAPON IS GONE. SHE IS STILL UNCONSCIOUS.');return true;}
  returnWeapon(position){this.weaponPosition.copy(position);this.weaponCarried=false;this.weaponRemoved=true;this.weaponSearchElapsed=0;this.weaponSearchMinimum=12+Math.random()*4;this.state='weaponSearch';this.searchUntil=Infinity;this.notify('SHE HEARD HER WEAPON HIT THE FLOOR.');}
  _moveTo(target,speed,dt){
    const pos=this.model.position;
    for(const door of this.world.interactables){
      if(door.kind==='door'&&!door.open&&Math.hypot(door.position.x-pos.x,door.position.z-pos.z)<1.6){
        door.openDoor();this.audio.creak();this.notify('A LOCKED DOOR CREAKS OPEN SOMEWHERE NEAR YOU.');
      }
    }
    const directDistance=Math.hypot(target.x-pos.x,target.z-pos.z);
    if(directDistance<.78){this.route=[];this.routeGoal=target.clone();this.routeEnd=target.clone();dampVelocity(this.motionVelocity,dt,10);return true;}
    const now=performance.now()/1000;
    const targetMoved=!this.routeGoal||Math.hypot(target.x-this.routeGoal.x,target.z-this.routeGoal.z)>1.35;
    if((this.route===null||targetMoved)&&now>=this.routeRetryAt){
      const points=findPath2D({x:pos.x,z:pos.z},{x:target.x,z:target.z},{
        step:1,maxNodes:2600,maxGoalSnap:4,bounds:{minX:-46,maxX:46,minZ:-46,maxZ:46},
        isWalkable:(x,z)=>this.world.canMoveForAI?this.world.canMoveForAI(x,z,.36):this.world.canMove(x,z,.36,1.8)
      });
      this.routeGoal=target.clone();
      if(points.length){this.route=points.map(point=>new THREE.Vector3(point.x,0,point.z));this.routeEnd=this.route[this.route.length-1].clone();}
      else if(directDistance<1.1){this.route=[];this.routeEnd=target.clone();}
      else{this.route=null;this.routeEnd=null;}
      this.routeRetryAt=now+.65;
    }
    if(this.route===null){dampVelocity(this.motionVelocity,dt,8);this.model.position.y=.09+Math.sin(performance.now()*.0017)*.055;return false;}
    while(this.route.length&&Math.hypot(this.route[0].x-pos.x,this.route[0].z-pos.z)<.52)this.route.shift();
    const destination=this.route.length?this.route[0]:(this.routeEnd||target);
    const remaining=this.routeEnd?Math.hypot(this.routeEnd.x-pos.x,this.routeEnd.z-pos.z):directDistance;
    if(remaining<.78){this.route=[];dampVelocity(this.motionVelocity,dt,10);this.model.position.y=.09+Math.sin(performance.now()*.0017)*.055;return true;}
    const delta=new THREE.Vector3(destination.x-pos.x,0,destination.z-pos.z),distance=delta.length();
    if(distance>.001)delta.normalize();
    const acceleration=this.state==='chase'?7.2:4.8;
    approachVelocity(this.motionVelocity,delta.x*speed,delta.z*speed,acceleration,dt);
    const moved=moveAndSlide(pos,this.motionVelocity,dt,(x,z,radius,height)=>this.world.canMove(x,z,radius,height),{radius:.36,height:1.82,maxSubstep:.095});
    if(moved.blockedX&&moved.blockedZ){this.route=null;this.routeRetryAt=now+.25;dampVelocity(this.motionVelocity,dt,12);}
    const velocityLength=Math.hypot(this.motionVelocity.x,this.motionVelocity.z),facing=velocityLength>.06?this.motionVelocity:delta;
    const desiredYaw=Math.atan2(-facing.x,-facing.z);
    let diff=((desiredYaw-this.model.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
    this.model.rotation.y+=diff*Math.min(1,dt*4.2);
    this.model.position.y=.09+Math.sin(performance.now()*.0017)*.055;
    return false;
  }

  _chooseSearchPoint(){
    const base=this.lastHeard||this.model.position;const a=this.searchStep*2.399;const r=1.5+this.searchStep%4*1.05;this.searchStep++;return new THREE.Vector3(base.x+Math.cos(a)*r,0,base.z+Math.sin(a)*r);
  }
  update(dt,game){
    if(!this.enabled||!this.model)return;
    this.model.userData.animationMixer?.update(dt);
    this.catchCooldown=Math.max(0,this.catchCooldown-dt);
    if(this.state==='stunned'){
      this.motionVelocity.x=0;this.motionVelocity.z=0;this._setAnimation('knockout');
      this.stunRemaining-=dt;this.model.position.y=Math.sin(performance.now()*.004)*.015;
      if(this.stunRemaining>0&&this.stunRemaining<=12&&!this.wakeAlerted){this.wakeAlerted=true;this.audio.alert();this.notify('SHE IS WAKING UP!');}
      if(this.stunRemaining<=0){this.wakeAlerted=false;if(this.weaponRemoved){this.state='weaponSearch';this.weaponSearchElapsed=0;this._setAnimation('yell');this.audio.alert();this.notify('SHE IS AWAKE — BUT SHE HAS NO WEAPON.');}else{this.state='patrol';this._setAnimation('idle');this.notify('SHE IS AWAKE.');}}
      return;
    }
    if(this.state==='weaponSearch'){
      this.weaponSearchElapsed+=dt;
      const target=this.weaponPosition.clone();target.x+=Math.sin(this.weaponSearchElapsed*.7)*1.4;target.z+=Math.cos(this.weaponSearchElapsed*.55)*1.4;
      const speed=.65+(game.day-1)*.08;this._moveTo(target,speed,dt);
      if(!this.weaponCarried&&this.weaponSearchElapsed>this.weaponSearchMinimum&&this.model.position.distanceTo(this.weaponPosition)<1.35){this.weaponRemoved=false;this.state='patrol';this._setAnimation('idle');if(this.world.grannyWeapon){this.world.grannyWeapon.mesh.visible=false;this.world.grannyWeapon.active=false;}game.onGrannyRecoveredWeapon?.(this.weaponPosition);this.notify('SHE FOUND HER WEAPON. RUN.');this.audio.sting();}
      this.caneTimer-=dt;if(this.caneTimer<=0){this.caneTimer=4.5+Math.random()*3;this.audio.caneTap();}
      return;
    }
    const profile=PROFILE[game.difficulty]||PROFILE.medium;
    const dayBoost=(game.day-1)*.14;
    const baseSpeed=1.45*profile.speed+dayBoost;
    this.caneTimer-=dt;
    if(this.caneTimer<=0){this.caneTimer=4.2+Math.random()*4;this.audio.caneTap();if(Math.random()<.22)this.audio.whisper();}
    if(this.state==='patrol'){
      this._setAnimation('idle');
      const target=this.waypoints[this.patrolIndex];if(this._moveTo(target,baseSpeed*.72,dt)){this.patrolIndex=(this.patrolIndex+1)%this.waypoints.length;}
    } else if(this.state==='investigate'){
      this._setAnimation('idle');
      const target=this.lastHeard||this.target;if(target){this._moveTo(target,baseSpeed*1.12,dt);if(this.model.position.distanceTo(target)<1.6){this.state='search';this.searchUntil=performance.now()/1000+5.8*profile.search;this.searchStep=0;this.target=this._chooseSearchPoint();}}
    } else if(this.state==='search'){
      this._setAnimation('idle');
      const now=performance.now()/1000;if(now>this.searchUntil){this.state='patrol';this.target=null;}else if(!this.target||this._moveTo(this.target,baseSpeed*.62,dt)){this.target=this._chooseSearchPoint();}
      if(this.lastHeardWasPlayer&&!game.playerHidden&&this.model.position.distanceTo(game.player.position)<2.8&&game.lastPlayerNoiseAt>performance.now()/1000-2.2){this.state='chase';}
      if(game.playerHidden&&game.hiddenSpot&&this.model.position.distanceTo(game.hiddenSpot.position)<1.35&&performance.now()/1000-this.lastHeardAt<24){this.hiddenSearchElapsed+=dt;if(this.hiddenSearchElapsed>2.35){this.hiddenSearchElapsed=0;game.onFoundHidden();}}else this.hiddenSearchElapsed=0;
    } else if(this.state==='chase'){
      this._setAnimation('scream');
      const recentNoise=this.lastHeardWasPlayer&&performance.now()/1000-game.lastPlayerNoiseAt<5;
      if(recentNoise&&!game.playerHidden)this.target=game.player.position.clone();
      if(this.target)this._moveTo(this.target,baseSpeed*2.0,dt);
      const distance=this.model.position.distanceTo(game.player.position);
      if(!game.playerHidden&&distance<2.2&&this.catchCooldown<=0){
        this.state='attack';this.attackRemaining=.95+Math.random()*.65;this.catchCooldown=2.2;this._setAnimation('scream');this.audio.alert();this.notify('SHE IS REACHING FOR YOU. MOVE NOW.');
      }
    } else if(this.state==='attack'){
      this._setAnimation('attack');const distance=this.model.position.distanceTo(game.player.position);
      if(game.playerHidden||distance>2.8){this.state='search';this.searchUntil=performance.now()/1000+3.5;this.target=this.lastHeard||this.model.position.clone();}
      else{this.target=game.player.position.clone();this._moveTo(this.target,baseSpeed*1.25,dt);this.attackRemaining-=dt;if(this.attackRemaining<=0){if(this.model.position.distanceTo(game.player.position)<1.85&&!game.playerHidden){game.onCaught(this.model.position.clone());return;}this.state='chase';this.catchCooldown=1.15;}}
    }
  }
  setVisible(visible){if(this.model)this.model.visible=visible;this.enabled=visible;}
}