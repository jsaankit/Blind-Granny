export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.started = false;
    this.volume = 0.75;
    this.ambience = null;
    this.ambienceGain = null;
    this.heartbeatTimer = 0;
    this.heartbeat = false;
    this.noiseBuffer = null;
  }
  unlock() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this._noiseBuffer(2.0);
    this.started = true;
    this.startAmbience();
  }
  setVolume(value) { this.volume = Math.max(0, Math.min(1, value)); if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08); }
  _noiseBuffer(seconds) {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i] = (Math.random()*2-1) * 0.6;
    return buffer;
  }
  tone(freq, duration, type='sine', gain=0.12, endFreq=null) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq), this.ctx.currentTime+duration);
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime); g.gain.exponentialRampToValueAtTime(Math.max(0.0002,gain), this.ctx.currentTime+0.04); g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime+duration);
    o.connect(g); g.connect(this.master); o.start(); o.stop(this.ctx.currentTime+duration+0.04);
  }
  noise(duration=0.3, gain=0.1, filterFreq=900) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src=this.ctx.createBufferSource(), filter=this.ctx.createBiquadFilter(), g=this.ctx.createGain();
    src.buffer=this.noiseBuffer; src.loop=true; filter.type='lowpass'; filter.frequency.value=filterFreq;
    g.gain.setValueAtTime(gain,this.ctx.currentTime);g.gain.exponentialRampToValueAtTime(0.0001,this.ctx.currentTime+duration);
    src.connect(filter);filter.connect(g);g.connect(this.master);src.start();src.stop(this.ctx.currentTime+duration);
  }
  preview() { if (!this.ctx) return; this.caneTap(); this.tone(360,.28,'sine',.055,540); setTimeout(()=>this.whisper(),220); }
  startAmbience() {
    if (!this.ctx || this.ambience) return;
    const o=this.ctx.createOscillator(), low=this.ctx.createOscillator(), g=this.ctx.createGain(), filter=this.ctx.createBiquadFilter();
    o.type='sawtooth';o.frequency.value=43;low.type='sine';low.frequency.value=31;
    filter.type='lowpass';filter.frequency.value=125;g.gain.value=0.025;
    o.connect(filter);low.connect(filter);filter.connect(g);g.connect(this.master);o.start();low.start();
    this.ambience={o,low};this.ambienceGain=g;
  }
  footstep(surface='wood', running=false) { this.noise(running ? .18 : .12, running ? .09 : .045, surface==='stone' ? 650 : 420); this.tone(running ? 68 : 54,.07,'triangle',running ? .035 : .018,35); }
  caneTap() { this.tone(820,.045,'triangle',.09,140); this.tone(115,.22,'sine',.14,60); }
  creak() { this.tone(190,.6,'sawtooth',.025,90); this.noise(.45,.035,310); }
  whisper() { this.noise(1.1,.035,2100); this.tone(740,.8,'sine',.012,620); }
  sting() { this.tone(74,1.4,'sawtooth',.22,23); this.noise(.8,.18,1400); }
  pickup() { this.tone(430,.1,'sine',.06,650); }
  puzzle() { this.tone(440,.11,'sine',.04); this.tone(660,.14,'sine',.04); }
  caught() { this.sting(); this.tone(52,1.6,'sawtooth',.28,17); }
  alert() { this.tone(140,.25,'square',.07,190); this.tone(120,.38,'square',.08,70); }
  heartbeatLevel(value) { this.heartbeat = value > 0.35; if (!this.ctx || !this.heartbeat) return; this.heartbeatTimer -= 1/60; if (this.heartbeatTimer <= 0) { this.heartbeatTimer = value > .75 ? .55 : .9; this.tone(58,.13,'sine',.11,42); setTimeout(()=>this.tone(48,.1,'sine',.08,38),110); } }
  stop() { if (this.ctx && this.ctx.state !== 'closed') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
}