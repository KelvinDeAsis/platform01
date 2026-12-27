import { WORLD, clearSight } from './world.js';

const SAMPLES = {
  breath: './assets/audio/dragon-studio-beast-growling-463211.mp3',
  jumpscare: './assets/audio/fuzzy-jumpscare-80560.mp3',
  alarm: './assets/audio/station-alarm.mp3',
};

/** Station ambience and positional creature audio; silent before a user gesture. */
export class HorrorAudio {
  constructor() {
    this.context = null;
    this.volume = 0.65;
    this.ambienceVolume=1;this.effectsVolume=1;
    this.muted = false;
    this.paused = false;
    this.ready = false;
    this.disposed = false;
    this._starting = null;
    this._ambientNodes = [];
    this._voices = new Set();
    this._stepClock = 0;
    this._heartClock = 0;
    this._chaseClock = 0;
    this._creakClock = 8 + Math.random() * 8;
    this._threat = 0;
    this._phase = 'menu';
    this._dripClock=1.2;this._announcementClock=4;this._announcementIndex=0;this._radioClock=0;this._lureClock=0;
    this.onCaption=null;
    this.sampleBuffers={};this.sampleErrors={};this._sampleLoad=null;
    this._breathVoice=null;this._alarmVoice=null;this._lastEnemyDistance=null;this._occlusionClock=0;
    this._creatureBlocked=false;this._deathPlayed=false;
  }

  /** Call from Start/Resume button handlers. Resolves false if audio is unavailable. */
  async start() {
    if (this.disposed) return false;
    if (this._starting) return this._starting;
    this._starting = this._start().finally(() => { this._starting = null; });
    return this._starting;
  }

