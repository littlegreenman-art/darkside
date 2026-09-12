(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   2. AUDIO — a fully procedural Web Audio engine.
   No sample files: every sound is synthesised at runtime, so the game stays a
   single self-contained HTML file that works straight off the desktop.
   (Ported verbatim from prototypes/v2-overdrive/index.html section 2, plus
   three v3-requiem cues needed by the ported relic system: riteOpen/ritePick
   (relics.js) and ricochet (entities.js Bullet, Wall Crawler perk).)
---------------------------------------------------------------------------- */
const Sound = {
  ctx:null, master:null, sfx:null, music:null, noise:null,
  enabled:true, started:false, _musicNodes:[], _schedTimer:null, _nextBeat:0, _intensity:0,

  init(){
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    this.ctx = new AC();

    // A gentle limiter so a dozen simultaneous zaps never clip.
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 24;
    comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(this.ctx.destination);

    this.master = this.ctx.createGain(); this.master.gain.value = 0.85;
    this.master.connect(comp);

    this.sfx   = this.ctx.createGain(); this.sfx.gain.value   = 0.9;  this.sfx.connect(this.master);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.34; this.music.connect(this.master);

    // Reusable white-noise buffer — the backbone of every percussive sound.
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i=0;i<len;i++) d[i] = Math.random()*2-1;
  },

  resume(){ if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  get t(){ return this.ctx.currentTime; },
  ok(){ return this.enabled && this.ctx; },

  /* --- primitives ------------------------------------------------------- */
  // A pitched oscillator with an exponential amplitude envelope.
  tone(type, f0, f1, dur, gain, delay, dest){
    if (!this.ok()) return;
    const t0 = this.t + (delay||0);
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1,f1), t0+dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0+Math.min(0.012,dur*0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t0); o.stop(t0+dur+0.02);
    return o;
  },
  // A filtered burst of noise — used for impacts, steps, whooshes.
  burst(dur, gain, filterType, f0, f1, q, delay, dest){
    if (!this.ok()) return;
    const t0 = this.t + (delay||0);
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 0.8 + Math.random()*0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.Q.value = q||1;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20,f1), t0+dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(t0); s.stop(t0+dur+0.02);
  },

  /* --- the sound library ------------------------------------------------ */
  shoot(){
    if (!this.ok()) return;
    // Electric discharge: a fast downward saw sweep + a crackling top end.
    this.tone('sawtooth', 1400, 180, 0.14, 0.20);
    this.tone('square',    900, 120, 0.10, 0.10);
    this.burst(0.09, 0.30, 'highpass', 2400, 900, 1);
    this.tone('sine',      160,  48, 0.20, 0.22); // body / thump
  },
  dryFire(){
    this.burst(0.03, 0.22, 'highpass', 3500, 2000, 2);
    this.tone('square', 260, 180, 0.04, 0.05, 0.05);
  },
  impact(){
    this.burst(0.07, 0.28, 'bandpass', 1500, 600, 2.2);
    this.tone('sine', 220, 70, 0.11, 0.18);
  },
  kill(big){
    const s = big ? 1.5 : 1;
    this.burst(0.30*s, 0.34, 'lowpass', 1800, 160, 1);
    this.tone('sawtooth', 300/s, 55, 0.34*s, 0.22);
    this.tone('square',   180/s, 40, 0.26*s, 0.12, 0.02);
    if (big) this.tone('sine', 90, 32, 0.6, 0.3, 0.03);
  },
  hurt(){
    this.tone('square', 190, 62, 0.26, 0.26);
    this.burst(0.20, 0.22, 'lowpass', 900, 200, 1);
    this.tone('sawtooth', 70, 40, 0.4, 0.14, 0.02);
  },
  reload(){
    // Three mechanical clicks + a metallic ring on seat.
    this.burst(0.035, 0.26, 'highpass', 2600, 1400, 2, 0.00);
    this.burst(0.030, 0.20, 'highpass', 2000, 1100, 2, 0.34);
    this.burst(0.045, 0.30, 'highpass', 3000, 1200, 2, 0.86);
    this.tone('triangle', 1180, 760, 0.20, 0.10, 0.88);
    this.tone('sine',      420, 300, 0.16, 0.07, 0.88);
  },
  pickupAmmo(){
    this.tone('square', 680,  700, 0.07, 0.14);
    this.tone('square', 1020,1040, 0.11, 0.13, 0.07);
  },
  pickupHealth(){
    [523.25, 659.25, 783.99].forEach((f,i)=> this.tone('triangle', f, f, 0.16, 0.13, i*0.06));
  },
  jump(){ this.burst(0.14, 0.10, 'bandpass', 700, 1600, 1.4); this.tone('sine', 260, 420, 0.10, 0.07); },
  dash(){ this.burst(0.18, 0.26, 'bandpass', 900, 2600, 1.2); this.tone('sine', 320, 620, 0.16, 0.10); },
  land(){ this.burst(0.10, 0.20, 'lowpass', 600, 140, 1); this.tone('sine', 120, 55, 0.12, 0.16); },
  // A narrow bandpass on white noise throws away most of the energy, so the
  // gain here has to be far higher than it looks to sit under the gunfire.
  step(){ this.burst(0.06, 0.42 + Math.random()*0.12, 'bandpass', 360+Math.random()*240, 170, 1.1); },
  milestone(){
    // FM-ish bell, a reward chime with weight behind it.
    [0,0.09,0.18].forEach((d,i)=>{
      this.tone('sine', 880*Math.pow(1.5,i), 880*Math.pow(1.5,i), 0.5, 0.10, d);
      this.tone('triangle', 440*Math.pow(1.5,i), 440*Math.pow(1.5,i), 0.6, 0.07, d);
    });
  },
  heartbeat(){ this.tone('sine', 62, 40, 0.16, 0.30); this.tone('sine', 58, 36, 0.13, 0.20, 0.20); },
  death(){
    this.stopMusic();
    this.tone('sawtooth', 320, 30, 1.6, 0.28);
    this.tone('sine',     160, 22, 2.0, 0.22, 0.05);
    this.burst(1.4, 0.24, 'lowpass', 1400, 90, 1, 0.02);
  },
  uiClick(){ this.tone('square', 520, 760, 0.07, 0.12); this.burst(0.04,0.12,'highpass',2600,1600,1.5); },

  // The audio half of the tell: a triple-beat stutter plus a rising sub swell.
  // Deliberately distinct from every other sound in the game — a player must be
  // able to identify it with their eyes elsewhere.
  surgeTell(tellTime) {
    if (!this.ok()) return;
    const beats = 3, gap = Math.max(0.1, (tellTime - 0.12) / beats);
    for (let i = 0; i < beats; i++) {
      this.burst(0.05, 0.22, 'highpass', 3200, 1800, 2, i * gap);
      this.tone('square', 1400 - i * 180, 1400 - i * 180, 0.045, 0.08, i * gap);
    }
    this.tone('sine', 28, 46, tellTime + 0.3, 0.34);
    this.tone('sine', 41, 62, tellTime + 0.2, 0.16, 0.05);
  },
  // Lands the moment the lights die.
  surgeHit() {
    this.burst(0.6, 0.3, 'lowpass', 2400, 90, 1);
    this.tone('sawtooth', 180, 26, 0.8, 0.22);
  },

  // The game's one celebratory moment (spec §3, "the gauntlet"): everything
  // else stops, a rising arpeggio resolves upward, and a low tone underneath
  // gives it weight rather than letting it feel like a mere UI chime. Music
  // resumes after the beat has been held, on the item-get's own clock — not
  // the caller's — so nothing but this sound can rush it.
  itemGet() {
    this.stopMusic();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone('triangle', f, f, 0.5, 0.16, i * 0.14));
    this.tone('sine', 130.8, 130.8, 1.6, 0.2, 0.42);
    this.burst(1.1, 0.10, 'highpass', 2000, 7000, 1, 0.42);
    setTimeout(() => this.startMusic(), 2600);
  },

  /* --- v2 arcade layer --- */
  // Each multiplier step is a semitone higher: the chain literally rises.
  chainUp(mult){
    const f = 440 * Math.pow(2, Math.min(mult,10)/12);
    this.tone('square',   f, f*1.5, 0.12, 0.13);
    this.tone('triangle', f*2, f*3, 0.16, 0.08, 0.03);
  },
  chainDrop(){
    this.tone('sawtooth', 400, 110, 0.30, 0.16);
    this.burst(0.22, 0.12, 'lowpass', 1200, 200, 1);
  },
  rankUp(){
    // Each note must HOLD its pitch: passing 0 as the end frequency makes
    // tone() ramp it down to 1 Hz, turning the fanfare into a descending buzz.
    [0, 0.07, 0.14, 0.21].forEach((d, i) => {
      const f = 523.25 * Math.pow(1.26, i);
      this.tone('square',   f,   f,   0.16, 0.15, d);
      this.tone('triangle', f*2, f*2, 0.20, 0.09, d);
    });
    this.tone('sine', 130, 130, 0.5, 0.18, 0.21);
  },
  spit(){
    this.tone('sawtooth', 700, 240, 0.16, 0.12);
    this.burst(0.14, 0.14, 'bandpass', 1800, 700, 3);
  },
  overdrive(){
    // A rising sweep + a sub drop: the classic "everything just changed" cue.
    this.tone('sawtooth', 120, 1800, 0.55, 0.22);
    this.tone('square',    60,  900, 0.55, 0.14);
    this.tone('sine',     220,   45, 0.9,  0.28, 0.1);
    this.burst(0.7, 0.2, 'highpass', 400, 6000, 1);
    if (this.ok()) this.music.gain.setTargetAtTime(0.5, this.t, 0.2);
  },
  overdriveEnd(){ this.tone('sawtooth', 900, 160, 0.4, 0.16); },

  /* --- v3 relic layer — ported from prototypes/v3-requiem/index.html so the
     ported relics.js UI (openRite/chooseRite) and Wall Crawler's ricochet
     (fix round 1, entities.js Bullet.update) have sounds to call. Ward
     sounds (wardHit/wardBreak) are intentionally left out — elites/wards
     are a later task, not part of this port. --- */
  ricochet(){ this.tone('square', 1600, 900, 0.07, 0.10); this.burst(0.05,0.14,'bandpass',3200,1800,4); },
  riteOpen(){
    this.tone('sine', 110, 110, 2.2, 0.20);
    this.tone('sine', 164.8, 164.8, 2.0, 0.13, 0.05);
    this.tone('triangle', 220, 220, 1.8, 0.09, 0.10);
    this.burst(1.6, 0.10, 'lowpass', 900, 200, 1);
    if (this.ok()) this.music.gain.setTargetAtTime(0.10, this.t, 0.3);
  },
  ritePick(){
    [523.25, 784, 1046.5].forEach((f,i)=> this.tone('triangle', f, f, 0.45, 0.12, i*0.07));
    this.tone('sine', 65, 50, 0.7, 0.22);
    if (this.ok()) this.music.gain.setTargetAtTime(0.34, this.t, 0.8);
  },

  /* --- ambient music bed ------------------------------------------------ */
  startMusic(){
    if (!this.ok() || this.started) return;
    this.started = true;
    const t0 = this.t;

    // Slow, breathing drone: three detuned saws through a moving lowpass.
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 320; filt.Q.value = 3;
    filt.connect(this.music);
    this._droneFilter = filt;

    [55, 55.4, 82.5, 110.2].forEach((f,i)=>{
      const o = this.ctx.createOscillator();
      o.type = i===3 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      const g = this.ctx.createGain(); g.gain.value = i===3 ? 0.05 : 0.09;
      o.connect(g); g.connect(filt); o.start(t0);
      this._musicNodes.push(o, g);
    });

    // An LFO opens and closes the drone's filter — the "breathing" of the catacomb.
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoAmt = this.ctx.createGain(); lfoAmt.gain.value = 130;
    lfo.connect(lfoAmt); lfoAmt.connect(filt.frequency); lfo.start(t0);
    this._musicNodes.push(lfo, lfoAmt);

    // Lookahead scheduler for the pulse — a heartbeat under the whole run.
    this._nextBeat = t0 + 0.5;
    this._schedTimer = setInterval(()=>this._schedule(), 120);
  },
  _schedule(){
    if (!this.ok() || !this.started) return;
    const ahead = this.t + 0.4;
    const period = 0.86 - this._intensity*0.24;
    while (this._nextBeat < ahead){
      const d = this._nextBeat - this.t;
      if (d >= 0){
        this.tone('sine', 41, 30, 0.34, 0.30, d, this.music);
        if (this._intensity > 0.45)
          this.burst(0.10, 0.05 + this._intensity*0.05, 'bandpass', 2600, 1400, 3, d+period*0.5, this.music);
      }
      this._nextBeat += period;
    }
  },
  // 0 → calm, 1 → frantic. Drives filter brightness and pulse tempo.
  setIntensity(v){
    this._intensity = Math.max(0, Math.min(1, v));
    if (this._droneFilter && this.ok())
      this._droneFilter.frequency.setTargetAtTime(300 + this._intensity*520, this.t, 1.5);
  },
  stopMusic(){
    if (this._schedTimer){ clearInterval(this._schedTimer); this._schedTimer = null; }
    this._musicNodes.forEach(n => { try{ n.stop ? n.stop() : n.disconnect(); }catch(e){} });
    this._musicNodes.length = 0; this.started = false; this._droneFilter = null;
  },
  toggle(){
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.setTargetAtTime(this.enabled?0.85:0.0, this.t, 0.05);
    return this.enabled;
  }
};

root.Sound = Sound;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
