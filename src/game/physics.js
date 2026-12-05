/**
 * Lightweight deterministic movement helpers for HUSH.
 * The mansion uses a mostly level floor, so movement is simulated in X/Z
 * with swept sub-steps, circular capsule footprints and axis wall sliding.
 */
const EPSILON=1e-5;
export function moveAndSlide(position,velocity,dt,canOccupy,options={}){
 const radius=options.radius??.34,height=options.height??1.72;
 const maxSubstep=Math.max(.035,Math.min(.16,options.maxSubstep??.11));
 const startX=position.x,startZ=position.z;
 const dx=velocity.x*dt,dz=velocity.z*dt,distance=Math.hypot(dx,dz);
 const steps=Math.max(1,Math.ceil(distance/maxSubstep)),stepX=dx/steps,stepZ=dz/steps;
 let blockedX=false,blockedZ=false;
 for(let i=0;i<steps;i++){
  if(Math.abs(stepX)>EPSILON){const nextX=position.x+stepX;if(canOccupy(nextX,position.z,radius,height))position.x=nextX;else{velocity.x=0;blockedX=true;}}
  if(Math.abs(stepZ)>EPSILON){const nextZ=position.z+stepZ;if(canOccupy(position.x,nextZ,radius,height))position.z=nextZ;else{velocity.z=0;blockedZ=true;}}
 }
 return{distance:Math.hypot(position.x-startX,position.z-startZ),blockedX,blockedZ,steps};
}
export class PlayerMotion{
 constructor(options={}){this.acceleration=options.acceleration??15.5;this.braking=options.braking??19;this.friction=options.friction??11.5;this.radius=options.radius??.32;this.velocity={x:0,z:0};}
 reset(){this.velocity.x=0;this.velocity.z=0;}
 update(dt,direction,maxSpeed,position,canOccupy,height=1.7){
  const safeDt=Math.max(0,Math.min(dt,1/20)),startX=position.x,startZ=position.z;
  let dx=Number(direction?.x)||0,dz=Number(direction?.z)||0;
  const inputLength=Math.hypot(dx,dz),hasInput=inputLength>.001;
  if(hasInput){
   dx/=inputLength;dz/=inputLength;
   const targetX=dx*Math.max(0,maxSpeed),targetZ=dz*Math.max(0,maxSpeed);
   const deltaX=targetX-this.velocity.x,deltaZ=targetZ-this.velocity.z,deltaLength=Math.hypot(deltaX,deltaZ);
   const speed=Math.hypot(this.velocity.x,this.velocity.z),rate=deltaLength>speed+.05?this.acceleration:this.braking,change=rate*safeDt;
   if(deltaLength<=change||deltaLength<.0001){this.velocity.x=targetX;this.velocity.z=targetZ;}
   else{this.velocity.x+=deltaX/deltaLength*change;this.velocity.z+=deltaZ/deltaLength*change;}
  }else{
   const damping=Math.exp(-this.friction*safeDt);this.velocity.x*=damping;this.velocity.z*=damping;
   if(Math.hypot(this.velocity.x,this.velocity.z)<.025)this.reset();
  }
  const hit=moveAndSlide(position,this.velocity,safeDt,canOccupy,{radius:this.radius,height,maxSubstep:.105});
  const movedDistance=Math.hypot(position.x-startX,position.z-startZ);
  return{distance:movedDistance,moving:movedDistance>.001,speed:Math.hypot(this.velocity.x,this.velocity.z),blockedX:hit.blockedX,blockedZ:hit.blockedZ};
 }
}
export function dampVelocity(velocity,dt,rate=7){
 const damping=Math.exp(-Math.max(0,dt)*rate);velocity.x*=damping;velocity.z*=damping;
 if(Math.hypot(velocity.x,velocity.z)<.02){velocity.x=0;velocity.z=0;}return velocity;
}
export function approachVelocity(velocity,targetX,targetZ,acceleration,dt){
 const dx=targetX-velocity.x,dz=targetZ-velocity.z,length=Math.hypot(dx,dz),amount=Math.max(0,acceleration)*Math.max(0,dt);
 if(length<=amount||length<.0001){velocity.x=targetX;velocity.z=targetZ;}
 else{velocity.x+=dx/length*amount;velocity.z+=dz/length*amount;}return velocity;
}