  async _start() {
    try {
      if (!this.context) {
        const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContextClass) return false;
        this.context = new AudioContextClass({ latencyHint: 'interactive' });
        this._build();
      }
      if (this.context.state === 'suspended') await this.context.resume();
      if (this.disposed) return false;
      this.ready = this.context.state === 'running';
      this._applyMix();
      // Decode once in the background; the opening film and AI grace period
      // give the samples time to load without blocking controls or rendering.
      if(this.ready)this._loadSamples();
      return this.ready;
    } catch {
      this.ready = false;
      return false;
    }
  }

  _build() {
    const ctx = this.context;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 1;
    this.effects = ctx.createGain();
    this.effects.gain.value = 0.85;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.knee.value = 10;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.22;
    this.ambience.connect(this.master);
    this.effects.connect(this.master);
    this.master.connect(limiter);
    limiter.connect(ctx.destination);
    this._ambientNodes.push(this.master, this.ambience, this.effects, limiter);

    this.noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 4), ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < data.length; i += 1) {
      // A lightly softened noise bed avoids piercing full-spectrum white noise.
      previous = previous * 0.3 + (Math.random() * 2 - 1) * 0.7;
      data[i] = previous;
    }

    this.air = ctx.createBufferSource();
    this.air.buffer = this.noiseBuffer;
    this.air.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = 520;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.022;
    this.air.connect(airFilter).connect(this.airGain).connect(this.ambience);
    this.air.start();
    this._ambientNodes.push(this.air, airFilter, this.airGain);

    // Rain above the concourse, muffled by concrete and ventilation shafts.
    const rain=ctx.createBufferSource(),rainFilter=ctx.createBiquadFilter(),rainGain=ctx.createGain();
    rain.buffer=this.noiseBuffer;rain.loop=true;rainFilter.type='lowpass';rainFilter.frequency.value=1350;rainGain.gain.value=.009;
    rain.connect(rainFilter).connect(rainGain).connect(this.ambience);rain.start();
    this._ambientNodes.push(rain,rainFilter,rainGain);

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.033;
    this.droneGain.connect(this.ambience);
    // Detuned mains hum, like ageing station transformers behind the walls.
    for (const frequency of [49.7, 50.2]) {
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = frequency;
      drone.connect(this.droneGain);
      drone.start();
      this._ambientNodes.push(drone);
    }
    // Gentle slow beating creates unease without an obvious musical rhythm.
    const drift = ctx.createOscillator();
    const driftDepth = ctx.createGain();
    drift.frequency.value = 0.13;
    driftDepth.gain.value = 0.006;
    drift.connect(driftDepth).connect(this.droneGain.gain);
    drift.start();
    this._ambientNodes.push(this.droneGain, drift, driftDepth);
    const railRumble = ctx.createOscillator();
    const railGain = ctx.createGain();
    railRumble.type = 'sine';
    railRumble.frequency.value = 32;
    railGain.gain.value = 0.018;
    railRumble.connect(railGain).connect(this.ambience);
    railRumble.start();
    this._ambientNodes.push(railRumble, railGain);

    this.creatureBus=ctx.createGain();this.creatureBus.gain.value=0;
    this.creatureFilter=ctx.createBiquadFilter();this.creatureFilter.type='lowpass';
    this.creatureFilter.frequency.value=5200;
    this.creatureFilter.connect(this.creatureBus).connect(this.effects);
    const makePanner=()=>{
      const p=ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';
      p.refDistance=1.8;p.maxDistance=20;p.rolloffFactor=1.15;
      // Omnidirectional emitter: its back still produces breathing and steps.
      p.coneInnerAngle=360;p.coneOuterAngle=360;
      p.connect(this.creatureFilter);return p;
    };
    this.breathPanner=makePanner();this.footPanner=makePanner();
    this.lurePanner=ctx.createPanner();this.lurePanner.panningModel='HRTF';this.lurePanner.distanceModel='linear';
    this.lurePanner.refDistance=2;this.lurePanner.maxDistance=46;this.lurePanner.rolloffFactor=.8;
    this.lurePanner.connect(this.effects);
    this._ambientNodes.push(this.creatureBus,this.creatureFilter,this.breathPanner,this.footPanner,this.lurePanner);
  }

  _loadSamples(){
    if(this._sampleLoad)return this._sampleLoad;
    this._sampleLoad=Promise.all(Object.entries(SAMPLES).map(async([name,url])=>{
      try{
        const response=await fetch(url);
        if(!response.ok)throw Error(`Audio load failed: ${response.status}`);
        const buffer=await this.context.decodeAudioData(await response.arrayBuffer());
        if(!this.disposed)this.sampleBuffers[name]=name==='breath'?this._loopBuffer(buffer):buffer;
      }catch(error){this.sampleErrors[name]=String(error.message||error);}
    }));
    return this._sampleLoad;
  }

  _loopBuffer(buffer){
    // Overlap the last 60 ms with the first 60 ms once at decode time. The
    // repeating source then crosses the seam without a hard waveform jump.
    const overlap=Math.min(Math.floor(buffer.sampleRate*.06),Math.floor(buffer.length/4));
    if(overlap<2)return buffer;
    const length=buffer.length-overlap;
    const loop=this.context.createBuffer(1,length,buffer.sampleRate);
    const mono=new Float32Array(buffer.length),out=loop.getChannelData(0);
    for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const data=buffer.getChannelData(channel);
      for(let i=0;i<data.length;i++)mono[i]+=data[i]/buffer.numberOfChannels;
    }
    out.set(mono.subarray(overlap));
    for(let i=0;i<overlap;i++){
      const mix=i/(overlap-1),index=length-overlap+i;
      out[index]=out[index]*(1-mix)+mono[i]*mix;
    }
    // The supplied growl peaks at roughly -12.5 dB. Give it useful headroom
    // in the existing quiet mix without boosting a near-silent file endlessly.
    let peak=0;for(const sample of out)peak=Math.max(peak,Math.abs(sample));
    const scale=peak>0?Math.min(4,.8/peak):1;
    for(let i=0;i<out.length;i++)out[i]*=scale;
    return loop;
  }

  _startBreath(){
    if(this._breathVoice||!this.sampleBuffers.breath||this._voices.size>=32)return;
    const ctx=this.context,source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=this.sampleBuffers.breath;source.loop=true;gain.gain.value=0;
    source.connect(gain).connect(this.breathPanner);
    gain.gain.setTargetAtTime(.55,ctx.currentTime,.12);
    this._breathVoice=this._trackVoice(source,[source,gain]);
    this._breathVoice.gain=gain;source.start();
  }

  _silenceCreature(){
    const time=this.context?.currentTime||0;
    this.creatureBus?.gain.setTargetAtTime(0,time,.02);
    if(this._breathVoice){
      const {source,gain}=this._breathVoice;
      gain.gain.cancelScheduledValues(time);gain.gain.setTargetAtTime(0,time,.015);
      try{source.stop(time+.08);}catch{}
      this._breathVoice=null;
    }
    this._lastEnemyDistance=null;this._occlusionClock=0;
  }

  _positionCreature(panner,player,enemy,height,state){
    // Listener-local coordinates: +X is right, +Y up, -Z forward. Rotate by
    // yaw AND pitch so turning around or looking down keeps the source fixed.
    const dx=enemy.x-player.x,dy=enemy.y-player.y,dz=(enemy.z||0)+height-(state.crouching?WORLD.crouchEyeHeight:WORLD.eyeHeight);
    const cy=Math.cos(player.yaw),sy=Math.sin(player.yaw),cp=Math.cos(player.pitch||0),sp=Math.sin(player.pitch||0);
    const forward=dx*cy+dy*sy,x=-dx*sy+dy*cy,y=dz*cp-forward*sp,z=-(forward*cp+dz*sp);
    if(panner.positionX){
      const time=this.context.currentTime;
      panner.positionX.setTargetAtTime(x,time,.025);panner.positionY.setTargetAtTime(y,time,.025);panner.positionZ.setTargetAtTime(z,time,.025);
    }else panner.setPosition(x,y,z);
  }

  _updateCreature(state,dt){
    if(!this.creatureBus)return;
    const enemy=state.enemy,player=state.player;
    const active=state.phase==='playing'&&!this.paused&&!this.muted&&this.volume>0&&enemy&&player&&enemy.state!=='dormant'&&state.elapsed>=20;
    const distance=active?Math.hypot(enemy.x-player.x,enemy.y-player.y):Infinity;
    if(!active||distance>=20){this._silenceCreature();return;}
    this._positionCreature(this.breathPanner,player,enemy,1.5,state);
    this._positionCreature(this.footPanner,player,enemy,.12,state);
    this._occlusionClock-=dt;
    if(this._occlusionClock<=0){
      this._creatureBlocked=!clearSight(player.x,player.y,enemy.x,enemy.y);
      this._occlusionClock=.12;
    }
    const time=this.context.currentTime,rangeFade=Math.min(1,(20-distance)/3);
    this.creatureFilter.frequency.setTargetAtTime(this._creatureBlocked?650:5200,time,.12);
    this.creatureBus.gain.setTargetAtTime((this._creatureBlocked?.3:1)*rangeFade,time,.08);
    this._startBreath();
    // One heavy plant per short shuffle cycle (the existing cycle is .635 m).
    const travel=Number.isFinite(enemy.distanceTravelled)?enemy.distanceTravelled:0,step=WORLD.enemyPhysics.strideDistance;
    if(this._lastEnemyDistance!==null&&travel>=this._lastEnemyDistance&&enemy.moving&&enemy.grounded!==false&&Math.floor(travel/step)>Math.floor(this._lastEnemyDistance/step)){
      this._monsterFootstep();
    }
    this._lastEnemyDistance=travel;
  }

  // Every noise maker sets off the same station alarm from its own fixed place,
  // so it can be heard from the direction it is in. It fades with distance but
  // never to nothing. Its echo is left to ring out when it ends by itself.
  _updateAlarm(state,dt){
    const lure=state.lure,sounding=lure?.rung&&state.player&&!this.muted;
    if(!sounding){this._silenceAlarm();return;}
    if(this.lurePanner)this._positionCreature(this.lurePanner,state.player,lure,1.6,state);
    if(state.elapsed>=lure.endsAt||this._alarmVoice?.id===lure.id)return;
    if(this.sampleBuffers.alarm){
      // Resuming from pause picks the siren up where it would have been.
      const ctx=this.context,source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=this.sampleBuffers.alarm;gain.gain.value=.62;source.connect(gain).connect(this.lurePanner);
      this._alarmVoice=this._trackVoice(source,[source,gain]);this._alarmVoice.id=lure.id;this._alarmVoice.gain=gain;
      source.start(0,Math.max(0,state.elapsed-lure.startsAt));return;
    }
    // Plain two-tone stand-in if the recording could not be loaded.
    this._lureClock-=dt;
    if(this._lureClock>0)return;
    this._lureClock=1;
    for(const [frequency,delay] of [[960,0],[760,.5]])this._tone({frequency,duration:.48,gain:.12,wave:'square',delay,output:this.lurePanner});
  }

  _silenceAlarm(){
    this._lureClock=0;const voice=this._alarmVoice;if(!voice)return;
    this._alarmVoice=null;
    const time=this.context?.currentTime||0;
    voice.gain.gain.setTargetAtTime(0,time,.02);try{voice.source.stop(time+.1);}catch{}
  }

  _monsterFootstep(){
    // A heavier, louder impact than the player's .08 walking noise; both
    // components share the floor-level HRTF source and wall muffling.
    this._tone({frequency:94,endFrequency:28,duration:.25,gain:.24,attack:.006,output:this.footPanner});
    this._noise({duration:.19,gain:.22,frequency:430,q:.7,attack:.005,output:this.footPanner});
  }

  _playJumpscare(){
    if(!this.sampleBuffers.jumpscare)return false;
    const ctx=this.context,source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=this.sampleBuffers.jumpscare;source.loop=false;
    gain.gain.value=.52;source.connect(gain).connect(this.effects);
    this._trackVoice(source,[source,gain]);source.start();return true;
  }

  setVolume(value) {
    if (Number.isFinite(value)) this.volume = Math.max(0, Math.min(1, value));
    this._applyMix();
    if(this.volume===0){this.silenceSpeech();this._silenceCreature();}
  }

  setMix(ambience,effects){
    if(Number.isFinite(ambience))this.ambienceVolume=Math.max(0,Math.min(1,ambience));
    if(Number.isFinite(effects))this.effectsVolume=Math.max(0,Math.min(1,effects));
    this._applyMix();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if(this.muted){this.silenceSpeech();this._silenceCreature();this._silenceAlarm();}
    this._applyMix();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if(this.paused){this.silenceSpeech();this._silenceCreature();this._silenceAlarm();}
    this._stepClock = 0;
    this._applyMix();
  }

  _applyMix() {
    if (!this.context || !this.master || this.disposed) return;
    const time = this.context.currentTime;
    const quiet = this.paused || ['pause', 'paused', 'menu'].includes(this._phase);
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * 0.48, time, 0.055);
    this.ambience.gain.setTargetAtTime((quiet ? 0.12 : 1)*this.ambienceVolume, time, 0.35);
    this.effects.gain.setTargetAtTime((quiet ? 0.16 : 0.85)*this.effectsVolume, time, 0.07);
  }

  /** dt is elapsed time in seconds. Safe to call before start() or while muted. */
  update(state = {}, dt = 0) {
    const phase = state.phase || this._phase;
    if (phase !== this._phase) {
      this._phase = phase;
      this._applyMix();
    }
    const threat = Number.isFinite(state.threat) ? Math.max(0, Math.min(1, state.threat)) : 0;
    this._threat = threat;
    if (!this.ready || !this.context || this.context.state !== 'running' || this.disposed) return;
    const elapsed = Math.max(0, Math.min(0.2, Number.isFinite(dt) ? dt : 0));
    const time = this.context.currentTime;
    this._updateCreature(state,elapsed);
    this.droneGain.gain.setTargetAtTime(0.033 + threat * 0.025, time, 0.6);
    this.airGain.gain.setTargetAtTime(0.022 + threat * 0.012, time, 0.6);
    if (this.paused || ['pause', 'paused', 'menu', 'dead', 'death', 'won', 'win'].includes(phase)) {
      this._stepClock = 0;
      this._heartClock = 0;
      this._chaseClock = 0;
      this._silenceAlarm();
      return;
    }

    this._updateAlarm(state,elapsed);
    if (state.moving) {
      const interval = state.crouching ? 0.83 : state.sprinting ? 0.37 : 0.57;
      this._stepClock += elapsed;
      if (this._stepClock >= interval) {
        this._stepClock %= interval;
        if (!this.muted) this._footstep(Boolean(state.sprinting), Boolean(state.crouching));
      }
    } else {
      this._stepClock = 0.36;
    }

    if (threat > 0.18) {
      this._heartClock += elapsed;
      const interval = 1.12 - threat * 0.64;
      if (this._heartClock >= interval) {
        this._heartClock %= interval;
        if (!this.muted) {
          const gain = 0.035 + threat * 0.10;
          this._tone({ frequency: 53, endFrequency: 32, duration: 0.12, gain, attack: 0.009 });
          this._tone({ frequency: 47, endFrequency: 30, duration: 0.10, gain: gain * 0.55, delay: 0.16, attack: 0.009 });
        }
      }
    } else {
      this._heartClock = 0;
    }
    this._creakClock -= elapsed;
    if (this._creakClock <= 0) {
      this._creakClock = 12 + Math.random() * 14;
      if (!this.muted) this._creak();
    }
    const chase=Math.max(0,Math.min(1,state.chaseIntensity||0));
    if(chase>.015){
      this._chaseClock+=elapsed;
      if(this._chaseClock>.32){
        this._chaseClock%=.32;
        if(!this.muted){
          this._tone({frequency:76,endFrequency:34,duration:.22,gain:.16*chase,attack:.008});
          this._noise({duration:.18,gain:.045*chase,frequency:380,q:.6,attack:.015});
          this._noise({duration:.1,gain:.018*chase,frequency:800,q:.5,delay:.16});
        }
      }
    }else this._chaseClock=0;
    this._dripClock-=elapsed;
    if(this._dripClock<=0){this._dripClock=2.5+Math.random()*4;if(!this.muted){this._noise({duration:.7,gain:.012,frequency:650,q:.6,attack:.12});}}
    this._announcementClock-=elapsed;this._radioClock=Math.max(0,this._radioClock-elapsed);
    const booth=state.player&&Math.hypot(state.player.x-8.565,state.player.y-19.16)<3.0&&state.phase==='playing';
    if(booth&&this._radioClock===0){
      this.playBoothRadio();
    }
  }

  playBoothRadio(){
    this._radioClock=21;this._announcementClock=Math.max(12,this._announcementClock);
    if(this.ready&&!this.muted&&!this.paused){
      this._noise({duration:1.3,gain:.025,frequency:1600,q:4,attack:.15});
      this._noise({duration:.4,gain:.018,frequency:950,q:3,delay:2.1});
    }
  }
  resetStory(){
    this._silenceCreature();this._stopVoices();this._deathPlayed=false;
    this._stepClock=this._heartClock=this._chaseClock=0;
    this._announcementClock=4;this._announcementIndex=0;this._radioClock=0;this._lureClock=0;this._dripClock=1.2;this.silenceSpeech();
  }
  silenceSpeech(){this._speaking=false;}

  _footstep(sprinting, crouching) {
    const gain = crouching ? 0.038 : sprinting ? 0.12 : 0.08;
    const frequency = 115 + Math.random() * 30;
    this._noise({ duration: 0.115, gain, frequency: 580, q: 0.7, attack: 0.006 });
    this._tone({ frequency, endFrequency: 46, duration: 0.10, gain: gain * 0.65, attack: 0.006 });
    if (sprinting) this._noise({ duration: 0.12, gain: 0.024, frequency: 1000, delay: 0.04 });
  }

  _creak() {
    const frequency = 170 + Math.random() * 100;
    this._tone({ frequency, endFrequency: frequency * 0.65, duration: 1.3, gain: 0.015, wave: 'triangle', attack: 0.35 });
    this._noise({ duration: 0.7, gain: 0.011, frequency: 900, q: 7, attack: 0.15 });
  }

  play(type) {
    if (!this.ready || this.disposed || this.muted || !this.context || this.context.state !== 'running') return;
    if (this.paused && !['light', 'won', 'death'].includes(type)) return;
    switch (type) {
      case 'pickup':
        this._noise({ duration: 0.12, gain: 0.042, frequency: 1450 });
        this._tone({ frequency: 510, endFrequency: 480, duration: 0.28, gain: 0.026, wave: 'triangle' });
        break;
      case 'hide':
        this._noise({duration:.10,gain:.07,frequency:900,q:3,attack:.004});
        this._noise({duration:.22,gain:.10,frequency:330,attack:.006,delay:.16});
        this._tone({frequency:92,endFrequency:48,duration:.2,gain:.08,delay:.16});
        break;
      case 'leave':
        this._noise({duration:.14,gain:.06,frequency:760,q:3,attack:.02});
        this._tone({frequency:190,endFrequency:130,duration:.32,gain:.018,wave:'triangle',attack:.08,delay:.05});
        break;
      case 'lure':
        this._noise({duration:.05,gain:.08,frequency:1900,attack:.002});
        this._noise({duration:.05,gain:.06,frequency:1300,attack:.002,delay:.12});
        break;
      case 'install':
        this._noise({duration:.16,gain:.06,frequency:780});break;
      case 'hunt':
        this._tone({frequency:67,endFrequency:31,duration:2.8,gain:.08,attack:.4});
        this._noise({duration:2,gain:.04,frequency:340,q:2,attack:.5});break;
      case 'power':
        this._noise({duration:.12,gain:.12,frequency:510,attack:.003});
        this._noise({ duration: 2.6, gain: 0.09, frequency: 250, q: 0.7, attack: 0.16, delay:.25 });
        this._tone({ frequency: 35, endFrequency: 88, duration: 2.5, gain: 0.105, wave: 'triangle', attack: 0.18, delay:.25 });
        this._tone({ frequency: 110, endFrequency: 110, duration: 1.6, gain: 0.028, delay: 0.35, attack: 0.25 });
        break;
      case 'locked':
        this._noise({ duration: 0.15, gain: 0.095, frequency: 450 });
        this._tone({ frequency: 85, endFrequency: 42, duration: 0.16, gain: 0.09 });
        this._noise({ duration: 0.20, gain: 0.035, frequency: 1800, q: 5, delay: 0.09 });
        break;
      case 'death':
        if(this._deathPlayed)break;
        this._deathPlayed=true;this._silenceCreature();
        if(this._playJumpscare())break;
        // Retain a procedural catch sound if sample decoding is unavailable.
        this._noise({ duration: 1.75, gain: 0.192, frequency: 1100, q: 0.7, attack: 0.016 });
        this._tone({ frequency: 155, endFrequency: 28, duration: 2.25, gain: 0.192, wave: 'triangle', attack: 0.025 });
        this._tone({ frequency: 227, endFrequency: 68, duration: 1.5, gain: 0.04, wave: 'sawtooth', attack: 0.035 });
        break;
      case 'won':
        for (const [index, frequency] of [146.83, 220, 293.66].entries()) {
          this._tone({ frequency, duration: 2.8, gain: 0.035, delay: index * 0.17, attack: 0.4 });
        }
        break;
      case 'light':
        this._noise({ duration: 0.055, gain: 0.065, frequency: 1700, attack: 0.002 });
        this._noise({ duration: 0.035, gain: 0.035, frequency: 2300, delay: 0.05, attack: 0.002 });
        break;
      case 'whisper':
        this._noise({ duration: 1.6, gain: 0.075, frequency: 1150, q: 3, attack: 0.45 });
        this._noise({ duration: 0.55, gain: 0.034, frequency: 2600, q: 4, delay: 0.58, attack: 0.18 });
        break;
      case 'note':
        this._noise({ duration: 0.28, gain: 0.042, frequency: 1250, q: 0.6, attack: 0.06 });
        this._noise({ duration: 0.15, gain: 0.024, frequency: 2100, delay: 0.19, attack: 0.025 });
        break;
      default:
        break;
    }
  }

  _tone({ frequency, endFrequency = frequency, duration, gain, delay = 0, wave = 'sine', attack = 0.015, output }) {
    if (this._voices.size >= 32) return;
    const ctx = this.context;
    const time = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(Math.max(15, frequency), time);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(15, endFrequency), time + duration);
    this._envelope(envelope, time, duration, gain, attack);
    oscillator.connect(envelope).connect(output||this.effects);
    this._trackVoice(oscillator, [oscillator, envelope]);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.025);
  }

  _noise({ duration, gain, frequency = 800, q = 1, delay = 0, attack = 0.015, output }) {
    if (this._voices.size >= 32) return;
    const ctx = this.context;
    const time = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const envelope = ctx.createGain();
    this._envelope(envelope, time, duration, gain, attack);
    source.connect(filter).connect(envelope).connect(output||this.effects);
    this._trackVoice(source, [source, filter, envelope]);
    source.start(time, Math.random() * 2);
    source.stop(time + duration + 0.025);
  }

  _envelope(node, time, duration, gain, attack) {
    node.gain.setValueAtTime(0.0001, time);
    node.gain.linearRampToValueAtTime(Math.min(0.25, Math.max(0.0001, gain)), time + Math.min(attack, duration * 0.6));
    node.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    node.gain.setValueAtTime(0, time + duration + 0.02);
  }

  _trackVoice(source, nodes) {
    const voice = { source, nodes };
    this._voices.add(voice);
    source.onended = () => {
      for (const node of nodes) {
        try { node.disconnect(); } catch { /* Already disconnected during disposal. */ }
      }
      this._voices.delete(voice);
    };
    return voice;
  }

  _stopVoices(){
    for(const {source,nodes} of this._voices){
      source.onended=null;try{source.stop();}catch{}
      for(const node of nodes){try{node.disconnect();}catch{}}
    }
    this._voices.clear();this._breathVoice=null;this._alarmVoice=null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.silenceSpeech();
    this.ready = false;
    this._stopVoices();
    this.sampleBuffers={};
    for (const node of this._ambientNodes) {
      if (typeof node.stop === 'function') {
        try { node.stop(); } catch { /* Source may already be stopped. */ }
      }
      try { node.disconnect(); } catch { /* Safe repeated disposal. */ }
    }
    this._ambientNodes = [];
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
  }
}
