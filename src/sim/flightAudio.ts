import { AircraftSpec } from '../aircraft/aircraftModels';

// Procedural Web Audio API Engine Sound (Jet Turbine / Prop Hum / Wind Rush / Stall Horn)
export class FlightAudio {
  private ctx: AudioContext | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private gainEngine: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private gainNoise: GainNode | null = null;
  private stallOsc: OscillatorNode | null = null;
  private stallGain: GainNode | null = null;
  public muted = false;
  private started = false;

  public start() {
    if (this.started || typeof window === 'undefined') return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Engine oscillator pair
    this.oscMain = ctx.createOscillator();
    this.oscSub = ctx.createOscillator();
    this.gainEngine = ctx.createGain();
    this.oscMain.type = 'sawtooth';
    this.oscSub.type = 'triangle';
    this.gainEngine.gain.value = 0.0;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    this.oscMain.connect(lp);
    this.oscSub.connect(lp);
    lp.connect(this.gainEngine);
    this.gainEngine.connect(ctx.destination);
    this.oscMain.start();
    this.oscSub.start();

    // Broadband jet roar / wind noise
    const bufSize = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 420;
    this.noiseFilter.Q.value = 0.9;

    this.gainNoise = ctx.createGain();
    this.gainNoise.gain.value = 0.0;

    noise.connect(this.noiseFilter);
    this.noiseFilter.connect(this.gainNoise);
    this.gainNoise.connect(ctx.destination);
    noise.start();

    // Stall warning horn
    this.stallOsc = ctx.createOscillator();
    this.stallGain = ctx.createGain();
    this.stallOsc.type = 'square';
    this.stallOsc.frequency.value = 880;
    this.stallGain.gain.value = 0;
    this.stallOsc.connect(this.stallGain);
    this.stallGain.connect(ctx.destination);
    this.stallOsc.start();

    this.started = true;
  }

  public update(throttle: number, airspeedKt: number, stalling: boolean, spec: AircraftSpec, elapsed: number) {
    if (!this.started || !this.ctx || !this.oscMain || !this.oscSub || !this.gainEngine || !this.gainNoise || !this.noiseFilter || !this.stallGain) {
      return;
    }
    if (this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    if (this.muted) {
      this.gainEngine.gain.value = 0;
      this.gainNoise.gain.value = 0;
      this.stallGain.gain.value = 0;
      return;
    }

    const baseFreq = spec.engineType === 'prop' ? 54 + throttle * 68 : spec.engineType === 'jet_fighter' ? 95 + throttle * 160 : 72 + throttle * 110;
    this.oscMain.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.08);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, this.ctx.currentTime, 0.08);
    this.gainEngine.gain.setTargetAtTime(0.015 + throttle * 0.045, this.ctx.currentTime, 0.08);

    const wind = Math.min(1, airspeedKt / 350);
    this.noiseFilter.frequency.setTargetAtTime(280 + throttle * 520 + wind * 480, this.ctx.currentTime, 0.08);
    this.gainNoise.gain.setTargetAtTime(0.01 + throttle * 0.045 + wind * 0.035, this.ctx.currentTime, 0.08);

    const beep = stalling && Math.sin(elapsed * 16) > 0 ? 0.045 : 0;
    this.stallGain.gain.setTargetAtTime(beep, this.ctx.currentTime, 0.02);
  }
}
