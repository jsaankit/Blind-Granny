import { GameUI } from './game/ui.js';
import { HushGame } from './game/game.js';
import { SaveSystem } from './systems/save.js';
import { installHushAssetBridge } from './systems/asset-bridge.js';

const ui=new GameUI();
let game;
try{game=new HushGame(document.getElementById('game-canvas'),ui);ui.bind(game);installHushAssetBridge(game);}
catch(error){console.error('HUSH boot failed:',error);ui.showFatal('THE HOUSE DID NOT OPEN','A 3D rendering error stopped the game. Open the browser console for details.');}
if(game&&new URLSearchParams(window.location.search).has('debug')){window.__HUSH_GAME__=game;window.__HUSH_UI__=ui;}

const settings=SaveSystem.settings();
if(settings.volume!=null){document.getElementById('volume-slider').value=settings.volume;document.getElementById('volume-value').textContent=`${settings.volume}%`;}
if(settings.quality)document.getElementById('quality-select').value=settings.quality;
if(settings.sensitivity!=null){document.getElementById('sensitivity-slider').value=settings.sensitivity;document.getElementById('sensitivity-value').textContent=`${settings.sensitivity}%`;}