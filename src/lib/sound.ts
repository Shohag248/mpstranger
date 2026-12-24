/**
 * Tiny WebAudio blips: no assets, no network. Created lazily on first
 * user gesture; all methods are no-ops while disabled.
 */
export class SoundFx {
  enabled = false;
  private ctx: AudioContext | null = null;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, start: number, dur: number, vol = 0.06, type: OscillatorType = "sine") {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private slide(from: number, to: number, start: number, dur: number, vol = 0.05, type: OscillatorType = "sine") {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  send() {
    if (!this.enabled) return;
    this.tone(660, 0, 0.09, 0.035, "triangle");
  }
  receive() {
    if (!this.enabled) return;
    this.tone(523, 0, 0.08, 0.05, "sine");
    this.tone(784, 0.09, 0.12, 0.045, "sine");
  }
  connect() {
    if (!this.enabled) return;
    this.slide(392, 784, 0, 0.22, 0.05);
  }
  leave() {
    if (!this.enabled) return;
    this.slide(523, 233, 0, 0.3, 0.045);
  }
}

export const sound = new SoundFx();
