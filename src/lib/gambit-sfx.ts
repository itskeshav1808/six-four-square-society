/**
 * Grandmaster's Gambit sound cues — synthesized Web Audio, same discipline as
 * move-sfx: independent of the anthem, honors the global SFX mute toggle,
 * never plays before a user gesture has unlocked the audio context.
 */
import { isSfxMuted } from "@/lib/move-sfx";

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === "undefined" || isSfxMuted()) return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function noiseBurst(freq: number, dur: number, gain: number, delay = 0, type: BiquadFilterType = "bandpass") {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

function tone(freq: number, dur: number, gain: number, delay = 0, type: OscillatorType = "sine", glideTo?: number) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Wooden clatter for lid snaps and shuffle hops. */
export function sfxClatter() {
  for (let i = 0; i < 4; i++) noiseBurst(500 + Math.random() * 400, 0.07, 0.35, i * 0.045 + Math.random() * 0.03);
}

/** Cartoon boing when limbs pop out. */
export function sfxBoing() {
  tone(300, 0.35, 0.18, 0, "triangle", 90);
}

/** Rising comic whistle as the Queen gets ready to bolt. */
export function sfxWhistle() {
  tone(600, 0.3, 0.1, 0, "sine", 1500);
}

/** Running pitter-patter for the sprint. */
export function sfxSteps() {
  for (let i = 0; i < 10; i++) noiseBurst(1400, 0.04, 0.18, i * 0.085);
}

/** Smoke-poof when she vanishes. */
export function sfxPoof() {
  noiseBurst(500, 0.45, 0.3, 0, "lowpass");
}

/** Gold fanfare for the win reveal. */
export function sfxFanfare() {
  tone(523.25, 0.5, 0.14);
  tone(659.25, 0.55, 0.13, 0.1);
  tone(783.99, 0.6, 0.12, 0.2);
  tone(1046.5, 0.8, 0.12, 0.3);
}

/** Short pop for chit reveals. */
export function sfxPop() {
  noiseBurst(900, 0.05, 0.25);
  tone(320, 0.08, 0.1, 0.01, "triangle");
}
