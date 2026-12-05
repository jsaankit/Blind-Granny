import { SaveSystem } from '../systems/save.js';

const byId=id=>document.getElementById(id);
export class GameUI {
  constructor(){this.activeScreen='menu';this.toastTimer=null;this.lastPuzzleInput=0;this.puzzlePress=null;this.puzzleClose=null;this.pendingContinue=false;this._bindGlobal();}
  bind(game){this.game=game;}
  _bindGlobal(){
    document.querySelectorAll('[data-back]').forEach(b=>b.addEventListener('click',()=>this.showScreen(b.dataset.back)));
    byId('start-btn').addEventListener('click',()=>{this.game.audio.unlock();this.pendingContinue=false;this.showScreen('device');});
    byId('continue-btn').addEventListener('click',()=>{this.game.audio.unlock();if(!SaveSystem.read()){this.toast('THERE IS NO SAVED NIGHT YET.',1800);return;}this.pendingContinue=true;this.showScreen('device');});
    byId('options-btn').addEventListener('click',()=>this.showScreen('options'));
    byId('credits-btn').addEventListener('click',()=>this.showScreen('credits'));
    byId('continue-btn').disabled=!SaveSystem.read();
    document.querySelectorAll('[data-device]').forEach(b=>b.addEventListener('click',()=>{this.game.setDeviceMode(b.dataset.device);if(this.pendingContinue){this.game.resumeSave();this.pendingContinue=false;}else this.showScreen('difficulty');}));
    document.querySelectorAll('[data-difficulty]').forEach(b=>b.addEventListener('click',()=>this.game.startNew(b.dataset.difficulty)));
    byId('pause-btn').addEventListener('click',()=>this.game.pause());
    byId('resume-btn').addEventListener('click',()=>this.game.resume());
    byId('save-btn').addEventListener('click',()=>this.game.save(true));
    byId('pause-menu-btn').addEventListener('click',()=>this.game.returnToMenu());
    byId('inventory-close').addEventListener('click',()=>this.toggleInventory(false));
    byId('options-close').addEventListener('click',()=>{this.game.setOptions({volume:Number(byId('volume-slider').value)/100,quality:byId('quality-select').value,sensitivity:Number(byId('sensitivity-slider').value)/100});this.showScreen('menu');});
    byId('volume-slider').addEventListener('input',()=>byId('volume-value').textContent=`${byId('volume-slider').value}%`);
    byId('sensitivity-slider').addEventListener('input',()=>byId('sensitivity-value').textContent=`${byId('sensitivity-slider').value}%`);
    byId('puzzle-close').addEventListener('click',()=>this.puzzleClose?.());
    byId('restart-btn').addEventListener('click',()=>this.game.restart());
    byId('ending-menu-btn').addEventListener('click',()=>this.game.returnToMenu());
  }
  refreshContinue(){byId('continue-btn').disabled=!SaveSystem.read();}
  showScreen(id){document.querySelectorAll('#menu-screen,#device-screen,#difficulty-screen,#options-screen,#credits-screen').forEach(el=>el.classList.remove('active'));byId(`${id}-screen`)?.classList.add('active');this.activeScreen=id;}
  showMenu(){this.hidePause();this.hidePuzzle();byId('hud').classList.add('hidden');byId('ending-screen').classList.remove('active');this.showScreen('menu');}
  showHUD(){document.querySelectorAll('#menu-screen,#device-screen,#difficulty-screen,#options-screen,#credits-screen,#pause-screen,#ending-screen').forEach(el=>el.classList.remove('active'));byId('hud').classList.remove('hidden');byId('continue-btn').disabled=!SaveSystem.read();this.activeScreen='game';}
  showPause(){byId('pause-screen').classList.add('active');this.activeScreen='pause';}
  hidePause(){byId('pause-screen').classList.remove('active');if(this.activeScreen==='pause')this.activeScreen='game';}
  isAnyModalOpen(){return Boolean((document.querySelector('.screen.active')&&this.activeScreen!=='game')||!byId('inventory-panel').classList.contains('hidden'));}
  showLoading(copy,progress){byId('loading-screen').classList.remove('hidden');byId('loading-copy').textContent=copy;byId('loading-progress').style.width=`${Math.max(0,Math.min(1,progress))*100}%`;}
  hideLoading(){byId('loading-screen').classList.add('hidden');}
  showFatal(title,copy){this.showEnding(false,title,copy);byId('restart-btn').disabled=true;byId('ending-menu-btn').disabled=true;}
  showCinematic(text){const el=byId('cinematic-subtitle');el.textContent=text;el.classList.remove('hidden');}
  setCinematicText(text){const el=byId('cinematic-subtitle');if(el)el.textContent=text;}
  hideCinematic(){byId('cinematic-subtitle')?.classList.add('hidden');}
  showEnding(success,title,copy){byId('hud').classList.add('hidden');byId('ending-title').textContent=success?title:`GAME OVER — ${title}`;byId('ending-copy').textContent=copy;byId('ending-screen').classList.add('active');this.activeScreen='ending';}
  toast(message,duration=1800){const el=byId('toast');el.textContent=message;el.classList.remove('hidden');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.add('hidden'),duration);}
  setInteraction(text){const el=byId('interaction-hint');if(!text){el.classList.add('hidden');return;}el.textContent=text;el.classList.remove('hidden');}
  setObjective(text){byId('objective-label').textContent=text;}
  setDay(day,remaining){byId('day-label').textContent=`DAY ${String(day).padStart(2,'0')}`;this.setTimer(remaining);}
  setTimer(seconds){if(!Number.isFinite(seconds))byId('timer-label').textContent='∞';else{const s=Math.max(0,Math.ceil(seconds));byId('timer-label').textContent=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}}
  setHealth(value){byId('health-fill').style.width=`${Math.max(0,value)}%`;}
  setZone(zone){byId('zone-label').textContent=zone;}
  setNoise(value){const el=byId('noise-indicator');if(!el.classList.contains('threat')){el.textContent=value>.6?'● VERY LOUD':value>.28?'● MAKING NOISE':'● QUIET';el.classList.toggle('loud',value>.28);}}
  setThreat(level){const el=byId('noise-indicator');el.classList.add('threat');el.textContent=level==='HIGH'?'● SHE IS CLOSE':level==='LOW'?'● SOMETHING IS LISTENING':'● QUIET';el.classList.toggle('loud',level==='HIGH');if(level==='QUIET')el.classList.remove('threat');}
  setFlashlight(on){byId('flashlight-label').textContent=`FLASHLIGHT: ${on?'ON':'OFF'}`;}
  setInventory(items,names={}){const strip=byId('inventory-strip');strip.innerHTML='';for(let i=0;i<5;i++){const item=items[i];const el=document.createElement('div');el.className='inventory-slot';el.textContent=item?(names[item]||item).replace(/[^A-Za-z ]/g,'').slice(0,7).toUpperCase():'—';strip.appendChild(el);}const panel=byId('inventory-items');panel.innerHTML='';if(!items.length){const empty=document.createElement('p');empty.className='muted tiny';empty.textContent='EMPTY. KEEP YOUR HANDS FREE.';panel.appendChild(empty);}items.forEach(id=>{const row=document.createElement('div');row.className='item-row';const label=document.createElement('span');label.textContent=names[id]||id;const actions=document.createElement('div');for(const [text,handler] of [['USE',()=>this.game.useItem(id)],['DROP',()=>this.game.dropItem(id)]]){const b=document.createElement('button');b.textContent=text;b.addEventListener('click',handler);actions.appendChild(b);}row.append(label,actions);panel.appendChild(row);});}
  toggleInventory(force){const panel=byId('inventory-panel');const shouldOpen=force??panel.classList.contains('hidden');panel.classList.toggle('hidden',!shouldOpen);}
  showPuzzle(spec,onPress,onClose){byId('puzzle-title').textContent=spec.title;byId('puzzle-eyebrow').textContent=spec.eyebrow;byId('puzzle-instructions').textContent=spec.copy;byId('puzzle-feedback').textContent='';const controls=byId('puzzle-controls');controls.innerHTML='';spec.keys.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{this.lastPuzzleInput=i+1;onPress();});controls.appendChild(b);});this.puzzlePress=onPress;this.puzzleClose=onClose;byId('puzzle-panel').classList.remove('hidden');byId('puzzle-panel').classList.add('active');this.activeScreen='puzzle';}
  puzzleFeedback(text){byId('puzzle-feedback').textContent=text;}
  hidePuzzle(){byId('puzzle-panel').classList.remove('active');byId('puzzle-panel').classList.add('hidden');if(this.activeScreen==='puzzle')this.activeScreen='game';}
}