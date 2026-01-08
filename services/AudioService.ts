class AudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private _isMuted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;
  
  // Polarity loop state
  private polarityOsc: OscillatorNode | null = null;
  private polarityGain: GainNode | null = null;
  private polarityLFO: OscillatorNode | null = null;
  private currentPolarity: 'pull' | 'push' | null = null;

  // Music Engine State
  private isPlaying: boolean = false;
  private nextNoteTime: number = 0;
  private current16thNote: number = 0;
  private scheduleTimer: number | null = null;
  private tempo: number = 110;
  private barCount: number = 0;
  
  // Scales & Chords
  private scale = [440, 523.25, 587.33, 659.25, 783.99]; // Am Pentatonic (A, C, D, E, G)
  private chordProgression = [
      [220, 261.63, 329.63], // Am
      [174.61, 220, 261.63], // F
      [261.63, 329.63, 392.00], // C
      [196.00, 246.94, 293.66]  // G
  ];

  constructor() {
    try {
      const stored = localStorage.getItem('neon_mute');
      this._isMuted = stored === 'true';
    } catch(e) {}
  }

  get isMuted() { return this._isMuted; }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioCtx();
    
    // Master Chain: Compressor -> Master Gain -> Destination
    this.compressor = this.ctx.createDynamicsCompressor();
    // Aggressive compression for "pumping" arcade feel
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 12;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.2;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._isMuted ? 0 : 0.6;

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Generate White Noise Buffer
    const bufferSize = this.ctx.sampleRate * 2; 
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  resume() {
    if (!this.ctx) this.init();
    if (this.ctx?.state === 'suspended') {
        this.ctx.resume();
    }
  }

  toggleMute() {
    this._isMuted = !this._isMuted;
    if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this._isMuted ? 0 : 0.6, this.ctx.currentTime, 0.1);
    }
    localStorage.setItem('neon_mute', String(this._isMuted));
    return this._isMuted;
  }

  // --- PROCEDURAL SFX ---

  playLaser() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // 1. Main Body (Sawtooth Drop)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitch = 880 + (Math.random() * 100 - 50);
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(100, t + 0.15);
    
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    
    osc.connect(gain);
    gain.connect(this.compressor!);
    osc.start(t);
    osc.stop(t + 0.15);

    // 2. Chirp Transient (Sine)
    const chirp = this.ctx.createOscillator();
    const chirpGain = this.ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(2000, t);
    chirp.frequency.exponentialRampToValueAtTime(500, t + 0.05);
    
    chirpGain.gain.setValueAtTime(0.1, t);
    chirpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    chirp.connect(chirpGain);
    chirpGain.connect(this.compressor!);
    chirp.start(t);
    chirp.stop(t + 0.05);
  }

  playExplosion() {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // 1. Noise Burst (Body)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(1200, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(100, t + 0.4);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.compressor!);
    noise.start(t);
    noise.stop(t + 0.4);

    // 2. Debris Crackle (Highpass)
    const crackle = this.ctx.createBufferSource();
    crackle.buffer = this.noiseBuffer;
    const crackleFilter = this.ctx.createBiquadFilter();
    crackleFilter.type = 'highpass';
    crackleFilter.frequency.value = 2000;
    const crackleGain = this.ctx.createGain();
    crackleGain.gain.setValueAtTime(0.2, t);
    crackleGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    
    crackle.connect(crackleFilter);
    crackleFilter.connect(crackleGain);
    crackleGain.connect(this.compressor!);
    crackle.start(t);
    crackle.stop(t + 0.3);

    // 3. Sub Impact (Sine)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, t);
    sub.frequency.exponentialRampToValueAtTime(30, t + 0.4);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.6, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    
    sub.connect(subGain);
    subGain.connect(this.compressor!);
    sub.start(t);
    sub.stop(t + 0.4);
  }

  playCollect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    // Harmonic bell-like sound
    const fund = 880;
    [1, 1.5, 2].forEach((mult, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fund * mult, t);
        osc.frequency.linearRampToValueAtTime(fund * mult + 100, t + 0.15); // Slight slide up
        
        gain.gain.setValueAtTime(0.1 - (i*0.02), t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15 + (i*0.05));
        
        osc.connect(gain);
        gain.connect(this.compressor!);
        osc.start(t);
        osc.stop(t + 0.3);
    });
  }

  playBossWarning() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, t);
    osc.frequency.linearRampToValueAtTime(80, t + 0.8);
    
    // Rough Amplitude Modulation
    const am = this.ctx.createOscillator();
    am.type = 'square';
    am.frequency.value = 15;
    const amGain = this.ctx.createGain();
    amGain.gain.value = 0.5;
    am.connect(amGain);
    amGain.connect(gain.gain);
    
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.8);
    
    osc.connect(gain);
    gain.connect(this.compressor!);
    
    osc.start(t);
    osc.stop(t + 0.8);
    am.start(t);
    am.stop(t + 0.8);
  }

  setPolarity(type: 'pull' | 'push' | null) {
    if (!this.ctx) return;
    if (this.currentPolarity === type) return;

    const t = this.ctx.currentTime;

    // Cleanup old
    if (this.polarityGain) {
        this.polarityGain.gain.setTargetAtTime(0, t, 0.1);
        const oldOsc = this.polarityOsc;
        const oldLfo = this.polarityLFO;
        setTimeout(() => {
            try { oldOsc?.stop(); oldLfo?.stop(); } catch {}
        }, 200);
        this.currentPolarity = null;
    }

    if (type) {
        this.currentPolarity = type;
        this.polarityOsc = this.ctx.createOscillator();
        this.polarityGain = this.ctx.createGain();
        this.polarityLFO = this.ctx.createOscillator();

        // LFO for throbbing effect
        const lfoAmp = this.ctx.createGain();
        this.polarityLFO.frequency.value = 12; // 12Hz wobble
        this.polarityLFO.connect(lfoAmp);
        lfoAmp.gain.value = 0.2; // Modulation depth
        // Connect LFO to gain but offset it so it doesn't silence signal
        // We'll just modulate volume slightly.
        // Actually simplest is gain.gain.value = base + lfo
        
        if (type === 'pull') {
            this.polarityOsc.type = 'sine';
            this.polarityOsc.frequency.setValueAtTime(80, t); // Low hum
        } else {
            this.polarityOsc.type = 'sawtooth';
            this.polarityOsc.frequency.setValueAtTime(50, t); // Aggressive buzz
            // Lowpass filter for push to make it less harsh
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 400;
            this.polarityOsc.disconnect();
            this.polarityOsc.connect(filter);
            filter.connect(this.polarityGain);
        }

        // Connect LFO to Gain
        // We need a base value.
        this.polarityGain.gain.setValueAtTime(0, t);
        this.polarityGain.gain.setTargetAtTime(0.1, t, 0.2);
        
        // Wire up without filter if pull, or filter logic handles it above
        if (type === 'pull') this.polarityOsc.connect(this.polarityGain);
        
        // Tremolo effect
        const tremoloGain = this.ctx.createGain();
        tremoloGain.gain.value = 1;
        this.polarityGain.connect(tremoloGain);
        this.polarityLFO.connect(tremoloGain.gain); // Modulate gain around 1
        
        tremoloGain.connect(this.compressor!);
        
        this.polarityOsc.start(t);
        this.polarityLFO.start(t);
    }
  }

  // --- GENERATIVE MUSIC ENGINE ---

  startMusic() {
    if (this.isPlaying || !this.ctx) return;
    this.isPlaying = true;
    this.current16thNote = 0;
    this.barCount = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.scheduler();
  }

  stopMusic() {
    this.isPlaying = false;
    if (this.scheduleTimer) {
        clearTimeout(this.scheduleTimer);
        this.scheduleTimer = null;
    }
    this.setPolarity(null);
  }

  private scheduler() {
    if (!this.ctx || !this.isPlaying) return;
    
    // Lookahead: schedule notes for next 100ms
    while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
        this.scheduleNote(this.current16thNote, this.nextNoteTime);
        this.advanceNote();
    }
    this.scheduleTimer = window.setTimeout(() => this.scheduler(), 25);
  }

  private advanceNote() {
    const secondsPerBeat = 60.0 / this.tempo;
    this.nextNoteTime += 0.25 * secondsPerBeat; // 16th notes
    this.current16thNote++;
    if (this.current16thNote === 16) {
        this.current16thNote = 0;
        this.barCount++;
    }
  }

  private scheduleNote(beat: number, time: number) {
      if (!this.ctx) return;

      const chordIdx = this.barCount % 4;
      const rootFreq = this.chordProgression[chordIdx][0] / 4; // Bass root

      // 1. Kick (4-on-floor)
      if (beat % 4 === 0) {
          this.playKick(time);
      }

      // 2. Bass (Offbeat driving)
      if (beat % 2 === 0) {
          // Accent on the "and" of the beat
          const accent = (beat % 4 === 2);
          this.playBass(time, rootFreq, accent);
      }

      // 3. Hi-Hats (16ths)
      if (beat % 2 !== 0) {
          this.playHiHat(time, false); // Closed
      } else if (beat % 4 === 2) {
          this.playHiHat(time, true); // Open accent
      }

      // 4. Snare (Backbeat)
      if (beat === 4 || beat === 12) {
          this.playSnare(time);
      }

      // 5. Arp (Atmospheric plucks)
      if (beat % 2 === 0 && Math.random() > 0.3) {
          // Pick a note from the current chord or scale
          const notes = Math.random() > 0.5 ? this.chordProgression[chordIdx] : this.scale;
          const note = notes[Math.floor(Math.random() * notes.length)];
          // Randomize octave
          const octave = Math.random() > 0.7 ? 2 : 1;
          this.playArp(time, note * octave);
      }

      // 6. Pad (Start of Bar)
      if (beat === 0) {
          this.playPad(time, this.chordProgression[chordIdx]);
      }

      // 7. Lead Melody (Sparse)
      if (beat % 4 === 0 && Math.random() > 0.7) {
          const note = this.scale[Math.floor(Math.random() * this.scale.length)];
          this.playLead(time, note * 2);
      }
  }

  // --- INSTRUMENTS ---

  private playKick(time: number) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
      
      gain.gain.setValueAtTime(1.0, time); // High gain to drive compressor
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
      
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(time);
      osc.stop(time + 0.5);
  }

  private playSnare(time: number) {
      if (!this.ctx || !this.noiseBuffer) return;
      
      // Noise
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 800;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.5, time);
      nGain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.compressor!);
      noise.start(time);
      noise.stop(time + 0.2);

      // Body
      const osc = this.ctx.createOscillator();
      osc.frequency.setValueAtTime(250, time);
      osc.frequency.exponentialRampToValueAtTime(100, time + 0.1);
      const oGain = this.ctx.createGain();
      oGain.gain.setValueAtTime(0.3, time);
      oGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
      osc.connect(oGain);
      oGain.connect(this.compressor!);
      osc.start(time);
      osc.stop(time + 0.15);
  }

  private playHiHat(time: number, open: boolean) {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 8000;
      
      const gain = this.ctx.createGain();
      const dur = open ? 0.3 : 0.05;
      const vol = open ? 0.15 : 0.08;
      
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor!);
      src.start(time);
      src.stop(time + dur);
  }

  private playBass(time: number, freq: number, accent: boolean) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(accent ? 1000 : 400, time);
      filter.frequency.exponentialRampToValueAtTime(100, time + 0.2);
      filter.Q.value = 4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.3 : 0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor!);
      osc.start(time);
      osc.stop(time + 0.2);
  }

  private playArp(time: number, freq: number) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine'; // Sine for contrast
      osc.frequency.setValueAtTime(freq, time);
      
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
      
      // Slight delay/reverb hack using timing? No, keep it simple.
      
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(time);
      osc.stop(time + 0.4);
  }

  private playPad(time: number, freqs: number[]) {
      if (!this.ctx) return;
      // Play a chord
      freqs.forEach((f, i) => {
          const osc = this.ctx!.createOscillator();
          osc.type = i === 1 ? 'triangle' : 'sine'; // Mix waveforms
          osc.frequency.setValueAtTime(f, time);
          
          const gain = this.ctx!.createGain();
          // Slow attack, long release
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.05, time + 0.5);
          gain.gain.setValueAtTime(0.05, time + 1.5);
          gain.gain.linearRampToValueAtTime(0, time + 2.0); // 2 second pad
          
          osc.connect(gain);
          gain.connect(this.compressor!);
          osc.start(time);
          osc.stop(time + 2.1);
      });
  }

  private playLead(time: number, freq: number) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, time);
      filter.Q.value = 2;
      
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.06, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.6);
      
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor!);
      osc.start(time);
      osc.stop(time + 0.6);
  }
}

export const audioService = new AudioService();