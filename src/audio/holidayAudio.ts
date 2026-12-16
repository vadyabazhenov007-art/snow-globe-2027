/**
 * Procedural Web Audio API New Year Fairytale Music Box + Warm Pad Synthesizer
 * and Crystalline Snow-Globe Shake Sound Effect.
 * Zero external audio assets required — guaranteed playback on any HTTPS host.
 */

interface MelodyNote {
  midi: number;
  beats: number;
  pad?: number[];
}

// Gentle nostalgic winter waltz melody in C major / A minor (celesta + warm pad)
const MELODY: MelodyNote[] = [
  // Phrase 1
  { midi: 72, beats: 1, pad: [48, 55, 60] }, // C5
  { midi: 76, beats: 1 }, // E5
  { midi: 79, beats: 2 }, // G5
  { midi: 77, beats: 1, pad: [45, 52, 60] }, // F5
  { midi: 76, beats: 1 }, // E5
  { midi: 74, beats: 2 }, // D5
  { midi: 72, beats: 1, pad: [41, 48, 57] }, // C5
  { midi: 74, beats: 1 }, // D5
  { midi: 76, beats: 2 }, // E5
  { midi: 74, beats: 3, pad: [43, 50, 59] }, // D5
  { midi: 71, beats: 1 }, // B4

  // Phrase 2
  { midi: 72, beats: 1, pad: [48, 55, 64] }, // C5
  { midi: 76, beats: 1 }, // E5
  { midi: 79, beats: 1.5 }, // G5
  { midi: 84, beats: 0.5 }, // C6
  { midi: 83, beats: 1, pad: [45, 52, 60] }, // B5
  { midi: 81, beats: 1 }, // A5
  { midi: 79, beats: 2 }, // G5
  { midi: 77, beats: 1, pad: [41, 53, 57] }, // F5
  { midi: 76, beats: 1 }, // E5
  { midi: 74, beats: 1, pad: [43, 55, 59] }, // D5
  { midi: 79, beats: 1 }, // G5
  { midi: 72, beats: 4, pad: [48, 55, 60] }, // C5

  // Phrase 3 (Winter bells bridge)
  { midi: 76, beats: 1, pad: [45, 52, 57] }, // E5
  { midi: 76, beats: 1 }, // E5
  { midi: 76, beats: 2 }, // E5
  { midi: 76, beats: 1, pad: [41, 48, 57] }, // E5
  { midi: 76, beats: 1 }, // E5
  { midi: 76, beats: 2 }, // E5
  { midi: 76, beats: 1, pad: [48, 55, 60] }, // E5
  { midi: 79, beats: 1 }, // G5
  { midi: 72, beats: 1.5 }, // C5
  { midi: 74, beats: 0.5 }, // D5
  { midi: 76, beats: 4 }, // E5

  { midi: 77, beats: 1, pad: [41, 48, 57] }, // F5
  { midi: 77, beats: 1 }, // F5
  { midi: 77, beats: 1.5 }, // F5
  { midi: 77, beats: 0.5 }, // F5
  { midi: 77, beats: 1, pad: [48, 55, 60] }, // F5
  { midi: 76, beats: 1 }, // E5
  { midi: 76, beats: 1.5 }, // E5
  { midi: 76, beats: 0.5 }, // E5
  { midi: 79, beats: 1, pad: [43, 50, 59] }, // G5
  { midi: 79, beats: 1 }, // G5
  { midi: 77, beats: 1 }, // F5
  { midi: 74, beats: 1 }, // D5
  { midi: 72, beats: 4, pad: [48, 55, 60] }, // C5
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class HolidayAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private playing = false;
  private stepIdx = 0;
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private readonly beatSec = 0.48; // ~125 BPM gentle music box

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      // Gentle fairytale stereo-ish echo feedback loop
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.32;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      this.delayNode.connect(filter);
      filter.connect(fb);
      fb.connect(this.delayNode);
      filter.connect(this.masterGain);
    }
    return this.ctx;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public async toggle(): Promise<boolean> {
    if (this.playing) {
      this.stop();
      return false;
    } else {
      await this.start();
      return true;
    }
  }

  public async start(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.playing) return;
    this.playing = true;

    const now = ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setValueAtTime(this.masterGain!.gain.value, now);
    this.masterGain!.gain.linearRampToValueAtTime(0.42, now + 0.6);

    this.nextNoteTime = now + 0.08;
    this.scheduler();
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.35);
    }
  }

  private scheduler(): void {
    if (!this.playing || !this.ctx) return;

    while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
      const note = MELODY[this.stepIdx];
      this.scheduleCelestaNote(note.midi, this.nextNoteTime, note.beats * this.beatSec);
      if (note.pad) {
        this.schedulePadChord(note.pad, this.nextNoteTime, this.beatSec * 3.8);
      }
      this.nextNoteTime += note.beats * this.beatSec;
      this.stepIdx = (this.stepIdx + 1) % MELODY.length;
    }

    this.timerId = window.setTimeout(() => this.scheduler(), 80);
  }

  private scheduleCelestaNote(midi: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const freq = midiToFreq(midi);

    // Pure bell fundamental + soft octave shimmer
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.exponentialRampToValueAtTime(0.22, time + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0008, time + Math.max(0.85, dur * 1.45));

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.exponentialRampToValueAtTime(0.055, time + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0005, time + 0.45);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.masterGain);
    g1.connect(this.delayNode);
    g2.connect(this.masterGain);

    const stopTime = time + Math.max(1.2, dur * 1.6);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
  }

  private schedulePadChord(midis: number[], time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    for (const m of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), time);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.045, time + 0.45);
      g.gain.linearRampToValueAtTime(0.0005, time + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  /**
   * Subtle magical glass chime sparkle when shaking the snow globe.
   */
  public playShakeChime(): void {
    if (!this.playing || !this.ctx || !this.masterGain || !this.delayNode) return;
    const now = this.ctx.currentTime;
    const sparkleNotes = [84, 88, 91, 96]; // C6, E6, G6, C7
    sparkleNotes.forEach((midi, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.1);

      osc.connect(g);
      g.connect(this.masterGain!);
      g.connect(this.delayNode!);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }
}
