import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS, makeUprightAndSized } from '../systems/assets.js';

const MATERIALS = {
  wall: new THREE.MeshStandardMaterial({color:0x403a35, roughness:0.96, metalness:0.02}),
  darkWall: new THREE.MeshStandardMaterial({color:0x211c1a, roughness:1}),
  floor: new THREE.MeshStandardMaterial({color:0x302925, roughness:0.94}),
  wood: new THREE.MeshStandardMaterial({color:0x35231d, roughness:0.84}),
  metal: new THREE.MeshStandardMaterial({color:0x292b2a, metalness:0.72, roughness:0.48}),
  rust: new THREE.MeshStandardMaterial({color:0x572c23, metalness:0.58, roughness:0.78}),
  cloth: new THREE.MeshStandardMaterial({color:0x321619, roughness:1, side:THREE.DoubleSide}),
  brass: new THREE.MeshStandardMaterial({color:0x8d6b37, metalness:0.72, roughness:0.34}),
  bone: new THREE.MeshStandardMaterial({color:0xb5a58d, roughness:0.82}),
  glass: new THREE.MeshStandardMaterial({color:0x34434a, metalness:0.2, roughness:0.22, transparent:true, opacity:0.5})
};

function createNoiseTexture(base, dark, seed=1) {
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=256;
  const ctx=canvas.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,256,256);
  let s=seed; const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  for(let i=0;i<8500;i++){const a=rand()*.13;ctx.fillStyle=`rgba(${dark},${a})`;ctx.fillRect(rand()*256,rand()*256,1+rand()*7,1+rand()*7);}
  for(let i=0;i<22;i++){const x=rand()*256,y=rand()*256,r=10+rand()*40;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(7,10,8,.27)');g.addColorStop(1,'rgba(7,10,8,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  const tex=new THREE.CanvasTexture(canvas); tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=2; return tex;
}

export class MansionWorld {
  constructor(scene) {
    this.scene=scene; this.colliders=[]; this.interactables=[]; this.rooms=[]; this.hideSpots=[]; this.granny=null; this.grandpa=null; this.grannyWeapon=null; this.traps=[]; this.lights=[]; this.loadedModels=[]; this.furnitureLoading=null; this.furnitureReady=false; this.doorPanels=new Set(); this.navWalkabilityCache=new Map(); this.colliderBoundsCache=new WeakMap();
    this.wallMat=MATERIALS.wall.clone(); this.wallMat.map=createNoiseTexture('#403a35','15,12,10',81); this.wallMat.map.repeat.set(2,2);
    this.floorMat=MATERIALS.floor.clone(); this.floorMat.map=createNoiseTexture('#302925','4,3,2',24); this.floorMat.map.repeat.set(5,5);
    this.woodMat=MATERIALS.wood.clone(); this.woodMat.map=createNoiseTexture('#35231d','4,2,1',37); this.woodMat.map.repeat.set(2,3);
    this._buildArchitecture(); this._buildDecor(); this._buildArchitecturalDetails(); this._buildInteractables(); this._buildTraps(); this._buildAtmosphere();
  }
  box(name,x,y,z,sx,sy,sz,material,collide=true) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material); mesh.name=name; mesh.position.set(x,y,z); mesh.castShadow=false; mesh.receiveShadow=false; this.scene.add(mesh);
    if(collide) this.colliders.push(mesh); return mesh;
  }
  floor(x,z,w,d,material=this.floorMat) {const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);m.rotation.x=-Math.PI/2;m.position.set(x,0,z);m.receiveShadow=false;this.scene.add(m);return m;}
  wallX(x,z,w,h=4,mat=this.wallMat){return this.box('wall',x,h/2,z,w,h,.55,mat,true);}
  wallZ(x,z,d,h=4,mat=this.wallMat){return this.box('wall',x,h/2,z,.55,h,d,mat,true);}
  wallWithDoor(axis,coord,center,span,length,h=4){
    const left=(length-span)/2;
    const half=left/2;
    if(axis==='z'){
      // A north/south wall sits at a fixed Z and splits along X around its doorway.
      if(left>0.1){
        this.box('wall',center-(span/2+half),h/2,coord,left,h,.55,this.wallMat,true);
        this.box('wall',center+(span/2+half),h/2,coord,left,h,.55,this.wallMat,true);
      }
      this.box('lintel',center,h-.35,coord,span,.7,.58,this.wallMat,true);
    } else {
      // An east/west wall sits at a fixed X and splits along Z around its doorway.
      if(left>0.1){
        this.box('wall',coord,h/2,center-(span/2+half),.55,h,left,this.wallMat,true);
        this.box('wall',coord,h/2,center+(span/2+half),.55,h,left,this.wallMat,true);
      }
      this.box('lintel',coord,h-.35,center,.58,.7,span,this.wallMat,true);
    }
  }
  room(label,x,z,w,d,openings={}){
    this.floor(x,z,w,d); this.rooms.push({label,x,z,w,d});
    for(const [side,sign] of [['north',-1],['south',1]]){
      const open=openings[side]; const wallZ=z+sign*d/2;
      if(open) this.wallWithDoor('z',wallZ,x+open.offset,w*0+open.width,w);
      else this.box(`${label} wall`,x,2,z+sign*d/2,w,4,.6,this.wallMat,true);
    }
    for(const [side,sign] of [['west',-1],['east',1]]){
      const open=openings[side]; const wallX=x+sign*w/2;
      if(open) this.wallWithDoor('x',wallX,z+open.offset,open.width,d);
      else this.box(`${label} wall`,x+sign*w/2,2,z,.6,4,d,this.wallMat,true);
    }
    this.box(`${label} ceiling`,x,4.12,z,w,.3,d,this.darkCeiling||MATERIALS.darkWall,false);
  }
  corridorX(x1,x2,z,width=4){const mid=(x1+x2)/2,len=Math.abs(x2-x1);this.floor(mid,z,len,width);this.wallX(mid,z-width/2,len,3.7,this.darkWall());this.wallX(mid,z+width/2,len,3.7,this.darkWall());}
  corridorZ(x,z1,z2,width=4){const mid=(z1+z2)/2,len=Math.abs(z2-z1);this.floor(x,mid,width,len);this.wallZ(x-width/2,mid,len,3.7,this.darkWall());this.wallZ(x+width/2,mid,len,3.7,this.darkWall());}
  darkWall(){const m=MATERIALS.darkWall.clone();m.map=this.wallMat.map;return m;}
  _buildArchitecture(){
    // Five connected zones of one continuous mansion.
    this.room('Main Mansion',0,0,22,20,{north:{width:4,offset:0},east:{width:4,offset:0},south:{width:4,offset:0}});
    this.room('Forgotten Library',0,-29,18,18,{south:{width:4,offset:0}});
    this.room('Sound Laboratory',28,0,18,18,{west:{width:4,offset:0},east:{width:3,offset:2}});
    this.room('Grand Auditorium',0,28,24,20,{north:{width:4,offset:0},east:{width:4,offset:0}});
    this.room('Underground Tunnels',28,28,24,18,{west:{width:4,offset:0}});
    this.corridorZ(0,-10,-20,4); this.corridorX(11,19,0,4); this.corridorZ(0,10,18,4); this.corridorX(12,16,28,4);
    this.floor(28,17,4,18); this.box('tunnel stair wall',26,1.7,17,.4,3.4,18,this.darkWall(),true); this.box('tunnel stair wall',30,1.7,17,.4,3.4,18,this.darkWall(),true);
    this.box('foundation',12,-.45,0,100,.8,90,new THREE.MeshStandardMaterial({color:0x090909}),false);
  }
  pointLight(x,y,z,color,intensity,distance=12){const light=new THREE.PointLight(color,intensity,distance,2);light.position.set(x,y,z);light.castShadow=false;this.scene.add(light);this.lights.push(light);return light;}
  column(x,z){this.box('stone column',x,2,z,.75,4,.75,this.darkWall(),true);const cap=this.box('column cap',x,3.85,z,1,.25,1,MATERIALS.wall,true);cap.castShadow=true;}
  table(x,z,sx=2,sz=1.1){this.box('tabletop',x,1.05,z,sx,.16,sz,this.woodMat,true);for(const dx of [-sx*.42,sx*.42])for(const dz of [-sz*.36,sz*.36])this.box('table leg',x+dx,.52,z+dz,.14,1,.14,MATERIALS.wood,true);}
  shelf(x,z,width=2.4){this.box('bookcase',x,1.7,z,width,3.4,.55,this.woodMat,true);for(let y=.7;y<3.1;y+=.85){this.box('shelf board',x,y,z-.03,width+.08,.09,.65,MATERIALS.wood,true);for(let i=0;i<8;i++){const h=.38+Math.random()*.34;const b=this.box('old book',x-width*.42+i*width*.12,y+.07+h/2,z-.07,.15,h,.28,new THREE.MeshStandardMaterial({color:[0x34201d,0x4c3429,0x252b29,0x493f32][i%4],roughness:1}),false);b.rotation.z=(Math.random()-.5)*.08;}}}
  chair(x,z,rotation=0){const g=new THREE.Group();const seat=new THREE.Mesh(new THREE.BoxGeometry(.8,.15,.8),this.woodMat);seat.position.y=.65;g.add(seat);const back=new THREE.Mesh(new THREE.BoxGeometry(.8,1,.13),this.woodMat);back.position.set(0,1.15,-.34);g.add(back);for(const dx of [-.3,.3])for(const dz of [-.3,.3]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,.65,.12),MATERIALS.wood);leg.position.set(dx,.32,dz);g.add(leg);}g.position.set(x,0,z);g.rotation.y=rotation;g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});this.scene.add(g);for(const c of g.children)this.colliders.push(c);return g;}
  _buildDecor(){
    for(const x of [-8,8])for(const z of [-6,6])this.column(x,z);
    this.table(0,-1,3.2,1.2);this.chair(-2.7,-1,Math.PI/2);this.chair(2.7,-1,-Math.PI/2);
    this.box('stair base',-7,.5,-7,4,1,2,this.woodMat,true);this.box('stair upper',-7,1.35,-8,4,.5,1.2,this.woodMat,true);
    this.pointLight(0,3.1,0,0xffd2a3,.65,13);this.pointLight(-7,2.6,-5,0xff7d4b,.35,8);this.pointLight(8,2.6,7,0xb7c1bd,.18,10);
    for(const z of [-35,-29,-23]){this.shelf(-6,z,3.4);this.shelf(6,z,3.4);}
    this.table(0,-31,3,1.2);this.box('reading lamp',0,1.45,-31,.12,.65,.12,MATERIALS.brass,false);this.pointLight(0,2,-31,0xffc27b,.3,6);
    for(const x of [23,28,33]){this.box('acoustic panel',x,2,-7,2.5,3,.22,MATERIALS.darkWall,true);this.box('console',x,1,5,2.1,1.7,1.2,MATERIALS.metal,true);for(let i=0;i<4;i++){this.box('console lamp',x-.65+i*.43,1.93,4.38,.15,.08,.08,new THREE.MeshStandardMaterial({color:i===1?0xb51f27:0x53665c,emissive:i===1?0x7b0000:0x17251c,emissiveIntensity:.7}),false);}}
    this.box('frequency machine',34,1.3,-2,2.6,2.6,1.2,MATERIALS.rust,true);this.pointLight(28,2.7,0,0x6a9aa1,.28,8);
    this.box('stage',0,.55,34,15,1.1,4,this.woodMat,true);this.box('stage curtain',0,2.6,36.25,15,4,.2,MATERIALS.cloth,true);
    for(let row=0;row<3;row++)for(let col=0;col<7;col++)this.chair(-8+col*2.65,22+row*2.2,0);
    this.pointLight(-7,3,32,0x8f1717,.28,10);this.pointLight(7,3,32,0x8f1717,.28,10);
    for(let x=19;x<=37;x+=6){this.box('rusted pipe',x,3,28, .18,.18,17,MATERIALS.rust,true);this.box('rusted pipe',x,2.68,28,.12,.12,17,MATERIALS.metal,true);}
    for(let z=22;z<=34;z+=6)this.column(20,z);
    this.box('pump housing',34,1.3,33,3,2.6,2.3,MATERIALS.rust,true);this.pointLight(27,2.8,28,0x9cb6b0,.16,10);
    for(let i=0;i<38;i++){const x=(Math.random()-.5)*44,z=(Math.random()-.5)*70;const rubble=new THREE.Mesh(new THREE.DodecahedronGeometry(.08+Math.random()*.15,0),new THREE.MeshStandardMaterial({color:0x25211e,roughness:1}));rubble.position.set(x,.08,z);rubble.rotation.set(Math.random(),Math.random(),Math.random());this.scene.add(rubble);}
  }
  _buildArchitecturalDetails(){
    const trim=new THREE.MeshStandardMaterial({color:0x171311,roughness:.86,metalness:.14});
    const wornGold=new THREE.MeshStandardMaterial({color:0x59432d,roughness:.5,metalness:.62});
    const glassRed=new THREE.MeshStandardMaterial({color:0x3d090d,roughness:.2,metalness:.12,emissive:0x260306,emissiveIntensity:.45});
    const glassCold=new THREE.MeshStandardMaterial({color:0x26363b,roughness:.2,metalness:.12,emissive:0x0c171b,emissiveIntensity:.35});
    const beam=(x,z,length,alongX=true)=>{
      this.box('ceiling timber beam',x,3.82,z,alongX?length:.24,.22,alongX?.24:length,this.woodMat,false);
      this.box('beam worn edge',x,3.68,z,alongX?length:.08,.055,alongX?.08:length,wornGold,false);
    };
    for(const z of [-7,-2,3,7])beam(0,z,20,true);
    for(const x of [-7,-2,3,7])beam(x,0,18,false);
    for(const z of [-36,-30,-24])beam(0,z,16,true);
    for(const z of [22,28,34])beam(0,z,22,true);
    for(const x of [22,28,34])beam(x,28,16,false);
    const rug=(x,z,w,d,color)=>{
      const baseMat=new THREE.MeshStandardMaterial({color,roughness:1});
      const base=new THREE.Mesh(new THREE.PlaneGeometry(w,d),baseMat);base.rotation.x=-Math.PI/2;base.position.set(x,.018,z);this.scene.add(base);
      const border=new THREE.Mesh(new THREE.PlaneGeometry(w-.22,d-.22),new THREE.MeshStandardMaterial({color:0x211616,roughness:1}));border.rotation.x=-Math.PI/2;border.position.set(x,.024,z);this.scene.add(border);
      const inner=new THREE.Mesh(new THREE.PlaneGeometry(w-.42,d-.42),new THREE.MeshStandardMaterial({color:0x4a2020,roughness:1}));inner.rotation.x=-Math.PI/2;inner.position.set(x,.03,z);this.scene.add(inner);
      for(const obj of [base,border,inner])obj.receiveShadow=true;
    };
    rug(0,4,7,3,0x2a1817);rug(0,-29,5,9,0x25201b);rug(0,27,8,3,0x2d1719);rug(28,27,5,9,0x20201d);
    const sconce=(x,z,side='x',colour=0xffa66b)=>{
      const group=new THREE.Group();
      const mount=new THREE.Mesh(new THREE.BoxGeometry(.2,.38,.15),trim);mount.position.y=1.95;group.add(mount);
      const arm=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.38,7),wornGold);arm.position.set(side==='x'?.12:0,2.02,side==='z'?.12:0);arm.rotation.z=side==='x'?Math.PI/2:0;group.add(arm);
      const cup=new THREE.Mesh(new THREE.CylinderGeometry(.14,.08,.16,9),wornGold);cup.position.set(side==='x'?.3:0,2.22,side==='z'?.3:0);group.add(cup);
      const flame=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshBasicMaterial({color:colour}));flame.position.copy(cup.position).add(new THREE.Vector3(0,.14,0));group.add(flame);
      group.position.set(x,0,z);this.scene.add(group);this.pointLight(x+(side==='x'?.35:0),2.35,z+(side==='z'?.35:0),colour,.28,7);
    };
    for(const z of [-7,7]){sconce(-10.35,z,'x');sconce(10.35,z,'x',0xffb27a);}
    for(const x of [-7,7]){sconce(x,-38,'z',0xffb27a);sconce(x,38,'z',0xffb27a);}
    sconce(20,0,'x',0x8ca6a8);sconce(36,0,'x',0x8ca6a8);sconce(-11,28,'x',0x9b4243);
    const windowX=(x,z,mat)=>{
      this.box('stained-glass window',x,2.55,z,.06,2.1,1.25,mat,false);
      for(const y of [1.48,3.62])this.box('window frame',x,y,z,.16,.13,1.42,wornGold,false);
      for(const dz of [-.68,.68])this.box('window frame',x,2.55,z+dz,.16,2.25,.13,wornGold,false);
      this.box('window mullion',x,2.55,z,.13,2.1,.08,trim,false);
      this.box('window crossbar',x,2.55,z,.13,.08,1.28,trim,false);
    };
    windowX(-10.58,-2,glassCold);windowX(10.58,4,glassRed);
    const hanging=(x,z)=>{
      this.box('hanging chain',x,3.42,z,.025,.8,.025,wornGold,false);
      const shade=new THREE.Mesh(new THREE.ConeGeometry(.42,.38,10),trim);shade.position.set(x,2.98,z);this.scene.add(shade);
      this.pointLight(x,2.78,z,0xffbf82,.36,9);
    };
    hanging(0,0);hanging(0,-29);hanging(0,28);
    for(const [x,z,w,d] of [[-10.65,0,.13,18],[10.65,0,.13,18],[-8,9.62,5,.12],[8,9.62,5,.12],[-8,-38.62,3,.12],[8,-38.62,3,.12]]){
      this.box('wall pilaster',x,2,z,w,3.8,d,trim,false);
    }
  }
  _buildAtmosphere(){
    const count=420,positions=new Float32Array(count*3);for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*90;positions[i*3+1]=.2+Math.random()*3.6;positions[i*3+2]=(Math.random()-.5)*75;}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));const mat=new THREE.PointsMaterial({color:0xb3a79b,size:.025,transparent:true,opacity:.23,depthWrite:false});this.dust=new THREE.Points(geo,mat);this.scene.add(this.dust);
    this.flashers=[{light:this.pointLight(-8,2.7,-6,0xffba82,.62,13),phase:1.1},{light:this.pointLight(29,2.7,2,0x9bc0c9,.55,12),phase:2.8},{light:this.pointLight(1,3,34,0xff5550,.46,12),phase:4.5}];
  }
  _buildInteractables(){
    this._addDoor('library-door','Library Door',0,-10.15,'z', 'library_key');
    this._addDoor('lab-door','Laboratory Door',11.15,0,'x','brass_key');
    this._addDoor('auditorium-door','Auditorium Door',0,10.15,'z','stage_key');
    this._addDoor('tunnel-door','Tunnel Hatch',16,28,'x',null);
    const itemData=[
      ['library_key','Rusted Library Key','A key with a tiny listening ear engraved on it.',-7,0,5],
      ['gate_key','Iron Gate Key','A heavy key for the main mansion gate.',5,0,6],
      ['brass_key','Brass Service Key','Opens the sound laboratory.',-3,0,-4],
      ['fuse','Ceramic Fuse','A cracked fuse for the freight elevator power box.',31,0,6],
      ['elevator_crank','Elevator Crank','A removable hand crank for the freight lift.',35,0,-4],
      ['flare','Rescue Flare','A single flare cartridge. Keep it dry.',-8,0,31],
      ['lighter','Old Lighter','A weak flame. Enough to light a rescue flare.',7,0,31],
      ['stage_key','Backstage Key','Opens the auditorium service door.',6,0,5],
      ['cipher','Library Cipher','A paper strip covered in symbols and numbers.',0,0,-34],
      ['valve_wheel','Iron Valve Wheel','The tunnels use an old manual drain valve.',35,0,33],
      ['copper_wire','Copper Wire','A length of insulated wire. Could repair a device.',-2,0,-28],
      ['bell_token','Brass Bell Token','A token from the hidden bell chamber.',8,0,27]
    ];
    for(const data of itemData)this._addItem(...data);
    this._addPuzzle('frequency-lock','THE FREQUENCY LOCK','sound',29,0,-5,'Restore the laboratory frequency machine.');
    this._addPuzzle('library-cipher','THE LISTENER\'S INDEX','cipher',-1,0,-27,'Decode the numbers hidden in the library books.');
    this._addPuzzle('drain-pump','THE FLOOD GATE','pump',34,0,31,'Drain the lower tunnel using the iron wheel.');
    this._addDevice('sonic-overload','Sonic Overload',31,0,2,90,'fuse');
    this._addDevice('resonance-device','Resonance Trap',-6,0,-30,120,'bell_token');
    this._addDevice('silent-frequency','Silent Frequency',8,0,30,180,'copper_wire');
    this._addRoute('main-gate','MAIN GATE ESCAPE',0,0,8,()=>false);
    this._addRoute('freight-elevator','FREIGHT ELEVATOR ESCAPE',36,0,2,()=>false);
    this._addRoute('rooftop','ROOFTOP RESCUE',-9,0,35,()=>false);
    this._addRoute('secret-passage','SECRET PASSAGE ESCAPE',-7,0,-34,()=>false);
    this._addRoute('flooded-tunnel','FLOODED TUNNEL ESCAPE',36,0,34,()=>false);
    this.worldFlags={librarySolved:false,tunnelDrained:false,frequencySolved:false,powerRestored:false};
    this._addHide('wardrobe-main',-9,0,1,'Wardrobe');this._addHide('reading-desk',-4,0,-33,'Library Desk');this._addHide('curtain-auditorium',10,0,33,'Stage Curtain');
    this._addDecoy('bottle-distraction','Loose Glass Bottle',-6,-2,22,'bottle');this._addDecoy('hanging-chime','Hanging Bell Chain',7,5,25,'bell');this._addDecoy('old-radio','Old Table Radio',0,-31,30,'radio');this._addDecoy('loose-pipe','Loose Metal Pipe',34,27,28,'pipe');
    this.grannyWeapon=this._addProp('Granny Weapon',4,1,1,'weapon');
  }
  _addDecoy(id,name,x,z,radius,style){
    const group=new THREE.Group(),dark=new THREE.MeshStandardMaterial({color:0x171817,metalness:.45,roughness:.55}),accent=new THREE.MeshStandardMaterial({color:0x806a54,metalness:.6,roughness:.4});
    if(style==='bottle'){const body=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.48,10),new THREE.MeshStandardMaterial({color:0x35403b,transparent:true,opacity:.78,roughness:.2}));body.position.y=.25;group.add(body);const neck=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,.16,8),accent);neck.position.y=.56;group.add(neck);}
    else if(style==='bell'){const bell=new THREE.Mesh(new THREE.ConeGeometry(.22,.32,10),accent);bell.position.y=.45;group.add(bell);const chain=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.62,5),dark);chain.position.y=.9;group.add(chain);}
    else if(style==='radio'){const box=new THREE.Mesh(new THREE.BoxGeometry(.7,.32,.3),dark);box.position.y=.2;group.add(box);for(let i=0;i<6;i++){const grille=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.16,6),accent);grille.rotation.z=Math.PI/2;grille.position.set(-.22+i*.08,.2,.16);group.add(grille);}}
    else {const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1.05,8),accent);pipe.rotation.z=Math.PI/2;pipe.position.y=.13;group.add(pipe);}
    group.position.set(x,0,z);group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});this.scene.add(group);
    const obj={id,name,kind:'decoy',position:group.position,mesh:group,radius,style,cooldownUntil:0,uses:0};this.interactables.push(obj);return obj;
  }
  _addProp(name,x,y,z,kind){const mesh=new THREE.Group();const handle=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,.8,8),MATERIALS.wood);handle.rotation.z=Math.PI/2;handle.position.y=.5;const blade=new THREE.Mesh(new THREE.BoxGeometry(.85,.22,.1),MATERIALS.rust);blade.position.set(.37,.85,0);blade.rotation.z=-.45;mesh.add(handle,blade);mesh.position.set(x,y,z);mesh.visible=false;this.scene.add(mesh);const obj={id:'granny_weapon',name,kind,position:mesh.position,mesh,active:false};this.interactables.push(obj);return obj;}
  _addDoor(id,name,x,z,axis,key){const panel=this.box(name,x,1.55,z,axis==='z' ? 3.5 : .5,3.1,axis==='z' ? .45 : 3.5,MATERIALS.wood,true);panel.material=panel.material.clone();panel.material.color.set(0x241a16);const frameMat=MATERIALS.brass;
    if(axis==='z'){
      this.box(`${name} left frame`,x-1.91,1.58,z,.16,3.25,.2,frameMat,false);
      this.box(`${name} right frame`,x+1.91,1.58,z,.16,3.25,.2,frameMat,false);
      this.box(`${name} header`,x,3.22,z,3.98,.18,.22,frameMat,false);
    }else{
      this.box(`${name} left frame`,x,1.58,z-1.91,.2,3.25,.16,frameMat,false);
      this.box(`${name} right frame`,x,1.58,z+1.91,.2,3.25,.16,frameMat,false);
      this.box(`${name} header`,x,3.22,z,.22,.18,3.98,frameMat,false);
    }
    const obj={id,name,kind:'door',key,mesh:panel,open:false,position:panel.position,openDoor:()=>{
      if(obj.open)return;obj.open=true;
      const i=this.colliders.indexOf(panel);if(i>=0)this.colliders.splice(i,1);
      panel.rotation.y=axis==='z'?Math.PI*.48:Math.PI*.48;
      panel.material.color.set(0x17100e);
    }};
    this.doorPanels.add(panel);this.interactables.push(obj);return obj;}
  _addItem(id,name,description,x,y,z){const g=new THREE.Group();const core=new THREE.Mesh(new THREE.BoxGeometry(.28,.12,.2),new THREE.MeshStandardMaterial({color:id.includes('key')?0x98733c:0x848477,metalness:.65,roughness:.38,emissive:0x26140c}));const glow=new THREE.PointLight(0xc58f5c,.14,2.2);g.add(core,glow);g.position.set(x,y+.45,z);g.userData.baseY=g.position.y;this.scene.add(g);const obj={id,name,description,kind:'item',position:g.position,mesh:g,active:true};this.interactables.push(obj);return obj;}
  _addPuzzle(id,name,type,x,y,z,description){const mesh=this.box(`${name} panel`,x,1.25,z,1.25,1.6,.5,MATERIALS.metal,true);const obj={id,name,kind:'puzzle',puzzleType:type,description,position:mesh.position,mesh};this.interactables.push(obj);return obj;}
  _addDevice(id,name,x,y,z,duration,requiredItem){const mesh=this.box(`${name} device`,x,1.15,z,1.1,1.4,.65,MATERIALS.metal,true);const lamp=this.box(`${name} signal`,x,1.95,z-.35,.16,.12,.08,new THREE.MeshStandardMaterial({color:0x8f1b20,emissive:0x6e0000,emissiveIntensity:1.3}),false);const obj={id,name,kind:'device',duration,requiredItem,position:mesh.position,mesh,lamp};this.interactables.push(obj);return obj;}
  _addRoute(id,name,x,y,z,check){const marker=new THREE.Mesh(new THREE.TorusGeometry(.48,.045,8,32),new THREE.MeshStandardMaterial({color:0x8c2526,emissive:0x350607,roughness:.5}));marker.rotation.x=Math.PI/2;marker.position.set(x,.12,z);this.scene.add(marker);const obj={id,name,kind:'route',position:marker.position,mesh:marker,canEscape:check};this.interactables.push(obj);return obj;}
  _addHide(id,x,y,z,name){
    const mesh=new THREE.Group(),w=.95,h=2.05,d=.72,board=.09;
    const parts=[
      [0,h-.04,0,w,board,d],[-w/2+board/2,h/2,0,board,h,d],[w/2-board/2,h/2,0,board,h,d],
      [0,h/2,-d/2+board/2,w,h,board],[0,.05,0,w,board,d]
    ];
    for(const [px,py,pz,sx,sy,sz] of parts){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),MATERIALS.wood);m.position.set(px,py,pz);m.castShadow=true;m.receiveShadow=true;mesh.add(m);}
    const door=new THREE.Mesh(new THREE.BoxGeometry(w-board*2,h-.12,.07),MATERIALS.darkWall);door.position.set(0,h/2,d/2-board/2);door.rotation.y=-.42;mesh.add(door);
    mesh.position.set(x,y,z);this.scene.add(mesh);const obj={id,name,kind:'hide',position:mesh.position,mesh};this.interactables.push(obj);this.hideSpots.push(obj);return obj;
  }
  _buildTraps(){
    const definitions=[
      {id:'resonance-snare',name:'Resonance Snare',x:5,z:-6,model:'bear',damage:18},
      {id:'whisper-bell',name:'Whisper Bell Trap',x:-5,z:-18,model:'none',damage:12},
      {id:'gripping-floor',name:'Gripping Floor Trap',x:29,z:7,model:'spike',damage:28},
      {id:'glass-chime',name:'Glass Chime Trap',x:8,z:25,model:'none',damage:15},
      {id:'attic-wire',name:'Attic Wire Snare',x:-8,z:25,model:'none',damage:20},
      {id:'basement-rattle',name:'Basement Rattle Trap',x:36,z:23,model:'none',damage:17}
    ];
    for(const d of definitions){const mesh=new THREE.Group();const plate=new THREE.Mesh(new THREE.BoxGeometry(1,.12,.9),MATERIALS.rust);plate.position.y=.08;mesh.add(plate);for(let i=0;i<5;i++){const spike=new THREE.Mesh(new THREE.ConeGeometry(.09,.42,5),MATERIALS.metal);spike.position.set(-.4+i*.2,.29,0);mesh.add(spike);}mesh.position.set(d.x,0,d.z);this.scene.add(mesh);const trap={...d,kind:'trap',position:mesh.position,mesh,armed:true,active:true,disarmed:false,modelLoaded:false,progress:0};this.traps.push(trap);this.interactables.push(trap);}
  }
  async loadFurniturePack(onProgress=()=>{}) {
    if (this.furnitureReady) return true;
    if (this.furnitureLoading) return this.furnitureLoading;
    this.furnitureLoading = (async () => {
      try {
        // The archive is only 1.85 MB. Extract its six small, pre-exported GLBs
        // in memory instead of asking the player to upload or unpack anything.
        onProgress(0.08);
        const response = await fetch(ASSETS.furniturePack, {mode:'cors', credentials:'omit', cache:'force-cache'});
        if (!response.ok) throw new Error(`Furniture archive HTTP ${response.status}`);
        const archive = new Uint8Array(await response.arrayBuffer());
        onProgress(0.42);
        const {unzipSync} = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
        const entries = unzipSync(archive);
        const loader = new GLTFLoader();
        const props = [
          ['chair','PSX-Derelict-Furniture-Standard/glb/chair.glb',.92,-5.1,0,5.2,0],
          ['chair','PSX-Derelict-Furniture-Standard/glb/chair.glb',.92,5.1,0,5.2,Math.PI],
          ['couch','PSX-Derelict-Furniture-Standard/glb/couch.glb',2.35,7.1,0,-5.7,Math.PI],
          ['fridge','PSX-Derelict-Furniture-Standard/glb/fridge.glb',1.22,34,0,-5.8,Math.PI/2],
          ['mattress','PSX-Derelict-Furniture-Standard/glb/mattress.glb',1.9,33.5,0,33.3,0],
          ['shelf','PSX-Derelict-Furniture-Standard/glb/shelf.glb',1.65,-7.3,0,-34.6,0],
          ['vase','PSX-Derelict-Furniture-Standard/glb/vase.glb',.48,5.2,0,-31.7,0]
        ];
        let loaded = 0;
        for (const [kind,path,target,x,y,z,rotation] of props) {
          const bytes = entries[path];
          if (!bytes) continue;
          const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          const gltf = await new Promise((resolve,reject)=>loader.parse(buffer,'',resolve,reject));
          const model = gltf.scene;
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          const footprint = Math.max(size.x,size.z,.001);
          model.scale.multiplyScalar(target/footprint);
          model.rotation.y = rotation;
          model.updateMatrixWorld(true);
          const floorBounds = new THREE.Box3().setFromObject(model);
          model.position.set(x,y-floorBounds.min.y,z);
          model.traverse(object=>{
            if (!object.isMesh) return;
            object.castShadow=false;
            object.receiveShadow=false;
            object.frustumCulled=true;
            this.colliders.push(object);
          });
          this.scene.add(model);
          this.loadedModels.push(model);
          loaded++;
          onProgress(.42 + .58*(loaded/props.length));
        }
        if (!loaded) throw new Error('No furniture GLB files were found in the archive');
        this.furnitureReady=true;
        onProgress(1);
        return true;
      } catch (error) {
        console.warn('Optional furniture archive unavailable; keeping lightweight mansion furniture.',error);
        return false;
      } finally {
        this.furnitureLoading=null;
      }
    })();
    return await this.furnitureLoading;
  }
  async loadTrapModel(trap){
    if(!trap||trap.modelLoaded||trap.modelLoading||(trap.modelFailures||0)>=2||Date.now()<(trap.modelRetryAt||0))return;
    // The 4.57 MB spike GLB is intentionally not downloaded on low-memory devices.
    // Keep its lightweight procedural mesh; only the sub-1 MB bear trap is streamed.
    const url=trap.model==='bear'?ASSETS.bearTrap:null;if(!url)return;
    trap.modelLoading=true;const loader=new GLTFLoader();
    try{const gltf=await loader.loadAsync(url),model=gltf.scene;model.scale.setScalar(trap.model==='spike' ? 0.5 : 0.55);model.position.set(0,.03,0);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});for(const child of trap.mesh.children)if(child.geometry)child.geometry.dispose();trap.mesh.clear();trap.mesh.add(model);trap.modelLoaded=true;trap.modelFailures=0;}
    catch(error){trap.modelFailures=(trap.modelFailures||0)+1;trap.modelRetryAt=Date.now()+12000;console.warn(`Optional trap model failed (${trap.modelFailures}/2): ${trap.id}`,error);}
    finally{trap.modelLoading=false;}
  }
  async loadGranny(onProgress){
    const loader=new FBXLoader();
    try{
      const model=await loader.loadAsync(ASSETS.granny,p=>{if(p.total)onProgress?.(p.loaded/p.total*.9);});
      makeUprightAndSized(model,1.8,THREE);model.userData.kind='granny';model.position.set(3,0,31);
      model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;if(o.material&&!Array.isArray(o.material)){o.material.side=THREE.DoubleSide;o.material.roughness=Math.max(.58,o.material.roughness??.8);}}});
      this.scene.add(model);this.granny=model;this.grannyAnimationPromises={};
      const mixer=new THREE.AnimationMixer(model),actions={};
      model.userData.animationMixer=mixer;model.userData.animationActions=actions;
      const embedded=model.animations?.find(clip=>clip?.tracks?.length);
      if(embedded){actions.idle=mixer.clipAction(embedded);actions.idle.enabled=true;}
      if(!actions.idle)await this.loadGrannyAnimation('idle');
      const idle=actions.idle;
      if(idle){idle.reset();idle.setLoop(THREE.LoopRepeat,Infinity);idle.play();model.userData.currentAnimation='idle';}
      onProgress?.(1);return model;
    }catch(error){console.warn('Granny FBX unavailable; using original procedural fallback.',error);this.granny=this._createGrannyFallback();return this.granny;}
  }
  async loadGrannyAnimation(name){
    const urls={idle:ASSETS.grannyIdle,scream:ASSETS.grannyScream,yell:ASSETS.grannyYell,knockout:ASSETS.grannyKnockout,attack:ASSETS.grannyAttack};
    const model=this.granny,actions=model?.userData?.animationActions,mixer=model?.userData?.animationMixer;
    if(!urls[name]||!actions||!mixer)return null;
    if(actions[name])return actions[name];
    this.grannyAnimationPromises ||= {};
    if(this.grannyAnimationPromises[name])return this.grannyAnimationPromises[name];
    const promise=(async()=>{
      try{
        const source=await new FBXLoader().loadAsync(urls[name]);
        const clip=source.animations?.find(item=>item?.tracks?.length);
        if(!clip)return null;
        const action=mixer.clipAction(clip);action.enabled=true;actions[name]=action;return action;
      }catch(error){console.warn('Optional Granny animation deferred/unavailable:',name,error);return null;}
    })();
    this.grannyAnimationPromises[name]=promise;
    return await promise;
  }
  _createGrannyFallback(){const g=new THREE.Group();const skin=new THREE.MeshStandardMaterial({color:0xb6aa9e,roughness:1});const dress=new THREE.MeshStandardMaterial({color:0x11100f,roughness:1});const hair=new THREE.MeshStandardMaterial({color:0xaaa59d,roughness:1});const body=new THREE.Mesh(new THREE.ConeGeometry(.48,1.45,8),dress);body.position.y=.77;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),skin);head.position.y=1.65;g.add(head);for(let i=0;i<7;i++){const strand=new THREE.Mesh(new THREE.CylinderGeometry(.025,.045,.9,5),hair);strand.position.set((i-3)*.065,1.27,.13);strand.rotation.z=(i-3)*.12;g.add(strand);}for(const x of [-.09,.09]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.04,8,6),new THREE.MeshBasicMaterial({color:0x050505}));eye.position.set(x,1.68,.24);g.add(eye);}g.position.set(3,0,31);this.scene.add(g);return g;}
  downgradeGrannyForEnding(){
    const old=this.granny;if(!old)return this._createGrannyFallback();
    const position=old.position.clone(),rotation=old.rotation.clone();
    old.userData.animationMixer?.stopAllAction();old.userData.animationMixer?.uncacheRoot(old);
    old.parent?.remove(old);
    old.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}}});
    const fallback=this._createGrannyFallback();fallback.position.copy(position);fallback.rotation.copy(rotation);this.granny=fallback;return fallback;
  }
  async loadRitualCage(){
    try{
      const loader=new GLTFLoader(),gltf=await loader.loadAsync(ASSETS.ritualCage),model=gltf.scene;
      const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
      const maxWidth=Math.max(size.x,size.z,.001);model.scale.setScalar(2.25/maxWidth);model.updateMatrixWorld(true);
      const scaled=new THREE.Box3().setFromObject(model);model.position.set(-scaled.getCenter(new THREE.Vector3()).x,-scaled.min.y,15.2-scaled.getCenter(new THREE.Vector3()).z);
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});this.scene.add(model);this.ritualCage=model;return model;
    }catch(error){console.warn('Ritual cage asset unavailable; using a simple iron cage fallback.',error);
      const cage=new THREE.Group(),metal=new THREE.MeshStandardMaterial({color:0x272625,metalness:.78,roughness:.48});
      for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*1.05,z=Math.sin(a)*1.05;const bar=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.35,7),metal);bar.position.set(x,1.18,z);cage.add(bar);}
      for(const y of [.12,2.28]){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.08,.055,7,32),metal);ring.rotation.x=Math.PI/2;ring.position.y=y;cage.add(ring);}
      cage.position.set(0,0,15.2);this.scene.add(cage);this.ritualCage=cage;return cage;
    }
  }
  async loadGrandpa(){const loader=new FBXLoader();try{
    const model=await loader.loadAsync(ASSETS.grandpa);makeUprightAndSized(model,1.84,THREE);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});this.scene.add(model);this.grandpa=model;
    const mixer=new THREE.AnimationMixer(model),actions={};
    for(const [name,url] of [['carrying',ASSETS.grandpaCarry],['carryingTurn',ASSETS.grandpaCarryTurn]]){try{const fbx=await loader.loadAsync(url);const clip=fbx.animations?.[0];if(clip?.tracks?.length)actions[name]=mixer.clipAction(clip);}catch(animationError){console.warn(`Optional Grandpa animation unavailable: ${name}`,animationError);}}
    model.userData.animationMixer=mixer;model.userData.animationActions=actions;
    if(actions.carrying){actions.carrying.reset();actions.carrying.play();model.userData.currentAnimation='carrying';}
    return model;
  }catch(e){console.warn('Grandpa FBX unavailable; using silhouette fallback.',e);const g=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:0x17110f,roughness:1});const body=new THREE.Mesh(new THREE.CapsuleGeometry(.36,.95,4,8),mat);body.position.y=.9;const head=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),mat);head.position.y=1.65;g.add(body,head);this.scene.add(g);this.grandpa=g;return g;}}
  async loadCarriedPlayer(){
    const loader=new FBXLoader();
    try{
      const model=await loader.loadAsync(ASSETS.carriedPlayer);
      makeUprightAndSized(model,1.72,THREE);
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material&&!Array.isArray(o.material)){o.material.side=THREE.DoubleSide;o.material.roughness=Math.max(.6,o.material.roughness??.8);}}});
      if(model.animations?.length){
        const mixer=new THREE.AnimationMixer(model),clip=model.animations[0],action=mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat,Infinity);action.play();
        model.userData.animationMixer=mixer;model.userData.animationAction=action;
      }
      this.scene.add(model);this.carriedPlayer=model;return model;
    }catch(error){
      console.warn('Carried-player FBX unavailable; using a procedural third-person body.',error);
      const body=new THREE.Group();
      const outfit=new THREE.MeshStandardMaterial({color:0x26211d,roughness:.95});
      const trousers=new THREE.MeshStandardMaterial({color:0x171615,roughness:1});
      const skin=new THREE.MeshStandardMaterial({color:0x99755f,roughness:.88});
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.25,.55,4,8),outfit);torso.position.y=.82;body.add(torso);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.19,12,9),skin);head.position.y=1.36;body.add(head);
      for(const side of [-1,1]){
        const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.48,3,7),outfit);arm.position.set(side*.34,.84,.02);arm.rotation.z=side*.18;body.add(arm);
        const hand=new THREE.Mesh(new THREE.SphereGeometry(.085,8,6),skin);hand.position.set(side*.39,.52,.02);body.add(hand);
        const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.52,3,7),trousers);leg.position.set(side*.14,.3,0);body.add(leg);
      }
      body.rotation.z=Math.PI/2;body.position.y=.2;body.userData.proceduralFallback=true;
      body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      this.scene.add(body);this.carriedPlayer=body;return body;
    }
  }
  _colliderBounds(mesh){
    let box=this.colliderBoundsCache.get(mesh);if(box)return box;
    mesh.updateWorldMatrix(true,false);box=new THREE.Box3().setFromObject(mesh);this.colliderBoundsCache.set(mesh,box);return box;
  }
  _blockedByCollider(x,z,radius,height,ignoreDoors=false){
    for(const mesh of this.colliders){
      if(!mesh.visible||(ignoreDoors&&this.doorPanels.has(mesh)))continue;
      const box=this._colliderBounds(mesh);if(box.max.y<.12||box.min.y>height+.04)continue;
      const nearestX=Math.max(box.min.x,Math.min(x,box.max.x)),nearestZ=Math.max(box.min.z,Math.min(z,box.max.z));
      const dx=x-nearestX,dz=z-nearestZ;if(dx*dx+dz*dz<radius*radius)return true;
    }
    return false;
  }
  getInteractable(playerPos,yaw){
    let best=null,bestScore=Infinity;const dir=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    for(const o of this.interactables){
      if(o.active===false||o.mesh?.visible===false)continue;
      const p=o.position.clone();p.y=playerPos.y;const delta=p.clone().sub(playerPos),distance=delta.length();
      if(distance>2.65||distance<.001)continue;
      const dot=dir.dot(delta.clone().normalize());if(dot<.25)continue;
      const score=distance+(1-dot)*1.3;if(score>=bestScore)continue;
      if(this.wallOcclusion(playerPos.clone(),p,o.mesh))continue;
      best=o;bestScore=score;
    }
    return best;
  }
  canMove(x,z,radius=.34,height=1.72){return !this._blockedByCollider(x,z,radius,height,false);}
  canMoveForAI(x,z,radius=.34){
    const cacheKey=`${Math.round(x*100)}:${Math.round(z*100)}:${Math.round(radius*100)}`;
    if(this.navWalkabilityCache.has(cacheKey))return this.navWalkabilityCache.get(cacheKey);
    const clear=!this._blockedByCollider(x,z,radius,1.8,true);this.navWalkabilityCache.set(cacheKey,clear);
    if(this.navWalkabilityCache.size>18000)this.navWalkabilityCache.clear();
    return clear;
  }
  wallOcclusion(from,to,ignoreMesh=null){const dir=to.clone().sub(from),distance=dir.length();dir.normalize();const ray=new THREE.Raycaster(from,dir,0,distance);const blockers=ignoreMesh?this.colliders.filter(mesh=>mesh!==ignoreMesh):this.colliders;const hits=ray.intersectObjects(blockers,false);return hits.length>0;}
  getZone(x,z){let best='MAIN MANSION',min=Infinity;for(const r of this.rooms){const d=Math.hypot(x-r.x,z-r.z);if(Math.abs(x-r.x)<r.w/2+3&&Math.abs(z-r.z)<r.d/2+3&&d<min){best=r.label;min=d;}}if(z< -13&&z>-19)best='LIBRARY CONNECTOR';if(x>13&&x<18&&Math.abs(z)<4)best='LABORATORY CONNECTOR';if(z>13&&z<18&&Math.abs(x)<4)best='AUDITORIUM CONNECTOR';return best.toUpperCase();}
  animate(dt,time){
    if(this.dust)this.dust.rotation.y+=dt*.004;
    for(const f of this.flashers){if(f.light.userData.base==null)f.light.userData.base=f.light.intensity;const wave=.84+Math.sin(time*1.1+f.phase)*.11;const glitch=Math.random()<.009?Math.random()*.45:1;f.light.intensity=f.light.userData.base*wave*glitch;}
    for(const item of this.interactables){if(item.kind==='item'&&item.active!==false&&item.mesh?.visible){item.mesh.position.y=(item.mesh.userData.baseY??.45)+Math.sin(time*1.8+(item.position.x+item.position.z))*.055;item.mesh.rotation.y+=dt*.32;}}
  }
}